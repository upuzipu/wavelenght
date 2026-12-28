// The router forwards frames to all other sockets on this path. Only the
// random address goes in the URL. The invitation secret stays in the fragment.
async function roomRelay(address, onMessage, onClose) {
  const subtle = crypto.subtle;
  const encoder = new TextEncoder();
  const encode = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
  const decode = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  const algorithm = { name: "ECDH", namedCurve: "P-256" };
  const aes = { name: "AES-GCM", length: 256 };
  const uses = ["encrypt", "decrypt"];
  const pair = await subtle.generateKey(algorithm, false, ["deriveKey"]);
  const id = encode(await subtle.exportKey("raw", pair.publicKey));
  const links = new Map();
  let secret,
    group,
    seq = 0,
    outgoing = Promise.resolve(),
    incoming = Promise.resolve();

  // Only discovery and presence use the invitation key. A separate ephemeral
  // key for each guest protects the ticket, votes, target and new link on kick.
  function setSecret(code) {
    if (secret === code) return;
    secret = code;
    group = subtle
      .digest("SHA-256", encoder.encode(code))
      .then((hash) => subtle.importKey("raw", hash, aes, false, uses));
  }
  async function privateKey(remote) {
    const link = links.get(remote);
    if (!link) throw new Error("Missing introduction");
    if (!link.key) {
      const publicKey = await subtle.importKey(
        "raw",
        decode(remote),
        algorithm,
        false,
        [],
      );
      link.key = await subtle.deriveKey(
        { name: "ECDH", public: publicKey },
        pair.privateKey,
        aes,
        false,
        uses,
      );
    }
    return link.key;
  }
  const ws = new WebSocket("wss://router.metapage.io/vtakt-" + address);
  const opened = new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  ws.onclose = onClose;

  function send(message, to = "") {
    const header = [id, to, ++seq];
    const payload = encoder.encode(JSON.stringify(message));
    const key = to ? privateKey(to) : group;
    // Serialize the asynchronous encryption in game order, including the
    // last state sent immediately before transferring control of a room.
    outgoing = outgoing
      .then(async () => {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const additionalData = encoder.encode(JSON.stringify(header));
        const encrypted = await subtle.encrypt(
          { name: "AES-GCM", iv, additionalData },
          await key,
          payload,
        );
        if (ws.readyState === WebSocket.OPEN)
          ws.send(JSON.stringify([...header, encode(iv), encode(encrypted)]));
      })
      .catch(() => ws.close());
    return outgoing;
  }
  async function read(frame) {
    if (typeof frame !== "string" || frame.length > 65536) return;
    const [from, to, n, nonce, body] = JSON.parse(frame);
    if (
      typeof from !== "string" ||
      from.length !== 88 ||
      from === id ||
      (to !== "" && to !== id) ||
      !Number.isSafeInteger(n) ||
      n <= 0
    )
      return;
    let link = links.get(from);
    if ((to && !link) || n <= (link?.last || 0)) return;
    const key = await (to ? privateKey(from) : group);
    const additionalData = encoder.encode(JSON.stringify([from, to, n]));
    const data = await subtle.decrypt(
      { name: "AES-GCM", iv: decode(nonce), additionalData },
      key,
      decode(body),
    );
    const message = JSON.parse(new TextDecoder().decode(data));
    if (!link) {
      if (links.size >= 128) return;
      link = {};
      links.set(from, link);
    }
    link.last = n;
    return { from, direct: !!to, message };
  }
  ws.onmessage = ({ data }) => {
    incoming = incoming
      .then(async () => {
        // Ignore unrelated traffic and packets from a previous invitation.
        const packet = await read(data).catch(() => null);
        if (packet) await onMessage(packet);
      })
      .catch(() => ws.close());
  };
  return {
    id,
    opened,
    setSecret,
    send,
    forget: (id) => links.delete(id),
    close: () => ws.close(),
  };
}

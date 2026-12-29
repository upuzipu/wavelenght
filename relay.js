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
    table,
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
  // Only admitted players receive this key, over their private link.
  function setTableKey(key) {
    table = subtle.importKey("raw", decode(key), aes, false, uses);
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
  const stream = relayStream(
    "wss://router.metapage.io/vtakt-" + address,
    receive,
    onClose,
  );
  async function transform(bytes, codec) {
    const source = new Blob([bytes]).stream().pipeThrough(codec);
    return new Uint8Array(await new Response(source).arrayBuffer());
  }
  function send(message, to = "") {
    const payload = encoder.encode(JSON.stringify(message));
    const compress =
      payload.length > 500 && typeof CompressionStream !== "undefined";
    const header = [id, to, ++seq, compress];
    const key = to === "table" ? table : to ? privateKey(to) : group;
    // Serialize the asynchronous encryption in game order, including the
    // last state sent immediately before transferring control of a room.
    outgoing = outgoing
      .then(async () => {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const additionalData = encoder.encode(JSON.stringify(header));
        const encrypted = await subtle.encrypt(
          { name: "AES-GCM", iv, additionalData },
          await key,
          compress
            ? await transform(payload, new CompressionStream("deflate"))
            : payload,
        );
        await stream.send(
          JSON.stringify([...header, encode(iv), encode(encrypted)]),
        );
      })
      .catch(stream.fail);
    return outgoing;
  }
  async function read(frame) {
    if (typeof frame !== "string" || frame.length > 65536) return;
    const [from, to, n, compressed, nonce, body] = JSON.parse(frame);
    if (
      typeof from !== "string" ||
      from.length !== 88 ||
      from === id ||
      (to !== "" && to !== id && (to !== "table" || !table)) ||
      !Number.isSafeInteger(n) ||
      n <= 0
    )
      return;
    let link = links.get(from);
    if ((to && !link) || n <= (link?.last || 0)) return;
    const key = await (to === "table" ? table : to ? privateKey(from) : group);
    const additionalData = encoder.encode(
      JSON.stringify([from, to, n, compressed]),
    );
    const data = await subtle.decrypt(
      { name: "AES-GCM", iv: decode(nonce), additionalData },
      key,
      decode(body),
    );
    const message = JSON.parse(
      new TextDecoder().decode(
        compressed
          ? await transform(data, new DecompressionStream("deflate"))
          : data,
      ),
    );
    if (!link) {
      if (links.size >= 128) return;
      link = {};
      links.set(from, link);
    }
    link.last = n;
    return { from, direct: to === id, shared: to === "table", message };
  }
  function receive(data) {
    incoming = incoming
      .then(async () => {
        // Ignore unrelated traffic and packets from a previous invitation.
        const packet = await read(data).catch(() => null);
        if (packet) await onMessage(packet);
      })
      .catch(stream.fail);
  }
  return {
    id,
    opened: stream.opened,
    renew: stream.renew,
    setSecret,
    setTableKey,
    newTableKey: () => encode(crypto.getRandomValues(new Uint8Array(32))),
    send,
    flush: () => outgoing,
    forget: (id) => links.delete(id),
    close: stream.close,
  };
}

// Some networks accept the upgrade, then silently stall a busy socket.
// Overlap the two connections. Sequence numbers above discard copies.
function relayStream(url, receive, onClose) {
  let active,
    opening,
    stopped = false;
  function close() {
    stopped = true;
    opening?.close();
    active?.close();
  }
  function fail() {
    if (stopped) return;
    close();
    onClose();
  }
  function open() {
    const next = (opening = new WebSocket(url));
    next.load = 0;
    const timeout = setTimeout(() => next.close(), 2400);
    return new Promise((resolve, reject) => {
      next.onopen = () => {
        clearTimeout(timeout);
        if (stopped) {
          next.close();
          resolve();
          return;
        }
        const old = active;
        active = next;
        opening = null;
        old?.close();
        resolve();
      };
      next.onmessage = ({ data }) => {
        if (stopped) return;
        receive(data);
        account(next, data.length);
      };
      next.onclose = () => {
        clearTimeout(timeout);
        if (stopped) {
          resolve();
          return;
        }
        if (next === opening) {
          opening = null;
          reject(Error("Connection failed"));
        } else if (next === active) renew();
      };
    });
  }
  function account(socket, size) {
    // The observed limit applies both to byte totals and to bursts of
    // small frames. Leave headroom for traffic while the next socket opens.
    socket.load += Math.max(size, 1100);
    if (socket === active && socket.load >= 7600) renew();
  }
  async function connect() {
    for (let attempt = 1; !stopped; attempt++) {
      try {
        return await open();
      } catch (error) {
        if (attempt >= 4) throw error;
      }
    }
  }
  function renew() {
    if (!stopped && !opening) ready = connect().catch(fail);
  }
  let ready = connect();
  return {
    opened: ready,
    close,
    fail,
    renew,
    async send(frame) {
      if (active?.readyState !== WebSocket.OPEN || active.load >= 11000)
        await ready;
      if (stopped) return;
      if (active.readyState !== WebSocket.OPEN) return fail();
      active.send(frame);
      account(active, frame.length);
    },
  };
}

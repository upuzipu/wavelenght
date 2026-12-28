// The first UUID always addresses the current host. The invitation key and
// individual session tickets travel over the WebRTC data channel only.
function pagesSocket(ticket, saved) {
  const handlers = new Map();
  const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
  const api = {
    backup: saved?.backup,
    on(event, fn) {
      handlers.set(event, fn);
    },
    emit(event, action) {
      if (event !== "action") return;
      if (send) send(action);
      else if (!peer && !retry)
        start(
          action,
          action.type === "create" || (api.backup && api.backup.admin === own),
        );
    },
  };
  let peer,
    send,
    timeout,
    retry,
    reconnect,
    own = saved?.id,
    host,
    outage = 0;
  const enter = $("enter");
  const original = location.hash ? "Войти в комнату" : "Создать комнату";
  function ready() {
    clearTimeout(timeout);
    enter.disabled = false;
    enter.textContent = original;
  }
  function stop() {
    const old = peer;
    peer = send = null;
    clearTimeout(retry);
    retry = null;
    clearTimeout(reconnect);
    ready();
    old?.destroy();
  }
  function recover(message, missingHost = false, handoff = false) {
    stop();
    const room = api.backup;
    if (!room) return handlers.get("notice")(message);
    if (!outage) {
      outage = Date.now();
      handlers.get("reconnecting")();
    }
    const elapsed = Date.now() - outage;
    if (elapsed > 30000) return handlers.get("disconnect")();
    // Give the original host first chance on refresh. If absent, stagger
    // candidates by seat order. Only one can register the signalling ID.
    const rank = room.players
      .filter((p) => p.id !== room.admin)
      .findIndex((p) => p.id === own);
    const claim = handoff
      ? room.admin === own
      : missingHost && (room.admin === own || elapsed >= 2500 + rank * 850);
    retry = setTimeout(
      () => {
        retry = null;
        start({ type: "resume", code: host + "." + room.code }, claim);
      },
      handoff ? (claim ? 450 : 950) : claim ? 120 : 600,
    );
  }
  function validState(g) {
    const number = Number.isSafeInteger;
    return (
      g &&
      uuid.test(g.code) &&
      uuid.test(g.self) &&
      Array.isArray(g.players) &&
      g.players.length <= 12 &&
      g.players.every(
        (p) =>
          p && uuid.test(p.id) && number(p.score) && typeof p.name === "string",
      ) &&
      g.players.some((p) => p.id === g.self) &&
      number(g.limit) &&
      (g.n == null || number(g.n)) &&
      (g.target == null || number(g.target)) &&
      Object.values(g.votes || {}).every(number) &&
      Object.values(g.points || {}).every(number)
    );
  }
  function receive(event, data, backup) {
    if (event === "state" && validState(data) && backup?.code === data.code) {
      // The departing host has sent its last snapshot. Freeze the controls
      // before a player can submit a move to the old data channel.
      const handoff =
        peer.id !== host &&
        api.backup &&
        api.backup.admin !== data.admin &&
        !data.players.some((p) => p.id === api.backup.admin);
      ready();
      outage = 0;
      own = data.self;
      api.backup = backup;
      data.code = host + "." + data.code;
      handlers.get("state")(data);
      if (handoff) recover(null, false, true);
    } else if (event === "notice" && typeof data === "string") {
      if (!api.backup) stop();
      handlers.get("notice")(data);
    } else if (["kicked", "left", "expired"].includes(event)) {
      api.backup = null;
      if (event !== "left") stop();
      handlers.get(event)();
    }
  }
  // Other players may need to verify a returning player after migration.
  // Never include a reusable ticket in a backup.
  async function proof(secret) {
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(secret),
    );
    return Array.from(new Uint8Array(digest)).join("-");
  }
  async function hostRoom(local, action) {
    const connect = createGame(
      scoring,
      () => crypto.randomUUID(),
      (min, max) => min + Math.floor(Math.random() * (max - min)),
    );
    const credential = await proof(ticket);
    if (local !== peer) return;
    if (api.backup) connect.restore(api.backup, own);
    const session = connect(
      crypto.randomUUID(),
      (...args) => {
        if (peer === local) receive(...structuredClone(args));
      },
      stop,
      credential,
    );
    send = session.action;
    local.on("connection", (link) => {
      let guest;
      link.once("data", async (a) => {
        if (!["join", "resume"].includes(a?.type) || !uuid.test(a.ticket))
          return link.close();
        const key = await proof(a.ticket);
        if (!link.open || local !== peer) return;
        // A duplicated tab can inherit the host's sessionStorage.
        if (key === credential) return link.send({ event: "expired" });
        guest = connect(
          crypto.randomUUID(),
          (event, data, backup) => {
            if (link.open) link.send({ event, data, backup });
          },
          () => setTimeout(() => link.close(), 300),
          key,
        );
        link.on("data", (msg) => {
          if (msg && msg.type !== "create") guest.action(msg);
        });
        guest.action(a);
      });
      link.on("close", () => guest?.leave());
      link.on("error", () => {
        guest?.leave();
        link.close();
      });
    });
    send(action);
  }
  function start(action, hosting) {
    const creating = action.type === "create";
    const [address, key, ...extra] = (action.code || "").split(".");
    if (!creating && (!uuid.test(address) || !uuid.test(key) || extra.length))
      return handlers.get("notice")(
        "Неполная ссылка. Попроси скопировать её заново.",
      );
    host = creating ? crypto.randomUUID() : address;
    enter.disabled = true;
    enter.textContent = creating ? "Создаём комнату…" : "Подключаемся…";
    const local = (peer = new Peer(hosting ? host : crypto.randomUUID(), {
      secure: true,
    }));
    const failure = "Не удалось подключиться. Проверь сеть и попробуй снова.";
    timeout = setTimeout(() => recover(failure), api.backup ? 7500 : 20000);
    local.on("error", (err) => {
      if (peer !== local || (send && api.backup)) return;
      if (err.type === "peer-unavailable")
        return recover(
          "Комната недоступна. Проверь ссылку или повтори попытку.",
          true,
        );
      recover(failure);
    });
    local.on("disconnected", () => {
      if (peer !== local || !send) return;
      reconnect = setTimeout(() => {
        if (local.disconnected && !local.destroyed) local.reconnect();
      }, 2000);
    });
    local.once("open", () => {
      if (peer !== local) return;
      const game = api.backup?.game;
      const request = game
        ? {
            type: "resume",
            code: key,
            roundId: game.roundId,
            target: game.target,
            vote: game.votes[own],
          }
        : { ...action, code: key };
      if (hosting) return hostRoom(local, request);
      const link = local.connect(host, {
        reliable: true,
        serialization: "json",
      });
      link.on("open", () => {
        if (peer !== local) return;
        send = (a) => link.send(a);
        send({ ...request, ticket });
      });
      link.on("data", (msg) => {
        if (peer === local && msg) receive(msg.event, msg.data, msg.backup);
      });
      const closed = () => {
        if (peer === local) recover(failure);
      };
      link.on("error", closed);
      link.on("close", closed);
    });
  }
  addEventListener("pagehide", stop);
  return api;
}

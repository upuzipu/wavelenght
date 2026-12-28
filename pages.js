// GitHub Pages serves static files. One browser runs game.js, and each
// guest has a single data channel to it. Only the host ID goes to signalling;
// the second UUID in the invitation is checked inside the room.
function pagesSocket() {
  const handlers = new Map();
  const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
  const api = {
    on(event, fn) {
      handlers.set(event, fn);
    },
    emit(event, action) {
      if (event !== "action") return;
      if (send) send(action);
      else if (!peer) start(action);
    },
  };
  let peer,
    send,
    timeout,
    retry,
    joined = false;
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
    ready();
    old?.destroy();
  }
  function fail(message) {
    stop();
    if (joined) {
      $("lost").querySelector("h2").textContent = "Связь с комнатой прервалась";
      $("lost").querySelector("p").textContent =
        "Если создатель закрыл вкладку, попроси его создать новую комнату.";
      handlers.get("disconnect")();
    } else handlers.get("notice")(message);
  }
  // The host is another user's browser. Only accept the types rendered by the UI.
  function validState(g) {
    const number = Number.isSafeInteger;
    return (
      g &&
      uuid.test(g.code) &&
      Array.isArray(g.players) &&
      g.players.length <= 12 &&
      g.players.every(
        (p) =>
          p && uuid.test(p.id) && number(p.score) && typeof p.name === "string",
      ) &&
      number(g.limit) &&
      (g.n == null || number(g.n)) &&
      (g.target == null || number(g.target)) &&
      Object.values(g.votes || {}).every(number) &&
      Object.values(g.points || {}).every(number)
    );
  }
  function receive(host, id, event, data) {
    ready();
    if (event === "state" && validState(data)) {
      api.id = id;
      joined = true;
      data.code = host + "." + data.code;
      handlers.get("state")(data);
    } else if (event === "notice" && typeof data === "string") {
      if (!joined) stop();
      handlers.get("notice")(data);
    } else if (event === "kicked") {
      stop();
      handlers.get("kicked")();
    }
  }
  function hostRoom(local, action) {
    const connect = createGame(
      scoring,
      () => crypto.randomUUID(),
      (min, max) => min + Math.floor(Math.random() * (max - min)),
    );
    const owner = crypto.randomUUID();
    const session = connect(
      owner,
      (event, data) => receive(local.id, owner, event, structuredClone(data)),
      stop,
    );
    send = session.action;
    local.on("connection", (link) => {
      const id = crypto.randomUUID();
      const guest = connect(
        id,
        (event, data) => {
          if (link.open) link.send({ id, event, data });
        },
        () => {
          guest.leave();
          setTimeout(() => link.close(), 300);
        },
      );
      link.on("data", (a) => {
        if (a && a.type !== "create") guest.action(a);
      });
      link.on("close", guest.leave);
      link.on("error", () => {
        guest.leave();
        link.close();
      });
    });
    send(action);
  }
  function start(action) {
    const hosting = action.type === "create";
    const [host, key, ...extra] = (action.code || "").split(".");
    if (!hosting && (!uuid.test(host) || !uuid.test(key) || extra.length))
      return fail("Неполная ссылка. Попроси создателя скопировать её заново.");
    enter.disabled = true;
    enter.textContent = hosting ? "Создаём комнату…" : "Подключаемся…";
    const local = (peer = new Peer(crypto.randomUUID(), { secure: true }));
    timeout = setTimeout(
      () => fail("Не удалось подключиться. Проверь сеть и попробуй снова."),
      20000,
    );
    local.on("error", (err) => {
      if (peer !== local) return;
      if (err.type === "peer-unavailable")
        return fail("Комната закрыта. Попроси новую ссылку.");
      if (!joined) fail("Нет связи с PeerJS. Проверь сеть и попробуй снова.");
    });
    local.on("disconnected", () => {
      if (peer !== local || !joined) return;
      retry = setTimeout(() => {
        if (local.disconnected && !local.destroyed) local.reconnect();
      }, 2500);
    });
    local.once("open", () => {
      if (hosting) return hostRoom(local, action);
      const link = local.connect(host, {
        reliable: true,
        serialization: "json",
      });
      link.on("open", () => {
        send = (a) => link.send(a);
        send({ ...action, code: key });
      });
      link.on("data", (msg) => {
        if (peer === local && msg && uuid.test(msg.id))
          receive(host, msg.id, msg.event, msg.data);
      });
      const closed = () => {
        if (peer === local)
          fail("Не удалось подключиться. Проверь ссылку и попробуй снова.");
      };
      link.on("error", closed);
      link.on("close", closed);
    });
  }
  addEventListener("pagehide", stop);
  addEventListener("beforeunload", (e) => {
    if (joined && state?.admin === api.id && state.players.length > 1) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  return api;
}

// Pages is static. The current administrator runs the same game as server.js.
// Each browser makes one outbound secure WebSocket connection on port 443.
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
      else if (!current && !retry) start(action);
    },
  };
  const enter = $("enter");
  const original = location.hash ? "Войти в комнату" : "Создать комнату";
  const failure =
    "Нет связи с игровым сервером. Проверь интернет и попробуй снова.";
  let current,
    send,
    timeout,
    retry,
    claim,
    pulse,
    address,
    own = saved?.id,
    outage = 0;
  function ready() {
    clearTimeout(timeout);
    enter.disabled = false;
    enter.textContent = original;
  }
  function stop() {
    const old = current;
    current = send = null;
    clearTimeout(claim);
    clearTimeout(retry);
    clearInterval(pulse);
    retry = null;
    ready();
    old?.relay?.close();
  }
  function recover(message = failure) {
    stop();
    if (!api.backup) return handlers.get("notice")(message);
    if (!outage) {
      outage = Date.now();
      handlers.get("reconnecting")();
    }
    if (Date.now() - outage > 30000) return handlers.get("disconnect")();
    retry = setTimeout(() => {
      retry = null;
      start({ type: "resume", code: address + "." + api.backup.code });
    }, 500);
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
  // Other players may need to verify a returning player after migration.
  // Never include a reusable ticket in a backup.
  async function proof(secret) {
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(secret),
    );
    return Array.from(new Uint8Array(digest)).join("-");
  }
  async function start(action) {
    const create = action.type === "create";
    const [host, key, ...extra] = (action.code || "").split(".");
    if (!create && (!uuid.test(host) || !uuid.test(key) || extra.length))
      return handlers.get("notice")(
        "Неполная ссылка. Попроси скопировать её заново.",
      );
    address = create ? crypto.randomUUID() : host;
    const context = (current = {});
    const active = () => current === context;
    enter.disabled = true;
    enter.textContent = create ? "Создаём комнату…" : "Подключаемся…";
    timeout = setTimeout(() => recover(), 12000);
    let relay,
      leader,
      connect,
      credential,
      retiring = false;
    const guests = new Map();
    let seen = Date.now();
    let generation = api.backup?.generation || 0;

    function receive({ event, data, backup }) {
      if (!active() || retiring) return;
      if (event === "reconnect") return recover();
      if (event === "state" && validState(data) && backup?.code === data.code) {
        const handoff =
          leader !== relay.id &&
          api.backup &&
          api.backup.admin !== data.admin &&
          !data.players.some((p) => p.id === api.backup.admin);
        ready();
        outage = 0;
        own = data.self;
        relay.setSecret(data.code);
        api.backup = { ...backup, generation };
        handlers.get("state")({ ...data, code: address + "." + data.code });
        if (handoff) recover();
      } else if (event === "notice" && typeof data === "string") {
        if (!api.backup) stop();
        handlers.get("notice")(data);
      } else if (["kicked", "left", "expired"].includes(event)) {
        retiring = true;
        api.backup = null;
        if (event !== "left") stop();
        handlers.get(event)();
      }
    }
    function resume() {
      const { game, code } = api.backup;
      return {
        type: "resume",
        code,
        roundId: game.roundId,
        target: game.target,
        vote: game.votes[own],
      };
    }
    function announce() {
      if (!retiring) relay.send({ kind: "host", generation });
    }
    function becomeHost() {
      if (!active() || leader) return;
      leader = relay.id;
      generation++;
      connect = createGame(
        scoring,
        () => crypto.randomUUID(),
        (min, max) => min + Math.floor(Math.random() * (max - min)),
      );
      if (api.backup) connect.restore(api.backup, own);
      const owner = connect(
        crypto.randomUUID(),
        (event, data, backup) => {
          receive(structuredClone({ event, data, backup }));
        },
        stop,
        credential,
      );
      send = owner.action;
      send(create ? action : resume());
      if (active()) announce();
    }
    function drop(id) {
      const guest = guests.get(id);
      guests.delete(id);
      relay.forget(id);
      guest?.session.leave();
    }
    async function guestMessage(from, message) {
      const guest = guests.get(from);
      if (guest) {
        guest.seen = Date.now();
        if (message.kind === "action") guest.session.action(message.action);
        return;
      }
      const a = message.action;
      if (
        message.kind !== "enter" ||
        !["join", "resume"].includes(a?.type) ||
        a.code !== api.backup.code ||
        !uuid.test(message.ticket)
      )
        return;
      const hash = await proof(message.ticket);
      if (!active() || retiring) return;
      if (hash === credential) return relay.send({ event: "expired" }, from);
      const session = connect(
        crypto.randomUUID(),
        (event, data, backup) => {
          if (!active() || retiring) return;
          relay.send({ event, data, backup }, from);
          if (
            ["left", "kicked", "expired"].includes(event) ||
            (event === "notice" && !guests.get(from)?.joined)
          ) {
            guests.delete(from);
            relay.forget(from);
          } else if (event === "state") guests.get(from).joined = true;
        },
        () => drop(from),
        hash,
      );
      guests.set(from, { session, seen: Date.now() });
      session.action(a);
    }
    async function packet({ from, direct, message }) {
      if (!active() || retiring || !message) return;
      if (direct) {
        if (leader === relay.id) await guestMessage(from, message);
        else if (from === leader) {
          seen = Date.now();
          receive(message);
        }
        return;
      }
      if (message.kind === "hello") {
        if (leader === relay.id) announce();
        return;
      }
      if (message.kind !== "host" || !Number.isSafeInteger(message.generation))
        return;
      if (from === leader) {
        seen = Date.now();
        relay.send({ kind: "alive" }, leader);
        return;
      }
      // A newer host takes precedence. Concurrent claimants converge on
      // the same socket by comparing their ephemeral IDs.
      if (leader) {
        if (
          message.generation > generation ||
          (message.generation === generation && from < leader)
        )
          recover();
        return;
      }
      if (create) return;
      clearTimeout(claim);
      generation = message.generation;
      leader = from;
      seen = Date.now();
      send = (a) => relay.send({ kind: "action", action: a }, leader);
      relay.send(
        {
          kind: "enter",
          ticket,
          action: api.backup ? resume() : { ...action, code: key },
        },
        leader,
      );
    }
    try {
      credential = await proof(ticket);
      relay = context.relay = await roomRelay(address, packet, () => {
        if (active() && !retiring) recover();
      });
      if (!active()) {
        relay.close();
        return;
      }
      if (!create) relay.setSecret(key);
      await relay.opened;
      if (!active()) return;
      if (create) becomeHost();
      else {
        relay.send({ kind: "hello" });
        if (api.backup) {
          // Reserve the first slot for an admin refreshing the page.
          const rank = api.backup.players
            .filter((p) => p.id !== api.backup.admin)
            .findIndex((p) => p.id === own);
          claim = setTimeout(
            becomeHost,
            api.backup.admin === own ? 950 : 3100 + rank * 550,
          );
          clearTimeout(timeout);
          timeout = setTimeout(() => recover(), 14000);
        } else {
          clearTimeout(timeout);
          timeout = setTimeout(
            () =>
              recover(
                "Комната не отвечает. Проверь, что она открыта, и попроси свежую ссылку.",
              ),
            10000,
          );
        }
      }
      pulse = setInterval(() => {
        if (retiring) return;
        if (!leader) return relay.send({ kind: "hello" });
        if (leader === relay.id) {
          announce();
          for (const [id, g] of guests) {
            if (Date.now() - g.seen > 9000) {
              relay.send({ event: "reconnect" }, id);
              drop(id);
            }
          }
        } else if (Date.now() - seen > 9000) recover();
      }, 2200);
    } catch {
      if (active()) recover();
    }
  }
  addEventListener("pagehide", stop);
  return api;
}

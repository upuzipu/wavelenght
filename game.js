// The Node server and the Pages host run the same room and scoring rules.
function createGame(scoring, randomUUID, randomInt) {
  const clients = new Map();
  const rooms = new Map();
  const timers = new Map();
  const grace = 15000;
  function clean(value, max = 22) {
    return typeof value === "string" ? value.trim().slice(0, max) : "";
  }
  function update(r) {
    for (const p of r.players) {
      const g = r.game,
        reveal = g.phase === "result";
      const client = clients.get(p.id);
      if (!client) continue;
      const view = {
        self: p.id,
        code: r.code,
        title: r.title,
        limit: r.limit,
        admin: r.admin,
        undo: !!r.previous,
        players: r.players.map(({ id, name, score }) => ({
          id,
          name,
          score,
          ready: g.votes[id] != null,
          offline: !clients.has(id),
        })),
        ...g,
        target: reveal || g.lead === p.id ? g.target : null,
        votes: reveal
          ? g.votes
          : g.votes[p.id] == null
            ? {}
            : { [p.id]: g.votes[p.id] },
      };
      // Each guest keeps only their own private information for host migration.
      const game =
        p.id === r.admin ? g : { ...g, target: view.target, votes: view.votes };
      client.emit("state", view, { ...r, game });
    }
  }
  function finish(r) {
    const g = r.game;
    if (
      g.phase !== "guess" ||
      g.target == null ||
      Object.keys(g.votes).length !== r.players.length - 1
    )
      return;
    g.phase = "result";
    let total = 0;
    g.points = {};
    for (const [id, v] of Object.entries(g.votes)) {
      total += g.points[id] = scoring.points(g.target, v);
    }
    g.points[g.lead] = Math.round(total / (r.players.length - 1));
    for (const p of r.players) p.score += g.points[p.id];
  }
  function round(r, lead, n) {
    r.game = { phase: "choose", lead, n, roundId: randomUUID(), votes: {} };
  }
  function remove(r, id) {
    const i = r.players.findIndex((p) => p.id === id);
    if (i === -1) return;
    clearTimeout(timers.get(id));
    timers.delete(id);
    clients.delete(id);
    r.players.splice(i, 1);
    if (!r.players.length) {
      rooms.delete(r.code);
      return;
    }
    if (r.admin === id)
      r.admin = (r.players.find((p) => clients.has(p.id)) || r.players[0]).id;
    r.previous = null;
    const g = r.game;
    delete g.votes[id];
    if (r.players.length < 2) r.game = { phase: "wait", votes: {} };
    else if (g.lead === id)
      round(
        r,
        r.players[i % r.players.length].id,
        g.n + (g.phase === "result" ? 1 : 0),
      );
    else finish(r);
    update(r);
  }
  function reserve(r, id) {
    clearTimeout(timers.get(id));
    timers.set(
      id,
      setTimeout(() => remove(r, id), grace),
    );
  }
  function connect(id, emit, disconnect, proof) {
    const s = { id, emit, disconnect };
    let r,
      p,
      closed = false;
    function leave() {
      closed = true;
      if (!r || clients.get(s.id) !== s) return;
      clients.delete(s.id);
      reserve(r, s.id);
      update(r);
    }
    function action(a) {
      if (closed || !a) return;
      const error = (m) => emit("notice", m);
      if (!r && a.type === "resume") {
        const room = rooms.get(a.code);
        const player = room?.players.find((x) => x.proof === proof);
        if (!player || !proof) return emit("expired");
        r = room;
        p = player;
        s.id = p.id;
        const old = clients.get(p.id);
        clients.set(p.id, s);
        old?.emit("expired");
        old?.disconnect();
        clearTimeout(timers.get(p.id));
        timers.delete(p.id);
        const g = r.game;
        // A new Pages host recovers hidden facts from their owners only.
        if (a.roundId && a.roundId === g.roundId) {
          if (
            p.id === g.lead &&
            g.target == null &&
            ["hint", "guess"].includes(g.phase) &&
            Number.isInteger(a.target) &&
            a.target >= scoring.margin &&
            a.target <= scoring.max - scoring.margin
          )
            g.target = a.target;
          if (
            p.id !== g.lead &&
            g.phase === "guess" &&
            g.votes[p.id] == null &&
            Number.isInteger(a.vote) &&
            a.vote >= 0 &&
            a.vote <= scoring.max
          )
            g.votes[p.id] = a.vote;
        }
        finish(r);
        return update(r);
      }
      if (!r) {
        if (!["create", "join"].includes(a.type) || !clean(a.name))
          return error("Введите имя");
        if (a.type === "create") {
          const code = randomUUID();
          rooms.set(code, {
            code,
            admin: s.id,
            title: clean(a.title, 32) || "Комната " + clean(a.name),
            limit: 8,
            players: [],
            game: { phase: "wait", votes: {} },
          });
          r = rooms.get(code);
        } else {
          const room = rooms.get(a.code);
          if (!room) return error("Комната закрыта. Попросите новую ссылку.");
          if (room.players.length >= room.limit)
            return error("Все места заняты");
          if (!["wait", "result"].includes(room.game.phase))
            return error("Идёт ход. Попробуйте войти после подсчёта очков.");
          if (room.players.some((x) => x.name === clean(a.name)))
            return error("Это имя занято. Выберите другое.");
          r = room;
          r.previous = null;
        }
        p = { id: s.id, name: clean(a.name), score: 0, proof };
        clients.set(s.id, s);
        r.players.push(p);
        return update(r);
      }
      if (clients.get(s.id) !== s) return;
      const g = r.game,
        admin = r.admin === s.id,
        lead = g.lead === s.id;
      switch (a.type) {
        case "leave":
          closed = true;
          remove(r, s.id);
          emit("left");
          return;
        case "settings":
          if (
            !admin ||
            !clean(a.title, 32) ||
            !Number.isInteger(a.limit) ||
            a.limit < Math.max(2, r.players.length) ||
            a.limit > 12
          )
            return error("Проверьте название и число мест");
          r.title = clean(a.title, 32);
          r.limit = a.limit;
          break;
        case "kick":
          if (admin && a.id !== s.id && r.players.some((x) => x.id === a.id)) {
            r.code = randomUUID();
            for (const [key, value] of rooms)
              if (value === r) rooms.delete(key);
            rooms.set(r.code, r);
            const other = clients.get(a.id);
            other?.emit("kicked");
            remove(r, a.id);
            other?.disconnect();
          }
          return;
        case "next":
          if (
            !admin ||
            r.players.length < 2 ||
            !["wait", "result"].includes(g.phase)
          )
            return;
          r.previous = { game: g, scores: r.players.map((x) => x.score) };
          round(
            r,
            r.players[
              (r.players.findIndex((x) => x.id === g.lead) + 1) %
                r.players.length
            ].id,
            (g.n || 0) + 1,
          );
          break;
        case "undo":
          if (!admin || !r.previous) return;
          r.game = r.previous.game;
          r.players.forEach((x, i) => (x.score = r.previous.scores[i]));
          r.previous = null;
          break;
        case "spin":
          if (
            !lead ||
            g.phase !== "choose" ||
            !clean(a.left) ||
            !clean(a.right) ||
            clean(a.left) === clean(a.right)
          )
            return error("Укажите два разных полюса");
          Object.assign(g, {
            left: clean(a.left),
            right: clean(a.right),
            phase: "hint",
            target: randomInt(scoring.margin, scoring.max - scoring.margin + 1),
          });
          break;
        case "turn":
          if (
            !lead ||
            g.phase !== "hint" ||
            g.roundId !== a.roundId ||
            !Number.isInteger(a.target) ||
            a.target < scoring.margin ||
            a.target > scoring.max - scoring.margin
          )
            return;
          g.target = a.target;
          break;
        case "hint":
          if (!lead || g.phase !== "hint") return;
          g.hint = clean(a.hint, 48);
          g.phase = "guess";
          break;
        case "vote":
          if (
            lead ||
            g.phase !== "guess" ||
            !Number.isInteger(a.value) ||
            a.value < 0 ||
            a.value > scoring.max ||
            g.votes[s.id] != null
          )
            return;
          g.votes[s.id] = a.value;
          finish(r);
          break;
        default:
          return;
      }
      update(r);
    }
    return { action, leave };
  }
  connect.restore = (snapshot, owner) => {
    const r = structuredClone(snapshot);
    r.admin = owner;
    rooms.set(r.code, r);
    for (const p of r.players) reserve(r, p.id);
  };
  return connect;
}
if (typeof module !== "undefined") module.exports = createGame;

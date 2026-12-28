// The Node server and the Pages host run the same room and scoring rules.
function createGame(scoring, randomUUID, randomInt) {
  const clients = new Map();
  const rooms = new Map();
  function clean(value, max = 22) {
    return typeof value === "string" ? value.trim().slice(0, max) : "";
  }
  function update(r) {
    for (const p of r.players) {
      const g = r.game,
        reveal = g.phase === "result";
      clients.get(p.id).emit("state", {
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
        })),
        ...g,
        target: reveal || g.lead === p.id ? g.target : null,
        votes: reveal
          ? g.votes
          : g.votes[p.id] == null
            ? {}
            : { [p.id]: g.votes[p.id] },
      });
    }
  }
  function finish(r) {
    const g = r.game;
    if (
      g.phase !== "guess" ||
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
    r.game = { phase: "choose", lead, n, votes: {} };
  }
  return function connect(id, emit, disconnect) {
    const s = { id, emit, disconnect };
    clients.set(id, s);
    let r, p;
    function leave() {
      clients.delete(id);
      if (!r) return;
      const i = r.players.indexOf(p);
      r.players.splice(i, 1);
      if (!r.players.length) rooms.delete(r.code);
      else {
        if (r.admin === s.id) r.admin = r.players[0].id;
        r.previous = null;
        const g = r.game;
        delete g.votes[s.id];
        if (r.players.length < 2) r.game = { phase: "wait", votes: {} };
        else if (g.lead === s.id)
          round(
            r,
            r.players[i % r.players.length].id,
            g.n + (g.phase === "result" ? 1 : 0),
          );
        else finish(r);
        update(r);
      }
      r = p = null;
    }

    function action(a) {
      if (!clients.has(id)) return;
      const error = (m) => s.emit("notice", m);
      if (!a) return;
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
        p = { id: s.id, name: clean(a.name), score: 0 };
        r.players.push(p);
        return update(r);
      }
      const g = r.game,
        admin = r.admin === s.id,
        lead = g.lead === s.id;
      switch (a.type) {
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
            other.emit("kicked");
            other.disconnect();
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
  };
}
if (typeof module !== "undefined") module.exports = createGame;

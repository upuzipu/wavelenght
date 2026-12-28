const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
document
  .querySelector(".art")
  .insertAdjacentHTML(
    "afterbegin",
    `<svg class="waves" viewBox="0 0 1440 360" preserveAspectRatio="none" aria-hidden="true">${[0, 1].map((side) => `<g transform="${side ? "translate(1440) scale(-1 1)" : ""}" stroke="${side ? "#e342f7" : "#398dff"}">${Array.from({ length: 45 }, (_, i) => `<path d="M-10 ${32 + i * 4} C180 ${345 - i * 5} 275 ${344 + i * 2} 520 ${100 + i * 3}" opacity="${0.12 + i * 0.006}"/>`).join("")}</g>`).join("")}</svg>`,
  );
setupFields(document);
const setCapacity = setupCapacity();
$("demo").innerHTML = wheel({
  key: "demo",
  target: 444,
  position: 454,
  interactive: true,
});
bindWheel(document.querySelector("#demo .wheel"));
const hosted = typeof Peer !== "undefined";
const socket = hosted ? pagesSocket() : io({ reconnection: false });
const send = (type, data = {}) => socket.emit("action", { type, ...data });
const code = location.hash.slice(1);
let state;
if (code) {
  $("heading").textContent = "Вход по приглашению";
  $("titleField").hidden = true;
  $("create").textContent = $("enter").textContent = "Войти в комнату";
  $("entry").showModal();
}
$("login").onsubmit = (e) => {
  e.preventDefault();
  const name = $("player").value.trim();
  if (!name) return fieldError($("player"), "Введи имя");
  send(code ? "join" : "create", { code, name, title: $("roomTitle").value });
};
$("edit").onsubmit = (e) => {
  e.preventDefault();
  const title = $("newTitle").value.trim();
  if (!title) return fieldError($("newTitle"), "Введи название комнаты");
  send("settings", { title, limit: +$("capacity").value });
  $("settings").close();
};
function configure() {
  $("newTitle").value = state.title;
  $("capacity").min = Math.max(2, state.players.length);
  setCapacity(state.limit);
  $("settings").showModal();
}
function spin() {
  const left = $("left").value.trim() || "Холодно";
  const right = $("right").value.trim() || "Горячо";
  if (left.toLowerCase() === right.toLowerCase())
    return fieldError($("right"), "Выбери два разных полюса");
  send("spin", { left, right });
}
function vote() {
  send("vote", {
    value: Number(
      document.querySelector("article .wheel").getAttribute("aria-valuenow"),
    ),
  });
}
socket.on("notice", (msg) => {
  if ($("entry").open && msg.includes("имя")) fieldError($("player"), msg);
  else notice(msg);
});
socket.on("kicked", () => {
  state = null;
  $("settings").close();
  $("room").hidden = true;
  $("home").hidden = false;
  notice("Администратор исключил тебя из комнаты.");
  $("create").onclick = () => location.replace("./");
  $("create").textContent = "На главную";
  history.replaceState(null, "", "./");
});
socket.on("disconnect", () => {
  if (state) {
    $("room").inert = true;
    $("settings").close();
    $("lost").showModal();
  }
});
socket.on("connect_error", () => $("lost").showModal());

const colors = [
  "#69daff",
  "#ffc467",
  "#cd9dff",
  "#60ecc3",
  "#ff9bbd",
  "#91abff",
  "#f9f597",
  "#90ff89",
  "#ff9c6d",
  "#9bfff2",
  "#98bdff",
  "#fc95f9",
];
const button = (text, action) =>
  `<button class="primary" onclick="${action}">${text}</button>`;
function roomBar(g, admin) {
  return `<div class="bar"><h2>${esc(g.title)}</h2>
  <button id="copy" onclick="copyLink()"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5V4Q15 2 12 2H5Q2 2 2 5V12Q2 15 5 15"/><path class="check" d="M4 13l5 5L21 5" pathLength="1"/></svg><span>Скопировать ссылку</span></button>
  ${admin ? '<button onclick="configure()">Настройки</button>' : ""}
  <button onclick="location.assign('./')">Выйти</button></div>`;
}
function board(g, admin, lead, active) {
  const host = g.players.find((x) => x.id === g.lead);
  const result = g.phase === "result",
    guess = g.phase === "guess";
  const next = admin
    ? g.players.length > 1
      ? button(result ? "Следующий ход" : "Начать игру", "send('next')")
      : "<p>Для старта нужен ещё один игрок</p>"
    : "<p>Ждём, когда администратор начнёт ход</p>";
  if (g.phase === "wait")
    return `<h2>Собираем компанию</h2><p>Отправь друзьям ссылку на комнату.</p>${hosted && admin ? "<p>Оставь вкладку открытой до конца игры.</p>" : ""}${wheel({ target: 444, position: 454, interactive: true })}${next}`;
  const info = `<b>Ход ${g.n} · Ведущий — ${esc(host.name)}</b>`;
  if (g.phase === "choose")
    return (
      info +
      (lead
        ? `<h2>Выбери полюса</h2><div class="row"><input data-label="Холодно" id="left" maxlength="22"><input data-label="Горячо" id="right" maxlength="22"></div>${wheel()}${button("Крутить шкалу", "spin()")}`
        : "<h2>Ведущий выбирает полюса</h2>" + wheel())
    );
  const target = g.target;
  const position = result
    ? (g.votes[socket.id] ?? null)
    : lead
      ? target
      : guess
        ? (g.votes[socket.id] ?? 500)
        : null;
  const markers = result
    ? g.players.flatMap(({ id }, i) =>
        id !== socket.id && g.votes[id] != null
          ? [{ id, color: colors[i], angle: g.votes[id] }]
          : [],
      )
    : [];
  const title = result
    ? "Итоги хода"
    : g.hint
      ? esc(g.hint)
      : guess
        ? "Обсудите подсказку"
        : lead
          ? "Скажи ассоциацию вслух"
          : "Ждём подсказку";
  let content =
    info +
    `<h2>${title}</h2>${wheel({ position, target, markers, interactive: active })}
    <div class="row poles"><strong>${esc(g.left)}</strong><strong>${esc(g.right)}</strong></div>`;
  if (result) {
    if (g.points[socket.id] != null) {
      const points = g.points[socket.id];
      content += `<p class="earned">${lead ? "За подсказку" : points === 0 ? "Мимо" : points === 4 ? "В яблочко" : "Попадание"} · +${points} ${points === 0 ? "очков" : points === 1 ? "очко" : "очка"}</p>`;
    }
    return content + next;
  }
  if (g.phase === "hint" && lead)
    content += `<input id="hint" maxlength="48" data-label="Подсказка (необязательно)">${button("Открыть голосование", "send('hint',{hint:$('hint').value})")}`;
  if (active)
    content += `<p>Потяни стрелку или нажми на полукруг</p>${button("Подтвердить ответ", "vote()")}`;
  else if (guess)
    content += `<p>${lead ? "Идёт голосование" : "Ответ принят. Ждём остальных"}</p>`;
  return content;
}

function roster(g, admin) {
  const result = g.phase === "result",
    guess = g.phase === "guess";
  const count = g.players.filter((p) => p.ready).length;
  const total = g.players.length - 1;
  const progress = guess
    ? `<div class="votes" aria-live="polite">Ответили ${count} из ${total}<div style="--pct:${(100 * count) / total}%"></div></div>`
    : "";
  return `<h3>Игроки · ${g.players.length}/${g.limit}</h3>${progress}
  ${g.players
    .map((p, i) => {
      const mine = p.id === socket.id;
      const status = [
        g.admin === p.id ? "Админ" : "",
        g.lead === p.id ? "Ведущий" : "",
        guess && p.ready ? "Ответил" : "",
      ]
        .filter(Boolean)
        .join(" · ");
      const gain =
        result && g.points[p.id] != null
          ? `<span class="gain">+${g.points[p.id]}</span>`
          : "";
      const kick =
        admin && !mine
          ? `<button class="kick" aria-label="Исключить игрока ${esc(p.name)}" onclick="confirmAction(this,'Исключить игрока и сменить ссылку?',()=>send('kick',{id:'${p.id}'}))">×</button>`
          : "";
      const name = esc(p.name) + (mine ? " (ты)" : "");
      const label =
        result && p.ready
          ? `<button class="show-arrow" data-player="${p.id}" aria-pressed="false" aria-label="Выделить стрелку игрока ${esc(p.name)}">${name}</button>`
          : name;
      return `<div class="person" style="--color:${mine ? "#ff5257" : colors[i]}">
        <div class="name">${label}<small>${status}</small></div>
        <b>${gain}<span class="score"></span></b>${kick}</div>`;
    })
    .join("")}
  ${admin && g.undo ? `<button onclick="confirmAction(this,'Отменить ход и вернуть прежние очки?',()=>send('undo'))">Отменить ход</button>` : ""}`;
}

socket.on("state", (g) => {
  const prev = state;
  state = g;
  $("entry").close();
  $("home").hidden = true;
  $("room").hidden = false;
  history.replaceState(null, "", "#" + g.code);
  const id = socket.id,
    admin = id === g.admin,
    lead = g.lead === id;
  const same =
    prev && prev.n === g.n && prev.phase === g.phase && prev.lead === g.lead;
  const active = g.phase === "guess" && !lead && g.votes[id] == null;
  // Leave the active SVG mounted while other players vote, preserving pointer capture.
  if (!prev) {
    $("room").innerHTML =
      roomBar(g, admin) +
      '<div class="layout"><article></article><aside></aside></div>';
  } else if (
    prev.admin !== g.admin ||
    prev.title !== g.title ||
    prev.code !== g.code
  ) {
    document.querySelector(".bar").outerHTML = roomBar(g, admin);
    if (prev.code !== g.code)
      notice("Ссылка изменилась. Отправь друзьям новую.");
  }
  const article = document.querySelector("article"),
    aside = document.querySelector("aside");
  if (
    !same ||
    g.phase === "wait" ||
    g.phase === "result" ||
    g.votes[id] !== prev.votes[id]
  ) {
    article.innerHTML = board(g, admin, lead, active);
    setupFields(article);
    const control = article.querySelector('[role="slider"]');
    if (control) bindWheel(control);
    if (lead && g.phase === "hint") spinFan();
  }
  aside.innerHTML = roster(g, admin);
  const players = aside.querySelectorAll(".show-arrow");
  for (const player of players) {
    player.onclick = () => {
      const selected =
        player.getAttribute("aria-pressed") === "true"
          ? null
          : player.dataset.player;
      for (const item of players)
        item.setAttribute("aria-pressed", item.dataset.player === selected);
      for (const arrow of article.querySelectorAll("[data-marker],.arm")) {
        const owner = arrow.dataset.marker ?? id;
        arrow.style.opacity = selected && owner !== selected ? ".09" : "1";
      }
    };
  }
  aside.querySelectorAll(".score").forEach((el, i) => {
    const p = g.players[i],
      start = prev?.players.find((old) => old.id === p.id)?.score;
    roll(el, start ?? p.score, p.score);
  });
  if ($("settings").open) {
    $("capacity").min = Math.max(2, g.players.length);
    setCapacity(+$("capacity").value);
  }
});

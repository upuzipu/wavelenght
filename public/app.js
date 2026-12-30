const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
setupFields(document);
const setCapacity = setupCapacity();
let demoTarget = 237;
$("demo").innerHTML = wheel({
  key: "demo",
  target: demoTarget,
  position: 278,
  interactive: true,
});
const demoWheel = document.querySelector("#demo .wheel");
function demoScore(position) {
  const points = scoring.points(demoTarget, position);
  const text = points ? points + " очка" : "Мимо";
  if ($("demoScore").textContent !== text) $("demoScore").textContent = text;
}
bindWheel(demoWheel, demoScore);
bindMechanism(demoWheel, {
  target: demoTarget,
  onTurn(value) {
    demoTarget = value;
    demoScore(Number(demoWheel.getAttribute("aria-valuenow")));
  },
});
const hosted = typeof pagesSocket === "function";
const code = location.hash.slice(1);
const record = JSON.parse(sessionStorage.getItem("room") || "null");
const saved = code && record?.code === code ? record : null;
// randomUUID is unavailable on plain HTTP LAN addresses in the local mode.
const ticket =
  saved?.ticket ||
  (hosted
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(18)), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join(""));
const socket = hosted
  ? pagesSocket(ticket, saved)
  : io({ auth: { ticket }, reconnection: false });
const send = (type, data = {}) => socket.emit("action", { type, ...data });
let state;
// Pasting an invitation into the open home page only changes the fragment.
window.addEventListener("hashchange", () => {
  if (!state && code !== location.hash.slice(1)) location.reload();
});
if (code) {
  $("heading").textContent = "Вход по приглашению";
  $("titleField").hidden = true;
  $("create").textContent = $("enter").textContent = "Войти в комнату";
  if (!saved) $("entry").showModal();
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
const decks = {
  Фильмы: [
    "Фильмы для свидания",
    "Страшные фильмы",
    "Фильмы с неожиданным финалом",
    "Фильмы, которые хочется пересматривать",
    "Фильмы для всей семьи",
    "Фильмы с крутыми погонями",
    "Фильмы, над которыми плачут",
    "Фильмы с запоминающимся злодеем",
    "Фильмы для просмотра в кинотеатре",
    "Фильмы, которым нужно продолжение",
  ],
  Музыка: [
    "Песни для караоке",
    "Музыка для тренировки",
    "Песни для медленного танца",
    "Музыка для ночной поездки",
    "Песни, которые знают все",
    "Музыка для учёбы",
    "Песни для первого свидания",
    "Музыка для будильника",
    "Песни, которые заедают в голове",
    "Группы с яркими концертами",
  ],
  "Лига легенд": [
    "Чемпионы для новичка",
    "Чемпионы для игры в одиночку",
    "Самые раздражающие противники",
    "Чемпионы с трудными комбо",
    "Чемпионы с красивыми скинами",
    "Чемпионы для спасения союзника",
    "Чемпионы с сильным ультимейтом",
    "Чемпионы для игры в лесу",
    "Чемпионы, которых стоит банить",
    "Чемпионы для весёлого ARAM",
  ],
  Видеоигры: [
    "Игры для компании",
    "Игры, в которых легко сгореть",
    "Игры для слабого ноутбука",
    "Игры с захватывающим сюжетом",
    "Игры с трудными боссами",
    "Игры, где теряешь счёт времени",
    "Игры для спокойного вечера",
    "Игры с красивым миром",
    "Игры для первого стрима",
    "Игры, которые заслуживают ремейк",
  ],
  Сериалы: [
    "Сериалы на один вечер",
    "Сериалы с удачным финалом",
    "Сериалы, которые затягивают с первой серии",
    "Сериалы для фонового просмотра",
    "Сериалы с лучшими шутками",
    "Сериалы, где страшно за героев",
    "Сериалы с лишними сезонами",
    "Сериалы для просмотра с родителями",
    "Сериалы с классной заставкой",
    "Сериалы с неожиданными поворотами",
  ],
  Еда: [
    "Острые блюда",
    "Идеальный завтрак",
    "Еда для похода",
    "Начинки для пиццы",
    "Еда, которую сложно приготовить",
    "Еда для ночного перекуса",
    "Еда, которую неудобно есть на свидании",
    "Сладкие десерты",
    "Еда с сильным запахом",
    "Еда, которая вкуснее на следующий день",
  ],
  Путешествия: [
    "Города для выходных",
    "Места для отдыха зимой",
    "Вещи, которые нужны в самолёте",
    "Места для красивых фотографий",
    "Страны для гастротура",
    "Вещи, которые легко забыть дома",
    "Места для отдыха без телефона",
    "Места для медового месяца",
    "Способы путешествовать дёшево",
    "Сувениры, которые приятно получить",
  ],
  Спорт: [
    "Опасные виды спорта",
    "Спорт для дождливого дня",
    "Спорт, за которым интересно следить",
    "Спорт с дорогой экипировкой",
    "Спорт для двоих",
    "Утомительные упражнения",
    "Спорт, где нужна гибкость",
    "Спорт для пляжа",
    "Спорт, где важен рост",
    "Спорт, который легко освоить",
  ],
  Животные: [
    "Животные, которых хочется обнять",
    "Опасные животные",
    "Шумные животные",
    "Животные для маленькой квартиры",
    "Животные, с которыми трудно ужиться",
    "Животные, которые быстро бегают",
    "Животные с необычной внешностью",
    "Животные, которых сложно заметить",
    "Умные животные",
    "Животные с забавной походкой",
  ],
  Жизнь: [
    "Подарки лучшему другу",
    "Неловкие ситуации",
    "Уважительные причины опоздать",
    "Идеи для первого свидания",
    "Бесполезные покупки",
    "Раздражающие привычки",
    "Вещи, без которых трудно прожить неделю",
    "Странные места для сна",
    "Способы испортить вечеринку",
    "Занятия для ленивого воскресенья",
  ],
};
const topics = Object.values(decks).flat();
const poles =
  '<div class="row poles"><strong>Горячо</strong><strong>Холодно</strong></div>';
function drawTopic() {
  const field = $("topic");
  const pool = decks[$("category").value] || topics;
  const options = pool.filter((t) => t !== field.value.trim());
  field.value = options[Math.floor(Math.random() * options.length)];
  field.dispatchEvent(new Event("input"));
  $("draw").textContent = "Другая карточка";
}
function spin() {
  const topic = $("topic").value.trim();
  if (!topic) return fieldError($("topic"), "Введи тему или вытяни карточку");
  send("spin", { topic });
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
function reconnecting() {
  $("room").inert = true;
  $("home").hidden = true;
  $("reconnecting").hidden = false;
}
socket.on("reconnecting", reconnecting);
socket.on("expired", () => {
  sessionStorage.removeItem("room");
  location.reload();
});
function leaveRoom() {
  sessionStorage.removeItem("room");
  $("room").inert = true;
  setTimeout(() => location.replace("./"), 5000);
  send("leave");
}
document.querySelector(".logo").onclick = (e) => {
  if (state) {
    e.preventDefault();
    leaveRoom();
  }
};
socket.on("left", () => {
  state = null;
  setTimeout(() => location.replace("./"), 250);
});
socket.on("kicked", () => {
  sessionStorage.removeItem("room");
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
  if (state || saved) {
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
  <button id="copy" onclick="copyLink()"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5V4Q15 2 12 2H5Q2 2 2 5V12Q2 15 5 15"/><path class="check" d="M4 13l5 5L21 5" pathLength="1"/></svg><span>Скопировать ссылку</span></button>
  ${admin ? '<button aria-label="Настройки" onclick="configure()"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h4m4 0h10M3 18h10m4 0h4M3 12h10m4 0h4"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="15" cy="18" r="2"/></svg><span>Настройки</span></button>' : ""}
  <button aria-label="Выйти" onclick="leaveRoom()"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5"/></svg><span>Выйти</span></button></div>`;
}
function board(g, admin, lead, active) {
  const host = g.players.find((x) => x.id === g.lead);
  const result = g.phase === "result",
    guess = g.phase === "guess";
  const next = admin
    ? g.players.length > 1
      ? button(result ? "Следующий ход" : "Начать игру", "send('next')")
      : "<p>Для начала игры нужен ещё один игрок</p>"
    : "<p>Ждём, когда администратор начнёт ход</p>";
  if (g.phase === "wait")
    return `<h2>${g.players.length > 1 ? "Можно начинать" : "Ждём игроков"}</h2><p>Отправь друзьям ссылку на комнату</p>${wheel({ target: 444, position: 454, interactive: true })}${next}`;
  const info = `<b>Ход ${g.n} · Ведёт ${esc(host.name)}</b>`;
  if (g.phase === "choose")
    return (
      info +
      (lead
        ? `<h2>Выбери тему</h2>
          <div class="topic-picker">
            <input id="topic" data-label="Своя тема или карточка" maxlength="64">
            <select id="category" aria-label="Категория карточек" onchange="drawTopic()">
              <option value="">Все категории</option>
              ${Object.keys(decks)
                .map((name) => `<option>${name}</option>`)
                .join("")}
            </select>
            <button id="draw" onclick="drawTopic()">Взять карточку</button>
          </div>${wheel()}${poles}<p>Потяни за зубцы, чтобы раскрутить диск</p>${button("Крутить шкалу", "spin()")}`
        : "<h2>Ведущий выбирает тему</h2>" + wheel() + poles)
    );
  const target = g.target;
  const position = result
    ? (g.votes[g.self] ?? null)
    : (g.votes[g.self] ?? 500);
  const markers = result
    ? g.players.flatMap(({ id }, i) =>
        id !== g.self && g.votes[id] != null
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
          ? "Дай подсказку"
          : "Ждём подсказку";
  let content =
    info +
    `<div class="round-topic">${esc(g.topic || "")}</div><h2>${title}</h2>${wheel({ position, target, closed: !result, markers, interactive: active })}
    ${poles}`;
  if (result) {
    if (!lead && g.points[g.self] != null) {
      const points = g.points[g.self];
      content += `<p class="earned">${points === 0 ? "Мимо" : points === 4 ? "Точно в цель" : "Попадание"} · +${points} ${points === 0 ? "очков" : "очка"}</p>`;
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
  return `<h3>Игроки <span>${g.players.length} из ${g.limit}</span></h3>${progress}
  ${g.players
    .map((p, i) => {
      const mine = p.id === g.self;
      const status = [
        g.admin === p.id ? "Админ" : "",
        g.lead === p.id ? "Ведущий" : "",
        guess && p.ready ? "Ответил" : "",
        p.offline ? "Переподключение" : "",
      ]
        .filter(Boolean)
        .join(" · ");
      const gain =
        result && g.points[p.id] > 0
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
      return `<div class="person${mine ? " mine" : ""}${result && p.ready ? " marked" : ""}" style="--color:${colors[i]}">
        <div class="name">${label}<small>${status}</small></div>
        <b>${gain}<span class="score"></span></b>${kick}</div>`;
    })
    .join("")}
  ${admin && g.undo ? `<button onclick="confirmAction(this,'Отменить ход и вернуть прежние очки?',()=>send('undo'))">Отменить ход</button>` : ""}`;
}

socket.on("state", (g) => {
  const prev = state;
  state = g;
  sessionStorage.setItem(
    "room",
    JSON.stringify({ ticket, id: g.self, code: g.code, backup: socket.backup }),
  );
  $("room").inert = false;
  $("reconnecting").hidden = true;
  $("lost").close();
  if (prev && prev.admin !== g.admin && g.self === g.admin)
    notice("Теперь ты администратор комнаты.");
  $("entry").close();
  $("home").hidden = true;
  $("room").hidden = false;
  history.replaceState(null, "", "#" + g.code);
  const id = g.self,
    admin = id === g.admin,
    lead = g.lead === id;
  const same =
    prev &&
    prev.roundId === g.roundId &&
    prev.phase === g.phase &&
    prev.lead === g.lead;
  const active = g.phase === "guess" && !lead && g.votes[id] == null;
  // Leave the active SVG mounted while other players vote, preserving pointer capture.
  if (!prev) {
    $("room").innerHTML =
      roomBar(g, admin) +
      '<div class="layout"><article></article><aside aria-label="Счёт игроков"></aside></div>';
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
    const oldWheel = article.querySelector(".wheel");
    article.dataset.phase = g.phase;
    article.innerHTML = board(g, admin, lead, active);
    const draft = !prev && saved?.draft;
    if (draft && draft.roundId === g.roundId && draft.phase === g.phase) {
      for (const field of article.querySelectorAll("input, select"))
        field.value = draft[field.id] || "";
      if (lead && draft.open && ["hint", "guess"].includes(g.phase))
        setShutter(article.querySelector(".wheel"), 180);
      if (active && draft.position != null)
        article
          .querySelector(".wheel")
          .setAttribute("aria-valuenow", draft.position);
    }
    setupFields(article);
    const svg = article.querySelector(".wheel");
    if (active || g.phase === "wait") bindWheel(svg);
    if (g.phase === "wait") bindMechanism(svg, { target: 444 });
    else if (lead) {
      let seen = false;
      bindMechanism(svg, {
        target: g.target,
        startSpin: g.phase === "choose" ? spin : null,
        onTurn:
          g.phase === "hint"
            ? (target) => send("turn", { target, roundId: g.roundId })
            : null,
        onCover:
          g.phase === "hint"
            ? (closed) => {
                if (!closed) seen = true;
                article.querySelector("h2").textContent = seen
                  ? "Дай подсказку"
                  : "Потяни за бирюзовую ручку";
              }
            : null,
      });
    }
    if (!same)
      moveWheel(svg, oldWheel, g.phase === "hint" && prev?.phase === "choose");
  }
  aside.classList.toggle("admin", admin);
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

// Keep unfinished inputs and the unconfirmed arrow in this tab only.
addEventListener("pagehide", () => {
  const current = JSON.parse(sessionStorage.getItem("room") || "null");
  if (!state || !current) return;
  const draft = {
    roundId: state.roundId,
    phase: state.phase,
    open: document.querySelector("article .wheel")?.dataset.closed === "false",
    position: document
      .querySelector("article .wheel")
      ?.getAttribute("aria-valuenow"),
  };
  for (const field of document.querySelectorAll(
    "article input, article select",
  ))
    draft[field.id] = field.value;
  sessionStorage.setItem("room", JSON.stringify({ ...current, draft }));
});
addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
if (saved) {
  reconnecting();
  send("resume", { code });
}

const degrees = (n) => (n / scoring.max - 0.5) * 180;
const reducedMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

function targetFan(target) {
  const angle = (scoring.width * Math.PI) / (2 * scoring.max);
  const x = 225 * Math.sin(angle),
    y = -225 * Math.cos(angle);
  const colors = { 2: "#ffd05a", 3: "#ff873f", 4: "#8acaf1" };
  return `<g class="fan" transform="rotate(${degrees(target)})">
    ${scoring.bands
      .map((points, i) => {
        const rotation = ((i - 2) * 360 * angle) / Math.PI;
        return `<g transform="rotate(${rotation})">
        <path d="M0 0 L${-x} ${y} A225 225 0 0 1 ${x} ${y}Z" fill="${colors[points]}" stroke="${colors[points]}" stroke-width=".6"/>
        <text y="-201" font-size="19" font-weight="600" text-anchor="middle" fill="#192139">${points}</text>
      </g>`;
      })
      .join("")}
  </g>`;
}

const toothCount = 44;
function wheel({
  key = "game",
  target = null,
  position = 500,
  closed = target == null,
  markers = [],
  interactive = false,
} = {}) {
  const paint = (name) => "url(#" + key + name + ")";
  const angle = closed ? 0 : 180;
  const label = interactive
    ? "Перетащите стрелку или используйте клавиши со стрелками"
    : closed || target == null
      ? "Мишень скрыта"
      : "Центр мишени в " + Math.round(target / 10) + "% от левого края";
  return `<svg viewBox="-285 -286 570 355" class="wheel" data-closed="${closed}" fill="none" aria-label="${label}"
    ${interactive ? `tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="${scoring.max}" aria-valuenow="${position}"` : 'role="img"'}>
    <defs>
      <linearGradient id="${key}rim" x1=".1" y1="0" x2=".82" y2="1">
        <stop stop-color="#fafcff"/><stop offset=".19" stop-color="#838d98"/><stop offset=".47" stop-color="#454952"/><stop offset=".7" stop-color="#abb4bc"/><stop offset="1" stop-color="#505761"/>
      </linearGradient>
      <linearGradient id="${key}case" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="#646b74"/><stop offset=".06" stop-color="#454a53"/><stop offset=".45" stop-color="#2f333a"/><stop offset=".82" stop-color="#25282e"/><stop offset=".84" stop-color="#383c44"/><stop offset="1" stop-color="#22252b"/>
      </linearGradient>
      <linearGradient id="${key}face" x1=".06" y1=".04" x2=".94" y2="1">
        <stop stop-color="#cfd5dc"/><stop offset=".5" stop-color="#f0f3f6"/><stop offset="1" stop-color="#c3cbd3"/>
      </linearGradient>
      <radialGradient id="${key}shade" gradientUnits="userSpaceOnUse" cx="0" cy="3" r="229">
        <stop offset=".8" stop-opacity="0"/><stop offset=".95" stop-opacity=".04"/><stop offset=".985" stop-opacity=".2"/><stop offset="1" stop-opacity=".55"/>
      </radialGradient>
      <linearGradient id="${key}steel" x1=".25" y1="0" x2=".6" y2="1">
        <stop stop-color="#d8dee4"/><stop offset=".38" stop-color="#838992"/><stop offset=".72" stop-color="#b5bdc4"/><stop offset="1" stop-color="#535b63"/>
      </linearGradient>
      <linearGradient id="${key}red" x1=".25" y1="0" x2=".75" y2="1">
        <stop stop-color="#ff7968"/><stop offset=".12" stop-color="#f55343"/><stop offset=".66" stop-color="#de3325"/><stop offset="1" stop-color="#ad1d15"/>
      </linearGradient>
      <linearGradient id="${key}blade"><stop stop-color="#ff8170"/><stop offset=".42" stop-color="#ff4f37"/><stop offset=".55" stop-color="#de3020"/><stop offset="1" stop-color="#ab1c16"/></linearGradient>
      <linearGradient id="${key}cover" x1="0" x2=".8" y1=".1" y2="1">
        <stop stop-color="#92e2d9"/><stop offset=".5" stop-color="#62cbc3"/><stop offset="1" stop-color="#43a7a5"/>
      </linearGradient>
      <linearGradient id="${key}lever" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="#d5fff8"/><stop offset=".28" stop-color="#9bf2e3"/><stop offset=".77" stop-color="#6acabb"/><stop offset="1" stop-color="#308783"/>
      </linearGradient>
      <linearGradient id="${key}tooth" x1=".1" y1="0" x2=".85" y2=".9">
        <stop stop-color="#ffffff"/><stop offset=".4" stop-color="#c5cdd1"/><stop offset=".73" stop-color="#8f99a3"/><stop offset="1" stop-color="#464e58"/>
      </linearGradient>
      <path id="${key}cog" d="M-19-250Q-16-254-12-259L-5-266Q0-270 5-266L12-259Q16-254 19-250Z" fill="${paint("tooth")}" stroke="#626b77" stroke-width="1"/>
      <clipPath id="${key}top"><rect x="-275" y="-275" width="550" height="275" /></clipPath>
      <clipPath id="${key}window"><path d="M-225 0 A225 225 0 0 1 225 0Z"/></clipPath>
    </defs>
    <g clip-path="${paint("top")}">
      <g class="rotor">${Array.from({ length: toothCount }, (_, i) => `<use href="#${key}cog" transform="rotate(${((i + 0.5) * 360) / toothCount})"/>`).join("")}</g>
    </g>
    <path d="M-255 0A255 255 0 0 1 255 0V30Q255 52 233 52H-233Q-255 52-255 30Z" fill="#121419" stroke="#08090b" stroke-width="2"/>
    <path d="M-254 0A254 254 0 0 1 254 0V26Q254 46 234 46H-234Q-254 46-254 26Z" fill="${paint("case")}" stroke="${paint("rim")}" stroke-width="2"/>
    <path d="M-248 0A248 248 0 0 1 248 0V26Q248 40 234 40H-234Q-248 40-248 26Z" stroke="#fff" stroke-opacity=".09"/>
    <path d="M-235 0A235 235 0 0 1 235 0V4H-235Z" fill="#0c0e11" stroke="${paint("rim")}" stroke-width="1.5"/>
    <path d="M-230 0A230 230 0 0 1 230 0" stroke="#383b40" stroke-width="2"/>
    <g clip-path="${paint("window")}">
      <path d="M-225 0 A225 225 0 0 1 225 0Z" fill="${paint("face")}"/>
      ${target == null ? "" : targetFan(target)}
      <g class="shutter" transform="rotate(${angle})">
        <path d="M-227 0 A227 227 0 0 1 227 0Z" fill="${paint("cover")}"/>
        <path d="M-225 -2H225" stroke="#dcfff8" stroke-opacity=".48" stroke-width="2"/>
      </g>
      <rect x="-225" y="-225" width="450" height="225" fill="${paint("shade")}"/>
    </g>
    <path d="M-235 4H235" stroke="#8c959f"/>
    ${[-222, 222]
      .map(
        (x, i) => `<g transform="translate(${x} 22)">
      <circle r="8" fill="#121418" stroke="#55595d"/>
      <circle r="6" fill="${paint("steel")}"/>
      <path transform="rotate(${i ? 30 : -42})" stroke="#31343a" stroke-width="1.75" stroke-linecap="round" d="M-4 0H4"/>
    </g>`,
      )
      .join("")}
    <path class="gear-grip" d="M-258 0 A258 258 0 0 1 258 0" stroke="transparent" stroke-width="48"/>
    <g class="handle" transform="rotate(${angle})">
      <circle cx="-222" r="10" fill="#204243"/>
      <rect x="-279" y="-7" width="65" height="14" rx="6" fill="${paint("lever")}" stroke="#398b89"/>
      <path d="M-272-4h52" stroke="white" stroke-opacity=".5" stroke-linecap="round"/>
      <rect class="handle-grip" x="-284" y="-25" width="82" height="50" rx="14" fill="transparent"/>
    </g>
    ${markers.map(({ angle, color, id }) => `<g data-marker="${id}" transform="rotate(${degrees(angle)})" stroke="#101935" stroke-width="6"><path d="M0 0V-181"/><path d="M0 0V-181" stroke="${color}" stroke-width="3"/><circle cy="-181" r="6" fill="${color}" stroke-width="2"/></g>`).join("")}
    ${position == null ? "" : `<g class="arm" transform="rotate(${degrees(position)})"><path d="M-10 0 -3.2 -186 Q0 -193 3.2 -186 L10 0Z" stroke="#b12529" stroke-width="1.5" fill="${paint("blade")}"/></g>`}
    <g class="knob">
      <circle cy="2" r="46" fill="#121418" stroke="#090a0d" stroke-width="2"/>
      <circle r="44" stroke="${paint("rim")}" stroke-width="3" fill="#25272e"/>
      <circle r="40" fill="${paint("red")}" stroke="#701912" stroke-width="1.5"/>
      <circle r="35.5" stroke="#721710" stroke-width="1" stroke-opacity=".55"/>
      <circle r="34" fill="${paint("red")}" stroke="#ffa999" stroke-opacity=".5"/>
      ${Array.from({ length: 18 }, (_, i) => `<circle r="${6 + i * 1.5}" stroke="#671710" stroke-width=".55" stroke-opacity=".2"/>`).join("")}
      <circle r="5" fill="#b82319" stroke="#fc6856" />
    </g>
  </svg>`;
}

function localPoint(svg, e) {
  return new DOMPoint(e.clientX, e.clientY).matrixTransform(
    svg.getScreenCTM().inverse(),
  );
}
function bindWheel(svg, onChange) {
  const arm = svg.querySelector(".arm");
  let pointer = null;
  const get = () => Number(svg.getAttribute("aria-valuenow"));
  function set(n, notify = true) {
    const value = Math.max(0, Math.min(scoring.max, Math.round(n)));
    if (notify && Math.floor(value / 50) !== Math.floor(get() / 50))
      playEffect("tooth", 0.1, 0.82);
    svg.setAttribute("aria-valuenow", value);
    svg.setAttribute(
      "aria-valuetext",
      Math.round(value / 10) + "% от левого края",
    );
    if (notify) onChange?.(value);
    arm.setAttribute("transform", "rotate(" + degrees(value) + ")");
  }
  set(get(), false);
  function move(e) {
    if (pointer !== e.pointerId) return;
    const { x, y } = localPoint(svg, e);
    if (Math.hypot(x, y) < 22 || (y > 0 && Math.abs(x) < 22)) return;
    set((scoring.max * Math.atan2(Math.max(0, -y), -x)) / Math.PI);
  }
  svg.onpointerdown = (e) => {
    if (e.button !== 0 || pointer !== null || !e.isPrimary || svg.dataset.drag)
      return;
    pointer = e.pointerId;
    svg.setPointerCapture(pointer);
    svg.classList.add("held", "pointer");
    svg.focus({ preventScroll: true });
    move(e);
  };
  svg.onpointermove = move;
  svg.onlostpointercapture = (e) => {
    if (e.pointerId === pointer) {
      pointer = null;
      svg.classList.remove("held");
    }
  };
  svg.onblur = () => svg.classList.remove("pointer");
  svg.onkeydown = (e) => {
    svg.classList.remove("pointer");
    const step = e.shiftKey ? 25 : 5;
    const n = {
      ArrowRight: get() + step,
      ArrowUp: get() + step,
      ArrowLeft: get() - step,
      ArrowDown: get() - step,
      Home: 0,
      End: scoring.max,
    }[e.key];
    if (typeof n === "number") {
      e.preventDefault();
      set(n);
    }
  };
}
// Original mechanical effects rendered with sfx-skill.
const effects = new Map(),
  lastPlayed = new Map();
let sound, master;
const soundButton = document.getElementById("sound");
function soundSetting(enabled) {
  soundButton.setAttribute("aria-pressed", enabled);
  soundButton.title = enabled ? "Выключить звук" : "Включить звук";
}
soundSetting(localStorage.getItem("mute") !== "1");
function unlockSound() {
  if (
    !window.AudioContext ||
    soundButton.getAttribute("aria-pressed") !== "true"
  )
    return;
  if (!sound) {
    sound = new AudioContext();
    master = sound.createGain();
    master.connect(sound.destination);
    for (const name of ["tooth", "roll", "slide", "stop"]) {
      fetch("./" + name + ".wav")
        .then((r) => r.arrayBuffer())
        .then((bytes) => sound.decodeAudioData(bytes))
        .then((buffer) => effects.set(name, buffer))
        .catch(() => console.warn("Не удалось загрузить звук", name));
    }
  }
  if (sound.state === "suspended") sound.resume();
}
for (const event of ["pointerdown", "keydown"])
  addEventListener(event, unlockSound, { capture: true });
soundButton.onclick = () => {
  const muted = soundButton.getAttribute("aria-pressed") === "true";
  localStorage.setItem("mute", muted ? "1" : "0");
  soundSetting(!muted);
  if (master) master.gain.value = muted ? 0 : 1;
  if (!muted) {
    unlockSound();
    playEffect("stop", 0.45, 1);
  }
};
function playEffect(name, volume, pitch = 1, interval = 0.024) {
  if (
    soundButton.getAttribute("aria-pressed") !== "true" ||
    sound?.state !== "running" ||
    document.hidden
  )
    return;
  if (
    !effects.has(name) ||
    sound.currentTime - (lastPlayed.get(name) ?? -1) < interval
  )
    return;
  lastPlayed.set(name, sound.currentTime);
  const source = sound.createBufferSource(),
    gain = sound.createGain();
  source.buffer = effects.get(name);
  source.playbackRate.value = pitch * (0.97 + 0.06 * Math.random());
  gain.gain.value = volume;
  source.connect(gain).connect(master);
  source.start();
}

function rotate(part, angle) {
  part.setAttribute("transform", "rotate(" + angle + ")");
}
function angleOf(part) {
  return part.transform.baseVal[0]?.angle ?? 0;
}
function setShutter(svg, angle) {
  rotate(svg.querySelector(".shutter"), angle);
  rotate(svg.querySelector(".handle"), angle);
  svg.dataset.closed = String(angle === 0);
}
function setRotor(svg, angle) {
  const rotor = svg.querySelector(".rotor");
  const tooth = (n) => Math.round((n * toothCount) / 360);
  const travel = Math.abs(angle - angleOf(rotor));
  if (travel > 3)
    playEffect("roll", 0.45, 0.85 + Math.min(travel, 12) / 30, 0.135);
  if (tooth(angle) !== tooth(angleOf(rotor)))
    playEffect("tooth", travel > 3 ? 0.12 : 0.23);
  rotate(rotor, angle);
}
function animatePart(svg, duration, draw) {
  if (reducedMotion() || !duration) {
    draw(1);
    return Promise.resolve();
  }
  const start = performance.now();
  return new Promise((resolve) => {
    function frame(now) {
      if (!svg.isConnected) return resolve();
      const t = Math.min(1, (now - start) / duration);
      draw(t);
      if (t < 1) requestAnimationFrame(frame);
      else resolve();
    }
    frame(start);
  });
}
async function shutter(svg, from, to) {
  if (Math.abs(to - from) > 45 && !reducedMotion())
    playEffect("slide", 0.19, 1, 0.3);
  await animatePart(svg, (520 * Math.abs(to - from)) / 180, (t) => {
    setShutter(svg, from + (to - from) * t * t * (3 - 2 * t));
  });
  if (svg.isConnected) playEffect("stop", 0.64, to === 0 ? 0.89 : 1.04);
}
async function spinDisk(svg, from, direction) {
  await animatePart(svg, 1450, (t) => {
    setRotor(svg, from + direction * 360 * (1 - (1 - t) ** 2.5));
  });
}
async function moveWheel(svg, old, spinning) {
  if (!old || reducedMotion()) return;
  const start = angleOf(old.querySelector(".shutter"));
  const end = svg.dataset.closed === "true" ? 0 : 180;
  const button = svg.closest("article")?.querySelector(".primary");
  svg.dataset.busy = "true";
  if (button) button.disabled = true;
  if (start > 0 && (!end || spinning)) {
    // When closing, keep the old face in place until the screen covers it.
    const fan = old.querySelector(".fan");
    const next = svg.querySelector(".fan");
    if (next) next.style.display = "none";
    const cover = svg.querySelector(".shutter");
    if (fan) cover.before(fan);
    await shutter(svg, start, 0);
    fan?.remove();
    if (next) next.style.display = "";
  }
  if (spinning) {
    setShutter(svg, 0);
    await spinDisk(
      svg,
      angleOf(old.querySelector(".rotor")),
      old.spinDirection || 1,
    );
  }
  if (end && (spinning || start !== end))
    await shutter(svg, spinning ? 0 : start, end);
  if (button) button.disabled = false;
  delete svg.dataset.busy;
}

// Keep the two mechanical grips separate from the red needle. Only capture a
// pointer that starts on the corresponding grip, even if it then leaves the SVG.
function bindMechanism(svg, { target, startSpin, onTurn, onCover } = {}) {
  const lever = svg.querySelector(".handle");
  const rim = svg.querySelector(".gear-grip");
  const rotor = svg.querySelector(".rotor");
  const fan = svg.querySelector(".fan");
  const slider = svg.getAttribute("role") === "slider";
  const canTurn = !!(startSpin || onTurn || slider);
  if (canTurn && fan) {
    fan.id = svg.closest("#demo") ? "demoSector" : "roomSector";
    fan.insertAdjacentHTML(
      "afterend",
      `<use href="#${fan.id}" transform="rotate(180)"/>`,
    );
  }
  const control = svg.closest("article")?.querySelector(".primary");
  const lock = (busy) => {
    if (busy) svg.dataset.busy = "true";
    else delete svg.dataset.busy;
    if (control && !slider) control.disabled = busy;
  };
  if (!slider) svg.setAttribute("role", "group");
  function describe() {
    const closed = svg.dataset.closed === "true";
    lever.setAttribute(
      "aria-label",
      closed ? "Открыть мишень" : "Закрыть мишень",
    );
    if (!slider)
      svg.setAttribute(
        "aria-label",
        closed || target == null
          ? "Мишень скрыта"
          : "Центр мишени в " + Math.round(target / 10) + "% от левого края",
      );
    onCover?.(closed);
  }
  describe();
  function grip(el, name, label) {
    el.classList.add("grip");
    el.insertAdjacentHTML("afterbegin", "<title>" + label + "</title>");
    if (!slider) {
      el.setAttribute("role", "button");
      el.setAttribute("tabindex", "0");
      if (el === rim) el.setAttribute("aria-label", label);
      el.onkeydown = (e) => {
        if (["Enter", " "].includes(e.key)) {
          e.preventDefault();
          if (!e.repeat) activate(name);
        }
      };
    }
    el.onpointerdown = (e) => {
      e.stopPropagation();
      if (
        e.button !== 0 ||
        !e.isPrimary ||
        svg.dataset.busy ||
        svg.dataset.drag ||
        svg.classList.contains("held")
      )
        return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      svg.dataset.drag = name;
      const origin = localPoint(svg, e);
      const start = angleOf(el === lever ? lever : rotor);
      const polar = ({ x, y }) => (Math.atan2(-y, -x) * 180) / Math.PI;
      let previous = polar(origin),
        moved = false,
        delta = 0,
        velocity = 0,
        time = e.timeStamp;
      el.onpointermove = (event) => {
        if (event.pointerId !== e.pointerId) return;
        const point = localPoint(svg, event);
        if (
          !moved &&
          Math.hypot(event.clientX - e.clientX, event.clientY - e.clientY) < 4
        )
          return;
        moved = true;
        if (el === lever) {
          // A horizontal swipe across the diameter works as well as an arc.
          const radius = Math.max(1, Math.hypot(origin.x, origin.y));
          const height = Math.max(0, -point.y);
          const reach = Math.max(radius - height, Math.hypot(point.x, height));
          const angle = (Math.acos(-point.x / reach) * 180) / Math.PI;
          playEffect("slide", 0.16, 1.1, 0.3);
          setShutter(svg, angle);
        } else {
          if (Math.hypot(point.x, point.y) < 40) return;
          const angle = polar(point);
          const change = ((angle - previous + 540) % 360) - 180;
          velocity = change / Math.max(8, event.timeStamp - time);
          time = event.timeStamp;
          previous = angle;
          delta += change;
          turn(start, delta);
        }
      };
      el.onpointerup =
        el.onpointercancel =
        el.onlostpointercapture =
          (event) => {
            if (event.pointerId !== e.pointerId) return;
            el.onpointermove =
              el.onpointerup =
              el.onpointercancel =
              el.onlostpointercapture =
                null;
            delete svg.dataset.drag;
            if (event.type !== "pointerup") {
              if (el === lever) setShutter(svg, start);
              else turn(start, 0);
              return;
            }
            if (!moved) return activate(name);
            if (el === lever)
              return settleCover(angleOf(lever) >= 90 ? 180 : 0);
            if (Math.abs(delta) < 1) {
              turn(start, 0);
              return;
            }
            const speed =
              event.timeStamp - time < 85
                ? Math.max(-0.8, Math.min(0.8, velocity))
                : 0;
            settleDisk(start, delta, Math.abs(speed) > 0.22 ? speed * 135 : 0);
          };
    };
  }
  function turn(start, delta) {
    setRotor(svg, start + delta);
    if (fan) rotate(fan, degrees(target) + delta);
  }
  async function settleDisk(start, delta, glide) {
    if (startSpin) {
      svg.spinDirection = Math.sign(delta) || 1;
      startSpin();
      return;
    }
    lock(true);
    // Opposite faces of the disk repeat every half turn. Settle far enough
    // from either edge that all five scoring sectors are visible.
    const raw = target + ((delta + glide) * scoring.max) / 180;
    const wrapped = ((raw % scoring.max) + scoring.max) % scoring.max;
    const next = Math.max(
      scoring.margin,
      Math.min(scoring.max - scoring.margin, Math.round(wrapped)),
    );
    const extra = glide + ((next - wrapped) * 180) / scoring.max;
    if (Math.abs(extra) > 0.1)
      await animatePart(svg, Math.abs(extra) > 90 ? 1050 : 280, (t) =>
        turn(start, delta + extra * (1 - (1 - t) ** 2.4)),
      );
    if (!svg.isConnected) return;
    target = next;
    rotate(fan, degrees(target));
    onTurn?.(target);
    describe();
    lock(false);
  }
  async function settleCover(to) {
    lock(true);
    await shutter(svg, angleOf(lever), to);
    describe();
    lock(false);
  }
  function activate(name) {
    if (svg.dataset.busy || svg.dataset.drag) return;
    if (name === "lever") settleCover(angleOf(lever) > 90 ? 0 : 180);
    else settleDisk(angleOf(rotor), 0, 210 + Math.random() * 110);
  }
  grip(lever, "lever", "Потяни ручку, чтобы открыть или закрыть мишень");
  if (canTurn) grip(rim, "disk", "Потяни за зубцы, чтобы повернуть диск");
  if (slider) {
    svg.setAttribute("aria-keyshortcuts", "Enter Space");
    svg.setAttribute(
      "aria-description",
      "Enter крутит диск, пробел открывает и закрывает мишень.",
    );
    svg.addEventListener("keydown", (event) => {
      if (!["Enter", " "].includes(event.key)) return;
      event.preventDefault();
      if (!event.repeat) activate(event.key === "Enter" ? "disk" : "lever");
    });
  }
}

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
    <g class="handle" transform="rotate(${angle})">
      <circle cx="-222" r="10" fill="#204243"/>
      <rect x="-279" y="-7" width="65" height="14" rx="6" fill="${paint("lever")}" stroke="#398b89"/>
      <path d="M-272-4h52" stroke="white" stroke-opacity=".5" stroke-linecap="round"/>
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

function bindWheel(svg, onChange) {
  const arm = svg.querySelector(".arm");
  let pointer = null;
  const get = () => Number(svg.getAttribute("aria-valuenow"));
  function set(n, notify = true) {
    const value = Math.max(0, Math.min(scoring.max, Math.round(n)));
    if (notify && Math.floor(value / 50) !== Math.floor(get() / 50))
      clickSound(0.45, 0.82);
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
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.getScreenCTM().inverse(),
    );
    if (Math.hypot(x, y) < 22 || (y > 0 && Math.abs(x) < 22)) return;
    set((scoring.max * Math.atan2(Math.max(0, -y), -x)) / Math.PI);
  }
  svg.onpointerdown = (e) => {
    if (e.button !== 0 || pointer !== null) return;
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
// A short impact with two damped resonances. Use the same sample at a
// lower pitch for the shutter stops and at a higher pitch for each tooth.
let sound,
  impact,
  lastClick = -1;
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
    impact = sound.createBuffer(
      1,
      Math.ceil(sound.sampleRate * 0.065),
      sound.sampleRate,
    );
    const samples = impact.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      const t = i / sound.sampleRate;
      samples[i] =
        0.4 * (Math.random() * 2 - 1) * Math.exp(-t * 530) +
        0.29 * Math.sin(t * 4650) * Math.exp(-t * 105) +
        0.21 * Math.sin(t * 10900) * Math.exp(-t * 260);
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
  if (!muted) {
    unlockSound();
    clickSound(1, 0.8);
  }
};
function clickSound(volume, pitch) {
  if (
    soundButton.getAttribute("aria-pressed") !== "true" ||
    sound?.state !== "running" ||
    document.hidden
  )
    return;
  if (sound.currentTime - lastClick < 0.015) return;
  lastClick = sound.currentTime;
  const source = sound.createBufferSource(),
    gain = sound.createGain();
  source.buffer = impact;
  source.playbackRate.value = pitch * (0.97 + 0.06 * Math.random());
  gain.gain.value = volume * 0.42;
  source.connect(gain).connect(sound.destination);
  source.start();
}

function rotate(part, angle) {
  part.setAttribute("transform", "rotate(" + angle + ")");
}
function animatePart(svg, duration, draw) {
  if (reducedMotion()) {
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
  const parts = svg.querySelectorAll(".shutter,.handle");
  await animatePart(svg, (520 * Math.abs(to - from)) / 180, (t) => {
    const angle = from + (to - from) * t * t * (3 - 2 * t);
    for (const part of parts) rotate(part, angle);
  });
  if (svg.isConnected) clickSound(1.3, to === 0 ? 0.55 : 0.65);
}
async function spinDisk(svg) {
  const rotor = svg.querySelector(".rotor");
  let previous = 0;
  await animatePart(svg, 1680, (t) => {
    const turns = 1 - (1 - t) ** 2.5;
    rotate(rotor, turns * 360);
    const tooth = Math.floor(turns * toothCount);
    if (tooth !== previous) clickSound(0.73 - 0.26 * t, 1.1 - 0.18 * t);
    previous = tooth;
  });
}
async function moveWheel(svg, old, spinning) {
  if (!old || reducedMotion()) return;
  const start = old.querySelector(".shutter").transform.baseVal[0].angle;
  const end = svg.dataset.closed === "true" ? 0 : 180;
  const button = svg.closest("article")?.querySelector(".primary");
  if (spinning && button) button.disabled = true;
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
    for (const part of svg.querySelectorAll(".shutter,.handle"))
      rotate(part, 0);
    await spinDisk(svg);
  }
  if (end && (spinning || start !== end))
    await shutter(svg, spinning ? 0 : start, end);
  if (button) button.disabled = false;
}

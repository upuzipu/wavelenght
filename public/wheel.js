const degrees = (n) => (n / scoring.max - 0.5) * 180;
const reducedMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

function targetFan(target) {
  const angle = (scoring.width * Math.PI) / (2 * scoring.max);
  const x = 225 * Math.sin(angle),
    y = -225 * Math.cos(angle);
  const colors = { 2: "#ffbf24", 3: "#ff6a20", 4: "#83d6f6" };
  return `<g class="fan" transform="rotate(${degrees(target)})">
    ${scoring.bands
      .map((points, i) => {
        const rotation = ((i - 2) * 360 * angle) / Math.PI;
        return `<g transform="rotate(${rotation})">
        <path d="M0 0 L${-x} ${y} A225 225 0 0 1 ${x} ${y}Z" fill="${colors[points]}" stroke="${colors[points]}" stroke-width=".6"/>
        <text y="-201" font-size="18" font-weight="800" text-anchor="middle" fill="#192139">${points}</text>
      </g>`;
      })
      .join("")}
  </g>`;
}

function wheel({
  key = "game",
  target = null,
  position = null,
  markers = [],
  interactive = false,
} = {}) {
  const paint = (name) => "url(#" + key + name + ")";
  const label = interactive
    ? "Перетащите стрелку или используйте клавиши со стрелками"
    : target == null
      ? "Мишень скрыта"
      : "Центр мишени в " + Math.round(target / 10) + "% от левого края";
  return `<svg viewBox="-264 -263 528 333" class="wheel" fill="none" aria-label="${label}"
    ${interactive ? `tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="${scoring.max}" aria-valuenow="${position}"` : 'role="img"'}>
    <defs>
      <linearGradient id="${key}rim"><stop stop-color="#61ddff"/><stop offset=".46" stop-color="#a9acff"/><stop offset="1" stop-color="#ff70d4"/></linearGradient>
      <linearGradient id="${key}case" x2="0" y2="1">
        <stop stop-color="#49557e"/><stop offset=".04" stop-color="#1b2646"/><stop offset=".5" stop-color="#10192e"/><stop offset=".85" stop-color="#212941"/><stop offset="1" stop-color="#0b1023"/>
      </linearGradient>
      <radialGradient id="${key}face" cy="99%" r="99%" gradientTransform="translate(-.5 0) scale(2 1)">
        <stop stop-color="#fff5c8"/><stop offset=".86" stop-color="#faedc3"/><stop offset=".97" stop-color="#ecdbab"/><stop offset="1" stop-color="#bdae8f"/>
      </radialGradient>
      <linearGradient id="${key}steel" x2="0" y2="1"><stop stop-color="#eaffff"/><stop offset=".4" stop-color="#7fece1"/><stop offset="1" stop-color="#349caa"/></linearGradient>
      <linearGradient id="${key}red" x1=".2" y1="0" x2=".7" y2="1"><stop stop-color="#ffab89"/><stop offset=".13" stop-color="#ff5140"/><stop offset=".63" stop-color="#ec2431"/><stop offset="1" stop-color="#a00e29"/></linearGradient>
      <linearGradient id="${key}blade"><stop stop-color="#ff7860"/><stop offset=".43" stop-color="#ff4835"/><stop offset=".5" stop-color="#e5292c"/><stop offset="1" stop-color="#c00a22"/></linearGradient>
      <clipPath id="${key}window"><path d="M-225 0 A225 225 0 0 1 225 0Z"/></clipPath>
    </defs>
    <path d="M-251 0A251 251 0 0 1 251 0Q251 31 230 36 Q0 66-230 36 Q-251 31-251 0Z" fill="${paint("case")}" stroke="${paint("rim")}" stroke-width="2"/>
    <path d="M-231 0A231 231 0 0 1 231 0Z" fill="#080d20" stroke="#38415d" stroke-width="2"/>
    <g clip-path="${paint("window")}">
      <path d="M-225 0 A225 225 0 0 1 225 0Z" fill="${paint("face")}"/>
      ${target == null ? "" : targetFan(target)}
      <path d="M-224 0 A224 224 0 0 1 224 0" stroke="#5b411c" stroke-opacity=".14" stroke-width="5"/>
    </g>
    <path d="M-224 1H224" stroke="#06091b" stroke-width="3"/>
    <path d="M-232 0h22v9a11 11 0 0 1-22 0ZM210 0h22v9a11 11 0 0 1-22 0Z" fill="${paint("steel")}"/>
    ${markers.map(({ angle, color, id }) => `<g data-marker="${id}" transform="rotate(${degrees(angle)})" stroke="#101935" stroke-width="6"><path d="M0 0V-181"/><path d="M0 0V-181" stroke="${color}" stroke-width="3"/><circle cy="-181" r="6" fill="${color}" stroke-width="2"/></g>`).join("")}
    ${position == null ? "" : `<g class="arm" transform="rotate(${degrees(position)})"><path d="M-10 0 -3.2 -186 Q0 -193 3.2 -186 L10 0Z" stroke="#b12529" stroke-width="1.5" fill="${paint("blade")}"/></g>`}
    <g class="knob">
      <circle r="51" fill="#570c20"/><circle cy="-3" r="49" fill="${paint("red")}" stroke="#96132b" stroke-width="2"/>
      <circle cy="-1" r="40" fill="#ae142b" stroke="#ff6862" stroke-width="1.2"/>
      <circle cy="1" r="38" fill="${paint("red")}"/>
      <path d="M-42 -19Q-35 -38 -14 -45" stroke="#ffe0bf" stroke-linecap="round" stroke-width="3" opacity=".8"/>
    </g>
  </svg>`;
}

function bindWheel(svg) {
  const arm = svg.querySelector(".arm");
  let pointer = null;
  const get = () => Number(svg.getAttribute("aria-valuenow"));
  function set(n) {
    const value = Math.max(0, Math.min(scoring.max, Math.round(n)));
    svg.setAttribute("aria-valuenow", value);
    svg.setAttribute(
      "aria-valuetext",
      Math.round(value / 10) + "% от левого края",
    );
    arm.setAttribute("transform", "rotate(" + degrees(value) + ")");
  }
  set(get());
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
    svg.classList.add("held");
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
  svg.onkeydown = (e) => {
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
function spinFan() {
  const fan = document.querySelector("article .fan");
  if (!fan || reducedMotion()) return;
  const end = fan.getAttribute("transform").slice(7, -1);
  const frames = [-72, 72, -72, end].map((n) => ({
    transform: "rotate(" + n + "deg)",
  }));
  for (const el of [fan, document.querySelector("article .arm")]) {
    el.animate(frames, { duration: 1350, easing: "ease-in-out" });
  }
}

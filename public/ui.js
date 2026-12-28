// DOM ports of Bencho's free Label Input, Rolling Counter and Toast Stack.
// Copyright (c) 2026 Lorenzo Cabra. MIT, see BENCHO-LICENSE.txt.
function setupFields(parent) {
  for (const input of parent.querySelectorAll("input[data-label]")) {
    const text = input.dataset.label;
    const box = document.createElement("label");
    box.className = "lbi";
    input.before(box);
    input.setAttribute("aria-label", text);
    input.placeholder = " ";
    box.innerHTML = `<svg class="lbi-ring" aria-hidden="true"><path/><path/><path class="lbi-gap" pathLength="1"/><path class="lbi-gap" pathLength="1"/></svg>
    <span aria-hidden="true" class="lbi-label">${[...text].map((c, i) => `<span style="--i:${i}">${c}</span>`).join("")}</span>`;
    box.append(input);
    const label = box.querySelector(".lbi-label");
    // Split the top stroke in two so the notch opens from the middle.
    function draw() {
      const W = box.clientWidth,
        H = box.clientHeight,
        r = 14,
        a = 13,
        R = W - 1,
        B = H - 1,
        mid = W / 2;
      const x0 = 11,
        x1 = Math.min(W - r, 16 + label.offsetWidth * 0.78 + 5);
      const nm = (x0 + x1) / 2;
      const paths = [
        `M${x1},1 L${W - r},1 A${a},${a} 0 0 1 ${R},${r} L${R},${H - r} A${a},${a} 0 0 1 ${W - r},${B} L${mid},${B}`,
        `M${x0},1 L${r},1 A${a},${a} 0 0 0 1,${r} L1,${H - r} A${a},${a} 0 0 0 ${r},${B} L${mid},${B}`,
        `M${nm},1 L${x0},1`,
        `M${nm},1 L${x1},1`,
      ];
      box
        .querySelectorAll("path")
        .forEach((path, i) => path.setAttribute("d", paths[i]));
    }
    const observer = new ResizeObserver(draw);
    observer.observe(box);
    observer.observe(label);
    input.oninput = () => {
      box.classList.remove("invalid");
      input.removeAttribute("aria-invalid");
    };
  }
}
function fieldError(input, message) {
  input.focus();
  input.setAttribute("aria-invalid", "true");
  input.parentElement.classList.add("invalid");
  if (!reducedMotion())
    input.parentElement.animate(
      [0, -6, 5, -3, 0].map((x) => ({ transform: "translateX(" + x + "px)" })),
      260,
    );
  notice(message);
}

function roll(el, start, value) {
  el.setAttribute("aria-label", value);
  if (start === value || reducedMotion()) {
    el.textContent = value;
    return;
  }
  const cols = Array.from(
    { length: Math.max(String(start).length, String(value).length) },
    (_, p) => {
      const pos = Math.floor(start / 10 ** p);
      return { pos, vel: 0, target: Math.floor(value / 10 ** p) };
    },
  );
  el.innerHTML = cols
    .map(
      () =>
        '<span class="rct-col" aria-hidden="true"><span class="rct-strip">0\n1\n2\n3\n4\n5\n6\n7\n8\n9\n0</span></span>',
    )
    .join("");
  const strips = Array.from(el.querySelectorAll(".rct-strip")).reverse();
  const then = performance.now();
  let prev = 0;
  function tick(t) {
    if (!el.isConnected || !el.contains(strips[0])) return;
    const dt = prev ? Math.min(2.5, Math.max(0, (t - prev) / 16.67)) : 1;
    prev = t;
    let busy = false;
    cols.forEach((c, p) => {
      if (t >= then + p * 45) {
        c.vel += (c.target - c.pos) * 0.152 * dt;
        c.vel *= Math.pow(0.71, dt);
        c.pos += c.vel * dt;
      }
      if (Math.abs(c.target - c.pos) < 0.004 && Math.abs(c.vel) < 0.004) {
        c.pos = c.target;
        c.vel = 0;
      } else busy = true;
      const m = ((c.pos % 10) + 10) % 10;
      const smear = Math.min(3, Math.abs(c.vel) * 2.4);
      strips[p].style.transform = `translateY(${-m * 1.35}em)`;
      strips[p].style.filter =
        smear > 0.15 ? `blur(${smear.toFixed(2)}px)` : "";
    });
    if (busy) requestAnimationFrame(tick);
    else el.textContent = value;
  }
  tick(then);
}
function setupCapacity() {
  const input = $("capacity"),
    counter = $("places");
  function set(n) {
    const from = +input.value;
    input.value = Math.min(+input.max, Math.max(+input.min, n));
    counter.setAttribute("aria-valuenow", input.value);
    counter.setAttribute("aria-valuemin", input.min);
    roll(counter, from || +input.value, +input.value);
  }
  let timer;
  function release() {
    clearTimeout(timer);
  }
  for (const btn of document.querySelectorAll("[data-step]")) {
    const bump = () => set(+input.value + Number(btn.dataset.step));
    btn.onclick = (e) => {
      if (!e.detail) bump();
    };
    btn.onpointerdown = (e) => {
      if (e.button !== 0) return;
      release();
      bump();
      const start = performance.now();
      const repeat = () => {
        bump();
        timer = setTimeout(repeat, performance.now() - start > 900 ? 90 : 160);
      };
      timer = setTimeout(repeat, 380);
    };
    btn.onpointerleave = btn.onpointerup = btn.onpointercancel = release;
  }
  $("settings").addEventListener("close", release);
  counter.onkeydown = (e) => {
    if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      set(+input.value + (e.key === "ArrowUp" ? 1 : -1));
    }
  };
  counter.onpointerdown = (e) => {
    const y = e.clientY,
      n = +input.value;
    counter.setPointerCapture(e.pointerId);
    counter.onpointermove = (event) =>
      set(n + Math.round((y - event.clientY) / 12));
  };
  counter.onlostpointercapture = () => (counter.onpointermove = null);
  return set;
}

function notice(message) {
  const root = $("toasts");
  const parent = document.querySelector("dialog[open]") || document.body;
  if (root.parentElement !== parent) parent.append(root);
  const toast = document.createElement("div");
  toast.className = "tst-toast";
  const title = document.createElement("span");
  title.textContent = message;
  const x = document.createElement("button");
  x.setAttribute("aria-label", "Закрыть уведомление");
  x.textContent = "×";
  toast.append(title, x);
  root.prepend(toast);
  if (root.childElementCount > 3) root.lastElementChild.remove();
  function place() {
    const open = root.matches(":hover,:focus-within");
    let height = 0;
    Array.from(root.children).forEach((item, k) => {
      const scale = open ? 1 : 1 - k * 0.05,
        y = open ? height : k * 14;
      item.style.transform = `translateY(-${y}px) scale(${scale})`;
      item.style.zIndex = 3 - k;
      height += item.offsetHeight + 10;
    });
  }
  root.onpointerenter =
    root.onpointerleave =
    root.onfocusin =
    root.onfocusout =
      place;
  x.onclick = () => {
    toast.remove();
    place();
  };
  place();
  setTimeout(x.onclick, 4400);
}

// Local interactions based on Bencho's Copy Field and Inline Confirm previews.
async function copyLink() {
  const button = $("copy");
  try {
    await navigator.clipboard.writeText(location.href);
    button.classList.add("copied");
    button.querySelector("span").textContent = "Скопировано";
    clearTimeout(button.reset);
    button.reset = setTimeout(() => {
      button.classList.remove("copied");
      button.querySelector("span").textContent = "Скопировать ссылку";
    }, 2000);
  } catch {
    $("manualLink").value = location.href;
    $("manual").showModal();
    $("manualLink").select();
  }
}
function confirmAction(button, question, action) {
  const box = document.createElement("div");
  box.className = "confirm";
  const text = document.createElement("span");
  text.textContent = question;
  box.append(text);
  const yes = document.createElement("button"),
    no = document.createElement("button");
  yes.textContent = "Да";
  no.textContent = "Нет";
  box.append(yes, no);
  button.replaceWith(box);
  no.onclick = () => {
    box.replaceWith(button);
    button.focus();
  };
  yes.onclick = () => {
    box.replaceWith(button);
    action();
  };
  box.onkeydown = (e) => {
    if (e.key === "Escape") no.click();
  };
  no.focus();
}

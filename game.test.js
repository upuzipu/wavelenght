const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { chromium } = require("playwright");
const scoring = require("./public/scoring");
test("points match all five sectors, with boundary ties going up", () => {
  for (const sign of [-1, 1]) {
    for (const [d, points] of [
      [0, 4],
      [20, 4],
      [21, 3],
      [60, 3],
      [61, 2],
      [100, 2],
      [101, 0],
      [500, 0],
    ])
      assert.equal(scoring.points(500, 500 + sign * d), points);
  }
});
async function point(page, value, radius = 156) {
  const wheel = page.locator("article .wheel");
  await wheel.scrollIntoViewIfNeeded();
  return wheel.evaluate(
    (svg, [n, r]) => {
      const theta = (Math.PI * n) / 1000;
      const { x, y } = new DOMPoint(
        -r * Math.cos(theta),
        -r * Math.sin(theta),
      ).matrixTransform(svg.getScreenCTM());
      return { x, y };
    },
    [value, radius],
  );
}
async function dragPart(page, part, from, to, touch) {
  const wheel = page.locator("article .wheel");
  await page.waitForFunction(
    () => !document.querySelector("article .wheel").dataset.busy,
  );
  if (part === "lever")
    await page.evaluate(() => {
      window.leverSounds = [];
      const original = playEffect;
      playEffect = (name, ...args) => {
        window.leverSounds.push(name);
        original(name, ...args);
      };
      window.restoreEffect = () => {
        playEffect = original;
      };
    });
  const radius = part === "lever" ? 246 : 260;
  const start = await point(page, from, radius);
  const end = await point(page, to, radius);
  const middle = await point(page, (from + to) / 2, radius);
  const dispatch = (type, pt) =>
    touch.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: pt ? [pt] : [],
    });
  if (touch) {
    await dispatch("touchStart", start);
    await dispatch("touchMove", middle);
  } else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(middle.x, middle.y);
  }
  await page.waitForFunction(
    (part) => document.querySelector("article .wheel").dataset.drag === part,
    part,
  );
  if (part === "lever") {
    for (const selector of [".handle", ".shutter"]) {
      const angle = await wheel
        .locator(selector)
        .evaluate((node) => node.transform.baseVal[0].angle);
      assert(Math.abs(angle - 90) < 2);
    }
  } else assert(await wheel.locator(".rotor").getAttribute("transform"));
  if (touch) await dispatch("touchMove", end);
  else await page.mouse.move(end.x, end.y);
  // Pause the finger before release to avoid adding momentum.
  await page.waitForTimeout(120);
  if (part === "lever")
    assert.deepEqual(await page.evaluate(() => window.leverSounds), []);
  if (touch) await dispatch("touchEnd");
  else await page.mouse.up();
  await page.waitForFunction(
    () => !document.querySelector("article .wheel").dataset.busy,
  );
  if (part === "lever")
    assert.deepEqual(
      await page.evaluate(() => {
        window.restoreEffect();
        return window.leverSounds;
      }),
      [to === 0 ? "close" : "open"],
    );
}
test("private round, pointer and touch controls, scoring and rollback", async (t) => {
  let url = process.env.GAME_URL;
  if (!url) {
    const server = spawn(process.execPath, ["server.js"], {
      env: { ...process.env, PORT: "0" },
    });
    t.after(() => server.kill());
    url = "http://localhost:" + Number((await once(server.stdout, "data"))[0]);
  }
  const browser = await chromium.launch({
    channel: "msedge",
  });
  t.after(() => browser.close());
  const a = await browser.newPage({ viewport: { width: 2560, height: 1243 } }),
    b = await browser.newPage({
      viewport: { width: 375, height: 812 },
      hasTouch: true,
      isMobile: true,
    }),
    c = await browser.newPage();
  const errors = [];
  const frames = [];
  const stage = (name) => t.diagnostic(name);
  const allAt = async (phase, ...pages) => {
    await Promise.all(
      pages.map((page) =>
        page.waitForFunction(
          (phase) =>
            state?.phase === phase && !document.querySelector("#room").inert,
          phase,
          { timeout: 15000 },
        ),
      ),
    );
    stage(phase);
  };
  // Pages must work without the former signaling service or WebRTC.
  if (process.env.GAME_URL) {
    for (const page of [a, b, c]) {
      await page.addInitScript(() => {
        Object.defineProperty(window, "RTCPeerConnection", {
          value: undefined,
        });
      });
      page.on("websocket", (ws) => {
        if (new URL(ws.url()).hostname !== "router.metapage.io")
          errors.push("Unexpected socket host");
        ws.on("framesent", ({ payload }) => frames.push(payload));
      });
    }
  }
  if (url === "http://localhost/wavelenght/") {
    const path = require("node:path");
    for (const page of [a, b, c]) {
      await page.route(url + "**", (route) => {
        const file =
          new URL(route.request().url()).pathname.slice(
            "/wavelenght/".length,
          ) || "index.html";
        return route.fulfill({ path: path.join("dist", path.basename(file)) });
      });
    }
  }
  for (const page of [a, b, c])
    page.on("pageerror", (err) => errors.push(err.message));
  const click = (p, text) =>
    p
      .getByRole("button", { name: text })
      .first()
      .click({ timeout: process.env.GAME_URL ? 15000 : 7000 });
  async function enter(p, name) {
    p.setDefaultTimeout(process.env.GAME_URL ? 25000 : 5000);
    await p.fill("#player", name);
    await p.click("#enter");
    await p.waitForSelector("#copy, .tst-toast, #lost[open]");
    assert(
      await p.locator("#copy").isVisible(),
      await p.locator("body").innerText(),
    );
  }
  async function denied(page, name, reason) {
    await page.fill("#player", name);
    await page.click("#enter");
    const toast = page
      .locator(".tst-toast")
      .filter({ hasText: reason })
      .first();
    await toast.waitFor({ timeout: 15000 });
    assert(await page.locator("#entry").isVisible());
    await toast.locator("button").click();
  }
  await a.goto(url);
  await click(a, "Как играть");
  for (const summary of await a.locator("#rules summary").all()) {
    await summary.click();
    if (!(await summary.evaluate((el) => el.parentElement.open)))
      await summary.click();
    assert(await summary.evaluate((el) => el.parentElement.open));
  }
  assert.match(
    await a.locator("#rules details[open]").innerText(),
    /Ведущий за подсказку очков не получает/,
  );
  await a.click("#rules .close");
  await a.click("#sound");
  await a.reload();
  assert.equal(await a.getAttribute("#sound", "aria-pressed"), "false");
  await a.click("#sound");
  stage("help and sound preference");
  if (process.env.GAME_URL) {
    const assets = await a
      .locator('link[rel="stylesheet"], script[src]')
      .evaluateAll((nodes) => nodes.map((node) => node.href || node.src));
    for (const asset of assets) assert.match(asset, /\?v=[a-f0-9]{12}$/);
  }
  assert.equal(
    await a.locator("#create svg").evaluate((el) => el.clientHeight),
    18,
  );
  assert(await a.locator("#demo .wheel").isVisible());
  assert.equal(await a.locator("input[type=range]").count(), 0);
  await a.locator("#demo .wheel").press("End");
  assert.equal(await a.locator("#demoScore").innerText(), "Мимо");
  assert.equal(
    await a.locator("#demo .wheel").getAttribute("aria-valuenow"),
    "1000",
  );
  assert.equal(await a.evaluate(() => new Set(topics).size), 500);
  assert(
    await a.evaluate(() =>
      Object.values(decks).every(
        (d) => d.length === 50 && d.every((t) => t.length <= 64),
      ),
    ),
  );
  await a.click("#create");
  await a.fill("#roomTitle", "Игра");
  await enter(a, "Аня");
  assert.equal(await a.innerText(".bar h2"), "Игра");
  // Exercise both clipboard paths without changing the user's clipboard.
  await a.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          window.copied = text;
        },
      },
    }),
  );
  await a.click("#copy");
  assert.equal(await a.evaluate(() => window.copied), a.url());
  await a.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw Error("blocked");
    };
  });
  await a.click("#copy");
  assert.equal(await a.inputValue("#manualLink"), a.url());
  await a.click("#manual .close");
  assert((await a.locator("article .wheel").boundingBox()).width > 1100);
  await click(a, "Настройки");
  await a.fill("#newTitle", "Компания");
  await click(a, "Увеличить");
  await click(a, "Сохранить");
  await a.waitForFunction(() => state.limit === 9);
  await b.goto(url);
  assert(
    await b.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await b.goto(a.url());
  await denied(b, "Аня", "имя занято");
  await enter(b, "Борис");
  assert.equal(await b.innerText(".bar h2"), "Компания");
  assert.equal(await b.locator(".kick, [aria-label=Настройки]").count(), 0);
  await click(a, "Настройки");
  for (let i = 0; i < 8; i++) await click(a, "Уменьшить");
  assert.equal(await a.inputValue("#capacity"), "2");
  await click(a, "Сохранить");
  await b.waitForFunction(() => state.limit === 2);
  await c.goto(a.url());
  await denied(c, "Вера", "Все места заняты");
  await click(a, "Настройки");
  await click(a, "Увеличить");
  await click(a, "Сохранить");
  await b.waitForFunction(() => state.limit === 3);
  stage("invitation, duplicate name, settings and capacity");
  const touch = await b.context().newCDPSession(b);
  await dragPart(b, "lever", 1000, 0, touch);
  assert.equal(
    await b.locator("article .wheel").getAttribute("data-closed"),
    "true",
  );
  await dragPart(b, "disk", 500, 600, touch);
  await dragPart(b, "lever", 0, 1000, touch);
  assert.equal(
    await b.locator("article .wheel").getAttribute("aria-valuenow"),
    "454",
  );
  assert.equal(
    await b.locator("article .wheel").getAttribute("data-closed"),
    "false",
  );
  await enter(c, "Вера");
  await allAt("wait", a, b, c);
  async function refresh(page) {
    const id = await page.evaluate(() => state.self);
    await page.reload();
    await page.waitForSelector("#copy");
    assert.equal(await page.evaluate(() => state.self), id);
    assert.equal(await page.locator("#entry[open]").count(), 0);
  }

  await click(a, "Начать игру");
  await allAt("choose", a, b, c);
  await click(a, "Крутить шкалу");
  assert.equal(await a.getAttribute("#topic", "aria-invalid"), "true");
  for (const name of [
    "Фильмы",
    "Музыка",
    "Лига легенд",
    "Видеоигры",
    "Сериалы",
    "Еда",
  ]) {
    await a.selectOption("#category", { label: name });
    const first = await a.inputValue("#topic");
    assert(first);
    await a.click("#draw");
    assert.notEqual(await a.inputValue("#topic"), first);
    assert(
      await a.evaluate(() =>
        decks[$("category").value].includes($("topic").value),
      ),
    );
  }
  await a.fill("#topic", "Места для отдыха");
  await dragPart(a, "disk", 500, 680);
  await allAt("hint", a, b, c);
  for (const page of [a, b, c]) {
    assert.equal(await page.innerText(".round-topic"), "Места для отдыха");
    assert.deepEqual(
      await page.locator("article .poles strong").allTextContents(),
      ["Холодно", "Горячо"],
    );
  }
  await b.waitForFunction(() => state.phase === "hint");
  assert.equal(await b.evaluate(() => state.target), null);
  await a.waitForFunction(() => state.phase === "hint");
  const initial = await a.evaluate(() => state.target);
  assert(initial >= 100 && initial <= 900);
  assert.deepEqual(await a.locator("article .fan text").allTextContents(), [
    "2",
    "3",
    "4",
    "3",
    "2",
  ]);
  await a.waitForFunction(
    () => !document.querySelector("article .primary").disabled,
  );
  assert.equal(
    await a.locator("article .wheel").getAttribute("data-closed"),
    "true",
  );
  assert((await a.locator("article .wheel").boundingBox()).width > 1000);
  await dragPart(a, "lever", 0, 1000);
  await dragPart(a, "disk", 500, initial > 500 ? 400 : 600);
  await a.waitForFunction((initial) => state.target !== initial, initial);
  const n = await a.evaluate(() => state.target);
  assert(Math.abs(Math.abs(n - initial) - 100) <= 2);
  await dragPart(a, "lever", 1000, 0);
  await dragPart(a, "lever", 0, 1000);
  assert.equal(
    await a.locator("article .wheel").getAttribute("data-closed"),
    "false",
  );
  assert.equal(await b.locator("article .grip,article .fan").count(), 0);
  assert.equal(
    await b.locator("article .shutter").getAttribute("transform"),
    "rotate(0)",
  );
  await a.fill("#hint", "Сауна");
  await refresh(a);
  assert.equal(
    await a.locator("article .wheel").getAttribute("data-closed"),
    "false",
  );
  assert.equal(await a.inputValue("#hint"), "Сауна");
  assert.equal(await a.evaluate(() => state.target), n);
  await a.waitForFunction(() => state.players.every((p) => !p.offline));
  await click(a, "Открыть голосование");
  await allAt("guess", a, b, c);
  await a.waitForFunction(() => state.phase === "guess");
  assert.equal(await a.locator("article .gear-grip.grip").count(), 0);
  for (const page of [b, c]) {
    await page.waitForSelector("article [role=slider]");
    assert.equal(
      await page
        .locator("article .fan, article text, input[type=range]")
        .count(),
      0,
    );
  }
  const needle = c.locator("article .wheel");
  await needle.press("ArrowRight");
  await refresh(c);
  assert.equal(await needle.getAttribute("aria-valuenow"), "505");
  assert.equal(await c.evaluate(() => state.target), null);
  const start = await point(c, 500),
    left = await point(c, 0),
    right = await point(c, 1000),
    end = await point(c, n);
  await c.mouse.move(start.x, start.y);
  await c.mouse.down();
  await c.mouse.move(left.x, left.y + 10);
  assert.equal(await needle.getAttribute("aria-valuenow"), "0");
  await c.mouse.move(right.x, right.y + 10);
  assert.equal(await needle.getAttribute("aria-valuenow"), "1000");
  const touchPoint = await point(b, n + (n > 500 ? -40 : 40));
  const center = await point(b, 500);
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [center],
  });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [touchPoint],
  });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await click(b, "Подтвердить ответ");
  await c.waitForFunction(() => state.players.some((p) => p.ready));
  await b.waitForFunction(() => state.votes[state.self] != null);
  await refresh(b);
  assert.equal(
    await b.evaluate(
      () => state.players.find((p) => p.id === state.self).ready,
    ),
    true,
  );
  assert.equal(await c.evaluate(() => Object.keys(state.votes).length), 0);
  assert.equal(await b.locator("article [role=slider]").count(), 0);
  await c.mouse.move(end.x, end.y, { steps: 5 });
  await c.mouse.up();
  assert.equal(
    await needle.evaluate((el) => getComputedStyle(el).outlineStyle),
    "none",
  );
  assert(Math.abs(Number(await needle.getAttribute("aria-valuenow")) - n) < 4);
  await click(c, "Подтвердить ответ");
  await allAt("result", a, b, c);
  await a.waitForFunction(() => state.phase === "result");
  assert.deepEqual(
    await a.evaluate(() => state.players.map((p) => p.score)),
    [0, 3, 4],
  );
  assert.equal(await a.locator(".mine .gain, .earned").count(), 0);
  await b.waitForSelector("article .fan");
  const other = b.locator(".show-arrow").last();
  await other.click();
  assert.equal(
    await b.locator("article .arm").evaluate((el) => el.style.opacity),
    "0.09",
  );
  await other.click();
  assert.equal(
    await b.locator("article .arm").evaluate((el) => el.style.opacity),
    "1",
  );
  assert(
    await b.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await click(a, "Отменить ход");
  await click(a, "Да");
  await b.waitForFunction(() => state.phase === "wait");
  assert.deepEqual(
    await b.evaluate(() => state.players.map((p) => p.score)),
    [0, 0, 0],
  );
  const link = a.url();
  await a.locator(".kick").last().click();
  await click(a, "Нет");
  assert.equal(await a.locator(".person").count(), 3);
  await a.locator(".kick").last().click();
  await click(a, "Да");
  await b.waitForFunction(() => state.players.length === 2);
  await a.waitForFunction(() => state.players.length === 2);
  assert.notEqual(a.url(), link);
  await c.waitForSelector("#home");
  const replaced = a.url();
  assert.equal(b.url(), replaced);
  await c.reload();
  await c.goto(link);
  await denied(
    c,
    "Гриша",
    process.env.GAME_URL ? "Комната не отвечает" : "Комната закрыта",
  );
  stage("kick, cancel and invalidated link");
  await click(a, "Начать игру");
  await a.click("#draw");
  await click(a, "Крутить шкалу");
  await c.goto(replaced);
  await denied(c, "Гриша", "Идёт ход");
  await click(a, "Открыть голосование");
  await allAt("guess", a, b);
  const target = await a.evaluate(() => state.target);
  const spot = await point(b, target);
  await b.mouse.click(spot.x, spot.y);
  await click(b, "Подтвердить ответ");
  await allAt("result", a, b);
  for (const page of [a, b])
    assert.deepEqual(
      await page.evaluate(() => state.players.map((p) => p.score)),
      [0, 4],
    );
  stage("two-player round and late entry");
  await enter(c, "Гриша");
  await click(a, "Следующий ход");
  await b.click("#draw");
  await click(b, "Крутить шкалу");
  await click(b, "Открыть голосование");
  await allAt("guess", a, b, c);
  await click(a, "Подтвердить ответ");
  await b.waitForFunction(() => state.players[0].ready);
  await a.locator(".kick").last().click();
  await click(a, "Да");
  await c.waitForSelector("#home");
  await allAt("result", a, b);
  assert.equal(await b.evaluate(() => state.players[1].score), 4);
  await click(a, "Следующий ход");
  await a.click("#draw");
  await click(a, "Крутить шкалу");
  await allAt("hint", a, b);
  await click(a, "Открыть голосование");
  await click(b, "Подтвердить ответ");
  await click(a, "Следующий ход");
  await b.click("#draw");
  await click(b, "Крутить шкалу");
  await allAt("hint", a, b);
  await a.locator(".kick").first().click();
  await click(a, "Да");
  await b.waitForSelector("#home");
  await allAt("wait", a);
  stage("kick the remaining voter and the current lead");
  const newLink = a.url();
  await b.goto(newLink);
  await enter(b, "Борис");
  await c.goto(newLink);
  await enter(c, "Гриша");
  await click(a, "Начать игру");
  await a.click("#draw");
  await click(a, "Крутить шкалу");
  await click(a, "Открыть голосование");
  await click(b, "Подтвердить ответ");
  await click(c, "Подтвердить ответ");
  await click(a, "Следующий ход");
  await b.click("#draw");
  await click(b, "Крутить шкалу");
  await click(b, "Открыть голосование");
  await c.waitForSelector('article [role="slider"]');
  const currentRound = await b.evaluate(() => state.roundId);
  await click(a, "Выйти");
  await b.waitForFunction(
    () =>
      state.admin === state.self &&
      state.players.length === 2 &&
      !document.querySelector("#room").inert,
  );
  await a.waitForSelector("#home");
  await b.waitForFunction(
    () =>
      state.players.every((p) => !p.offline) &&
      (!hosted || socket.backup.admin === state.self),
  );
  await c.waitForFunction(
    () => state.players.length === 2 && !document.querySelector("#room").inert,
  );
  assert.equal(await c.evaluate(() => state.roundId), currentRound);
  await click(c, "Подтвердить ответ");
  await b.waitForFunction(() => state.phase === "result");
  await a.goto(newLink);
  await enter(a, "Даша");
  await b.waitForFunction(() => state.players.length === 3);
  await click(a, "Выйти");
  await b.waitForFunction(() => state.players.length === 2);
  assert.equal(b.url(), newLink);
  await b.close();
  await c.waitForFunction(
    () =>
      state.admin === state.self &&
      state.players.length === 1 &&
      !document.querySelector("#room").inert,
    undefined,
    { timeout: 35000 },
  );
  assert.equal(c.url(), newLink);
  await click(c, "Настройки");
  if (process.env.GAME_URL) {
    const secret = new URL(newLink).hash.split(".")[1];
    assert(frames.length > 10);
    for (const frame of frames) {
      assert(
        !["Аня", "Борис", "Сауна", secret, "ticket", "votes"].some((value) =>
          frame.includes(value),
        ),
      );
      const [from, to, seq, , iv, body] = JSON.parse(frame);
      assert(from && Number.isSafeInteger(seq) && typeof to === "string");
      assert.equal(Buffer.from(iv, "base64").length, 12);
      assert(Buffer.from(body, "base64").length > 16);
    }
  }
  assert.deepEqual(errors, []);
});

test("a guest can take over without seeing other players' hidden answers", () => {
  const createGame = require("./game");
  const { randomUUID } = require("node:crypto");
  const host = createGame(scoring, randomUUID, () => 600);
  function seat(server, id) {
    const player = { id };
    player.session = server(
      randomUUID(),
      (event, data, backup) => {
        player.event = event;
        if (event === "state") {
          player.state = structuredClone(data);
          player.backup = structuredClone(backup);
        }
      },
      () => {},
      id,
    );
    player.send = (type, options = {}) =>
      player.session.action({ type, ...options });
    return player;
  }
  const [a, b, c, d] = ["A", "B", "C", "D"].map((id) => seat(host, id));
  a.send("create", { name: "A" });
  const code = a.state.code;
  for (const p of [b, c, d]) p.send("join", { code, name: p.id });
  a.send("next");
  a.send("spin", { topic: "Кино" });
  a.send("hint");
  b.send("vote", { value: 600 });
  c.send("vote", { value: 600 });
  d.send("vote", { value: 600 });
  a.send("next"); // B leads. C will take over without a copy of the target.
  b.send("spin", { topic: "Кино" });
  const roundId = b.state.roundId;
  a.send("turn", { roundId, target: 300 });
  b.send("turn", { roundId: "old", target: 300 });
  b.send("turn", { roundId, target: 999 });
  assert.equal(b.state.target, 600);
  b.send("hint");
  b.send("turn", { roundId, target: 300 });
  assert.equal(b.state.target, 600);
  d.send("vote", { value: 560 });
  assert.equal(c.backup.game.target, null);
  assert.deepEqual(c.backup.game.votes, {});
  const successor = createGame(scoring, randomUUID, () => 500);
  successor.restore(c.backup, c.state.self);
  const imposter = seat(successor, "unknown");
  imposter.send("resume", { code });
  assert.equal(imposter.event, "expired");
  function resume(old) {
    const player = seat(successor, old.id);
    const { self, target, roundId, votes } = old.state;
    player.send("resume", { code, roundId, target, vote: votes[self] });
    assert.equal(player.state.self, self);
    return player;
  }
  const owner = resume(c);
  const voter = resume(d);
  const lead = resume(b);
  resume(a).send("leave");
  assert.equal(owner.state.admin, owner.state.self);
  assert.equal(lead.state.target, 600);
  assert.equal(voter.state.target, null);
  assert.equal(voter.state.votes[voter.state.self], 560);
  owner.send("vote", { value: 600 });
  assert.equal(lead.state.phase, "result");
  assert.deepEqual(
    lead.state.players.map((p) => p.score),
    [4, 8, 7],
  );
});

test("only correct guesses score, even with two players and a change of lead", () => {
  const { randomUUID } = require("node:crypto");
  const connect = require("./game")(scoring, randomUUID, () => 500);
  let state;
  const a = connect(
    "a",
    (event, data) => {
      if (event === "state") state = data;
    },
    () => {},
    "first",
  );
  const b = connect(
    "b",
    () => {},
    () => {},
    "second",
  );
  a.action({ type: "create", name: "A" });
  b.action({ type: "join", code: state.code, name: "B" });
  for (const [lead, player, value, scores] of [
    [a, b, 500, [0, 4]],
    [b, a, 100, [0, 4]],
    [a, b, 585, [0, 6]],
    [b, a, 550, [3, 6]],
  ]) {
    a.action({ type: "next" });
    lead.action({ type: "spin", topic: "Кино" });
    lead.action({ type: "hint" });
    player.action({ type: "vote", value });
    assert.equal(state.phase, "result");
    assert.deepEqual(
      state.players.map((p) => p.score),
      scores,
    );
    assert.equal(state.points[state.lead] ?? 0, 0);
  }
});

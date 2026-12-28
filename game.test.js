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
async function point(page, value) {
  const wheel = page.locator("article .wheel");
  await wheel.scrollIntoViewIfNeeded();
  return wheel.evaluate((svg, n) => {
    const theta = (Math.PI * n) / 1000;
    const { x, y } = new DOMPoint(
      -156 * Math.cos(theta),
      -156 * Math.sin(theta),
    ).matrixTransform(svg.getScreenCTM());
    return { x, y };
  }, value);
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
  const a = await browser.newPage(),
    b = await browser.newPage({
      viewport: { width: 375, height: 812 },
      hasTouch: true,
      isMobile: true,
    }),
    c = await browser.newPage();
  const errors = [];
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
    p.getByRole("button", { name: text }).first().click({ timeout: 4000 });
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
  await a.goto(url);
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
  await a.click("#create");
  await enter(a, "Аня");
  await click(a, "Настройки");
  await click(a, "Увеличить");
  await click(a, "Сохранить");
  await a.waitForFunction(() => state.limit === 9);
  await b.goto(url);
  assert(
    await b.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await b.goto(a.url());
  await enter(b, "Борис");
  await c.goto(a.url());
  await enter(c, "Вера");
  await click(a, "Начать игру");
  await click(a, "Крутить шкалу");
  await b.waitForFunction(() => state.phase === "hint");
  assert.equal(await b.evaluate(() => state.target), null);
  await a.waitForFunction(() => state.phase === "hint");
  const n = await a.evaluate(() => state.target);
  assert(n >= 100 && n <= 900);
  assert.deepEqual(await a.locator("article .fan text").allTextContents(), [
    "2",
    "3",
    "4",
    "3",
    "2",
  ]);
  await click(a, "Открыть голосование");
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
  const touch = await b.context().newCDPSession(b);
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
  await b.waitForFunction(() => state.votes[socket.id] != null);
  assert.equal(await c.evaluate(() => Object.keys(state.votes).length), 0);
  assert.equal(await b.locator("article [role=slider]").count(), 0);
  await c.mouse.move(end.x, end.y, { steps: 5 });
  await c.mouse.up();
  assert(Math.abs(Number(await needle.getAttribute("aria-valuenow")) - n) < 4);
  await click(c, "Подтвердить ответ");
  await a.waitForFunction(() => state.phase === "result");
  assert.deepEqual(
    await a.evaluate(() => state.players.map((p) => p.score)),
    [4, 3, 4],
  );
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
  await click(a, "Да");
  await b.waitForFunction(() => state.players.length === 2);
  await a.waitForFunction(() => state.players.length === 2);
  assert.notEqual(a.url(), link);
  await c.waitForSelector("#home");
  assert.deepEqual(errors, []);
});

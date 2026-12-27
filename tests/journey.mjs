import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
const local = await createServer({
  server: { host: "127.0.0.1", port: 5198, strictPort: true },
});
await local.listen();
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  headless: true,
  args: [
    "--enable-unsafe-swiftshader",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
  ],
});
const page = await browser.newPage({ viewport: { width: 1200, height: 720 } });
let errors = [];
page.on("console", (e) => {
  if (e.type() === "error") {
    errors.push(e.text());
    console.log(e.text().slice(0, 220));
  }
});
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.log("ERROR", e.stack?.slice(0, 550));
});
page.on("response", (r) => {
  if (r.status() >= 400) console.log(r.status(), r.url());
});
page.setDefaultTimeout(35000);
try {
  await page.goto("http://127.0.0.1:5198/?webgl");
  const click = async (k) =>
    page
      .locator('[data-action="' + k + '"]')
      .first()
      .click();
  await page.waitForSelector("[data-action=start]");
  await page.waitForTimeout(1200);
  const photo = (key) =>
    page.screenshot({ path: "docs/" + key + ".jpg", quality: 92 });
  await photo("title");
  await click("start");
  await page.waitForTimeout(800);
  await page.keyboard.down("w");
  await page.waitForTimeout(750);
  await page.keyboard.up("w");
  assert(await page.evaluate(() => window.trial.state.z > 0));
  await photo("journey");
  await page.keyboard.press("Escape");
  await click("settings");
  await click("back");
  await click("resume");
  await page.keyboard.press("j");
  await click("return");
  await page.keyboard.press("r");
  const paths = {
    bowls: [0, 1, 0, 2, 0, 2],
    lamps: [7, 3, 1, 6, 0, 5, 2, 4],
    balance: [1, 2],
    water: [0, 0, 1, 1, 2, 2, 2],
    jugs: [0, 2, 5, 2, 0, 2],
    pour: [0],
    shrine: [0],
    mirrors: [0, 2, 4],
    shadow: [1, 1, 1, 3, 3, 3, 3, 4, 4, 4, 4],
    mandala: Array.from({ length: 8 }, (_, i) => [8 + i, i]).flat(),
    final: [0, 1, 2, 3, 4],
  };
  let history = [];
  for (let j = 0; j < 25; j++) {
    await page.waitForFunction(() => window.trial.screen === "play");
    const next = await page.evaluate(async () => {
      const { pilot } = await import("/tests/pilot.ts");
      const api = window.trial,
        s = api.state;
      for (let i = 0; i < 9000 && api.screen === "play" && !s.station; i++)
        api.step(pilot(s));
      return {
        k: s.station,
        screen: api.screen,
        l: s.level,
        i: s.i,
        z: s.z,
        falls: s.falls,
      };
    });
    console.log(next);
    if (next.screen === "loading") continue;
    if (!next.k) throw Error("Stuck " + JSON.stringify(next));
    await page.waitForTimeout(490);
    await page.keyboard.press("e");
    await page.waitForSelector(".board");
    history.push(next.k);
    if (["bowls", "mirrors", "mandala", "lamps"].includes(next.k))
      await photo(next.k);
    for (const n of paths[next.k]) await click("p" + n);
    if (next.k === "mandala") await click("check");
    await page.waitForFunction(() => window.trial.screen !== "puzzle");
    if (next.k === "final") break;
    await page.waitForFunction(() => !window.trial.state.station);
    await page.waitForTimeout(
      next.k === "pour" ? 3650 : next.k === "shrine" ? 2180 : 1130,
    );
  }
  await page.waitForSelector("[data-action=home]");
  await photo("victory");
  console.log(
    "Finished",
    history.join(","),
    await page.evaluate(() => [
      window.trial.save.done,
      window.trial.state.falls,
    ]),
  );
  assert.equal(history.length, 15);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await local.close();
}

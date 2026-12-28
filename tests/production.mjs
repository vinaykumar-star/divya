import { chromium } from "playwright";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
const base = process.argv[2] || "http://127.0.0.1:3926";
const local = process.argv[2]
  ? null
  : spawn(process.execPath, ["server.mjs"], {
      env: { ...process.env, PORT: "3926", DATABASE_URL: "" },
      windowsHide: true,
    });
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
});
const page = await context.newPage(),
  failures = [];
page.setDefaultTimeout(75000);
page.on("pageerror", (e) => {
  failures.push(e.message);
  console.error("error", e.message.slice(0, 250));
});
page.on("console", (e) => {
  if (e.type() !== "debug") console.log(e.type(), e.text().slice(0, 230));
});
page.on("response", (r) => {
  if (r.status() >= 400) console.log(r.status(), new URL(r.url()).pathname);
});
const server = async () => {
  const response = await context.request.get(new URL("/healthz", base).href, {
    timeout: 90000,
  });
  assert(response.ok());
  return response.json();
};
try {
  if (local) await new Promise((r) => setTimeout(r, 1800));
  const health = await server();
  console.log("health", health);
  const start = Date.now();
  await page.goto(base, { timeout: 90000 });
  await page.waitForSelector("[data-action=start]");
  console.log("menu time", Date.now() - start);
  await page.waitForTimeout(1800);
  const bytes = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .reduce((n, r) => n + r.encodedBodySize, 0),
  );
  console.log("initial encoded body bytes", bytes);
  await page.click("[data-action=start]");
  await page.waitForTimeout(1800);
  await page.keyboard.down("w");
  const fps = await page.evaluate(async () => {
    let count = 0,
      begin = performance.now();
    while (performance.now() - begin < 3500) {
      await new Promise(requestAnimationFrame);
      count++;
    }
    return (count * 1000) / (performance.now() - begin);
  });
  await page.keyboard.up("w");
  console.log("frame callbacks per second", fps);
  await page.screenshot({ path: "../tools/release.jpg", quality: 88 });
  const api = new URL("/api/save", base).href;
  if (!local) {
    assert.equal(health.saves, "postgres");
    const check = await context.request.get(api);
    const data = await check.json();
    assert.equal(data?.level, 0);
    const anon = await browser.newContext();
    assert.equal(await (await anon.request.get(api)).json(), null);
    await anon.close();
    console.log("Saved in Postgres, second browser isolated");
  }
  await page.keyboard.press("Escape");
  if (await page.locator("[data-action=resume]").count())
    await page.click("[data-action=home]");
  await page.reload();
  await page.waitForSelector("[data-action=continue]");
  await page.click("[data-action=continue]");
  await page.waitForTimeout(1400);
  assert(await page.locator("#hud").isVisible());
  console.log("Continue verified");
  assert.deepEqual(failures, []);
} finally {
  await page.close();
  if (!local) {
    const api = new URL("/api/save", base).href;
    const result = await context.request.delete(api, {
      headers: { "x-divya": "1" },
      data: {},
    });
    console.log("Removed only QA save", result.status());
  }
  await browser.close();
  local?.kill();
}

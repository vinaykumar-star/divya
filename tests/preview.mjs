import { chromium } from "playwright";
import { createServer } from "vite";
const local = process.argv[2]
  ? null
  : await createServer({
      server: { host: "127.0.0.1", port: 5191, strictPort: true },
    });
await local?.listen();
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--enable-unsafe-swiftshader",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
  ],
});
const page = await browser.newPage({ viewport: { width: 1200, height: 720 } });
page.on("console", (msg) => {
  if (msg.type() !== "debug") console.log(msg.type(), msg.text().slice(0, 420));
});
page.on("pageerror", (e) => console.log("ERROR", e.stack?.slice(0, 760)));
page.on("requestfailed", (r) => console.log("FAIL", r.url().slice(0, 100)));
try {
  await page.goto(process.argv[2] || "http://127.0.0.1:5191/?webgl");
  await page.waitForSelector("[data-action=start]", { timeout: 60000 });
  await page.waitForTimeout(2200);
  await page.screenshot({ path: "docs/title.jpg", quality: 91 });
  await page.locator("[data-action=start]").click();
  await page.waitForTimeout(1300);
  await page.keyboard.down("w");
  await page.waitForTimeout(940);
  await page.keyboard.up("w");
  await page.screenshot({ path: "docs/journey.jpg", quality: 91 });
  console.log(await page.locator("body").innerText());
  console.log(
    await page.evaluate(() => ({
      bones: window.trial?.view.hero.parts.size,
      pos: window.trial?.state.z,
      draws: window.trial?.view.engine._drawCalls.current,
      fps: window.trial?.view.engine.getFps(),
    })),
  );
} finally {
  await browser.close();
  await local?.close();
}

import express from "express";
import { rateLimit } from "express-rate-limit";
import pg from "pg";
import { randomBytes, createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
const db = process.env.DATABASE_URL
  ? new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      connectionTimeoutMillis: 4000,
      statement_timeout: 6000,
    })
  : null;
let ready = false,
  connecting = false;
db?.on("error", () => {
  ready = false;
});
async function init() {
  if (!db || connecting || ready) return;
  connecting = true;
  try {
    await db.query(
      await readFile(new URL("./schema.sql", import.meta.url), "utf8"),
    );
    ready = true;
    console.info("Save store online");
  } catch {
    console.warn("Postgres unavailable. Local play remains available.");
  } finally {
    connecting = false;
  }
}
init();
setInterval(init, 30000).unref();
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "X-Frame-Options": "DENY",
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
  });
  next();
});
app.get("/healthz", (_, r) =>
  r.json({ ok: true, saves: ready ? "postgres" : "browser" }),
);
app.use(
  "/api",
  rateLimit({
    windowMs: 60000,
    limit: 110,
    standardHeaders: true,
    legacyHeaders: false,
  }),
  express.json({ limit: "8kb" }),
);
app.get("/api/trials.svg", async (_, res) => {
  const row = ready
    ? (
        await db.query(
          "SELECT count(*) AS journeys, count(best_ms) AS wins FROM divya_players",
        )
      ).rows[0]
    : null;
  const label = row
    ? row.journeys + " journeys · " + row.wins + " finished"
    : "Local saves";
  res
    .type("svg")
    .set("Cache-Control", "public,max-age=300")
    .send(
      `<svg xmlns="http://www.w3.org/2000/svg" width="264" height="26" role="img" aria-label="${label}"><rect width="264" height="26" rx="6" fill="#112b2a"/><text x="132" y="18" text-anchor="middle" font-size="14" fill="#f5cd85" font-family="sans-serif">${label}</text></svg>`,
    );
});
const cookie = "divya_key",
  secure = Boolean(process.env.RENDER || process.env.NODE_ENV === "production");
const options = { httpOnly: true, secure, sameSite: "strict", path: "/api" };
const digest = (k) => createHash("sha256").update(k).digest("hex");
app.use("/api/save", (req, res, next) => {
  res.set("Cache-Control", "private,no-store");
  if (!ready) return res.sendStatus(503);
  if (
    req.method !== "GET" &&
    (!req.is("application/json") ||
      req.get("x-divya") !== "1" ||
      (req.get("sec-fetch-site") &&
        req.get("sec-fetch-site") !== "same-origin"))
  )
    return res.sendStatus(403);
  const match = /(?:^|;\s*)divya_key=([a-f0-9]{64})(?:;|$)/.exec(
    req.headers.cookie || "",
  );
  res.locals.token = match?.[1];
  next();
});
app.get("/api/save", async (req, res) => {
  const k = res.locals.token;
  if (!k) return res.json(null);
  const { rows } = await db.query(
    "SELECT progress FROM divya_players WHERE key_hash=$1",
    [digest(k)],
  );
  res.json(rows[0]?.progress || null);
});
const sequences = [
  ["bowls", "lamps", "shrine"],
  ["balance", "shrine"],
  ["water", "jugs", "pour", "shrine"],
  ["mirrors", "shadow", "shrine"],
  ["mandala", "shrine", "final"],
];
const num = (v, n) => Number.isInteger(v) && v >= 0 && v <= n;
app.put("/api/save", async (req, res) => {
  const p = req.body;
  if (
    !p ||
    p.version !== 1 ||
    !num(p.level, 4) ||
    !num(p.cp, 40) ||
    !num(p.ms, 1e10) ||
    !num(p.moves, 1e7) ||
    !num(p.falls, 1e7) ||
    !num(p.hints, 1e7) ||
    typeof p.hard !== "boolean" ||
    !Array.isArray(p.done) ||
    p.done.length > sequences[p.level].length ||
    !p.done.every((v, i) => v === sequences[p.level][i]) ||
    !Array.isArray(p.values) ||
    p.values.length > 8 ||
    !p.values.every((v) => Number.isInteger(v) && v >= -1 && v <= 11)
  )
    return res.sendStatus(422);
  const { version, level, cp, ms, moves, falls, hints, hard, done, values } = p;
  const progress = {
    version,
    level,
    cp,
    ms,
    moves,
    falls,
    hints,
    hard,
    done,
    values,
    updated: Date.now(),
  };
  const best = level === 4 && done.includes("final") && ms > 0 ? ms : null;
  const token = res.locals.token || randomBytes(32).toString("hex");
  await db.query(
    `INSERT INTO divya_players(key_hash,progress,best_ms) VALUES($1,$2,$3)
 ON CONFLICT(key_hash) DO UPDATE SET progress=excluded.progress,best_ms=LEAST(divya_players.best_ms,excluded.best_ms),updated_at=now()`,
    [digest(token), progress, best],
  );
  res
    .cookie(cookie, token, { ...options, maxAge: 90 * 86400000 })
    .sendStatus(204);
});
app.delete("/api/save", async (req, res) => {
  if (res.locals.token)
    await db.query("DELETE FROM divya_players WHERE key_hash=$1", [
      digest(res.locals.token),
    ]);
  res.clearCookie(cookie, options).sendStatus(204);
});
app.use("/api", (_, res) => res.sendStatus(404));
app.use(
  "/assets",
  express.static("dist/assets", { immutable: true, maxAge: "1y" }),
);
app.use(
  express.static("dist", {
    maxAge: "20m",
    setHeaders(res, f) {
      if (f.endsWith("html")) res.setHeader("Cache-Control", "no-cache");
    },
  }),
);
app.use((e, req, res, next) => {
  if (e.code?.startsWith?.("08") || e.code === "ECONNREFUSED") ready = false;
  res.sendStatus(e.status || 503);
});
app.listen(process.env.PORT || 3000, "0.0.0.0", () =>
  console.info("Divya ready"),
);

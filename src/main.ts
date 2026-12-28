import "./ui/style.css";
import { create } from "./core";
import { World } from "./rendering/world";
import { Run, type Input } from "./physics/traverse";
import { clamp } from "./levels/route";
import {
  blank,
  save,
  local,
  recover,
  status,
  erase,
  valid,
  download,
  read,
  write,
  type Save,
} from "./saves/store";
import { Score } from "./audio/score";
import { btn, board, clues } from "./ui/puzzles";
import {
  fresh,
  solved,
  notes,
  stationNames,
  trials,
  path,
  vessel,
  stages,
  type Station,
} from "./puzzles/rules";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
const $ = (id: string) => document.getElementById(id)!;
const canvas = $("world") as HTMLCanvasElement,
  overlay = $("overlay"),
  hud = $("hud");
const defaults = {
  forward: "KeyW",
  left: "KeyA",
  back: "KeyS",
  right: "KeyD",
  sprint: "ShiftLeft",
  jump: "Space",
  slide: "ControlLeft",
  use: "KeyE",
  grab: "KeyF",
  inspect: "KeyQ",
  reset: "KeyR",
  journal: "KeyJ",
  hint: "KeyH",
};
type Key = keyof typeof defaults;
const prefs = read("divya.prefs", {
  quality: -1,
  sensitivity: 1,
  hard: false,
  music: 0.64,
  effects: 0.72,
  environment: 0.58,
  player: 0.77,
  mute: false,
  keys: { ...defaults },
});
const score = new Score(prefs);
let screen = "loading",
  parentScreen = "menu",
  modeBeforeJournal = "play",
  slot = local(),
  p = blank(),
  s = new Run(0),
  w: World,
  engine: Awaited<ReturnType<typeof create>>;
let yaw = 0,
  pitch = 0.34,
  focus = false,
  toastTimer = 0,
  wait = 0,
  selected = -1,
  ritual = "",
  ritualTime = 0,
  finish = 0,
  levelTime = 0,
  hintAge = 0,
  hintTier = 0,
  remap: Key | null = null,
  previousFrame = 0,
  accum = 0,
  quality = 1,
  screenHint = "",
  opened: Station | undefined,
  working = false;
const down = new Set<string>(),
  press = new Set<string>();
const label = (code: string) =>
  code.replace("Key", "").replace("Left", "").replace("Control", "Ctrl");
function toast(t: string, ms = 2800) {
  $("toast").textContent = t;
  $("toast").style.opacity = "1";
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => ($("toast").style.opacity = "0"), ms);
}
function show(page: string, html = "") {
  screen = page;
  down.clear();
  press.clear();
  focus = false;
  if (page !== "play") $("toast").style.opacity = "0";
  overlay.className = page === "menu" ? "home" : "";
  overlay.innerHTML = html;
  overlay.hidden = !html;
  hud.hidden = page !== "play";
  if (page !== "play" && document.pointerLockElement)
    document.exitPointerLock();
  if (page === "play") {
    canvas.focus();
    if (document.hasFocus())
      try {
        if (navigator.userActivation.isActive)
          canvas.requestPointerLock()?.catch(() => {});
      } catch {}
  }
}
const panel = (
  heading: string,
  contents: string,
  title = "The Five Divine Trials",
) =>
  `<div class="panel"><div class="overline">${title}</div><h2>${heading}</h2>${contents}</div>`;
const actions = (...a: string[]) =>
  '<div class="actions">' + a.join("") + "</div>";
const back = btn("back", "Return");
const clock = (ms: number) =>
  Math.floor(ms / 60000) +
  ":" +
  String(Math.floor(ms / 1000) % 60).padStart(2, "0");
function menu() {
  parentScreen = "menu";
  show(
    "menu",
    `<div class="mast">
 <div class="emblem"><svg viewBox="0 0 90 70" stroke="#e9c17b" stroke-width="2" fill="none"><path d="M45 62 Q13 30 45 5 Q77 30 45 62 M45 62 Q13 63 9 25 Q38 34 45 62 Q52 34 81 25 Q77 63 45 62 M4 44 Q24 68 45 62 Q66 68 86 44"/><path d="M45 48Q34 35 45 21Q56 35 45 48" fill="#edb65a"/></svg></div>
 <h1>DIVYA</h1><div class="subtitle">The Five Divine Trials</div>
 <nav>${btn(slot ? "continue" : "start", slot ? "Continue Journey" : "Begin Journey", "primary")}
 ${slot ? btn("new", "Begin Journey") : "<button disabled>Continue Journey</button>"}
 ${btn("difficulty", "Difficulty · " + (prefs.hard ? "Pilgrim" : "Story")) + btn("settings", "Settings") + btn("controls", "Controls") + btn("credits", "Credits")}</nav>
 </div><div class="location">Devagiri &nbsp; ✧ &nbsp; India</div><div class="privacy fine">Anonymous progress saves on this device and online. Manage saves in Settings.</div>
 <div class="corner">${btn("mute", prefs.mute ? "♩ ×" : "♫") + btn("full", "⛶")}</div>`,
  );
  overlay
    .querySelector('[data-action="mute"]')
    ?.setAttribute("aria-label", "Toggle sound");
  overlay
    .querySelector('[data-action="full"]')
    ?.setAttribute("aria-label", "Fullscreen");
}
function pause() {
  parentScreen = "pause";
  show(
    "pause",
    panel(
      "Journey paused",
      `<p>${trials[s.level].place} &nbsp; · &nbsp; ${clock(p.ms)} &nbsp; · &nbsp; ${status}</p><div class="stack">${btn("resume", "Resume", "primary") + btn("retry", "Restart checkpoint") + btn("settings", "Settings") + btn("controls", "Controls") + btn("home", "Main menu")}</div>`,
    ),
  );
}
function settings() {
  show(
    "settings",
    panel(
      "Settings",
      `<div class="stack"><div class="row"><label for="quality">Graphics</label><select id="quality">${["Automatic", "Low", "Medium", "High"].map((k, i) => `<option value="${i - 1}" ${prefs.quality === i - 1 ? "selected" : ""}>${k}</option>`).join("")}</select></div>
 ${(["music", "environment", "effects", "player", "sensitivity"] as const).map((key) => `<label class="row">${key[0].toUpperCase() + key.slice(1)}<input data-slider="${key}" type="range" value="${prefs[key]}" min="${key === "sensitivity" ? 0.2 : 0}" max="${key === "sensitivity" ? 2 : 1}" step=".05"></label>`).join("")}</div>
 ${actions(btn("full", "Fullscreen"), btn("mute", prefs.mute ? "Enable audio" : "Mute audio"))}
 <p class="fine">${status} · Cloud saves use a first-party cookie. Export a copy to keep your journey if the free cloud database expires.</p>
 ${actions(slot ? btn("export", "Export save") : "", btn("import", "Import save"), btn("delete", "Delete save"))}
 ${actions(back)}`,
    ),
  );
}
function bindings() {
  show(
    "controls",
    panel(
      "Controls",
      '<div class="bindings">' +
        (Object.keys(defaults) as Key[])
          .map(
            (k) =>
              `<div class="row">${k[0].toUpperCase() + k.slice(1)} ${btn("bind-" + k, remap === k ? "Press a key" : label(prefs.keys[k]))}</div>`,
          )
          .join("") +
        '</div><p class="fine">Mouse to look · Left click to use · Right click to focus · Alt to walk<br>Esc to pause · F11 for fullscreen · Select any key above to remap it.</p>' +
        actions(btn("defaults", "Reset keys"), back),
    ),
  );
}
function journal() {
  show(
    "journal",
    panel(
      "Pilgrim’s journal",
      `<p>Five blessings carry the ember home. Each shrine reveals a placement clue for the final mandala.</p>${clues(s.level + Number(s.done.includes("shrine")))}
 <p>Current trial · ${trials[s.level].name}</p><p>${s.station ? notes[s.station][0] : "Follow the golden edges uphill. Reach each court and examine its inscriptions."}</p>${actions(btn("return", "Return"))}`,
    ),
  );
}
function checkpoint(now = false) {
  Object.assign(p, {
    cp: s.cp,
    done: [...s.done],
    level: s.level,
    falls: s.falls,
    ms: Math.round(p.ms),
  });
  slot = structuredClone(p);
  save(slot, now);
}
function resize() {
  if (!engine) return;
  engine.setHardwareScalingLevel(
    Math.max(1, innerHeight / [720, 900, 1080][quality]),
  );
  engine.resize();
}
async function level(num: number, start = false) {
  if (working) return;
  working = true;
  opened = undefined;
  show(
    "loading",
    '<div class="loading"><img src="/lotus.svg" width="64" alt=""><h2>' +
      trials[num].place +
      "</h2><p>Preparing the temple…</p></div>",
  );
  yaw = 0;
  pitch = 0.34;
  levelTime = 0;
  hintAge = 0;
  hintTier = 0;
  ritual = "";
  finish = 0;
  if (!start) {
    p.level = num;
    p.cp = 0;
    p.values = [];
    p.done = [];
  }
  const r = new Run(num, p.done, p.cp, p.hard);
  r.falls = p.falls;
  if (w && w.s.level === num && w.quality === quality && w.s.time === 0) {
    w.s = r;
  } else {
    w?.dispose();
    w = new World(engine, r, quality);
    await w.load();
  }
  s = r;
  working = false;
  previousFrame = performance.now();
  w.update(0.5, "play", yaw, pitch, "", 0, false);
  checkpoint(true);
  show("play");
  toast(
    "0" +
      (num + 1) +
      "   ·   " +
      trials[num].name +
      "   /   " +
      trials[num].gift,
    3300,
  );
}
async function startGame(keep: boolean) {
  void score.unlock();
  p = keep && slot ? structuredClone(slot) : blank(prefs.hard);
  if (p.done.includes("final")) {
    ending();
    return;
  }
  await level(p.level, true);
}
function puzzle(k: Station) {
  if (opened !== k) {
    hintAge = hintTier = 0;
    selected = -1;
    screenHint = "";
    opened = k;
  }
  if (!p.values.length) p.values = fresh(k);
  show(
    "puzzle",
    panel(
      stationNames[k],
      `<p>${notes[k][0]}</p><div class="board">${board(k, p.values, selected, s.level)}</div><p id="hintLine" class="hint">${screenHint}</p>${actions(btn("leave", "Step back"), btn("reset", "Reset"), btn("journal", "Journal"), btn("hint", "Hint"))}`,
      "Trial 0" + (s.level + 1) + " · " + trials[s.level].name,
    ),
  );
  if (k === "mandala") overlay.classList.add("wide");
}
function hint(automatic = false) {
  const k = s.station;
  if (!k) {
    toast(
      "Jump near gold strips. Sprint for wide gaps. Grab ropes in the air with " +
        label(prefs.keys.grab) +
        ".",
    );
    return;
  }
  hintTier = Math.min(3, hintTier + 1);
  p.hints++;
  screenHint = notes[k][hintTier];
  if (screen === "puzzle") $("hintLine").textContent = screenHint;
  else toast(screenHint, 5500);
}
function solve(k: Station) {
  s.done.push(k);
  p.values = [];
  selected = -1;
  opened = undefined;
  ritual = k;
  ritualTime = k === "pour" ? 3.5 : k === "shrine" ? 2.1 : 1.05;
  score.fx("bell", s.level);
  if (k === "mandala") s.timed = p.hard ? 43 : 64;
  checkpoint(true);
  if (k === "final") {
    finish = 0;
    show("victory");
    return;
  }
  show("play");
  toast(
    k === "shrine"
      ? "Blessing of " + trials[s.level].gift + " received"
      : k === "jugs"
        ? "Four litres measured · Carry the vessel to the shrine"
        : k === "mandala"
          ? "The ascent begins · Reach the next checkpoint"
          : stationNames[k] + "   ·   Complete",
  );
}
function action(i: number, check = false) {
  const k = s.station;
  if (!k) return;
  let v = p.values;
  p.moves++;
  screenHint = "";
  switch (k) {
    case "bowls":
      if (selected < 0) {
        if (v[i]) selected = i;
      } else {
        v[selected]--;
        v[i]++;
        selected = -1;
      }
      break;
    case "lamps":
      if (!v.length) {
        if (i === 7) v.push(-1);
        else screenHint = "Take the flame from the centre first.";
      } else if (i === path[v.length - 1]) {
        v.push(i);
        score.fx("bell", 0, (i - 3) * 0.55);
      } else {
        p.values = v = [-1];
        screenHint = "The lamps have gone dark. Follow the carved path.";
        score.fx("creak");
      }
      break;
    case "balance":
    case "shadow": {
      let j = i >> 1;
      v[j] = clamp(
        v[j] + (i % 2 ? 1 : -1),
        k === "balance" ? 1 : 0,
        k === "balance" ? 4 : 6,
      );
      break;
    }
    case "water":
      v[i] = (v[i] + 1) % 4;
      break;
    case "jugs":
      p.values = v = vessel(v, i);
      score.fx("wet", 2);
      break;
    case "mirrors":
      v[i] = 1 - v[i];
      break;
    case "mandala":
      if (check) {
        if (!solved(k, v))
          screenHint =
            "The seats do not match the inscriptions. Check the opposite pairs.";
      } else if (i >= 8) selected = i - 8;
      else if (selected >= 0) {
        const old = v.indexOf(selected);
        if (old >= 0) v[old] = v[i];
        v[i] = selected;
        selected = -1;
      } else if (v[i] >= 0) selected = v[i];
      break;
    case "final":
      if (s.level !== 4 || !s.done.includes("shrine")) return;
      if (i === v.length) {
        v.push(i);
        score.fx("bell", 4);
        if (i === 4) ritual = "final";
      } else screenHint = "Return to the next part of the verse.";
      break;
    default:
      v.push(1);
  }
  if (k !== "lamps" && k !== "final") score.fx("turn", s.level);
  if (solved(k, v) && (k !== "mandala" || check)) {
    solve(k);
    return;
  }
  checkpoint();
  puzzle(k);
}
function reset() {
  if (s.station) {
    p.values = fresh(s.station);
    selected = -1;
    screenHint = "Mechanism reset.";
    checkpoint();
    if (screen === "puzzle") puzzle(s.station);
  } else {
    restart();
  }
}
function restart() {
  s.reset();
  yaw = 0;
  pitch = 0.34;
  show("play");
  toast("Checkpoint restored");
}
function ending() {
  show(
    "end",
    panel(
      "The ember lives again",
      `<div class="carving">◆ ◆ ◆ ◆ ◆</div><p>Five blessings restored &nbsp; · &nbsp; ${clock(p.ms)}<br>${p.moves} puzzle moves · ${p.falls} falls · ${p.hints} hints</p><h3>Keeper of the flame</h3><p>${p.falls === 0 ? "Sure-footed · " : ""}${p.hints === 0 ? "Unassisted · " : ""}Pilgrim of Devagiri</p><p class="fine">An original adventure by Vinay Kumar &amp; Codex<br>Blender · Babylon.js · Havok · OpenAI Sound</p>${actions(btn("start", "Replay", "primary"), btn("home", "Main menu"))}`,
      "DIVYA · The Five Divine Trials",
    ),
  );
}
function interact() {
  if (ritualTime > 0) return;
  if (s.station) puzzle(s.station);
  else if (s.next?.kind === "swing")
    toast("Jump and hold " + label(prefs.keys.grab) + " to catch the rope.");
  else toast("Move closer to the next carved court.");
}
function navigate() {
  if (remap) {
    remap = null;
    bindings();
    return;
  }
  if (screen === "play") pause();
  else if (screen === "pause" || screen === "puzzle") show("play");
  else if (screen === "journal") {
    if (modeBeforeJournal === "puzzle" && s.station) puzzle(s.station);
    else show("play");
  } else if (screen === "victory") ending();
  else if (screen !== "loading") {
    if (parentScreen === "pause" && screen !== "end") pause();
    else menu();
  }
}
async function click(a: string) {
  if (screen === "puzzle" && /^p\d+$/.test(a)) return action(+a.slice(1));
  if (a.startsWith("bind-")) {
    remap = a.slice(5) as Key;
    bindings();
    return;
  }
  switch (a) {
    case "new":
      show(
        "confirm",
        panel(
          "Begin again?",
          "<p>This replaces the current checkpoint. Export a copy in Settings first if you want to keep it.</p>" +
            actions(back, btn("start", "Begin Journey", "primary")),
        ),
      );
      break;
    case "start":
    case "continue":
      await startGame(a === "continue");
      break;
    case "settings":
      settings();
      break;
    case "resume":
    case "leave":
      show("play");
      break;
    case "back":
    case "return":
      navigate();
      break;
    case "retry":
      restart();
      break;
    case "controls":
      bindings();
      break;
    case "defaults":
      prefs.keys = { ...defaults };
      bindings();
      break;
    case "home":
      if (screen === "pause") checkpoint(true);
      menu();
      break;
    case "credits":
      show(
        "credits",
        panel(
          "Credits",
          '<p>Game design and development<br>Vinay Kumar &amp; Codex</p><p>Original score · OpenAI Sound<br>Models · Blender &nbsp; / &nbsp; Runtime · Babylon.js and Havok</p><p class="fine">A fictional pilgrimage through Devagiri. The puzzles and ritual sequences are part of the story, not instructions for religious practice.</p>' +
            actions(back),
        ),
      );
      break;
    case "difficulty":
      show(
        "difficulty",
        panel(
          "Choose your path",
          '<p>Applies to the next new journey.</p><div class="stack">' +
            btn(
              "story",
              "Story · Guided hints and gentler winds",
              !prefs.hard ? "selected" : "",
            ) +
            btn(
              "hard",
              "Pilgrim · Strong winds and a shorter ascent",
              prefs.hard ? "selected" : "",
            ) +
            "</div>" +
            actions(back),
        ),
      );
      break;
    case "story":
    case "hard":
      prefs.hard = a === "hard";
      menu();
      break;
    case "check":
      action(-1, true);
      break;
    case "hint":
      hint();
      break;
    case "reset":
      reset();
      break;
    case "journal":
      modeBeforeJournal = screen;
      journal();
      break;
    case "mute":
      prefs.mute = !prefs.mute;
      if (!prefs.mute) void score.unlock();
      screen === "menu" ? menu() : settings();
      break;
    case "full":
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      break;
    case "export":
      if (slot) download(slot);
      break;
    case "import":
      $("upload").click();
      break;
    case "delete":
      show(
        "delete",
        panel(
          "Delete progress?",
          "<p>Erase this browser’s checkpoint and its connected player record.</p>" +
            actions(back, btn("erase", "Delete progress")),
        ),
      );
      break;
    case "erase":
      await erase();
      slot = null;
      menu();
      toast(status);
      break;
  }
  write("divya.prefs", prefs);
}
overlay.addEventListener("click", (e) => {
  const a = (e.target as Element).closest<HTMLElement>("[data-action]")?.dataset
    .action;
  if (a)
    click(a).catch((err) => {
      console.error(err);
      toast("The action could not finish.");
    });
});
$("upload").onchange = async (e) => {
  const field = e.target as HTMLInputElement,
    f = field.files?.[0];
  field.value = "";
  try {
    if (!f || f.size > 8192) throw Error();
    const data = JSON.parse(await f.text());
    if (!valid(data)) throw Error();
    slot = data;
    save(data, true);
    menu();
    toast("Journey imported");
  } catch {
    toast("Invalid save file");
  }
};
overlay.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement,
    key = el.dataset.slider as "music" | "sensitivity" | undefined;
  if (key) prefs[key] = Number(el.value);
  if (el.id === "quality") {
    prefs.quality = +el.value;
    quality = chooseQuality();
    resize();
    toast("Resolution updated. Scene detail applies on entering a temple.");
  }
  write("divya.prefs", prefs);
});
window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (e.code === "Escape") {
    navigate();
    return;
  }
  if (remap) {
    e.preventDefault();
    const duplicate = (Object.keys(defaults) as Key[]).find(
      (k) => prefs.keys[k] === e.code,
    );
    if (duplicate) prefs.keys[duplicate] = prefs.keys[remap];
    prefs.keys[remap] = e.code;
    write("divya.prefs", prefs);
    remap = null;
    bindings();
    return;
  }
  const key = (Object.keys(defaults) as Key[]).find(
    (k) => prefs.keys[k] === e.code,
  );
  if (screen === "journal" && key === "journal") {
    navigate();
    return;
  }
  if (!["play", "puzzle"].includes(screen)) return;
  if (key) e.preventDefault();
  if (key === "reset") {
    reset();
    return;
  }
  if (key === "hint") {
    hint();
    return;
  }
  if (key === "journal" || key === "inspect") {
    modeBeforeJournal = screen;
    journal();
    return;
  }
  if (screen !== "play") return;
  if (key === "use" || (key === "grab" && s.station)) {
    interact();
    return;
  }
  if (key) {
    down.add(key);
    press.add(key);
  }
  if (e.altKey) down.add("walk");
});
window.addEventListener("keyup", (e) => {
  for (const k of Object.keys(defaults) as Key[])
    if (prefs.keys[k] === e.code) down.delete(k);
  if (!e.altKey) down.delete("walk");
});
window.addEventListener("mousemove", (e) => {
  if (screen !== "play" || (!document.pointerLockElement && !e.buttons)) return;
  yaw += e.movementX * 0.0028 * prefs.sensitivity;
  pitch = clamp(pitch + e.movementY * 0.0024 * prefs.sensitivity, -0.07, 1.08);
});
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onmousedown = (e) => {
  if (screen !== "play") return;
  if (e.button === 2) focus = true;
  else if (s.station) interact();
  else if (!document.pointerLockElement)
    canvas.requestPointerLock()?.catch(() => {});
};
window.onmouseup = () => (focus = false);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && screen === "play") {
    checkpoint(true);
    pause();
  }
});
window.addEventListener("blur", () => {
  down.clear();
  if (screen === "play") pause();
});
window.addEventListener("pagehide", () => {
  if (["play", "puzzle", "pause"].includes(screen)) checkpoint(true);
});
window.addEventListener("resize", resize);
function input(): Input {
  const x = +down.has("right") - +down.has("left"),
    z = +down.has("forward") - +down.has("back"),
    d = Math.max(1, Math.hypot(x, z));
  const u = {
    x: (x * Math.cos(yaw) + z * Math.sin(yaw)) / d,
    z: (z * Math.cos(yaw) - x * Math.sin(yaw)) / d,
    jump: press.has("jump"),
    low: down.has("slide"),
    grab: down.has("grab"),
    run: down.has("sprint"),
    walk: down.has("walk"),
  };
  press.clear();
  return u;
}
function step(u: Input) {
  if (screen !== "play") return;
  const pos = new Vector3(s.x, s.y, s.z);
  s.tick(u);
  if (s.ground && !s.mode && !s.low) {
    const target = w.physics.sweep(pos, new Vector3(s.x, s.y, s.z), true);
    s.x = target.x;
    s.z = target.z;
  }
  for (const e of s.events) {
    if (e === "checkpoint") {
      checkpoint();
      toast("◇   Checkpoint saved", 1250);
    } else if (e === "fall") {
      yaw = 0;
      pitch = 0.34;
      score.fx("crash");
      toast("Return to the path · Checkpoint restored");
    } else score.fx(e, s.level);
  }
  s.events.length = 0;
  if (s.finished && s.level < 4) void level(s.level + 1);
}
function updateHud() {
  const next = stages[s.level][s.done.length];
  const title = next ? stationNames[next] : "Follow the ascending path";
  const obj =
    "<small>0" +
    (s.level + 1) +
    " &nbsp; · &nbsp; " +
    trials[s.level].name +
    "</small>" +
    title;
  if ($("objective").innerHTML !== obj) $("objective").innerHTML = obj;
  const blessings = s.level + Number(s.done.includes("shrine"));
  $("gifts").textContent = "◆".repeat(blessings) + "◇".repeat(5 - blessings);
  $("timer").textContent = s.timed > 0 ? clock(s.timed * 1000) : "";
  const text = s.station
    ? label(prefs.keys.use) + "   ·   " + stationNames[s.station]
    : s.hint ||
      (levelTime < 7
        ? `${label(prefs.keys.forward)}${label(prefs.keys.left)}${label(prefs.keys.back)}${label(prefs.keys.right)} move    ·    Shift sprint    ·    Space jump    ·    ${label(prefs.keys.journal)} journal`
        : "");
  $("prompt").textContent = text
    .replace("Space", label(prefs.keys.jump))
    .replace("Shift", label(prefs.keys.sprint))
    .replace("Ctrl", label(prefs.keys.slide))
    .replace(/\bF\b/, label(prefs.keys.grab));
}
function frame() {
  if (working || !w || screen === "loading") return;
  const now = performance.now(),
    dt = Math.min((now - previousFrame) / 1000, 0.1);
  previousFrame = now;
  if (screen === "play" || screen === "puzzle") p.ms += dt * 1000;
  if (screen === "play") {
    levelTime += dt;
    if (ritualTime > 0) {
      ritualTime -= dt;
      if (ritualTime <= 0) ritual = "";
    }
    accum += dt;
    while (accum >= 1 / 60) {
      step(input());
      accum -= 1 / 60;
    }
    if (working) return;
    updateHud();
  }
  if (screen === "puzzle" && !p.hard) {
    hintAge += dt;
    if (hintAge >= [45, 90, 150][hintTier]) hint(true);
  }
  if (screen === "victory") {
    finish += dt;
    if (finish >= 9) ending();
  }
  const home =
    screen === "menu" ||
    (parentScreen === "menu" &&
      [
        "settings",
        "credits",
        "difficulty",
        "confirm",
        "controls",
        "delete",
      ].includes(screen));
  w.puzzleData = p.values;
  if (home || ["play", "victory", "end", "puzzle"].includes(screen))
    w.update(dt, home ? "menu" : screen, yaw, pitch, ritual, finish, focus);
  score.update(
    s,
    screen === "pause",
    screen === "puzzle",
    !!ritual,
    finish > 0,
    Math.min(
      Infinity,
      ...w.waterfalls.map((q) => Math.hypot(s.x - q.x, s.z - q.z)),
    ),
  );
  w.scene.render();
}
function chooseQuality() {
  return prefs.quality >= 0
    ? prefs.quality
    : engine.getCaps().maxTextureSize < 8192 ||
        navigator.hardwareConcurrency <= 4
      ? 0
      : engine.isWebGPU
        ? 2
        : 1;
}
async function boot() {
  engine = await create(canvas);
  quality = chooseQuality();
  resize();
  $("loading").textContent = "Loading the court, Arjun and the temple bells…";
  w = new World(engine, s, quality);
  await w.load();
  menu();
  engine.runRenderLoop(frame);
  if (!slot && !import.meta.env.DEV)
    recover().then((data) => {
      if (data && !slot && screen === "menu") {
        slot = data;
        menu();
      }
    });
  if (import.meta.env.DEV)
    Object.assign(window, {
      trial: {
        get state() {
          return s;
        },
        get screen() {
          return screen;
        },
        step,
        interact,
        get view() {
          return w;
        },
        get save() {
          return p;
        },
      },
    });
}
boot().catch((e) => {
  if (!location.search.includes("webgl") && "gpu" in navigator) {
    location.replace("/?webgl");
    return;
  }
  console.error(e);
  $("overlay").innerHTML = panel(
    "Unable to open Devagiri",
    '<p>Check WebGL 2 and hardware acceleration, then reload in a current desktop browser.</p><a href="/?webgl">Try WebGL 2</a>',
  );
});

import {
  glyph,
  path,
  signs,
  trace,
  flow,
  torque,
  seats,
  pieces,
  glass,
  lotus,
  projected,
  rites,
  trials,
  type Station,
} from "../puzzles/rules";
export const btn = (act: string, label: string, style = "") =>
  `<button class="${style}" data-action="${act}">${label}</button>`;
export const act = (i: number, text: string, cls = "") =>
  btn("p" + i, text, cls);
const row = (content: string) => '<div class="group">' + content + "</div>";
const dial = (list: string[], centre: string, lit: number[]) =>
  '<div class="dial"><div class="core">' +
  centre +
  "</div>" +
  list
    .map(
      (item, i) =>
        `<button class="${lit.includes(i) ? "lit" : ""}" data-action="p${i}" style="top:${50 - 42 * Math.cos((i * 2 * Math.PI) / list.length)}%;left:${50 + 42 * Math.sin((i * 2 * Math.PI) / list.length)}%">${item}</button>`,
    )
    .join("") +
  "</div>";
const numbers = (v: number[], names: string[], unit: string) =>
  v
    .map((n, i) =>
      row(
        names[i] +
          act(2 * i, "−") +
          '<b class="number">' +
          n +
          unit +
          "</b>" +
          act(2 * i + 1, "+"),
      ),
    )
    .join("");
export const clues = (n: number) =>
  '<div class="journal">' +
  trials
    .slice(0, n)
    .map((t) => "<p><b>" + t.gift + "</b> · " + t.clue + "</p>")
    .join("") +
  "</div>";
export function board(
  k: Station,
  v: number[],
  selected: number,
  level: number,
) {
  switch (k) {
    case "bowls":
      return (
        row(
          v
            .map((n, i) =>
              act(
                i,
                ["First", "Second", "Third"][i] +
                  "<b>" +
                  n +
                  "</b><span>" +
                  "●".repeat(n) +
                  "</span>",
                "bowl " + (selected === i ? "selected" : ""),
              ),
            )
            .join(""),
        ) +
        "<p>" +
        (selected < 0
          ? "Select the source bowl"
          : "Choose a destination for one offering") +
        "</p>"
      );
    case "lamps":
      return (
        '<p class="carving">' +
        path.map((n) => glyph[n]).join("  →  ") +
        "</p>" +
        dial(
          glyph.map((g, i) => g + "<br><small>" + signs[i] + "</small>"),
          v.length ? String(v.length - 1) + " / 7" : act(7, "Take flame"),
          v.slice(1),
        )
      );
    case "balance":
      return (
        '<svg width="94%" viewBox="0 0 440 114"><path d="M196 106L220 53L244 106Z" fill="#9c7451"/><g transform="rotate(' +
        torque(v) / 61 +
        ' 220 53)"><path d="M30 53H410" stroke="#d8ac63" stroke-width="6"/><path fill="#a9aca1" d="M62 16h46v34H62zM' +
        (207 + 45 * v[0]) +
        " 28h25v21h-25zM" +
        (207 + 45 * v[1]) +
        ' 59h25v34h-25z"/></g></svg><p>Left · 40 kg at 3 m &nbsp; | &nbsp; Difference · ' +
        Math.abs(torque(v)).toFixed(1) +
        " N·m</p>" +
        numbers(v, ["20 kg track", "40 kg track"], " m")
      );
    case "water": {
      const count = flow(v);
      return (
        '<svg width="80%" viewBox="0 0 360 225"><path d="M0 50H47M95 98V121M144 170H198M246 218V225" stroke="#63cbee" stroke-width="9"/>' +
        [
          [95, 50],
          [95, 170],
          [246, 170],
        ]
          .map(
            ([x, y], i) =>
              `<g transform="translate(${x},${y}) rotate(${v[i] * 90})"><rect x="-48" y="-48" width="96" height="96" fill="#364447" stroke="#b7955a"/><path d="M0 -48V0H48" fill="none" stroke="${i < count ? "#69e2ff" : "#bcb59e"}" stroke-width="11"/></g>`,
          )
          .join("") +
        "</svg>" +
        row(v.map((_, i) => act(i, "Turn " + (i + 1) + " ↻")).join("")) +
        "<p>" +
        count +
        " of 3 channels flowing</p>"
      );
    }
    case "jugs":
      return (
        row(
          v
            .map(
              (n, i) =>
                `<div style="height:100px;min-width:120px;background:linear-gradient(0deg,#32768a ${(100 * n) / (i ? 3 : 5)}%,#17383e 0);border:3px solid #d89a42;border-top:none;border-radius:0 0 35px 35px;padding:32px 0">${n} / ${i ? 3 : 5} L</div>`,
            )
            .join(""),
        ) +
        row(
          [
            "Fill 5 L",
            "Fill 3 L",
            "Pour 5 → 3",
            "Pour 3 → 5",
            "Empty 5 L",
            "Empty 3 L",
          ]
            .map((name, i) => act(i, name))
            .join(""),
        )
      );
    case "mirrors": {
      const { points, hits } = trace(v);
      return (
        `<svg class="light-board" viewBox="-.6 -.55 11 8.85"><polyline points="${points.join(" ")}" stroke="#ffd366" fill="none" stroke-width=".085"/><circle cx="0" cy="5" r=".36" fill="#ffcc67"/>` +
        glass
          .map(
            ([x, y], i) =>
              `<g transform="translate(${x} ${y})" data-action="p${i}"><circle r=".57" fill="#514539" stroke="#b18b56" stroke-width=".04"/><path d="M-.35 ${v[i] ? -0.35 : 0.35}L.35 ${v[i] ? 0.35 : -0.35}" stroke="#f2d4a3" stroke-width=".1"/></g>`,
          )
          .join("") +
        lotus
          .map(
            ([x, y], i) =>
              `<text text-anchor="middle" x="${x}" y="${y + 0.2}" fill="${hits.has(i) ? "#ffe181" : "#75878b"}" font-size=".64">✿</text>`,
          )
          .join("") +
        "</svg>" +
        row(glass.map((_, i) => act(i, "↻ " + (i + 1))).join(""))
      );
    }
    case "shadow":
      return (
        '<svg width="215" viewBox="-110 -105 220 210"><circle r="69" fill="none" stroke="#eac471" stroke-dasharray="3 6"/>' +
        projected(v)
          .map(
            (n, i) =>
              `<g transform="rotate(${120 * i}) translate(${n * 9} 0)"><path d="M0 -69 A69 69 0 0 1 59.75 34.5 L0 0Z" fill="#081113" stroke="${n ? "#967e5d" : "#f7d478"}" stroke-width="5"/></g>`,
          )
          .join("") +
        "</svg>" +
        numbers(v, ["East", "South", "West"], "")
      );
    case "mandala":
      return (
        clues(4) +
        dial(
          v.map((n, i) => seats[n] || String(i + 1)),
          selected >= 0 ? seats[selected] : "North ↑",
          v.map((n, i) => (n >= 0 ? i : -1)),
        ) +
        row(
          pieces
            .map((n) => act(8 + n, seats[n], selected === n ? "selected" : ""))
            .join(""),
        ) +
        btn("check", "Test alignment", "primary")
      );
    case "final":
      return (
        '<p class="carving">' +
        "◆ ".repeat(v.length) +
        "◇ ".repeat(5 - v.length) +
        "</p>" +
        row(
          [3, 1, 4, 2, 0]
            .map((i) => act(i, rites[i], v.includes(i) ? "lit" : ""))
            .join(""),
        )
      );
    case "pour":
      return act(0, "Pour the measured water", "primary");
    case "shrine":
      return act(0, "Fold hands · " + trials[level].gift, "primary");
  }
}

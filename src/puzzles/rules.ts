export const trials = [
  {
    name: "Ganesha",
    gift: "Wisdom",
    place: "The lotus court",
    clue: "Set the lotus at the north mark. The mace follows it clockwise.",
  },
  {
    name: "Hanuman",
    gift: "Strength",
    place: "The wind pass",
    clue: "Set the bow opposite the lotus. The sword comes immediately before the bow.",
  },
  {
    name: "Shiva",
    gift: "Transformation",
    place: "The hidden spring",
    clue: "Place the trident between the mace and sword. The conch is opposite the mace.",
  },
  {
    name: "Vishnu",
    gift: "Balance",
    place: "The mirror lake",
    clue: "Set the chakra opposite the trident. The spear completes the circle.",
  },
  {
    name: "Durga",
    gift: "Courage",
    place: "The last ascent",
    clue: "Start at the top. Read the eight seats clockwise.",
  },
];
export const signs = ["Sun", "Drop", "Leaf", "Moon", "Star", "Peak", "Flower"];
export const glyph = ["☀", "◉", "❧", "☾", "✦", "△", "✿"];
export const path = [3, 1, 6, 0, 5, 2, 4];
export const seats = [
  "Lotus",
  "Gada",
  "Trishul",
  "Sword",
  "Bow",
  "Conch",
  "Chakra",
  "Spear",
];
export const pieces = [4, 7, 1, 5, 2, 0, 3, 6];
export const rites = [
  "Set the five blessings",
  "Offer flowers",
  "Light the central diya",
  "Ring the brass bell",
  "Fold hands in prayer",
];
export const stationNames = {
  bowls: "The missing offerings",
  lamps: "The seven diyas",
  balance: "The Gada counterweight",
  water: "The hillside channels",
  jugs: "The two vessels",
  pour: "Abhishekam",
  mirrors: "The divine light",
  shadow: "The shadow wheel",
  mandala: "The weapon mandala",
  shrine: "Receive the blessing",
  final: "The sacred flame",
};
export type Station = keyof typeof stationNames;
export const stages: Station[][] = [
  ["bowls", "lamps", "shrine"],
  ["balance", "shrine"],
  ["water", "jugs", "pour", "shrine"],
  ["mirrors", "shadow", "shrine"],
  ["mandala", "shrine", "final"],
];
export const notes: Record<Station, string[]> = {
  bowls: [
    "Divide eleven offerings among the three bowls. The second needs twice the first. The third needs three more than the first.",
    "Select a bowl to take one offering, then another to place it.",
    "If the first has x, the three together hold 4x + 3.",
    "Leave two in the first bowl and four in the second.",
  ],
  lamps: [
    "Take the flame. Read the stone path from the crescent, then light the seven lamps in order. A wrong lamp extinguishes the circle.",
    "The inscription reads from left to right.",
    "The drop comes between the moon and flower.",
    "Moon, drop, flower, sun, peak, leaf, star.",
  ],
  balance: [
    "One stone pulls down on the left. Move the two loads on separate parallel tracks until their turning force matches it.",
    "Mass alone does not decide the balance.",
    "Multiply each mass by its distance from the pivot.",
    "Try two metres on both tracks.",
  ],
  water: [
    "Turn each groove so water can descend from the spring at the left to the pool below. A dead end diverts the flow.",
    "Follow the blue line downhill one stone at a time.",
    "The first stone must turn the water downward.",
    "Join west to south, north to east, then west to south.",
  ],
  jugs: [
    "The door mechanism needs exactly four litres in the large vessel. Fill, empty or transfer water until it measures four.",
    "The smaller vessel can measure the excess.",
    "Leave two litres in the small vessel.",
    "Fill the five, pour into the three, empty the three, pour the remaining two into it, refill the five, then top up the three.",
  ],
  pour: [
    "Carry the four litres to the marked worship position. Make a respectful water offering.",
    "The vessel is ready.",
    "Follow the lights.",
    "Use the pouring action.",
  ],
  mirrors: [
    "Turn each bronze mirror to pass the ray through all three lotus receivers. Each mirror reflects the light at a right angle.",
    "Start beside the sun on the left.",
    "Guide the light up, right, then down.",
    "The last two reflections must send light right and then up.",
  ],
  shadow: [
    "Slide each raised carving until its projected shadow completes the wheel. Gold ticks show the missing arcs.",
    "Move one arc at a time.",
    "A carving casts its shadow further along the path of sunlight.",
    "Move the three sliders to 3, 5 and 2.",
  ],
  mandala: [
    "Seat all eight emblems clockwise from the north mark. Consult the four recovered inscriptions. Select a symbol, then a seat.",
    "Start with the lotus.",
    "The mace is the Gada and the trident is the Trishul.",
    "The first four are lotus, Gada, Trishul and sword. Use the opposite pairs for the others.",
  ],
  shrine: [
    "Stand at the lamp and fold your hands to receive the blessing.",
    "Approach the altar.",
    "Stand at its foot.",
    "Choose the prayer action.",
  ],
  final: [
    "Offer the five blessings, then flowers. Bring light, sound and finally silence.",
    "Read the verse in order.",
    "Light the lamp before ringing the bell.",
    "Blessings, flowers, diya, bell, prayer.",
  ],
};
export function fresh(k: Station): number[] {
  return {
    bowls: [5, 3, 3],
    lamps: [],
    balance: [1, 3],
    water: [0, 2, 3],
    jugs: [0, 0],
    pour: [],
    mirrors: [1, 0, 0, 1, 1],
    shadow: [0, 1, 6],
    mandala: Array(8).fill(-1),
    shrine: [],
    final: [],
  }[k].slice();
}
export function vessel(v: number[], i: number) {
  let [a, b] = v;
  if (i === 0) a = 5;
  if (i === 1) b = 3;
  if (i === 2) {
    let n = Math.min(a, 3 - b);
    a -= n;
    b += n;
  }
  if (i === 3) {
    let n = Math.min(b, 5 - a);
    b -= n;
    a += n;
  }
  if (i === 4) a = 0;
  if (i === 5) b = 0;
  return [a, b];
}
export const torque = (v: number[]) => 9.81 * (20 * v[0] + 40 * v[1] - 40 * 3);
export const channels = [
  { h: 4, in: 3, out: 2 },
  { h: 3, in: 0, out: 1 },
  { h: 2, in: 3, out: 2 },
];
export function flow(v: number[]) {
  let head = 5,
    connected = 0,
    water = 12;
  for (let i = 0; i < 3; i++) {
    const c = channels[i],
      ports = [v[i], (v[i] + 1) % 4];
    if (
      head <= c.h ||
      water <= 0 ||
      !ports.includes(c.in) ||
      !ports.includes(c.out)
    )
      break;
    water -= 1;
    head = c.h;
    connected++;
  }
  return connected;
}
export const glass = [
    [2, 5],
    [2, 2],
    [5, 2],
    [5, 6],
    [8, 6],
  ],
  lotus = [
    [2, 3],
    [5, 4],
    [8, 2],
  ];
export function trace(v: number[]) {
  let x = 0,
    y = 5,
    dx = 1,
    dy = 0;
  const hits = new Set<number>(),
    points = [[x, y]];
  for (let i = 0; i < 70; i++) {
    x += dx;
    y += dy;
    if (x < 0 || y < 0 || x > 10 || y > 8) {
      points.push([x, y]);
      break;
    }
    const j = lotus.findIndex(([u, w]) => u === x && w === y);
    if (j >= 0) hits.add(j);
    const m = glass.findIndex(([u, w]) => u === x && w === y);
    if (m === -1) continue;
    points.push([x, y]);
    const nx = Math.SQRT1_2,
      ny = (v[m] ? -1 : 1) * nx,
      dot = dx * nx + dy * ny;
    dx = Math.round(dx - 2 * dot * nx);
    dy = Math.round(dy - 2 * dot * ny);
  }
  return { points, hits };
}
export const projected = (v: number[]) =>
  v.map((x, i) => x + [2, 1, 3][i] - [5, 6, 5][i]);
export function solved(k: Station, v: number[]) {
  switch (k) {
    case "bowls":
      return (
        v[0] * 2 === v[1] &&
        v[0] + 3 === v[2] &&
        v.reduce((a, b) => a + b, 0) === 11
      );
    case "lamps":
      return v.join() === [-1, ...path].join();
    case "balance":
      return Math.abs(torque(v)) < 0.001;
    case "water":
      return flow(v) === 3;
    case "jugs":
      return v[0] === 4;
    case "mirrors":
      return trace(v).hits.size === 3;
    case "shadow":
      return projected(v).every((x) => Math.abs(x) < 0.36);
    case "mandala":
      return v.length === 8 && v.every((x, i) => x === i);
    case "final":
      return v.length === 5 && v.every((x, i) => x === i);
    default:
      return v[0] === 1;
  }
}

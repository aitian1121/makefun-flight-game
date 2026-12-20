// Skyward Vale - shared tuning constants and the three route legs.
// Everything the flight model, world builder and HUD agree on lives here,
// so balancing the game never means hunting magic numbers across files.

export const VIEW = {
  width: 1280,
  height: 720,
  horizonRatio: 0.42, // where the horizon sits before pitch moves it
  focal: 620, // perspective focal length in pixels at 1280 wide
};

export const PLANE = {
  minSpeed: 38, // knots-ish units; below stallSpeed the nose drops
  stallSpeed: 52,
  cruiseSpeed: 118,
  maxSpeed: 205,
  boostSpeed: 248,
  climbRate: 26, // metres per second at full pitch and cruise
  sinkRate: 30,
  turnRate: 0.85, // radians of heading change per second at full bank
  maxBank: 0.95, // radians of visual roll
  maxPitch: 0.55,
  ceiling: 620, // metres; thin air pushes you back down above this
  valleyHalfWidth: 340, // metres from centreline to the mountain walls
};

export const FUEL = {
  tank: 100,
  idleBurn: 0.55, // units per second at zero throttle
  fullBurn: 2.6, // units per second at full throttle
  boostBurn: 4.4,
};

// Three legs of one valley route. Each leg changes the decisions, not just
// the numbers: leg 1 teaches rings, leg 2 adds crosswind and balloons in
// the ring line, leg 3 threads storm cells between higher peaks on a
// tighter clock with less fuel margin.
export const LEGS = [
  {
    name: "Leg 1 · Dawn Meadows",
    nameZh: "第一段 · 晨光草甸",
    length: 5200,
    rings: 8,
    balloons: 4,
    storms: 0,
    peaks: 6,
    wind: 0,
    timeLimit: 95,
    fuel: 100,
    ringRadius: 46,
    skyTop: "#2e5f9e",
    skyMid: "#7fb2dd",
    skyLow: "#f6cf9a",
    sun: "#fff3c4",
    fieldA: "#79a94e",
    fieldB: "#5d8f3e",
    fieldC: "#c9b458",
  },
  {
    name: "Leg 2 · Balloon Fair",
    nameZh: "第二段 · 热气球集市",
    length: 6000,
    rings: 10,
    balloons: 11,
    storms: 2,
    peaks: 9,
    wind: 9,
    timeLimit: 100,
    fuel: 92,
    ringRadius: 40,
    skyTop: "#35649f",
    skyMid: "#8fc0e4",
    skyLow: "#ffd9a3",
    sun: "#fff0b8",
    fieldA: "#6f9f4a",
    fieldB: "#4f7f38",
    fieldC: "#d8bd5e",
  },
  {
    name: "Leg 3 · Storm Gate",
    nameZh: "第三段 · 风暴之门",
    length: 6600,
    rings: 12,
    balloons: 8,
    storms: 7,
    peaks: 13,
    wind: -14,
    timeLimit: 105,
    fuel: 86,
    ringRadius: 34,
    skyTop: "#274b78",
    skyMid: "#6d97bd",
    skyLow: "#f2b183",
    sun: "#ffe3ae",
    fieldA: "#5d8a44",
    fieldB: "#426c31",
    fieldC: "#b9a44f",
  },
];

export const SCORE = {
  ring: 100,
  comboStep: 25, // extra per consecutive ring, capped by comboCap
  comboCap: 8,
  nearMiss: 40,
  legBonus: 500,
  timeBonusPerSecond: 5,
  fuelBonusPerUnit: 2,
  damagePenalty: 150,
};

export const COLORS = {
  ink: "#12212e",
  panel: "rgba(10, 26, 38, 0.72)",
  panelEdge: "rgba(255, 214, 140, 0.55)",
  brass: "#e8b64c",
  brassBright: "#ffd76e",
  cream: "#fdf6e3",
  danger: "#ff5a4e",
  ok: "#7ee08a",
  ringGold: "#ffcf4d",
  ringNext: "#ffe98a",
};

// Deterministic PRNG (mulberry32) so a leg always builds the same valley:
// screenshots, practice runs and the ?seed= shot hooks stay reproducible.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Frame-rate independent smoothing factor for a given responsiveness.
export function damp(rate, dt) {
  return 1 - Math.exp(-rate * dt);
}

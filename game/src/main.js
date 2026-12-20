// Skyward Vale （云谷航线） - game state machine and main loop.
// Title -> three legs of ring-running down one valley -> victory or a
// mountain. Collisions, scoring, particles and screen flow live here;
// flight physics, world building, drawing, HUD, sound and input each
// have their own module.

import { VIEW, SCORE, clamp } from "./config.js";
import { buildLeg, nextRing } from "./world.js";
import { newPlane, stepFlight } from "./flight.js";
import {
  makeProjector, drawSky, drawGround, drawPeaks, drawClouds,
  drawBalloons, drawStorms, drawRings, drawPlane, drawSpeedStreaks,
} from "./render.js";
import { drawHud, drawFloaters } from "./hud.js";
import {
  drawTitle, drawHelp, drawPause, drawLegBanner, drawLegClear,
  drawGameOver, drawVictory,
} from "./screens.js";
import { Input } from "./input.js";
import { SoundBank } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 7);
const shot = params.get("shot");

const input = new Input(canvas);
const sound = new SoundBank();

const state = {
  mode: "title", // title | help | flying | paused | legclear | gameover | victory
  helpReturn: "title",
  legIndex: 0,
  world: buildLeg(0, seed),
  plane: newPlane(),
  score: 0,
  combo: 0,
  bestCombo: 0,
  totalRings: 0,
  nearMisses: 0,
  timeLeft: 0,
  time: 0,
  bannerFor: 0,
  floaters: [],
  particles: [],
  legStats: { rings: 0, bestCombo: 0 },
  endTitle: "",
  endReason: "",
  rating: "",
  best: Number(localStorage.getItem("skyward-vale-best") || 0),
  muted: false,
  stallHornAt: 0,
};

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function startLeg(legIndex, keepScore) {
  state.legIndex = legIndex;
  state.world = buildLeg(legIndex, seed);
  state.plane = newPlane();
  state.plane.fuel = state.world.leg.fuel;
  if (legIndex > 0) state.plane.hull = Math.min(100, state.plane.hull + 0);
  state.timeLeft = state.world.leg.timeLimit;
  state.combo = 0;
  state.legStats = { rings: 0, bestCombo: 0 };
  state.floaters = [];
  state.particles = [];
  state.bannerFor = 3.2;
  if (!keepScore) {
    state.score = 0;
    state.totalRings = 0;
    state.bestCombo = 0;
    state.nearMisses = 0;
  }
  state.mode = "flying";
  announce(`${state.world.leg.name}. Thread ${state.world.rings.length} golden rings.`);
}

function startRun() {
  sound.ensure();
  sound.click();
  startLeg(0, false);
}

function endRun(title, reason) {
  state.mode = "gameover";
  state.endTitle = title;
  state.endReason = reason;
  if (state.score > state.best) {
    state.best = state.score;
    localStorage.setItem("skyward-vale-best", String(state.best));
  }
  announce(`${title}. ${reason} Score ${state.score}. Press Enter to fly again.`);
}

function finishLeg() {
  const leg = state.world.leg;
  const timeBonus = Math.round(Math.max(0, state.timeLeft)) * SCORE.timeBonusPerSecond;
  const fuelBonus = Math.round(state.plane.fuel) * SCORE.fuelBonusPerUnit;
  state.score += SCORE.legBonus + timeBonus + fuelBonus;
  if (state.legIndex >= 2) {
    state.mode = "victory";
    state.rating =
      state.score >= 6500 ? "★ Valley Ace" :
      state.score >= 4800 ? "Route Captain" :
      state.score >= 3200 ? "Seasoned Tourer" : "Valley Pilot";
    if (state.score > state.best) {
      state.best = state.score;
      localStorage.setItem("skyward-vale-best", String(state.best));
    }
    sound.fanfare();
    announce(`Route complete. Score ${state.score}. Rating ${state.rating}.`);
  } else {
    state.mode = "legclear";
    sound.fanfare();
    announce(`${leg.name} clear. Score ${state.score}. Press Enter for the next leg.`);
  }
}

function addFloater(text, x, y, color, size) {
  state.floaters.push({ text, x, y, color, size, age: 0 });
}

function burst(x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 40,
      life: 0.7 + Math.random() * 0.7,
      age: 0,
      color,
      size: 2.5 + Math.random() * 4.5,
    });
  }
}

function damage(amount, why) {
  const plane = state.plane;
  plane.hull = Math.max(0, plane.hull - amount);
  plane.shake = Math.min(1.4, plane.shake + 0.85);
  state.score = Math.max(0, state.score - SCORE.damagePenalty);
  state.combo = 0;
  addFloater(`-${SCORE.damagePenalty}  ${why}`, VIEW.width / 2, 300, "#ff8a7a", 30);
  burst(VIEW.width / 2, VIEW.height * 0.6, "#ffb37a", 26, 190);
  sound.thud();
  if (plane.hull <= 0) {
    sound.crash();
    endRun("💥  DOWN IN THE VALLEY", "The hull gave up before the route did.");
  }
}

// Ring, balloon, storm and finish checks, run after each physics step.
// A ring counts when the plane crosses its plane inside the radius;
// crossing outside is a miss and breaks the combo.
function checkWorld(prevZ) {
  const plane = state.plane;
  const world = state.world;
  const proj = makeProjector(plane);

  for (const ring of world.rings) {
    if (ring.taken || ring.missed) continue;
    if (prevZ < ring.z && plane.z >= ring.z) {
      const dx = plane.x - ring.x;
      const dy = plane.y - ring.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= ring.radius) {
        ring.taken = true;
        state.combo += 1;
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        state.legStats.bestCombo = Math.max(state.legStats.bestCombo, state.combo);
        state.legStats.rings += 1;
        state.totalRings += 1;
        const gained = SCORE.ring + Math.min(state.combo - 1, SCORE.comboCap) * SCORE.comboStep;
        state.score += gained;
        const p = proj.project(ring.x, ring.y, ring.z + 30);
        addFloater(`+${gained}${state.combo >= 2 ? `  COMBO ×${state.combo}` : ""}`,
          p ? p.x : VIEW.width / 2, p ? p.y : 300, "#ffe98a", 34);
        burst(VIEW.width / 2, VIEW.height * 0.58, "#ffd76e", 30, 230);
        sound.ring(state.combo);
        announce(`Ring ${state.legStats.rings} of ${world.rings.length}. Score ${state.score}.`);
      } else {
        ring.missed = true;
        state.combo = 0;
        addFloater("RING MISSED", VIEW.width / 2, 300, "#ffb3a3", 28);
        sound.miss();
      }
    }
  }

  for (const b of world.balloons) {
    if (b.hit) continue;
    const dz = Math.abs(plane.z - b.z);
    if (dz > 26) continue;
    const dx = plane.x - b.x;
    const dy = plane.y - b.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 34) {
      b.hit = true;
      damage(26, "BALLOON!");
    } else if (dist < 62 && dz < 10 && !b.nearCounted) {
      b.nearCounted = true;
      state.nearMisses += 1;
      state.score += SCORE.nearMiss;
      addFloater(`+${SCORE.nearMiss}  NEAR MISS`, VIEW.width / 2, 330, "#bfe8ff", 26);
      sound.nearMiss();
    }
  }

  for (const s of world.storms) {
    const dz = plane.z - s.z;
    if (Math.abs(dz) > s.radius) continue;
    const dx = plane.x - s.x;
    const dy = plane.y - s.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < s.radius) {
      plane.turbulence = Math.min(1.3, plane.turbulence + 0.05);
      if (!s.touched) {
        s.touched = true;
        damage(18, "STORM CELL!");
        sound.thunder();
      }
    }
  }

  if (plane.z >= world.finishZ && state.mode === "flying") finishLeg();
}

function updateFlying(dt) {
  const plane = state.plane;
  const controls = input.flightControls(dt);
  const prevZ = plane.z;
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    endRun("⏱  OUT OF TIME", "The gate closed with the valley still ahead of you.");
    return;
  }
  const events = stepFlight(plane, state.world, controls, state.world.leg.wind, dt, state.time);
  for (const ev of events) {
    if (ev === "terrain") {
      sound.crash();
      endRun("⛰  INTO THE MOUNTAIN", "Granite always wins. Climb earlier next time.");
      return;
    }
    if (ev === "ground") {
      if (plane.engineOut && plane.speed < 95) {
        endRun("🛬  FORCED LANDING", "Out of fuel, down in the meadows. The plane survives; the route does not.");
      } else {
        sound.crash();
        endRun("💥  INTO THE FIELDS", "The valley floor is not a runway at that speed.");
      }
      return;
    }
    if (ev === "fuel-empty") {
      addFloater("ENGINE OUT — GLIDE!", VIEW.width / 2, 280, "#ff8a7a", 32);
      announce("Engine out. Glide to the fields or stretch to the finish.");
    }
    if (ev === "stall" && state.time - state.stallHornAt > 1.6) {
      state.stallHornAt = state.time;
      sound.stallHorn();
    }
  }
  // Balloons drift on the wind so the line keeps changing.
  for (const b of state.world.balloons) {
    b.x += (b.drift + state.world.leg.wind * 0.35) * dt;
    if (b.x > 430) b.drift = -Math.abs(b.drift);
    if (b.x < -430) b.drift = Math.abs(b.drift);
  }
  checkWorld(prevZ);
  if (state.bannerFor > 0) state.bannerFor -= dt;
}

function handleEvents() {
  for (const ev of input.drainEvents()) {
    if (ev.type === "pointer") {
      sound.ensure();
      if (state.mode === "title") startRun();
      continue;
    }
    if (ev.type !== "key") continue;
    const key = ev.key;
    sound.ensure();
    if (key === "m") {
      state.muted = sound.toggleMute();
      announce(state.muted ? "Sound muted." : "Sound on.");
      continue;
    }
    if (key === "h") {
      if (state.mode === "help") state.mode = state.helpReturn;
      else if (["title", "paused", "flying"].includes(state.mode)) {
        state.helpReturn = state.mode === "flying" ? "paused" : state.mode;
        state.mode = "help";
      }
      continue;
    }
    if (key === "p" || key === "escape") {
      if (state.mode === "flying") state.mode = "paused";
      else if (state.mode === "paused") state.mode = "flying";
      continue;
    }
    if (key === "r" && (state.mode === "paused" || state.mode === "flying")) {
      startLeg(state.legIndex, state.legIndex > 0);
      continue;
    }
    if (key === "enter") {
      if (state.mode === "title" || state.mode === "gameover" || state.mode === "victory") startRun();
      else if (state.mode === "legclear") startLeg(state.legIndex + 1, true);
      else if (state.mode === "paused") state.mode = "flying";
      else if (state.mode === "help") state.mode = state.helpReturn;
    }
  }
}

function draw() {
  const plane = state.plane;
  const world = state.world;
  const proj = makeProjector(plane);
  drawSky(ctx, plane, world.leg, state.time);
  drawGround(ctx, plane, world, proj);
  drawPeaks(ctx, plane, world, proj);
  drawStorms(ctx, plane, world, proj, state.time);
  drawBalloons(ctx, plane, world, proj, state.time);
  drawRings(ctx, plane, world, proj, state.time, nextRing(world));
  drawClouds(ctx, plane, world, proj);
  drawSpeedStreaks(ctx, plane, state.time);
  const smoke = plane.hull < 55 ? clamp((55 - plane.hull) / 55, 0, 1) : 0;
  drawPlane(ctx, plane, state.time, smoke);

  // Particles (ring sparks, damage debris) above the aircraft.
  for (const p of state.particles) {
    ctx.globalAlpha = clamp(1 - p.age / p.life, 0, 1);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (["flying", "paused", "legclear", "gameover", "victory"].includes(state.mode)) {
    drawHud(ctx, {
      plane, world,
      score: state.score,
      combo: state.combo,
      timeLeft: state.timeLeft,
      legIndex: state.legIndex,
      wind: world.leg.wind,
    });
    drawFloaters(ctx, state.floaters);
  }
  if (state.mode === "flying" && state.bannerFor > 0) {
    drawLegBanner(ctx, state.legIndex, Math.min(1, state.bannerFor));
  }
  if (state.mode === "title") drawTitle(ctx, state.time, state.best);
  if (state.mode === "help") drawHelp(ctx);
  if (state.mode === "paused") drawPause(ctx);
  if (state.mode === "legclear") drawLegClear(ctx, state);
  if (state.mode === "gameover") drawGameOver(ctx, state);
  if (state.mode === "victory") drawVictory(ctx, state);
  if (state.muted) {
    ctx.font = "700 16px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(253,246,227,0.85)";
    ctx.fillText("🔇 muted (M)", VIEW.width - 20, VIEW.height - 16);
  }
}

// Screenshot hooks: ?shot=cover|title|storm|victory stages a real,
// deterministic moment of the game (same code paths as play) so the
// maker can capture honest renders headlessly. Normal play never sets it.
function stageShot(name) {
  if (name === "title") {
    state.mode = "title";
    state.plane.z = 240;
    state.plane.x = -30;
    state.plane.y = 245;
    state.plane.bank = 0.3;
    state.plane.heading = 0.1;
    return;
  }
  startLeg(name === "storm" ? 2 : 0, false);
  const plane = state.plane;
  const world = state.world;
  if (name === "cover" || name === "ring") {
    // Just short of the second ring, banked toward it, one already taken.
    const ring = world.rings[1] || world.rings[0];
    world.rings[0].taken = true;
    state.legStats.rings = 1;
    state.totalRings = 1;
    state.combo = 1;
    state.score = 100;
    plane.z = ring.z - 275;
    plane.x = ring.x - 52;
    plane.y = ring.y + 14;
    plane.bank = 0.42;
    plane.heading = 0.16;
    plane.pitch = 0.08;
    plane.speed = 132;
    plane.throttle = 0.72;
    state.timeLeft = 74;
    state.bannerFor = 0;
  } else if (name === "storm") {
    const ring = world.rings[4];
    world.rings.slice(0, 4).forEach((r) => { r.taken = true; });
    state.legStats.rings = 4;
    state.totalRings = 4;
    state.combo = 3;
    state.score = 2850;
    plane.z = ring.z - 430;
    plane.x = ring.x + 60;
    plane.y = ring.y + 30;
    plane.bank = -0.5;
    plane.heading = -0.2;
    plane.speed = 158;
    plane.throttle = 0.85;
    plane.hull = 72;
    state.timeLeft = 41;
    state.bannerFor = 0;
  } else if (name === "victory") {
    state.legIndex = 2;
    state.world = buildLeg(2, seed);
    state.world.rings.forEach((r) => { r.taken = true; });
    state.plane.z = state.world.finishZ - 520;
    state.plane.y = 230;
    state.plane.bank = 0.3;
    state.score = 6840;
    state.totalRings = 27;
    state.bestCombo = 6;
    state.nearMisses = 5;
    state.plane.hull = 64;
    state.rating = "★ Valley Ace";
    state.mode = "victory";
  } else if (name === "gameover") {
    state.plane.z = 2400;
    state.plane.y = 130;
    state.plane.bank = -0.7;
    state.score = 1450;
    state.totalRings = 6;
    state.bestCombo = 3;
    state.nearMisses = 2;
    state.mode = "gameover";
    state.endTitle = "⛰  INTO THE MOUNTAIN";
    state.endReason = "Granite always wins. Climb earlier next time.";
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  handleEvents();
  // Screenshot staging freezes the simulation (rendering, pulses and
  // the propeller still animate) so a captured frame is the staged one.
  if (state.mode === "flying" && !shot) updateFlying(dt);
  if (state.mode === "title" && !shot) {
    // Slow scenic drift behind the title so the valley feels alive.
    state.plane.z += dt * 95;
    state.plane.bank = Math.sin(state.time * 0.35) * 0.3;
    state.plane.y = 235 + Math.sin(state.time * 0.5) * 22;
    if (state.plane.z > state.world.length - 900) state.plane.z = 200;
  }
  for (const f of state.floaters) f.age += dt;
  state.floaters = state.floaters.filter((f) => f.age < 1.5);
  for (const p of state.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
  }
  state.particles = state.particles.filter((p) => p.age < p.life);
  sound.updateEngine(state.plane, state.mode === "flying");
  draw();
  requestAnimationFrame(frame);
}

if (shot) stageShot(shot);
announce("Skyward Vale. Press Enter to fly, H for help.");
requestAnimationFrame(frame);

// Test hooks for the maker's headless smoke test (read-only state view
// plus the same start path a player uses). Harmless in normal play.
window.__skyward = {
  state: () => ({
    mode: state.mode,
    score: state.score,
    legIndex: state.legIndex,
    plane: { ...state.plane },
    ringsTaken: state.world.rings.filter((r) => r.taken).length,
    timeLeft: state.timeLeft,
  }),
  start: () => startRun(),
  teleport: (z, x, y) => {
    state.plane.z = z;
    if (x !== undefined) state.plane.x = x;
    if (y !== undefined) state.plane.y = y;
    state.plane.heading = 0;
    state.plane.bank = 0;
    state.plane.pitch = 0;
  },
  nextRingZ: () => {
    const r = nextRing(state.world);
    return r ? { x: r.x, y: r.y, z: r.z } : null;
  },
};

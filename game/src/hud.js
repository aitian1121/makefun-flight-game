// Skyward Vale - cockpit instruments. Everything a screenshot must
// prove is here and legible at thumbnail size: airspeed, altitude,
// heading compass, throttle lever, fuel, hull, score, rings, clock,
// a route minimap and plain-language warnings.

import { VIEW, COLORS, PLANE, clamp } from "./config.js";
import { headingDegrees } from "./flight.js";
import { roundRect } from "./render.js";

const W = VIEW.width;
const H = VIEW.height;

function panel(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = COLORS.panel;
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, align = "left", weight = 700) {
  ctx.font = `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// A vertical tape gauge (speed left, altitude right) with a moving
// scale, a fixed centre window and a colour band for the danger zone.
function tape(ctx, x, y, w, h, value, step, format, dangerBelow, dangerAbove) {
  panel(ctx, x, y, w, h);
  ctx.save();
  roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 9);
  ctx.clip();
  const pxPerUnit = h / (step * 6);
  const firstTick = Math.floor((value - step * 3.4) / step) * step;
  for (let v = firstTick; v < value + step * 3.6; v += step) {
    if (v < 0) continue;
    const ty = y + h / 2 + (value - v) * pxPerUnit;
    const danger =
      (dangerBelow !== null && v < dangerBelow) ||
      (dangerAbove !== null && v > dangerAbove);
    ctx.strokeStyle = danger ? COLORS.danger : "rgba(253,246,227,0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + w - 20, ty);
    ctx.lineTo(x + w - 7, ty);
    ctx.stroke();
    label(ctx, format(v), x + w - 25, ty + 5, 15, danger ? COLORS.danger : COLORS.cream, "right", 600);
  }
  ctx.restore();
  // Centre readout window.
  roundRect(ctx, x + 5, y + h / 2 - 21, w - 10, 42, 8);
  ctx.fillStyle = "#0b1c29";
  ctx.fill();
  ctx.strokeStyle = COLORS.brass;
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, format(Math.round(value)), x + w / 2, y + h / 2 + 9, 27, "#ffffff", "center", 800);
}

function bar(ctx, x, y, w, h, frac, fill, warn) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fill();
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 2) {
    roundRect(ctx, x, y, fw, h, h / 2);
    ctx.fillStyle = warn ? COLORS.danger : fill;
    ctx.fill();
  }
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.strokeStyle = "rgba(253,246,227,0.5)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

export function drawHud(ctx, state) {
  const { plane, world, score, combo, timeLeft, legIndex } = state;
  const leg = world.leg;

  // --- Top centre: heading compass strip -------------------------------
  const cw = 460;
  const cx0 = W / 2 - cw / 2;
  panel(ctx, cx0, 14, cw, 52);
  ctx.save();
  roundRect(ctx, cx0 + 4, 18, cw - 8, 44, 9);
  ctx.clip();
  const heading = headingDegrees(plane);
  const pxPerDeg = cw / 90;
  const firstDeg = Math.floor((heading - 60) / 5) * 5;
  for (let raw = firstDeg; raw <= heading + 60; raw += 5) {
    const deg = ((raw % 360) + 360) % 360;
    const x = W / 2 + (raw - heading) * pxPerDeg;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? COLORS.cream : "rgba(253,246,227,0.45)";
    ctx.lineWidth = major ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x, 20);
    ctx.lineTo(x, major ? 38 : 30);
    ctx.stroke();
    if (major) {
      const names = { 0: "N", 30: "03", 60: "06", 90: "E", 120: "12", 150: "15", 180: "S", 210: "21", 240: "24", 270: "W", 300: "30", 330: "33" };
      label(ctx, names[deg] || String(deg), x, 58, 16, deg === 0 ? COLORS.brassBright : COLORS.cream, "center", 800);
    }
  }
  ctx.restore();
  ctx.beginPath(); // lubber line
  ctx.moveTo(W / 2 - 8, 14);
  ctx.lineTo(W / 2 + 8, 14);
  ctx.lineTo(W / 2, 26);
  ctx.closePath();
  ctx.fillStyle = COLORS.brassBright;
  ctx.fill();
  label(ctx, `HDG ${String(heading).padStart(3, "0")}°`, W / 2, 88, 16, COLORS.cream, "center", 800);

  // --- Left: airspeed tape + throttle lever ----------------------------
  tape(ctx, 18, 140, 108, 276, plane.speed, 20, (v) => String(v), PLANE.stallSpeed, PLANE.boostSpeed);
  label(ctx, "AIRSPEED kt", 72, 406, 13.5, COLORS.brassBright, "center", 800);
  panel(ctx, 18, 428, 108, 264);
  label(ctx, "THROTTLE", 72, 454, 14, COLORS.cream, "center", 800);
  const leverTop = 470;
  const leverH = 168;
  roundRect(ctx, 62, leverTop, 20, leverH, 9);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.fill();
  const fillH = plane.throttle * leverH;
  roundRect(ctx, 62, leverTop + leverH - fillH, 20, fillH, 9);
  ctx.fillStyle = plane.boosting ? COLORS.danger : COLORS.brass;
  ctx.fill();
  const knobY = leverTop + leverH - fillH;
  roundRect(ctx, 48, knobY - 11, 48, 22, 7);
  ctx.fillStyle = "#fdf6e3";
  ctx.fill();
  ctx.strokeStyle = "#8a6a2a";
  ctx.stroke();
  label(ctx, `${Math.round(plane.throttle * 100)}%`, 72, 680, 19, "#ffffff", "center", 800);
  if (plane.boosting) label(ctx, "BOOST", 72, 466, 13, COLORS.danger, "center", 800);

  // --- Right: altitude tape + vertical speed ---------------------------
  tape(ctx, W - 126, 140, 108, 276, plane.y, 50, (v) => String(v), null, PLANE.ceiling);
  label(ctx, "ALTITUDE m", W - 72, 406, 13.5, COLORS.brassBright, "center", 800);
  panel(ctx, W - 126, 428, 108, 92);
  label(ctx, "VERT m/s", W - 72, 454, 14, COLORS.cream, "center", 800);
  const vs = plane.verticalSpeed || 0;
  label(ctx, `${vs >= 0 ? "▲" : "▼"} ${Math.abs(Math.round(vs))}`, W - 72, 490, 26,
    vs < -16 ? COLORS.danger : "#ffffff", "center", 800);
  label(ctx, `GND ${Math.max(0, Math.round(plane.y - (plane.groundBelow || 0)))} m`, W - 72, 514, 14, COLORS.cream, "center", 700);

  // --- Top left: score, combo, rings ------------------------------------
  panel(ctx, 18, 14, 252, 112);
  label(ctx, "SCORE", 34, 42, 15, COLORS.brassBright, "left", 800);
  label(ctx, String(score).padStart(6, "0"), 34, 80, 36, "#ffffff", "left", 800);
  const taken = world.rings.filter((r) => r.taken).length;
  label(ctx, `◎ ${taken}/${world.rings.length} RINGS`, 34, 110, 18, COLORS.cream, "left", 800);
  if (combo >= 2) {
    label(ctx, `COMBO ×${combo}`, 254, 42, 17, COLORS.brassBright, "right", 800);
  }
  label(ctx, leg.name.split("·")[1].trim(), 254, 110, 14, "rgba(253,246,227,0.85)", "right", 700);

  // --- Top right: clock, fuel, hull --------------------------------------
  panel(ctx, W - 270, 14, 252, 112);
  const t = Math.max(0, Math.ceil(timeLeft));
  const clock = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  label(ctx, "TIME", W - 254, 42, 15, COLORS.brassBright, "left", 800);
  label(ctx, clock, W - 254, 80, 36, timeLeft < 15 ? COLORS.danger : "#ffffff", "left", 800);
  label(ctx, `LEG ${legIndex + 1}/3`, W - 34, 42, 16, COLORS.cream, "right", 800);
  label(ctx, "FUEL", W - 254, 106, 13, COLORS.cream, "left", 800);
  bar(ctx, W - 208, 94, 118, 13, plane.fuel / 100, COLORS.brass, plane.fuel < 18);
  label(ctx, `${Math.round(plane.fuel)}`, W - 34, 106, 15, plane.fuel < 18 ? COLORS.danger : "#ffffff", "right", 800);
  label(ctx, "HULL", W - 254, 124, 13, COLORS.cream, "left", 800);
  bar(ctx, W - 208, 112, 118, 13, plane.hull / 100, COLORS.ok, plane.hull < 35);
  label(ctx, `${Math.round(plane.hull)}`, W - 34, 124, 15, plane.hull < 35 ? COLORS.danger : "#ffffff", "right", 800);

  drawMinimap(ctx, state);
  drawWarnings(ctx, state);
}

// Route minimap, bottom right: valley strip, river, rings as dots,
// balloons as hazards, the plane as a heading arrow, finish flag.
function drawMinimap(ctx, state) {
  const { plane, world } = state;
  const mw = 108;
  const mh = 160;
  const x0 = W - 126;
  const y0 = 532;
  panel(ctx, x0, y0, mw, mh);
  label(ctx, "ROUTE", x0 + mw / 2, y0 + 20, 13, COLORS.cream, "center", 800);
  const mapY = y0 + 28;
  const mapH = mh - 40;
  const toMapY = (z) => mapY + mapH - clamp(z / world.length, 0, 1) * mapH;
  const toMapX = (x) => x0 + mw / 2 + clamp(x / 520, -1, 1) * (mw / 2 - 8);
  // Valley walls.
  ctx.fillStyle = "rgba(120, 160, 110, 0.35)";
  ctx.fillRect(x0 + 6, mapY, 12, mapH);
  ctx.fillRect(x0 + mw - 18, mapY, 12, mapH);
  // Rings.
  for (const ring of world.rings) {
    ctx.beginPath();
    ctx.arc(toMapX(ring.x), toMapY(ring.z), 4, 0, Math.PI * 2);
    ctx.fillStyle = ring.taken ? COLORS.ok : ring.missed ? "rgba(255,90,78,0.6)" : COLORS.ringGold;
    ctx.fill();
  }
  for (const b of world.balloons) {
    if (b.hit) continue;
    ctx.beginPath();
    ctx.arc(toMapX(b.x), toMapY(b.z), 2.6, 0, Math.PI * 2);
    ctx.fillStyle = "#ff9d8a";
    ctx.fill();
  }
  for (const s of world.storms) {
    ctx.beginPath();
    ctx.arc(toMapX(s.x), toMapY(s.z), 6, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(140,160,190,0.65)";
    ctx.fill();
  }
  // Finish line.
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0 + 8, toMapY(world.finishZ));
  ctx.lineTo(x0 + mw - 8, toMapY(world.finishZ));
  ctx.stroke();
  // Plane arrow.
  const px = toMapX(plane.x);
  const py = toMapY(plane.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(plane.heading);
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(5.5, 6);
  ctx.lineTo(0, 3);
  ctx.lineTo(-5.5, 6);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawWarnings(ctx, state) {
  const { plane, timeLeft, wind } = state;
  const warnings = [];
  if (plane.stalled) warnings.push(["⚠ STALL — nose down, add throttle", COLORS.danger]);
  if (plane.engineOut) warnings.push(["⚠ ENGINE OUT — glide to the fields", COLORS.danger]);
  else if (plane.fuel < 15) warnings.push(["⚠ LOW FUEL", COLORS.brassBright]);
  const clearance = plane.y - (plane.groundBelow || 0);
  if (clearance < 55 && (plane.verticalSpeed || 0) < -4) {
    warnings.push(["⚠ TERRAIN — pull up", COLORS.danger]);
  }
  if (timeLeft < 15 && timeLeft > 0) warnings.push(["⏱ Hurry — the gate closes soon", COLORS.brassBright]);
  if (Math.abs(wind) >= 8) {
    warnings.push([`Crosswind ${wind > 0 ? "→" : "←"} ${Math.abs(Math.round(wind))} m/s — crab into it`, COLORS.cream]);
  }
  warnings.slice(0, 2).forEach(([text, color], i) => {
    ctx.font = "800 21px system-ui, sans-serif";
    const tw = ctx.measureText(text).width + 36;
    const y = 104 + i * 40;
    roundRect(ctx, W / 2 - tw / 2, y, tw, 34, 9);
    ctx.fillStyle = "rgba(40, 12, 10, 0.68)";
    ctx.fill();
    label(ctx, text, W / 2, y + 24, 21, color, "center", 800);
  });
}

// Floating score text where the event happened (ring, near miss).
export function drawFloaters(ctx, floaters) {
  for (const f of floaters) {
    const alpha = clamp(1 - f.age / 1.5, 0, 1);
    ctx.globalAlpha = alpha;
    label(ctx, f.text, f.x, f.y - f.age * 56, f.size || 30, f.color || COLORS.ringNext, "center", 800);
    ctx.globalAlpha = 1;
  }
}

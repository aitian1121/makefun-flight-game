// Skyward Vale - all drawing. A hand-rolled pseudo-3D chase view on
// Canvas 2D: gradient golden-hour sky, layered snow ranges, a patchwork
// valley floor with a wandering river, then rings, balloons, storm
// cells and the aircraft itself, banked and pitching with the model.
// No images, no libraries: every pixel is drawn from state each frame.

import { VIEW, COLORS, clamp, lerp } from "./config.js";
import { riverX } from "./world.js";

const W = VIEW.width;
const H = VIEW.height;

// Project a world point into screen space. The camera rides behind and
// slightly above the plane; the whole world rolls against the bank so
// the horizon tilts the way it does from a real cockpit.
export function makeProjector(plane) {
  const horizonY = H * VIEW.horizonRatio + plane.pitch * 300;
  const cx = W / 2 - plane.heading * 190;
  const camY = plane.y + 16;
  const roll = -plane.bank * 0.52;
  const cosR = Math.cos(roll);
  const sinR = Math.sin(roll);
  return {
    horizonY,
    cx,
    project(x, y, z) {
      const rel = z - plane.z;
      if (rel < 6) return null;
      const scale = VIEW.focal / rel;
      let sx = cx + (x - plane.x) * scale;
      let sy = horizonY + (camY - y) * scale;
      const dx = sx - W / 2;
      const dy = sy - horizonY;
      sx = W / 2 + dx * cosR - dy * sinR;
      sy = horizonY + dx * sinR + dy * cosR;
      return { x: sx, y: sy, scale, rel };
    },
  };
}

function seeded(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function drawSky(ctx, plane, leg, time) {
  const horizonY = H * VIEW.horizonRatio + plane.pitch * 300;
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(1, horizonY + 130));
  grad.addColorStop(0, leg.skyTop);
  grad.addColorStop(0.55, leg.skyMid);
  grad.addColorStop(1, leg.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Low sun ahead-left with a soft halo; it stays put while the valley
  // rolls under it, which sells the bank more than any instrument.
  const sunX = W * 0.68 - plane.heading * 260;
  const sunY = horizonY - 128;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 230);
  halo.addColorStop(0, "rgba(255, 240, 190, 0.95)");
  halo.addColorStop(0.18, "rgba(255, 214, 140, 0.55)");
  halo.addColorStop(1, "rgba(255, 200, 120, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 240, sunY - 240, 480, 480);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fillStyle = leg.sun;
  ctx.fill();

  drawFarRange(ctx, plane, horizonY, 0.16, "#5d7fa6", "#e9f1f8", 118, 3);
  drawFarRange(ctx, plane, horizonY, 0.34, "#47688c", "#f4f8fc", 168, 11);
}

// One parallax snow range: a row of seeded peaks that slides slowly
// against heading and forward motion, snow caps on the tall ones.
function drawFarRange(ctx, plane, horizonY, parallax, rock, snow, baseH, seedBase) {
  const shift = (-plane.x * parallax * 0.55 - plane.heading * 420 * parallax) % 340;
  for (let i = -2; i < 7; i++) {
    const n = i + Math.floor(plane.z * parallax * 0.004);
    const peakW = 300 + seeded(n * 3 + seedBase) * 220;
    const peakH = baseH * (0.62 + seeded(n * 7 + seedBase) * 0.75);
    const x0 = i * 340 + shift - 120;
    const apexX = x0 + peakW * (0.38 + seeded(n * 13 + seedBase) * 0.24);
    const apexY = horizonY - peakH;
    ctx.beginPath();
    ctx.moveTo(x0, horizonY + 6);
    ctx.lineTo(apexX - peakW * 0.16, horizonY - peakH * 0.55);
    ctx.lineTo(apexX, apexY);
    ctx.lineTo(apexX + peakW * 0.2, horizonY - peakH * 0.48);
    ctx.lineTo(x0 + peakW, horizonY + 6);
    ctx.closePath();
    ctx.fillStyle = rock;
    ctx.fill();
    // Sunlit face.
    ctx.beginPath();
    ctx.moveTo(apexX, apexY);
    ctx.lineTo(apexX + peakW * 0.2, horizonY - peakH * 0.48);
    ctx.lineTo(x0 + peakW, horizonY + 6);
    ctx.lineTo(apexX + peakW * 0.1, horizonY + 6);
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 190, 120, 0.20)";
    ctx.fill();
    // Snow cap with a ragged lower edge.
    const capY = apexY + peakH * 0.34;
    const capHalf = peakW * 0.13;
    ctx.beginPath();
    ctx.moveTo(apexX, apexY);
    ctx.lineTo(apexX + capHalf, capY);
    ctx.lineTo(apexX + capHalf * 0.4, capY - peakH * 0.05);
    ctx.lineTo(apexX - capHalf * 0.2, capY + peakH * 0.03);
    ctx.lineTo(apexX - capHalf, capY - peakH * 0.02);
    ctx.closePath();
    ctx.fillStyle = snow;
    ctx.fill();
  }
}

// The valley floor: perspective strips of patchwork fields, the river
// ribbon, tree lines and villages, all from the same projection.
export function drawGround(ctx, plane, world, proj) {
  const leg = world.leg;
  const rows = [];
  let rel = 26;
  while (rel < 4600) {
    rows.push(rel);
    rel *= 1.16;
  }
  // Far to near so nearer strips paint over farther ones.
  for (let r = rows.length - 2; r >= 0; r--) {
    const zNear = plane.z + rows[r];
    const zFar = plane.z + rows[r + 1];
    const band = Math.floor(zNear / 240);
    // Field columns across the valley.
    for (let c = -6; c < 6; c++) {
      const x0 = c * 150;
      const x1 = x0 + 150;
      const p00 = proj.project(x0, 0, zNear);
      const p10 = proj.project(x1, 0, zNear);
      const p11 = proj.project(x1, 0, zFar);
      const p01 = proj.project(x0, 0, zFar);
      if (!p00 || !p10 || !p11 || !p01) continue;
      const pick = Math.abs(band * 7 + c * 3) % 5;
      ctx.fillStyle =
        pick === 0 ? leg.fieldC : (band + c) % 2 === 0 ? leg.fieldA : leg.fieldB;
      ctx.beginPath();
      ctx.moveTo(p00.x, p00.y);
      ctx.lineTo(p10.x, p10.y);
      ctx.lineTo(p11.x, p11.y);
      ctx.lineTo(p01.x, p01.y);
      ctx.closePath();
      ctx.fill();
    }
    // Mountain walls closing the valley on both sides.
    drawWall(ctx, proj, plane, zNear, zFar, -1);
    drawWall(ctx, proj, plane, zNear, zFar, 1);
    // River ribbon with a pale bank line.
    const rNear = riverX(zNear);
    const rFar = riverX(zFar);
    const q0 = proj.project(rNear - 26, 0, zNear);
    const q1 = proj.project(rNear + 26, 0, zNear);
    const q2 = proj.project(rFar + 26, 0, zFar);
    const q3 = proj.project(rFar - 26, 0, zFar);
    if (q0 && q1 && q2 && q3) {
      ctx.beginPath();
      ctx.moveTo(q0.x, q0.y);
      ctx.lineTo(q1.x, q1.y);
      ctx.lineTo(q2.x, q2.y);
      ctx.lineTo(q3.x, q3.y);
      ctx.closePath();
      const shine = 0.5 + 0.5 * Math.sin(zNear * 0.01);
      ctx.fillStyle = `rgb(${86 + shine * 40}, ${158 + shine * 34}, 196)`;
      ctx.fill();
    }
  }
  drawVillages(ctx, plane, world, proj);
}

function drawWall(ctx, proj, plane, zNear, zFar, side) {
  const inner = side * 340;
  const outer = side * 1050;
  const ridgeNear = 300 + seeded(Math.floor(zNear / 240) * side) * 190;
  const ridgeFar = 300 + seeded(Math.floor(zFar / 240) * side) * 190;
  const a = proj.project(inner, 0, zNear);
  const b = proj.project(outer, ridgeNear, zNear);
  const c = proj.project(outer, ridgeFar, zFar);
  const d = proj.project(inner, 0, zFar);
  if (!a || !b || !c || !d) return;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
  const bandShade = Math.floor(zNear / 240) % 3;
  ctx.fillStyle = side < 0
    ? ["#4a6b4a", "#527550", "#42613f"][bandShade]
    : ["#55754e", "#5d7f55", "#4c6a45"][bandShade];
  ctx.fill();
  // Snow dusting along the ridge line.
  const b2 = proj.project(outer, ridgeNear * 0.82, zNear);
  const c2 = proj.project(outer, ridgeFar * 0.82, zFar);
  if (b2 && c2) {
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(c2.x, c2.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.closePath();
    ctx.fillStyle = "rgba(240, 247, 252, 0.85)";
    ctx.fill();
  }
}

function drawVillages(ctx, plane, world, proj) {
  for (const v of world.villages) {
    const rel = v.z - plane.z;
    if (rel < 40 || rel > 3200) continue;
    for (let i = 0; i < v.houses; i++) {
      const hx = v.x + (seeded(v.seed + i * 3) - 0.5) * 130;
      const hz = v.z + (seeded(v.seed + i * 7) - 0.5) * 130;
      const base = proj.project(hx, 0, hz);
      const top = proj.project(hx, 13, hz);
      if (!base || !top) continue;
      const w = Math.max(2, 17 * base.scale);
      const h = Math.max(2, base.y - top.y);
      ctx.fillStyle = "#f3e7cf";
      ctx.fillRect(base.x - w / 2, base.y - h, w, h);
      ctx.beginPath();
      ctx.moveTo(base.x - w * 0.62, base.y - h);
      ctx.lineTo(base.x, base.y - h - h * 0.55);
      ctx.lineTo(base.x + w * 0.62, base.y - h);
      ctx.closePath();
      ctx.fillStyle = "#a8432f";
      ctx.fill();
    }
  }
}

export function drawPeaks(ctx, plane, world, proj) {
  const sorted = [...world.peaks].sort((a, b) => b.z - a.z);
  for (const peak of sorted) {
    const rel = peak.z - plane.z;
    if (rel < 30 || rel > 4200) continue;
    const left = proj.project(peak.x - peak.width, 0, peak.z);
    const right = proj.project(peak.x + peak.width, 0, peak.z);
    const apex = proj.project(peak.x, peak.height, peak.z);
    if (!left || !right || !apex) continue;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(apex.x, apex.y);
    ctx.lineTo(right.x, right.y);
    ctx.closePath();
    ctx.fillStyle = "#51697d";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(apex.x, apex.y);
    ctx.lineTo(right.x, right.y);
    ctx.lineTo(apex.x + (right.x - apex.x) * 0.34, right.y);
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 186, 116, 0.28)";
    ctx.fill();
    const snowY = lerp(apex.y, left.y, 1 - peak.snow);
    const t = (snowY - apex.y) / Math.max(1, left.y - apex.y);
    ctx.beginPath();
    ctx.moveTo(apex.x, apex.y);
    ctx.lineTo(lerp(apex.x, right.x, t), snowY);
    ctx.lineTo(apex.x + (right.x - left.x) * 0.03, snowY - 6);
    ctx.lineTo(lerp(apex.x, left.x, t), snowY);
    ctx.closePath();
    ctx.fillStyle = "#f6fafd";
    ctx.fill();
  }
}

export function drawClouds(ctx, plane, world, proj) {
  const sorted = [...world.clouds].sort((a, b) => b.z - a.z);
  for (const cloud of sorted) {
    const rel = cloud.z - plane.z;
    if (rel < 60 || rel > 5200) continue;
    const p = proj.project(cloud.x, cloud.y, cloud.z);
    if (!p) continue;
    drawPuff(ctx, p.x, p.y, cloud.scale * p.scale, "rgba(255,252,246,0.92)", cloud.seed);
  }
}

// One cumulus: overlapping ellipses, warm-lit top, shaded belly.
export function drawPuff(ctx, x, y, r, fill, seed) {
  ctx.fillStyle = fill;
  const blobs = 6;
  for (let i = 0; i < blobs; i++) {
    const bx = x + (i / (blobs - 1) - 0.5) * r * 1.7;
    const by = y + Math.sin(seed + i * 1.7) * r * 0.12;
    const br = r * (0.34 + seeded(seed + i) * 0.3);
    ctx.beginPath();
    ctx.ellipse(bx, by, br, br * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(255, 205, 150, 0.35)";
  ctx.beginPath();
  ctx.ellipse(x, y - r * 0.16, r * 0.85, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
}

const BALLOON_STRIPES = [
  ["#d94f3d", "#f6e3c5"],
  ["#2e7fa8", "#f6e3c5"],
  ["#e8a13a", "#7a3b2e"],
  ["#5d9c59", "#f6e3c5"],
  ["#8a5fa8", "#f2d492"],
];

export function drawBalloons(ctx, plane, world, proj, time) {
  const sorted = [...world.balloons].sort((a, b) => b.z - a.z);
  for (const b of sorted) {
    const rel = b.z - plane.z;
    if (rel < 24 || rel > 3800 || b.hit) continue;
    const bobY = b.y + Math.sin(time * 0.7 + b.bob) * 5;
    const p = proj.project(b.x, bobY, b.z);
    if (!p) continue;
    const r = Math.max(3, 30 * p.scale);
    const [stripeA, stripeB] = BALLOON_STRIPES[b.hue % BALLOON_STRIPES.length];
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 0.82, r, 0, 0, Math.PI * 2);
    ctx.clip();
    for (let i = -3; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? stripeA : stripeB;
      ctx.fillRect(p.x + i * r * 0.27 - r * 0.14, p.y - r, r * 0.28, r * 2);
    }
    ctx.fillStyle = "rgba(255, 200, 140, 0.30)";
    ctx.fillRect(p.x, p.y - r, r, r * 2);
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 0.82, r, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(60, 35, 20, 0.45)";
    ctx.lineWidth = Math.max(1, r * 0.045);
    ctx.stroke();
    // Ropes and basket.
    const basketY = p.y + r * 1.42;
    ctx.strokeStyle = "rgba(70, 48, 28, 0.8)";
    ctx.lineWidth = Math.max(1, r * 0.04);
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.34, p.y + r * 0.88);
    ctx.lineTo(p.x - r * 0.2, basketY);
    ctx.moveTo(p.x + r * 0.34, p.y + r * 0.88);
    ctx.lineTo(p.x + r * 0.2, basketY);
    ctx.stroke();
    ctx.fillStyle = "#8a5a33";
    ctx.fillRect(p.x - r * 0.24, basketY, r * 0.48, r * 0.36);
  }
}

export function drawStorms(ctx, plane, world, proj, time) {
  const sorted = [...world.storms].sort((a, b) => b.z - a.z);
  for (const s of sorted) {
    const rel = s.z - plane.z;
    if (rel < 30 || rel > 4200) continue;
    const p = proj.project(s.x, s.y, s.z);
    if (!p) continue;
    const r = Math.max(8, s.radius * p.scale);
    drawPuff(ctx, p.x, p.y, r, "rgba(52, 62, 78, 0.94)", s.seed);
    drawPuff(ctx, p.x, p.y - r * 0.34, r * 0.72, "rgba(74, 86, 104, 0.95)", s.seed + 9);
    // Rain shaft under the cell.
    ctx.strokeStyle = "rgba(150, 180, 210, 0.35)";
    ctx.lineWidth = Math.max(1, r * 0.02);
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const rx = p.x + (seeded(s.seed + i * 5) - 0.5) * r * 1.7;
      const ry = p.y + r * 0.3 + seeded(s.seed + i * 11 + Math.floor(time * 3)) * r * 0.9;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - r * 0.05, ry + r * 0.22);
    }
    ctx.stroke();
    // Occasional lightning fork, deterministic per cell and second.
    if (seeded(s.seed + Math.floor(time * 1.4)) > 0.82) {
      ctx.strokeStyle = "rgba(255, 240, 170, 0.95)";
      ctx.lineWidth = Math.max(1.4, r * 0.03);
      ctx.beginPath();
      let lx = p.x + (seeded(s.seed + 3) - 0.5) * r;
      let ly = p.y + r * 0.25;
      ctx.moveTo(lx, ly);
      for (let i = 0; i < 4; i++) {
        lx += (seeded(s.seed + i * 17 + Math.floor(time * 1.4)) - 0.5) * r * 0.3;
        ly += r * 0.34;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
  }
}

// Golden route rings. The next ring burns brighter, carries chevrons
// and a distance tag; later rings wait in softer gold.
export function drawRings(ctx, plane, world, proj, time, next) {
  const sorted = [...world.rings].sort((a, b) => b.z - a.z);
  for (const ring of sorted) {
    const rel = ring.z - plane.z;
    if (rel < 14 || rel > 4600 || ring.taken || ring.missed) continue;
    const p = proj.project(ring.x, ring.y, ring.z);
    if (!p) continue;
    const r = Math.max(4, ring.radius * p.scale);
    const isNext = ring === next;
    const pulse = 1 + Math.sin(time * 3.2 + ring.pulse) * 0.035;
    ctx.save();
    ctx.shadowColor = "rgba(255, 190, 60, 0.9)";
    ctx.shadowBlur = isNext ? 26 : 12;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = isNext ? COLORS.ringNext : COLORS.ringGold;
    ctx.lineWidth = Math.max(2.4, r * 0.085);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * pulse * 0.88, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 248, 220, 0.75)";
    ctx.lineWidth = Math.max(1.2, r * 0.032);
    ctx.stroke();
    ctx.restore();
    if (isNext) {
      // Chevrons pointing into the ring and a range tag beneath it.
      ctx.fillStyle = COLORS.ringNext;
      for (const side of [-1, 1]) {
        const cxp = p.x + side * r * 1.28;
        ctx.beginPath();
        ctx.moveTo(cxp, p.y - r * 0.22);
        ctx.lineTo(cxp - side * r * 0.3, p.y);
        ctx.lineTo(cxp, p.y + r * 0.22);
        ctx.lineTo(cxp - side * r * 0.12, p.y);
        ctx.closePath();
        ctx.fill();
      }
      if (rel > 90) {
        ctx.font = `700 ${clamp(r * 0.3, 13, 30)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(20, 34, 46, 0.72)";
        const label = `${Math.round(rel)} m`;
        const tw = ctx.measureText(label).width + 18;
        roundRect(ctx, p.x - tw / 2, p.y + r + 10, tw, 30, 8);
        ctx.fill();
        ctx.fillStyle = COLORS.cream;
        ctx.fillText(label, p.x, p.y + r + 31);
      }
    }
  }
  // Finish arch: twin pylons and a banner at the end of the leg.
  const rel = world.finishZ - plane.z;
  if (rel > 20 && rel < 4600) {
    const left = proj.project(-150, 0, world.finishZ);
    const right = proj.project(150, 0, world.finishZ);
    const topL = proj.project(-150, 300, world.finishZ);
    const topR = proj.project(150, 300, world.finishZ);
    if (left && right && topL && topR) {
      ctx.strokeStyle = "#fdf6e3";
      ctx.lineWidth = Math.max(2, 9 * left.scale);
      ctx.beginPath();
      ctx.moveTo(left.x, left.y);
      ctx.lineTo(topL.x, topL.y);
      ctx.moveTo(right.x, right.y);
      ctx.lineTo(topR.x, topR.y);
      ctx.stroke();
      ctx.fillStyle = "#d94f3d";
      ctx.beginPath();
      ctx.moveTo(topL.x, topL.y);
      ctx.lineTo(topR.x, topR.y);
      ctx.lineTo(topR.x, topR.y + Math.max(8, 44 * left.scale));
      ctx.lineTo(topL.x, topL.y + Math.max(8, 44 * left.scale));
      ctx.closePath();
      ctx.fill();
      if (rel < 1600) {
        ctx.font = `800 ${clamp(120 * left.scale, 12, 44)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = "#fff8e6";
        ctx.fillText("FINISH", (topL.x + topR.x) / 2, topL.y + Math.max(16, 34 * left.scale));
      }
    }
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// The aircraft: a little red-and-cream valley tourer seen from behind
// and above. Bank rolls the whole airframe, pitch raises the nose, the
// propeller is a translucent disc with two blurred blades, and damage
// shows as smoke the caller feeds in through `smoke`.
export function drawPlane(ctx, plane, time, smoke) {
  const cx = W / 2;
  const cy = H * 0.63 + Math.sin(time * 2.1) * 3 - plane.pitch * 46;
  const shakeX = plane.shake > 0 ? (Math.random() - 0.5) * plane.shake * 16 : 0;
  const shakeY = plane.shake > 0 ? (Math.random() - 0.5) * plane.shake * 12 : 0;
  ctx.save();
  ctx.translate(cx + shakeX, cy + shakeY);
  ctx.rotate(plane.bank * 0.92);
  const squash = 1 - Math.abs(plane.pitch) * 0.22;
  ctx.scale(1, -squash); // tail toward camera, nose away

  // Ground shadow is drawn by the caller; here: tail first, then wings,
  // fuselage, canopy and propeller so overlaps read correctly.
  ctx.fillStyle = "#b83a2c";
  ctx.beginPath(); // vertical fin
  ctx.moveTo(-7, -34);
  ctx.lineTo(0, -104);
  ctx.lineTo(16, -100);
  ctx.lineTo(13, -30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f6e3c5";
  ctx.beginPath();
  ctx.moveTo(-2, -96);
  ctx.lineTo(2, -104);
  ctx.lineTo(14, -100);
  ctx.lineTo(12, -84);
  ctx.closePath();
  ctx.fill();
  for (const side of [-1, 1]) { // tailplanes
    ctx.fillStyle = "#c74334";
    ctx.beginPath();
    ctx.moveTo(side * 6, -26);
    ctx.lineTo(side * 88, -44);
    ctx.lineTo(side * 92, -30);
    ctx.lineTo(side * 10, -12);
    ctx.closePath();
    ctx.fill();
  }

  for (const side of [-1, 1]) { // main wings with cream tips
    const grad = ctx.createLinearGradient(0, 0, side * 215, 0);
    grad.addColorStop(0, "#d94f3d");
    grad.addColorStop(0.78, "#c74334");
    grad.addColorStop(1, "#f6e3c5");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 16, 6);
    ctx.lineTo(side * 208, -30);
    ctx.quadraticCurveTo(side * 224, -28, side * 220, -14);
    ctx.lineTo(side * 30, 30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(90, 26, 18, 0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Aileron hinge line and navigation light.
    ctx.strokeStyle = "rgba(90, 26, 18, 0.4)";
    ctx.beginPath();
    ctx.moveTo(side * 120, -6);
    ctx.lineTo(side * 205, -24);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(side * 216, -20, 5, 0, Math.PI * 2);
    ctx.fillStyle = side < 0 ? "#ff4b3e" : "#51e07a";
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
    // Wing struts down to the fuselage.
    ctx.strokeStyle = "rgba(70, 40, 26, 0.75)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(side * 96, -8);
    ctx.lineTo(side * 20, 44);
    ctx.stroke();
  }

  // Fuselage: tapered teardrop from tail to engine cowling.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, "#a93428");
  body.addColorStop(0.42, "#e05846");
  body.addColorStop(0.62, "#f0785f");
  body.addColorStop(1, "#b83a2c");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.bezierCurveTo(26, -30, 34, 18, 30, 62);
  ctx.bezierCurveTo(27, 96, 16, 118, 0, 122);
  ctx.bezierCurveTo(-16, 118, -27, 96, -30, 62);
  ctx.bezierCurveTo(-34, 18, -26, -30, 0, -52);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(90, 26, 18, 0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Cream cheatline along the spine.
  ctx.fillStyle = "rgba(246, 227, 197, 0.9)";
  ctx.beginPath();
  ctx.moveTo(-5, -44);
  ctx.lineTo(5, -44);
  ctx.lineTo(7, 40);
  ctx.lineTo(-7, 40);
  ctx.closePath();
  ctx.fill();

  // Canopy with a sky reflection and the pilot's helmet.
  const glass = ctx.createLinearGradient(0, -6, 0, 58);
  glass.addColorStop(0, "#bfe2f2");
  glass.addColorStop(0.55, "#5d93b5");
  glass.addColorStop(1, "#33566e");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, 26, 19, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(20, 40, 56, 0.65)";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 16, 9.5, 0, Math.PI * 2);
  ctx.fillStyle = "#f2c14e";
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.ellipse(-7, 12, 5, 14, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Engine cowling and propeller disc at the nose (bottom of frame,
  // since we look along the fuselage from behind-above... the nose
  // points away, so the prop sits just past the cowling).
  ctx.fillStyle = "#8f2b20";
  ctx.beginPath();
  ctx.ellipse(0, 104, 25, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Propeller: drawn unrotated by bank squash so the disc stays round,
  // positioned at the nose and tilted with pitch.
  ctx.save();
  ctx.translate(cx + shakeX, cy + shakeY - 118 + plane.pitch * 30);
  ctx.rotate(plane.bank * 0.92);
  const propR = 74;
  ctx.beginPath();
  ctx.ellipse(0, 0, propR, propR * 0.34, 0, 0, Math.PI * 2);
  ctx.fillStyle = plane.engineOut
    ? "rgba(210, 220, 228, 0.10)"
    : "rgba(225, 235, 242, 0.20)";
  ctx.fill();
  ctx.strokeStyle = "rgba(240, 246, 250, 0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const off of [0, Math.PI]) {
    const a = plane.propAngle + off;
    const bx = Math.cos(a) * propR;
    const by = Math.sin(a) * propR * 0.34;
    ctx.strokeStyle = "rgba(52, 36, 24, 0.85)";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-bx * 0.12, -by * 0.12);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = "#f2c14e";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(bx * 0.86, by * 0.86);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fillStyle = "#5a4632";
  ctx.fill();
  ctx.restore();

  if (smoke > 0) drawSmoke(ctx, cx, cy - 96, smoke, time);
}

function drawSmoke(ctx, x, y, amount, time) {
  for (let i = 0; i < 9; i++) {
    const t = (time * 0.9 + i / 9) % 1;
    const sx = x + Math.sin(i * 7.3 + time * 2) * 14 * t;
    const sy = y - t * 120;
    const r = 7 + t * 30 * amount;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(46, 46, 50, ${(1 - t) * 0.42 * amount})`;
    ctx.fill();
  }
}

// Speed streaks at the frame edges when fast or boosting: cheap,
// readable sense of velocity that never covers the instruments.
export function drawSpeedStreaks(ctx, plane, time) {
  const intensity = clamp((plane.speed - 150) / 110, 0, 1);
  if (intensity <= 0.02) return;
  ctx.strokeStyle = `rgba(255, 252, 244, ${0.34 * intensity})`;
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  for (let i = 0; i < 22; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const lane = seeded(i * 31);
    const cycle = (time * (1.6 + lane) + lane * 7) % 1;
    const x = W / 2 + side * (300 + lane * 320);
    const y = 60 + cycle * (H - 120);
    const len = 34 + intensity * 70;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + side * len * 0.22, y + len);
    ctx.stroke();
  }
}

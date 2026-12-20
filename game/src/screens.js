// Skyward Vale - menu and end screens, drawn over the live valley so
// the game never cuts to a dead page: title, help, pause, leg clear,
// crash / time-up game over, and the victory debrief with the score
// breakdown the pilot earned.

import { VIEW, COLORS, LEGS } from "./config.js";
import { roundRect } from "./render.js";

const W = VIEW.width;
const H = VIEW.height;

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(8, 20, 30, ${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

function text(ctx, str, x, y, size, color, align = "center", weight = 700) {
  ctx.font = `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function panelBox(ctx, w, h) {
  const x = W / 2 - w / 2;
  const y = H / 2 - h / 2;
  roundRect(ctx, x, y, w, h, 20);
  ctx.fillStyle = "rgba(9, 24, 36, 0.88)";
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  return { x, y };
}

export function drawTitle(ctx, time, best) {
  dim(ctx, 0.18);
  // Brass rule and small caps eyebrow.
  text(ctx, "A  V A L L E Y  R O U T E  I N  T H R E E  L E G S", W / 2, 118, 17, COLORS.brassBright, "center", 800);
  ctx.fillStyle = COLORS.brass;
  ctx.fillRect(W / 2 - 150, 134, 300, 3);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  text(ctx, "SKYWARD VALE", W / 2, 212, 92, "#fff8e6", "center", 900);
  ctx.restore();
  text(ctx, "云 谷 航 线", W / 2, 258, 30, COLORS.brassBright, "center", 800);
  text(ctx, "Thread the golden rings, mind your fuel, and bring the little red tourer home.", W / 2, 298, 21, COLORS.cream);

  const pulse = 0.72 + Math.sin(time * 3.4) * 0.28;
  ctx.globalAlpha = pulse;
  roundRect(ctx, W / 2 - 190, 512, 380, 62, 31);
  ctx.fillStyle = "#d94f3d";
  ctx.fill();
  ctx.strokeStyle = "#ffd76e";
  ctx.lineWidth = 2.4;
  ctx.stroke();
  text(ctx, "▶  PRESS ENTER TO FLY", W / 2, 553, 27, "#ffffff", "center", 900);
  ctx.globalAlpha = 1;
  text(ctx, "H  how to fly      M  sound on/off", W / 2, 612, 18, COLORS.cream);
  if (best > 0) text(ctx, `Best score so far: ${best}`, W / 2, 646, 18, COLORS.brassBright);
  text(ctx, "Keyboard + mouse · three legs · one valley · no second chances with the mountains", W / 2, 688, 15, "rgba(253,246,227,0.75)");
}

const HELP_ROWS = [
  ["← →  or  A / D", "Bank and turn (mouse also steers)"],
  ["↑ / ↓", "Climb / descend — climbing bleeds speed"],
  ["W / S  or  wheel", "Throttle lever up / down"],
  ["SPACE (hold)", "Boost — fast, thirsty, shaky near the limit"],
  ["P", "Pause"],
  ["M", "Mute / unmute"],
  ["ENTER", "Start, next leg, fly again"],
  ["H", "This help screen"],
];

export function drawHelp(ctx) {
  dim(ctx, 0.45);
  const { x, y } = panelBox(ctx, 760, 560);
  text(ctx, "HOW TO FLY", W / 2, y + 58, 38, "#fff8e6", "center", 900);
  text(ctx, "如何飞行", W / 2, y + 90, 18, COLORS.brassBright, "center", 800);
  HELP_ROWS.forEach(([key, what], i) => {
    const ry = y + 138 + i * 38;
    roundRect(ctx, x + 56, ry - 24, 218, 32, 8);
    ctx.fillStyle = "rgba(255,255,255,0.10)";
    ctx.fill();
    text(ctx, key, x + 165, ry, 17, COLORS.brassBright, "center", 800);
    text(ctx, what, x + 300, ry, 18, COLORS.cream, "left", 600);
  });
  const tips = [
    "◎  Fly through golden rings in order — chains build combo points.",
    "🎈  Balloons and storm cells cost hull. Peaks and ground end the flight.",
    "⛽  Full throttle burns fuel fast. Arrive with fuel and time to spare for bonuses.",
    "⚠  Too slow is a stall: nose down, throttle up, regain speed.",
  ];
  tips.forEach((tip, i) => text(ctx, tip, x + 56, y + 470 + i * 0 + i * 26 - 26, 16.5, COLORS.cream, "left", 600));
  text(ctx, "ENTER or H to return", W / 2, y + 540, 17, COLORS.brassBright, "center", 800);
}

export function drawPause(ctx) {
  dim(ctx, 0.45);
  const { y } = panelBox(ctx, 520, 300);
  text(ctx, "⏸  PAUSED", W / 2, y + 92, 46, "#fff8e6", "center", 900);
  text(ctx, "The valley waits. The wind does not.", W / 2, y + 134, 19, COLORS.cream);
  text(ctx, "P or ENTER — resume", W / 2, y + 196, 21, COLORS.brassBright, "center", 800);
  text(ctx, "R — restart this leg        H — help", W / 2, y + 234, 18, COLORS.cream);
}

export function drawLegBanner(ctx, legIndex, alpha) {
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  const leg = LEGS[legIndex];
  roundRect(ctx, W / 2 - 330, 150, 660, 104, 16);
  ctx.fillStyle = "rgba(9, 24, 36, 0.78)";
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, leg.name.toUpperCase(), W / 2, 196, 34, "#fff8e6", "center", 900);
  text(ctx, `${leg.nameZh} · ${leg.rings} rings · ${leg.timeLimit}s${leg.wind ? ` · crosswind ${Math.abs(leg.wind)} m/s` : ""}`, W / 2, 230, 18, COLORS.brassBright, "center", 700);
  ctx.globalAlpha = 1;
}

export function drawLegClear(ctx, state) {
  dim(ctx, 0.38);
  const { y } = panelBox(ctx, 620, 420);
  text(ctx, "🏁  LEG CLEAR!", W / 2, y + 76, 46, "#fff8e6", "center", 900);
  text(ctx, `${LEGS[state.legIndex].name} complete`, W / 2, y + 116, 20, COLORS.brassBright, "center", 800);
  const rows = [
    ["Rings threaded", `${state.legStats.rings} / ${state.world.rings.length}`],
    ["Best combo", `×${state.legStats.bestCombo}`],
    ["Time to spare", `${Math.max(0, Math.round(state.timeLeft))} s`],
    ["Fuel remaining", `${Math.round(state.plane.fuel)}`],
    ["Hull", `${Math.round(state.plane.hull)}%`],
    ["Score so far", `${state.score}`],
  ];
  rows.forEach(([k, v], i) => {
    const ry = y + 168 + i * 36;
    text(ctx, k, W / 2 - 220, ry, 19, COLORS.cream, "left", 600);
    text(ctx, v, W / 2 + 220, ry, 20, "#ffffff", "right", 800);
  });
  text(ctx, `ENTER — fly ${LEGS[state.legIndex + 1].name}`, W / 2, y + 392, 21, COLORS.brassBright, "center", 900);
}

export function drawGameOver(ctx, state) {
  dim(ctx, 0.5);
  const { y } = panelBox(ctx, 660, 470);
  text(ctx, state.endTitle, W / 2, y + 80, 48, "#ffb3a3", "center", 900);
  text(ctx, state.endReason, W / 2, y + 122, 20, COLORS.cream);
  const rows = [
    ["Final score", `${state.score}`],
    ["Reached", LEGS[state.legIndex].name],
    ["Rings threaded", `${state.totalRings}`],
    ["Best combo", `×${state.bestCombo}`],
    ["Near misses", `${state.nearMisses}`],
  ];
  rows.forEach(([k, v], i) => {
    const ry = y + 182 + i * 38;
    text(ctx, k, W / 2 - 230, ry, 19, COLORS.cream, "left", 600);
    text(ctx, v, W / 2 + 230, ry, 21, "#ffffff", "right", 800);
  });
  text(ctx, "ENTER — fly the route again", W / 2, y + 412, 22, COLORS.brassBright, "center", 900);
  text(ctx, "Every valley pilot has met a mountain. The trick is meeting it once.", W / 2, y + 442, 15, "rgba(253,246,227,0.7)");
}

export function drawVictory(ctx, state) {
  dim(ctx, 0.34);
  const { y } = panelBox(ctx, 680, 520);
  text(ctx, "🏆  ROUTE COMPLETE!", W / 2, y + 78, 46, "#ffe98a", "center", 900);
  text(ctx, "Three legs, one valley, and the little red tourer home for tea.", W / 2, y + 118, 19, COLORS.cream);
  const rows = [
    ["Final score", `${state.score}`],
    ["Rings threaded", `${state.totalRings} / 30`],
    ["Best combo", `×${state.bestCombo}`],
    ["Near misses", `${state.nearMisses}`],
    ["Hull remaining", `${Math.round(state.plane.hull)}%`],
    ["Pilot rating", state.rating],
  ];
  rows.forEach(([k, v], i) => {
    const ry = y + 176 + i * 40;
    text(ctx, k, W / 2 - 240, ry, 20, COLORS.cream, "left", 600);
    text(ctx, v, W / 2 + 240, ry, 22, i === rows.length - 1 ? COLORS.brassBright : "#ffffff", "right", 900);
  });
  text(ctx, "ENTER — fly it again and beat your score", W / 2, y + 470, 21, COLORS.brassBright, "center", 900);
}

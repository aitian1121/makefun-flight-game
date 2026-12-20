// Skyward Vale - the valley itself: river line, field pattern, rings,
// balloons, storm cells and peaks for one leg, plus terrain height.
// The world is a straight valley along +z; the plane's x is metres from
// the centreline, y is metres above the valley floor.

import { LEGS, PLANE, makeRng, clamp } from "./config.js";

// The river wanders across the valley floor; fields and the minimap both
// read the same curve so what you see is where the water really is.
export function riverX(z) {
  return Math.sin(z * 0.0011) * 120 + Math.sin(z * 0.00037 + 1.7) * 70;
}

// Valley floor is flat farmland; the walls rise steeply past the fields.
// Peaks add their own cones on top (see peakHeightAt).
export function wallHeight(x) {
  const ax = Math.abs(x);
  if (ax < PLANE.valleyHalfWidth) return 0;
  const t = (ax - PLANE.valleyHalfWidth) / 260;
  return Math.min(520, t * t * 520);
}

export function buildLeg(legIndex, seed) {
  const leg = LEGS[legIndex];
  const rng = makeRng(seed * 7919 + legIndex * 104729 + 17);
  const world = {
    leg,
    legIndex,
    length: leg.length,
    rings: [],
    balloons: [],
    storms: [],
    peaks: [],
    clouds: [],
    villages: [],
    finishZ: leg.length,
  };

  // Rings form a flyable slalom: each next ring is reachable from the
  // previous one at cruise speed without impossible climbs.
  let rx = 0;
  let ry = 210;
  for (let i = 0; i < leg.rings; i++) {
    const z = 700 + (leg.length - 1300) * (i / Math.max(1, leg.rings - 1));
    rx = clamp(rx + (rng() - 0.5) * 300, -210, 210);
    ry = clamp(ry + (rng() - 0.5) * 190, 95, 400);
    world.rings.push({
      x: rx,
      y: ry,
      z,
      radius: leg.ringRadius,
      taken: false,
      missed: false,
      pulse: rng() * Math.PI * 2,
    });
  }

  // Balloons drift slowly sideways; some sit near the ring line on
  // purpose, so the fast line and the safe line are different lines.
  for (let i = 0; i < leg.balloons; i++) {
    const nearRing = i % 3 === 0 && world.rings.length > 0;
    const anchor = nearRing
      ? world.rings[Math.floor(rng() * world.rings.length)]
      : null;
    world.balloons.push({
      x: anchor ? anchor.x + (rng() - 0.5) * 150 : (rng() - 0.5) * 460,
      y: anchor ? anchor.y + (rng() - 0.5) * 90 : 120 + rng() * 300,
      z: anchor ? anchor.z + (rng() - 0.5) * 260 : 500 + rng() * (leg.length - 900),
      drift: (rng() - 0.5) * 6,
      bob: rng() * Math.PI * 2,
      hue: Math.floor(rng() * 5),
      hit: false,
    });
  }

  // Storm cells are wide, dark and turbulent: clipping one costs hull
  // and throws the plane around, flying through the middle is worse.
  for (let i = 0; i < leg.storms; i++) {
    world.storms.push({
      x: (rng() - 0.5) * 380,
      y: 190 + rng() * 190,
      z: 1100 + rng() * (leg.length - 2000),
      radius: 95 + rng() * 55,
      seed: rng() * 100,
      touched: false,
    });
  }

  // Peaks shoulder into the valley from both walls. Their height is
  // real terrain: fly into the cone and the flight model ends the run.
  for (let i = 0; i < leg.peaks; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    world.peaks.push({
      x: side * (370 + rng() * 170),
      z: 600 + rng() * (leg.length - 1000),
      height: 240 + rng() * 300,
      width: 160 + rng() * 110,
      snow: 0.55 + rng() * 0.25,
      seed: rng() * 100,
    });
  }

  // Decorative cumulus well above the ring line, and farm villages with
  // red roofs so the valley floor reads as inhabited, not abstract.
  for (let i = 0; i < 30; i++) {
    world.clouds.push({
      x: (rng() - 0.5) * 1800,
      y: 480 + rng() * 240,
      z: rng() * (leg.length + 1600),
      scale: 46 + rng() * 92,
      seed: rng() * 100,
    });
  }
  for (let i = 0; i < 9; i++) {
    world.villages.push({
      x: (rng() - 0.5) * 420,
      z: 500 + rng() * (leg.length - 800),
      houses: 5 + Math.floor(rng() * 7),
      seed: rng() * 100,
    });
  }

  world.rings.sort((a, b) => a.z - b.z);
  return world;
}

// Terrain height under a point: valley walls plus any peak cone.
export function terrainHeight(world, x, z) {
  let h = wallHeight(x);
  for (const peak of world.peaks) {
    const dx = x - peak.x;
    const dz = z - peak.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < peak.width) {
      const cone = peak.height * (1 - d / peak.width);
      if (cone > h) h = cone;
    }
  }
  return h;
}

// The next ring the pilot should aim at, or null past the last one.
export function nextRing(world) {
  for (const ring of world.rings) {
    if (!ring.taken && !ring.missed) return ring;
  }
  return null;
}

export function ringsTaken(world) {
  let n = 0;
  for (const ring of world.rings) if (ring.taken) n++;
  return n;
}

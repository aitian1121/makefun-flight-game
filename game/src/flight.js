// Skyward Vale - the flight model. Arcade, but with the decisions of
// real flying: throttle buys speed, pitch trades speed for height,
// bank turns you and bleeds speed, too slow is a stall, too fast in a
// dive is overspeed shake, and fuel makes full throttle a choice.

import { PLANE, FUEL, clamp, damp } from "./config.js";
import { terrainHeight } from "./world.js";

export function newPlane() {
  return {
    x: 0, // metres from valley centreline
    y: 215, // metres above valley floor
    z: 0, // metres along the leg
    heading: 0, // radians, 0 = straight down the valley, + = right
    speed: PLANE.cruiseSpeed,
    throttle: 0.62, // 0..1 lever position
    bank: 0, // visual + turn roll, radians
    pitch: 0, // visual + climb pitch, radians
    pitchInput: 0,
    turnInput: 0,
    boosting: false,
    fuel: FUEL.tank,
    hull: 100,
    stalled: false,
    engineOut: false,
    propAngle: 0,
    shake: 0,
    turbulence: 0,
  };
}

// Advance the plane one step. `input` is {turn, pitch, throttleDelta,
// boost} with turn/pitch in -1..1. `wind` is lateral m/s. Returns a list
// of event strings the caller turns into sound, score and banners:
// "stall", "terrain", "overspeed", "fuel-empty".
export function stepFlight(plane, world, input, wind, dt, time) {
  const events = [];

  // Throttle lever moves at a human speed, not instantly.
  plane.throttle = clamp(plane.throttle + input.throttleDelta * dt * 0.9, 0, 1);
  if (plane.fuel <= 0) {
    plane.throttle = 0;
    if (!plane.engineOut) {
      plane.engineOut = true;
      events.push("fuel-empty");
    }
  }
  plane.boosting = Boolean(input.boost) && plane.fuel > 0;

  // Bank follows the turn input; heading follows bank. A steep bank
  // turns fast but scrubs speed, so carving everywhere is slow.
  const targetBank = input.turn * PLANE.maxBank;
  plane.bank += (targetBank - plane.bank) * damp(4.2, dt);
  const turnAuthority = clamp(plane.speed / PLANE.cruiseSpeed, 0.35, 1.25);
  plane.heading += Math.sin(plane.bank) * PLANE.turnRate * turnAuthority * dt;
  plane.heading = clamp(plane.heading, -1.15, 1.15);

  // Pitch input is a climb command; the nose visual follows it, and a
  // stall forces the nose down no matter what the pilot asks.
  plane.pitchInput = input.pitch;
  plane.stalled = plane.speed < PLANE.stallSpeed;
  const targetPitch = plane.stalled
    ? -0.42
    : input.pitch * PLANE.maxPitch;
  plane.pitch += (targetPitch - plane.pitch) * damp(3.4, dt);
  if (plane.stalled && Math.random() < dt * 2) events.push("stall");

  // Speed: engine pushes toward a throttle-set target, climbing bleeds
  // it, diving gains it, banking scrubs it. Boost raises the target.
  const engineTarget = plane.engineOut
    ? 0
    : PLANE.minSpeed + plane.throttle * (PLANE.maxSpeed - PLANE.minSpeed) +
      (plane.boosting ? PLANE.boostSpeed - PLANE.maxSpeed : 0);
  const accel = (engineTarget - plane.speed) * 0.45;
  const gravityTrade = -Math.sin(plane.pitch) * 34;
  const bankScrub = -Math.abs(Math.sin(plane.bank)) * 7;
  plane.speed = clamp(
    plane.speed + (accel + gravityTrade + bankScrub) * dt,
    18,
    PLANE.boostSpeed + 26,
  );
  if (plane.speed > PLANE.boostSpeed + 8) events.push("overspeed");

  // Vertical speed from pitch and airspeed; a stall sinks hard, and
  // thin air near the ceiling gently refuses further climb.
  let vy = Math.sin(plane.pitch) * plane.speed * 0.62;
  if (plane.stalled) vy -= 17;
  if (plane.engineOut) vy -= 6;
  if (plane.y > PLANE.ceiling) vy -= (plane.y - PLANE.ceiling) * 0.22;
  plane.y += vy * dt;
  plane.verticalSpeed = vy;

  // Forward and lateral motion, plus crosswind the pilot must crab into.
  const forward = Math.cos(plane.heading) * plane.speed;
  const lateral = Math.sin(plane.heading) * plane.speed + wind;
  plane.z += forward * dt * 1.55; // valley metres tick faster than knots
  plane.x += lateral * dt * 1.1;

  // Soft valley walls: the mountains push you back before they kill you,
  // with rising turbulence as the warning.
  const ax = Math.abs(plane.x);
  if (ax > PLANE.valleyHalfWidth + 130) {
    plane.x = Math.sign(plane.x) * (PLANE.valleyHalfWidth + 130);
    plane.heading *= 0.4;
    plane.turbulence = Math.min(1, plane.turbulence + dt * 2);
  }

  // Fuel burn follows the lever; boost is thirsty on purpose.
  if (!plane.engineOut) {
    const burn = plane.boosting
      ? FUEL.boostBurn
      : FUEL.idleBurn + plane.throttle * (FUEL.fullBurn - FUEL.idleBurn);
    plane.fuel = Math.max(0, plane.fuel - burn * dt);
  }

  // Propeller spin and shake decay are presentation, kept with the model
  // so render stays a pure function of state.
  plane.propAngle += dt * (6 + plane.throttle * 46 + plane.speed * 0.05);
  plane.shake = Math.max(0, plane.shake - dt * 2.4);
  plane.turbulence = Math.max(0, plane.turbulence - dt * 0.55);
  if (plane.turbulence > 0.03) {
    plane.x += Math.sin(time * 23.7) * plane.turbulence * 14 * dt;
    plane.y += Math.cos(time * 19.3) * plane.turbulence * 11 * dt;
  }

  // Terrain contact ends the sortie. A gentle touch on flat farmland at
  // low speed is a forced landing; anything else is a crash. The caller
  // decides the wording from speed and slope.
  const ground = terrainHeight(world, plane.x, plane.z);
  plane.groundBelow = ground;
  if (plane.y <= ground + 4) {
    plane.y = ground + 4;
    events.push(ground > 26 ? "terrain" : "ground");
  }
  return events;
}

// Compass heading in degrees for the HUD: valley runs north (000).
export function headingDegrees(plane) {
  const deg = Math.round((plane.heading * 180) / Math.PI);
  return ((deg % 360) + 360) % 360;
}

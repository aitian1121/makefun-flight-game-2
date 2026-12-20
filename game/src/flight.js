// Flight model: bank to turn, pitch to trade speed for height, throttle
// to buy it back. Arcade-honest rather than simulator-strict, but stall,
// wind, fuel and a hard arrival all bite exactly where a pilot expects.

import { PLANE, WORLD, clamp, wrapAngle } from './config.js';
import { terrainHeight, isOverRunway, runwayFrame } from './world.js';

export function makePlane(start) {
  return {
    x: start.x, y: start.y, z: start.z,
    heading: start.heading,
    pitch: 0, bank: 0,
    speed: start.speed || 52,
    throttle: start.throttle ?? 0.72,
    fuel: 100, hull: 100,
    verticalSpeed: 0,
    stalled: false,
    engineOn: true,
    onGround: false,
    groundRunway: null,
    buffet: 0,          // 0..1 stall/gust shake for the camera and audio
    propAngle: 0,
    skimCooldown: 0,
  };
}

// Advance the aircraft one step. input: {bank, pitch, throttle} each in
// -1..1 (throttle is a rate). weather: {windX, windZ, gust}.
// Returns a list of event strings the caller turns into sound and score.
export function updateFlight(plane, input, weather, time, dt) {
  const events = [];
  if (dt <= 0) return events;

  // --- Controls answer more slowly as the airspeed bleeds off. ---
  const authority = clamp(plane.speed / PLANE.cruiseSpeed, 0.35, 1.15);
  const targetBank = input.bank * PLANE.maxBank;
  plane.bank += clamp(targetBank - plane.bank, -2.4 * authority * dt, 2.4 * authority * dt);
  const targetPitch = input.pitch > 0
    ? input.pitch * PLANE.maxPitch
    : input.pitch * -PLANE.minPitch;
  plane.pitch += clamp(targetPitch - plane.pitch, -1.7 * authority * dt, 1.7 * authority * dt);

  plane.throttle = clamp(plane.throttle + input.throttle * PLANE.throttleRate * dt, 0, 1);
  plane.engineOn = plane.fuel > 0;
  if (plane.engineOn) {
    plane.fuel = Math.max(0, plane.fuel - PLANE.fuelBurn * (0.25 + plane.throttle) * dt);
    if (plane.fuel === 0) events.push('fuel-empty');
  }

  // --- Speed: throttle sets the budget, pitch spends or refunds it. ---
  const thrustSpeed = plane.engineOn
    ? PLANE.minSpeed + plane.throttle * (PLANE.cruiseSpeed + 14 - PLANE.minSpeed)
    : PLANE.minSpeed;
  const diveGain = -Math.sin(plane.pitch) * 17;
  plane.speed += ((thrustSpeed - plane.speed) * 0.32 + diveGain) * dt;
  plane.speed = clamp(plane.speed, 6, PLANE.maxSpeed);

  // --- Stall: too slow with the nose up and the wing lets go. ---
  const wasStalled = plane.stalled;
  plane.stalled = !plane.onGround && plane.speed < PLANE.stallSpeed && plane.pitch > 0.04;
  if (plane.stalled) {
    plane.pitch -= 0.85 * dt;               // the nose drops by itself
    plane.bank += Math.sin(time * 23) * 0.12 * dt;
    if (!wasStalled) events.push('stall');
  }

  // --- Turn: bank is the steering wheel, speed sets the radius. ---
  if (!plane.onGround) {
    const turn = Math.tan(plane.bank) * 0.52 * clamp(46 / Math.max(plane.speed, 18), 0.55, 1.5);
    plane.heading = wrapAngle(plane.heading + turn * dt);
  } else {
    // Nosewheel steering on the rollout.
    plane.heading = wrapAngle(plane.heading + input.bank * 0.35 * clamp(plane.speed / 30, 0, 1) * dt);
    plane.bank *= Math.max(0, 1 - dt * 6);
    plane.pitch *= Math.max(0, 1 - dt * 6);
  }

  // --- Vertical: climb from pitch and speed, sink when slow or gliding. ---
  let vy = Math.sin(plane.pitch) * plane.speed * 0.74;
  if (plane.stalled) vy -= (PLANE.stallSpeed - plane.speed) * 0.85 + 3.5;
  if (!plane.engineOn) vy -= 2.4;
  if (plane.y > WORLD.ceiling) vy -= (plane.y - WORLD.ceiling) * 0.08;
  plane.verticalSpeed = plane.onGround ? 0 : vy;

  // --- Wind and gusts push the whole air mass around. ---
  const gustX = Math.sin(time * 0.9 + plane.z * 0.001) * weather.gust * 3.2;
  const gustZ = Math.cos(time * 0.73 + plane.x * 0.001) * weather.gust * 3.2;
  plane.buffet = clamp(
    (plane.stalled ? 0.75 : 0) + weather.gust * 0.22 * (0.5 + 0.5 * Math.sin(time * 5.1)),
    0, 1,
  );

  const fx = Math.sin(plane.heading);
  const fz = Math.cos(plane.heading);
  plane.x += (fx * plane.speed + weather.windX + gustX) * dt;
  plane.z += (fz * plane.speed + weather.windZ + gustZ) * dt;
  if (!plane.onGround) plane.y += vy * dt;

  plane.propAngle += dt * (plane.engineOn ? 14 + plane.throttle * 46 : 3);
  plane.skimCooldown = Math.max(0, plane.skimCooldown - dt);

  // --- Ground contact. ---
  const ground = terrainHeight(plane.x, plane.z);
  const gearHeight = 1.7;
  if (plane.onGround) {
    plane.y = ground + gearHeight;
    const runway = isOverRunway(plane.x, plane.z);
    plane.groundRunway = runway;
    if (plane.engineOn && plane.throttle > 0.55) {
      plane.speed = Math.min(plane.speed + 9 * dt, PLANE.cruiseSpeed);
    } else {
      plane.speed = Math.max(0, plane.speed - 11 * dt);
    }
    if (plane.speed > 31 && input.pitch > 0.35) {
      plane.onGround = false;
      plane.y += 1.2;
      plane.pitch = 0.18;
      events.push('takeoff');
    } else if (!runway && plane.speed > 12) {
      // Ran off the strip into the rough: rattling damage, then bogged.
      plane.hull = Math.max(0, plane.hull - 7 * dt);
      plane.speed = Math.max(0, plane.speed - 16 * dt);
      plane.buffet = 0.6;
      if (plane.hull <= 0) events.push('crash');
    }
  } else if (plane.y <= ground + gearHeight) {
    events.push(...touchdown(plane, ground));
  } else if (
    plane.y - ground < 14 && ground > 2 && plane.speed > 44 && plane.skimCooldown === 0
  ) {
    // A low, fast pass over the island tops: style points, once a while.
    plane.skimCooldown = 9;
    events.push('skim');
  }
  return events;
}

// Judge an arrival. Gentle and aligned on a strip is a landing; anything
// else is damage or the end of the sortie.
function touchdown(plane, ground) {
  const runway = isOverRunway(plane.x, plane.z);
  const sink = -plane.verticalSpeed;
  const aligned = runway
    ? Math.abs(Math.sin(wrapAngle(plane.heading - runway.heading))) < 0.42
    : false;
  plane.y = ground + 1.7;

  if (runway && aligned && sink < 6.5 && plane.speed < 62 && Math.abs(plane.bank) < 0.5) {
    plane.onGround = true;
    plane.groundRunway = runway;
    plane.lastTouchdown = {
      runwayId: runway.id,
      sink,
      speed: plane.speed,
      across: Math.abs(runwayFrame(runway, plane.x, plane.z).across),
      headingError: Math.abs(Math.sin(wrapAngle(plane.heading - runway.heading))),
    };
    if (sink > 4.2) plane.hull = Math.max(0, plane.hull - 9);
    return [sink > 4.2 ? 'hard-landing' : 'landing'];
  }

  if (ground <= 0.5 && sink < 4 && plane.speed < 46 && Math.abs(plane.bank) < 0.4) {
    // A survivable ditching: hull torn, sortie over, pilot fine.
    plane.hull = Math.min(plane.hull, 18);
    return ['ditch'];
  }

  const violence = sink * 2.2 + Math.max(0, plane.speed - 40) * 0.8 + Math.abs(plane.bank) * 26;
  if (violence > 46 || sink > 13) {
    plane.hull = 0;
    return ['crash'];
  }
  // A bounce off a hillside or a rough strip arrival: hurt, airborne again.
  plane.hull = Math.max(0, plane.hull - violence * 0.55);
  plane.y = ground + 7;
  plane.pitch = Math.max(plane.pitch, 0.14);
  plane.speed = Math.max(plane.speed * 0.78, 30);
  if (plane.hull <= 0) return ['crash'];
  return ['bounce'];
}

// Score a good landing out of SCORE.landingMax, with a readable verdict.
export function scoreLanding(touch) {
  const sinkScore = clamp(1 - touch.sink / 6.5, 0, 1);
  const centreScore = clamp(1 - touch.across / 15, 0, 1);
  const alignScore = clamp(1 - touch.headingError / 0.42, 0, 1);
  const speedScore = clamp(1 - Math.abs(touch.speed - 38) / 34, 0, 1);
  const total = Math.round(400 * (sinkScore * 0.42 + centreScore * 0.24 + alignScore * 0.2 + speedScore * 0.14));
  const verdict =
    total >= 340 ? 'Greased it — the post barely felt that.' :
    total >= 260 ? 'A tidy arrival, worthy of the logbook.' :
    total >= 170 ? 'Down in one piece. The gulls applaud politely.' :
    'Any landing you walk away from…';
  return { total, verdict, sinkScore, centreScore, alignScore, speedScore };
}

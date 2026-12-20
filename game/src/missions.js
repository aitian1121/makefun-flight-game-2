// The five legs of the Ember Coast mail run and the objective logic that
// turns flying into a sortie: rings to thread, parcels to drop on a moving
// barge, and a strip to bring her home to, every leg in different light.

import { SCORE, clamp } from './config.js';
import { runwayById, bargePosition } from './world.js';

function ring(x, y, z, heading, extra) {
  return { type: 'ring', x, y, z, heading, radius: 17, fuel: false, ...extra };
}
function fuelRing(x, y, z, heading) {
  return ring(x, y, z, heading, { fuel: true, radius: 19 });
}
function parcel(x, z, phase) {
  return { type: 'parcel', anchor: { x, z, orbit: 95, phase: phase || 0 } };
}
function land(runwayId) {
  return { type: 'land', runwayId };
}

export const LEGS = [
  {
    name: 'Leg 1 — Dawn Post',
    from: 'Port Ember', to: 'Lantern Isle',
    palette: 0, parTime: 150,
    weather: { windX: 2, windZ: -1, gust: 0.15 },
    start: { x: -660, y: 152, z: -30, heading: 1.36, speed: 54, throttle: 0.74 },
    brief: 'First light over Port Ember. Thread the dawn rings, drop the ' +
      'Lantern parcel on the mail barge, and put her down on Lantern Strip.',
    objectives: [
      ring(-190, 156, 70, 1.5),
      ring(270, 178, 340, 1.08),
      fuelRing(610, 168, 570, 1.18),
      parcel(1140, 1090, 0.6),
      ring(720, 138, 880, 2.42),
      land('lantern'),
    ],
  },
  {
    name: 'Leg 2 — The Low Road',
    from: 'Lantern Isle', to: 'Coral Cay',
    palette: 1, parTime: 150,
    weather: { windX: -3, windZ: 2, gust: 0.25 },
    start: { x: 1200, y: 168, z: 900, heading: -1.08, speed: 54, throttle: 0.74 },
    brief: 'Midday, and the route runs low over the Salt Pan. Skim the ' +
      'sea rings, feed the barge off Coral Cay, then land into the glare.',
    objectives: [
      ring(660, 128, 1190, -1.25),
      ring(390, 96, 1430, -0.85),
      ring(640, 146, 1780, 0.55),
      fuelRing(900, 170, 1620, 2.4),
      parcel(1010, 1240, 2.1),
      ring(440, 126, 1660, -1.95),
      land('coral'),
    ],
  },
  {
    name: 'Leg 3 — Golden Freight',
    from: 'Coral Cay', to: 'Stormwatch',
    palette: 2, parTime: 170,
    weather: { windX: 4, windZ: 3, gust: 0.4 },
    start: { x: 450, y: 178, z: 1360, heading: -0.88, speed: 55, throttle: 0.76 },
    brief: 'Golden hour freight for the Twin Sisters. Slalom the saddle ' +
      'rings, drop for the north barge, and climb away to Stormwatch.',
    objectives: [
      ring(-40, 205, 1770, -0.72),
      ring(-440, 238, 1970, -0.92),
      ring(-700, 198, 2240, -0.35),
      fuelRing(-250, 215, 2460, 1.15),
      parcel(320, 2640, 4.0),
      ring(640, 185, 2340, 1.82),
      land('stormwatch'),
    ],
  },
  {
    name: 'Leg 4 — Dusk Storm',
    from: 'Stormwatch', to: 'Farlight',
    palette: 3, parTime: 170,
    weather: { windX: -8, windZ: 4, gust: 1.0 },
    start: { x: 1260, y: 215, z: 1740, heading: -0.77, speed: 56, throttle: 0.78 },
    brief: 'A dusk storm is shouldering in from the west. Keep the speed ' +
      'up, respect the gusts, and do not let Farlight\'s light out of sight.',
    objectives: [
      ring(770, 245, 2250, -0.5),
      ring(430, 205, 2570, -0.82),
      fuelRing(30, 235, 2620, -1.25),
      parcel(-450, 2580, 1.2),
      ring(-180, 165, 2880, 1.42),
      land('farlight'),
    ],
  },
  {
    name: 'Leg 5 — Lantern Night',
    from: 'Farlight', to: 'Port Ember',
    palette: 4, parTime: 190,
    weather: { windX: 3, windZ: -4, gust: 0.35 },
    start: { x: -240, y: 205, z: 3180, heading: -2.84, speed: 55, throttle: 0.76 },
    brief: 'The last run home by lantern light. Follow the lit rings down ' +
      'the coast, drop the night parcel, and land where the day began.',
    objectives: [
      ring(-430, 195, 2570, 3.02),
      fuelRing(-170, 175, 2030, 2.92),
      ring(190, 185, 1510, 3.18),
      parcel(540, 1090, 5.3),
      ring(310, 152, 630, 3.42),
      ring(-430, 118, 70, 1.57),
      land('port-ember'),
    ],
  },
];

export function makeMission(legIndex) {
  const leg = LEGS[legIndex];
  return {
    legIndex,
    leg,
    objectiveIndex: 0,
    objectives: leg.objectives.map((o) => ({ ...o, done: false, result: null })),
    parcelsAboard: leg.objectives.filter((o) => o.type === 'parcel').length,
    startedAt: 0,
    elapsed: 0,
    breakdown: [],   // {label, points} rows for the debrief
  };
}

export function currentObjective(mission) {
  return mission.objectives[mission.objectiveIndex] || null;
}

// Where the HUD arrow and minimap should point right now.
export function objectiveTarget(mission, time) {
  const obj = currentObjective(mission);
  if (!obj) return null;
  if (obj.type === 'ring') return { x: obj.x, y: obj.y, z: obj.z, label: obj.fuel ? 'Fuel ring' : 'Sky ring' };
  if (obj.type === 'parcel') {
    const b = bargePosition(obj.anchor, time);
    return { x: b.x, y: 6, z: b.z, label: 'Mail barge' };
  }
  const runway = runwayById(obj.runwayId);
  return { x: runway.x, y: runway.shelf, z: runway.z, label: runway.name };
}

export function objectiveText(mission) {
  const obj = currentObjective(mission);
  if (!obj) return 'Sortie complete';
  const n = mission.objectiveIndex + 1;
  const total = mission.objectives.length;
  if (obj.type === 'ring') return (obj.fuel ? 'Thread the amber fuel ring' : 'Thread the sky ring') + '  ·  ' + n + '/' + total;
  if (obj.type === 'parcel') return 'Drop the parcel on the mail barge  ·  ' + n + '/' + total;
  return 'Land on ' + runwayById(obj.runwayId).name + '  ·  ' + n + '/' + total;
}

// Did the aircraft thread the ring between the previous and new position?
// The segment must cross the ring's plane inside its radius; the closest
// approach to the centre sets the bonus, so a dead-centre pass pays double.
export function checkRingPass(prev, next, obj) {
  const nx = Math.sin(obj.heading);
  const nz = Math.cos(obj.heading);
  const prevSide = (prev.x - obj.x) * nx + (prev.z - obj.z) * nz;
  const nextSide = (next.x - obj.x) * nx + (next.z - obj.z) * nz;
  if (prevSide === 0 || Math.sign(prevSide) === Math.sign(nextSide)) return null;
  const t = prevSide / (prevSide - nextSide);
  const cx = prev.x + (next.x - prev.x) * t;
  const cy = prev.y + (next.y - prev.y) * t;
  const cz = prev.z + (next.z - prev.z) * t;
  const offset = Math.hypot(cx - obj.x, cy - obj.y, cz - obj.z);
  if (offset > obj.radius) return { missed: true, offset };
  const centreRatio = clamp(1 - offset / obj.radius, 0, 1);
  return {
    missed: false,
    offset,
    centreRatio,
    points: SCORE.ringBase + Math.round(SCORE.ringCenterBonus * centreRatio),
  };
}

// Score a parcel splashdown against the barge's deck.
export function scoreParcel(distance) {
  if (distance <= 13) return { points: SCORE.parcelMax, verdict: 'Dead on the deck!' };
  if (distance <= 30) return { points: 210, verdict: 'On the barge — the crew cheers.' };
  if (distance <= 60) return { points: 110, verdict: 'Close alongside; they will fish it out.' };
  if (distance <= 120) return { points: 40, verdict: 'A wet delivery, but delivered.' };
  return { points: 0, verdict: 'Lost to the Ember Coast swell.' };
}

export function legTimeBonus(mission) {
  const over = mission.elapsed - mission.leg.parTime;
  if (over <= 0) return SCORE.legTimeBonusMax;
  return Math.max(0, SCORE.legTimeBonusMax - Math.round(over * 2));
}

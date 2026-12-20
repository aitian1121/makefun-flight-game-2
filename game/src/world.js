// The Ember Coast itself: island shapes, airstrips flattened into the
// hills, and every tree, house, boat and buoy placed once, by seed.

import { makeRng, rngRange, ridgeNoise } from './random.js';
import { clamp, lerp } from './config.js';

// x, z in metres; r = island radius; h = summit height above the sea.
export const ISLANDS = [
  { name: 'Port Ember',    x: 0,     z: 0,    r: 460, h: 52,  town: true },
  { name: 'Gull Rock',     x: -980,  z: 760,  r: 330, h: 92,  town: false },
  { name: 'Lantern Isle',  x: 920,   z: 700,  r: 370, h: 66,  town: true, lighthouse: true },
  { name: 'Coral Cay',     x: 120,   z: 1580, r: 410, h: 48,  town: true },
  { name: 'Twin Sister A', x: -820,  z: 1980, r: 340, h: 128, town: false },
  { name: 'Twin Sister B', x: -380,  z: 2240, r: 290, h: 104, town: false },
  { name: 'Stormwatch',    x: 980,   z: 2020, r: 430, h: 138, town: true, lighthouse: true },
  { name: 'Farlight',      x: 60,    z: 2980, r: 480, h: 74,  town: true, lighthouse: true },
  { name: 'Emberlet',      x: -560,  z: 1180, r: 190, h: 38,  town: false },
  { name: 'Salt Pan',      x: 640,   z: 1380, r: 210, h: 30,  town: false },
  { name: 'Widow Reef',    x: -1250, z: 2900, r: 300, h: 84,  town: false },
  { name: 'Glass Shoal',   x: 1320,  z: 2920, r: 320, h: 58,  town: false },
  { name: 'South Shoal',   x: -420,  z: -620, r: 260, h: 40,  town: false },
  { name: 'East Shoal',    x: 760,   z: -420, r: 240, h: 34,  town: false },
];

// Airstrips: centre, heading (radians), length and the height of the
// flattened shelf the strip sits on.
export const RUNWAYS = [
  { id: 'port-ember', name: 'Port Ember Strip', x: -40,  z: 30,   heading: Math.PI / 2,        length: 300, width: 30, shelf: 16 },
  { id: 'lantern',    name: 'Lantern Strip',    x: 880,  z: 660,  heading: Math.PI / 2 + 0.35, length: 280, width: 28, shelf: 18 },
  { id: 'coral',      name: 'Coral Cay Strip',  x: 90,   z: 1560, heading: 0.5,                length: 280, width: 28, shelf: 14 },
  { id: 'stormwatch', name: 'Stormwatch Strip', x: 940,  z: 1980, heading: Math.PI / 2 - 0.3,  length: 300, width: 30, shelf: 26 },
  { id: 'farlight',   name: 'Farlight Strip',   x: 30,   z: 2940, heading: Math.PI / 2,        length: 320, width: 30, shelf: 20 },
];

export function runwayById(id) {
  return RUNWAYS.find((r) => r.id === id) || RUNWAYS[0];
}

// Signed distance along/across a runway for a world point.
export function runwayFrame(runway, x, z) {
  const dx = x - runway.x;
  const dz = z - runway.z;
  const fx = Math.sin(runway.heading);
  const fz = Math.cos(runway.heading);
  return {
    along: dx * fx + dz * fz,
    across: dx * fz - dz * fx,
  };
}

function islandHeight(island, x, z) {
  const dx = x - island.x;
  const dz = z - island.z;
  const d = Math.hypot(dx, dz) / island.r;
  if (d > 1.35) return -14;
  // A domed island with a ridged spine, falling under the sea at the rim.
  const dome = Math.max(0, 1 - d * d);
  const ridge = 1 + ridgeNoise(x, z) * 0.34 * dome;
  return island.h * Math.pow(dome, 1.35) * ridge - 9 * Math.max(0, d - 0.82);
}

// Terrain height in metres; negative is seabed. Runway shelves are carved
// flat so a strip never floats over a slope or hides in a hollow.
export function terrainHeight(x, z) {
  let h = -13;
  for (const island of ISLANDS) {
    const dx = x - island.x;
    const dz = z - island.z;
    if (dx * dx + dz * dz > island.r * island.r * 1.9) continue;
    const ih = islandHeight(island, x, z);
    if (ih > h) h = ih;
  }
  for (const runway of RUNWAYS) {
    const dx = x - runway.x;
    const dz = z - runway.z;
    const reach = runway.length * 0.85;
    if (dx * dx + dz * dz > reach * reach) continue;
    const frame = runwayFrame(runway, x, z);
    const alongT = clamp(1 - Math.abs(frame.along) / (runway.length * 0.72), 0, 1);
    const acrossT = clamp(1 - Math.abs(frame.across) / (runway.width * 2.6), 0, 1);
    const blend = Math.min(alongT, acrossT);
    const smooth = blend * blend * (3 - 2 * blend);
    h = lerp(h, runway.shelf, smooth);
  }
  return h;
}

export function isOverRunway(x, z) {
  for (const runway of RUNWAYS) {
    const frame = runwayFrame(runway, x, z);
    if (Math.abs(frame.along) <= runway.length / 2 && Math.abs(frame.across) <= runway.width / 2) {
      return runway;
    }
  }
  return null;
}

// ---- Scenery placement (seeded, built once) ----

function buildProps() {
  const rng = makeRng(20261221);
  const props = [];
  for (const island of ISLANDS) {
    const treeCount = Math.round(island.r * 0.55);
    for (let i = 0; i < treeCount; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * island.r * 0.92;
      const x = island.x + Math.cos(a) * d;
      const z = island.z + Math.sin(a) * d;
      const h = terrainHeight(x, z);
      if (h < 3 || h > island.h * 0.82) continue;
      if (isOverRunway(x, z)) continue;
      props.push({ kind: 'tree', x, z, y: h, size: rngRange(rng, 7, 13), tone: rng() });
    }
    if (island.town) {
      const houses = 26;
      for (let i = 0; i < houses; i++) {
        const a = rng() * Math.PI * 2;
        const d = rngRange(rng, island.r * 0.18, island.r * 0.62);
        const x = island.x + Math.cos(a) * d;
        const z = island.z + Math.sin(a) * d;
        const h = terrainHeight(x, z);
        if (h < 4 || h > 46) continue;
        if (isOverRunway(x, z)) continue;
        const near = RUNWAYS.some((r) => Math.hypot(x - r.x, z - r.z) < 190);
        if (near && rng() < 0.55) continue; // keep the strip approaches clear
        props.push({
          kind: 'house', x, z, y: h,
          size: rngRange(rng, 9, 15), tone: rng(),
          roof: rng(), facing: rng() * Math.PI,
        });
      }
    }
    if (island.lighthouse) {
      // On the highest shoulder of the island, where a light belongs.
      let best = null;
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const x = island.x + Math.cos(a) * island.r * 0.55;
        const z = island.z + Math.sin(a) * island.r * 0.55;
        const h = terrainHeight(x, z);
        if (!best || h > best.y) best = { x, z, y: h };
      }
      props.push({ kind: 'lighthouse', x: best.x, z: best.z, y: best.y, size: 34, tone: rng() });
    }
  }
  // Channel buoys between the islands, blinking after dark.
  const buoySpots = [
    [430, 380], [-480, 420], [520, 1080], [-300, 1420], [560, 1760],
    [-120, 2380], [520, 2520], [-700, 2620], [180, -360], [-980, 1500],
  ];
  for (const [x, z] of buoySpots) {
    props.push({ kind: 'buoy', x, z, y: 0, size: 6, tone: rng() });
  }
  // Fishing boats at anchor, lanterns lit.
  const boatSpots = [
    [300, 240], [-340, 560], [700, 980], [-520, 1560], [420, 2060],
    [-240, 2620], [820, 2460], [-1080, 980],
  ];
  for (const [x, z] of boatSpots) {
    props.push({ kind: 'boat', x, z, y: 0, size: rngRange(rng, 16, 24), tone: rng(), facing: rng() * Math.PI * 2 });
  }
  return props;
}

function buildClouds() {
  const rng = makeRng(987123);
  const clouds = [];
  for (let i = 0; i < 90; i++) {
    clouds.push({
      x: rngRange(rng, -2600, 2600),
      z: rngRange(rng, -1200, 4300),
      y: rngRange(rng, 280, 460),
      size: rngRange(rng, 120, 340),
      puffs: 4 + Math.floor(rng() * 4),
      tone: rng(),
      drift: rngRange(rng, 1.5, 4),
    });
  }
  return clouds;
}

export const PROPS = buildProps();
export const CLOUDS = buildClouds();

// A barge that steams a slow circle: the parcel target. Its position is a
// pure function of time so the drop reticle can lead it honestly.
export function bargePosition(anchor, time) {
  const a = time * 0.021 + anchor.phase;
  return {
    x: anchor.x + Math.cos(a) * anchor.orbit,
    z: anchor.z + Math.sin(a) * anchor.orbit,
    heading: Math.atan2(-Math.sin(a), Math.cos(a)) + Math.PI / 2,
  };
}

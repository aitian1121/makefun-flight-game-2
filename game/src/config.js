// Ember Coast Courier — tuning constants, light palettes and shared helpers.
// One clear job: every number the rest of the game agrees on lives here.

export const GAME_TITLE = 'EMBER COAST COURIER';
export const GAME_TAGLINE = 'Thread the rings. Drop the post. Bring her home.';

export const WORLD = {
  centerX: 0,
  centerZ: 1450,
  softRadius: 3400,      // beyond this the chart warns you back
  seaLevel: 0,
  cloudBase: 300,
  ceiling: 620,          // gentle service ceiling, metres
};

export const PLANE = {
  cruiseSpeed: 58,       // metres per second at full throttle, level
  minSpeed: 16,
  maxSpeed: 86,
  stallSpeed: 24,
  maxBank: 1.05,         // radians, about 60 degrees
  maxPitch: 0.52,        // radians nose up
  minPitch: -0.58,
  turnRate: 0.62,        // radians per second at full bank, scaled by speed
  climbRate: 21,         // metres per second at full pitch and cruise
  throttleRate: 0.55,    // throttle units per second on the keys
  fuelBurn: 0.62,        // fuel units per second at full throttle
  wingspan: 11.4,
};

export const SCORE = {
  ringBase: 100,
  ringCenterBonus: 100,
  fuelRingFuel: 26,
  parcelMax: 300,
  landingMax: 400,
  skimBonus: 15,
  legTimeBonusMax: 200,
};

// Five legs, five lights. Each palette drives sky, sea, terrain and HUD tint
// so a leg change reads instantly even before the objective banner does.
export const PALETTES = [
  {
    id: 'dawn', label: 'Dawn',
    skyTop: '#2e4a7a', skyMid: '#7d7fb8', skyLow: '#f6b26b', horizon: '#ffd9a0',
    sun: '#fff3c4', sunGlow: 'rgba(255,190,90,0.55)', sunAzimuth: 0.9, sunHeight: 0.16,
    seaDeep: '#175a7a', seaShallow: '#2a7d9c', seaSparkle: 'rgba(255,214,150,0.5)',
    sand: '#e8cf9a', grassLow: '#5d9c59', grassHigh: '#4a8a52', rock: '#7a6a5e',
    peak: '#9a8d84', fog: 'rgba(246,198,150,0.55)', fogFar: 3200,
    cloud: 'rgba(255,226,200,0.85)', cloudShade: 'rgba(190,150,170,0.55)',
    hud: '#ffe9c4', hudDim: 'rgba(255,233,196,0.55)', accent: '#ffb347',
    ambient: 0.92, stars: 0, rain: 0,
  },
  {
    id: 'noon', label: 'Midday',
    skyTop: '#1f6fd0', skyMid: '#4fa8e8', skyLow: '#bfe6f7', horizon: '#e8f7ff',
    sun: '#ffffff', sunGlow: 'rgba(255,255,220,0.5)', sunAzimuth: 2.6, sunHeight: 0.72,
    seaDeep: '#11648f', seaShallow: '#2294ba', seaSparkle: 'rgba(255,255,255,0.55)',
    sand: '#f2dda6', grassLow: '#63b45e', grassHigh: '#4d9a54', rock: '#8a7a68',
    peak: '#a89a8c', fog: 'rgba(210,238,250,0.5)', fogFar: 3800,
    cloud: 'rgba(255,255,255,0.92)', cloudShade: 'rgba(170,200,225,0.5)',
    hud: '#eafcff', hudDim: 'rgba(234,252,255,0.55)', accent: '#ffd23f',
    ambient: 1.0, stars: 0, rain: 0,
  },
  {
    id: 'golden', label: 'Golden hour',
    skyTop: '#3a4a8c', skyMid: '#b86a8a', skyLow: '#ff9a52', horizon: '#ffc98a',
    sun: '#ffe9b0', sunGlow: 'rgba(255,150,70,0.6)', sunAzimuth: 4.4, sunHeight: 0.12,
    seaDeep: '#1a4f78', seaShallow: '#2b7494', seaSparkle: 'rgba(255,180,110,0.55)',
    sand: '#eac491', grassLow: '#6d9c52', grassHigh: '#578a4a', rock: '#7d6455',
    peak: '#9c8574', fog: 'rgba(255,190,140,0.55)', fogFar: 3000,
    cloud: 'rgba(255,205,170,0.85)', cloudShade: 'rgba(160,110,140,0.55)',
    hud: '#fff0d0', hudDim: 'rgba(255,240,208,0.55)', accent: '#ff9a3d',
    ambient: 0.88, stars: 0.15, rain: 0,
  },
  {
    id: 'storm', label: 'Dusk storm',
    skyTop: '#232c42', skyMid: '#42506e', skyLow: '#7d7f92', horizon: '#b0a89a',
    sun: '#e8dcc0', sunGlow: 'rgba(220,200,170,0.3)', sunAzimuth: 5.2, sunHeight: 0.08,
    seaDeep: '#15425c', seaShallow: '#22627c', seaSparkle: 'rgba(220,230,240,0.4)',
    sand: '#cbb489', grassLow: '#4d7d4e', grassHigh: '#3f6e46', rock: '#65584e',
    peak: '#857a70', fog: 'rgba(140,150,170,0.62)', fogFar: 2200,
    cloud: 'rgba(120,130,155,0.9)', cloudShade: 'rgba(70,80,105,0.65)',
    hud: '#ffe9c4', hudDim: 'rgba(255,233,196,0.5)', accent: '#ffc44d',
    ambient: 0.72, stars: 0, rain: 1,
  },
  {
    id: 'night', label: 'Lantern night',
    skyTop: '#060d24', skyMid: '#12244d', skyLow: '#2c3f6e', horizon: '#5a6a9a',
    sun: '#f4f0dc', sunGlow: 'rgba(220,228,255,0.4)', sunAzimuth: 1.8, sunHeight: 0.42,
    seaDeep: '#0d3354', seaShallow: '#164566', seaSparkle: 'rgba(255,220,160,0.5)',
    sand: '#b8a37e', grassLow: '#3d6b48', grassHigh: '#335e40', rock: '#544a42',
    peak: '#6e6258', fog: 'rgba(40,58,100,0.6)', fogFar: 2600,
    cloud: 'rgba(90,110,160,0.7)', cloudShade: 'rgba(40,55,95,0.6)',
    hud: '#ffeecf', hudDim: 'rgba(255,238,207,0.5)', accent: '#ffb347',
    ambient: 0.62, stars: 1, rain: 0,
  },
];

export const CONTROLS_HELP = [
  ['Mouse', 'Steer — move to bank and climb, centre to level out'],
  ['A / D or Left / Right', 'Bank left and right'],
  ['W / S or Up / Down', 'Nose up and down'],
  ['Shift / Ctrl or wheel', 'Throttle up and down'],
  ['Space or click', 'Drop the parcel (watch the amber reticle)'],
  ['C', 'Chase view / cockpit view'],
  ['P or Esc', 'Pause'],
  ['H', 'This help'],
  ['M', 'Sound on and off'],
  ['R', 'Restart the leg after a crash'],
  ['Enter', 'Start, confirm, next leg'],
];

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function headingDegrees(heading) {
  const d = (heading * 180) / Math.PI;
  return ((d % 360) + 360) % 360;
}

export function compassPoint(deg) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(deg / 45) % 8];
}

// Colours travel as #rrggbb or rgb(r,g,b); both helpers accept either.
function parseColor(color) {
  if (color[0] === '#') {
    const p = parseInt(color.slice(1), 16);
    return [(p >> 16) & 255, (p >> 8) & 255, p & 255];
  }
  const parts = color.match(/\d+/g) || [128, 128, 128];
  return [Number(parts[0]), Number(parts[1]), Number(parts[2])];
}

// Mix two colours; t=0 gives a, t=1 gives b.
export function mixColor(a, b, t) {
  const pa = parseColor(a);
  const pb = parseColor(b);
  const r = Math.round(lerp(pa[0], pb[0], t));
  const g = Math.round(lerp(pa[1], pb[1], t));
  const bl = Math.round(lerp(pa[2], pb[2], t));
  return 'rgb(' + r + ',' + g + ',' + bl + ')';
}

export function shadeColor(color, factor) {
  const p = parseColor(color);
  const r = clamp(Math.round(p[0] * factor), 0, 255);
  const g = clamp(Math.round(p[1] * factor), 0, 255);
  const b = clamp(Math.round(p[2] * factor), 0, 255);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ':' + (r < 10 ? '0' : '') + r;
}

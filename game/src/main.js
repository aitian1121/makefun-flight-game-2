// Ember Coast Courier — main loop and sortie state machine. Wires input,
// flight, missions, rendering and sound into one mail run: title, five
// legs, debriefs, and home by lantern light.

import { PALETTES, SCORE, WORLD, clamp } from './config.js';
import { makeCamera, followAircraft, snapCamera, distance2D } from './projection.js';
import { makePlane, updateFlight, scoreLanding } from './flight.js';
import {
  LEGS, makeMission, currentObjective, checkRingPass, scoreParcel, legTimeBonus,
} from './missions.js';
import { runwayById, bargePosition, terrainHeight } from './world.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { drawSky, drawRain, drawGrade } from './render-sky.js';
import { drawTerrain, drawRunways, drawObjects } from './render-terrain.js';
import { drawAircraft, drawAircraftShadow } from './render-plane.js';
import { drawHud } from './render-hud.js';
import {
  drawTitle, drawHelp, drawPause, drawDebrief, drawVictory, drawGameOver,
} from './screens.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = makeInput(canvas);
const audio = makeAudio();
const cam = makeCamera();

const state = {
  mode: 'title',          // title | help | flying | paused | debrief | victory | gameover
  helpFrom: 'title',
  view: 'chase',          // chase | cockpit
  time: 0,
  score: 0,
  scoreAtLegStart: 0,
  totalTime: 0,
  bestScore: loadBest(),
  mission: makeMission(0),
  plane: makePlane(LEGS[0].start),
  parcels: [],
  popups: [],
  buttons: [],
  mouseXpx: -1,
  mouseYpx: -1,
  outOfBounds: false,
  lightning: 0,
  serviced: false,
  debriefNote: '',
  gameOverTitle: '',
  gameOverNote: '',
  stallBeepAt: 0,
  frozen: false,          // screenshot presets hold the sim still
};
snapCamera(cam, state.plane, state.view);

function loadBest() {
  try {
    return Number(localStorage.getItem('ember-coast-best') || 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest() {
  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    try {
      localStorage.setItem('ember-coast-best', String(state.bestScore));
    } catch {
      // Private browsing: the logbook simply does not persist.
    }
  }
}

function popup(text, color) {
  state.popups.push({ text, color: color || '#ffd23f', at: state.time });
  if (state.popups.length > 4) state.popups.shift();
  if (statusEl) statusEl.textContent = text;
}

function addScore(label, points) {
  state.score += points;
  state.mission.breakdown.push({ label, points });
}

// ---- Sortie flow ----

function startLeg(legIndex, carryHull) {
  const leg = LEGS[legIndex];
  state.mission = makeMission(legIndex);
  const hull = carryHull ? clamp(state.plane.hull + 45, 45, 100) : 100;
  state.plane = makePlane(leg.start);
  state.plane.hull = hull;
  state.parcels = [];
  state.popups = [];
  state.serviced = false;
  state.scoreAtLegStart = state.score;
  state.mode = 'flying';
  input.resetMouseSteer();
  snapCamera(cam, state.plane, state.view);
  popup(leg.name + ' — ' + leg.from + ' to ' + leg.to, '#ffe9c4');
}

function startRun() {
  state.score = 0;
  state.totalTime = 0;
  audio.start();
  startLeg(0, false);
}

function completeLeg(landing) {
  const bonus = legTimeBonus(state.mission);
  if (bonus > 0) addScore('Brisk flying bonus', bonus);
  state.debriefNote = landing.verdict;
  saveBest();
  audio.fanfare();
  state.mode = 'debrief';
}

function gameOver(title, note) {
  state.gameOverTitle = title;
  state.gameOverNote = note;
  saveBest();
  state.mode = 'gameover';
}

function advanceObjective() {
  const obj = currentObjective(state.mission);
  if (obj) obj.done = true;
  state.mission.objectiveIndex += 1;
}

// ---- Actions ----

function dropParcel() {
  const obj = currentObjective(state.mission);
  if (!obj || obj.type !== 'parcel' || state.mission.parcelsAboard <= 0) {
    if (state.mission.parcelsAboard > 0) popup('Hold the parcel for the mail barge', '#ffe9c4');
    return;
  }
  const plane = state.plane;
  state.mission.parcelsAboard -= 1;
  state.parcels.push({
    x: plane.x, y: plane.y - 2.2, z: plane.z,
    vx: Math.sin(plane.heading) * plane.speed,
    vy: plane.verticalSpeed - 1,
    vz: Math.cos(plane.heading) * plane.speed,
    age: 0,
  });
  audio.drop();
  popup('Parcel away!', '#ffe9c4');
}

function handleAction(action) {
  if (action === 'mute') {
    popup(audio.toggleMute() ? 'Sound off' : 'Sound on', '#ffe9c4');
    return;
  }
  if (action === 'camera' && (state.mode === 'flying' || state.mode === 'paused')) {
    state.view = state.view === 'chase' ? 'cockpit' : 'chase';
    snapCamera(cam, state.plane, state.view);
    popup(state.view === 'cockpit' ? 'Cockpit view' : 'Chase view', '#ffe9c4');
    return;
  }
  if (action === 'help') {
    if (state.mode === 'help') state.mode = state.helpFrom;
    else if (state.mode === 'title' || state.mode === 'flying' || state.mode === 'paused') {
      state.helpFrom = state.mode === 'flying' ? 'paused' : state.mode;
      state.mode = 'help';
    }
    return;
  }
  if (action === 'pause') {
    if (state.mode === 'flying') state.mode = 'paused';
    else if (state.mode === 'paused') { state.mode = 'flying'; input.resetMouseSteer(); }
    else if (state.mode === 'help') state.mode = state.helpFrom;
    return;
  }
  if (action === 'throttle-up') state.plane.throttle = clamp(state.plane.throttle + 0.09, 0, 1);
  if (action === 'throttle-down') state.plane.throttle = clamp(state.plane.throttle - 0.09, 0, 1);

  if (state.mode === 'title' && action === 'confirm') startRun();
  else if (state.mode === 'flying' && (action === 'drop' || action === 'click')) {
    audio.start();
    if (!clickButton()) dropParcel();
  } else if (state.mode === 'debrief' && action === 'confirm') nextLeg();
  else if (state.mode === 'victory' && action === 'confirm') startRun();
  else if (state.mode === 'gameover' && (action === 'confirm' || action === 'restart')) retryLeg();
  else if (action === 'click') clickButton();
}

function nextLeg() {
  const next = state.mission.legIndex + 1;
  if (next >= LEGS.length) {
    saveBest();
    state.mode = 'victory';
    audio.fanfare();
  } else {
    startLeg(next, true);
  }
}

function retryLeg() {
  state.score = state.scoreAtLegStart;
  startLeg(state.mission.legIndex, false);
}

function clickButton() {
  const scaleX = canvas.width / Math.max(1, canvas.clientWidth);
  const scaleY = canvas.height / Math.max(1, canvas.clientHeight);
  const x = (input.clickX || 0) * scaleX;
  const y = (input.clickY || 0) * scaleY;
  const hit = state.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (!hit) return false;
  audio.start();
  audio.click();
  if (hit.id === 'fly' || hit.id === 'fly-again') startRun();
  else if (hit.id === 'help') { state.helpFrom = state.mode === 'paused' ? 'paused' : 'title'; state.mode = 'help'; }
  else if (hit.id === 'close-help') state.mode = state.helpFrom;
  else if (hit.id === 'resume') { state.mode = 'flying'; input.resetMouseSteer(); }
  else if (hit.id === 'next-leg') nextLeg();
  else if (hit.id === 'retry-leg') retryLeg();
  else if (hit.id === 'quit-title') {
    state.mode = 'title';
    state.mission = makeMission(0);
    state.plane = makePlane(LEGS[0].start);
    snapCamera(cam, state.plane, state.view);
  }
  return true;
}

// ---- Simulation ----

function updateParcels(dt) {
  const weather = state.mission.leg.weather;
  for (const parcel of state.parcels) {
    parcel.age += dt;
    // Canopy opens: fall settles to a gentle descent, drift takes the wind.
    const terminal = parcel.age > 0.7 ? -7.5 : -26;
    parcel.vy += clamp(terminal - parcel.vy, -30 * dt, 30 * dt);
    const drag = Math.max(0, 1 - dt * (parcel.age > 0.7 ? 0.55 : 0.08));
    parcel.vx = parcel.vx * drag + weather.windX * dt * 0.4;
    parcel.vz = parcel.vz * drag + weather.windZ * dt * 0.4;
    parcel.x += parcel.vx * dt;
    parcel.y += parcel.vy * dt;
    parcel.z += parcel.vz * dt;
    const ground = Math.max(terrainHeight(parcel.x, parcel.z), 0);
    if (parcel.y <= ground + 0.6) {
      parcel.landed = true;
      settleParcel(parcel);
    }
  }
  state.parcels = state.parcels.filter((p) => !p.landed);
}

function settleParcel(parcel) {
  const obj = currentObjective(state.mission);
  if (!obj || obj.type !== 'parcel') {
    audio.splash();
    return;
  }
  const barge = bargePosition(obj.anchor, state.time);
  const distance = distance2D(parcel.x, parcel.z, barge.x, barge.z);
  const result = scoreParcel(distance);
  addScore('Parcel drop (' + Math.round(distance) + ' m from the deck)', result.points);
  popup(result.verdict + '  +' + result.points, result.points >= 210 ? '#57d8c9' : '#ffd23f');
  if (distance <= 30) audio.deckHit();
  else audio.splash();
  advanceObjective();
}

// Where a parcel dropped now would land, simulating the same physics.
function predictDrop() {
  const obj = currentObjective(state.mission);
  if (!obj || obj.type !== 'parcel' || state.mission.parcelsAboard <= 0) return null;
  if (state.plane.onGround) return null;
  const weather = state.mission.leg.weather;
  const sim = {
    x: state.plane.x, y: state.plane.y - 2.2, z: state.plane.z,
    vx: Math.sin(state.plane.heading) * state.plane.speed,
    vy: state.plane.verticalSpeed - 1,
    vz: Math.cos(state.plane.heading) * state.plane.speed,
    age: 0,
  };
  const dt = 0.12;
  for (let i = 0; i < 320; i++) {
    sim.age += dt;
    const terminal = sim.age > 0.7 ? -7.5 : -26;
    sim.vy += clamp(terminal - sim.vy, -30 * dt, 30 * dt);
    const drag = Math.max(0, 1 - dt * (sim.age > 0.7 ? 0.55 : 0.08));
    sim.vx = sim.vx * drag + weather.windX * dt * 0.4;
    sim.vz = sim.vz * drag + weather.windZ * dt * 0.4;
    sim.x += sim.vx * dt;
    sim.y += sim.vy * dt;
    sim.z += sim.vz * dt;
    const ground = Math.max(terrainHeight(sim.x, sim.z), 0);
    if (sim.y <= ground + 0.6) return { x: sim.x, y: ground, z: sim.z };
  }
  return null;
}

function handleFlightEvents(events) {
  const plane = state.plane;
  for (const event of events) {
    if (event === 'landing' || event === 'hard-landing') {
      audio.landing(event === 'hard-landing');
      const touch = plane.lastTouchdown;
      const obj = currentObjective(state.mission);
      if (obj && obj.type === 'land' && touch && touch.runwayId === obj.runwayId) {
        const landing = scoreLanding(touch);
        addScore('Landing at ' + runwayById(obj.runwayId).name, landing.total);
        popup('Touchdown! +' + landing.total, '#57d8c9');
        advanceObjective();
        completeLeg(landing);
      } else if (touch) {
        popup('Down at ' + runwayById(touch.runwayId).name + ' — stop to refuel, throttle up to depart', '#ffe9c4');
      }
    } else if (event === 'takeoff') {
      state.serviced = false;
      popup('Airborne again', '#ffe9c4');
    } else if (event === 'bounce') {
      audio.bounce();
      popup('Rough arrival! Hull ' + Math.round(plane.hull) + '%', '#ff8a75');
    } else if (event === 'crash') {
      audio.crash();
      gameOver('Down on the coast',
        'The Ember Coast keeps what it catches. The pilot walks away; the aeroplane will need the boat home.');
    } else if (event === 'ditch') {
      audio.splash();
      gameOver('Ditched in the swell',
        'A gentle ditching, all things considered. The barge crew rows out with tea and a tow rope.');
    } else if (event === 'skim') {
      state.score += SCORE.skimBonus;
      audio.skim();
      popup('Island skim! +' + SCORE.skimBonus, '#57d8c9');
    } else if (event === 'fuel-empty') {
      popup('Tanks dry — glide for a strip!', '#ff8a75');
    } else if (event === 'stall') {
      popup('Stall! Nose down, add power', '#ff8a75');
    }
  }
}

function updateFlying(dt) {
  const plane = state.plane;
  const prev = { x: plane.x, y: plane.y, z: plane.z };
  input.poll();
  const events = updateFlight(plane, input, state.mission.leg.weather, state.time, dt);
  handleFlightEvents(events);
  if (state.mode !== 'flying') return;
  state.mission.elapsed += dt;
  state.totalTime += dt;

  // Ring threading.
  const obj = currentObjective(state.mission);
  if (obj && obj.type === 'ring' && !plane.onGround) {
    const result = checkRingPass(prev, plane, obj);
    if (result && !result.missed) {
      addScore(obj.fuel ? 'Amber fuel ring' : 'Sky ring' +
        (result.centreRatio > 0.72 ? ' (dead centre!)' : ''), result.points);
      if (obj.fuel) {
        plane.fuel = clamp(plane.fuel + SCORE.fuelRingFuel, 0, 100);
        audio.fuelRing();
        popup('Fuel ring! +' + result.points + ' · tanks topped', '#ffb347');
      } else {
        audio.ring(result.centreRatio);
        popup((result.centreRatio > 0.72 ? 'Dead centre! +' : 'Through the ring! +') + result.points, '#ffd23f');
      }
      advanceObjective();
    } else if (result && result.missed && result.offset < obj.radius * 2.4) {
      popup('Missed the ring — circle back', '#ffe9c4');
    }
  }

  updateParcels(dt);

  // Servicing: stopped on any strip refuels and patches the hull.
  if (plane.onGround && plane.speed < 2.5 && plane.groundRunway && !state.serviced) {
    state.serviced = true;
    const objNow = currentObjective(state.mission);
    if (!objNow || objNow.type !== 'land' || objNow.runwayId !== plane.groundRunway.id) {
      plane.fuel = 100;
      plane.hull = clamp(plane.hull + 30, 0, 100);
      popup('Refuelled and patched at ' + plane.groundRunway.name, '#57d8c9');
      audio.fuelRing();
    }
  }

  state.outOfBounds =
    distance2D(plane.x, plane.z, WORLD.centerX, WORLD.centerZ) > WORLD.softRadius;

  if (plane.stalled && state.time - state.stallBeepAt > 0.75) {
    state.stallBeepAt = state.time;
    audio.stallWarn();
  }
  if (plane.hull <= 0 && state.mode === 'flying') {
    gameOver('Down on the coast', 'Too much coast, not enough aeroplane. The mail waits for the next tide.');
  }
}

function updateTitleScenic(dt) {
  // A slow circuit over Port Ember behind the title.
  const plane = state.plane;
  plane.heading += dt * 0.045;
  plane.bank = 0.24;
  plane.pitch = 0.02;
  plane.speed = 46;
  plane.throttle = 0.66;
  plane.x += Math.sin(plane.heading) * plane.speed * dt;
  plane.z += Math.cos(plane.heading) * plane.speed * dt;
  plane.y += (168 - plane.y) * dt * 0.4;
  plane.propAngle += dt * 42;
  if (distance2D(plane.x, plane.z, 0, 300) > 1500) {
    state.plane = makePlane(LEGS[0].start);
    snapCamera(cam, state.plane, state.view);
  }
}

// ---- Rendering ----

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  cam.width = canvas.width;
  cam.height = canvas.height;
  cam.focal = canvas.height * 0.95;
}
window.addEventListener('resize', resize);
resize();

function render() {
  const palette = PALETTES[state.mission.leg.palette];
  state.buttons = [];
  const scaleX = canvas.width / Math.max(1, canvas.clientWidth);
  const scaleY = canvas.height / Math.max(1, canvas.clientHeight);
  state.mouseXpx = (input.mouseClientX || -1) * scaleX;
  state.mouseYpx = (input.mouseClientY || -1) * scaleY;

  followAircraft(cam, state.plane, state.view, state.frozen ? 0 : 1 / 60);

  // Sky and world roll together against the bank; rain, grade and the
  // HUD stay level outside this block.
  ctx.save();
  ctx.translate(cam.width / 2, cam.height / 2);
  ctx.rotate(-state.plane.bank * 0.3);
  ctx.translate(-cam.width / 2, -cam.height / 2);
  drawSky(ctx, cam, palette, state.time, state.lightning);
  drawTerrain(ctx, cam, palette, state.time);
  const obj = currentObjective(state.mission);
  drawRunways(ctx, cam, palette, state.time, obj && obj.type === 'land' ? obj.runwayId : null);
  drawObjects(ctx, cam, palette, {
    plane: state.plane,
    mission: state.mission,
    time: state.time,
    parcels: state.parcels,
    dropReticle: state.mode === 'flying' ? predictDrop() : null,
  });
  drawAircraftShadow(ctx, cam, state.plane);
  if (state.view === 'chase') {
    drawAircraft(ctx, cam, state.plane, palette, state.view, state.time, state.mission.parcelsAboard);
  }
  ctx.restore();

  if (state.view === 'cockpit' && state.mode !== 'title') {
    drawAircraft(ctx, cam, state.plane, palette, state.view, state.time, state.mission.parcelsAboard);
  }
  drawRain(ctx, cam, palette, state.time, state.plane.speed);
  drawGrade(ctx, cam, palette);

  if (state.mode === 'flying' || state.mode === 'paused') drawHud(ctx, cam, palette, state);
  if (state.mode === 'title') drawTitle(ctx, cam, palette, state);
  else if (state.mode === 'help') drawHelp(ctx, cam, palette, state);
  else if (state.mode === 'paused') drawPause(ctx, cam, palette, state);
  else if (state.mode === 'debrief') drawDebrief(ctx, cam, palette, state);
  else if (state.mode === 'victory') drawVictory(ctx, cam, palette, state);
  else if (state.mode === 'gameover') drawGameOver(ctx, cam, palette, state);
}

// ---- Screenshot presets: real renders of real states, held still. ----

function applyShotPreset(name) {
  state.frozen = true;
  if (name === 'cover') {
    state.mission = makeMission(0);
    state.mission.elapsed = 64;
    state.score = 1240;
    state.plane = makePlane({ x: -372, y: 162, z: 18, heading: 1.45, speed: 57, throttle: 0.8 });
    state.plane.bank = 0.42;
    state.plane.pitch = 0.06;
    state.plane.fuel = 82;
    state.plane.hull = 96;
    state.mode = 'flying';
    state.time = 42;
  } else if (name === 'title') {
    state.mission = makeMission(0);
    state.plane = makePlane({ x: -560, y: 175, z: -260, heading: 1.15, speed: 48, throttle: 0.68 });
    state.plane.bank = 0.3;
    state.mode = 'title';
    state.time = 18;
  } else if (name === 'storm') {
    state.mission = makeMission(3);
    state.mission.objectiveIndex = 3; // parcel drop on the mail barge
    state.mission.elapsed = 88;
    state.score = 2860;
    state.view = 'cockpit';
    state.plane = makePlane({ x: -940, y: 120, z: 2400, heading: 1.48, speed: 55, throttle: 0.8 });
    state.plane.bank = 0.3;
    state.plane.pitch = -0.25;
    state.plane.fuel = 58;
    state.plane.hull = 74;
    state.mode = 'flying';
    state.time = 123;
    state.lightning = 0.65;
  } else if (name === 'victory') {
    state.mission = makeMission(4);
    state.mission.objectiveIndex = state.mission.objectives.length;
    state.score = 5480;
    state.bestScore = 5480;
    state.totalTime = 742;
    state.plane = makePlane({ x: -470, y: 150, z: -40, heading: 1.5, speed: 44, throttle: 0.55 });
    state.plane.bank = 0.18;
    state.mode = 'victory';
    state.time = 210;
  } else {
    state.frozen = false;
    return;
  }
  snapCamera(cam, state.plane, state.view);
}

const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) applyShotPreset(shotName);

// ---- Main loop ----

let lastStamp = performance.now();
function frame(stamp) {
  input.flying = state.mode === 'flying';
  const dt = clamp((stamp - lastStamp) / 1000, 0, 0.05);
  lastStamp = stamp;
  for (const action of input.takeQueued()) handleAction(action);
  if (!state.frozen) {
    state.time += dt;
    state.lightning = Math.max(0, state.lightning - dt * 3.2);
    const palette = PALETTES[state.mission.leg.palette];
    if (palette.rain && Math.sin(state.time * 0.83) > 0.997) state.lightning = 0.8;
    if (state.mode === 'flying') updateFlying(dt);
    else if (state.mode === 'title' || state.mode === 'victory' || state.mode === 'gameover') {
      if (state.mode === 'title') updateTitleScenic(dt);
    }
    state.popups = state.popups.filter((p) => state.time - p.at < 2.7);
  }
  audio.update(state.plane, PALETTES[state.mission.leg.palette], state.mode === 'flying');
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for automated play-testing; harmless in the browser.
window.__emberCoast = {
  snapshot() {
    return {
      mode: state.mode,
      view: state.view,
      score: state.score,
      leg: state.mission.legIndex,
      objective: state.mission.objectiveIndex,
      parcelsAboard: state.mission.parcelsAboard,
      plane: {
        x: Math.round(state.plane.x), y: Math.round(state.plane.y), z: Math.round(state.plane.z),
        heading: Number(state.plane.heading.toFixed(3)),
        speed: Math.round(state.plane.speed),
        fuel: Math.round(state.plane.fuel),
        hull: Math.round(state.plane.hull),
        onGround: state.plane.onGround,
        stalled: state.plane.stalled,
      },
    };
  },
  startRun,
  dropParcel,
};

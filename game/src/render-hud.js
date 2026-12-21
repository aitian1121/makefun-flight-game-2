// Instruments lit and legible at a glance: compass ribbon, speed and
// altitude tapes, attitude ball, fuel and hull, a chart of the coast with
// the objective marked, and warnings that shout before they bite.

import {
  clamp, headingDegrees, compassPoint, formatClock, wrapAngle,
} from './config.js';
import { ISLANDS, RUNWAYS } from './world.js';
import { objectiveTarget, objectiveText, currentObjective } from './missions.js';
import { bearingTo, distance2D } from './projection.js';

const PANEL = 'rgba(9,17,34,0.62)';
const PANEL_EDGE = 'rgba(255,220,170,0.4)';

function panel(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r || 12);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

export function drawHud(ctx, cam, palette, state) {
  const { plane, mission } = state;
  drawCompassRibbon(ctx, cam, palette, state);
  drawSortiePanel(ctx, cam, palette, state);
  drawSpeedTape(ctx, cam, palette, plane);
  drawAltitudeTape(ctx, cam, palette, plane);
  drawThrottleAndBars(ctx, cam, palette, plane);
  drawMinimap(ctx, cam, palette, state);
  drawFlightMarker(ctx, cam, palette, plane);
  drawObjectiveArrow(ctx, cam, palette, state);
  drawWarnings(ctx, cam, state);
  drawPopups(ctx, cam, state);
  void mission;
}

function drawCompassRibbon(ctx, cam, palette, state) {
  const w = Math.min(470, cam.width * 0.42);
  const x = cam.width / 2 - w / 2;
  const y = 14;
  const h = 44;
  panel(ctx, x, y, w, h, 12);
  const deg = headingDegrees(state.plane.heading);
  const pxPerDeg = w / 120;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 10);
  ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -75; d <= 75; d += 5) {
    const heading = Math.round((deg + d) / 5) * 5;
    const offset = ((heading - deg + 540) % 360) - 180;
    const tx = cam.width / 2 + offset * pxPerDeg;
    const norm = ((heading % 360) + 360) % 360;
    const major = norm % 45 === 0;
    ctx.strokeStyle = major ? palette.hud : palette.hudDim;
    ctx.lineWidth = major ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(tx, y + h - 8);
    ctx.lineTo(tx, y + h - (major ? 20 : 14));
    ctx.stroke();
    if (norm % 45 === 0) {
      ctx.fillStyle = palette.hud;
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.fillText(compassPoint(norm), tx, y + 19);
    } else if (norm % 30 === 0) {
      ctx.fillStyle = palette.hudDim;
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.fillText(String(norm / 10).padStart(2, '0'), tx, y + 18);
    }
  }
  // Objective bearing diamond on the ribbon.
  const target = objectiveTarget(state.mission, state.time);
  if (target) {
    const bearing = headingDegrees(bearingTo(state.plane.x, state.plane.z, target.x, target.z));
    const offset = clamp(((bearing - deg + 540) % 360) - 180, -58, 58);
    const tx = cam.width / 2 + offset * pxPerDeg;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(tx, y + h - 24);
    ctx.lineTo(tx + 7, y + h - 15);
    ctx.lineTo(tx, y + h - 6);
    ctx.lineTo(tx - 7, y + h - 15);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Heading readout box
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.moveTo(cam.width / 2 - 9, y + h + 1);
  ctx.lineTo(cam.width / 2 + 9, y + h + 1);
  ctx.lineTo(cam.width / 2, y + h + 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(9,17,34,0.85)';
  ctx.beginPath();
  ctx.roundRect(cam.width / 2 - 44, y + h + 10, 88, 26, 8);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.stroke();
  ctx.fillStyle = palette.hud;
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(deg)).padStart(3, '0') + '° ' + compassPoint(deg), cam.width / 2, y + h + 28);
}

function drawSortiePanel(ctx, cam, palette, state) {
  const { mission, plane } = state;
  const w = 330;
  panel(ctx, 16, 14, w, 104, 14);
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.accent;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(mission.leg.name.toUpperCase(), 32, 40);
  ctx.fillStyle = palette.hud;
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText('SCORE ' + state.score.toLocaleString('en-US'), 32, 70);
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = palette.hudDim;
  const cargo = mission.parcelsAboard > 0 ? 'Parcel aboard' : 'Hold empty';
  ctx.fillText(cargo + '   ·   ' + formatClock(mission.elapsed) + '   ·   ' + state.view.toUpperCase() + ' VIEW', 32, 92);
  // Objective banner under the panel
  const target = objectiveTarget(mission, state.time);
  const dist = target ? Math.round(distance2D(plane.x, plane.z, target.x, target.z)) : 0;
  panel(ctx, 16, 128, w, 40, 12);
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.arc(38, 148, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palette.hud;
  ctx.font = '700 15.5px system-ui, sans-serif';
  ctx.fillText(objectiveText(mission), 54, 146);
  ctx.fillStyle = palette.hudDim;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(target ? target.label + ' · ' + dist + ' m' : '', 54, 163);
  void cam;
}

function drawTape(ctx, x, y, w, h, value, step, label, unit, palette, dangerBelow) {
  panel(ctx, x, y, w, h, 12);
  const cy = y + h / 2;
  const pxPerUnit = h / (step * 6);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 10);
  ctx.clip();
  ctx.textAlign = 'center';
  const first = Math.floor((value - step * 3.2) / step) * step;
  for (let v = first; v < value + step * 3.4; v += step) {
    if (v < 0) continue;
    const ty = cy - (v - value) * pxPerUnit;
    const danger = dangerBelow !== null && v < dangerBelow;
    ctx.strokeStyle = danger ? '#ff6a55' : palette.hudDim;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + w - 16, ty);
    ctx.lineTo(x + w - 6, ty);
    ctx.stroke();
    ctx.fillStyle = danger ? '#ff8a75' : palette.hud;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(String(Math.round(v)), x + w / 2 - 7, ty + 4.5);
  }
  ctx.restore();
  // Current value box
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.roundRect(x + 4, cy - 17, w - 8, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#1c2434';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), x + w / 2, cy + 3);
  ctx.font = '800 10px system-ui, sans-serif';
  ctx.fillText(unit, x + w / 2, cy + 14);
  ctx.fillStyle = palette.hud;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText(label, x + w / 2, y - 8);
}

function drawSpeedTape(ctx, cam, palette, plane) {
  const knots = plane.speed * 1.94;
  drawTape(ctx, 22, cam.height / 2 - 160, 74, 264, knots, 20, 'AIRSPEED', 'KT', palette, 47);
}

function drawAltitudeTape(ctx, cam, palette, plane) {
  const feet = Math.max(0, plane.y * 3.28);
  drawTape(ctx, cam.width - 96, cam.height / 2 - 160, 74, 264, feet, 200, 'ALTITUDE', 'FT', palette, null);
  // Vertical speed arrow
  const vy = plane.verticalSpeed;
  const x = cam.width - 59;
  const y = cam.height / 2 + 124; // clear of the minimap below
  panel(ctx, x - 37, y - 15, 74, 32, 9);
  ctx.fillStyle = Math.abs(vy) > 9 ? '#ff8a75' : palette.hud;
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const arrow = vy > 0.6 ? '▲' : vy < -0.6 ? '▼' : '●';
  ctx.fillText(arrow + ' ' + Math.abs(Math.round(vy * 3.28 * 60 / 100) * 100), x, y + 5);
}

function drawThrottleAndBars(ctx, cam, palette, plane) {
  const x = 16;
  const y = cam.height - 148;
  panel(ctx, x, y, 252, 132, 14);
  // Attitude mini-ball
  const ax = x + 52;
  const ay = y + 56;
  const ar = 38;
  ctx.save();
  ctx.beginPath();
  ctx.arc(ax, ay, ar, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(ax, ay);
  ctx.rotate(-plane.bank);
  const pitchPx = plane.pitch * ar * 1.2;
  ctx.fillStyle = '#3d7ab8';
  ctx.fillRect(-ar * 1.6, -ar * 1.6 + pitchPx, ar * 3.2, ar * 1.6);
  ctx.fillStyle = '#8a5f3a';
  ctx.fillRect(-ar * 1.6, pitchPx, ar * 3.2, ar * 1.6);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-ar * 1.6, pitchPx);
  ctx.lineTo(ar * 1.6, pitchPx);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.beginPath();
  ctx.arc(ax, ay, ar, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ax - 24, ay);
  ctx.lineTo(ax - 7, ay);
  ctx.lineTo(ax, ay + 6);
  ctx.lineTo(ax + 7, ay);
  ctx.lineTo(ax + 24, ay);
  ctx.stroke();
  ctx.fillStyle = palette.hudDim;
  ctx.font = '800 10.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', ax, y + 116);

  bar(ctx, x + 108, y + 24, 126, 15, 'THROTTLE', plane.throttle, '#ffd23f', palette);
  bar(ctx, x + 108, y + 58, 126, 15, 'FUEL', plane.fuel / 100,
    plane.fuel < 22 ? '#ff6a55' : '#ffb347', palette);
  bar(ctx, x + 108, y + 92, 126, 15, 'HULL', plane.hull / 100,
    plane.hull < 35 ? '#ff6a55' : '#57d8c9', palette);
}

function bar(ctx, x, y, w, h, label, ratio, color, palette) {
  ctx.fillStyle = palette.hud;
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 4);
  ctx.textAlign = 'right';
  ctx.fillStyle = color;
  ctx.font = '900 11.5px system-ui, sans-serif';
  ctx.fillText(Math.round(clamp(ratio, 0, 1) * 100) + '%', x + w, y - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(6, w * clamp(ratio, 0, 1)), h, 6);
  ctx.fill();
}

function drawMinimap(ctx, cam, palette, state) {
  const size = 196;
  const x = cam.width - size - 16;
  const y = cam.height - size - 16;
  panel(ctx, x, y, size, size, 16);
  const mapX = (wx) => x + ((wx + 1750) / 3500) * size;
  const mapY = (wz) => y + size - ((wz + 950) / 4550) * size;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, size - 6, size - 6, 14);
  ctx.clip();
  ctx.fillStyle = 'rgba(18,64,96,0.85)';
  ctx.fillRect(x, y, size, size);
  for (const island of ISLANDS) {
    const rx = island.r / 3500 * size;
    const ry = island.r / 4550 * size;
    ctx.fillStyle = 'rgba(232,207,154,0.95)'; // beach rim
    ctx.beginPath();
    ctx.ellipse(mapX(island.x), mapY(island.z), rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(93,156,89,0.98)'; // grass body
    ctx.beginPath();
    ctx.ellipse(mapX(island.x), mapY(island.z), rx * 0.88, ry * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(60,122,74,0.98)'; // high ground
    ctx.beginPath();
    ctx.ellipse(mapX(island.x), mapY(island.z), rx * 0.52, ry * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const runway of RUNWAYS) {
    ctx.fillStyle = '#f4ead2';
    ctx.fillRect(mapX(runway.x) - 3, mapY(runway.z) - 1.6, 6, 3.2);
  }
  // Objective marker
  const target = objectiveTarget(state.mission, state.time);
  if (target) {
    const pulse = 5 + Math.sin(state.time * 5) * 1.8;
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(mapX(target.x), mapY(target.z), pulse + 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(mapX(target.x), mapY(target.z), 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,63,0.5)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(mapX(state.plane.x), mapY(state.plane.z));
    ctx.lineTo(mapX(target.x), mapY(target.z));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Aircraft arrow
  ctx.save();
  ctx.translate(mapX(state.plane.x), mapY(state.plane.z));
  ctx.rotate(state.plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#c8452c';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6, 7);
  ctx.lineTo(0, 3.6);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = palette.hud;
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('N ↑', x + 10, y + 20);
  ctx.font = '800 10.5px system-ui, sans-serif';
  ctx.fillStyle = palette.hudDim;
  ctx.fillText('EMBER COAST', x + 10, y + size - 10);
}

function drawFlightMarker(ctx, cam, palette, plane) {
  // Velocity-vector style marker, drifting with pitch and bank.
  const x = cam.width / 2 - Math.sin(plane.bank) * 46;
  const y = cam.height / 2 - plane.pitch * 120 + 26;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,243,214,0.92)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 30, y);
  ctx.lineTo(x - 15, y);
  ctx.moveTo(x + 15, y);
  ctx.lineTo(x + 30, y);
  ctx.moveTo(x, y - 24);
  ctx.lineTo(x, y - 15);
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.arc(x, y, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  void palette;
}

function drawObjectiveArrow(ctx, cam, palette, state) {
  const target = objectiveTarget(state.mission, state.time);
  if (!target) return;
  const bearing = bearingTo(state.plane.x, state.plane.z, target.x, target.z);
  const diff = wrapAngle(bearing - state.plane.heading);
  if (Math.abs(diff) < 0.62) return; // already in view
  const cx = cam.width / 2;
  const cy = cam.height / 2;
  const radius = Math.min(cam.width, cam.height) * 0.34;
  const angle = diff - Math.PI / 2;
  const x = cx + Math.cos(angle) * radius;
  const y = cy + Math.sin(angle) * radius * 0.82;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2);
  ctx.fillStyle = 'rgba(255,210,63,0.92)';
  ctx.strokeStyle = 'rgba(20,26,40,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(13, 12);
  ctx.lineTo(0, 5);
  ctx.lineTo(-13, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = palette.hud;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(target.label.toUpperCase(), x, y + 34);
}

function drawWarnings(ctx, cam, state) {
  const warnings = [];
  if (state.plane.stalled) warnings.push({ text: 'STALL — NOSE DOWN, ADD POWER', color: '#ff5545' });
  else if (state.plane.fuel <= 0) warnings.push({ text: 'ENGINE OUT — GLIDE TO A STRIP', color: '#ff5545' });
  else if (state.plane.fuel < 18) warnings.push({ text: 'LOW FUEL — FIND AN AMBER RING', color: '#ffb347' });
  if (state.outOfBounds) warnings.push({ text: 'EDGE OF THE CHART — TURN BACK', color: '#ffb347' });
  const obj = currentObjective(state.mission);
  if (obj && obj.type === 'land' && !state.plane.onGround) {
    const target = objectiveTarget(state.mission, state.time);
    const dist = distance2D(state.plane.x, state.plane.z, target.x, target.z);
    if (dist < 950) {
      const sink = -state.plane.verticalSpeed;
      const ok = sink < 6.5 && state.plane.speed < 62;
      warnings.push({
        text: ok ? 'ON APPROACH — EASE HER DOWN' : 'TOO FAST / TOO STEEP FOR THE STRIP',
        color: ok ? '#57d8c9' : '#ffb347',
      });
    }
  }
  warnings.slice(0, 2).forEach((warning, i) => {
    const flash = warning.color === '#ff5545' && Math.sin(state.time * 9) > 0.2;
    const y = cam.height * 0.2 + i * 42;
    ctx.font = '900 21px system-ui, sans-serif';
    const tw = ctx.measureText(warning.text).width;
    ctx.fillStyle = flash ? 'rgba(120,16,10,0.78)' : 'rgba(9,17,34,0.66)';
    ctx.beginPath();
    ctx.roundRect(cam.width / 2 - tw / 2 - 18, y - 27, tw + 36, 38, 10);
    ctx.fill();
    ctx.strokeStyle = warning.color;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = warning.color;
    ctx.textAlign = 'center';
    ctx.fillText(warning.text, cam.width / 2, y);
  });
}

function drawPopups(ctx, cam, state) {
  ctx.textAlign = 'center';
  state.popups.forEach((popup, i) => {
    const age = state.time - popup.at;
    if (age > 2.6) return;
    const alpha = age < 0.18 ? age / 0.18 : age > 2 ? (2.6 - age) / 0.6 : 1;
    const y = cam.height * 0.3 + i * 34 - age * 16;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(9,17,34,0.85)';
    ctx.lineWidth = 5;
    ctx.strokeText(popup.text, cam.width / 2, y);
    ctx.fillStyle = popup.color || '#ffd23f';
    ctx.fillText(popup.text, cam.width / 2, y);
    ctx.restore();
  });
}

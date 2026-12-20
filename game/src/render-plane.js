// The aircraft herself: a cream-and-ember mail plane with a scarf-flying
// pilot, drawn as layered vector shapes in chase view, and a proper
// dashboard with lit gauges in cockpit view.

import { clamp, headingDegrees } from './config.js';
import { terrainHeight } from './world.js';
import { project } from './projection.js';

const CREAM = '#f6ecd4';
const CREAM_SHADE = '#dcc9a4';
const EMBER = '#c8452c';
const EMBER_DARK = '#9c3320';
const TEAL = '#1f6f78';

export function drawAircraftShadow(ctx, cam, plane) {
  const ground = Math.max(terrainHeight(plane.x, plane.z), 0);
  const heightAbove = plane.y - ground;
  if (heightAbove > 260) return;
  const p = project(cam, plane.x + 14, ground + 0.4, plane.z + 8, { x: 0, y: 0, scale: 1, depth: 0 });
  if (!p) return;
  const fade = clamp(1 - heightAbove / 260, 0, 0.42);
  const w = 11.4 * p.scale;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.fillStyle = '#0a1c2c';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w * 0.52, w * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w * 0.14, w * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawAircraft(ctx, cam, plane, palette, view, time, parcelsAboard) {
  if (view === 'cockpit') {
    drawCockpit(ctx, cam, plane, palette, time);
    return;
  }
  const p = project(cam, plane.x, plane.y, plane.z, { x: 0, y: 0, scale: 1, depth: 0 });
  if (!p) return;
  const u = p.scale; // pixels per metre at the aircraft
  const shakeX = Math.sin(time * 47) * plane.buffet * 3.2;
  const shakeY = Math.cos(time * 53) * plane.buffet * 2.6;

  ctx.save();
  ctx.translate(p.x + shakeX, p.y + shakeY);
  ctx.rotate(plane.bank * 0.94); // right bank drops the right wing
  ctx.scale(u, u);
  ctx.lineJoin = 'round';

  drawExhaust(ctx, plane, time);
  drawTailplane(ctx);
  drawMainWing(ctx, palette, time);
  drawFuselage(ctx, palette);
  drawCanopyAndPilot(ctx, time);
  drawPropeller(ctx, plane);
  drawGearAndParcel(ctx, parcelsAboard);
  drawNavLights(ctx, palette, time);
  ctx.restore();
}

function drawExhaust(ctx, plane, time) {
  if (!plane.engineOn) return;
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const t = ((time * 2.6 + i / 5) % 1);
    const x = 0.85 + t * 0.7 + Math.sin(time * 9 + i) * 0.08;
    const y = -1.7 + t * 3.4;
    ctx.globalAlpha = 0.16 * (1 - t);
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath();
    ctx.arc(x, y, 0.22 + t * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTailplane(ctx) {
  // Horizontal stabiliser, nearer the camera and lower in frame.
  ctx.fillStyle = CREAM_SHADE;
  ctx.beginPath();
  ctx.moveTo(-2.05, 2.95);
  ctx.lineTo(-0.32, 2.45);
  ctx.lineTo(0.32, 2.45);
  ctx.lineTo(2.05, 2.95);
  ctx.lineTo(1.85, 3.42);
  ctx.lineTo(-1.85, 3.42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = EMBER;
  ctx.beginPath();
  ctx.moveTo(-2.05, 2.95);
  ctx.lineTo(-1.55, 2.82);
  ctx.lineTo(-1.42, 3.42);
  ctx.lineTo(-1.85, 3.42);
  ctx.closePath();
  ctx.moveTo(2.05, 2.95);
  ctx.lineTo(1.55, 2.82);
  ctx.lineTo(1.42, 3.42);
  ctx.lineTo(1.85, 3.42);
  ctx.closePath();
  ctx.fill();
  // Fin rising through the middle, ember with a cream flash.
  ctx.fillStyle = EMBER;
  ctx.beginPath();
  ctx.moveTo(-0.16, 3.1);
  ctx.quadraticCurveTo(-0.2, 1.5, 0.05, 0.95);
  ctx.quadraticCurveTo(0.42, 1.35, 0.3, 3.1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.moveTo(0.02, 1.35);
  ctx.lineTo(0.3, 1.72);
  ctx.lineTo(0.08, 2.05);
  ctx.lineTo(-0.1, 1.68);
  ctx.closePath();
  ctx.fill();
}

function drawMainWing(ctx, palette, time) {
  // One-piece wing with a hint of dihedral and swept, ember-tipped ends.
  const wing = (side) => {
    ctx.beginPath();
    ctx.moveTo(side * 0.55, -1.15);
    ctx.lineTo(side * 5.7, -0.28);
    ctx.quadraticCurveTo(side * 5.95, 0.05, side * 5.62, 0.42);
    ctx.lineTo(side * 0.55, 0.55);
    ctx.closePath();
  };
  ctx.fillStyle = CREAM;
  wing(-1); ctx.fill();
  wing(1); ctx.fill();
  // Shading along the trailing edge and a teal cheatline.
  ctx.fillStyle = CREAM_SHADE;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 0.55, 0.28);
    ctx.lineTo(side * 5.62, 0.42);
    ctx.lineTo(side * 0.55, 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = TEAL;
    ctx.beginPath();
    ctx.moveTo(side * 0.6, -0.72);
    ctx.lineTo(side * 4.35, -0.16);
    ctx.lineTo(side * 4.35, 0.08);
    ctx.lineTo(side * 0.6, -0.42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = CREAM_SHADE;
  }
  // Ember wingtips.
  ctx.fillStyle = EMBER;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 4.85, -0.42);
    ctx.lineTo(side * 5.7, -0.28);
    ctx.quadraticCurveTo(side * 5.95, 0.05, side * 5.62, 0.42);
    ctx.lineTo(side * 4.85, 0.4);
    ctx.closePath();
    ctx.fill();
  }
  // Aileron hinge lines.
  ctx.strokeStyle = 'rgba(120,96,64,0.55)';
  ctx.lineWidth = 0.045;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 3.1, -0.02);
    ctx.lineTo(side * 5.3, 0.3);
    ctx.stroke();
  }
  void palette;
  void time;
}

function drawFuselage(ctx, palette) {
  const body = ctx.createLinearGradient(-0.9, 0, 0.9, 0);
  body.addColorStop(0, CREAM_SHADE);
  body.addColorStop(0.42, CREAM);
  body.addColorStop(0.72, '#fff8e6');
  body.addColorStop(1, CREAM_SHADE);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -3.05);
  ctx.quadraticCurveTo(0.95, -2.5, 0.88, -0.9);
  ctx.quadraticCurveTo(0.8, 1.1, 0.42, 2.7);
  ctx.quadraticCurveTo(0.2, 3.35, 0, 3.4);
  ctx.quadraticCurveTo(-0.2, 3.35, -0.42, 2.7);
  ctx.quadraticCurveTo(-0.8, 1.1, -0.88, -0.9);
  ctx.quadraticCurveTo(-0.95, -2.5, 0, -3.05);
  ctx.closePath();
  ctx.fill();
  // Ember cowling band and teal cheatline down the spine.
  ctx.fillStyle = EMBER;
  ctx.beginPath();
  ctx.moveTo(-0.9, -2.15);
  ctx.quadraticCurveTo(0, -2.45, 0.9, -2.15);
  ctx.lineTo(0.88, -1.55);
  ctx.quadraticCurveTo(0, -1.82, -0.88, -1.55);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = TEAL;
  ctx.fillRect(-0.09, 0.65, 0.18, 2.15);
  // Registration flash on the rear fuselage.
  ctx.fillStyle = EMBER_DARK;
  ctx.font = '700 0.42px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EC·POST', 0, 2.35);
  void palette;
}

function drawCanopyAndPilot(ctx, time) {
  // Glass bubble with sky reflection.
  const glass = ctx.createLinearGradient(0, -1.75, 0, -0.25);
  glass.addColorStop(0, 'rgba(190,230,250,0.92)');
  glass.addColorStop(0.55, 'rgba(90,150,190,0.88)');
  glass.addColorStop(1, 'rgba(40,80,120,0.92)');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -0.95, 0.58, 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = EMBER_DARK;
  ctx.lineWidth = 0.07;
  ctx.stroke();
  // Pilot: helmet, goggles strap, and the famous amber scarf.
  ctx.fillStyle = '#7a4a2c';
  ctx.beginPath();
  ctx.arc(0, -1.08, 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath();
  ctx.arc(0, -0.98, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c3442';
  ctx.fillRect(-0.3, -1.16, 0.6, 0.13);
  const flutter = Math.sin(time * 11) * 0.16;
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(0.12, -0.72);
  ctx.quadraticCurveTo(0.85, -0.35 + flutter, 1.35, 0.35 + flutter * 1.6);
  ctx.quadraticCurveTo(0.75, 0.28 + flutter, 0.18, -0.35);
  ctx.closePath();
  ctx.fill();
  // Glass highlight.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(-0.2, -1.35, 0.16, 0.34, -0.35, 0, Math.PI * 2);
  ctx.fill();
}

function drawPropeller(ctx, plane) {
  const cy = -3.18;
  // Blur disc
  ctx.save();
  ctx.globalAlpha = plane.engineOn ? 0.2 : 0.08;
  ctx.fillStyle = '#e9eef2';
  ctx.beginPath();
  ctx.ellipse(0, cy, 2.35, 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Blades
  ctx.save();
  ctx.translate(0, cy);
  ctx.rotate(plane.propAngle);
  ctx.scale(1, 0.27);
  ctx.fillStyle = 'rgba(52,40,30,0.88)';
  for (const a of [0, Math.PI]) {
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(1.25, 0, 1.25, 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.ellipse(2.28, 0, 0.24, 0.27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  // Spinner
  ctx.fillStyle = EMBER;
  ctx.beginPath();
  ctx.ellipse(0, cy, 0.34, 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-0.1, cy - 0.1, 0.12, 0.09, -0.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawGearAndParcel(ctx, parcelsAboard) {
  ctx.strokeStyle = '#4a4238';
  ctx.lineWidth = 0.11;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 0.65, 0.35);
    ctx.lineTo(side * 1.05, 1.35);
    ctx.stroke();
    // Wheel spat
    ctx.fillStyle = EMBER;
    ctx.beginPath();
    ctx.ellipse(side * 1.08, 1.52, 0.3, 0.52, side * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22262e';
    ctx.beginPath();
    ctx.ellipse(side * 1.08, 1.78, 0.2, 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (parcelsAboard > 0) {
    // The mail crate slung under the belly, ready for the drop.
    ctx.strokeStyle = 'rgba(60,44,28,0.9)';
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.moveTo(-0.3, 0.75);
    ctx.lineTo(-0.34, 1.35);
    ctx.moveTo(0.3, 0.75);
    ctx.lineTo(0.34, 1.35);
    ctx.stroke();
    ctx.fillStyle = '#a8763e';
    ctx.fillRect(-0.42, 1.35, 0.84, 0.62);
    ctx.strokeStyle = '#6e4a24';
    ctx.lineWidth = 0.05;
    ctx.strokeRect(-0.42, 1.35, 0.84, 0.62);
    ctx.beginPath();
    ctx.moveTo(-0.42, 1.66);
    ctx.lineTo(0.42, 1.66);
    ctx.stroke();
  }
}

function drawNavLights(ctx, palette, time) {
  const blink = Math.sin(time * 5.2) > 0.25;
  const lights = [
    { x: -5.78, y: 0.08, color: '#ff4444' },
    { x: 5.78, y: 0.08, color: '#39e07a' },
    { x: 0, y: 3.42, color: '#ffffff' },
  ];
  for (const light of lights) {
    if (palette.ambient > 0.9 && !blink) continue;
    const glow = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, 0.55);
    glow.addColorStop(0, light.color);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = blink ? 0.9 : 0.35;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(light.x, light.y, 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// ---- Cockpit view ----

function drawCockpit(ctx, cam, plane, palette, time) {
  const w = cam.width;
  const h = cam.height;
  const shakeX = Math.sin(time * 47) * plane.buffet * 2.4;
  const shakeY = Math.cos(time * 53) * plane.buffet * 1.8;
  ctx.save();
  ctx.translate(shakeX, shakeY);

  // Nose and propeller ahead.
  const noseY = h * 0.66;
  ctx.fillStyle = EMBER;
  ctx.beginPath();
  ctx.moveTo(w / 2 - w * 0.085, h);
  ctx.quadraticCurveTo(w / 2 - w * 0.055, noseY, w / 2, noseY - h * 0.02);
  ctx.quadraticCurveTo(w / 2 + w * 0.055, noseY, w / 2 + w * 0.085, h);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.globalAlpha = plane.engineOn ? 0.16 : 0.06;
  ctx.fillStyle = '#e9eef2';
  ctx.beginPath();
  ctx.ellipse(w / 2, noseY - h * 0.015, w * 0.19, h * 0.085, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(w / 2, noseY - h * 0.015);
  ctx.rotate(plane.propAngle);
  ctx.scale(1, 0.45);
  ctx.fillStyle = 'rgba(52,40,30,0.75)';
  ctx.beginPath();
  ctx.ellipse(w * 0.1, 0, w * 0.1, h * 0.028, 0, 0, Math.PI * 2);
  ctx.ellipse(-w * 0.1, 0, w * 0.1, h * 0.028, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Windshield frame.
  ctx.strokeStyle = '#2c2c34';
  ctx.lineWidth = Math.max(10, w * 0.014);
  ctx.beginPath();
  ctx.moveTo(w * 0.06, h);
  ctx.quadraticCurveTo(w * 0.1, h * 0.3, w * 0.3, h * 0.06);
  ctx.moveTo(w * 0.94, h);
  ctx.quadraticCurveTo(w * 0.9, h * 0.3, w * 0.7, h * 0.06);
  ctx.moveTo(w * 0.3, h * 0.06);
  ctx.lineTo(w * 0.7, h * 0.06);
  ctx.stroke();
  ctx.lineWidth = Math.max(5, w * 0.006);
  ctx.beginPath();
  ctx.moveTo(w / 2, h * 0.06);
  ctx.lineTo(w / 2, h * 0.2);
  ctx.stroke();

  // Dashboard.
  const dashY = h * 0.8;
  const dash = ctx.createLinearGradient(0, dashY, 0, h);
  dash.addColorStop(0, '#3d3a36');
  dash.addColorStop(1, '#211f1c');
  ctx.fillStyle = dash;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, dashY + h * 0.05);
  ctx.quadraticCurveTo(w / 2, dashY - h * 0.045, w, dashY + h * 0.05);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,140,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, dashY + h * 0.05);
  ctx.quadraticCurveTo(w / 2, dashY - h * 0.045, w, dashY + h * 0.05);
  ctx.stroke();

  const gaugeR = h * 0.062;
  const gaugeY = h * 0.905;
  drawGauge(ctx, w * 0.3, gaugeY, gaugeR, 'KT', plane.speed * 1.94, 170, palette);
  drawAttitudeBall(ctx, w * 0.5, gaugeY, gaugeR * 1.12, plane);
  drawGauge(ctx, w * 0.7, gaugeY, gaugeR, 'FT', Math.max(0, plane.y * 3.28), 2000, palette);
  drawGauge(ctx, w * 0.16, gaugeY, gaugeR * 0.8, 'FUEL', plane.fuel, 100, palette);
  drawCompassBall(ctx, w * 0.84, gaugeY, gaugeR * 0.8, plane, palette);

  // Yoke, turning with the bank.
  ctx.save();
  ctx.translate(w / 2, h * 1.02);
  ctx.rotate(plane.bank * 0.55);
  ctx.strokeStyle = '#17181c';
  ctx.lineWidth = Math.max(9, w * 0.011);
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.105, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function drawGauge(ctx, x, y, r, label, value, max, palette) {
  ctx.fillStyle = '#14161c';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,170,0.75)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = 'rgba(255,240,210,0.8)';
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
    ctx.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(value / max, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.font = '700 ' + Math.round(r * 0.34) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.58);
  ctx.font = '700 ' + Math.round(r * 0.4) + 'px system-ui, sans-serif';
  ctx.fillText(String(Math.round(value)), x, y - r * 0.28);
  void palette;
}

function drawAttitudeBall(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-plane.bank); // the horizon rolls against the bank
  const pitchPx = plane.pitch * r * 1.15;
  ctx.fillStyle = '#3d7ab8';
  ctx.fillRect(-r * 1.5, -r * 1.5 + pitchPx, r * 3, r * 1.5);
  ctx.fillStyle = '#8a5f3a';
  ctx.fillRect(-r * 1.5, pitchPx, r * 3, r * 1.5);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 1.5, pitchPx);
  ctx.lineTo(r * 1.5, pitchPx);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,220,170,0.8)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  // Fixed aircraft symbol
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y);
  ctx.lineTo(x - r * 0.18, y);
  ctx.lineTo(x, y + r * 0.14);
  ctx.lineTo(x + r * 0.18, y);
  ctx.lineTo(x + r * 0.62, y);
  ctx.stroke();
}

function drawCompassBall(ctx, x, y, r, plane, palette) {
  ctx.fillStyle = '#14161c';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,170,0.75)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  const deg = headingDegrees(plane.heading);
  ctx.fillStyle = '#fff3d6';
  ctx.font = '700 ' + Math.round(r * 0.52) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(deg)).padStart(3, '0') + '°', x, y + r * 0.1);
  ctx.font = '700 ' + Math.round(r * 0.3) + 'px system-ui, sans-serif';
  ctx.fillText('HDG', x, y + r * 0.58);
  void palette;
}

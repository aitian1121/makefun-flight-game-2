// Sky, sun, stars, clouds and weather. The palette does the heavy lifting:
// the same coast at dawn, noon, golden hour, storm dusk and lantern night.

import { clamp, wrapAngle } from './config.js';
import { CLOUDS } from './world.js';
import { project } from './projection.js';

const scratch = { x: 0, y: 0, scale: 1, depth: 0 };

export function horizonY(cam) {
  return cam.height / 2 + Math.tan(cam.pitch) * cam.focal;
}

export function drawSky(ctx, cam, palette, time, lightning) {
  const w = cam.width;
  const h = cam.height;
  const hy = clamp(horizonY(cam), -h * 0.4, h * 1.2);
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(hy, 1));
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(0.55, palette.skyMid);
  grad.addColorStop(0.88, palette.skyLow);
  grad.addColorStop(1, palette.horizon);
  ctx.fillStyle = grad;
  // Oversized so the bank roll in main.js never exposes a bare corner.
  ctx.fillRect(-w * 0.5, -h * 0.5, w * 2, h * 2);

  // The far sea, before terrain detail takes over.
  const sea = ctx.createLinearGradient(0, hy, 0, h);
  sea.addColorStop(0, palette.seaShallow);
  sea.addColorStop(0.25, palette.seaDeep);
  sea.addColorStop(1, palette.seaDeep);
  ctx.fillStyle = sea;
  ctx.fillRect(-w * 0.5, hy, w * 2, h - hy + h * 0.5);

  if (palette.stars > 0) drawStars(ctx, cam, palette, time);
  drawSun(ctx, cam, palette, hy);
  drawClouds(ctx, cam, palette, time);

  if (lightning > 0) {
    ctx.fillStyle = 'rgba(230,238,255,' + (lightning * 0.35).toFixed(3) + ')';
    ctx.fillRect(-w * 0.5, -h * 0.5, w * 2, h * 2);
  }
}

function drawStars(ctx, cam, palette, time) {
  ctx.save();
  for (let i = 0; i < 170; i++) {
    // Fixed star field in heading space so turning sweeps the sky.
    const az = ((i * 137.5) % 360) * (Math.PI / 180);
    const el = ((i * 89.3) % 100) / 100;
    const diff = wrapAngle(az - cam.heading);
    if (Math.abs(diff) > 1.25) continue;
    const x = cam.width / 2 + Math.tan(diff) * cam.focal;
    const y = horizonY(cam) - el * cam.height * 0.62 - 12;
    if (y < 0) continue;
    const twinkle = 0.55 + 0.45 * Math.sin(time * 2.2 + i * 1.7);
    ctx.globalAlpha = palette.stars * twinkle * (1 - el * 0.35);
    ctx.fillStyle = '#ffffff';
    const r = i % 9 === 0 ? 1.9 : 1.1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSun(ctx, cam, palette, hy) {
  const diff = wrapAngle(palette.sunAzimuth - cam.heading);
  if (Math.abs(diff) > 1.5) return;
  const x = cam.width / 2 + Math.tan(diff) * cam.focal;
  const y = hy - palette.sunHeight * cam.height * 0.85;
  const radius = palette.id === 'night' ? 30 : 42;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 6.5);
  glow.addColorStop(0, palette.sunGlow);
  glow.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius * 6.5, y - radius * 6.5, radius * 13, radius * 13);
  ctx.fillStyle = palette.sun;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  if (palette.id === 'night') {
    // A crescent bite for the moon.
    ctx.fillStyle = palette.skyMid;
    ctx.beginPath();
    ctx.arc(x + radius * 0.45, y - radius * 0.28, radius * 0.86, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawClouds(ctx, cam, palette, time) {
  const visible = [];
  for (const cloud of CLOUDS) {
    const driftX = ((cloud.x + time * cloud.drift + 2600) % 5200) - 2600;
    const p = project(cam, driftX, cloud.y, cloud.z, { x: 0, y: 0, scale: 1, depth: 0 });
    if (!p || p.depth > 4200) continue;
    if (p.x < -420 || p.x > cam.width + 420 || p.y < -220 || p.y > cam.height) continue;
    visible.push({ cloud, x: p.x, y: p.y, scale: p.scale, depth: p.depth });
  }
  visible.sort((a, b) => b.depth - a.depth);
  for (const item of visible) {
    const { cloud } = item;
    const w = cloud.size * item.scale;
    if (w < 14) continue;
    const fade = clamp(1.25 - item.depth / 3600, 0.18, 0.95);
    ctx.save();
    ctx.globalAlpha = fade;
    for (let i = 0; i < cloud.puffs; i++) {
      const t = cloud.puffs === 1 ? 0.5 : i / (cloud.puffs - 1);
      const px = item.x + (t - 0.5) * w * 0.92;
      const py = item.y + Math.sin(t * Math.PI) * -w * 0.1 + (i % 2) * w * 0.035;
      const rx = w * (0.2 + 0.16 * Math.sin(t * Math.PI));
      const ry = rx * 0.42;
      ctx.globalAlpha = fade * 0.5;
      ctx.fillStyle = palette.cloudShade;
      ctx.beginPath();
      ctx.ellipse(px, py + ry * 0.38, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = fade;
      ctx.fillStyle = palette.cloud;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// Rain streaks and sea spray for the storm leg, drawn over the world.
export function drawRain(ctx, cam, palette, time, speed) {
  if (!palette.rain) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(205,225,245,0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  const slant = 9 + speed * 0.12;
  for (let i = 0; i < 150; i++) {
    const seedX = (i * 173.3) % cam.width;
    const fall = ((i * 97.7 + time * 980) % (cam.height + 60)) - 30;
    ctx.moveTo(seedX, fall);
    ctx.lineTo(seedX - slant, fall + 22);
  }
  ctx.stroke();
  ctx.restore();
}

// Soft vignette plus a warm grade; cheap, and it makes screenshots sing.
export function drawGrade(ctx, cam, palette) {
  const w = cam.width;
  const h = cam.height;
  const grad = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.98);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, palette.id === 'night' ? 'rgba(2,6,20,0.42)' : 'rgba(20,16,40,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

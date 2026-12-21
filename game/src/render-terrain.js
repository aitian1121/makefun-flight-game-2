// The coast rendered as a projected heightfield: sea, beaches, grass,
// rock and summit in one painter's-algorithm sweep, then airstrips with
// lit edges, houses, trees, lighthouses, boats, sky-lantern rings and the
// mail barge, all sorted far to near.

import { clamp, mixColor, shadeColor } from './config.js';
import { cellHash } from './random.js';
import { terrainHeight, RUNWAYS, PROPS, bargePosition } from './world.js';
import { project } from './projection.js';

const ROW_DISTANCES = [];
for (let d = 30; d < 3500; d *= 1.065) ROW_DISTANCES.push(d);
const COL_FRACTIONS = [];
for (let i = 0; i <= 52; i++) COL_FRACTIONS.push(-1.55 + (i / 52) * 3.1);

function fogMix(palette, color, depth) {
  const t = clamp(depth / palette.fogFar, 0, 1);
  return t < 0.02 ? color : mixColor(color, palette.horizon, Math.pow(t, 1.5) * 0.62);
}

function baseGroundColor(palette, h) {
  if (h < 0.6) {
    const shallow = clamp(1 + h / 9, 0, 1);
    return mixColor(palette.seaDeep, palette.seaShallow, shallow * 0.75);
  }
  let base;
  if (h < 3.4) base = palette.sand;
  else if (h < 34) base = mixColor(palette.grassLow, palette.grassHigh, h / 34);
  else if (h < 82) base = mixColor(palette.grassHigh, palette.rock, (h - 34) / 48);
  else base = mixColor(palette.rock, palette.peak, clamp((h - 82) / 55, 0, 1));
  return shadeColor(base, palette.ambient + (1 - palette.ambient) * 0.55);
}

// Colour lookup by height band and fog band, built once per palette:
// thousands of quads a frame then cost one array read each.
const lutCache = new Map();
function terrainLut(palette) {
  let lut = lutCache.get(palette.id);
  if (lut) return lut;
  const heightBands = 384; // h from -16 to 176 in half-metre steps
  const fogBands = 48;
  const table = new Array(heightBands * fogBands);
  for (let hi = 0; hi < heightBands; hi++) {
    const base = baseGroundColor(palette, -16 + hi * 0.5);
    for (let fi = 0; fi < fogBands; fi++) {
      const t = Math.pow(fi / (fogBands - 1), 1.5) * 0.62;
      table[hi * fogBands + fi] = t < 0.02 ? base : mixColor(base, palette.horizon, t);
    }
  }
  const rock = new Array(fogBands);
  const sparkle = new Array(fogBands);
  for (let fi = 0; fi < fogBands; fi++) {
    const t = Math.pow(fi / (fogBands - 1), 1.5) * 0.62;
    rock[fi] = mixColor(shadeColor(palette.rock, palette.ambient), palette.horizon, t);
    sparkle[fi] = mixColor(mixColor(palette.seaShallow, '#ffe2b0', 0.22), palette.horizon, t);
  }
  lut = { table, rock, sparkle, fogBands };
  lutCache.set(palette.id, lut);
  return lut;
}

function groundColor(palette, lut, h, slope, x, z, time, depth) {
  const fi = clamp(Math.round((depth / palette.fogFar) * (lut.fogBands - 1)), 0, lut.fogBands - 1);
  if (h < 0.6) {
    const glitter = Math.sin((x + z) * 0.045 + time * 1.6) * cellHash(x * 2.1, z * 2.1);
    if (!palette.rain && glitter > 0.88 && depth < 1500) return lut.sparkle[fi];
    // Open sea is one colour by fog alone; only the shallows lighten,
    // so the seabed never draws contour stripes across the water.
    const seaH = Math.max(h, -4.5);
    const seaHi = clamp(Math.round((seaH + 16) * 2), 0, 383);
    return lut.table[seaHi * lut.fogBands + fi];
  }
  if (slope > 0.62 && h > 6) {
    return lut.rock[fi];
  }
  // A whisper of dither breaks height contours into meadow texture.
  const dither = Math.round((cellHash(x, z) - 0.5) * 17);
  const hi = clamp(Math.round((h + 16) * 2) + dither, 0, 383);
  return lut.table[hi * lut.fogBands + fi];
}

export function drawTerrain(ctx, cam, palette, time) {
  const lut = terrainLut(palette);
  const fx = Math.sin(cam.heading);
  const fz = Math.cos(cam.heading);
  const rx = Math.cos(cam.heading);
  const rz = -Math.sin(cam.heading);
  const rows = ROW_DISTANCES.length;
  const cols = COL_FRACTIONS.length;
  const verts = new Array(rows);
  for (let i = 0; i < rows; i++) {
    const d = ROW_DISTANCES[i];
    verts[i] = new Array(cols);
    for (let j = 0; j < cols; j++) {
      const lateral = COL_FRACTIONS[j] * d;
      const x = cam.x + fx * d + rx * lateral;
      const z = cam.z + fz * d + rz * lateral;
      const h = terrainHeight(x, z);
      const p = project(cam, x, Math.max(h, 0), z, { x: 0, y: 0, scale: 1, depth: 0 });
      verts[i][j] = p ? { sx: p.x, sy: p.y, depth: p.depth, h, x, z } : null;
    }
  }
  // Far rows first so nearer ground paints over them.
  for (let i = rows - 2; i >= 0; i--) {
    for (let j = 0; j < cols - 1; j++) {
      const a = verts[i][j];
      const b = verts[i][j + 1];
      const c = verts[i + 1][j + 1];
      const d = verts[i + 1][j];
      if (!a || !b || !c || !d) continue;
      if (a.sx < -260 && b.sx < -260 && c.sx < -260 && d.sx < -260) continue;
      if (a.sx > cam.width + 260 && b.sx > cam.width + 260) continue;
      const hAvg = (a.h + b.h + c.h + d.h) / 4;
      const slope = Math.abs(c.h - a.h) / Math.max(8, ROW_DISTANCES[i + 1] - ROW_DISTANCES[i]);
      const depth = (a.depth + c.depth) / 2;
      ctx.fillStyle = groundColor(palette, lut, hAvg, slope, a.x, a.z, time, depth);
      ctx.beginPath();
      // Vertices nudged a hair outward so antialiasing leaves no seams.
      ctx.moveTo(a.sx - 0.6, a.sy + 0.6);
      ctx.lineTo(b.sx + 0.6, b.sy + 0.6);
      ctx.lineTo(c.sx + 0.6, c.sy - 0.6);
      ctx.lineTo(d.sx - 0.6, d.sy - 0.6);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function projectPoint(cam, x, y, z) {
  return project(cam, x, y, z, { x: 0, y: 0, scale: 1, depth: 0 });
}

export function drawRunways(ctx, cam, palette, time, activeRunwayId) {
  for (const runway of RUNWAYS) {
    const fx = Math.sin(runway.heading);
    const fz = Math.cos(runway.heading);
    const rx = Math.cos(runway.heading);
    const rz = -Math.sin(runway.heading);
    const hl = runway.length / 2;
    const hw = runway.width / 2;
    const corner = (along, across) => projectPoint(
      cam,
      runway.x + fx * along + rx * across,
      runway.shelf + 0.25,
      runway.z + fz * along + rz * across,
    );
    const corners = [corner(-hl, -hw), corner(hl, -hw), corner(hl, hw), corner(-hl, hw)];
    if (corners.some((c) => !c)) continue;
    if (corners[0].depth > 3400) continue;
    const active = runway.id === activeRunwayId;

    ctx.beginPath();
    corners.forEach((c, i) => (i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y)));
    ctx.closePath();
    ctx.fillStyle = fogMix(palette, active ? '#454b57' : '#3c414b', corners[0].depth);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245,240,225,0.85)';
    ctx.lineWidth = Math.max(1, corners[0].scale * 0.55);
    ctx.stroke();

    // Centreline dashes and threshold bars.
    ctx.strokeStyle = 'rgba(255,250,235,0.92)';
    for (let along = -hl + 18; along < hl - 10; along += 30) {
      const p1 = corner(along, 0);
      const p2 = corner(along + 15, 0);
      if (!p1 || !p2) continue;
      ctx.lineWidth = Math.max(1, p1.scale * 0.8);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    for (const end of [-hl + 7, hl - 7]) {
      for (let across = -hw + 4; across < hw - 2; across += 6) {
        const p1 = corner(end - 5, across);
        const p2 = corner(end + 5, across);
        if (!p1 || !p2) continue;
        ctx.lineWidth = Math.max(1, p1.scale * 1.1);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    }

    // Edge lights: amber lanterns, brighter and pulsing on the active strip.
    const pulse = 0.72 + 0.28 * Math.sin(time * 4.2);
    for (let along = -hl; along <= hl; along += 30) {
      for (const side of [-hw - 1.6, hw + 1.6]) {
        const p = corner(along, side);
        if (!p || p.depth > 2600) continue;
        const r = clamp(p.scale * 0.85, 1.1, 5.5);
        ctx.fillStyle = active
          ? 'rgba(255,190,80,' + pulse.toFixed(2) + ')'
          : 'rgba(255,205,130,0.55)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    drawHangar(ctx, cam, palette, runway, fx, fz, rx, rz);
    drawWindsock(ctx, cam, runway, fx, fz, rx, rz, time);
  }
}

function drawHangar(ctx, cam, palette, runway, fx, fz, rx, rz) {
  const bx = runway.x + rx * (runway.width / 2 + 26) - fx * runway.length * 0.22;
  const bz = runway.z + rz * (runway.width / 2 + 26) - fz * runway.length * 0.22;
  const base = projectPoint(cam, bx, runway.shelf, bz);
  if (!base || base.depth > 2400) return;
  const w = 34 * base.scale;
  const h = 15 * base.scale;
  if (w < 4) return;
  ctx.fillStyle = shadeColor('#8a4f3a', palette.ambient);
  ctx.beginPath();
  ctx.moveTo(base.x - w / 2, base.y);
  ctx.lineTo(base.x - w / 2, base.y - h * 0.55);
  ctx.quadraticCurveTo(base.x, base.y - h * 1.25, base.x + w / 2, base.y - h * 0.55);
  ctx.lineTo(base.x + w / 2, base.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shadeColor('#5d3a2c', palette.ambient);
  ctx.fillRect(base.x - w * 0.3, base.y - h * 0.62, w * 0.6, h * 0.62);
  if (palette.ambient < 0.85) {
    ctx.fillStyle = 'rgba(255,200,110,0.9)';
    ctx.fillRect(base.x - w * 0.06, base.y - h * 0.4, w * 0.12, h * 0.18);
  }
}

function drawWindsock(ctx, cam, runway, fx, fz, rx, rz, time) {
  const bx = runway.x - rx * (runway.width / 2 + 9) + fx * runway.length * 0.3;
  const bz = runway.z - rz * (runway.width / 2 + 9) + fz * runway.length * 0.3;
  const base = projectPoint(cam, bx, runway.shelf, bz);
  const top = projectPoint(cam, bx, runway.shelf + 11, bz);
  if (!base || !top || base.depth > 1600) return;
  ctx.strokeStyle = 'rgba(240,240,240,0.9)';
  ctx.lineWidth = Math.max(1, base.scale * 0.3);
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(top.x, top.y);
  ctx.stroke();
  const flutter = Math.sin(time * 6 + runway.x) * 0.18;
  const len = 9 * top.scale;
  ctx.fillStyle = '#ff7a2f';
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(top.x + len, top.y + len * (0.12 + flutter));
  ctx.lineTo(top.x, top.y + len * 0.34);
  ctx.closePath();
  ctx.fill();
}

// ---- Props, rings, barge, parcels, birds: one depth-sorted pass. ----

export function drawObjects(ctx, cam, palette, state) {
  const items = [];
  for (const prop of PROPS) {
    const dx = prop.x - cam.x;
    const dz = prop.z - cam.z;
    const distSq = dx * dx + dz * dz;
    if (distSq > 2000 * 2000) continue;
    const p = projectPoint(cam, prop.x, prop.y, prop.z);
    if (!p || p.depth < 30) continue; // nothing looms right at the lens
    if (p.x < -140 || p.x > cam.width + 140 || p.y < -160 || p.y > cam.height + 80) continue;
    items.push({ kind: prop.kind, prop, p, depth: p.depth });
  }
  state.mission.objectives.forEach((obj, index) => {
    if (obj.done || index < state.mission.objectiveIndex) return;
    if (obj.type === 'ring') {
      const p = projectPoint(cam, obj.x, obj.y, obj.z);
      if (p) items.push({ kind: 'ring', obj, index, p, depth: p.depth });
    } else if (obj.type === 'parcel' && index === state.mission.objectiveIndex) {
      const b = bargePosition(obj.anchor, state.time);
      const p = projectPoint(cam, b.x, 4, b.z);
      if (p) items.push({ kind: 'barge', obj, barge: b, p, depth: p.depth });
    }
  });
  for (const parcel of state.parcels) {
    const p = projectPoint(cam, parcel.x, parcel.y, parcel.z);
    if (p) items.push({ kind: 'parcel', parcel, p, depth: p.depth });
  }
  items.sort((a, b) => b.depth - a.depth);
  for (const item of items) {
    if (item.kind === 'tree') drawTree(ctx, palette, item);
    else if (item.kind === 'house') drawHouse(ctx, palette, item, state.time);
    else if (item.kind === 'lighthouse') drawLighthouse(ctx, palette, item, state.time);
    else if (item.kind === 'buoy') drawBuoy(ctx, palette, item, state.time);
    else if (item.kind === 'boat') drawBoat(ctx, palette, item, state.time);
    else if (item.kind === 'ring') drawRing(ctx, cam, palette, item, state);
    else if (item.kind === 'barge') drawBarge(ctx, cam, palette, item, state.time, state.plane);
    else if (item.kind === 'parcel') drawParcel(ctx, item);
  }
  drawBirds(ctx, cam, state.time);
  if (state.dropReticle) drawDropReticle(ctx, cam, state.dropReticle, state.time);
}

function drawTree(ctx, palette, item) {
  const { p, prop } = item;
  const h = prop.size * p.scale;
  if (h < 5) return;
  const w = h * 0.52;
  ctx.fillStyle = shadeColor('#5d4630', palette.ambient);
  ctx.fillRect(p.x - w * 0.06, p.y - h * 0.24, w * 0.12, h * 0.24);
  const greens = ['#2e6b3e', '#3a7d46', '#27603a', '#478a4a'];
  ctx.fillStyle = shadeColor(greens[Math.floor(prop.tone * 4) % 4], palette.ambient + 0.08);
  for (let tier = 0; tier < 3; tier++) {
    const tw = w * (1 - tier * 0.26);
    const baseY = p.y - h * (0.18 + tier * 0.27);
    ctx.beginPath();
    ctx.moveTo(p.x - tw / 2, baseY);
    ctx.lineTo(p.x, baseY - h * 0.42);
    ctx.lineTo(p.x + tw / 2, baseY);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHouse(ctx, palette, item, time) {
  const { p, prop } = item;
  const w = prop.size * p.scale;
  if (w < 3) return;
  const h = w * 0.62;
  const walls = ['#f2e3c2', '#e8d3ae', '#dfe8ee', '#f0cfc0'];
  const roofs = ['#b5523c', '#8a4a3a', '#5d6e7e', '#a03d34'];
  ctx.fillStyle = shadeColor(walls[Math.floor(prop.tone * 4) % 4], palette.ambient + 0.05);
  ctx.fillRect(p.x - w / 2, p.y - h, w, h);
  ctx.fillStyle = shadeColor(roofs[Math.floor(prop.roof * 4) % 4], palette.ambient);
  ctx.beginPath();
  ctx.moveTo(p.x - w * 0.58, p.y - h);
  ctx.lineTo(p.x, p.y - h - w * 0.42);
  ctx.lineTo(p.x + w * 0.58, p.y - h);
  ctx.closePath();
  ctx.fill();
  const lit = palette.ambient < 0.88;
  ctx.fillStyle = lit ? 'rgba(255,205,110,0.95)' : 'rgba(70,90,110,0.85)';
  const winW = Math.max(1.4, w * 0.16);
  ctx.fillRect(p.x - w * 0.32, p.y - h * 0.68, winW, winW * 1.15);
  ctx.fillRect(p.x + w * 0.16, p.y - h * 0.68, winW, winW * 1.15);
  if (lit && w > 16) {
    ctx.fillStyle = 'rgba(255,190,90,0.16)';
    ctx.beginPath();
    ctx.arc(p.x, p.y - h * 0.5, w * 0.75, 0, Math.PI * 2);
    ctx.fill();
  }
  void time;
}

function drawLighthouse(ctx, palette, item, time) {
  const { p, prop } = item;
  const h = prop.size * p.scale;
  if (h < 5) return;
  const w = h * 0.24;
  // Rotating beam after dusk.
  if (palette.ambient < 0.88) {
    const angle = time * 0.55 + prop.tone * 6;
    const beamLen = h * 7;
    ctx.save();
    ctx.globalAlpha = 0.16 + 0.08 * Math.sin(time * 2);
    ctx.fillStyle = '#ffe9b0';
    for (const dir of [0, Math.PI]) {
      const a = angle + dir;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - h);
      ctx.lineTo(p.x + Math.cos(a) * beamLen, p.y - h + Math.sin(a) * beamLen * 0.24 - h * 0.35);
      ctx.lineTo(p.x + Math.cos(a) * beamLen, p.y - h + Math.sin(a) * beamLen * 0.24 + h * 0.35);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  for (let band = 0; band < 4; band++) {
    const t0 = band / 4;
    const t1 = (band + 1) / 4;
    const w0 = w * (1 - t0 * 0.45);
    const w1 = w * (1 - t1 * 0.45);
    ctx.fillStyle = shadeColor(band % 2 ? '#c33d31' : '#f4efe2', palette.ambient + 0.06);
    ctx.beginPath();
    ctx.moveTo(p.x - w0 / 2, p.y - h * t0);
    ctx.lineTo(p.x + w0 / 2, p.y - h * t0);
    ctx.lineTo(p.x + w1 / 2, p.y - h * t1);
    ctx.lineTo(p.x - w1 / 2, p.y - h * t1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#2c3442';
  ctx.fillRect(p.x - w * 0.34, p.y - h - h * 0.1, w * 0.68, h * 0.1);
  const lampGlow = ctx.createRadialGradient(p.x, p.y - h * 1.02, 0, p.x, p.y - h * 1.02, h * 0.85);
  lampGlow.addColorStop(0, 'rgba(255,232,160,0.85)');
  lampGlow.addColorStop(1, 'rgba(255,232,160,0)');
  ctx.fillStyle = lampGlow;
  ctx.beginPath();
  ctx.arc(p.x, p.y - h * 1.02, h * 0.85, 0, Math.PI * 2);
  ctx.fill();
}

function drawBuoy(ctx, palette, item, time) {
  const { p, prop } = item;
  const s = prop.size * p.scale;
  if (s < 2) return;
  const bob = Math.sin(time * 1.8 + prop.x) * s * 0.08;
  ctx.fillStyle = shadeColor('#d8542e', palette.ambient + 0.05);
  ctx.beginPath();
  ctx.moveTo(p.x - s * 0.4, p.y + bob);
  ctx.lineTo(p.x, p.y - s + bob);
  ctx.lineTo(p.x + s * 0.4, p.y + bob);
  ctx.closePath();
  ctx.fill();
  if (Math.sin(time * 2.4 + prop.z) > 0.55) {
    ctx.fillStyle = 'rgba(255,220,130,0.95)';
    ctx.beginPath();
    ctx.arc(p.x, p.y - s + bob, Math.max(1.4, s * 0.16), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBoat(ctx, palette, item, time) {
  const { p, prop } = item;
  const w = prop.size * p.scale;
  if (w < 3) return;
  const bob = Math.sin(time * 1.4 + prop.x * 0.01) * w * 0.03;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + w * 0.06, w * 0.62, w * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shadeColor('#7a4a34', palette.ambient + 0.04);
  ctx.beginPath();
  ctx.moveTo(p.x - w / 2, p.y - w * 0.16 + bob);
  ctx.lineTo(p.x + w / 2, p.y - w * 0.16 + bob);
  ctx.lineTo(p.x + w * 0.36, p.y + bob);
  ctx.lineTo(p.x - w * 0.36, p.y + bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = shadeColor('#4a3828', palette.ambient);
  ctx.lineWidth = Math.max(1, w * 0.035);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - w * 0.16 + bob);
  ctx.lineTo(p.x, p.y - w * 0.95 + bob);
  ctx.stroke();
  ctx.fillStyle = shadeColor('#f4ead2', palette.ambient + 0.05);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - w * 0.92 + bob);
  ctx.lineTo(p.x, p.y - w * 0.2 + bob);
  ctx.lineTo(p.x + w * 0.34, p.y - w * 0.2 + bob);
  ctx.closePath();
  ctx.fill();
  if (palette.ambient < 0.88) {
    ctx.fillStyle = 'rgba(255,205,110,0.95)';
    ctx.beginPath();
    ctx.arc(p.x - w * 0.3, p.y - w * 0.3 + bob, Math.max(1.3, w * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRing(ctx, cam, palette, item, state) {
  const { obj, index } = item;
  const isCurrent = index === state.mission.objectiveIndex;
  const rx = Math.cos(obj.heading);
  const rz = -Math.sin(obj.heading);
  const points = [];
  const segments = 44;
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const x = obj.x + rx * Math.cos(a) * obj.radius;
    const y = obj.y + Math.sin(a) * obj.radius;
    const z = obj.z + rz * Math.cos(a) * obj.radius;
    points.push(projectPoint(cam, x, y, z));
  }
  if (points.some((p) => !p)) return;
  const centre = item.p;
  const pulse = isCurrent ? 0.82 + 0.18 * Math.sin(state.time * 4.6) : 0.5;
  const main = obj.fuel ? '#ffb347' : isCurrent ? '#ffd23f' : '#57d8c9';

  // Light pillar so the ring can be found across the bay.
  if (isCurrent) {
    const foot = projectPoint(cam, obj.x, Math.max(terrainHeight(obj.x, obj.z), 0), obj.z);
    if (foot) {
      const grad = ctx.createLinearGradient(0, centre.y, 0, foot.y);
      grad.addColorStop(0, 'rgba(255,210,90,0.34)');
      grad.addColorStop(1, 'rgba(255,210,90,0)');
      ctx.fillStyle = grad;
      const halfW = Math.max(2, centre.scale * 1.6);
      ctx.fillRect(centre.x - halfW, centre.y, halfW * 2, foot.y - centre.y);
    }
  }

  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = obj.fuel ? 'rgba(255,179,71,0.10)' : isCurrent ? 'rgba(255,210,63,0.10)' : 'rgba(87,216,201,0.06)';
  ctx.fill();
  ctx.strokeStyle = main;
  ctx.globalAlpha = pulse;
  ctx.lineWidth = clamp(centre.scale * (isCurrent ? 1.15 : 0.7), 1.6, 13);
  ctx.shadowColor = main;
  ctx.shadowBlur = isCurrent ? 18 : 7;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;

  // Paper lanterns strung around the rim — the coast's signature.
  for (let i = 0; i < 8; i++) {
    const p = points[Math.floor((i / 8) * segments)];
    const r = clamp(centre.scale * 1.05, 1.6, 8);
    ctx.fillStyle = i % 2 ? '#ff8a5c' : '#ffe3a3';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 0.82, r, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Chevrons pointing through the ring for the current objective.
  if (isCurrent && centre.scale > 0.12) {
    ctx.fillStyle = 'rgba(255,240,200,0.92)';
    const s = clamp(centre.scale * 3.4, 5, 30);
    for (const offset of [-0.45, 0, 0.45]) {
      const cxp = centre.x;
      const cyp = centre.y + offset * obj.radius * centre.scale * 0.9;
      ctx.beginPath();
      ctx.moveTo(cxp - s * 0.7, cyp - s * 0.42);
      ctx.lineTo(cxp, cyp + s * 0.3);
      ctx.lineTo(cxp + s * 0.7, cyp - s * 0.42);
      ctx.lineTo(cxp + s * 0.7, cyp - s * 0.05);
      ctx.lineTo(cxp, cyp + s * 0.66);
      ctx.lineTo(cxp - s * 0.7, cyp - s * 0.05);
      ctx.closePath();
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(state.time * 5 - offset * 4);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  if (isCurrent && centre.depth < 1500) {
    ctx.font = '700 ' + clamp(centre.scale * 4.6, 11, 21) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,18,34,0.55)';
    const label = obj.fuel ? 'FUEL' : Math.round(state.plane ? Math.hypot(state.plane.x - obj.x, state.plane.z - obj.z) : centre.depth) + ' m';
    const tw = ctx.measureText(label).width;
    ctx.fillRect(centre.x - tw / 2 - 7, centre.y - obj.radius * centre.scale - 30, tw + 14, 22);
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(label, centre.x, centre.y - obj.radius * centre.scale - 14);
  }
  void palette;
}

function drawBarge(ctx, cam, palette, item, time, plane) {
  const { p, barge } = item;
  const w = 46 * p.scale;
  if (w < 4) return;
  const bob = Math.sin(time * 1.3) * w * 0.012;
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + w * 0.05, w * 0.66, w * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Deck
  ctx.fillStyle = shadeColor('#6e4a33', palette.ambient + 0.05);
  ctx.beginPath();
  ctx.moveTo(p.x - w / 2, p.y - w * 0.1 + bob);
  ctx.lineTo(p.x + w / 2, p.y - w * 0.1 + bob);
  ctx.lineTo(p.x + w * 0.42, p.y + w * 0.05 + bob);
  ctx.lineTo(p.x - w * 0.42, p.y + w * 0.05 + bob);
  ctx.closePath();
  ctx.fill();
  // Target circles painted on the deck.
  const rings = [
    [0.3, '#e8e2d2'], [0.21, '#c33d31'], [0.12, '#e8e2d2'], [0.055, '#c33d31'],
  ];
  for (const [r, color] of rings) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - w * 0.1 + bob, w * r, w * r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Crates and a signal mast with a pennant.
  ctx.fillStyle = shadeColor('#a8763e', palette.ambient);
  ctx.fillRect(p.x - w * 0.46, p.y - w * 0.24 + bob, w * 0.13, w * 0.14);
  ctx.fillRect(p.x + w * 0.34, p.y - w * 0.22 + bob, w * 0.11, w * 0.12);
  ctx.strokeStyle = '#3a2c20';
  ctx.lineWidth = Math.max(1, w * 0.02);
  ctx.beginPath();
  ctx.moveTo(p.x + w * 0.44, p.y - w * 0.1 + bob);
  ctx.lineTo(p.x + w * 0.44, p.y - w * 0.52 + bob);
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.moveTo(p.x + w * 0.44, p.y - w * 0.52 + bob);
  ctx.lineTo(p.x + w * 0.44 + w * 0.16, p.y - w * 0.46 + bob + Math.sin(time * 7) * 2);
  ctx.lineTo(p.x + w * 0.44, p.y - w * 0.4 + bob);
  ctx.closePath();
  ctx.fill();
  if (p.depth < 1500) {
    ctx.font = '700 ' + clamp(p.scale * 4.6, 11, 20) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,18,34,0.55)';
    const label = 'MAIL BARGE · ' + Math.round(plane ? Math.hypot(plane.x - barge.x, plane.z - barge.z) : p.depth) + ' m';
    const tw = ctx.measureText(label).width;
    ctx.fillRect(p.x - tw / 2 - 7, p.y - w * 0.52 - 34, tw + 14, 22);
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(label, p.x, p.y - w * 0.52 - 18);
  }
  void cam;
  void barge;
}

function drawParcel(ctx, item) {
  const { p } = item;
  const s = clamp(p.scale * 2.2, 3, 34);
  // Canopy
  ctx.fillStyle = '#e86a4a';
  ctx.beginPath();
  ctx.arc(p.x, p.y - s * 1.15, s * 0.95, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4ead2';
  ctx.beginPath();
  ctx.arc(p.x, p.y - s * 1.15, s * 0.55, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,30,20,0.8)';
  ctx.lineWidth = Math.max(1, s * 0.05);
  ctx.beginPath();
  ctx.moveTo(p.x - s * 0.9, p.y - s * 1.15);
  ctx.lineTo(p.x, p.y - s * 0.25);
  ctx.moveTo(p.x + s * 0.9, p.y - s * 1.15);
  ctx.lineTo(p.x, p.y - s * 0.25);
  ctx.stroke();
  ctx.fillStyle = '#a8763e';
  ctx.fillRect(p.x - s * 0.42, p.y - s * 0.3, s * 0.84, s * 0.62);
  ctx.strokeStyle = '#6e4a24';
  ctx.strokeRect(p.x - s * 0.42, p.y - s * 0.3, s * 0.84, s * 0.62);
}

function drawBirds(ctx, cam, time) {
  const flocks = [
    { x: -500, y: 190, z: 900 }, { x: 620, y: 210, z: 1300 }, { x: -150, y: 230, z: 2300 },
  ];
  ctx.strokeStyle = 'rgba(30,40,60,0.75)';
  ctx.lineWidth = 2;
  for (const flock of flocks) {
    for (let i = 0; i < 7; i++) {
      const a = time * 0.14 + i * 0.9;
      const x = flock.x + Math.cos(a) * (90 + i * 16);
      const z = flock.z + Math.sin(a) * (90 + i * 16);
      const y = flock.y + Math.sin(time * 0.8 + i) * 6;
      const p = projectPoint(cam, x, y, z);
      if (!p || p.depth > 1600) continue;
      const s = clamp(p.scale * 2.6, 2, 15);
      const flap = Math.sin(time * 9 + i * 1.4) * s * 0.45;
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y + flap);
      ctx.quadraticCurveTo(p.x - s * 0.4, p.y - s * 0.35, p.x, p.y);
      ctx.quadraticCurveTo(p.x + s * 0.4, p.y - s * 0.35, p.x + s, p.y + flap);
      ctx.stroke();
    }
  }
}

function drawDropReticle(ctx, cam, reticle, time) {
  const centre = projectPoint(cam, reticle.x, Math.max(reticle.y, 0.4), reticle.z);
  if (!centre) return;
  const r = clamp(centre.scale * 15, 6, 90);
  const pulse = 0.75 + 0.25 * Math.sin(time * 6);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,179,71,' + pulse.toFixed(2) + ')';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.ellipse(centre.x, centre.y, r, r * 0.36, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(centre.x - r * 0.4, centre.y);
  ctx.lineTo(centre.x + r * 0.4, centre.y);
  ctx.moveTo(centre.x, centre.y - r * 0.2);
  ctx.lineTo(centre.x, centre.y + r * 0.2);
  ctx.stroke();
  ctx.restore();
}

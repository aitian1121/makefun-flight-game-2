// Camera and perspective projection. The whole 3D feel of the game is
// this file: a chase camera behind the aircraft, world points folded into
// camera space, then divided by depth onto the canvas.

import { clamp } from './config.js';

export function makeCamera() {
  return {
    x: 0, y: 120, z: -40,
    heading: 0,      // radians, 0 = north (+z), clockwise seen from above
    pitch: -0.05,    // radians, positive looks up
    focal: 700,      // pixels; set from canvas height each frame
    width: 1280,
    height: 720,
  };
}

// Place the camera behind and above the aircraft. In cockpit view it sits
// at the pilot's eyes instead; the dashboard is drawn over the result.
export function followAircraft(cam, plane, view, dt) {
  const back = view === 'cockpit' ? 1.2 : 31;
  const up = view === 'cockpit' ? 2.1 : 8.5;
  const fx = Math.sin(plane.heading);
  const fz = Math.cos(plane.heading);
  const targetX = plane.x - fx * back;
  const targetZ = plane.z - fz * back;
  const targetY = plane.y + up - Math.sin(plane.pitch) * back * 0.55;
  // A touch of lag sells speed; the snap factor keeps it from swimming.
  const k = dt > 0 ? clamp(dt * 7, 0, 1) : 1;
  cam.x += (targetX - cam.x) * k;
  cam.y += (targetY - cam.y) * k;
  cam.z += (targetZ - cam.z) * k;
  cam.heading = plane.heading;
  cam.pitch = plane.pitch * 0.58 - 0.055;
}

export function snapCamera(cam, plane, view) {
  cam.x = plane.x;
  cam.y = plane.y;
  cam.z = plane.z;
  followAircraft(cam, plane, view, 0);
}

// Project one world point. Returns null when behind the camera.
// out is reused to keep the terrain grid allocation-free.
export function project(cam, x, y, z, out) {
  const dx = x - cam.x;
  const dy = y - cam.y;
  const dz = z - cam.z;
  const sinH = Math.sin(cam.heading);
  const cosH = Math.cos(cam.heading);
  const sinP = Math.sin(cam.pitch);
  const cosP = Math.cos(cam.pitch);
  // Right, up and forward axes of the camera.
  const cx = dx * cosH - dz * sinH;
  const flatForward = dx * sinH + dz * cosH;
  const cy = dy * cosP - flatForward * sinP;
  const cz = dy * sinP + flatForward * cosP;
  if (cz < 2.5) return null;
  out.x = cam.width / 2 + (cx / cz) * cam.focal;
  out.y = cam.height / 2 - (cy / cz) * cam.focal;
  out.scale = cam.focal / cz;
  out.depth = cz;
  return out;
}

export function distance2D(ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  return Math.hypot(dx, dz);
}

// Bearing from one point to another, in the game's heading convention.
export function bearingTo(ax, az, bx, bz) {
  return Math.atan2(bx - ax, bz - az);
}

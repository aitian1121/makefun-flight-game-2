// Title, help, pause, debrief, victory and game-over screens. Each draws
// over the live coast and registers its buttons for the mouse.

import { GAME_TITLE, GAME_TAGLINE, CONTROLS_HELP, formatClock } from './config.js';
import { LEGS } from './missions.js';

function dim(ctx, cam, alpha) {
  ctx.fillStyle = 'rgba(6,12,26,' + alpha + ')';
  ctx.fillRect(0, 0, cam.width, cam.height);
}

function panel(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 20);
  ctx.fillStyle = 'rgba(9,17,34,0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,170,0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function button(ctx, state, id, x, y, w, h, label, primary) {
  const hover = state.mouseXpx >= x && state.mouseXpx <= x + w &&
    state.mouseYpx >= y && state.mouseYpx <= y + h;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 13);
  ctx.fillStyle = primary ? (hover ? '#ffc44d' : '#ffb347') : (hover ? 'rgba(255,240,210,0.22)' : 'rgba(255,240,210,0.1)');
  ctx.fill();
  ctx.strokeStyle = primary ? '#ffe3a3' : 'rgba(255,220,170,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = primary ? '#2a1c08' : '#fff3d6';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 7);
  state.buttons.push({ id, x, y, w, h });
}

export function drawTitle(ctx, cam, palette, state) {
  const w = cam.width;
  const h = cam.height;
  const grad = ctx.createLinearGradient(0, 0, w * 0.72, 0);
  grad.addColorStop(0, 'rgba(6,12,26,0.72)');
  grad.addColorStop(1, 'rgba(6,12,26,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const x = Math.max(42, w * 0.055);
  let y = h * 0.14;
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.accent;
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText('THE EMBER COAST MAIL RUN · FIVE LEGS · ONE AEROPLANE', x, y);
  y += 18;
  ctx.fillStyle = '#fff6e0';
  ctx.font = '900 ' + Math.min(84, w * 0.066) + 'px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 18;
  ctx.fillText('EMBER COAST', x, y + 72);
  ctx.fillText('COURIER', x, y + 148);
  ctx.shadowBlur = 0;
  y += 188;
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'italic 600 21px Georgia, serif';
  ctx.fillText(GAME_TAGLINE, x, y);
  y += 34;
  ctx.font = '600 16.5px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,243,214,0.88)';
  const intro = [
    'Thread the sky-lantern rings, drop the post onto a moving barge,',
    'mind your fuel and hull, and land on a different island strip',
    'every leg — dawn, noon, golden hour, storm dusk, lantern night.',
  ];
  intro.forEach((line, i) => ctx.fillText(line, x, y + i * 24));
  y += intro.length * 24 + 22;

  button(ctx, state, 'fly', x, y, 252, 58, '▶  FLY THE MAIL RUN', true);
  button(ctx, state, 'help', x + 270, y, 196, 58, 'HOW TO FLY', false);
  y += 84;
  ctx.textAlign = 'left';
  ctx.font = '700 14.5px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,243,214,0.75)';
  ctx.fillText('Mouse or WASD to steer · Shift/Ctrl throttle · Space drops the parcel · C cockpit', x, y);
  if (state.bestScore > 0) {
    y += 28;
    ctx.fillStyle = '#ffd23f';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText('Best mail run so far: ' + state.bestScore.toLocaleString('en-US') + ' points', x, y);
  }

  // Leg itinerary card, bottom right.
  const cardW = 330;
  const cardH = 196;
  const cardX = w - cardW - 26;
  const cardY = h - cardH - 26;
  panel(ctx, cardX, cardY, cardW, cardH);
  ctx.fillStyle = palette.accent;
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText('TODAY\'S ITINERARY', cardX + 20, cardY + 30);
  LEGS.forEach((leg, i) => {
    const ly = cardY + 58 + i * 27;
    ctx.textAlign = 'left';
    ctx.fillStyle = i === 0 ? '#ffd23f' : 'rgba(255,243,214,0.85)';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(leg.name, cardX + 20, ly);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,243,214,0.6)';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('→ ' + leg.to, cardX + cardW - 18, ly);
    ctx.textAlign = 'left';
  });
  void GAME_TITLE;
}

export function drawHelp(ctx, cam, palette, state) {
  dim(ctx, cam, 0.55);
  const w = Math.min(760, cam.width * 0.86);
  const h = Math.min(600, cam.height * 0.88);
  const x = cam.width / 2 - w / 2;
  const y = cam.height / 2 - h / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff6e0';
  ctx.font = '900 34px Georgia, serif';
  ctx.fillText('How to fly the mail', x + 38, y + 58);
  ctx.fillStyle = palette.accent;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('BANK TO TURN · PITCH TRADES SPEED FOR HEIGHT · AMBER RINGS REFUEL', x + 38, y + 86);
  let ly = y + 128;
  for (const [keys, what] of CONTROLS_HELP) {
    ctx.fillStyle = '#ffd23f';
    ctx.font = '800 15.5px system-ui, sans-serif';
    ctx.fillText(keys, x + 38, ly);
    ctx.fillStyle = 'rgba(255,243,214,0.9)';
    ctx.font = '600 15.5px system-ui, sans-serif';
    ctx.fillText(what, x + 268, ly);
    ly += 31;
  }
  ly += 8;
  ctx.fillStyle = 'rgba(255,243,214,0.82)';
  ctx.font = '600 15px system-ui, sans-serif';
  const tips = [
    'Dead-centre through a ring pays double. The amber reticle shows',
    'where the parcel will splash — lead the barge, drop early.',
    'Land gentle, centred and aligned for the big points. Any strip',
    'will refuel and patch you if you put her down and stop.',
  ];
  tips.forEach((line, i) => ctx.fillText(line, x + 38, ly + i * 23));
  button(ctx, state, 'close-help', cam.width / 2 - 110, y + h - 74, 220, 50, 'BACK TO THE COAST', true);
}

export function drawPause(ctx, cam, palette, state) {
  dim(ctx, cam, 0.45);
  const w = 430;
  const h = 330;
  const x = cam.width / 2 - w / 2;
  const y = cam.height / 2 - h / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6e0';
  ctx.font = '900 40px Georgia, serif';
  ctx.fillText('Holding pattern', cam.width / 2, y + 72);
  ctx.fillStyle = 'rgba(255,243,214,0.85)';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(state.mission.leg.name + ' · score ' + state.score.toLocaleString('en-US'), cam.width / 2, y + 106);
  button(ctx, state, 'resume', cam.width / 2 - 130, y + 136, 260, 52, 'RESUME FLIGHT', true);
  button(ctx, state, 'help', cam.width / 2 - 130, y + 200, 260, 52, 'HOW TO FLY', false);
  button(ctx, state, 'quit-title', cam.width / 2 - 130, y + 264, 260, 44, 'ABANDON SORTIE', false);
  void palette;
}

function breakdownRows(ctx, x, y, w, rows) {
  ctx.font = '600 16px system-ui, sans-serif';
  rows.forEach((row, i) => {
    const ly = y + i * 27;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,243,214,0.9)';
    ctx.fillText(row.label, x, ly);
    ctx.textAlign = 'right';
    ctx.fillStyle = row.points >= 0 ? '#ffd23f' : '#ff8a75';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText((row.points >= 0 ? '+' : '') + row.points, x + w, ly);
    ctx.font = '600 16px system-ui, sans-serif';
  });
  return y + rows.length * 27;
}

export function drawDebrief(ctx, cam, palette, state) {
  dim(ctx, cam, 0.38);
  const rows = state.mission.breakdown;
  const w = 560;
  const h = 300 + rows.length * 27;
  const x = cam.width / 2 - w / 2;
  const y = Math.max(30, cam.height / 2 - h / 2);
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = palette.accent;
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.fillText('LOGBOOK ENTRY', cam.width / 2, y + 42);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '900 36px Georgia, serif';
  ctx.fillText(state.mission.leg.name + ' complete', cam.width / 2, y + 86);
  ctx.fillStyle = 'rgba(255,243,214,0.85)';
  ctx.font = 'italic 600 16px Georgia, serif';
  ctx.fillText(state.debriefNote || 'The post is through. Tea, then the next leg.', cam.width / 2, y + 116);
  const after = breakdownRows(ctx, x + 48, y + 156, w - 96, rows);
  ctx.strokeStyle = 'rgba(255,220,170,0.4)';
  ctx.beginPath();
  ctx.moveTo(x + 48, after + 4);
  ctx.lineTo(x + w - 48, after + 4);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff6e0';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText('Mail run total', x + 48, after + 38);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(state.score.toLocaleString('en-US'), x + w - 48, after + 38);
  const next = LEGS[state.mission.legIndex + 1];
  button(ctx, state, 'next-leg', cam.width / 2 - 150, y + h - 76, 300, 54,
    next ? '▶  ' + next.name.toUpperCase() : '▶  FINISH THE RUN', true);
}

export function drawVictory(ctx, cam, palette, state) {
  dim(ctx, cam, 0.42);
  const w = 620;
  const h = 470;
  const x = cam.width / 2 - w / 2;
  const y = Math.max(24, cam.height / 2 - h / 2);
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = palette.accent;
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText('ALL FIVE LEGS FLOWN · POST DELIVERED', cam.width / 2, y + 48);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '900 46px Georgia, serif';
  ctx.fillText('Home by lantern light', cam.width / 2, y + 102);
  ctx.font = 'italic 600 17px Georgia, serif';
  ctx.fillStyle = 'rgba(255,243,214,0.88)';
  ctx.fillText('Port Ember keeps a lamp in the window for its courier.', cam.width / 2, y + 134);
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillText(state.score.toLocaleString('en-US'), cam.width / 2, y + 208);
  ctx.fillStyle = 'rgba(255,243,214,0.8)';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText('POINTS · ' + formatClock(state.totalTime) + ' OF FLYING', cam.width / 2, y + 236);
  const rank =
    state.score >= 5200 ? 'Rank: Ember Coast Ace — the gulls salute.' :
    state.score >= 4200 ? 'Rank: Senior Courier — first name on the roster.' :
    state.score >= 3200 ? 'Rank: Courier — the coast knows your engine note.' :
    'Rank: Probationer — the post got through, mostly dry.';
  ctx.fillStyle = '#fff6e0';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(rank, cam.width / 2, y + 278);
  if (state.bestScore > 0) {
    ctx.fillStyle = 'rgba(255,243,214,0.7)';
    ctx.font = '600 14.5px system-ui, sans-serif';
    ctx.fillText('Best mail run: ' + state.bestScore.toLocaleString('en-US'), cam.width / 2, y + 308);
  }
  button(ctx, state, 'fly-again', cam.width / 2 - 150, y + h - 140, 300, 54, '▶  FLY IT AGAIN', true);
  button(ctx, state, 'quit-title', cam.width / 2 - 110, y + h - 72, 220, 46, 'TITLE SCREEN', false);
}

export function drawGameOver(ctx, cam, palette, state) {
  dim(ctx, cam, 0.5);
  const w = 580;
  const h = 400;
  const x = cam.width / 2 - w / 2;
  const y = Math.max(24, cam.height / 2 - h / 2);
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a75';
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.fillText('SORTIE ENDED EARLY', cam.width / 2, y + 48);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '900 42px Georgia, serif';
  ctx.fillText(state.gameOverTitle || 'Down on the coast', cam.width / 2, y + 100);
  ctx.fillStyle = 'rgba(255,243,214,0.88)';
  ctx.font = 'italic 600 16.5px Georgia, serif';
  wrapText(ctx, state.gameOverNote || 'The mail will wait for the next tide.', cam.width / 2, y + 138, w - 90, 24);
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(state.score.toLocaleString('en-US') + ' pts', cam.width / 2, y + 228);
  ctx.fillStyle = 'rgba(255,243,214,0.75)';
  ctx.font = '700 14.5px system-ui, sans-serif';
  ctx.fillText(state.mission.leg.name + ' · ' + formatClock(state.mission.elapsed) + ' flown', cam.width / 2, y + 258);
  button(ctx, state, 'retry-leg', cam.width / 2 - 150, y + h - 132, 300, 54, '↻  RETRY THIS LEG', true);
  button(ctx, state, 'quit-title', cam.width / 2 - 110, y + h - 64, 220, 44, 'TITLE SCREEN', false);
  void palette;
}

function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let ly = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, cx, ly);
      line = word;
      ly += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, cx, ly);
}

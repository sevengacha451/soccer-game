// LANTERN CUP — everything the eye sees, drawn on one canvas: the stands
// and crowd, the marked pitch, the goals, the two teams, the ball with its
// shadow and trail, the scoreboard, the banners and the menus. The renderer
// only reads state; it never changes it. `t` is the render clock (seconds),
// used for crowd bounce and banner pulses.

import { FIELD, TEAMS, PALETTE, FONT, PLAYER, BALL } from './config.js';
import { createRandom, range } from './random.js';
import { clockText } from './state.js';

const PITCH = FIELD.pitch;
const GOAL_TOP = 360 - FIELD.goalMouth / 2;
const GOAL_BOTTOM = 360 + FIELD.goalMouth / 2;
const W = FIELD.width;
const H = FIELD.height;

// The crowd is a fixed set of dots, seeded once so the stands never jump.
const CROWD = (() => {
  const rng = createRandom(20261207);
  const dots = [];
  const stands = [
    { x0: 30, y0: 14, x1: 1250, y1: 78 },
    { x0: 30, y0: 646, x1: 1250, y1: 706 },
  ];
  for (const s of stands) {
    for (let x = s.x0; x < s.x1; x += 11) {
      for (let y = s.y0; y < s.y1; y += 10) {
        if (rng() < 0.14) continue; // aisles and empty seats
        dots.push({
          x: x + range(rng, -2, 2),
          y: y + range(rng, -2, 2),
          r: 2.6 + rng() * 1.6,
          color: PALETTE.crowdDot[Math.floor(rng() * PALETTE.crowdDot.length)],
          phase: rng() * Math.PI * 2,
        });
      }
    }
  }
  return dots;
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, state, t) {
  ctx.fillStyle = PALETTE.standRoof;
  ctx.fillRect(0, 0, W, 10);
  ctx.fillRect(0, 710, W, 10);
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 10, W, 74);
  ctx.fillRect(0, 640, W, 74);
  // Floodlight glow at the corners.
  const glow = ctx.createRadialGradient(60, 40, 4, 60, 40, 260);
  glow.addColorStop(0, 'rgba(255,244,200,0.10)');
  glow.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 320, 120);
  const glow2 = ctx.createRadialGradient(1220, 680, 4, 1220, 680, 260);
  glow2.addColorStop(0, 'rgba(255,244,200,0.10)');
  glow2.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(960, 600, 320, 120);
  // The crowd: dots that jump higher the more excited they are.
  const exc = state.crowd;
  for (const d of CROWD) {
    const jump = exc * 3.2 * Math.max(0, Math.sin(t * 7 + d.phase));
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y - jump, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Mow stripes.
  const stripeW = PITCH.width / 11;
  for (let i = 0; i < 11; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.height);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(640, PITCH.y);
  ctx.lineTo(640, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(640, 360, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(640, 360, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas, six-yard boxes, spots and arcs, both ends.
  for (const dir of [1, -1]) {
    const gx = dir === 1 ? PITCH.x : PITCH.x + PITCH.width;
    const s = dir;
    ctx.strokeRect(dir === 1 ? PITCH.x : PITCH.x + PITCH.width - 168, 360 - 158, 168, 316);
    ctx.strokeRect(dir === 1 ? PITCH.x : PITCH.x + PITCH.width - 64, 360 - 92, 64, 184);
    ctx.beginPath();
    ctx.arc(gx + s * 118, 360, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    const arcX = gx + s * 118;
    ctx.arc(arcX, 360, 62, dir === 1 ? -0.9 : Math.PI - 0.9, dir === 1 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Corner arcs: a quarter circle inside each corner.
  const corners = [
    { cx: PITCH.x, cy: PITCH.y, a0: 0, a1: Math.PI / 2 },
    { cx: PITCH.x + PITCH.width, cy: PITCH.y, a0: Math.PI / 2, a1: Math.PI },
    { cx: PITCH.x, cy: PITCH.y + PITCH.height, a0: -Math.PI / 2, a1: 0 },
    { cx: PITCH.x + PITCH.width, cy: PITCH.y + PITCH.height, a0: Math.PI, a1: Math.PI * 1.5 },
  ];
  for (const c of corners) {
    ctx.beginPath();
    ctx.arc(c.cx, c.cy, 14, c.a0, c.a1);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const dir of [1, -1]) {
    const gx = dir === 1 ? PITCH.x : PITCH.x + PITCH.width;
    const nx = gx - dir * FIELD.goalDepth; // back of the net
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(gx, nx), GOAL_TOP, FIELD.goalDepth, FIELD.goalMouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let x = Math.min(gx, nx); x <= Math.max(gx, nx); x += 7) {
      ctx.beginPath();
      ctx.moveTo(x, GOAL_TOP);
      ctx.lineTo(x, GOAL_BOTTOM);
      ctx.stroke();
    }
    for (let y = GOAL_TOP; y <= GOAL_BOTTOM; y += 7) {
      ctx.beginPath();
      ctx.moveTo(Math.min(gx, nx), y);
      ctx.lineTo(Math.max(gx, nx), y);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, GOAL_TOP);
    ctx.lineTo(nx, GOAL_TOP);
    ctx.lineTo(nx, GOAL_BOTTOM);
    ctx.lineTo(gx, GOAL_BOTTOM);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(gx, GOAL_TOP, 5, 0, Math.PI * 2);
    ctx.arc(gx, GOAL_BOTTOM, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, state, world, t) {
  const team = TEAMS[p.team];
  const speed = Math.hypot(p.vx, p.vy);
  // Shadow.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Running feet, two dots swinging with the stride.
  if (speed > 30) {
    const swing = Math.sin(p.runPhase) * 7;
    const px = -p.faceY;
    const py = p.faceX;
    ctx.fillStyle = '#20242e';
    ctx.beginPath();
    ctx.arc(p.x + px * 5 + p.faceX * swing, p.y + py * 5 + p.faceY * swing, 3.4, 0, Math.PI * 2);
    ctx.arc(p.x - px * 5 - p.faceX * swing, p.y - py * 5 - p.faceY * swing, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Body: kit shirt with a darker ring, white number.
  ctx.fillStyle = team.kitDark;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius + 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  // Direction tick: where the player faces.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(p.x + p.faceX * 6, p.y + p.faceY * 6);
  ctx.lineTo(p.x + p.faceX * 15, p.y + p.faceY * 15);
  ctx.stroke();
  // Number.
  ctx.fillStyle = team.number;
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  // The keeper wears gold gloves: a gold ring.
  if (p.role === 'GK') {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 3.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The controlled player: a bright ring, a marker arrow, a stamina bar.
  if (world && world.controlled === p) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    const bob = Math.sin(t * 4) * 2;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 26 + bob);
    ctx.lineTo(p.x - 6, p.y - 34 + bob);
    ctx.lineTo(p.x + 6, p.y - 34 + bob);
    ctx.closePath();
    ctx.fill();
    // Stamina bar under the player.
    const w = 34;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(p.x - w / 2, p.y + 20, w, 5);
    ctx.fillStyle = p.stamina < 25 ? '#e4572e' : '#7ee787';
    ctx.fillRect(p.x - w / 2, p.y + 20, (w * p.stamina) / 100, 5);
    // Shot charge ring while winding up.
    if (world.shotCharge > 0) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 10, -Math.PI / 2, -Math.PI / 2 + world.shotCharge * Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawBall(ctx, world, t) {
  const b = world.ball;
  // Trail: fading dots where a fast ball has been.
  for (let i = 0; i < b.trail.length; i++) {
    const pt = b.trail[i];
    const a = (i / b.trail.length) * 0.35;
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4 + (i / b.trail.length) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow shrinks and fades as the ball rises.
  const h = Math.max(0, b.z);
  const shadowScale = Math.max(0.45, 1 - h / 220);
  ctx.fillStyle = `rgba(0,0,0,${(0.3 * shadowScale).toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 9, BALL.radius * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted by its height.
  const bx = b.x;
  const by = b.y - h;
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(bx, by, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Black patches, rotating slowly so the ball reads at speed.
  const spin = t * 2.2;
  ctx.fillStyle = PALETTE.ballPatch;
  for (let k = 0; k < 3; k++) {
    const a = spin + (k * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * 4.5, by + Math.sin(a) * 4.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawConfetti(ctx, state) {
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.spin);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
}

function drawScoreboard(ctx, state) {
  const cx = 640;
  const w = 560;
  const h = 46;
  const x = cx - w / 2;
  const y = 12;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.stroke();
  // Team chips.
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillRect(x + 10, y + 13, 16, 16);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillRect(x + w - 26, y + 13, 16, 16);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(TEAMS[0].short, x + 62, y + 22);
  ctx.fillText(TEAMS[1].short, x + w - 62, y + 22);
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText(`${state.score[0]} — ${state.score[1]}`, cx, y + 22);
  // Clock between the score and the away name, clear of both.
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(clockText(state), cx + 125, y + 22);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('LANTERN CUP', x + 10, y + 40);
  ctx.textAlign = 'right';
  const poss0 = state.possession[0] + state.possession[1];
  const possPct = poss0 > 0 ? Math.round((state.possession[0] / poss0) * 100) : 50;
  ctx.fillText(`POSS ${possPct}%`, x + w - 10, y + 40);
}

function drawFeed(ctx, state) {
  const lines = state.events.slice(-4);
  if (lines.length === 0) return;
  const x = 128;
  const y = 104;
  const lineH = 20;
  ctx.fillStyle = 'rgba(10,14,26,0.55)';
  roundRect(ctx, x - 8, y - 8, 470, lines.length * lineH + 12, 6);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  lines.forEach((ev, i) => {
    ctx.fillStyle = ev.kind === 'goal' ? 'rgba(242,201,76,0.95)' : 'rgba(238,241,245,0.8)';
    ctx.font = `${ev.kind === 'goal' ? 'bold' : ''} 13px ${FONT}`;
    ctx.fillText(`${ev.at}  ${ev.text}`, x, y + i * lineH + 4);
  });
}

function drawHints(ctx, state) {
  ctx.fillStyle = 'rgba(16,20,32,0.72)';
  ctx.fillRect(0, 696, W, 24);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'WASD / Arrows move · SPACE pass · X shoot (hold to charge) · SHIFT sprint · Click to pass toward the pointer · P pause · M mute',
    640,
    708,
  );
}

function drawBanner(ctx, title, sub, color, t) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const pulse = 1 + Math.sin(t * 3.2) * 0.02;
  ctx.scale(pulse, pulse);
  ctx.translate(640 / pulse - 640, 0);
  ctx.font = `bold 84px ${FONT}`;
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 22;
  ctx.fillStyle = color;
  ctx.fillText(title, 640, 320);
  ctx.shadowBlur = 0;
  if (sub) {
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(sub, 640, 380);
  }
  ctx.restore();
}

function drawPanel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
}

function drawTitle(ctx, state, t) {
  ctx.fillStyle = 'rgba(10,14,26,0.62)';
  ctx.fillRect(0, 0, W, H);
  drawPanel(ctx, 300, 128, 680, 430);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('· THE ·', 640, 168);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 72px ${FONT}`;
  ctx.fillText('LANTERN CUP', 640, 226);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `20px ${FONT}`;
  ctx.fillText('Under the lights, five a side, ninety minutes.', 640, 272);
  // Team sheets.
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillText('MERIDIAN STRIKERS', 640, 322);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('vs', 640, 352);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillText('HARBOUR ROVERS', 640, 382);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 22px ${FONT}`;
  const blink = Math.floor(t / 0.6) % 2 === 0;
  if (blink) ctx.fillText('Press ENTER to kick off', 640, 448);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `14px ${FONT}`;
  ctx.fillText('WASD / Arrows move · SPACE pass · X shoot (hold to charge) · SHIFT sprint', 640, 492);
  ctx.fillText('Click to pass toward the pointer · P pause · M mute', 640, 516);
  if (state.best) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(state.best, 640, 544);
  }
}

function drawFullTime(ctx, state, t) {
  ctx.fillStyle = 'rgba(10,14,26,0.55)';
  ctx.fillRect(0, 0, W, H);
  drawPanel(ctx, 330, 120, 620, 470);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('FULL TIME', 640, 158);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 56px ${FONT}`;
  ctx.fillText(`${TEAMS[0].short} ${state.score[0]} — ${state.score[1]} ${TEAMS[1].short}`, 640, 214);
  const verdict = state.winner === -1
    ? 'Honours even — a draw under the lights.'
    : `${TEAMS[state.winner].fullName} take the Lantern Cup.`;
  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(verdict, 640, 258);
  // Scorers.
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('GOALS', 640, 300);
  ctx.font = `15px ${FONT}`;
  let y = 326;
  if (state.goals.length === 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('No goals — a goalless draw.', 640, y);
  }
  for (const g of state.goals) {
    ctx.fillStyle = TEAMS[g.team].kit;
    ctx.fillText(`${g.scorer}  ${g.minute}'`, 640, y);
    y += 22;
  }
  // Match stats.
  const poss0 = state.possession[0] + state.possession[1];
  const possPct = poss0 > 0 ? Math.round((state.possession[0] / poss0) * 100) : 50;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `14px ${FONT}`;
  ctx.fillText(
    `Shots ${state.shots[0]}–${state.shots[1]}   Passes ${state.passes[0]}–${state.passes[1]}   ` +
    `Tackles ${state.tackles[0]}–${state.tackles[1]}   Possession ${possPct}%–${100 - possPct}%`,
    640,
    520,
  );
  const blink = Math.floor(t / 0.6) % 2 === 0;
  if (blink) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText('Press R to play again', 640, 560);
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,14,26,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText('PAUSED', 640, 330);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `18px ${FONT}`;
  ctx.fillText('Press P to resume', 640, 380);
}

/** Draw the whole game. `t` is seconds of render time (for ambient motion). */
export function drawGame(ctx, world, state, t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = PALETTE.sky;
  ctx.fillRect(0, 0, W, H);
  drawStands(ctx, state, t);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players: the away team first so the home team draws on top where they overlap.
  for (const p of world.players[1]) drawPlayer(ctx, p, state, world, t);
  for (const p of world.players[0]) drawPlayer(ctx, p, state, world, t);
  drawBall(ctx, world, t);
  drawConfetti(ctx, state);
  drawScoreboard(ctx, state);
  if (state.phase !== 'title') drawFeed(ctx, state);

  if (state.phase === 'title') {
    drawTitle(ctx, state, t);
  } else if (state.phase === 'kickoff') {
    drawBanner(ctx, 'KICK-OFF', `${TEAMS[state.kickoffTeam].fullName} to start`, PALETTE.text, t);
  } else if (state.phase === 'goal' && state.goalScorer) {
    drawBanner(
      ctx,
      'GOAL!',
      `${state.goalScorer.name}  ·  ${TEAMS[state.goalScorer.team].fullName}  ·  ${state.score[0]}—${state.score[1]}`,
      PALETTE.banner,
      t,
    );
  } else if (state.phase === 'fulltime') {
    drawFullTime(ctx, state, t);
  } else if (state.phase === 'paused') {
    drawPaused(ctx);
  }

  if (state.phase !== 'title' && state.phase !== 'fulltime') drawHints(ctx, state);
  if (state.muted) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('MUTED (M)', 1270, 700);
  }
}

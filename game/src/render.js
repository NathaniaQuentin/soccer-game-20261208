// Tidebreak Cup — render.js
// One clear job: everything drawn on the canvas — the floodlit pitch, the
// stands and crowd, the players and the ball, the scoreboard and clock, and
// every screen (title, cup bracket, full time, pause).

import { CANVAS_H, CANVAS_W, GOAL, GOAL_Y0, GOAL_Y1, PITCH, PLAYER_R, BALL_R, TEAMS } from './config.js';
import { mulberry32 } from './random.js';

// The crowd: fixed dots in the stands, seeded once so every frame matches.
const crowdRng = mulberry32(20261208);
const CROWD = [];
for (let i = 0; i < 700; i++) {
  const side = Math.floor(crowdRng() * 4);
  let x;
  let y;
  if (side === 0) {
    x = 20 + crowdRng() * 1240;
    y = 12 + crowdRng() * 58;
  } else if (side === 1) {
    x = 20 + crowdRng() * 1240;
    y = 648 + crowdRng() * 58;
  } else if (side === 2) {
    x = 12 + crowdRng() * 52;
    y = 90 + crowdRng() * 540;
  } else {
    x = 1216 + crowdRng() * 52;
    y = 90 + crowdRng() * 540;
  }
  const palette = ['#f8fafc', '#fbbf24', '#38bdf8', '#f87171', '#a78bfa', '#34d399'];
  CROWD.push({ x, y, c: palette[Math.floor(crowdRng() * palette.length)], ph: crowdRng() * Math.PI * 2 });
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawPitch(ctx, time, excitement) {
  // Night stands around the pitch.
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Floodlight glow.
  const glow = ctx.createRadialGradient(640, 360, 80, 640, 360, 720);
  glow.addColorStop(0, 'rgba(190, 220, 255, 0.20)');
  glow.addColorStop(1, 'rgba(190, 220, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // The crowd: dots that jump when excitement is high.
  for (const d of CROWD) {
    const jump = excitement > 0.05 ? Math.abs(Math.sin(time / 180 + d.ph)) * excitement * 7 : 0;
    ctx.fillStyle = d.c;
    ctx.fillRect(d.x, d.y - jump, 3, 3);
  }

  // Striped grass.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3d';
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }

  // Pitch markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 70, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const s of [0, 1]) {
    const x0 = s === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = s === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + 110, 150, PITCH.h - 220);
    ctx.strokeRect(Math.min(x0, x0 + dir * 60), PITCH.y + 200, 60, PITCH.h - 400);
    ctx.beginPath();
    ctx.arc(x0 + dir * 105, PITCH.y + PITCH.h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Goals: posts and nets, drawn behind the line.
  for (const s of [0, 1]) {
    const x0 = s === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0, GOAL_Y0, GOAL.depth, GOAL_Y1 - GOAL_Y0);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0, GOAL_Y0, GOAL.depth, GOAL_Y1 - GOAL_Y0);
    ctx.beginPath();
    for (let y = GOAL_Y0 + 14; y < GOAL_Y1; y += 14) {
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + GOAL.depth, y);
    }
    for (let x = x0 + 8; x < x0 + GOAL.depth; x += 8) {
      ctx.moveTo(x, GOAL_Y0);
      ctx.lineTo(x, GOAL_Y1);
    }
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(PITCH.x + (s === 0 ? -GOAL.post : -1), GOAL_Y0 - 3, GOAL.post + 1, 7);
    ctx.fillRect(PITCH.x + (s === 0 ? -GOAL.post : -1), GOAL_Y1 - 4, GOAL.post + 1, 7);
  }
}

function drawPlayer(ctx, p, controlled, time) {
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_R - 2, PLAYER_R * 0.9, PLAYER_R * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  // Shirt.
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
  ctx.fillStyle = p.role === 'gk' ? p.keeperColor : p.shirt;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = p.trim;
  ctx.stroke();
  // Facing tick.
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(p.face) * (PLAYER_R + 4), p.y + Math.sin(p.face) * (PLAYER_R + 4));
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Controlled player: ring + stamina arc.
  if (controlled) {
    const pulse = 1 + Math.sin(time / 240) * 0.08;
    ctx.beginPath();
    ctx.arc(p.x, p.y, (PLAYER_R + 6) * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.stamina / 100));
    ctx.strokeStyle = p.stamina > 30 ? '#4ade80' : '#f87171';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // Sprint puff.
  if (p.sprinting) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(p.x - Math.cos(p.face) * PLAYER_R, p.y - Math.sin(p.face) * PLAYER_R, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawBall(ctx, ball) {
  const scale = 1 + ball.z * 0.012;
  const shScale = Math.max(0.4, 1 - ball.z * 0.012);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_R, BALL_R * shScale, BALL_R * 0.45 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - ball.z, BALL_R * scale, 0, Math.PI * 2);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#334155';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - ball.z, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#334155';
  ctx.fill();
}

export function drawHUD(ctx, s) {
  // Scoreboard, top centre: home right-aligned, clock centred, away
  // left-aligned, so the numbers can never run into each other.
  const cx = CANVAS_W / 2;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
  rr(ctx, cx - 280, 10, 560, 52, 10);
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = TEAMS.home.trim;
  ctx.fillText(`${TEAMS.home.short} ${s.score.home}`, cx - 100, 36);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('—', cx - 55, 36);
  ctx.font = 'bold 24px monospace';
  ctx.fillStyle = s.clockMs <= 10000 && s.screen === 'playing' ? '#f87171' : '#f8fafc';
  ctx.fillText(s.clockText, cx + 15, 36);
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(`${s.score.away} ${s.awayShort || TEAMS.away.short}`, cx + 100, 36);
  ctx.font = '11px sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(s.roundLabel, cx, 54);
  // Stamina bar, bottom left.
  const p = s.controlled;
  if (p && s.screen === 'playing') {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.7)';
    rr(ctx, 24, CANVAS_H - 40, 220, 26, 8);
    ctx.fill();
    ctx.fillStyle = p.stamina > 30 ? '#4ade80' : '#f87171';
    rr(ctx, 30, CANVAS_H - 33, 150 * (p.stamina / 100), 12, 6);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`STAMINA  #${p.num}`, 186, CANVAS_H - 27);
    // Shot power bar while charging.
    if (s.charging > 0) {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.7)';
      rr(ctx, CANVAS_W / 2 - 130, CANVAS_H - 44, 260, 22, 8);
      ctx.fill();
      const w = 248 * s.charging;
      ctx.fillStyle = s.charging > 0.8 ? '#f87171' : '#facc15';
      rr(ctx, CANVAS_W / 2 - 124, CANVAS_H - 38, w, 10, 5);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SHOT POWER', CANVAS_W / 2, CANVAS_H - 52);
    }
  }
  // Goal banner.
  if (s.banner) {
    const a = Math.min(1, s.bannerAge / 150);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.fillRect(0, 250, CANVAS_W, 120);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.banner.title, cx, 305);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '20px sans-serif';
    ctx.fillText(s.banner.sub, cx, 345);
    ctx.restore();
  }
  // Pause veil.
  if (s.screen === 'paused') {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', cx, 330);
    ctx.font = '18px sans-serif';
    ctx.fillText('P — resume    M — mute', cx, 375);
  }
}

export function drawTitle(ctx, s, time) {
  drawPitch(ctx, time, 0.15);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.62)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const cx = CANVAS_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 76px sans-serif';
  ctx.fillText('TIDEBREAK CUP', cx, 150);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '22px sans-serif';
  ctx.fillText('Five-a-side soccer under the floodlights — pass, sprint, shoot, lift the cup.', cx, 192);
  // Menu.
  const items = [
    { key: '1', label: 'Quick Match', sub: 'One 2-minute match vs the Kestrels' },
    { key: '2', label: 'Cup Run', sub: 'Quarter-final → Semi-final → The Final' },
    { key: '3', label: 'How to play', sub: 'Controls and the rules of the cup' },
  ];
  items.forEach((it, i) => {
    const y = 280 + i * 74;
    const sel = s.menuIndex === i;
    ctx.fillStyle = sel ? 'rgba(250, 204, 21, 0.92)' : 'rgba(15, 23, 42, 0.85)';
    rr(ctx, cx - 300, y - 30, 600, 58, 12);
    ctx.fill();
    ctx.fillStyle = sel ? '#0f172a' : '#f8fafc';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(it.label, cx - 270, y - 2);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = sel ? '#334155' : '#94a3b8';
    ctx.fillText(it.sub, cx - 270, y + 20);
    ctx.fillStyle = sel ? '#0f172a' : '#64748b';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`[${it.key}]`, cx + 275, y - 2);
  });
  // Difficulty.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '15px sans-serif';
  ctx.fillText('Difficulty — press 4 / 5 / 6', cx, 520);
  s.difficulties.forEach((d, i) => {
    const x = cx - 220 + i * 220;
    const sel = s.difficulty === d.id;
    ctx.fillStyle = sel ? '#2563eb' : 'rgba(15, 23, 42, 0.85)';
    rr(ctx, x - 100, 536, 200, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(`${d.label}  [${4 + i}]`, x, 564);
  });
  ctx.fillStyle = '#64748b';
  ctx.font = '14px sans-serif';
  ctx.fillText('WASD / arrows — move    Space — shoot (hold to charge)    X — pass    Shift — sprint    Click — shoot at point', cx, 620);
  ctx.fillText('P — pause    M — mute', cx, 646);
  if (s.howTo) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
    rr(ctx, cx - 380, 130, 760, 460, 16);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('HOW TO PLAY', cx, 180);
    ctx.font = '17px sans-serif';
    ctx.textAlign = 'left';
    const lines = [
      '• You control the ringed player. The game switches control to the',
      '  teammate nearest the ball when possession changes.',
      '• Move with WASD or arrows. Hold Shift to sprint — it drains stamina,',
      '  shown as the ring under your player and the bar at bottom left.',
      '• Space shoots toward the far goal. Hold it to charge: a full charge',
      '  rises over the keeper. Click the pitch to shoot at that spot.',
      '• X passes to the best-placed teammate. Tackle by running into the',
      '  carrier — a clean touch wins the ball.',
      '• A cup match that ends level goes to 30 seconds of golden goal.',
      '  Then the side with more shots on target advances.',
      '• Win the quarter-final, the semi-final and the final to lift the cup.',
    ];
    lines.forEach((l, i) => ctx.fillText(l, cx - 350, 220 + i * 30));
    ctx.textAlign = 'center';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText('Press 3 or Esc to close', cx, 540);
  }
}

export function drawBracket(ctx, s) {
  drawPitch(ctx, 0, 0.1);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const cx = CANVAS_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('TIDEBREAK CUP', cx, 120);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '20px sans-serif';
  ctx.fillText('Three rounds stand between you and the trophy.', cx, 158);
  s.cup.forEach((round, i) => {
    const y = 230 + i * 110;
    const done = round.result !== null;
    ctx.fillStyle = done ? (round.result === 'win' ? 'rgba(34, 197, 94, 0.9)' : 'rgba(220, 38, 38, 0.9)') : 'rgba(15, 23, 42, 0.9)';
    rr(ctx, cx - 330, y - 34, 660, 68, 12);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(round.name, cx - 300, y - 6);
    ctx.font = '17px sans-serif';
    ctx.fillText(`Cobalt Tide  vs  ${round.opponent}`, cx - 300, y + 20);
    ctx.textAlign = 'right';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(done ? (round.result === 'win' ? `WON  ${round.score}` : `LOST  ${round.score}`) : (i === s.cupRound ? 'NEXT — press Enter' : '—'), cx + 300, y + 2);
  });
  ctx.fillStyle = '#94a3b8';
  ctx.font = '16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Enter — play the next round      Esc — back to title', cx, 590);
}

export function drawFullTime(ctx, s) {
  drawPitch(ctx, 0, s.won ? 0.9 : 0.05);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const cx = CANVAS_W / 2;
  ctx.textAlign = 'center';
  if (s.cupWon) {
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 60px sans-serif';
    ctx.fillText('🏆 CUP WINNERS!', cx, 150);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '24px sans-serif';
    ctx.fillText('Cobalt Tide lift the Tidebreak Cup — three rounds, three wins.', cx, 196);
  } else {
    ctx.fillStyle = s.won ? '#4ade80' : s.draw ? '#facc15' : '#f87171';
    ctx.font = 'bold 60px sans-serif';
    ctx.fillText(s.won ? 'FULL TIME — YOU WIN!' : s.draw ? 'FULL TIME — DRAW' : 'FULL TIME — YOU LOSE', cx, 150);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '24px sans-serif';
    ctx.fillText(s.resultLine, cx, 196);
  }
  // Score, big.
  ctx.font = 'bold 84px sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(`${s.score.home}  —  ${s.score.away}`, cx, 300);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(`${TEAMS.home.name}  vs  ${s.awayName || TEAMS.away.name}`, cx, 336);
  // Stats.
  const st = s.stats;
  const rows = [
    ['Shots', st.shotsHome, st.shotsAway],
    ['Shots on target', st.onTargetHome, st.onTargetAway],
    ['Passes', st.passesHome, st.passesAway],
    ['Possession', `${st.possHome}%`, `${100 - st.possHome}%`],
  ];
  ctx.font = '18px sans-serif';
  rows.forEach((r, i) => {
    const y = 390 + i * 34;
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'right';
    ctx.fillText(String(r[1]), cx - 120, y);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(r[0], cx, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(String(r[2]), cx + 120, y);
  });
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(s.nextLine, cx, 560);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '15px sans-serif';
  ctx.fillText('R — play again      Esc — title', cx, 596);
}

export function drawPlayers(ctx, players, controlled, time) {
  // Draw away first so the home side sits on top where they overlap.
  const sorted = [...players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, p === controlled, time);
}

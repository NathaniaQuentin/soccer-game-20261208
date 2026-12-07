// Tidebreak Cup — physics.js
// One clear job: how the ball and the players move — friction, bounces off the
// posts and the pitch edge, charged shots that rise, and tackling.

import { BALL_R, GOAL_Y0, GOAL_Y1, PITCH, PHYSICS, PLAYER_R } from './config.js';

export function makeBall() {
  return { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0, z: 0, vz: 0, lastTouch: null };
}

export function kickBall(ball, fromX, fromY, angle, power, lift = 0, kicker = null) {
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  if (lift > 0) {
    ball.vz = lift;
    ball.z = Math.max(ball.z, 2);
  }
  ball.x = fromX + Math.cos(angle) * (PLAYER_R + BALL_R + 1);
  ball.y = fromY + Math.sin(angle) * (PLAYER_R + BALL_R + 1);
  // The kicker may not trap their own kick straight back for a beat.
  ball.kickedAt = performance.now();
  ball.kicker = kicker;
}

export function updateBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Height: a charged shot rises, gravity brings it back down.
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= PHYSICS.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  ball.vx *= Math.pow(PHYSICS.ballFriction, dt);
  ball.vy *= Math.pow(PHYSICS.ballFriction, dt);
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > PHYSICS.ballMaxSpeed) {
    ball.vx = (ball.vx / sp) * PHYSICS.ballMaxSpeed;
    ball.vy = (ball.vy / sp) * PHYSICS.ballMaxSpeed;
  }

  // Pitch edges: the ball stays in play except through a goal mouth.
  const inMouth = ball.y > GOAL_Y0 && ball.y < GOAL_Y1;
  if (ball.y < PITCH.y + BALL_R) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.6;
  }
  if (ball.y > PITCH.y + PITCH.h - BALL_R) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.6;
  }
  // Left edge: goal mouth lets it through (a goal), the wall bounces it back.
  if (ball.x < PITCH.x + BALL_R) {
    if (inMouth && ball.z < 26) {
      // through the mouth: the caller scores it
    } else {
      ball.x = PITCH.x + BALL_R;
      ball.vx = Math.abs(ball.vx) * 0.55;
    }
  }
  if (ball.x > PITCH.x + PITCH.w - BALL_R) {
    if (inMouth && ball.z < 26) {
      // through the mouth: the caller scores it
    } else {
      ball.x = PITCH.x + PITCH.w - BALL_R;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
  }
  // Goal posts: small circles the ball pings off.
  for (const py of [GOAL_Y0, GOAL_Y1]) {
    for (const px of [PITCH.x, PITCH.x + PITCH.w]) {
      const dx = ball.x - px;
      const dy = ball.y - py;
      const d = Math.hypot(dx, dy);
      const min = BALL_R + 5;
      if (d > 0 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        ball.x = px + nx * min;
        ball.y = py + ny * min;
        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx = (ball.vx - 2 * dot * nx) * 0.7;
        ball.vy = (ball.vy - 2 * dot * ny) * 0.7;
      }
    }
  }
}

export function movePlayer(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return;
  const step = Math.min(d, speed * dt);
  p.x += (dx / d) * step;
  p.y += (dy / d) * step;
  p.face = Math.atan2(dy, dx);
  // Keep players on the pitch (keepers may step a little behind the line).
  p.x = Math.max(PITCH.x - 14, Math.min(PITCH.x + PITCH.w + 14, p.x));
  p.y = Math.max(PITCH.y + 6, Math.min(PITCH.y + PITCH.h - 6, p.y));
}

export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// The nearest player of a team to the ball; ties go to the lowest number.
export function nearestToBall(team, ball) {
  let best = null;
  let bd = Infinity;
  for (const p of team) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return { player: best, dist: bd };
}

// True when a player can take the ball: close, and the ball is on the ground.
export function canTrap(p, ball) {
  return ball.z < 14 && Math.hypot(p.x - ball.x, p.y - ball.y) < PLAYER_R + BALL_R + 6;
}

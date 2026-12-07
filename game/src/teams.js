// Tidebreak Cup — teams.js
// One clear job: the two squads — formation spots, who the controlled player
// is, and the AI that moves everyone else: pressing, passing, shooting and
// goalkeeping.

import { BALL_R, DIFFICULTIES, GOAL_Y0, GOAL_Y1, PHYSICS, PITCH, PLAYER_R } from './config.js';
import { canTrap, kickBall, movePlayer, nearestToBall } from './physics.js';

// Formation spots, as fractions of the pitch, for the side attacking right.
// The away side mirrors them. Roles: 0 keeper, 1-2 defence, 3-4 attack.
const SPOTS = [
  { x: 0.06, y: 0.5, role: 'gk' },
  { x: 0.25, y: 0.22, role: 'df' },
  { x: 0.25, y: 0.78, role: 'df' },
  { x: 0.55, y: 0.35, role: 'fw' },
  { x: 0.55, y: 0.65, role: 'fw' },
];

export function makeTeam(side, shirt, trim, keeperColor) {
  const team = [];
  for (let i = 0; i < 5; i++) {
    const s = SPOTS[i];
    const fx = side === 'home' ? s.x : 1 - s.x;
    team.push({
      id: i,
      num: i + 1,
      role: s.role,
      side,
      x: PITCH.x + PITCH.w * fx,
      y: PITCH.y + PITCH.h * s.y,
      homeX: PITCH.x + PITCH.w * fx,
      homeY: PITCH.y + PITCH.h * s.y,
      face: side === 'home' ? 0 : Math.PI,
      stamina: 100,
      sprinting: false,
      shirt,
      trim,
      keeperColor,
      hasBall: false,
      passCooldown: 0,
      shotCooldown: 0,
    });
  }
  return team;
}

export function resetPositions(home, away, kickoffSide) {
  for (const t of [home, away]) {
    for (const p of t) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.stamina = Math.max(p.stamina, 60);
      p.hasBall = false;
      p.passCooldown = 0;
      p.shotCooldown = 0;
    }
  }
  // The kickoff side's striker takes the ball at the centre spot.
  const taker = (kickoffSide === 'home' ? home : away)[3];
  return taker;
}

function attackDir(side) {
  return side === 'home' ? 1 : -1;
}

function ownGoalX(side) {
  return side === 'home' ? PITCH.x : PITCH.x + PITCH.w;
}

function targetGoalX(side) {
  return side === 'home' ? PITCH.x + PITCH.w : PITCH.x;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

// Pick the best pass: a teammate ahead of the ball, open and in range.
function bestPassTarget(p, mates, foes, ball) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === p) continue;
    const dx = m.x - p.x;
    const dy = m.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 40 || d > 420) continue;
    const ahead = dx * attackDir(p.side);
    let foeNear = 0;
    for (const f of foes) {
      if (Math.hypot(f.x - m.x, f.y - m.y) < 70) foeNear++;
    }
    const score = ahead * 0.6 - d * 0.12 - foeNear * 30 + (m.role === 'fw' ? 12 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

export function updateTeamAI(team, foes, ball, diff, dt, onEvent, skip = null) {
  const { player: chaser, dist: chaseDist } = nearestToBall(team, ball);
  const carrier = team.find((p) => p.hasBall);
  const attackX = targetGoalX(team[0].side);
  const dir = attackDir(team[0].side);

  for (const p of team) {
    // The controlled player is driven by the human, never by this AI: only
    // their stamina recovers here; trapping below still applies to them.
    if (p === skip) {
      p.stamina = Math.min(100, p.stamina + PHYSICS.staminaRegen * dt);
      p.sprinting = false;
      continue;
    }
    p.passCooldown = Math.max(0, p.passCooldown - dt);
    p.shotCooldown = Math.max(0, p.shotCooldown - dt);
    const speedBase = PHYSICS.playerSpeed * diff.aiSpeed * (0.55 + (p.stamina / 100) * 0.45);
    let tx = p.homeX;
    let ty = p.homeY;
    let speed = speedBase;
    let sprint = false;

    if (p.role === 'gk') {
      // The keeper shadows the ball along the goal line and dives at close shots.
      const gy = PITCH.y + PITCH.h / 2;
      const guardX = ownGoalX(p.side) + (p.side === 'home' ? 26 : -26);
      const ballThreat = (ball.x - ownGoalX(p.side)) * dir;
      ty = gy + (ball.y - gy) * 0.45;
      tx = guardX + (ballThreat < 320 ? (ballThreat < 150 ? dir * -14 : 0) : 0);
      speed = speedBase * 1.15;
      if (ballThreat < 200 && Math.abs(ball.y - p.y) < 90 && canTrap(p, ball)) {
        tx = ball.x;
        ty = ball.y;
        speed = speedBase * 1.5;
      }
    } else if (carrier === p) {
      // With the ball: dribble upfield, pass when pressed, shoot in range.
      const goalDist = Math.hypot(attackX - p.x, (PITCH.y + PITCH.h / 2) - p.y);
      const presser = nearestToBall(foes, { x: p.x, y: p.y });
      tx = p.x + dir * 120;
      ty = PITCH.y + PITCH.h / 2 + (p.y < PITCH.y + PITCH.h / 2 ? 60 : -60) * 0.4;
      speed = speedBase * 0.95;
      if (goalDist < 300 * diff.aiShot + 60 && p.shotCooldown <= 0) {
        const ang = Math.atan2((PITCH.y + PITCH.h / 2) - p.y + (p.id % 2 === 0 ? -34 : 34), attackX - p.x);
        const power = PHYSICS.shotMin + (1 - goalDist / 340) * 5;
        kickBall(ball, p.x, p.y, ang, power, 2.5, p);
        ball.lastTouch = p.side;
        p.hasBall = false;
        p.shotCooldown = 50;
        onEvent({ type: 'shot', side: p.side, power });
      } else if ((presser.dist < 55 || Math.random() < 0.006) && p.passCooldown <= 0) {
        const target = bestPassTarget(p, team, foes, ball);
        if (target) {
          const ang = Math.atan2(target.y - p.y, target.x - p.x);
          const d = Math.hypot(target.x - p.x, target.y - p.y);
          kickBall(ball, p.x, p.y, ang, Math.min(PHYSICS.passSpeed, 4 + d * 0.012), 0, p);
          ball.lastTouch = p.side;
          p.hasBall = false;
          p.passCooldown = 40;
          onEvent({ type: 'pass', side: p.side });
        }
      }
    } else if (p === chaser && chaseDist < 420) {
      // Closest outfield player presses the ball.
      tx = ball.x;
      ty = ball.y;
      speed = speedBase * 1.08;
      sprint = true;
    } else {
      // Off the ball: hold a shifted formation, leaning toward the ball.
      const lean = (ball.x - (PITCH.x + PITCH.w / 2)) * 0.22 * dir;
      const leanY = (ball.y - (PITCH.y + PITCH.h / 2)) * 0.18;
      tx = p.homeX + lean + (carrier ? dir * 40 : 0);
      ty = p.homeY + leanY;
      // A forward makes a run behind the defence when their side has the ball.
      if (carrier && p.role === 'fw') {
        tx = p.homeX + dir * 150;
      }
      speed = speedBase * 0.85;
    }

    // Stamina: sprinting drains, everything else recovers.
    if (sprint && p.stamina > 0) {
      p.stamina = Math.max(0, p.stamina - PHYSICS.sprintDrain * dt);
      p.sprinting = true;
    } else {
      p.stamina = Math.min(100, p.stamina + PHYSICS.staminaRegen * dt);
      p.sprinting = false;
    }
    const effSpeed = speed * (p.sprinting ? PHYSICS.sprintSpeed / PHYSICS.playerSpeed : 1);
    movePlayer(p, tx, ty, effSpeed, dt);
  }

  // Trapping: a player close to a grounded ball takes it — except the kicker
  // of that same ball for a beat, so a pass does not bounce straight back.
  const now = performance.now();
  for (const p of team) {
    if (p === ball.kicker && now - (ball.kickedAt || 0) < 300) continue;
    if (canTrap(p, ball) && !ballOwnedByEither(team, foes)) {
      p.hasBall = true;
      ball.lastTouch = p.side;
      ball.kicker = null;
      ball.possessedAt = now;
      ball.vx = 0;
      ball.vy = 0;
      ball.x = p.x + Math.cos(p.face) * (PLAYER_R + BALL_R + 1);
      ball.y = p.y + Math.sin(p.face) * (PLAYER_R + BALL_R + 1);
    }
  }
}

function ballOwnedByEither(a, b) {
  return a.some((p) => p.hasBall) || b.some((p) => p.hasBall);
}

// The controlled player dribbles the ball: it sticks to their feet, inside the
// pitch — a carrier at the touchline cannot push the ball into the stands.
export function dribbleBall(p, ball) {
  ball.x = p.x + Math.cos(p.face) * (PLAYER_R + BALL_R + 1);
  ball.y = p.y + Math.sin(p.face) * (PLAYER_R + BALL_R + 1);
  ball.x = Math.max(PITCH.x - 4, Math.min(PITCH.x + PITCH.w + 4, ball.x));
  ball.y = Math.max(PITCH.y + BALL_R, Math.min(PITCH.y + PITCH.h - BALL_R, ball.y));
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
}

export { clamp01 };

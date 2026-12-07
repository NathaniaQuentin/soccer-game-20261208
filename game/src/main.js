// Tidebreak Cup — main.js
// One clear job: the game itself — the loop, the screens, the rules (goals,
// the clock, possession, the cup bracket) and the player's shooting, passing
// and tackling. Everything else lives in its own module.

import { CANVAS_H, CANVAS_W, CUP_ROUNDS, DIFFICULTIES, GOAL_Y0, GOAL_Y1, MATCH, PHYSICS, PITCH, PLAYER_R, BALL_R, TEAMS } from './config.js';
import { mulberry32 } from './random.js';
import { axis, bindInput, consumeClick, keys, pressed } from './input.js';
import { ensureAudio, isMuted, sfxClick, sfxGoal, sfxKick, sfxPass, sfxSave, sfxWhistle, startCrowdBed, toggleMute } from './audio.js';
import { canTrap, kickBall, makeBall, nearestToBall, separatePlayers, updateBall } from './physics.js';
import { dribbleBall as dribbleFor, makeTeam, resetPositions, updateTeamAI } from './teams.js';
import { drawBall, drawBracket, drawFullTime, drawHUD, drawPitch, drawPlayers, drawTitle } from './render.js';
import { formatClock, TITLE_MENU, nextMenuIndex } from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
bindInput(canvas);

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const seed = Number(params.get('seed') || '1');

const state = {
  screen: 'title', // title | bracket | playing | paused | fulltime
  menuIndex: 0,
  difficulty: 'pro',
  howTo: false,
  mode: 'quick',
  cupRound: 0,
  cup: CUP_ROUNDS.map((r) => ({ ...r, result: null, score: '' })),
  cupWon: false,
  score: { home: 0, away: 0 },
  clockMs: MATCH.quickSeconds * 1000,
  extraTime: false,
  banner: null,
  bannerAge: 0,
  charging: 0,
  chargeStart: 0,
  controlled: null,
  stats: freshStats(),
  possHome: 0,
  possAway: 0,
  time: 0,
  excitement: 0.05,
  kickoffTimer: 0,
  kickoffSide: 'home',
  awayName: TEAMS.away.name,
  awayShort: TEAMS.away.short,
  won: false,
  draw: false,
  resultLine: '',
  nextLine: '',
  difficulties: DIFFICULTIES,
};

let home = makeTeam('home', TEAMS.home.shirt, TEAMS.home.trim, TEAMS.home.keeper);
let away = makeTeam('away', TEAMS.away.shirt, TEAMS.away.trim, TEAMS.away.keeper);
let ball = makeBall();
let lastPossession = null;
let prevKeys = new Set();
let audioStarted = false;

function freshStats() {
  return { shotsHome: 0, shotsAway: 0, onTargetHome: 0, onTargetAway: 0, passesHome: 0, passesAway: 0 };
}

function diff() {
  return DIFFICULTIES.find((d) => d.id === state.difficulty) || DIFFICULTIES[1];
}

function armAudio() {
  if (audioStarted) return;
  audioStarted = true;
  ensureAudio();
  startCrowdBed();
}
window.addEventListener('keydown', armAudio, { once: true });
window.addEventListener('mousedown', armAudio, { once: true });

function edge(key) {
  return keys.has(key) && !prevKeys.has(key);
}

function startMatch(mode) {
  state.mode = mode;
  state.score = { home: 0, away: 0 };
  state.stats = freshStats();
  state.possHome = 0;
  state.possAway = 0;
  state.extraTime = false;
  state.cupWon = false;
  state.banner = null;
  state.charging = 0;
  const seconds = mode === 'cup' ? MATCH.cupSeconds : MATCH.quickSeconds;
  state.clockMs = seconds * 1000;
  if (mode === 'cup') {
    const round = CUP_ROUNDS[state.cupRound];
    state.awayName = round.opponent;
    state.awayShort = round.opponent.split(' ').map((w) => w[0]).join('').slice(0, 4).toUpperCase();
    away = makeTeam('away', round.shirt, '#fecaca', '#10b981');
  } else {
    state.awayName = TEAMS.away.name;
    state.awayShort = TEAMS.away.short;
    away = makeTeam('away', TEAMS.away.shirt, TEAMS.away.trim, TEAMS.away.keeper);
  }
  home = makeTeam('home', TEAMS.home.shirt, TEAMS.home.trim, TEAMS.home.keeper);
  ball = makeBall();
  const taker = resetPositions(home, away, 'home');
  taker.hasBall = true;
  ball.possessedAt = performance.now();
  state.controlled = taker;
  lastPossession = 'home';
  state.kickoffTimer = MATCH.kickoffMs;
  state.screen = 'playing';
  sfxWhistle(1);
}

function startCup() {
  state.cupRound = 0;
  state.cup = CUP_ROUNDS.map((r) => ({ ...r, result: null, score: '' }));
  state.screen = 'bracket';
}

function roundLabel() {
  if (state.mode === 'quick') return 'QUICK MATCH';
  const r = CUP_ROUNDS[state.cupRound];
  return `${r.name.toUpperCase()}  •  ${state.extraTime ? 'GOLDEN GOAL' : 'CUP'}`;
}

function onAIEvent(ev) {
  if (ev.type === 'shot') {
    if (ev.side === 'home') state.stats.shotsHome++;
    else state.stats.shotsAway++;
    sfxKick(Math.min(1, ev.power / 10));
  } else if (ev.type === 'pass') {
    if (ev.side === 'home') state.stats.passesHome++;
    else state.stats.passesAway++;
    sfxPass();
  }
}

function scoreGoal(side) {
  // side is the team that scored. A goal is on target by definition.
  if (side === 'home') {
    state.score.home++;
    state.stats.onTargetHome++;
  } else {
    state.score.away++;
    state.stats.onTargetAway++;
  }
  state.excitement = 1;
  const scorer = side === 'home' ? state.controlled : nearestToBall(side === 'home' ? home : away, ball).player;
  state.banner = {
    title: 'GOAL!',
    sub: side === 'home'
      ? `Cobalt Tide score — #${scorer ? scorer.num : 9} rifles it home`
      : `${state.awayName} score — the crowd goes quiet`,
  };
  state.bannerAge = 0;
  sfxGoal();
  if (state.extraTime) {
    // Golden goal: the match ends at once.
    setTimeout(() => finishMatch(), 1900);
  }
}

function kickoff(side) {
  ball = makeBall();
  const taker = resetPositions(home, away, side);
  taker.hasBall = true;
  ball.possessedAt = performance.now();
  if (side === 'home') state.controlled = taker;
  lastPossession = side;
  state.kickoffTimer = MATCH.kickoffMs;
}

function finishMatch() {
  const { home: h, away: a } = state.score;
  state.won = h > a;
  state.draw = h === a;
  state.screen = 'fulltime';
  sfxWhistle(3);
  const st = state.stats;
  const possHome = state.possHome + state.possAway > 0
    ? Math.round((state.possHome / (state.possHome + state.possAway)) * 100)
    : 50;
  state.stats.possHome = possHome;
  if (state.mode === 'cup') {
    const round = state.cup[state.cupRound];
    const scoreStr = `${h}–${a}`;
    if (state.won) {
      round.result = 'win';
      round.score = scoreStr;
      if (state.cupRound === CUP_ROUNDS.length - 1) {
        state.cupWon = true;
        state.resultLine = 'Three rounds, three wins — the cup is yours.';
        state.nextLine = 'Press R to lift it again, or Esc for the title.';
      } else {
        state.resultLine = `${round.name} won ${scoreStr} — one round closer to the cup.`;
        state.nextLine = 'Press Enter for the next round, or R to replay this one.';
      }
    } else if (state.draw) {
      // Extra time ended level: more shots on target advances.
      const advance = st.onTargetHome >= st.onTargetAway;
      round.result = advance ? 'win' : 'loss';
      round.score = `${scoreStr} (OT ${st.onTargetHome}–${st.onTargetAway})`;
      if (advance) {
        state.won = true;
        state.draw = false;
        if (state.cupRound === CUP_ROUNDS.length - 1) {
          state.cupWon = true;
          state.resultLine = 'Level after golden goal — more shots on target lifts the cup.';
          state.nextLine = 'Press R to lift it again, or Esc for the title.';
        } else {
          state.resultLine = `Level after golden goal — ${st.onTargetHome} shots on target to ${st.onTargetAway} sends you through.`;
          state.nextLine = 'Press Enter for the next round, or R to replay this one.';
        }
      } else {
        state.resultLine = `Level after golden goal — ${state.awayName} had more shots on target. The cup run ends here.`;
        state.nextLine = 'Press R to try the cup again, or Esc for the title.';
      }
    } else {
      round.result = 'loss';
      round.score = scoreStr;
      state.resultLine = `${round.name} lost ${scoreStr} — the cup run ends here.`;
      state.nextLine = 'Press R to try the cup again, or Esc for the title.';
    }
  } else {
    state.resultLine = state.won
      ? 'Three points under the lights — a fine night for Cobalt Tide.'
      : state.draw
        ? 'Honours even after two minutes of end-to-end soccer.'
        : 'The Kestrels take this one — run it back and settle the score.';
    state.nextLine = 'Press R for another match, or Esc for the title.';
  }
}

function updatePlaying(dt) {
  const d = diff();
  // Clock: paused during goal banners and kickoff.
  if (!state.banner && state.kickoffTimer <= 0) {
    state.clockMs -= dt * 16.6667;
    if (state.clockMs <= 0) {
      state.clockMs = 0;
      if (state.mode === 'cup' && state.score.home === state.score.away && !state.extraTime) {
        state.extraTime = true;
        state.clockMs = MATCH.extraSeconds * 1000;
        state.banner = { title: 'GOLDEN GOAL', sub: 'Next goal wins — 30 seconds on the clock' };
        state.bannerAge = 0;
        sfxWhistle(2);
      } else {
        finishMatch();
        return;
      }
    }
  }
  if (state.kickoffTimer > 0) state.kickoffTimer -= dt * 16.6667;
  if (state.banner) {
    state.bannerAge += dt * 16.6667;
    if (state.bannerAge > MATCH.goalCelebrateMs && !state.extraTime) {
      state.banner = null;
      // The conceding side kicks off.
      kickoff(ball.lastTouch === 'home' ? 'away' : 'home');
    } else if (state.bannerAge > MATCH.goalCelebrateMs && state.extraTime) {
      state.banner = null;
    }
  }
  state.excitement = Math.max(0.05, state.excitement - dt * 0.00667);

  // --- The controlled player ---
  const ctrl = state.controlled;
  if (ctrl && state.kickoffTimer <= 0 && !state.banner) {
    const mv = axis();
    const sprinting = (pressed('shift')) && ctrl.stamina > 0 && (mv.x !== 0 || mv.y !== 0);
    const speed = PHYSICS.playerSpeed * (sprinting ? PHYSICS.sprintSpeed / PHYSICS.playerSpeed : 1);
    if (mv.x !== 0 || mv.y !== 0) {
      ctrl.x += mv.x * speed * dt;
      ctrl.y += mv.y * speed * dt;
      ctrl.face = Math.atan2(mv.y, mv.x);
      ctrl.x = Math.max(PITCH.x - 14, Math.min(PITCH.x + PITCH.w + 14, ctrl.x));
      ctrl.y = Math.max(PITCH.y + 6, Math.min(PITCH.y + PITCH.h - 6, ctrl.y));
    }
    ctrl.sprinting = sprinting;
    if (sprinting) ctrl.stamina = Math.max(0, ctrl.stamina - PHYSICS.sprintDrain * dt);
    else ctrl.stamina = Math.min(100, ctrl.stamina + PHYSICS.staminaRegen * dt);

    // Shot charge: hold Space, release to shoot at the goal mouth.
    // The growth line must not run in the same frame the charge starts,
    // or it would divide a zero elapsed time and pin the meter at zero.
    if (edge(' ')) {
      state.chargeStart = state.time;
      state.charging = 0.01;
      armAudio();
    } else if (keys.has(' ') && state.charging > 0) {
      state.charging = Math.min(1, (state.time - state.chargeStart) / PHYSICS.shotChargeMs);
    }
    if (!keys.has(' ') && prevKeys.has(' ') && state.charging > 0 && ctrl.hasBall) {
      const power = PHYSICS.shotMin + state.charging * (PHYSICS.shotMax - PHYSICS.shotMin);
      const aimY = Math.max(GOAL_Y0 + 12, Math.min(GOAL_Y1 - 12, 360 + (Math.random() - 0.5) * 90));
      const gx = PITCH.x + PITCH.w;
      const ang = Math.atan2(aimY - ctrl.y, gx - ctrl.x);
      kickBall(ball, ctrl.x, ctrl.y, ang, power, 0.6 + power * 0.22, ctrl);
      ball.lastTouch = 'home';
      ctrl.hasBall = false;
      state.stats.shotsHome++;
      state.charging = 0;
      sfxKick(Math.min(1, power / 10));
    }
    if (!keys.has(' ') && prevKeys.has(' ')) state.charging = 0;

    // Pass with X: to the best-placed teammate.
    if (edge('x') && ctrl.hasBall) {
      const target = bestPass(ctrl, home, away);
      if (target) {
        const ang = Math.atan2(target.y - ctrl.y, target.x - ctrl.x);
        const dist = Math.hypot(target.x - ctrl.x, target.y - ctrl.y);
        kickBall(ball, ctrl.x, ctrl.y, ang, Math.min(PHYSICS.passSpeed, 4 + dist * 0.012), 0, ctrl);
        ball.lastTouch = 'home';
        ctrl.hasBall = false;
        state.stats.passesHome++;
        sfxPass();
      }
    }
    // Mouse click: shoot at the clicked spot.
    const click = consumeClick();
    if (click && ctrl.hasBall) {
      const ang = Math.atan2(click.y - ctrl.y, click.x - ctrl.x);
      const dist = Math.hypot(click.x - ctrl.x, click.y - ctrl.y);
      const power = Math.min(PHYSICS.shotMax, Math.max(PHYSICS.shotMin, 5 + dist * 0.012));
      kickBall(ball, ctrl.x, ctrl.y, ang, power, 0.6 + power * 0.22, ctrl);
      ball.lastTouch = 'home';
      ctrl.hasBall = false;
      state.stats.shotsHome++;
      sfxKick(Math.min(1, power / 10));
    }
    // Cycle control with Tab.
    if (edge('tab')) {
      const idx = home.indexOf(ctrl);
      state.controlled = home[(idx + 1) % home.length];
      sfxClick();
    }
  }

  // --- AI for both sides (the controlled player is skipped) ---
  updateTeamAI(home, away, ball, d, dt, onAIEvent, state.controlled);
  updateTeamAI(away, home, ball, d, dt, onAIEvent, null);

  // --- Tackling: a defender touching the carrier wins the ball ---
  // The kickoff freeze is sacred: nobody steals the ball before play starts.
  if (state.kickoffTimer <= 0) {
    stealCheck(home, away);
    stealCheck(away, home);
  }

  // --- The ball follows whoever carries it, then moves on its own ---
  // Bodies never stack: overlapping players are pushed apart each frame.
  separatePlayers([...home, ...away]);
  for (const p of [...home, ...away]) {
    p.x = Math.max(PITCH.x - 14, Math.min(PITCH.x + PITCH.w + 14, p.x));
    p.y = Math.max(PITCH.y + 6, Math.min(PITCH.y + PITCH.h - 6, p.y));
  }
  const carrier = [...home, ...away].find((p) => p.hasBall);
  if (carrier) {
    dribbleFor(carrier, ball);
    if (carrier.side === 'home') state.possHome += dt * 16.6667;
    else state.possAway += dt * 16.6667;
    // Control follows possession: nearest home player to the ball.
    if (carrier.side === 'home' && state.controlled !== carrier) {
      state.controlled = nearestToBall(home, ball).player;
    } else if (carrier.side === 'away') {
      state.controlled = nearestToBall(home, ball).player;
    }
  } else {
    updateBall(ball, dt);
  }

  // --- Goals: the ball through a mouth, under the bar ---
  const inMouth = ball.y > GOAL_Y0 && ball.y < GOAL_Y1;
  if (inMouth && ball.z < 26 && ball.x < PITCH.x - 4 && !state.banner) {
    scoreGoal('away');
  } else if (inMouth && ball.z < 26 && ball.x > PITCH.x + PITCH.w + 4 && !state.banner) {
    scoreGoal('home');
  }

  // Keeper save counts as a shot on target.
  if (ball.lastTouch) {
    const gk = (ball.lastTouch === 'home' ? away : home)[0];
    if (canTrap(gk, ball) && Math.abs(ball.vx) > 6) {
      if (ball.lastTouch === 'home') state.stats.onTargetAway++;
      else state.stats.onTargetHome++;
      sfxSave();
    }
  }

  // Pause / mute.
  if (edge('p')) {
    state.screen = 'paused';
    sfxClick();
  }
  if (edge('m')) toggleMute();
}

function bestPass(p, mates, foes) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === p) continue;
    const dx = m.x - p.x;
    const dy = m.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 40 || dist > 420) continue;
    let foeNear = 0;
    for (const f of foes) if (Math.hypot(f.x - m.x, f.y - m.y) < 70) foeNear++;
    const score = dx * 0.6 - dist * 0.12 - foeNear * 30 + (m.role === 'fw' ? 12 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

function stealCheck(team, foes) {
  const carrier = foes.find((p) => p.hasBall);
  if (!carrier || ball.z > 14) return;
  // Fresh possession is safe for a beat, so the ball never ping-pongs.
  if (performance.now() - (ball.possessedAt || 0) < 350) return;
  for (const p of team) {
    const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
    if (d < 22 && Math.random() < 0.04) {
      carrier.hasBall = false;
      p.hasBall = true;
      ball.lastTouch = p.side;
      ball.possessedAt = performance.now();
      if (p.side === 'home') state.controlled = p;
      break;
    }
  }
}

function updateTitle(dt) {
  if (state.howTo) {
    if (edge('3') || edge('escape')) {
      state.howTo = false;
      sfxClick();
    }
    return;
  }
  if (edge('arrowup') || edge('w')) {
    state.menuIndex = nextMenuIndex(state.menuIndex, -1, TITLE_MENU.length);
    sfxClick();
  }
  if (edge('arrowdown') || edge('s')) {
    state.menuIndex = nextMenuIndex(state.menuIndex, 1, TITLE_MENU.length);
    sfxClick();
  }
  if (edge('1') || (edge('enter') && state.menuIndex === 0)) startMatch('quick');
  if (edge('2') || (edge('enter') && state.menuIndex === 1)) startCup();
  if (edge('3') || (edge('enter') && state.menuIndex === 2)) {
    state.howTo = true;
    sfxClick();
  }
  if (edge('4')) state.difficulty = 'amateur';
  if (edge('5')) state.difficulty = 'pro';
  if (edge('6')) state.difficulty = 'legend';
  if (edge('m')) toggleMute();
}

function updateBracket() {
  if (edge('enter')) {
    if (state.cupRound < CUP_ROUNDS.length) startMatch('cup');
  }
  if (edge('escape')) state.screen = 'title';
}

function updateFullTime() {
  if (edge('r')) {
    if (state.mode === 'quick') startMatch('quick');
    else if (state.cupWon) startCup();
    else if (state.won) {
      state.cupRound = Math.min(state.cupRound + 1, CUP_ROUNDS.length - 1);
      state.screen = 'bracket';
    } else startCup();
  }
  if (edge('enter') && state.mode === 'cup' && state.won && !state.cupWon) {
    state.cupRound = Math.min(state.cupRound + 1, CUP_ROUNDS.length - 1);
    state.screen = 'bracket';
  }
  if (edge('escape')) state.screen = 'title';
}

function updatePaused() {
  if (edge('p') || edge('escape')) {
    state.screen = 'playing';
    sfxClick();
  }
  if (edge('m')) toggleMute();
}

function draw() {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  const s = {
    ...state,
    score: state.score,
    clockText: formatClock(state.clockMs),
    roundLabel: roundLabel(),
    controlled: state.controlled,
    stats: state.stats,
    cup: state.cup,
  };
  if (state.screen === 'title') drawTitle(ctx, s, state.time);
  else if (state.screen === 'bracket') drawBracket(ctx, s);
  else if (state.screen === 'fulltime') drawFullTime(ctx, s);
  else {
    drawPitch(ctx, state.time, state.excitement);
    drawPlayers(ctx, [...home, ...away], state.controlled, state.time);
    drawBall(ctx, ball);
    drawHUD(ctx, s);
  }
}

let last = 0;
function loop(t) {
  const dtMs = Math.min(50, t - last || 16);
  last = t;
  // dt is frames at 60fps: speeds are px per frame, so the game runs at the
  // same pace on any display. Millisecond timers use dtMs.
  const dt = dtMs / 16.6667;
  state.time += dtMs;
  if (state.screen === 'title') updateTitle(dt);
  else if (state.screen === 'bracket') updateBracket();
  else if (state.screen === 'playing') updatePlaying(dt);
  else if (state.screen === 'paused') updatePaused();
  else if (state.screen === 'fulltime') updateFullTime();
  draw();
  prevKeys = new Set(keys);
  requestAnimationFrame(loop);
}

// ---- Scripted scenes for screenshots: ?shot=title|play|goal|final&seed=N ----
function setupShot(name) {
  const rng = mulberry32(seed * 7919 + 13);
  if (name === 'play' || name === 'goal') {
    startMatch('quick');
    state.score = name === 'goal' ? { home: 2, away: 1 } : { home: 1, away: 0 };
    state.clockMs = name === 'goal' ? 41000 : 53000;
    state.stats = { shotsHome: 6, shotsAway: 4, onTargetHome: 3, onTargetAway: 2, passesHome: 18, passesAway: 14, possHome: 58 };
    // Stage the scene: home striker dribbling at the edge of the box.
    const st = home[4];
    st.x = 1020 + rng() * 30;
    st.y = 350 + rng() * 40;
    st.hasBall = true;
    state.controlled = st;
    home.forEach((p) => { if (p !== st) p.hasBall = false; });
    away.forEach((p) => { p.hasBall = false; });
    away[3].x = 980;
    away[3].y = 330;
    away[1].x = 940;
    away[1].y = 420;
    ball.x = st.x + 20;
    ball.y = st.y;
    ball.vx = 0;
    ball.vy = 0;
    ball.possessedAt = performance.now();
    state.kickoffTimer = 0;
    if (name === 'goal') {
      state.banner = { title: 'GOAL!', sub: 'Cobalt Tide score — #5 rifles it home' };
      state.bannerAge = 900;
      state.excitement = 1;
      ball.x = PITCH.x + PITCH.w + 12;
      ball.y = 360;
    }
  } else if (name === 'final') {
    startMatch('quick');
    state.score = { home: 3, away: 2 };
    state.stats = { shotsHome: 11, shotsAway: 8, onTargetHome: 6, onTargetAway: 4, passesHome: 34, passesAway: 27, possHome: 57 };
    state.won = true;
    state.draw = false;
    state.resultLine = 'Three points under the lights — a fine night for Cobalt Tide.';
    state.nextLine = 'Press R for another match, or Esc for the title.';
    state.screen = 'fulltime';
  }
}

if (shotMode) setupShot(shotMode);

// Test handle: the playtest script drives the game through this.
window.__tidebreak = {
  state,
  startMatch,
  startCup,
  finishMatch,
  get home() { return home; },
  get away() { return away; },
  get ball() { return ball; },
};

requestAnimationFrame(loop);

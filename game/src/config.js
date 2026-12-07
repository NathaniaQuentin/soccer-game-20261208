// Tidebreak Cup — config.js
// One clear job: every tunable number for the pitch, the teams, the match
// clock, the physics and the difficulties, in one place.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The pitch: x 80..1200, y 90..630. Goals sit on the left and right lines.
export const PITCH = { x: 80, y: 90, w: 1120, h: 540 };
export const GOAL = { halfHeight: 70, depth: 26, post: 5 };
export const GOAL_Y0 = 290; // goal mouth: y 290..430, centre 360
export const GOAL_Y1 = 430;

export const PLAYER_R = 14;
export const BALL_R = 8;

export const MATCH = {
  quickSeconds: 120, // 2:00 quick match
  cupSeconds: 90, // 1:30 cup matches keep the bracket moving
  extraSeconds: 30, // golden-goal extra time on a cup draw
  goalCelebrateMs: 1800,
  kickoffMs: 1200,
};

// Two original clubs. Home attacks right, away attacks left.
export const TEAMS = {
  home: {
    name: 'Cobalt Tide',
    short: 'TIDE',
    shirt: '#2563eb',
    trim: '#bfdbfe',
    keeper: '#f59e0b',
  },
  away: {
    name: 'Crimson Kestrels',
    short: 'KEST',
    shirt: '#dc2626',
    trim: '#fecaca',
    keeper: '#10b981',
  },
};

// Cup bracket: three rounds, each a tougher away side.
export const CUP_ROUNDS = [
  { name: 'Quarter-final', opponent: 'Cinder Foxes', shirt: '#ea580c' },
  { name: 'Semi-final', opponent: 'Harbor Kestrels', shirt: '#7c3aed' },
  { name: 'The Final', opponent: 'Aurora Rovers', shirt: '#0891b2' },
];

export const DIFFICULTIES = [
  { id: 'amateur', label: 'Amateur', aiSpeed: 0.82, aiShot: 0.55, gk: 0.7, desc: 'Relaxed pace, forgiving keeper' },
  { id: 'pro', label: 'Pro', aiSpeed: 1.0, aiShot: 0.8, gk: 1.0, desc: 'Even contest, sharp keeper' },
  { id: 'legend', label: 'Legend', aiSpeed: 1.18, aiShot: 1.0, gk: 1.3, desc: 'Fast press, brick-wall keeper' },
];

export const PHYSICS = {
  ballFriction: 0.985,
  ballMaxSpeed: 14,
  passSpeed: 7.5,
  shotMin: 6,
  shotMax: 13,
  shotChargeMs: 650,
  playerSpeed: 2.6,
  sprintSpeed: 3.9,
  sprintDrain: 0.9,
  staminaRegen: 0.35,
  tackleRange: 26,
  gravity: 0.28,
};

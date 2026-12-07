// Tidebreak Cup — audio.js
// One clear job: every sound is synthesized with WebAudio — no audio files,
// no copyrighted music. Kick thump, whistle, crowd cheer, goal horn, UI blip,
// and a low crowd bed under play.

let ctx = null;
let muted = false;
let bedNodes = null;

export function ensureAudio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (bedNodes) bedNodes.gain.gain.value = muted ? 0 : 0.05;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq0, freq1, dur, type, vol, when = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, freq1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq, when = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = filterFreq;
  f.Q.value = 0.6;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t);
}

export function sfxKick(power = 1) {
  tone(140, 55, 0.12, 'sine', 0.25 * power);
  noiseBurst(0.06, 0.12 * power, 900);
}

export function sfxPass() {
  tone(300, 180, 0.07, 'triangle', 0.12);
}

export function sfxWhistle(blasts = 1) {
  for (let i = 0; i < blasts; i++) {
    tone(2350, 2250, 0.28, 'square', 0.08, i * 0.35);
    tone(2480, 2400, 0.28, 'square', 0.05, i * 0.35);
  }
}

export function sfxGoal() {
  // Horn chord, then the crowd roars.
  tone(196, 196, 0.7, 'sawtooth', 0.14);
  tone(262, 262, 0.7, 'sawtooth', 0.12);
  tone(330, 330, 0.7, 'sawtooth', 0.1);
  noiseBurst(1.6, 0.5, 1100, 0.05);
  noiseBurst(1.2, 0.35, 700, 0.25);
}

export function sfxClick() {
  tone(660, 520, 0.06, 'square', 0.07);
}

export function sfxSave() {
  noiseBurst(0.25, 0.3, 1600);
  tone(520, 300, 0.15, 'triangle', 0.1);
}

export function startCrowdBed() {
  if (!ctx || bedNodes) return;
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 420;
  const g = ctx.createGain();
  g.gain.value = muted ? 0 : 0.05;
  src.connect(f).connect(g).connect(ctx.destination);
  src.start();
  bedNodes = { src, gain: g };
}

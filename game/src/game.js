// Emberfall — the simulation: one state, one fixed step, no rendering here.
// The loop in main.js calls stepGame 60 times a second; shots.js drives the
// same step with an autopilot, so a screenshot is a real game played forward.
//
// A run: gather by day, survive the night's wave, dawn scores a survived night
// and scatters fresh resources. Hunger drains always; at zero it eats health.
// Death comes from enemy bites or from starving — never from one touch.

import { DAY_LENGTH, FIELD, NIGHT_LENGTH, SCORE } from './config.js';
import { createRandom } from './random.js';
import { createPlayer, eatFood, hurtPlayer, tryAttack, updatePlayer } from './player.js';
import { spawnDayResources, updateGather } from './resources.js';
import { craftCampfire, craftTorch, craftTrap, updateCampfires } from './craft.js';
import { resolveSwing, updateEnemies } from './enemies.js';
import { startWave, updateWave } from './waves.js';
import { soundDawn, soundNightBell } from './audio.js';

export const EVENT_OVER = 1;
export const EVENT_HIT = 2;
export const EVENT_NIGHT = 4;
export const EVENT_DAY = 8;
export const EVENT_KILL = 16;

/** A fresh run from `seed`: the same seed deals the same world every time. */
export function createGame(seed) {
  const state = {
    seed,
    rng: createRandom(seed),
    time: 0,
    phase: 'day',
    phaseT: 0,
    day: 1,
    nightsSurvived: 0,
    score: 0,
    kills: 0,
    gathered: 0,
    player: createPlayer(),
    inventory: { wood: 2, food: 1, stone: 0 },
    resources: [],
    enemies: [],
    campfires: [{ x: FIELD.width / 2, y: FIELD.height / 2, fuel: 9999 }],
    traps: [],
    particles: [],
    floaters: [],
    waveQueue: [],
    waveTimer: 0,
    rain: 0,
    rainTarget: 0,
    message: '',
    messageT: 0,
    events: 0,
    over: false,
    touch: false,
    decor: [],
  };
  for (let i = 0; i < 46; i += 1) {
    state.decor.push({
      x: state.rng.range(20, FIELD.width - 20),
      y: state.rng.range(100, FIELD.height - 20),
      kind: state.rng.pick(['grass', 'grass', 'grass', 'flower', 'pebble']),
      s: state.rng.range(0.7, 1.4),
    });
  }
  spawnDayResources(state);
  return state;
}

/** Reset a state to a fresh run with the same seed. */
export function resetRun(state) {
  const fresh = createGame(state.seed);
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
}

function showMessage(state, text, seconds = 2.6) {
  state.message = text;
  state.messageT = seconds;
}

function beginNight(state) {
  state.phase = 'night';
  state.phaseT = 0;
  startWave(state);
  state.events |= EVENT_NIGHT;
  state.rainTarget = state.rng.next() < 0.45 ? state.rng.range(0.3, 0.7) : 0;
  showMessage(state, `Malam ${state.day} — gelombang datang! Bertahanlah sampai fajar.`, 3.2);
  soundNightBell();
}

function beginDay(state) {
  state.phase = 'day';
  state.phaseT = 0;
  state.day += 1;
  state.nightsSurvived += 1;
  state.score += SCORE.night;
  // Dawn burns the night away: whatever is left retreats.
  state.enemies = [];
  state.waveQueue = [];
  state.rainTarget = 0;
  spawnDayResources(state);
  state.events |= EVENT_DAY;
  showMessage(state, `Fajar hari ${state.day} — kamu selamat! +${SCORE.night} skor.`, 3.2);
  soundDawn();
}

/** Advance the world one fixed step. Returns the events of this step. */
export function stepGame(state, input, dt) {
  state.events = 0;
  if (state.over) return state.events;
  state.time += dt;
  state.phaseT += dt;

  if (state.phase === 'day' && state.phaseT >= DAY_LENGTH) beginNight(state);
  else if (state.phase === 'night' && state.phaseT >= NIGHT_LENGTH) beginDay(state);

  // Rain drifts toward its target, then holds.
  state.rain += (state.rainTarget - state.rain) * Math.min(1, dt * 0.5);
  if (state.phase === 'night' && state.rng.next() < dt * 0.02) {
    state.rainTarget = state.rng.next() < 0.5 ? state.rng.range(0.3, 0.7) : 0;
  }

  updatePlayer(state, input, dt);
  updateGather(state, input, dt);
  updateCampfires(state, dt);

  if (input.attack && tryAttack(state)) resolveSwing(state);
  if (input.eat) eatFood(state);
  if (input.craftTorch) craftTorch(state);
  if (input.craftCampfire) craftCampfire(state);
  if (input.craftTrap) craftTrap(state);

  if (state.phase === 'night') {
    updateWave(state, dt);
    updateEnemies(state, dt, (damage) => hurtPlayer(state, damage));
  }

  // Particles: embers rise, leaves fall, all fade.
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'ember') p.vy -= 30 * dt;
  }
  // Floating score texts rise and fade.
  for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
    const f = state.floaters[i];
    f.life -= dt;
    f.y -= 24 * dt;
    if (f.life <= 0) state.floaters.splice(i, 1);
  }
  if (state.messageT > 0) state.messageT -= dt;

  return state.events;
}

/** How far through the current phase, 0 to 1 — the sun/moon dial in the HUD. */
export function phaseProgress(state) {
  const length = state.phase === 'day' ? DAY_LENGTH : NIGHT_LENGTH;
  return Math.min(1, state.phaseT / length);
}

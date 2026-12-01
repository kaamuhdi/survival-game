// Night waves: what arrives when the sun goes down, and how it grows. Night 1
// is a few wolves to learn on; shades join from night 2, brutes from night 3,
// and every night adds more of everything. A wave trickles in over the first
// seconds of the night rather than appearing all at once, so the player sees
// the danger coming.

import { spawnEnemy } from './enemies.js';

/** The wave for `night`: kinds and counts, before the trickle. */
export function waveForNight(night) {
  const wave = [];
  const wolves = Math.min(3 + night, 9);
  const shades = night >= 2 ? Math.min(1 + night, 6) : 0;
  const brutes = night >= 3 ? Math.min(night - 2, 3) : 0;
  for (let i = 0; i < wolves; i += 1) wave.push('wolf');
  for (let i = 0; i < shades; i += 1) wave.push('shade');
  for (let i = 0; i < brutes; i += 1) wave.push('brute');
  return wave;
}

/** Start the night's wave: queue the enemies to trickle in over the night. */
export function startWave(state) {
  const wave = waveForNight(state.day);
  // Shuffle with the run's own rng so a seed replays the same night.
  for (let i = wave.length - 1; i > 0; i -= 1) {
    const j = Math.floor(state.rng.next() * (i + 1));
    [wave[i], wave[j]] = [wave[j], wave[i]];
  }
  state.waveQueue = wave;
  state.waveTimer = 0;
}

/** Trickle the queued enemies in, one every few seconds at first. */
export function updateWave(state, dt) {
  if (!state.waveQueue || state.waveQueue.length === 0) return;
  state.waveTimer += dt;
  const interval = Math.max(1.2, 3.2 - state.day * 0.25);
  if (state.waveTimer >= interval) {
    state.waveTimer = 0;
    spawnEnemy(state, state.waveQueue.shift());
  }
}

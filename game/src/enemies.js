// The night's threats: ember wolves that run the player down, shades that
// drift in slow and hit hard, and brutes that arrive from the third night on.
// They chase the player, slow and burn inside campfire light, and snap the
// traps the player laid. The axe swing is resolved here too, since it is the
// enemies that feel it.

import { CAMPFIRE, ENEMY, FIELD, PLAYER } from './config.js';
import { checkTrap } from './craft.js';
import { soundHit, soundKill } from './audio.js';

/** Spawn one enemy of `kind` at the field's edge, away from the player. */
export function spawnEnemy(state, kind) {
  const rng = state.rng;
  const def = ENEMY[kind];
  const night = state.day;
  const hpScale = 1 + (night - 1) * 0.18;
  const speedScale = 1 + (night - 1) * 0.06;
  const side = rng.int(0, 3);
  let x = 0;
  let y = 0;
  if (side === 0) { x = rng.range(40, FIELD.width - 40); y = 70; }
  else if (side === 1) { x = rng.range(40, FIELD.width - 40); y = FIELD.height - 40; }
  else if (side === 2) { x = 40; y = rng.range(90, FIELD.height - 40); }
  else { x = FIELD.width - 40; y = rng.range(90, FIELD.height - 40); }
  state.enemies.push({
    kind, x, y,
    hp: Math.round(def.hp * hpScale),
    maxHp: Math.round(def.hp * hpScale),
    speed: def.speed * speedScale,
    attackT: 0,
    flash: 0,
    wobble: rng.range(0, Math.PI * 2),
  });
}

/**
 * The axe swing: every enemy inside range and inside the swing arc takes
 * damage. Returns how many were hit.
 */
export function resolveSwing(state) {
  const player = state.player;
  let hits = 0;
  for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
    const enemy = state.enemies[i];
    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > PLAYER.attackRange + ENEMY[enemy.kind].radius) continue;
    const angle = Math.atan2(dy, dx);
    let diff = angle - player.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > PLAYER.attackArc) continue;
    hits += 1;
    damageEnemy(state, i, PLAYER.attackDamage, true);
  }
  if (hits > 0) soundHit();
  return hits;
}

/** Damage enemy `index`; a kill scores, pops particles and may drop food. */
export function damageEnemy(state, index, damage, knockback = false) {
  const enemy = state.enemies[index];
  enemy.hp -= damage;
  enemy.flash = 0.12;
  if (knockback) {
    const player = state.player;
    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    const dist = Math.hypot(dx, dy) || 1;
    enemy.x += (dx / dist) * 26;
    enemy.y += (dy / dist) * 26;
  }
  if (enemy.hp > 0) return false;
  const def = ENEMY[enemy.kind];
  state.kills += 1;
  state.score += def.score;
  state.floaters.push({ x: enemy.x, y: enemy.y - 20, text: `+${def.score}`, life: 0.9, maxLife: 0.9, color: '#ffd23e' });
  for (let i = 0; i < 12; i += 1) {
    state.particles.push({
      x: enemy.x, y: enemy.y,
      vx: state.rng.range(-110, 110), vy: state.rng.range(-110, 30),
      life: 0.6, maxLife: 0.6, size: 4, color: def.color, kind: 'ember',
    });
  }
  if (state.rng.next() < 0.3) {
    state.resources.push({ kind: 'bush', x: enemy.x, y: enemy.y, amount: 1, shake: 0 });
  }
  state.enemies.splice(index, 1);
  state.events |= 16; // EVENT_KILL
  soundKill();
  return true;
}

/**
 * Advance every enemy one fixed step: chase the player, slowed and burned
 * inside campfire light, snap traps, and bite when close enough.
 */
export function updateEnemies(state, dt, onPlayerHit) {
  const player = state.player;
  for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
    const enemy = state.enemies[i];
    const def = ENEMY[enemy.kind];
    if (enemy.flash > 0) enemy.flash -= dt;

    const trapDamage = checkTrap(state, enemy);
    if (trapDamage > 0) {
      if (damageEnemy(state, i, trapDamage, false)) continue;
    }

    // Campfire light burns: enemies inside a fire's ring take damage and slow.
    let inFire = false;
    for (const fire of state.campfires) {
      const dx = enemy.x - fire.x;
      const dy = enemy.y - fire.y;
      if (dx * dx + dy * dy < CAMPFIRE.radius * CAMPFIRE.radius) {
        inFire = true;
        if (damageEnemy(state, i, CAMPFIRE.burn * dt, false)) break;
      }
    }
    if (i >= state.enemies.length || state.enemies[i] !== enemy) continue;

    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const dist = Math.hypot(dx, dy) || 1;
    const wobble = Math.sin(state.time * 3 + enemy.wobble) * 0.35;
    const angle = Math.atan2(dy, dx) + wobble;
    const speed = enemy.speed * (inFire ? 0.55 : 1);
    enemy.x += Math.cos(angle) * speed * dt;
    enemy.y += Math.sin(angle) * speed * dt;
    enemy.x = Math.max(20, Math.min(FIELD.width - 20, enemy.x));
    enemy.y = Math.max(70, Math.min(FIELD.height - 20, enemy.y));

    if (enemy.attackT > 0) enemy.attackT -= dt;
    if (dist < def.radius + PLAYER.radius + 6 && enemy.attackT <= 0) {
      enemy.attackT = 0.9;
      onPlayerHit(def.damage);
    }
  }
}

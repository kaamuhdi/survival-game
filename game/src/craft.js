// Crafting: what the gathered wood, stone and food turn into, and what each
// build costs. A torch widens the light the player carries; a campfire is a
// safe ring that burns enemies and mends the player; a trap waits on the
// ground and snaps the first enemy that steps on it.
//
// A choice that spends one resource to save another: wood spent on a trap is
// wood not spent on a campfire, and every build happens where the player
// stands, so placement is the decision.

import { CAMPFIRE, CRAFT, FIELD, PLAYER, TORCH_LIGHT, TRAP_DAMAGE } from './config.js';
import { soundCraft } from './audio.js';

/** The clickable craft buttons in the HUD (logical-field coordinates). */
export const CRAFT_BUTTONS = [
  { id: 'torch', label: 'Obor 2🪵', x: 940, y: 16, w: 88, h: 34 },
  { id: 'campfire', label: 'Api 5🪵 2🪨', x: 1036, y: 16, w: 116, h: 34 },
  { id: 'trap', label: 'Perangkap 3🪵', x: 1160, y: 16, w: 108, h: 34 },
];

/** True when the inventory can pay `cost`. */
export function canAfford(state, cost) {
  return state.inventory.wood >= cost.wood && state.inventory.stone >= cost.stone && state.inventory.food >= cost.food;
}

function pay(state, cost) {
  state.inventory.wood -= cost.wood;
  state.inventory.stone -= cost.stone;
  state.inventory.food -= cost.food;
}

/** Craft a torch: the light the player carries grows one level (max 2). */
export function craftTorch(state) {
  const player = state.player;
  if (player.torch >= 2 || state.over) return false;
  if (!canAfford(state, CRAFT.torch)) return false;
  pay(state, CRAFT.torch);
  player.torch += 1;
  state.floaters.push({ x: player.x, y: player.y - 26, text: `Obor lvl ${player.torch}!`, life: 1, maxLife: 1, color: '#ffd23e' });
  soundCraft();
  return true;
}

/** Build a campfire where the player stands (not too close to another). */
export function craftCampfire(state) {
  const player = state.player;
  if (state.over) return false;
  if (!canAfford(state, CRAFT.campfire)) return false;
  for (const fire of state.campfires) {
    if (Math.hypot(fire.x - player.x, fire.y - player.y) < 120) return false;
  }
  pay(state, CRAFT.campfire);
  state.campfires.push({ x: player.x, y: player.y, fuel: CAMPFIRE.fuel });
  state.floaters.push({ x: player.x, y: player.y - 26, text: 'Api unggun menyala!', life: 1, maxLife: 1, color: '#ff9a2e' });
  for (let i = 0; i < 14; i += 1) {
    state.particles.push({
      x: player.x + state.rng.range(-12, 12), y: player.y + state.rng.range(-6, 6),
      vx: state.rng.range(-12, 12), vy: state.rng.range(-70, -30),
      life: 0.8, maxLife: 0.8, size: 4, color: '#ff9a2e', kind: 'ember',
    });
  }
  soundCraft();
  return true;
}

/** Set a trap where the player stands. */
export function craftTrap(state) {
  const player = state.player;
  if (state.over) return false;
  if (!canAfford(state, CRAFT.trap)) return false;
  if (state.traps.length >= 6) return false;
  pay(state, CRAFT.trap);
  state.traps.push({ x: player.x, y: player.y, armed: true });
  state.floaters.push({ x: player.x, y: player.y - 26, text: 'Perangkap dipasang!', life: 1, maxLife: 1, color: '#c9a86a' });
  soundCraft();
  return true;
}

/** The light radius the player currently carries (torch level, or the bare minimum). */
export function playerLightRadius(state) {
  return TORCH_LIGHT[state.player.torch] ?? TORCH_LIGHT[0];
}

/** Campfires burn down over a night; a spent fire goes dark. */
export function updateCampfires(state, dt) {
  for (let i = state.campfires.length - 1; i >= 0; i -= 1) {
    const fire = state.campfires[i];
    if (state.phase === 'night') fire.fuel -= dt;
    if (fire.fuel <= 0) state.campfires.splice(i, 1);
    else if (state.rng.next() < dt * 6) {
      state.particles.push({
        x: fire.x + state.rng.range(-10, 10), y: fire.y - 4,
        vx: state.rng.range(-8, 8), vy: state.rng.range(-60, -25),
        life: 0.9, maxLife: 0.9, size: state.rng.range(2, 5), color: state.rng.next() < 0.5 ? '#ff9a2e' : '#ffd23e', kind: 'ember',
      });
    }
  }
}

/** A trap snaps when an enemy steps on it. Returns the damage dealt, or 0. */
export function checkTrap(state, enemy) {
  for (let i = state.traps.length - 1; i >= 0; i -= 1) {
    const trap = state.traps[i];
    if (!trap.armed) continue;
    const dx = enemy.x - trap.x;
    const dy = enemy.y - trap.y;
    if (dx * dx + dy * dy < 30 * 30) {
      trap.armed = false;
      state.traps.splice(i, 1);
      for (let k = 0; k < 10; k += 1) {
        state.particles.push({
          x: trap.x, y: trap.y,
          vx: state.rng.range(-120, 120), vy: state.rng.range(-120, 40),
          life: 0.4, maxLife: 0.4, size: 3, color: '#c9a86a', kind: 'leaf',
        });
      }
      return TRAP_DAMAGE;
    }
  }
  return 0;
}

/** Clamp helper shared by craft placement: keep a point inside the field. */
export function clampToField(x, y, margin = PLAYER.radius) {
  return {
    x: Math.max(margin, Math.min(FIELD.width - margin, x)),
    y: Math.max(margin, Math.min(FIELD.height - margin, y)),
  };
}

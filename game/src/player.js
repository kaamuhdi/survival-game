// The survivor: movement, stamina, hunger, health, the axe swing and eating.
// Everything here reads and writes `state.player` and `state.inventory`; the
// rules that touch the world (gathering, crafting, enemies) live in their own
// modules, so this file is only about the one character on screen.

import { CAMPFIRE, EAT, FIELD, PLAYER } from './config.js';
import { soundEat, soundHurt, soundSwing } from './audio.js';

/** The player as a run starts: at the home campfire, fed and rested. */
export function createPlayer() {
  return {
    x: FIELD.width / 2,
    y: FIELD.height / 2 + 90,
    hp: PLAYER.maxHp,
    hunger: PLAYER.maxHunger,
    stamina: PLAYER.maxStamina,
    facing: -Math.PI / 2,
    invuln: 0,
    attackT: 0,
    swingT: 0,
    torch: 0,
    moving: false,
  };
}

/** Damage the player unless a recent hit still protects them. Returns true when it landed. */
export function hurtPlayer(state, damage) {
  const player = state.player;
  if (player.invuln > 0 || state.over) return false;
  player.hp = Math.max(0, player.hp - damage);
  player.invuln = PLAYER.invulnerable;
  state.events |= 2; // EVENT_HIT
  state.floaters.push({ x: player.x, y: player.y - 26, text: `-${damage}`, life: 0.9, maxLife: 0.9, color: '#ff6b5e' });
  soundHurt();
  if (player.hp <= 0) {
    state.over = true;
    state.events |= 1; // EVENT_OVER
  }
  return true;
}

/** Eat one food: restores hunger and a little health. Returns true when eaten. */
export function eatFood(state) {
  const player = state.player;
  if (state.inventory.food <= 0 || state.over) return false;
  if (player.hunger >= PLAYER.maxHunger && player.hp >= PLAYER.maxHp) return false;
  state.inventory.food -= 1;
  player.hunger = Math.min(PLAYER.maxHunger, player.hunger + EAT.hunger);
  player.hp = Math.min(PLAYER.maxHp, player.hp + EAT.hp);
  state.floaters.push({ x: player.x, y: player.y - 26, text: `+${EAT.hunger} lapar`, life: 0.9, maxLife: 0.9, color: '#ffd23e' });
  soundEat();
  return true;
}

/** Start an axe swing if the cooldown allows it. */
export function tryAttack(state) {
  const player = state.player;
  if (player.attackT > 0 || state.over) return false;
  player.attackT = PLAYER.attackCooldown;
  player.swingT = 0.22;
  soundSwing();
  return true;
}

/**
 * Advance the player one fixed step: move (sprint costs stamina), drain hunger,
 * starve at zero hunger, rest-heal near a lit campfire, and tick the timers.
 */
export function updatePlayer(state, input, dt) {
  const player = state.player;
  if (state.over) return;

  const sprinting = input.sprint && player.stamina > 1 && (input.dx !== 0 || input.dy !== 0);
  const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.speed;
  player.x += input.dx * speed * dt;
  player.y += input.dy * speed * dt;
  player.x = Math.max(PLAYER.radius, Math.min(FIELD.width - PLAYER.radius, player.x));
  player.y = Math.max(PLAYER.radius + 56, Math.min(FIELD.height - PLAYER.radius, player.y));
  player.moving = input.dx !== 0 || input.dy !== 0;
  if (player.moving) player.facing = Math.atan2(input.dy, input.dx);

  if (sprinting) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
  else player.stamina = Math.min(PLAYER.maxStamina, player.stamina + PLAYER.staminaRegen * dt);

  player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt);
  if (player.hunger <= 0) {
    player.hp = Math.max(0, player.hp - PLAYER.starveDamage * dt);
    if (player.hp <= 0) {
      state.over = true;
      state.events |= 1; // EVENT_OVER
    }
  }

  // Resting beside a lit campfire slowly mends wounds.
  for (const fire of state.campfires) {
    const dx = player.x - fire.x;
    const dy = player.y - fire.y;
    if (dx * dx + dy * dy < CAMPFIRE.healRadius * CAMPFIRE.healRadius) {
      player.hp = Math.min(PLAYER.maxHp, player.hp + PLAYER.healAtFire * dt);
      break;
    }
  }

  if (player.invuln > 0) player.invuln -= dt;
  if (player.attackT > 0) player.attackT -= dt;
  if (player.swingT > 0) player.swingT -= dt;
}

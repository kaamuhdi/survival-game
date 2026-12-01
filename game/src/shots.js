// The screenshot scenes behind ?shot=start|day|night|gameover. Each one plays
// the real rules forward from a fresh run for a fixed number of steps, steered
// by a simple autopilot (gather the nearest node by day, fight beside the
// campfire by night), so the frame is what a short game really looks like and
// the same seed always gives the same frame.

import { STEP } from './config.js';
import { EVENT_OVER, resetRun, stepGame } from './game.js';
import { nearestResource } from './resources.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const DAY_SECONDS = 24;
const NIGHT_SECONDS = 54;
const END_LIMIT_SECONDS = 600;

function idleInput() {
  return { dx: 0, dy: 0, sprint: false, gather: false, attack: false, eat: false, craftTorch: false, craftCampfire: false, craftTrap: false };
}

/** Steer toward (tx, ty); attack and gather flags are set by the caller. */
function moveToward(state, tx, ty) {
  const input = idleInput();
  const dx = tx - state.player.x;
  const dy = ty - state.player.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 8) {
    input.dx = dx / dist;
    input.dy = dy / dist;
  }
  return input;
}

/**
 * The day pilot: gather the nearest node, craft a torch once wood allows,
 * build a second campfire when the materials are in hand, eat when hungry.
 */
function dayPilot(state) {
  const player = state.player;
  const input = idleInput();
  if (player.hunger < 45 && state.inventory.food > 0) input.eat = true;
  if (player.torch === 0 && state.inventory.wood >= 2) input.craftTorch = true;
  if (state.inventory.wood >= 5 && state.inventory.stone >= 2 && state.campfires.length < 2) input.craftCampfire = true;
  const node = nearestResource(state);
  if (!node) return input;
  const dist = Math.hypot(node.x - player.x, node.y - player.y);
  if (dist < 70) input.gather = true;
  else return moveToward(state, node.x, node.y);
  return input;
}

/**
 * The night pilot: fight just outside the home campfire's ring — close enough
 * to retreat into its light, far enough that the wave is visible approaching
 * and the axe does the work instead of the fire.
 */
function nightPilot(state) {
  const player = state.player;
  const input = idleInput();
  if (player.hp < 45 && state.inventory.food > 0) input.eat = true;
  let nearest = null;
  let bestDist = Infinity;
  for (const enemy of state.enemies) {
    const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    if (dist < bestDist) {
      bestDist = dist;
      nearest = enemy;
    }
  }
  if (nearest && bestDist < 200) {
    if (bestDist > 55) return moveToward(state, nearest.x, nearest.y);
    player.facing = Math.atan2(nearest.y - player.y, nearest.x - player.x);
    input.attack = true;
    return input;
  }
  const fire = state.campfires[0];
  return moveToward(state, fire.x, fire.y + 175);
}

/**
 * The end pilot: walks away from the campfire into the dark and never fights,
 * so the night catches it — the home fire would burn the wolves otherwise.
 */
function endPilot(state) {
  return moveToward(state, 90, 620);
}

function runFor(state, seconds, pilot) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (stepGame(state, pilot(state), STEP) & EVENT_OVER) break;
  }
}

/**
 * Set `state` to the named scene (start, day, night or gameover; any other
 * name is start) and return the screen to draw over it and the best score.
 */
export function stageShot(name, state) {
  resetRun(state);
  if (name === 'day') {
    runFor(state, DAY_SECONDS, dayPilot);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    runFor(state, 42, dayPilot);
    runFor(state, NIGHT_SECONDS - 42, nightPilot);
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'gameover') {
    runFor(state, 42, dayPilot);
    runFor(state, END_LIMIT_SECONDS, endPilot);
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  runFor(state, START_SECONDS, dayPilot);
  return { screen: SCREEN_TITLE, best: 0 };
}

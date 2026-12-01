// The things the world gives: trees for wood, berry bushes for food, rocks for
// stone. A day scatters a fresh set across the field; holding E beside one
// gathers it, one unit at a time, until it is spent and falls away.

import { FIELD, PLAYER, RESOURCE, SCORE } from './config.js';
import { soundPickup } from './audio.js';

/** Scatter one day's worth of nodes, keeping clear of the home campfire. */
export function spawnDayResources(state) {
  const rng = state.rng;
  state.resources = [];
  const kinds = ['tree', 'tree', 'tree', 'tree', 'tree', 'bush', 'bush', 'bush', 'bush', 'rock', 'rock', 'rock'];
  for (const kind of kinds) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = rng.range(70, FIELD.width - 70);
      y = rng.range(130, FIELD.height - 70);
      tries += 1;
    } while (tries < 20 && Math.hypot(x - FIELD.width / 2, y - FIELD.height / 2) < 190);
    state.resources.push({ kind, x, y, amount: RESOURCE[kind].amount, shake: 0 });
  }
}

/** The nearest node that still has something to give, however far away. */
export function nearestResource(state) {
  const player = state.player;
  let best = null;
  let bestDist = Infinity;
  for (const node of state.resources) {
    if (node.amount <= 0) continue;
    const dist = Math.hypot(node.x - player.x, node.y - player.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = node;
    }
  }
  return best;
}

/**
 * Gather while E is held: each completed hold takes one unit from the nearest
 * node. Returns true when a unit was taken this step.
 */
export function updateGather(state, input, dt) {
  const player = state.player;
  if (state.over) return false;
  const node = nearestResource(state);
  const inRange = node && Math.hypot(node.x - player.x, node.y - player.y) - RESOURCE[node.kind].radius <= PLAYER.gatherRange;
  if (!node || !inRange || !input.gather) {
    player.gatherT = 0;
    return false;
  }
  player.gatherT = (player.gatherT || 0) + dt;
  node.shake = 0.12;
  if (player.gatherT < PLAYER.gatherTime) return false;
  player.gatherT = 0;
  node.amount -= 1;
  const kind = RESOURCE[node.kind];
  state.inventory[kind.yield] += 1;
  state.gathered += 1;
  state.score += SCORE.gather;
  state.floaters.push({ x: node.x, y: node.y - 30, text: `+1 ${kind.yield === 'wood' ? 'kayu' : kind.yield === 'food' ? 'makanan' : 'batu'}`, life: 0.9, maxLife: 0.9, color: '#ffd23e' });
  for (let i = 0; i < 6; i += 1) {
    state.particles.push({
      x: node.x, y: node.y - 10,
      vx: state.rng.range(-50, 50), vy: state.rng.range(-90, -20),
      life: 0.5, maxLife: 0.5, size: 3, color: kind.color, kind: 'leaf',
    });
  }
  soundPickup();
  return true;
}

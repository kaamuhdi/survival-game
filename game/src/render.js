// Painting: the world, the light, the HUD and the screens, all on one canvas.
// The field is a fixed 1280x720; the canvas is that size and CSS scales it.
// Night is drawn as a darkness layer with holes cut where the player's torch
// and the campfires shine, so light is part of the picture, not a filter.
//
// Screens: title, play, paused, over. The HUD is drawn in the same art as the
// world: dark wood panels, amber edges, warm text.

import { CAMPFIRE, CRAFT, DAY_LENGTH, ENEMY, FIELD, FONT, NIGHT_LENGTH, PALETTE, PLAYER, RESOURCE, TORCH_LIGHT } from './config.js';
import { CRAFT_BUTTONS, playerLightRadius } from './craft.js';
import { TOUCH_BUTTONS } from './input.js';
import { phaseProgress } from './game.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const DAY = { sky: '#9fc7e8', ground: '#5d8a4a', dark: '#4c7440' };
const NIGHT = { sky: '#0d1026', ground: '#1d2b1e', dark: '#16241a' };
const DUSK = { sky: '#e88a4a', ground: '#6b5a3a', dark: '#54432e' };

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');
  const dark = document.createElement('canvas');
  dark.width = FIELD.width;
  dark.height = FIELD.height;
  const dctx = dark.getContext('2d');

  /** 0 = high noon, 1 = deep night. Dusk and dawn blend across the phase ends. */
  function darkness(state) {
    if (state.phase === 'day') {
      const p = state.phaseT / DAY_LENGTH;
      if (p < 0.85) return 0;
      return (p - 0.85) / 0.15 * 0.55;
    }
    const p = state.phaseT / NIGHT_LENGTH;
    if (p > 0.92) return 1 - (p - 0.92) / 0.08 * 0.9;
    return 1;
  }

  function paletteFor(state) {
    const d = darkness(state);
    if (d < 0.5) {
      const t = d / 0.5;
      return { sky: mix(DAY.sky, DUSK.sky, t), ground: mix(DAY.ground, DUSK.ground, t), dark: mix(DAY.dark, DUSK.dark, t), d };
    }
    const t = (d - 0.5) / 0.5;
    return { sky: mix(DUSK.sky, NIGHT.sky, t), ground: mix(DUSK.ground, NIGHT.ground, t), dark: mix(DUSK.dark, NIGHT.dark, t), d };
  }

  function drawGround(state, pal) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, pal.sky);
    grad.addColorStop(0.16, pal.sky);
    grad.addColorStop(0.17, pal.ground);
    grad.addColorStop(1, pal.dark);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Horizon tree line.
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.moveTo(0, 118);
    for (let x = 0; x <= FIELD.width; x += 46) {
      const h = 34 + ((x * 37) % 29);
      ctx.lineTo(x + 23, 118 - h);
      ctx.lineTo(x + 46, 118);
    }
    ctx.lineTo(FIELD.width, 118);
    ctx.closePath();
    ctx.fill();
    // Decor: grass, flowers, pebbles.
    for (const d of state.decor) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.scale(d.s, d.s);
      if (d.kind === 'grass') {
        ctx.strokeStyle = pal.dark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        ctx.lineTo(-5, -9);
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -11);
        ctx.moveTo(4, 0);
        ctx.lineTo(5, -8);
        ctx.stroke();
      } else if (d.kind === 'flower') {
        ctx.fillStyle = '#e85d75';
        ctx.beginPath();
        ctx.arc(0, -4, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = pal.dark;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -4);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawResource(state, node) {
    const def = RESOURCE[node.kind];
    const shake = node.shake > 0 ? Math.sin(state.time * 40) * 2 : 0;
    ctx.save();
    ctx.translate(node.x + shake, node.y);
    if (node.kind === 'tree') {
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(-5, -18, 10, 22);
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(0, -30, 20, 0, Math.PI * 2);
      ctx.arc(-14, -18, 13, 0, Math.PI * 2);
      ctx.arc(14, -18, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5da24e';
      ctx.beginPath();
      ctx.arc(-6, -36, 8, 0, Math.PI * 2);
      ctx.arc(8, -32, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.kind === 'bush') {
      ctx.fillStyle = '#2f5d2a';
      ctx.beginPath();
      ctx.arc(0, -8, 16, 0, Math.PI * 2);
      ctx.arc(-11, -4, 10, 0, Math.PI * 2);
      ctx.arc(11, -4, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = def.color;
      for (let i = 0; i < node.amount; i += 1) {
        ctx.beginPath();
        ctx.arc(-9 + i * 9, -12 - (i % 2) * 5, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#7d8794';
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(-8, -18);
      ctx.lineTo(6, -20);
      ctx.lineTo(16, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#aab3bd';
      ctx.beginPath();
      ctx.moveTo(-8, -18);
      ctx.lineTo(6, -20);
      ctx.lineTo(10, -8);
      ctx.lineTo(-2, -6);
      ctx.closePath();
      ctx.fill();
    }
    if (node.amount < def.amount) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(-14, -52, 28, 5);
      ctx.fillStyle = '#ffd23e';
      ctx.fillRect(-14, -52, 28 * (node.amount / def.amount), 5);
    }
    ctx.restore();
  }

  function drawCampfire(state, fire) {
    const flicker = 1 + Math.sin(state.time * 9 + fire.x) * 0.12 + Math.sin(state.time * 23) * 0.06;
    // The glow is soft by day and strong by night, so the fire reads in both.
    const glowAlpha = 0.10 + 0.25 * darkness(state);
    const glow = ctx.createRadialGradient(fire.x, fire.y, 4, fire.x, fire.y, CAMPFIRE.radius * flicker);
    glow.addColorStop(0, `rgba(255,154,46,${glowAlpha})`);
    glow.addColorStop(1, 'rgba(255,154,46,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(fire.x, fire.y, CAMPFIRE.radius * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3a1e';
    ctx.beginPath();
    ctx.moveTo(fire.x - 18, fire.y + 4);
    ctx.lineTo(fire.x + 18, fire.y + 4);
    ctx.lineTo(fire.x + 12, fire.y + 10);
    ctx.lineTo(fire.x - 12, fire.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.moveTo(fire.x, fire.y - 26 * flicker);
    ctx.quadraticCurveTo(fire.x + 12, fire.y - 6, fire.x, fire.y + 4);
    ctx.quadraticCurveTo(fire.x - 12, fire.y - 6, fire.x, fire.y - 26 * flicker);
    ctx.fill();
    ctx.fillStyle = PALETTE.fire;
    ctx.beginPath();
    ctx.moveTo(fire.x, fire.y - 16 * flicker);
    ctx.quadraticCurveTo(fire.x + 7, fire.y - 2, fire.x, fire.y + 4);
    ctx.quadraticCurveTo(fire.x - 7, fire.y - 2, fire.x, fire.y - 16 * flicker);
    ctx.fill();
  }

  function drawTrap(trap) {
    ctx.save();
    ctx.translate(trap.x, trap.y);
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-9, -9);
    ctx.lineTo(9, 9);
    ctx.moveTo(9, -9);
    ctx.lineTo(-9, 9);
    ctx.stroke();
    ctx.restore();
  }

  function drawEnemy(state, enemy) {
    const def = ENEMY[enemy.kind];
    const flash = enemy.flash > 0;
    // A pale rim so the creature still reads against the night ground.
    const rim = flash ? '#ffffff' : 'rgba(255,220,180,0.4)';
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2;
    if (enemy.kind === 'wolf') {
      ctx.fillStyle = flash ? '#ffffff' : def.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(16, -6, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(11, -12);
      ctx.lineTo(14, -20);
      ctx.lineTo(18, -12);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-16, 2);
      ctx.lineTo(-26, -4);
      ctx.lineTo(-24, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff5a2e';
      ctx.beginPath();
      ctx.arc(18, -8, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (enemy.kind === 'shade') {
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = flash ? '#ffffff' : def.color;
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.quadraticCurveTo(14, -8, 10, 8);
      ctx.quadraticCurveTo(4, 14, 0, 8);
      ctx.quadraticCurveTo(-4, 14, -10, 8);
      ctx.quadraticCurveTo(-14, -8, 0, -20);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e8d5ff';
      ctx.beginPath();
      ctx.arc(-4, -6, 2.5, 0, Math.PI * 2);
      ctx.arc(4, -6, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = flash ? '#ffffff' : def.color;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7a2e14';
      ctx.beginPath();
      ctx.moveTo(-16, -16);
      ctx.lineTo(-10, -30);
      ctx.lineTo(-4, -16);
      ctx.closePath();
      ctx.moveTo(16, -16);
      ctx.lineTo(10, -30);
      ctx.lineTo(4, -16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.arc(-7, -4, 3, 0, Math.PI * 2);
      ctx.arc(7, -4, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff9a2e';
      ctx.beginPath();
      ctx.arc(0, -18, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (enemy.hp < enemy.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(enemy.x - 18, enemy.y - 34, 36, 5);
      ctx.fillStyle = '#e5534b';
      ctx.fillRect(enemy.x - 18, enemy.y - 34, 36 * (enemy.hp / enemy.maxHp), 5);
    }
  }

  function drawPlayer(state) {
    const player = state.player;
    const bob = player.moving ? Math.sin(state.time * 12) * 2 : 0;
    ctx.save();
    ctx.translate(player.x, player.y + bob);
    if (player.invuln > 0 && Math.floor(state.time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
    // Cloak and hood.
    ctx.fillStyle = PALETTE.playerCloak;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.quadraticCurveTo(14, -14, 13, 6);
    ctx.quadraticCurveTo(0, 12, -13, 6);
    ctx.quadraticCurveTo(-14, -14, 0, -20);
    ctx.fill();
    ctx.fillStyle = '#5a3418';
    ctx.beginPath();
    ctx.arc(0, -14, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5ead6';
    ctx.beginPath();
    ctx.arc(0, -13, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1410';
    ctx.beginPath();
    ctx.arc(-2, -13, 1.4, 0, Math.PI * 2);
    ctx.arc(2, -13, 1.4, 0, Math.PI * 2);
    ctx.fill();
    // Axe, raised while swinging.
    const swing = player.swingT > 0 ? (0.22 - player.swingT) / 0.22 : 0;
    const axeAngle = player.facing + (swing > 0 ? -1.2 + swing * 2.4 : -0.4);
    ctx.save();
    ctx.rotate(axeAngle);
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(30, 0);
    ctx.stroke();
    ctx.fillStyle = '#c9d2dc';
    ctx.beginPath();
    ctx.moveTo(30, -8);
    ctx.lineTo(40, 0);
    ctx.lineTo(30, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Torch glow at the belt when carried.
    if (player.torch > 0) {
      ctx.fillStyle = '#ff9a2e';
      ctx.beginPath();
      ctx.arc(-12, 2, 3.5 + Math.sin(state.time * 10) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Gather progress ring.
    if (player.gatherT > 0) {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(player.x, player.y - 28, 14, -Math.PI / 2, -Math.PI / 2 + (player.gatherT / PLAYER.gatherTime) * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloaters(state) {
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawLight(state, pal) {
    const d = pal.d;
    if (d <= 0.02) return;
    dctx.clearRect(0, 0, FIELD.width, FIELD.height);
    dctx.fillStyle = `rgba(6,8,24,${0.66 * d})`;
    dctx.fillRect(0, 0, FIELD.width, FIELD.height);
    dctx.globalCompositeOperation = 'destination-out';
    const holes = [];
    holes.push({ x: state.player.x, y: state.player.y, r: playerLightRadius(state) });
    for (const fire of state.campfires) holes.push({ x: fire.x, y: fire.y, r: CAMPFIRE.radius });
    for (const h of holes) {
      const grad = dctx.createRadialGradient(h.x, h.y, 8, h.x, h.y, h.r);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.75, 'rgba(0,0,0,0.85)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = grad;
      dctx.beginPath();
      dctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      dctx.fill();
    }
    dctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(dark, 0, 0);
  }

  function drawRain(state) {
    if (state.rain < 0.05) return;
    ctx.strokeStyle = `rgba(174,194,224,${0.35 * state.rain})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 70; i += 1) {
      const x = ((i * 173 + state.time * 260) % (FIELD.width + 40)) - 20;
      const y = ((i * 97 + state.time * 480) % (FIELD.height + 40)) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 14);
    }
    ctx.stroke();
  }

  function drawFireflies(state) {
    if (state.phase !== 'night') return;
    for (let i = 0; i < 16; i += 1) {
      const x = (i * 211 + Math.sin(state.time * 0.4 + i * 2.1) * 30 + 1200) % FIELD.width;
      const y = 140 + ((i * 131) % 420) + Math.cos(state.time * 0.6 + i) * 18;
      const glow = 0.4 + 0.6 * Math.abs(Math.sin(state.time * 1.7 + i * 1.3));
      ctx.globalAlpha = glow * 0.8;
      ctx.fillStyle = '#d8ff7a';
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function bar(x, y, w, h, frac, color, label, value) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 1, y + 1, (w - 2) * Math.max(0, Math.min(1, frac)), h - 2);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 4, y + h - 5);
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w - 4, y + h - 5);
    ctx.textAlign = 'left';
  }

  function drawHud(state, best) {
    const player = state.player;
    // Meter panel, top-left (the day/score line lives inside it, not over the world).
    ctx.fillStyle = 'rgba(28,20,16,0.82)';
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(12, 12, 250, 110, 8);
    ctx.fill();
    ctx.stroke();
    bar(22, 22, 230, 18, player.hp / PLAYER.maxHp, PALETTE.hp, '❤ HP', `${Math.ceil(player.hp)}`);
    bar(22, 46, 230, 18, player.hunger / PLAYER.maxHunger, PALETTE.hunger, '🍖 Lapar', `${Math.ceil(player.hunger)}`);
    bar(22, 70, 230, 18, player.stamina / PLAYER.maxStamina, PALETTE.stamina, '⚡ Stamina', `${Math.ceil(player.stamina)}`);
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`Hari ${state.day}  •  ${state.phase === 'day' ? 'Siang' : 'Malam'}  •  Skor ${state.score}`, 22, 112);

    // Day/night dial, top-centre: the label on top, the sun/moon dot on a track below.
    const cx = FIELD.width / 2;
    const progress = phaseProgress(state);
    ctx.fillStyle = 'rgba(28,20,16,0.82)';
    ctx.beginPath();
    ctx.roundRect(cx - 150, 12, 300, 44, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(state.phase === 'day' ? `☀ Siang hari ${state.day}` : `☾ Malam ${state.day} — ${state.enemies.length + state.waveQueue.length} musuh`, cx, 30);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(cx - 130, 42, 260, 3);
    ctx.fillStyle = state.phase === 'day' ? '#ffd23e' : '#c9d2ff';
    ctx.beginPath();
    ctx.arc(cx - 130 + 260 * progress, 43.5, 6, 0, Math.PI * 2);
    ctx.fill();

    // Score panel, top-right is the craft buttons; score sits under them.
    ctx.fillStyle = 'rgba(28,20,16,0.82)';
    ctx.beginPath();
    ctx.roundRect(FIELD.width - 262, 58, 250, 40, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`Skor ${state.score}   •   Terbaik ${best}`, FIELD.width - 24, 84);
    ctx.textAlign = 'left';

    // Craft buttons, top-right (rects shared with craft.js CRAFT_BUTTONS).
    for (const b of CRAFT_BUTTONS) {
      const cost = CRAFT[b.id];
      const enabled = (b.id !== 'torch' || state.player.torch < 2) && (b.id !== 'trap' || state.traps.length < 6);
      const afford = enabled && state.inventory.wood >= cost.wood && state.inventory.stone >= cost.stone;
      ctx.fillStyle = afford ? 'rgba(122,74,43,0.92)' : 'rgba(40,32,26,0.85)';
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 7);
      ctx.fill();
      ctx.strokeStyle = afford ? '#ff9a2e' : PALETTE.panelEdge;
      ctx.stroke();
      ctx.fillStyle = afford ? PALETTE.text : PALETTE.muted;
      ctx.font = `bold 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + 22);
      ctx.textAlign = 'left';
    }

    // Inventory, bottom-left.
    ctx.fillStyle = 'rgba(28,20,16,0.82)';
    ctx.beginPath();
    ctx.roundRect(12, FIELD.height - 52, 330, 40, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(`🪵 Kayu ${state.inventory.wood}    🍖 Makanan ${state.inventory.food}    🪨 Batu ${state.inventory.stone}    🔦 Obor lvl ${state.player.torch}`, 24, FIELD.height - 26);

    // Controls hint, bottom-right.
    ctx.fillStyle = 'rgba(28,20,16,0.6)';
    ctx.beginPath();
    ctx.roundRect(FIELD.width - 372, FIELD.height - 52, 360, 40, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('WASD gerak • Spasi serang • E kumpul • 1 makan • P jeda', FIELD.width - 360, FIELD.height - 26);

    // Centre toast.
    if (state.messageT > 0) {
      ctx.globalAlpha = Math.min(1, state.messageT);
      ctx.fillStyle = 'rgba(28,20,16,0.85)';
      ctx.font = `bold 17px ${FONT}`;
      const w = ctx.measureText(state.message).width + 36;
      ctx.beginPath();
      ctx.roundRect((FIELD.width - w) / 2, 108, w, 38, 8);
      ctx.fill();
      ctx.strokeStyle = '#ff9a2e';
      ctx.stroke();
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.fillText(state.message, FIELD.width / 2, 133);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }
  }

  function drawTouchButtons() {
    for (const [name, b] of Object.entries(TOUCH_BUTTONS)) {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#1c1410';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff9a2e';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold ${name === 'attack' || name === 'gather' ? 13 : 16}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x, b.y + 5);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(20,13,9,0.92)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = '#ff9a2e';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(10,8,18,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(340, 130, 600, 440);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff9a2e';
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('EMBERFALL', FIELD.width / 2, 220);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('Bertahan di Malam Api', FIELD.width / 2, 256);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Siang: kumpulkan kayu, makanan dan batu. Malam: gelombang datang.', FIELD.width / 2, 300);
    ctx.fillText('Buat obor, api unggun dan perangkap — lalu bertahan sampai fajar.', FIELD.width / 2, 324);
    ctx.fillText('WASD / panah gerak  •  Spasi serang  •  E kumpul  •  1 makan', FIELD.width / 2, 360);
    ctx.fillText('2 obor  •  3 api unggun  •  4 perangkap  •  Shift lari  •  P jeda', FIELD.width / 2, 384);
    ctx.fillStyle = '#ffd23e';
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText(`Skor terbaik: ${best}`, FIELD.width / 2, 428);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('Tekan Spasi atau klik untuk mulai', FIELD.width / 2, 500);
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10,8,18,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(440, 280, 400, 140);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText('Jeda', FIELD.width / 2, 340);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Tekan P atau klik untuk lanjut', FIELD.width / 2, 380);
    ctx.textAlign = 'left';
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(20,6,6,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(360, 150, 560, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e5534b';
    ctx.font = `bold 52px ${FONT}`;
    ctx.fillText('Kamu Tak Selamat', FIELD.width / 2, 232);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(`Malam yang dilewati: ${state.nightsSurvived}   •   Musuh dikalahkan: ${state.kills}`, FIELD.width / 2, 288);
    ctx.fillText(`Sumber daya dikumpulkan: ${state.gathered}`, FIELD.width / 2, 320);
    ctx.fillStyle = '#ffd23e';
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(`Skor: ${state.score}`, FIELD.width / 2, 372);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText(`Skor terbaik: ${best}`, FIELD.width / 2, 404);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('Tekan R atau klik untuk main lagi', FIELD.width / 2, 480);
    ctx.textAlign = 'left';
  }

  /** Paint the whole frame for `screen` over `state`. */
  function draw(state, screen, best) {
    const pal = paletteFor(state);
    drawGround(state, pal);
    for (const node of state.resources) if (node.amount > 0) drawResource(state, node);
    for (const trap of state.traps) drawTrap(trap);
    for (const fire of state.campfires) drawCampfire(state, fire);
    for (const enemy of state.enemies) drawEnemy(state, enemy);
    drawPlayer(state);
    drawParticles(state);
    drawFloaters(state);
    drawLight(state, pal);
    drawRain(state);
    drawFireflies(state);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawHud(state, best);
    if (state.touch) drawTouchButtons();
    if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw };
}

// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and game over.
//
// ?seed=N fixes the world. ?shot=start|day|night|gameover (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createGame, EVENT_DAY, EVENT_NIGHT, EVENT_OVER, resetRun, stepGame } from './game.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { CRAFT_BUTTONS } from './craft.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { ensureAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createGame(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** Which craft button (if any) a click at logical coordinates hits. */
function craftButtonAt(x, y) {
  for (const b of CRAFT_BUTTONS) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

function runShot(name) {
  const scene = stageShot(name, state);
  window.__emberfall = { state, screen: scene.screen };
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // A read-only handle for automated playtests (and for the maker to inspect
  // the run in the console): the live state and the current screen.
  window.__emberfall = {
    state,
    get screen() { return screen; },
    start: startGame,
  };

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetRun(state);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather by day, survive the night.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (state.score > best) {
      best = state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${state.score}. Best ${best}.`);
  }

  function handleFrame(raw) {
    const snap = { ...raw };
    if (snap.click) {
      const button = craftButtonAt(snap.click.x, snap.click.y);
      if (button === 'torch') snap.craftTorch = true;
      else if (button === 'campfire') snap.craftCampfire = true;
      else if (button === 'trap') snap.craftTrap = true;
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        if (snap.actions & ACTION_CONFIRM || button === null) {
          ensureAudio();
          startGame();
          return null;
        }
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
        return null;
      }
    }
    if (snap.actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      ensureAudio();
      startGame();
      return null;
    }
    if (snap.actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return null;
    }
    if ((snap.actions & (ACTION_PAUSE | ACTION_CONFIRM)) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return null;
    }
    // R restarts from the game-over screen.
    if (screen === SCREEN_OVER && (snap.actions & ACTION_CONFIRM)) {
      ensureAudio();
      startGame();
      return null;
    }
    return snap;
  }

  function step(snap) {
    const events = stepGame(state, snap, STEP);
    if (events & EVENT_NIGHT) announce(`Night ${state.day}. The wave is coming.`);
    else if (events & EVENT_DAY) announce(`Day ${state.day}. You survived the night.`);
    else if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const raw = input.poll();
    state.touch = raw.touch;
    const snap = handleFrame(raw);
    if (snap && screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(snap);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the night pass unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfall. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

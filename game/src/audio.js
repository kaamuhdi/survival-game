// Tiny WebAudio synth: every sound is an oscillator (or filtered noise) built at
// call time, so the game ships no audio files and makes no network request.
// The context is created lazily on the first user gesture; every call before
// that is a silent no-op, which keeps headless runs error-free.

let context = null;
let master = null;

export function ensureAudio() {
  try {
    if (!context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    }
    if (context.state === 'suspended') void context.resume();
  } catch {
    // Audio is decoration: a browser without it still plays.
  }
}

function tone(freq, duration, type, slideTo, when = 0) {
  if (!context || !master) return;
  try {
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
    gain.gain.setValueAtTime(0.9, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  } catch {
    // Ignore a failed blip.
  }
}

function noise(duration, cutoff, when = 0) {
  if (!context || !master) return;
  try {
    const start = context.currentTime + when;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.7, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  } catch {
    // Ignore a failed blip.
  }
}

/** A short wooden knock when a resource is gathered. */
export function soundPickup() {
  tone(620, 0.09, 'triangle', 880);
  tone(930, 0.07, 'triangle', 1240, 0.05);
}

/** The axe whoosh and thud. */
export function soundSwing() {
  noise(0.12, 1800);
}

/** A hit landing on an enemy. */
export function soundHit() {
  tone(180, 0.12, 'square', 90);
  noise(0.08, 900);
}

/** The player taking damage. */
export function soundHurt() {
  tone(220, 0.22, 'sawtooth', 70);
}

/** A craft finishing: two warm chimes. */
export function soundCraft() {
  tone(523, 0.12, 'triangle');
  tone(784, 0.18, 'triangle', undefined, 0.09);
}

/** Eating: a soft gulp. */
export function soundEat() {
  tone(300, 0.08, 'sine', 520);
  tone(420, 0.08, 'sine', 640, 0.08);
}

/** The bell that rings when night falls. */
export function soundNightBell() {
  tone(196, 0.9, 'sine', 185);
  tone(294, 0.9, 'sine', 278, 0.12);
  tone(392, 0.7, 'sine', 370, 0.24);
}

/** Dawn breaking after a survived night. */
export function soundDawn() {
  tone(392, 0.25, 'triangle');
  tone(523, 0.25, 'triangle', undefined, 0.12);
  tone(659, 0.4, 'triangle', undefined, 0.24);
}

/** An enemy dying: a low pop. */
export function soundKill() {
  tone(140, 0.16, 'square', 55);
}

/** Game over: a slow descending line. */
export function soundGameOver() {
  tone(330, 0.4, 'triangle', 311);
  tone(262, 0.4, 'triangle', 247, 0.35);
  tone(196, 0.9, 'triangle', 165, 0.7);
}

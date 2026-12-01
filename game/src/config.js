// Emberfall — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Length of one day and one night, in seconds. */
export const DAY_LENGTH = 42;
export const NIGHT_LENGTH = 42;

export const PLAYER = {
  radius: 16,
  speed: 230,
  sprintSpeed: 330,
  maxHp: 100,
  maxHunger: 100,
  maxStamina: 100,
  hungerDrain: 0.55, // hunger points per second
  staminaDrain: 26, // per second while sprinting
  staminaRegen: 16, // per second while not sprinting
  starveDamage: 3.5, // hp per second while hunger is 0
  attackCooldown: 0.45,
  attackRange: 62,
  attackArc: 1.9, // radians either side of facing
  attackDamage: 34,
  gatherRange: 64,
  gatherTime: 0.7, // seconds of holding E per yield
  invulnerable: 1.0, // seconds after taking a hit
  healAtFire: 2.2, // hp per second while resting near a lit campfire
};

export const ENEMY = {
  wolf: { radius: 15, speed: 132, hp: 42, damage: 11, score: 10, color: '#5a4a6e' },
  shade: { radius: 13, speed: 96, hp: 70, damage: 15, score: 20, color: '#7b4fd0' },
  brute: { radius: 22, speed: 62, hp: 150, damage: 22, score: 40, color: '#c94f2e' },
};

export const RESOURCE = {
  tree: { radius: 20, yield: 'wood', amount: 3, color: '#3f7a3a' },
  bush: { radius: 16, yield: 'food', amount: 3, color: '#c94f7c' },
  rock: { radius: 18, yield: 'stone', amount: 3, color: '#8b93a3' },
};

export const CRAFT = {
  torch: { wood: 2, stone: 0, food: 0, label: 'Obor', key: '2' },
  campfire: { wood: 5, stone: 2, food: 0, label: 'Api Unggun', key: '3' },
  trap: { wood: 3, stone: 0, food: 0, label: 'Perangkap', key: '4' },
};

/** Campfire: light radius, burn damage per second to enemies inside, fuel in seconds. */
export const CAMPFIRE = { radius: 150, burn: 14, fuel: 9999, healRadius: 130 };

/** Held torch light radius by torch level (0 = none, 1 = crafted once, 2 = twice). */
export const TORCH_LIGHT = [54, 120, 185];

/** A trap snaps for this much damage, then is spent. */
export const TRAP_DAMAGE = 55;

/** Eating one food restores this much hunger and a little health. */
export const EAT = { hunger: 34, hp: 6 };

/** Score: per night survived, per kill is the enemy's own score, per gathered unit. */
export const SCORE = { night: 100, gather: 2 };

export const PALETTE = {
  daySky: '#9fc7e8',
  dayGround: '#5d8a4a',
  dayGroundDark: '#4c7440',
  nightSky: '#0d1026',
  nightGround: '#1d2b1e',
  nightGroundDark: '#16241a',
  duskSky: '#e88a4a',
  player: '#f2c94c',
  playerCloak: '#7a4a2b',
  wood: '#8a5a2b',
  food: '#e85d75',
  stone: '#9aa3ad',
  fire: '#ff9a2e',
  fireCore: '#ffd23e',
  ember: '#ff6b2e',
  panel: '#1c1410',
  panelEdge: '#4a3220',
  text: '#f5ead6',
  muted: '#b8a888',
  danger: '#e5534b',
  hp: '#e5534b',
  hunger: '#f2a541',
  stamina: '#4fc3f7',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall.best';

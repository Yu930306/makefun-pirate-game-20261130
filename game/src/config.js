// Cannon's Wake — all tuning numbers and colours in one place.
// A top-down 2D pirate sailing game: chase the wind, trade cargo, fire
// broadsides. Logic view 1280x720, world 2560x1440, fixed 1/60 s steps.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2560, height: 1440 };
export const STEP = 1 / 60;
export const BEST_KEY = 'cannons-wake-best';

// ---- player ship (a two-masted brig) ----
export const PLAYER = {
  maxSpeed: 220, // px/s at full sail, running downwind
  turnBase: 1.6, // rad/s with sails down
  turnFullSail: 1.1, // rad/s at full sail (fast but sluggish to turn)
  hull: 100,
  reload: 2.5, // seconds between broadsides
  reloadGuns: 1.2, // with the whole crew on the guns
  reloadSails: 3.25, // with the whole crew on the sails (2.5 * 1.3)
  range: 340, // cannon range in px
  balls: 5, // cannonballs per broadside
  ballSpeed: 520,
  ballDamage: 12,
  crew: 12,
  cargoCap: 12, // crates the hold takes
  radius: 26, // collision radius
};

// ---- enemy ships: three silhouettes, three behaviours ----
export const ENEMY_TYPES = {
  skiff: {
    label: 'Skiff', hull: 30, speed: 185, reload: 4.5, balls: 3, damage: 5,
    range: 300, masts: 1, scale: 0.78, radius: 20,
    hullColor: '#7a3b2e', sailColor: '#e8dcc3', flagColor: '#e74c3c',
  },
  merchant: {
    label: 'Merchant', hull: 50, speed: 95, reload: 5, balls: 3, damage: 6,
    range: 300, masts: 1, scale: 1.15, radius: 30,
    hullColor: '#8a6b3f', sailColor: '#f2e6c8', flagColor: '#f1c40f',
  },
  warship: {
    label: 'Warship', hull: 120, speed: 115, reload: 3.5, balls: 5, damage: 9,
    range: 340, masts: 2, scale: 1.25, radius: 32,
    hullColor: '#4a2c2c', sailColor: '#d8cdb2', flagColor: '#8e1f2f',
  },
};

export const ENEMY_ORDER = ['skiff', 'merchant', 'warship'];
export const SPAWN = { min: 18, max: 30, maxEnemies: 3 };

// ---- wind ----
export const WIND = {
  minSpeed: 6, // knots
  maxSpeed: 16,
  gustMult: 1.5, // a gust blows 50% harder for a few seconds
  gustMin: 3, gustMax: 6, // gust length in seconds
  shiftMin: 20, shiftMax: 40, // seconds between slow wind shifts
};

// ---- cargo & gold ----
export const PRICES = { gold: 60, rum: 40, sugar: 25 };
export const TREASURE_GOLD = 500;
export const CRATE_KINDS = ['gold', 'rum', 'sugar'];

// ---- palette: deep teal sea, parchment chart, sunset gold ----
export const COLORS = {
  seaDeep: '#0b3d4a',
  seaMid: '#11586b',
  seaLight: '#1a7a8c',
  waveLine: 'rgba(190, 235, 225, 0.35)',
  waveLine2: 'rgba(190, 235, 225, 0.18)',
  sunGold: '#f2b544',
  sunGlow: 'rgba(242, 181, 68, 0.16)',
  parchment: '#e8d9b0',
  parchmentFaint: 'rgba(232, 217, 176, 0.28)',
  parchmentLine: 'rgba(232, 217, 176, 0.5)',
  ink: '#2b2118',
  hull: '#4a3220',
  hullTrim: '#c9a227',
  sail: '#f4ead2',
  sailShade: '#d9c9a3',
  flag: '#14100c',
  hudBg: 'rgba(10, 28, 34, 0.78)',
  hudBorder: 'rgba(232, 217, 176, 0.45)',
  hudText: '#f2e8cd',
  hudDim: '#b9ac8a',
  hpGood: '#7bc96f',
  hpBad: '#e74c3c',
  arc: 'rgba(255, 255, 255, 0.85)',
  arcDim: 'rgba(255, 255, 255, 0.35)',
};

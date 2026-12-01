// Ember Orbit — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };
export const CENTRE = { x: 640, y: 360 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const STAR = {
  radius: 46,
  killRadius: 54,
  gravity: 3200000,
  maxGravityAccel: 900,
};

export const SHIP = {
  radius: 13,
  thrust: 1250,
  maxSpeed: 480,
  drag: 0.45,
  respawnInvulnerable: 2.5,
  dashImpulse: 560,
  dashCooldown: 1.6,
  dashInvulnerable: 0.2,
};

export const LIVES = 3;

/** Value rings around the star: the closer to the ember, the richer the core. */
export const RINGS = [
  { maxRadius: 185, value: 50, name: 'ember', colour: '#ff5a3c' },
  { maxRadius: 320, value: 25, name: 'mid', colour: '#ffb347' },
  { maxRadius: Infinity, value: 10, name: 'outer', colour: '#ffd76a' },
];

export const CORE = {
  radius: 9,
  minOrbit: 120,
  maxOrbit: 340,
  baseCount: 5,
  countPerWave: 1,
  maxCount: 9,
  comboStep: 0.25,
  comboMax: 4,
  comboSeconds: 5,
};

export const DEBRIS = {
  minRadius: 10,
  maxRadius: 22,
  baseInterval: 1.7,
  intervalPerWave: 0.05,
  minInterval: 0.5,
  baseSpeed: 120,
  speedPerWave: 10,
  nearMissRadius: 46,
  nearMissPoints: 15,
};

/** Cores to collect to clear a wave, and the bonus for clearing it. */
export const WAVE = {
  quotaBase: 5,
  quotaPerWave: 1,
  clearBonus: 50,
  max: 99,
};

/** How many particles of each kind can exist at once; pools are allocated at boot. */
export const POOL_SIZE = 256;

export const PALETTE = {
  backdrop: '#070b16',
  spaceTop: '#0a0f22',
  spaceBottom: '#05070f',
  starCore: '#fff3c4',
  starMid: '#ff9a3c',
  starEdge: '#e83a1e',
  ringEmber: 'rgba(255, 90, 60, 0.28)',
  ringMid: 'rgba(255, 179, 71, 0.20)',
  ringOuter: 'rgba(255, 215, 106, 0.12)',
  ship: '#7df9ff',
  shipTrim: '#ffffff',
  flame: '#ffb347',
  debris: '#8b93a3',
  debrisDark: '#5a6272',
  coreEmber: '#ff5a3c',
  coreMid: '#ffb347',
  coreOuter: '#ffd76a',
  panel: 'rgba(10, 15, 34, 0.82)',
  text: '#eef1f5',
  muted: '#8b93a3',
  danger: '#ff5a3c',
  good: '#7df9ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'ember-orbit.best';

// Emberfall tuning: every number and colour in one place.
// The island is a fixed 1600x1000 world; the camera follows the forager and
// the renderer scales the 1280x720 view to the window.
export const WORLD = { width: 1600, height: 1000, margin: 60 };
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const PLAYER = { radius: 16, speed: 210, gatherRange: 64, gatherTime: 0.55 };

export const DAY = { dayLength: 75, nightLength: 45 };
export const DAY_LENGTH = DAY.dayLength + DAY.nightLength;

export const VITALS = {
  healthMax: 100,
  hungerMax: 100,
  hungerDrainPerSecond: 0.42,
  starveDamagePerSecond: 2.5,
  fireHealPerSecond: 2.0,
  wolfBiteDamage: 12,
  berryHunger: 28,
  berryHeal: 6,
};

export const GATHER = {
  treeWood: 3,
  rockStone: 2,
  bushBerries: 3,
  nodeRespawnSeconds: 45,
};

export const WOLF = {
  speed: 165,
  radius: 15,
  biteRange: 30,
  biteCooldown: 1.1,
  fireKeepAway: 170,
  spawnIntervalNight: 7,
  maxWolves: 5,
};

export const RECIPES = [
  { key: '1', id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 }, hint: 'light keeps wolves back, heals nearby' },
  { key: '2', id: 'wall', name: 'Wooden Wall', cost: { wood: 4 }, hint: 'blocks wolves' },
  { key: '3', id: 'torch', name: 'Torch', cost: { wood: 2, stone: 1 }, hint: 'small light, scares one wolf' },
];

export const PALETTE = {
  grassDay: '#5d8a4a',
  grassNight: '#2c4636',
  grassDusk: '#4a6b3f',
  dirt: '#8a6b48',
  water: '#3f7d9e',
  waterNight: '#1d3a52',
  wood: '#7a5230',
  leaf: '#3f7a34',
  leafLight: '#6fae4e',
  stone: '#8d8d94',
  berry: '#c94f6d',
  fire: '#ff9a2e',
  fireCore: '#ffd23e',
  wolf: '#3a3a44',
  wolfEye: '#ff5a3c',
  playerCloak: '#b45a2e',
  playerSkin: '#e8b98a',
  hudPanel: 'rgba(20, 26, 18, 0.72)',
  hudText: '#f2e8c9',
  hudAccent: '#ffcf5e',
};

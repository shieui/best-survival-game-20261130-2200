// The things that live on the island: resource nodes, the forager, shadow
// wolves, and the structures the player builds. Factories only — the rules
// that move them live in world.js.
import { WORLD } from './config.js';

export const NODE_TREE = 'tree';
export const NODE_ROCK = 'rock';
export const NODE_BUSH = 'bush';

export function createNode(kind, x, y, random) {
  return {
    kind,
    x,
    y,
    radius: kind === NODE_TREE ? 26 : kind === NODE_ROCK ? 22 : 20,
    amount: kind === NODE_TREE ? 3 : kind === NODE_ROCK ? 2 : 3,
    alive: true,
    regrowIn: 0,
    sway: random.range(0, Math.PI * 2),
  };
}

export function createPlayer(x, y) {
  return {
    x, y,
    radius: 16,
    facing: 1,
    moving: false,
    walkPhase: 0,
    gatherTarget: null,
    gatherProgress: 0,
    invulnerableIn: 0,
    hurtFlash: 0,
  };
}

export function createWolf(x, y) {
  return {
    x, y,
    radius: 15,
    biteIn: 0,
    howled: false,
    phase: Math.random() * Math.PI * 2,
    stuckIn: 0,
  };
}

export function createStructure(id, x, y) {
  return {
    id,
    x, y,
    radius: id === 'campfire' ? 26 : id === 'wall' ? 24 : 12,
    lit: id !== 'wall',
    flame: 0,
  };
}

// Scatter nodes across the island, keeping the centre clearing open for the
// forager's starting camp.
export function scatterNodes(random) {
  const nodes = [];
  const kinds = [NODE_TREE, NODE_TREE, NODE_TREE, NODE_ROCK, NODE_ROCK, NODE_BUSH, NODE_BUSH];
  for (let i = 0; i < 34; i += 1) {
    const x = random.range(WORLD.margin + 40, WORLD.width - WORLD.margin - 40);
    const y = random.range(WORLD.margin + 40, WORLD.height - WORLD.margin - 40);
    const dx = x - WORLD.width / 2;
    const dy = y - WORLD.height / 2;
    if (dx * dx + dy * dy < 130 * 130) continue;
    nodes.push(createNode(kinds[i % kinds.length], x, y, random));
  }
  return nodes;
}

// A few decorative flowers and tufts, placed once per island.
export function scatterDecor(random) {
  const decor = [];
  for (let i = 0; i < 90; i += 1) {
    decor.push({
      x: random.range(WORLD.margin, WORLD.width - WORLD.margin),
      y: random.range(WORLD.margin, WORLD.height - WORLD.margin),
      flower: random.next() < 0.3,
      hue: random.pick(['#e8a2b8', '#f2d06b', '#ffffff', '#c9e8a2']),
      size: random.range(2, 4),
    });
  }
  return decor;
}

// Pick a wolf spawn point on the island edge, away from any lit campfire.
export function wolfSpawnPoint(random, structures) {
  for (let tries = 0; tries < 12; tries += 1) {
    const edge = Math.floor(random.next() * 4);
    let x;
    let y;
    if (edge === 0) { x = random.range(80, WORLD.width - 80); y = 90; }
    else if (edge === 1) { x = random.range(80, WORLD.width - 80); y = WORLD.height - 90; }
    else if (edge === 2) { x = 90; y = random.range(80, WORLD.height - 80); }
    else { x = WORLD.width - 90; y = random.range(80, WORLD.height - 80); }
    const nearFire = structures.some((s) => s.id === 'campfire' && Math.hypot(s.x - x, s.y - y) < 260);
    if (!nearFire) return { x, y };
  }
  return { x: 120, y: 120 };
}

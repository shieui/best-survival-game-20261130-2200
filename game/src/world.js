// The simulation: one fixed-step update of the whole island. Day turns to
// night, hunger drains, wolves hunt after dark, campfires push them back,
// and gathering feeds crafting. Pure rules — no drawing here.
import {
  DAY_LENGTH, DAY, GATHER, PLAYER, VITALS, WOLF, WORLD,
} from './config.js';
import {
  NODE_TREE, NODE_ROCK, NODE_BUSH, createPlayer, createStructure,
  createWolf, scatterDecor, scatterNodes, wolfSpawnPoint,
} from './entities.js';
import { canAfford, eatBerry, payFor, placementFor, recipeFor } from './crafting.js';

export const EVENT_NONE = 0;
export const EVENT_PICKUP = 1;
export const EVENT_CRAFT = 2;
export const EVENT_HURT = 4;
export const EVENT_DAWN = 8;
export const EVENT_HOWL = 16;
export const EVENT_DENIED = 32;
export const EVENT_EAT = 64;
export const EVENT_OVER = 128;

export function createWorld(random) {
  const state = {
    player: createPlayer(WORLD.width / 2, WORLD.height / 2),
    nodes: scatterNodes(random),
    decor: scatterDecor(random),
    wolves: [],
    structures: [],
    popups: [],
    inventory: { wood: 0, stone: 0, berry: 2 },
    health: VITALS.healthMax,
    hunger: VITALS.hungerMax,
    clock: 8, // seconds into the day; day runs 0..75, night 75..120
    day: 1,
    daysSurvived: 0,
    gathered: 0,
    crafted: 0,
    wolvesBeaten: 0,
    time: 0,
    spawnIn: 4,
    over: false,
    message: '',
    messageIn: 0,
  };
  return { state, random };
}

export function isNight(state) {
  return state.clock >= DAY.dayLength;
}

// 0 at dawn, 1 at noon, back toward 0 at dusk; night returns a negative depth.
export function daylight(state) {
  if (!isNight(state)) {
    const t = state.clock / DAY.dayLength;
    return Math.sin(Math.PI * Math.min(1, t)) * 0.55 + 0.45;
  }
  const t = (state.clock - DAY.dayLength) / DAY.nightLength;
  return -Math.sin(Math.PI * Math.min(1, t)) * 0.9;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function nearestNode(state, range) {
  let best = null;
  let bestDistance = range;
  for (const node of state.nodes) {
    if (!node.alive) continue;
    const d = distance(state.player, node);
    if (d < bestDistance) { best = node; bestDistance = d; }
  }
  return best;
}

function addPopup(state, x, y, text, color) {
  state.popups.push({ x, y, text, color: color || '#f2e8c9', life: 1.4 });
  if (state.popups.length > 12) state.popups.shift();
}

function showMessage(state, text, seconds) {
  state.message = text;
  state.messageIn = seconds;
}

function gatherYield(node) {
  if (node.kind === NODE_TREE) return { item: 'wood', count: GATHER.treeWood, label: '+3 Wood' };
  if (node.kind === NODE_ROCK) return { item: 'stone', count: GATHER.rockStone, label: '+2 Stone' };
  return { item: 'berry', count: GATHER.bushBerries, label: '+3 Berries' };
}

function nearestFire(state, x, y, radius) {
  return state.structures.some(
    (s) => s.id === 'campfire' && Math.hypot(s.x - x, s.y - y) < radius,
  );
}

function stepWolves(world, step, events) {
  const { state } = world;
  const player = state.player;
  for (const wolf of state.wolves) {
    wolf.biteIn = Math.max(0, wolf.biteIn - step);
    wolf.phase += step * 6;
    const d = distance(wolf, player);
    const fireNear = nearestFire(state, wolf.x, wolf.y, WOLF.fireKeepAway);
    // A wolf that blunders into firelight backs off instead of attacking.
    let tx = player.x;
    let ty = player.y;
    if (fireNear) {
      const fire = state.structures.find((s) => s.id === 'campfire' && Math.hypot(s.x - wolf.x, s.y - wolf.y) < WOLF.fireKeepAway);
      if (fire) {
        tx = wolf.x + (wolf.x - fire.x);
        ty = wolf.y + (wolf.y - fire.y);
      }
    }
    const dx = tx - wolf.x;
    const dy = ty - wolf.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = fireNear ? WOLF.speed * 0.9 : WOLF.speed;
    wolf.x += (dx / len) * speed * step;
    wolf.y += (dy / len) * speed * step;
    // Walls are solid: push the wolf back out of them.
    for (const s of state.structures) {
      if (s.id !== 'wall') continue;
      const sd = Math.hypot(wolf.x - s.x, wolf.y - s.y);
      const min = s.radius + wolf.radius;
      if (sd < min && sd > 0) {
        wolf.x = s.x + ((wolf.x - s.x) / sd) * min;
        wolf.y = s.y + ((wolf.y - s.y) / sd) * min;
      }
    }
    wolf.x = Math.max(50, Math.min(WORLD.width - 50, wolf.x));
    wolf.y = Math.max(50, Math.min(WORLD.height - 50, wolf.y));
    if (d < WOLF.biteRange + player.radius && wolf.biteIn <= 0 && player.invulnerableIn <= 0 && !fireNear) {
      wolf.biteIn = WOLF.biteCooldown;
      state.health -= WOLF.wolfBiteDamage;
      player.invulnerableIn = 0.9;
      player.hurtFlash = 0.35;
      const kx = (player.x - wolf.x) / (d || 1);
      const ky = (player.y - wolf.y) / (d || 1);
      player.x = Math.max(60, Math.min(WORLD.width - 60, player.x + kx * 26));
      player.y = Math.max(60, Math.min(WORLD.height - 60, player.y + ky * 26));
      events |= EVENT_HURT;
      if (state.health <= 0) {
        state.health = 0;
        state.over = true;
        events |= EVENT_OVER;
      }
    }
  }
  return events;
}

export function stepWorld(world, input, step) {
  const { state } = world;
  if (state.over) return EVENT_NONE;
  let events = EVENT_NONE;
  const player = state.player;
  state.time += step;
  player.invulnerableIn = Math.max(0, player.invulnerableIn - step);
  player.hurtFlash = Math.max(0, player.hurtFlash - step);
  if (state.messageIn > 0) state.messageIn -= step;

  // --- clock: day into night, night into a new dawn ---
  const wasNight = isNight(state);
  state.clock += step;
  if (state.clock >= DAY_LENGTH) {
    state.clock -= DAY_LENGTH;
    state.day += 1;
    state.daysSurvived += 1;
    events |= EVENT_DAWN;
  }
  const nowNight = isNight(state);
  if (nowNight && !wasNight) {
    state.spawnIn = 3;
    events |= EVENT_HOWL;
  }
  if (!nowNight && wasNight) {
    // Dawn scatters the pack: the wolves melt back into the treeline.
    state.wolvesBeaten += state.wolves.length;
    state.wolves = [];
  }

  // --- hunger and health ---
  state.hunger = Math.max(0, state.hunger - VITALS.hungerDrainPerSecond * step);
  if (state.hunger <= 0) {
    state.health -= VITALS.starveDamagePerSecond * step;
    if (state.health <= 0) {
      state.health = 0;
      state.over = true;
      return events | EVENT_OVER;
    }
  } else if (nearestFire(state, player.x, player.y, 150) && state.health < VITALS.healthMax) {
    state.health = Math.min(VITALS.healthMax, state.health + VITALS.fireHealPerSecond * step);
  }

  // --- movement: keys, or click-to-walk toward the mouse ---
  let mx = 0;
  let my = 0;
  if (input.held.left) mx -= 1;
  if (input.held.right) mx += 1;
  if (input.held.up) my -= 1;
  if (input.held.down) my += 1;
  if (mx === 0 && my === 0 && input.mouseTarget) {
    const dx = input.mouseTarget.x - player.x;
    const dy = input.mouseTarget.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 12) { mx = dx / d; my = dy / d; }
  }
  const moving = mx !== 0 || my !== 0;
  player.moving = moving;
  if (moving) {
    const len = Math.hypot(mx, my);
    player.x += (mx / len) * PLAYER.speed * step;
    player.y += (my / len) * PLAYER.speed * step;
    if (mx !== 0) player.facing = mx > 0 ? 1 : -1;
    player.walkPhase += step * 11;
  }
  player.x = Math.max(WORLD.margin, Math.min(WORLD.width - WORLD.margin, player.x));
  player.y = Math.max(WORLD.margin, Math.min(WORLD.height - WORLD.margin, player.y));

  // --- gathering: hold E near a node, or click a node to walk to it ---
  const target = nearestNode(state, PLAYER.gatherRange + 30);
  if (input.gatherHeld && target) {
    if (player.gatherTarget !== target) {
      player.gatherTarget = target;
      player.gatherProgress = 0;
    }
    player.gatherProgress += step;
    if (player.gatherProgress >= PLAYER.gatherTime) {
      const prize = gatherYield(target);
      state.inventory[prize.item] = (state.inventory[prize.item] || 0) + prize.count;
      state.gathered += prize.count;
      addPopup(state, target.x, target.y - 30, prize.label, '#ffe08a');
      target.alive = false;
      target.regrowIn = GATHER.nodeRespawnSeconds;
      player.gatherTarget = null;
      player.gatherProgress = 0;
      events |= EVENT_PICKUP;
    }
  } else {
    player.gatherTarget = null;
    player.gatherProgress = 0;
  }
  for (const node of state.nodes) {
    if (!node.alive) {
      node.regrowIn -= step;
      if (node.regrowIn <= 0) node.alive = true;
    }
  }

  // --- one-press actions: eat, craft ---
  for (const action of input.actions) {
    if (action === 'eat') {
      if (eatBerry(state)) {
        addPopup(state, player.x, player.y - 34, '+28 Hunger', '#ff9db4');
        events |= EVENT_EAT;
      } else {
        showMessage(state, 'No berries — gather from a berry bush first.', 2.2);
        events |= EVENT_DENIED;
      }
    } else if (action.startsWith('craft:')) {
      const id = action.slice('craft:'.length);
      const recipe = recipeFor(id);
      if (!recipe) continue;
      if (!canAfford(state.inventory, recipe)) {
        showMessage(state, `Need ${recipe.cost.wood ? `${recipe.cost.wood} wood ` : ''}${recipe.cost.stone ? `${recipe.cost.stone} stone` : ''}for a ${recipe.name}.`, 2.4);
        events |= EVENT_DENIED;
        continue;
      }
      payFor(state.inventory, recipe);
      const spot = placementFor(player, id);
      state.structures.push(createStructure(id, spot.x, spot.y));
      state.crafted += 1;
      addPopup(state, spot.x, spot.y - 30, `${recipe.name} built!`, '#9be8a2');
      events |= EVENT_CRAFT;
    }
  }

  // --- wolves: spawn after dark, hunt, and fear firelight ---
  if (nowNight) {
    state.spawnIn -= step;
    if (state.spawnIn <= 0 && state.wolves.length < WOLF.maxWolves) {
      const point = wolfSpawnPoint(world.random, state.structures);
      state.wolves.push(createWolf(point.x, point.y));
      state.spawnIn = WOLF.spawnIntervalNight;
      events |= EVENT_HOWL;
    }
  }
  events = stepWolves(world, step, events);
  // --- popups drift and fade ---
  for (const popup of state.popups) {
    popup.y -= 22 * step;
    popup.life -= step;
  }
  state.popups = state.popups.filter((p) => p.life > 0);

  // --- structures flicker ---
  for (const s of state.structures) {
    if (s.lit) s.flame += step * 9;
  }
  return events;
}

export function resetWorld(world) {
  const fresh = createWorld(world.random);
  world.state = fresh.state;
}

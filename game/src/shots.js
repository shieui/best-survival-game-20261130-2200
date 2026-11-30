// Screenshot scenes behind ?shot=day|night|build. Each one plays the real
// rules forward from a fresh seeded world, steered by a scripted forager,
// so the frame is what a real game looks like and the same seed always
// gives the same frame.
import { STEP, WORLD } from './config.js';
import { createStructure } from './entities.js';
import { stepWorld, EVENT_OVER } from './world.js';
import { SCREEN_PLAY } from './render.js';

const DAY_SECONDS = 9;
const NIGHT_SECONDS = 34;
const BUILD_SECONDS = 26;

function autopilotInput(world, targetNode) {
  const player = world.state.player;
  const held = { up: false, down: false, left: false, right: false };
  let gatherHeld = false;
  let mouseTarget = null;
  if (targetNode && targetNode.alive) {
    const dx = targetNode.x - player.x;
    const dy = targetNode.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 48) {
      if (dx > 8) held.right = true;
      if (dx < -8) held.left = true;
      if (dy > 8) held.down = true;
      if (dy < -8) held.up = true;
    } else {
      gatherHeld = true;
    }
  }
  return { held, gatherHeld, mouseTarget, actions: [] };
}

function nearestAliveNode(world) {
  const player = world.state.player;
  let best = null;
  let bestDistance = Infinity;
  for (const node of world.state.nodes) {
    if (!node.alive) continue;
    const d = Math.hypot(node.x - player.x, node.y - player.y);
    if (d < bestDistance) { best = node; bestDistance = d; }
  }
  return best;
}

// Gather for `seconds` by walking to the nearest node and holding E.
function gatherFor(world, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const events = stepWorld(world, autopilotInput(world, nearestAliveNode(world)), STEP);
    if (events & EVENT_OVER) break;
  }
}

// Set the named scene on a fresh world and return the screen to draw.
export function stageShot(name, world) {
  const state = world.state;
  if (name === 'night') {
    // A full day of gathering, then night falls: campfire lit, wolves close.
    gatherFor(world, DAY_SECONDS);
    state.inventory.wood = 9;
    state.inventory.stone = 5;
    state.inventory.berry = 4;
    state.structures.push(createStructure('campfire', state.player.x + 60, state.player.y + 30));
    state.structures.push(createStructure('wall', state.player.x - 70, state.player.y + 40));
    state.crafted = 2;
    state.clock = 78;
    state.day = 1;
    for (let i = 0; i < NIGHT_SECONDS / STEP; i += 1) {
      const events = stepWorld(world, autopilotInput(world, null), STEP);
      if (events & EVENT_OVER) break;
      if (world.state.wolves.length >= 2) break;
    }
    // Pull one wolf close to the firelight so the threat is unmistakable.
    const wolf = world.state.wolves[0];
    if (wolf) {
      wolf.x = state.player.x + 150;
      wolf.y = state.player.y - 60;
    }
    return { screen: SCREEN_PLAY, score: 0 };
  }
  if (name === 'build') {
    gatherFor(world, BUILD_SECONDS);
    state.inventory.wood = 12;
    state.inventory.stone = 6;
    state.inventory.berry = 5;
    state.structures.push(createStructure('campfire', state.player.x + 70, state.player.y + 26));
    state.structures.push(createStructure('wall', state.player.x - 80, state.player.y + 44));
    state.structures.push(createStructure('wall', state.player.x - 80, state.player.y - 10));
    state.structures.push(createStructure('torch', state.player.x + 110, state.player.y - 40));
    state.crafted = 4;
    return { screen: SCREEN_PLAY, score: 0 };
  }
  // Day (the cover): bright morning, mid-gather, full HUD and inventory.
  gatherFor(world, DAY_SECONDS);
  state.inventory.wood = 6;
  state.inventory.stone = 3;
  state.inventory.berry = 4;
  // Frame the forager near the island's centre so the cover is not edge-clamped.
  let centreNode = null;
  let centreDistance = Infinity;
  for (const node of world.state.nodes) {
    if (!node.alive) continue;
    const d = Math.hypot(node.x - WORLD.width / 2, node.y - WORLD.height / 2);
    if (d < centreDistance) { centreNode = node; centreDistance = d; }
  }
  const node = centreNode || nearestAliveNode(world);
  if (node) {
    state.player.x = node.x - 40;
    state.player.y = node.y + 10;
    state.player.gatherTarget = node;
    state.player.gatherProgress = 0.3;
  }
  return { screen: SCREEN_PLAY, score: 0 };
}

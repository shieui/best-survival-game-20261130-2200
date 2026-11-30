// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and game over.
//
// ?seed=N fixes the island. ?shot=day|night|build (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, stepWorld, EVENT_CRAFT, EVENT_DENIED, EVENT_DAWN, EVENT_EAT, EVENT_HOWL, EVENT_HURT, EVENT_OVER, EVENT_PICKUP } from './world.js';
import { ACTION_CONFIRM, ACTION_EAT, ACTION_GATHER, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function scoreOf(state) {
  return state.gathered + state.daysSurvived * 50 + state.crafted * 20;
}

function playSound(events) {
  if (events & EVENT_PICKUP) audio.pickup();
  if (events & EVENT_CRAFT) audio.craft();
  if (events & EVENT_EAT) audio.eat();
  if (events & EVENT_HURT) audio.hurt();
  if (events & EVENT_DAWN) audio.dawn();
  if (events & EVENT_HOWL) audio.wolfHowl();
  if (events & EVENT_DENIED) audio.denied();
}

function runShot(name) {
  const scene = stageShot(name, world);
  // Paint synchronously (twice, as the loop would) so the frame exists even
  // where requestAnimationFrame never fires, e.g. a headless screenshot run.
  renderer.draw(world.state, scene.screen, scene.score);
  renderer.draw(world.state, scene.screen, scene.score);
  window.__shotReady = true;
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let mouseTarget = null;
  let gatherHeld = false;

  function describe() {
    const state = world.state;
    status.textContent = `Emberfall, day ${state.day}. Health ${Math.round(state.health)}, hunger ${Math.round(state.hunger)}. Wood ${state.inventory.wood}, stone ${state.inventory.stone}, berries ${state.inventory.berry}. ${state.wolves.length} wolves nearby.`;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const { actions, clicked } = input.takeActions();
    audio.unlock();
    if (clicked) {
      const cam = renderer.cameraFor(world.state);
      const scaleX = canvas.width / canvas.getBoundingClientRect().width;
      const scaleY = canvas.height / canvas.getBoundingClientRect().height;
      mouseTarget = {
        x: cam.x + input.mouse.x * scaleX,
        y: cam.y + input.mouse.y * scaleY,
      };
      if (screen === SCREEN_TITLE) screen = SCREEN_PLAY;
      else if (screen === SCREEN_OVER) {
        world.state = createWorld(createRandom(Math.floor(Math.random() * 4294967296))).state;
        screen = SCREEN_PLAY;
      }
    }
    gatherHeld = false;
    for (const action of actions) {
      if (action === ACTION_CONFIRM) {
        if (screen === SCREEN_TITLE) screen = SCREEN_PLAY;
        else if (screen === SCREEN_OVER) {
          world.state = createWorld(createRandom(Math.floor(Math.random() * 4294967296))).state;
          screen = SCREEN_PLAY;
        }
      } else if (action === ACTION_PAUSE) {
        if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
        else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      } else if (action === ACTION_MUTE) {
        audio.toggleMute();
      }
    }
    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      let firstStep = true;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const stepInput = {
          held: input.held,
          gatherHeld: false,
          mouseTarget,
          actions: [],
        };
        // E is held, not pressed: poll the physical key each step.
        stepInput.gatherHeld = heldKeys.has('KeyE');
        // One-press actions go to the first step only.
        if (firstStep) stepInput.actions = actions.filter((a) => a === ACTION_EAT || a.startsWith('craft:'));
        firstStep = false;
        const events = stepWorld(world, stepInput, STEP);
        playSound(events);
        if (events & EVENT_OVER) screen = SCREEN_OVER;
        if (world.state.over) screen = SCREEN_OVER;
      }
      describe();
    }
    renderer.draw(world.state, screen, scoreOf(world.state));
  }

  // Track the E key directly so holding it gathers continuously.
  const heldKeys = new Set();
  window.addEventListener('keydown', (event) => heldKeys.add(event.code));
  window.addEventListener('keyup', (event) => heldKeys.delete(event.code));

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

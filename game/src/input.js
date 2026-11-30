// Keyboard and mouse state. Movement keys are read every frame; single-press
// actions (gather, craft, eat, pause) are queued once per key press.
export const ACTION_GATHER = 'gather';
export const ACTION_EAT = 'eat';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_CONFIRM = 'confirm';

const MOVE_KEYS = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false };
  const queue = [];
  const mouse = { x: 0, y: 0, clicked: false, worldX: 0, worldY: 0 };

  function onKeyDown(event) {
    const direction = MOVE_KEYS[event.code];
    if (direction) {
      held[direction] = true;
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'KeyE') queue.push(ACTION_GATHER);
    else if (event.code === 'KeyQ') queue.push(ACTION_EAT);
    else if (event.code === 'Escape' || event.code === 'KeyP') queue.push(ACTION_PAUSE);
    else if (event.code === 'KeyM') queue.push(ACTION_MUTE);
    else if (event.code === 'Enter' || event.code === 'Space') queue.push(ACTION_CONFIRM);
    else if (event.code === 'Digit1') queue.push('craft:campfire');
    else if (event.code === 'Digit2') queue.push('craft:wall');
    else if (event.code === 'Digit3') queue.push('craft:torch');
  }

  function onKeyUp(event) {
    const direction = MOVE_KEYS[event.code];
    if (direction) held[direction] = false;
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    mouse.clicked = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    held,
    mouse,
    takeActions() {
      const actions = queue.splice(0, queue.length);
      const clicked = mouse.clicked;
      mouse.clicked = false;
      return { actions, clicked };
    },
  };
}

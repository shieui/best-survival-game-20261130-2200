// Everything the player sees: the island, its trees and fires, the forager,
// the wolves, the day-night light, and the HUD in the same hand-drawn style.
// All art is vector shapes drawn here — no image files anywhere.
import { DAY, PALETTE, VIEW, WORLD } from './config.js';
import { NODE_TREE, NODE_ROCK, NODE_BUSH } from './entities.js';
import { RECIPES } from './config.js';
import { daylight, isNight } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixColor(c1, c2, t) {
  return [0, 1, 2].map((i) => Math.round(lerp(c1[i], c2[i], t)));
}

function hexToRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

function rgb(color, alpha) {
  return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fitCanvas() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.width = VIEW.width;
    canvas.height = VIEW.height;
    canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
    canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  }
  fitCanvas();
  window.addEventListener('resize', fitCanvas);

  function cameraFor(state) {
    const x = Math.max(0, Math.min(WORLD.width - VIEW.width, state.player.x - VIEW.width / 2));
    const y = Math.max(0, Math.min(WORLD.height - VIEW.height, state.player.y - VIEW.height / 2));
    return { x, y };
  }

  function drawWater(state) {
    const night = isNight(state);
    ctx.fillStyle = night ? PALETTE.waterNight : PALETTE.water;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const y = 30 + i * 26 + Math.sin(state.time * 0.7 + i * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(20 + i * 30, y);
      ctx.quadraticCurveTo(200 + i * 90, y + 8, 420 + i * 120, y);
      ctx.stroke();
    }
  }

  function drawGround(state, cam) {
    const light = daylight(state);
    const day = hexToRgb(PALETTE.grassDay);
    const night = hexToRgb(PALETTE.grassNight);
    const t = light < 0 ? 1 : 1 - light;
    const ground = rgb(mixColor(day, night, Math.min(1, t)), 1);
    ctx.fillStyle = ground;
    ctx.beginPath();
    ctx.roundRect(-cam.x + WORLD.margin - 24, -cam.y + WORLD.margin - 24,
      WORLD.width - 2 * WORLD.margin + 48, WORLD.height - 2 * WORLD.margin + 48, 48);
    ctx.fill();
    // Sandy beach ring.
    ctx.strokeStyle = '#d9c48a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(-cam.x + WORLD.margin - 14, -cam.y + WORLD.margin - 14,
      WORLD.width - 2 * WORLD.margin + 28, WORLD.height - 2 * WORLD.margin + 28, 40);
    ctx.stroke();
    // Grass tufts and flowers.
    for (const d of state.decor) {
      const x = d.x - cam.x;
      const y = d.y - cam.y;
      if (x < -10 || x > VIEW.width + 10 || y < -10 || y > VIEW.height + 10) continue;
      if (d.flower) {
        ctx.fillStyle = d.hue;
        ctx.beginPath();
        ctx.arc(x, y, d.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(40, 90, 40, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 3, y - 7);
        ctx.moveTo(x + 2, y);
        ctx.lineTo(x + 4, y - 6);
        ctx.stroke();
      }
    }
  }

  function drawNode(state, node, cam) {
    const x = node.x - cam.x;
    const y = node.y - cam.y;
    if (x < -60 || x > VIEW.width + 60 || y < -80 || y > VIEW.height + 60) return;
    const sway = Math.sin(state.time * 1.2 + node.sway) * 2;
    if (node.kind === NODE_TREE) {
      if (!node.alive) {
        // A fresh stump with a sprout: the tree grows back in 45 seconds.
        ctx.fillStyle = '#8a6b48';
        ctx.fillRect(x - 7, y - 4, 14, 10);
        ctx.fillStyle = '#6fae4e';
        ctx.beginPath();
        ctx.arc(x, y - 8, 5, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.fillStyle = PALETTE.wood;
      ctx.fillRect(x - 5, y - 6, 10, 26);
      ctx.fillStyle = PALETTE.leaf;
      ctx.beginPath();
      ctx.arc(x + sway, y - 22, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.leafLight;
      ctx.beginPath();
      ctx.arc(x - 8 + sway, y - 30, 14, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.kind === NODE_ROCK) {
      ctx.fillStyle = node.alive ? PALETTE.stone : '#6f6f76';
      ctx.beginPath();
      ctx.moveTo(x - 20, y + 8);
      ctx.lineTo(x - 12, y - 14);
      ctx.lineTo(x + 6, y - 18);
      ctx.lineTo(x + 20, y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.moveTo(x - 12, y - 14);
      ctx.lineTo(x + 6, y - 18);
      ctx.lineTo(x + 2, y - 4);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#2f6b2a';
      ctx.beginPath();
      ctx.arc(x - 10, y, 14, 0, Math.PI * 2);
      ctx.arc(x + 10, y, 14, 0, Math.PI * 2);
      ctx.arc(x, y - 10, 15, 0, Math.PI * 2);
      ctx.fill();
      if (node.alive) {
        ctx.fillStyle = PALETTE.berry;
        for (const [bx, by] of [[-10, -4], [8, -8], [2, 4], [-2, -12]]) {
          ctx.beginPath();
          ctx.arc(x + bx, y + by, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawStructure(state, s, cam) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) return;
    if (s.id === 'campfire') {
      const flicker = Math.sin(s.flame) * 3 + Math.sin(s.flame * 2.7) * 2;
      const glow = ctx.createRadialGradient(x, y - 10, 8, x, y - 10, 130);
      glow.addColorStop(0, 'rgba(255, 170, 60, 0.4)');
      glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y - 10, 130, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6e6e76';
      for (const [sx, sy] of [[-16, 6], [16, 6], [0, 10]]) {
        ctx.beginPath();
        ctx.arc(x + sx, y + sy, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = PALETTE.fire;
      ctx.beginPath();
      ctx.moveTo(x - 12, y + 4);
      ctx.quadraticCurveTo(x - 14, y - 22 - flicker, x, y - 30 - flicker);
      ctx.quadraticCurveTo(x + 14, y - 22 - flicker, x + 12, y + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath();
      ctx.moveTo(x - 6, y + 2);
      ctx.quadraticCurveTo(x - 7, y - 12, x, y - 18);
      ctx.quadraticCurveTo(x + 7, y - 12, x + 6, y + 2);
      ctx.closePath();
      ctx.fill();
    } else if (s.id === 'wall') {
      ctx.fillStyle = '#8a5f36';
      ctx.fillRect(x - 26, y - 26, 52, 14);
      ctx.fillRect(x - 26, y - 12, 52, 14);
      ctx.fillStyle = '#6e4a28';
      ctx.fillRect(x - 26, y - 26, 52, 3);
      ctx.fillRect(x - 2, y - 26, 4, 28);
    } else {
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(x - 3, y - 22, 6, 26);
      const flicker = Math.sin(s.flame * 1.3) * 2;
      ctx.fillStyle = PALETTE.fire;
      ctx.beginPath();
      ctx.arc(x, y - 26 - flicker * 0.4, 8 + flicker * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath();
      ctx.arc(x, y - 26, 4, 0, Math.PI * 2);
      ctx.fill();
      const glow = ctx.createRadialGradient(x, y - 26, 4, x, y - 26, 70);
      glow.addColorStop(0, 'rgba(255, 170, 60, 0.35)');
      glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y - 26, 70, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer(state, cam) {
    const p = state.player;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const bob = p.moving ? Math.sin(p.walkPhase) * 3 : Math.sin(state.time * 2) * 1;
    ctx.save();
    if (p.hurtFlash > 0 && Math.floor(state.time * 14) % 2 === 0) ctx.globalAlpha = 0.45;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 14, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = 5;
    const stepSwing = p.moving ? Math.sin(p.walkPhase) * 6 : 0;
    ctx.beginPath();
    ctx.moveTo(x - 4, y + 4);
    ctx.lineTo(x - 4 + stepSwing, y + 14);
    ctx.moveTo(x + 4, y + 4);
    ctx.lineTo(x + 4 - stepSwing, y + 14);
    ctx.stroke();
    // Cloak body.
    ctx.fillStyle = PALETTE.playerCloak;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 8);
    ctx.quadraticCurveTo(x - 14, y - 12 + bob, x, y - 14 + bob);
    ctx.quadraticCurveTo(x + 14, y - 12 + bob, x + 12, y + 8);
    ctx.closePath();
    ctx.fill();
    // Hood and face.
    ctx.fillStyle = '#8a4522';
    ctx.beginPath();
    ctx.arc(x, y - 16 + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerSkin;
    ctx.beginPath();
    ctx.arc(x + p.facing * 3, y - 15 + bob, 6, 0, Math.PI * 2);
    ctx.fill();
    // Axe in hand while gathering.
    if (p.gatherTarget) {
      ctx.strokeStyle = '#7a5230';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + p.facing * 12, y - 4);
      ctx.lineTo(x + p.facing * 20, y - 16);
      ctx.stroke();
      ctx.fillStyle = '#c9c9d1';
      ctx.beginPath();
      ctx.arc(x + p.facing * 21, y - 17, 5, 0, Math.PI * 2);
      ctx.fill();
      // Gather progress ring.
      const progress = p.gatherProgress / 0.55;
      ctx.strokeStyle = '#ffe08a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y - 34, 12, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWolf(state, wolf, cam) {
    const x = wolf.x - cam.x;
    const y = wolf.y - cam.y;
    if (x < -50 || x > VIEW.width + 50 || y < -50 || y > VIEW.height + 50) return;
    const run = Math.sin(wolf.phase) * 3;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(x, y, 22, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    const dir = wolf.x < state.player.x ? 1 : -1;
    ctx.beginPath();
    ctx.arc(x + dir * 20, y - 6, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + dir * 14, y - 14);
    ctx.lineTo(x + dir * 18, y - 24);
    ctx.lineTo(x + dir * 22, y - 13);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - dir * 20, y - 2);
    ctx.quadraticCurveTo(x - dir * 34, y - 8 + run, x - dir * 30, y + 4);
    ctx.closePath();
    ctx.fill();
    // Glowing eyes — the threat reads at a glance, even in the dark.
    ctx.fillStyle = PALETTE.wolfEye;
    ctx.beginPath();
    ctx.arc(x + dir * 23, y - 8, 2.6, 0, Math.PI * 2);
    ctx.arc(x + dir * 16, y - 8, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', x, y - 30);
  }

  function drawNight(state, cam) {
    const light = daylight(state);
    if (light >= 0.9) return;
    const darkness = light < 0 ? 0.62 : (0.9 - light) * 0.55;
    ctx.fillStyle = `rgba(8, 12, 40, ${darkness.toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    if (light < 0) {
      // Stars.
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 40; i += 1) {
        const sx = (i * 173 + 41) % VIEW.width;
        const sy = (i * 97 + 13) % 240;
        const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(state.time * 1.5 + i));
        ctx.globalAlpha = twinkle;
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
      // Moon.
      ctx.fillStyle = '#f2ead0';
      ctx.beginPath();
      ctx.arc(VIEW.width - 110, 70, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(200,190,150,0.7)';
      ctx.beginPath();
      ctx.arc(VIEW.width - 118, 64, 6, 0, Math.PI * 2);
      ctx.arc(VIEW.width - 102, 78, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Firelight holes in the dark.
    for (const s of state.structures) {
      if (!s.lit) continue;
      const x = s.x - cam.x;
      const y = s.y - cam.y;
      const radius = s.id === 'campfire' ? 150 : 80;
      const glow = ctx.createRadialGradient(x, y - 10, 10, x, y - 10, radius);
      glow.addColorStop(0, 'rgba(255, 190, 90, 0.22)');
      glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y - 10, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function bar(x, y, width, height, fraction, fill, label, icon) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.roundRect(x - 4, y - 4, width + 8, height + 8, 6);
    ctx.fill();
    ctx.fillStyle = '#3a2f28';
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 4);
    ctx.fill();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(0, width * Math.min(1, Math.max(0, fraction))), height, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${icon} ${label} ${Math.round(fraction * 100)}`, x + 8, y + height / 2 + 0.5);
  }

  function drawHud(state, screen) {
    const night = isNight(state);
    // Top-left panel: health, hunger, day.
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.roundRect(14, 12, 300, 96, 12);
    ctx.fill();
    bar(28, 24, 240, 20, state.health / 100, '#d94f3d', 'Health', '♥');
    bar(28, 52, 240, 20, state.hunger / 100, '#e8a13c', 'Hunger', '🍖');
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const clockLabel = night ? '🌙 Night' : '☀ Day';
    ctx.fillText(`${clockLabel} ${state.day}  ·  ${state.daysSurvived} day${state.daysSurvived === 1 ? '' : 's'} survived`, 28, 92);
    // Day-night dial, top centre.
    const dialX = VIEW.width / 2;
    const dialY = 40;
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.arc(dialX, dialY, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a7a55';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(dialX, dialY, 30, 0, Math.PI * 2);
    ctx.stroke();
    const angle = (state.clock / 120) * Math.PI * 2 - Math.PI / 2;
    const sunX = dialX + Math.cos(angle) * 20;
    const sunY = dialY + Math.sin(angle) * 20;
    ctx.fillStyle = night ? '#f2ead0' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(night ? 'NIGHT' : 'DAY', dialX, dialY + 46);
    // Score, top right.
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.roundRect(VIEW.width - 214, 12, 200, 64, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`★ ${state.gathered + state.daysSurvived * 50 + state.crafted * 20}`, VIEW.width - 28, 34);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`gathered ${state.gathered} · built ${state.crafted}`, VIEW.width - 28, 58);
    if (state.wolves.length > 0) {
      ctx.fillStyle = '#ff5a3c';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`⚠ ${state.wolves.length} shadow ${state.wolves.length === 1 ? 'wolf' : 'wolves'} hunting!`, VIEW.width / 2, 108);
    }
    // Inventory bar, bottom centre.
    const slots = [
      { item: 'wood', icon: '🪵', label: 'Wood' },
      { item: 'stone', icon: '🪐', label: 'Stone' },
      { item: 'berry', icon: '🫐', label: 'Berries' },
    ];
    const barWidth = 300;
    const barX = (VIEW.width - barWidth) / 2;
    const barY = VIEW.height - 62;
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.roundRect(barX, barY, barWidth, 50, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('INVENTORY', barX + barWidth / 2, barY + 12);
    slots.forEach((slot, i) => {
      const sx = barX + 40 + i * 100;
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText(`${slot.icon} ${state.inventory[slot.item] || 0}`, sx, barY + 34);
    });
    // Craft menu, bottom left.
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.roundRect(14, VIEW.height - 118, 330, 106, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('CRAFT  (click a node or press E to gather)', 28, VIEW.height - 102);
    RECIPES.forEach((recipe, i) => {
      const affordable = Object.entries(recipe.cost).every(([item, n]) => (state.inventory[item] || 0) >= n);
      ctx.fillStyle = affordable ? '#9be8a2' : '#c9bda2';
      ctx.font = '13px system-ui, sans-serif';
      const cost = Object.entries(recipe.cost).map(([item, n]) => `${n} ${item}`).join(' + ');
      ctx.fillText(`[${recipe.key}] ${recipe.name} — ${cost}`, 28, VIEW.height - 80 + i * 20);
    });
    // Controls, bottom right.
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.roundRect(VIEW.width - 264, VIEW.height - 62, 250, 50, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WASD / arrows move · E gather', VIEW.width - 250, VIEW.height - 44);
    ctx.fillText('Q eat berry · P pause · M mute', VIEW.width - 250, VIEW.height - 26);
    // Centre message.
    if (state.messageIn > 0 && state.message) {
      ctx.fillStyle = 'rgba(20,26,18,0.85)';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const width = ctx.measureText(state.message).width + 36;
      ctx.beginPath();
      ctx.roundRect(VIEW.width / 2 - width / 2, 128, width, 36, 10);
      ctx.fill();
      ctx.fillStyle = '#ffe08a';
      ctx.fillText(state.message, VIEW.width / 2, 147);
    }
    // Popups.
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const popup of state.popups) {
      ctx.globalAlpha = Math.min(1, popup.life);
      ctx.fillStyle = popup.color;
      ctx.fillText(popup.text, popup.x - cameraFor(state).x, popup.y - cameraFor(state).y);
    }
    ctx.globalAlpha = 1;
    if (screen === SCREEN_OVER) return;
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(10, 16, 10, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffcf5e';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('EMBERFALL', VIEW.width / 2, 220);
    ctx.fillStyle = '#f2e8c9';
    ctx.font = '22px Georgia, serif';
    ctx.fillText('A lone forager. One small island. Nights that hunt.', VIEW.width / 2, 268);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Gather wood, stone and berries by day. Build a campfire before dark.', VIEW.width / 2, 320);
    ctx.fillText('Shadow wolves come at night — firelight keeps them back. Eat berries to stay alive.', VIEW.width / 2, 346);
    ctx.fillStyle = '#9be8a2';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press Enter or click to begin  ·  WASD to move  ·  E to gather', VIEW.width / 2, 420);
    if (best > 0) {
      ctx.fillStyle = '#f2e8c9';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`Best score: ${best}`, VIEW.width / 2, 460);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10, 16, 10, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#f2e8c9';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Paused', VIEW.width / 2, VIEW.height / 2 - 10);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Press P or Esc to keep surviving', VIEW.width / 2, VIEW.height / 2 + 30);
  }

  function drawOver(state, score) {
    ctx.fillStyle = 'rgba(20, 6, 6, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ff8a6b';
    ctx.font = 'bold 52px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('The island keeps your ember.', VIEW.width / 2, 300);
    ctx.fillStyle = '#f2e8c9';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`You survived ${state.daysSurvived} day${state.daysSurvived === 1 ? '' : 's'} and gathered ${state.gathered} things.`, VIEW.width / 2, 350);
    ctx.fillText(`Score: ${score}`, VIEW.width / 2, 384);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Press Enter to forage again', VIEW.width / 2, 440);
  }

  function draw(state, screen, score) {
    const cam = cameraFor(state);
    drawWater(state);
    drawGround(state, cam);
    const drawables = [];
    for (const node of state.nodes) drawables.push({ y: node.y, draw: () => drawNode(state, node, cam) });
    for (const s of state.structures) drawables.push({ y: s.y, draw: () => drawStructure(state, s, cam) });
    for (const wolf of state.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(state, wolf, cam) });
    drawables.push({ y: state.player.y, draw: () => drawPlayer(state, cam) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();
    drawNight(state, cam);
    if (screen !== SCREEN_TITLE) drawHud(state, screen);
    if (screen === SCREEN_TITLE) drawTitle(state, score);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, score);
  }

  return { draw, cameraFor };
}

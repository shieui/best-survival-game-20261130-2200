// Crafting and eating: the recipes, what they cost, and what they give back.
// Nothing here touches the canvas; world.js calls these when the player asks.
import { RECIPES, VITALS } from './config.js';

export function recipeFor(id) {
  return RECIPES.find((recipe) => recipe.id === id) || null;
}

export function canAfford(inventory, recipe) {
  return Object.entries(recipe.cost).every(([item, count]) => (inventory[item] || 0) >= count);
}

export function missingItems(inventory, recipe) {
  return Object.entries(recipe.cost)
    .filter(([item, count]) => (inventory[item] || 0) < count)
    .map(([item, count]) => `${count - (inventory[item] || 0)} ${item}`);
}

// Spend the cost and return true, or leave the inventory alone and return false.
export function payFor(inventory, recipe) {
  if (!canAfford(inventory, recipe)) return false;
  for (const [item, count] of Object.entries(recipe.cost)) inventory[item] -= count;
  return true;
}

export function eatBerry(state) {
  if ((state.inventory.berry || 0) <= 0) return false;
  state.inventory.berry -= 1;
  state.hunger = Math.min(VITALS.hungerMax, state.hunger + VITALS.berryHunger);
  state.health = Math.min(VITALS.healthMax, state.health + VITALS.berryHeal);
  return true;
}

// Where a new structure lands: just in front of the forager, on the island.
export function placementFor(player, id) {
  const distance = id === 'wall' ? 52 : 46;
  const x = player.x + player.facing * distance;
  const y = player.y + 18;
  return { x: Math.max(80, Math.min(1520, x)), y: Math.max(80, Math.min(920, y)) };
}

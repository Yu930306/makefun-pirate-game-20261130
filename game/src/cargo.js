// Cargo, crew and gold: pick up what sinks, haul it home, sell it at the
// port, and dig the one treasure on Treasure Isle. Gold is the score.

import { PLAYER, PRICES, TREASURE_GOLD } from './config.js';
import { distanceToIsland } from './sea.js';
import { addFloat } from './combat.js';

export function cargoCount(player) {
  return player.cargo.gold + player.cargo.rum + player.cargo.sugar;
}

export function cargoFull(player) {
  return cargoCount(player) >= PLAYER.cargoCap;
}

/** Sail over a floating crate to pick it up (unless the hold is full). */
export function tryPickup(state) {
  const p = state.player;
  for (const crate of state.crates) {
    if (crate.taken) continue;
    if (Math.hypot(crate.x - p.x, crate.y - p.y) < 46) {
      if (cargoFull(p)) {
        state.message = 'HOLD FULL — sell at the home port!';
        state.messageT = 2;
        continue;
      }
      crate.taken = true;
      p.cargo[crate.kind] += 1;
      state.sound.coin();
      addFloat(state, p.x, p.y - 40, `+1 ${crate.kind.toUpperCase()}`, '#ffd76a');
    }
  }
  state.crates = state.crates.filter((c) => !c.taken);
}

/** What the hold is worth at the port right now. */
export function holdValue(player) {
  return player.cargo.gold * PRICES.gold
    + player.cargo.rum * PRICES.rum
    + player.cargo.sugar * PRICES.sugar;
}

/** Sell everything in the hold at the home port. */
export function sellCargo(state) {
  const p = state.player;
  const value = holdValue(p);
  if (value <= 0) return 0;
  p.cargo = { gold: 0, rum: 0, sugar: 0 };
  p.gold += value;
  state.stats.soldGold += value;
  state.sound.coin();
  addFloat(state, p.x, p.y - 44, `+${value} GOLD`, '#ffd76a');
  state.message = `Sold the cargo for ${value} gold!`;
  state.messageT = 2.5;
  return value;
}

/** Dig the treasure on Treasure Isle (once per voyage). */
export function digTreasure(state) {
  const p = state.player;
  p.gold += TREASURE_GOLD;
  state.stats.dugGold += TREASURE_GOLD;
  state.dugTreasure = true;
  state.sound.coin();
  addFloat(state, p.x, p.y - 44, `+${TREASURE_GOLD} GOLD — TREASURE!`, '#ffd76a');
  state.message = 'You dug up the buried treasure! +500 gold';
  state.messageT = 3;
}

/**
 * The context action (E): dig when moored off Treasure Isle, sell when
 * moored at the home port, otherwise nothing. Returns what happened.
 */
export function contextAction(state) {
  const p = state.player;
  const port = state.sea.islands[0];
  const treasure = state.sea.islands[1];
  if (!state.dugTreasure && distanceToIsland(treasure, p.x, p.y) < treasure.r + 90) {
    digTreasure(state);
    return 'dig';
  }
  if (distanceToIsland(port, p.x, p.y) < port.r + 90 && holdValue(p) > 0) {
    sellCargo(state);
    return 'sell';
  }
  if (distanceToIsland(port, p.x, p.y) < port.r + 90) {
    // Moor at the port: patch the hull a little, slowly.
    if (p.hull < p.maxHull) {
      p.hull = Math.min(p.maxHull, p.hull + 2);
      state.message = 'Moored at port — hull patching…';
      state.messageT = 1;
      return 'repair';
    }
    state.message = 'Hold is empty — go sink a ship or dig for treasure!';
    state.messageT = 2;
    return 'none';
  }
  state.message = 'Nothing to do here — sail to the port or Treasure Isle.';
  state.messageT = 2;
  return 'none';
}

/** The hint line for the E key, depending on where the ship is. */
export function contextHint(state) {
  const p = state.player;
  const port = state.sea.islands[0];
  const treasure = state.sea.islands[1];
  if (!state.dugTreasure && distanceToIsland(treasure, p.x, p.y) < treasure.r + 90) return 'E — DIG FOR TREASURE';
  if (distanceToIsland(port, p.x, p.y) < port.r + 90) {
    return holdValue(p) > 0 ? 'E — SELL CARGO' : 'E — MOOR & REPAIR';
  }
  return '';
}

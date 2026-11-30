// The four screenshot scenes behind ?shot=start|play|battle|end. Each one
// stages a real game state (never a mock-up) and steps it forward a fixed
// number of frames with a scripted helm, so the frame is what a short game
// really looks like and the same seed always gives the same frame.

import { PLAYER, STEP } from './config.js';
import { createEnemy } from './ships.js';
import { fireBroadside, addFloat } from './combat.js';
import { ENEMY_TYPES } from './config.js';
import { updateSea } from './sea.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Steer toward a point: returns -1/0/+1 for the rudder. */
function steerToward(state, tx, ty) {
  const p = state.player;
  const want = Math.atan2(ty - p.y, tx - p.x);
  let diff = want - p.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
}

function stepGame(game, seconds, helm) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    game.step(STEP, helm(game.state, i));
  }
}

/**
 * Set the game to the named scene and return the screen to draw over it
 * and the best score to show. `game` is the live game object from main.js.
 */
export function stageShot(name, game) {
  const state = game.state;
  if (name === 'play') {
    game.reset();
    const s = game.state;
    s.sea.wind.dir = Math.PI * 0.15; // wind from the west, blowing east
    s.sea.wind.speed = 13;
    s.player.x = 500; s.player.y = 980; s.player.heading = 0.35;
    s.player.sail = 3;
    // A merchant ahead to chase, a skiff on the horizon.
    s.enemies.push(createEnemy('merchant', 1180, 700, Math.PI * 0.9, s.rng));
    s.enemies.push(createEnemy('skiff', 1900, 420, Math.PI * 1.1, s.rng));
    s.spawnT = 25;
    // Two legs, around the reef cluster in mid-sea: north first, then east.
    stepGame(game, 7, (st) => ({
      turn: steerToward(st, 1050, 420),
      fire: false, sailUp: false, sailDown: false, crew: null,
      dig: false, pause: false, confirm: false, restart: false, mute: false,
      mouse: { x: 900, y: 300, seen: true },
    }));
    stepGame(game, 7, (st) => ({
      turn: steerToward(st, 1800, 560),
      fire: false, sailUp: false, sailDown: false, crew: null,
      dig: false, pause: false, confirm: false, restart: false, mute: false,
      mouse: { x: 900, y: 300, seen: true },
    }));
    // A staged frame wants a sound hull and a clear message line.
    s.player.hull = s.player.maxHull;
    s.message = '';
    s.messageT = 0;
    // Let off one broadside at the merchant so the arc and balls read.
    const p = s.player;
    p.reload = 0;
    game.step(STEP, {
      turn: 0, fire: true, sailUp: false, sailDown: false, crew: null,
      dig: false, pause: false, confirm: false, restart: false, mute: false,
      mouse: { x: 900, y: 300, seen: true },
    });
    stepGame(game, 0.45, (st) => ({
      turn: 0, fire: false, sailUp: false, sailDown: false, crew: null,
      dig: false, pause: false, confirm: false, restart: false, mute: false,
      mouse: { x: 900, y: 300, seen: true },
    }));
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'battle') {
    game.reset();
    const s = game.state;
    s.sea.wind.dir = -Math.PI * 0.6;
    s.sea.wind.speed = 11;
    s.sea.wind.gust = 1;
    s.player.x = 1280; s.player.y = 720; s.player.heading = -0.5;
    s.player.sail = 2;
    s.player.gold = 340;
    s.player.cargo = { gold: 3, rum: 2, sugar: 1 };
    // A warship close off the starboard bow, already hurt and smoking.
    // Starboard of heading -0.5 is ~1.07 rad, so the ship sits 200 px that way.
    const war = createEnemy('warship', 1380, 900, 2.6, s.rng);
    war.hull = 78;
    s.enemies.push(war);
    s.enemies.push(createEnemy('skiff', 2050, 900, Math.PI, s.rng));
    s.spawnT = 25;
    s.aimSide = 'starboard';
    // Fire the broadside, then freeze the balls mid-flight.
    s.player.reload = 0;
    game.step(STEP, {
      turn: 0, fire: true, sailUp: false, sailDown: false, crew: null,
      dig: false, pause: false, confirm: false, restart: false, mute: false,
      mouse: { x: 1000, y: 200, seen: true },
    });
    stepGame(game, 0.35, (st) => ({
      turn: 0, fire: false, sailUp: false, sailDown: false, crew: null,
      dig: false, pause: false, confirm: false, restart: false, mute: false,
      mouse: { x: 1000, y: 200, seen: true },
    }));
    // A couple of damage numbers already in the air.
    addFloat(s, war.x, war.y - 40, '-12', '#ffd76a');
    addFloat(s, war.x + 30, war.y - 20, '-12', '#ffd76a');
    s.message = 'Enemy warship off the starboard bow!';
    s.messageT = 3;
    return { screen: SCREEN_PLAY, best: 340 };
  }

  if (name === 'end') {
    game.reset();
    const s = game.state;
    s.sea.wind.dir = Math.PI * 0.2;
    s.sea.wind.speed = 9;
    // The brig at anchor off Treasure Isle, hold full, treasure dug.
    s.player.x = 2050; s.player.y = 480; s.player.heading = 2.4;
    s.player.sail = 0;
    s.player.gold = 1240;
    s.player.cargo = { gold: 4, rum: 3, sugar: 2 };
    s.dugTreasure = true;
    s.stats = { sunk: 3, soldGold: 480, dugGold: 500 };
    s.over = true;
    s.victory = true;
    stepGame(game, 2, (st) => ({
      turn: 0, fire: false, sailUp: false, sailDown: false, crew: null,
      dig: false, pause: false, confirm: false, restart: false, mute: false,
      mouse: { x: 640, y: 360, seen: false },
    }));
    // Decentre the camera so the brig sits clear of the tally text, with
    // Treasure Isle still in frame at the top right.
    s.camera.x = 1120;
    s.camera.y = 120;
    return { screen: SCREEN_OVER, best: 1240 };
  }

  // start (default): title screen, brig at anchor off the home port.
  // The ship stays put (harbour ambience only) so it sits clear of the
  // title text, low and left of centre.
  game.reset();
  const s = game.state;
  s.sea.wind.dir = Math.PI * 0.3;
  s.sea.wind.speed = 10;
  s.player.x = 480; s.player.y = 1340; s.player.heading = -0.9;
  s.player.sail = 1;
  s.player.gold = 0;
  s.enemies.push(createEnemy('skiff', 1850, 620, Math.PI * 1.05, s.rng));
  s.spawnT = 25;
  game.updateCamera();
  for (let i = 0; i < 5 / STEP; i++) {
    updateSea(s.sea, STEP, s.rng);
    s.player.bobPhase += STEP * 1.4;
  }
  return { screen: SCREEN_TITLE, best: 0 };
}

export { PLAYER, ENEMY_TYPES, fireBroadside };

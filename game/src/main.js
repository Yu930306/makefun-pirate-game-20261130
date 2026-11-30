// Cannon's Wake — boot and the one loop: input is read every frame, the
// world advances in fixed 1/60 s steps, and the renderer paints what is
// there. Four screens: title, play, paused, game over (sunk, or a rich
// voyage home with the treasure).
//
// ?seed=N fixes the wind, spawns and crates. ?shot=start|play|battle|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, ENEMY_ORDER, PLAYER, SPAWN, STEP, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';
import { createSea, updateSea } from './sea.js';
import { createEnemy, createPlayer, updateEnemies, updatePlayer } from './ships.js';
import { aimSide, fireBroadside, playerFire, sinkEnemy, updateBalls } from './combat.js';
import { contextAction, tryPickup } from './cargo.js';
import { createInput, readSnapshot } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const sound = createSound();

function createGame(seedValue) {
  const game = { seed: seedValue, state: null };
  game.reset = function reset() {
    const rng = createRandom(game.seed);
    const sea = createSea(rng);
    const player = createPlayer(520, 1020, -0.9);
    game.state = {
      rng, sea, player,
      enemies: [], balls: [], crates: [], splashes: [], floats: [],
      camera: { x: 0, y: 0 },
      spawnT: rng.range(SPAWN.min, SPAWN.max),
      message: '', messageT: 0,
      dugTreasure: false,
      over: false, victory: false,
      stats: { sunk: 0, soldGold: 0, dugGold: 0 },
      aimSide: 'starboard',
      shake: 0,
      sound,
      time: 0,
    };
    game.updateCamera();
  };
  game.updateCamera = function updateCamera() {
    const st = game.state;
    const p = st.player;
    const shx = (Math.random() - 0.5) * (st.shake ?? 0);
    const shy = (Math.random() - 0.5) * (st.shake ?? 0);
    st.camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2 + shx));
    st.camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2 + shy));
    st.shake = Math.max(0, (st.shake ?? 0) - 0.35);
  };
  game.step = function step(dt, snap) {
    const st = game.state;
    const p = st.player;
    st.time += dt;
    updateSea(st.sea, dt, st.rng);
    st.messageT = Math.max(0, st.messageT - dt);
    if (st.over) { game.updateCamera(); return; }
    // Helm + sails.
    const bump = updatePlayer(p, snap, st.sea, dt);
    if (bump > 0) {
      st.message = bump >= 8 ? 'Reef! Hull scraped!' : 'Careful — the shore!';
      st.messageT = 1.5;
      sound.hit();
    }
    if (p.hull <= 0) {
      p.hull = 0;
      st.over = true;
      st.victory = false;
      sound.sink();
      return;
    }
    // Crew orders.
    if (snap.crew) {
      p.allocation = snap.crew;
      st.message = snap.crew === 'sails' ? 'All hands to the sails!'
        : snap.crew === 'guns' ? 'All hands to the guns!' : 'Evenly split, captain.';
      st.messageT = 1.5;
    }
    // Aim follows the mouse; fire on Space or click.
    st.aimSide = aimSide(st, snap.mouse);
    if (snap.fire) playerFire(st, st.aimSide);
    if (snap.dig) contextAction(st);
    // Enemy ships: steer, and fire back when abeam.
    const fired = updateEnemies(st.enemies, p, st.sea, dt, st.rng);
    for (const f of fired) {
      const def = { balls: f.enemy.type === 'warship' ? 5 : 3, ballSpeed: 460, damage: f.enemy.type === 'warship' ? 9 : 5, range: f.enemy.type === 'warship' ? 340 : 300 };
      fireBroadside(st, f.enemy, f.side, def);
      if (Math.hypot(f.enemy.x - p.x, f.enemy.y - p.y) < 700) sound.boom();
    }
    updateBalls(st, dt);
    // A ship that scraped itself to death on a reef still goes down.
    for (const e of st.enemies) {
      if (e.hull <= 0 && e.sinking === 0) sinkEnemy(st, e);
    }
    // Sunk ships slip under; their crates stay behind.
    st.enemies = st.enemies.filter((e) => e.sinking < 1.4);
    tryPickup(st);
    // New sails on the horizon, every 18-30 s, at most three at once.
    st.spawnT -= dt;
    if (st.spawnT <= 0 && st.enemies.length < SPAWN.maxEnemies) {
      st.spawnT = st.rng.range(SPAWN.min, SPAWN.max);
      const type = st.rng.pick(ENEMY_ORDER);
      const angle = st.rng.range(0, Math.PI * 2);
      const dist = st.rng.range(950, 1200);
      const x = Math.max(120, Math.min(WORLD.width - 120, p.x + Math.cos(angle) * dist));
      const y = Math.max(120, Math.min(WORLD.height - 120, p.y + Math.sin(angle) * dist));
      st.enemies.push(createEnemy(type, x, y, Math.atan2(p.y - y, p.x - x), st.rng));
      st.message = 'Enemy sail on the horizon!';
      st.messageT = 2.5;
    }
    // Victory: treasure dug and brought home to the port.
    if (st.dugTreasure && !st.over) {
      const port = st.sea.islands[0];
      if (Math.hypot(p.x - port.x, p.y - port.y) < port.r + 60) {
        st.over = true;
        st.victory = true;
        sound.coin();
      }
    }
    // Timers on the floating effects.
    for (const s of st.splashes) s.t += dt;
    for (const f of st.floats) f.t += dt;
    st.splashes = st.splashes.filter((s) => s.t < s.life);
    st.floats = st.floats.filter((f) => f.t < f.life);
    sound.setWind((st.sea.wind.effectiveSpeed ?? 10) / 16);
    game.updateCamera();
  };
  game.reset();
  return game;
}

const game = createGame(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

// Test + debugging handle: the state is live, the helpers move the ship
// around so a headless run can exercise pickup, selling, digging and sinking.
window.__game = {
  screen: SCREEN_TITLE,
  state: game.state,
  version: 'cannons-wake-1.0',
  debug: {
    teleport(x, y) { game.state.player.x = x; game.state.player.y = y; game.updateCamera(); },
    setHull(n) { game.state.player.hull = n; },
    giveCargo(kind, n) { game.state.player.cargo[kind] += n; },
    spawnEnemy(type, x, y) {
      game.state.enemies.push(createEnemy(type, x ?? 900, y ?? 500, 0, game.state.rng));
    },
    reset() { game.reset(); window.__game.state = game.state; },
  },
};

function runShot(name) {
  const scene = stageShot(name, game);
  window.__game.state = game.state;
  window.__game.screen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(game.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    game.reset();
    window.__game.state = game.state;
    accumulator = 0;
    screen = SCREEN_PLAY;
    window.__game.screen = screen;
    sound.unlock();
    announce('Playing. Chase the wind, sink ships, sell the cargo.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    window.__game.screen = screen;
    if (game.state.player.gold > best) {
      best = game.state.player.gold;
      saveBest(best);
    }
    announce(game.state.victory
      ? `A rich voyage! ${game.state.player.gold} gold.`
      : `Shipwrecked. ${game.state.player.gold} gold.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const snap = readSnapshot(input);
    if (snap.mute) sound.toggleMute();
    if (snap.confirm && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (snap.restart && screen === SCREEN_OVER) {
      startGame();
    } else if (snap.pause && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      window.__game.screen = screen;
      announce('Paused.');
    } else if (snap.pause && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      window.__game.screen = screen;
      announce('Playing.');
    }
    if (screen === SCREEN_TITLE) {
      // Gentle harbour ambience behind the title: wind, waves, a slow drift.
      updateSea(game.state.sea, STEP, game.state.rng);
      game.state.player.bobPhase += STEP * 1.4;
      game.updateCamera();
      accumulator = 0;
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        game.step(STEP, snap);
        snap.fire = false;
        snap.sailUp = false;
        snap.sailDown = false;
        snap.dig = false;
        snap.crew = null;
        accumulator -= STEP;
        if (game.state.over) { endGame(); break; }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(game.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      window.__game.screen = screen;
      announce('Paused.');
    }
  });

  announce("Cannon's Wake. Press Space to set sail.");
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

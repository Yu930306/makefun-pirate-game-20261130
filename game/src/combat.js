// Cannon combat: broadsides, flying balls with splash rings, damage
// numbers, and sinking ships that spill cargo. A broadside fires from one
// beam (port or starboard); the arc on the water shows where it will land.

import { ENEMY_TYPES, PLAYER } from './config.js';
import { crewFactors } from './ships.js';

/** Which beam the aim falls on: the mouse side of the ship, or the side
 *  of the nearest enemy when the mouse has not moved yet. */
export function aimSide(state, mouse) {
  const p = state.player;
  if (mouse && mouse.seen) {
    const cam = state.camera;
    const mx = mouse.x + cam.x - p.x;
    const my = mouse.y + cam.y - p.y;
    const cross = Math.cos(p.heading) * my - Math.sin(p.heading) * mx;
    return cross > 0 ? 'starboard' : 'port';
  }
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    if (e.sinking > 0) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  if (!best) return 'starboard';
  const cross = Math.cos(p.heading) * (best.y - p.y) - Math.sin(p.heading) * (best.x - p.x);
  return cross > 0 ? 'starboard' : 'port';
}

/** Fire a broadside from `ship` (player or enemy) off `side`. */
export function fireBroadside(state, ship, side, def) {
  const broadAngle = ship.heading + (side === 'starboard' ? Math.PI / 2 : -Math.PI / 2);
  const count = def.balls;
  const spread = 0.5; // radians across the five guns
  for (let i = 0; i < count; i++) {
    const a = broadAngle + (count === 1 ? 0 : (i / (count - 1) - 0.5) * spread);
    const ox = Math.cos(ship.heading + (side === 'starboard' ? Math.PI / 2 : -Math.PI / 2)) * 14;
    const oy = Math.sin(ship.heading + (side === 'starboard' ? Math.PI / 2 : -Math.PI / 2)) * 14;
    state.balls.push({
      x: ship.x + ox, y: ship.y + oy,
      vx: Math.cos(a) * (def.ballSpeed ?? 460), vy: Math.sin(a) * (def.ballSpeed ?? 460),
      from: ship.kind,
      damage: def.ballDamage ?? def.damage,
      range: def.range,
      travelled: 0,
      t: 0,
    });
  }
  state.shake = Math.min(6, (state.shake ?? 0) + 3);
  return count;
}

/** Player broadside: respects the reload (crew order shortens it). */
export function playerFire(state, side) {
  const p = state.player;
  if (p.reload > 0 || p.hull <= 0) return false;
  const crew = crewFactors(p.allocation);
  p.reload = PLAYER.reload * crew.reload;
  fireBroadside(state, p, side, {
    balls: PLAYER.balls, ballSpeed: PLAYER.ballSpeed,
    ballDamage: PLAYER.ballDamage, range: PLAYER.range,
  });
  state.sound.boom();
  return true;
}

/** Move balls, splash them out at max range, and score hits. */
export function updateBalls(state, dt) {
  const p = state.player;
  for (const b of state.balls) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.t += dt;
    b.travelled += Math.hypot(b.vx, b.vy) * dt;
    if (b.travelled >= b.range) {
      b.dead = true;
      addSplash(state, b.x, b.y, false);
      continue;
    }
    if (b.from === 'player') {
      for (const e of state.enemies) {
        if (e.sinking > 0 || e.hull <= 0) continue;
        const def = ENEMY_TYPES[e.type];
        if (Math.hypot(b.x - e.x, b.y - e.y) < def.radius + 6) {
          b.dead = true;
          e.hull -= b.damage;
          addFloat(state, e.x, e.y - 30, `-${b.damage}`, '#ffd76a');
          addSplash(state, b.x, b.y, true);
          state.sound.hit();
          if (e.hull <= 0 && e.sinking === 0) sinkEnemy(state, e);
          break;
        }
      }
    } else if (p.hull > 0 && Math.hypot(b.x - p.x, b.y - p.y) < PLAYER.radius + 6) {
      b.dead = true;
      p.hull -= b.damage;
      addFloat(state, p.x, p.y - 34, `-${b.damage}`, '#ff8a7a');
      addSplash(state, b.x, b.y, true);
      state.sound.hit();
      if (p.hull <= 0) {
        p.hull = 0;
        state.over = true;
        state.victory = false;
      }
    }
  }
  state.balls = state.balls.filter((b) => !b.dead);
}

function addSplash(state, x, y, hit) {
  state.splashes.push({ x, y, t: 0, life: hit ? 0.5 : 0.7 });
  if (state.splashes.length > 40) state.splashes.shift();
}

export function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color, t: 0, life: 1.1 });
  if (state.floats.length > 24) state.floats.shift();
}

/** A sunk ship heels over, then spills 1-3 crates of cargo. */
export function sinkEnemy(state, enemy) {
  enemy.sinking = 0.001;
  enemy.tilt = 0;
  state.sound.sink();
  const n = 1 + Math.floor(state.rng.next() * 3);
  for (let i = 0; i < n; i++) {
    const kind = state.rng.pick(['gold', 'rum', 'sugar']);
    state.crates.push({
      x: enemy.x + state.rng.range(-50, 50),
      y: enemy.y + state.rng.range(-50, 50),
      kind,
      bob: state.rng.range(0, Math.PI * 2),
    });
  }
  state.stats.sunk += 1;
  state.goldBonus = (state.goldBonus ?? 0) + 25;
  state.player.gold += 25;
  addFloat(state, enemy.x, enemy.y - 44, '+25 GOLD', '#ffd76a');
}

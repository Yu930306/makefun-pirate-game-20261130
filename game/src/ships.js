// Ships: the player's brig and the three enemy silhouettes. Movement is
// heading + speed with a rudder that eases in, so steering feels instant
// but never twitchy. Collisions with islands, reefs and the world edge
// push a ship out and cost hull (with a short grace period).

import { ENEMY_TYPES, PLAYER, WORLD } from './config.js';
import { obstacleAt, windFactor } from './sea.js';

export function createPlayer(x, y, heading) {
  return {
    kind: 'player',
    x, y, heading,
    speed: 0,
    sail: 0, // 0 = bare poles .. 3 = full sail
    rudder: 0, // eased steering input, -1..1
    hull: PLAYER.hull,
    maxHull: PLAYER.hull,
    crew: PLAYER.crew,
    allocation: 'balanced', // 'sails' | 'balanced' | 'guns'
    reload: 0, // seconds until the next broadside
    gold: 0,
    cargo: { gold: 0, rum: 0, sugar: 0 },
    hitCooldown: 0, // seconds of grace after a bump
    bobPhase: 0,
  };
}

export function createEnemy(type, x, y, heading, rng) {
  const def = ENEMY_TYPES[type];
  return {
    kind: 'enemy',
    type,
    label: def.label,
    x, y, heading,
    speed: 0,
    hull: def.hull,
    maxHull: def.hull,
    reload: rng.range(1, def.reload),
    wanderT: 0,
    wanderHeading: heading,
    hitCooldown: 0,
    sinking: 0, // >0 while going down; removed at 1.4
    tilt: 0,
    bobPhase: rng.range(0, Math.PI * 2),
  };
}

/** Speed multiplier from cargo load: each third of the hold costs ~7%,
 *  a full hold costs 20%. */
export function cargoSpeedFactor(player) {
  const load = player.cargo.gold + player.cargo.rum + player.cargo.sugar;
  const frac = Math.min(1, load / PLAYER.cargoCap);
  return 1 - 0.2 * frac;
}

/** Speed and reload multipliers from the crew order. */
export function crewFactors(allocation) {
  if (allocation === 'sails') return { speed: 1.1, reload: 1.3 };
  if (allocation === 'guns') return { speed: 0.9, reload: PLAYER.reloadGuns / PLAYER.reload };
  return { speed: 1, reload: 1 };
}

/** Push a ship out of an island/reef and charge it hull for the scrape. */
function collideObstacles(ship, sea, radius, dt) {
  const hit = obstacleAt(sea, ship.x, ship.y, radius);
  if (!hit) return 0;
  ship.x += hit.nx * hit.depth;
  ship.y += hit.ny * hit.depth;
  // Scrape along the shore: kill the into-shore part of the motion.
  const into = Math.cos(ship.heading) * hit.nx + Math.sin(ship.heading) * hit.ny;
  if (into < 0) ship.speed *= 0.4;
  if (ship.hitCooldown <= 0) {
    ship.hitCooldown = 1.2;
    ship.hull -= hit.kind === 'reef' ? 8 : 5;
    return hit.kind === 'reef' ? 8 : 5;
  }
  return 0;
}

function clampWorld(ship, radius) {
  ship.x = Math.max(radius, Math.min(WORLD.width - radius, ship.x));
  ship.y = Math.max(radius, Math.min(WORLD.height - radius, ship.y));
}

/**
 * Steer and sail the player's brig for one step.
 * `snap.turn` is -1/0/+1, `snap.sailUp/sailDown` change the sail plan.
 * Returns hull damage taken from a bump this step (0 when none).
 */
export function updatePlayer(player, snap, sea, dt) {
  player.hitCooldown = Math.max(0, player.hitCooldown - dt);
  player.reload = Math.max(0, player.reload - dt);
  player.bobPhase += dt * 1.4;
  if (snap.sailUp) player.sail = Math.min(3, player.sail + 1);
  if (snap.sailDown) player.sail = Math.max(0, player.sail - 1);

  // Rudder eases toward the held input so the helm feels weighty, not loose.
  const target = snap.turn;
  player.rudder += (target - player.rudder) * Math.min(1, dt * 8);
  const sailFrac = player.sail / 3;
  const turnRate = PLAYER.turnBase + (PLAYER.turnFullSail - PLAYER.turnBase) * sailFrac;
  player.heading += player.rudder * turnRate * dt;

  const crew = crewFactors(player.allocation);
  const targetSpeed = sailFrac * PLAYER.maxSpeed
    * windFactor(player.heading, sea.wind.dir)
    * cargoSpeedFactor(player)
    * crew.speed;
  player.speed += (targetSpeed - player.speed) * Math.min(1, dt * 1.2);

  player.x += Math.cos(player.heading) * player.speed * dt;
  player.y += Math.sin(player.heading) * player.speed * dt;
  clampWorld(player, PLAYER.radius);
  return collideObstacles(player, sea, PLAYER.radius, dt);
}

/**
 * Enemy steering: chase the player inside 700 px, wander otherwise; fire a
 * broadside when the player is in range and roughly abeam. Returns the
 * enemies that fired this step (so combat can spawn their balls).
 */
export function updateEnemies(enemies, player, sea, dt, rng) {
  const fired = [];
  for (const e of enemies) {
    e.hitCooldown = Math.max(0, e.hitCooldown - dt);
    e.reload = Math.max(0, e.reload - dt);
    e.bobPhase += dt * 1.4;
    if (e.sinking > 0) {
      e.sinking += dt;
      e.tilt = Math.min(1, e.sinking / 1.2);
      e.speed *= 0.9;
      e.y += 12 * dt; // slipping under
      continue;
    }
    const def = ENEMY_TYPES[e.type];
    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.hypot(dx, dy);
    let want = e.wanderHeading;
    if (dist < 700) {
      // Close to firing range, then hold a parallel course and shoot.
      want = dist > 320 ? Math.atan2(dy, dx) : Math.atan2(dy, dx) + Math.PI / 2;
      if (e.type === 'merchant' && dist < 240) want = Math.atan2(-dy, -dx);
    } else {
      e.wanderT -= dt;
      if (e.wanderT <= 0) {
        e.wanderT = rng.range(3, 7);
        e.wanderHeading = rng.range(0, Math.PI * 2);
      }
    }
    let diff = want - e.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turn = Math.max(-1, Math.min(1, diff * 1.5));
    e.heading += turn * 1.2 * dt;
    const speedTarget = dist < 700 ? def.speed : def.speed * 0.6;
    e.speed += (speedTarget - e.speed) * Math.min(1, dt);
    e.x += Math.cos(e.heading) * e.speed * dt;
    e.y += Math.sin(e.heading) * e.speed * dt;
    clampWorld(e, def.radius);
    collideObstacles(e, sea, def.radius, dt);
    if (e.hull <= 0) continue;
    // Fire when the player is in range and off either beam.
    const bearing = Math.atan2(dy, dx) - e.heading;
    const abeam = Math.abs(Math.abs(bearing) - Math.PI / 2) < 0.6;
    if (dist < def.range && abeam && e.reload <= 0) {
      e.reload = def.reload;
      fired.push({ enemy: e, side: bearing > 0 ? 'starboard' : 'port' });
    }
  }
  return fired;
}

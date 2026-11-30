// The sea: wind that slowly veers and sometimes gusts, the three islands,
// the reef cluster, and the chart drawn under everything. Wind direction is
// the direction the wind blows TOWARD, in radians (0 = east).

import { WIND, WORLD } from './config.js';

export function createSea(rng) {
  return {
    wind: {
      dir: rng.range(0, Math.PI * 2),
      speed: rng.range(WIND.minSpeed, WIND.maxSpeed),
      gust: 0, // 0 = calm, 1 = gusting
      gustT: rng.range(6, 14),
      shiftT: rng.range(WIND.shiftMin, WIND.shiftMax),
      targetDir: rng.range(0, Math.PI * 2),
    },
    // Home port (bottom-left), treasure island (top-right). Reefs mid-sea.
    islands: [
      { name: 'port', label: 'HOME PORT', x: 300, y: 1150, r: 150, kind: 'port' },
      { name: 'treasure', label: 'TREASURE ISLE', x: 2260, y: 280, r: 130, kind: 'treasure' },
    ],
    reefs: [
      { x: 1300, y: 760, r: 64 },
      { x: 1420, y: 690, r: 48 },
      { x: 1200, y: 860, r: 44 },
      { x: 1360, y: 880, r: 38 },
      { x: 1500, y: 800, r: 40 },
    ],
    time: 0,
  };
}

/** Advance wind and time. The wind veers slowly toward a new heading every
 *  20-40 s and occasionally gusts to 1.5x speed for a few seconds. */
export function updateSea(sea, dt, rng) {
  sea.time += dt;
  const w = sea.wind;
  w.shiftT -= dt;
  if (w.shiftT <= 0) {
    w.shiftT = rng.range(WIND.shiftMin, WIND.shiftMax);
    w.targetDir = w.dir + rng.range(-1.1, 1.1);
  }
  // Ease the direction toward its target so the compass needle drifts.
  let diff = w.targetDir - w.dir;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  w.dir += diff * Math.min(1, dt * 0.12);
  // Gusts: blow harder for a few seconds, then ease off.
  w.gustT -= dt;
  if (w.gustT <= 0) {
    w.gust = w.gust ? 0 : 1;
    w.gustT = w.gust ? rng.range(WIND.gustMin, WIND.gustMax) : rng.range(6, 16);
  }
  const gustSpeed = w.gust ? w.speed * WIND.gustMult : w.speed;
  w.effectiveSpeed = gustSpeed;
}

/** How much of the wind a heading can use: 1.0 running downwind, ~0.7 on a
 *  beam reach, 0.25 dead into the wind (tack or crawl). */
export function windFactor(heading, windDir) {
  const cos = Math.cos(heading - windDir);
  return 0.25 + 0.75 * Math.pow((1 + cos) / 2, 0.8);
}

/** Wind speed in knots as the player feels it right now. */
export function windKnots(sea) {
  return sea.wind.effectiveSpeed ?? sea.wind.speed;
}

/**
 * Test a point against islands and reefs. Returns null when clear, else the
 * obstacle and the push-out normal so a ship can slide off instead of
 * sticking. `pad` is the ship's collision radius.
 */
export function obstacleAt(sea, x, y, pad) {
  for (const isle of sea.islands) {
    const dx = x - isle.x;
    const dy = y - isle.y;
    const d = Math.hypot(dx, dy);
    const min = isle.r * 0.82 + pad;
    if (d < min && d > 0.001) {
      return { kind: isle.kind, isle, nx: dx / d, ny: dy / d, depth: min - d };
    }
  }
  for (const reef of sea.reefs) {
    const dx = x - reef.x;
    const dy = y - reef.y;
    const d = Math.hypot(dx, dy);
    const min = reef.r + pad;
    if (d < min && d > 0.001) {
      return { kind: 'reef', reef, nx: dx / d, ny: dy / d, depth: min - d };
    }
  }
  return null;
}

/** Distance from a point to an island's centre. */
export function distanceToIsland(isle, x, y) {
  return Math.hypot(x - isle.x, y - isle.y);
}

export function worldCenter() {
  return { x: WORLD.width / 2, y: WORLD.height / 2 };
}

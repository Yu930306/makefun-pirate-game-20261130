// All drawing: the chart sea, the ships, the firing arc, the HUD and the
// four screens. Pure Canvas 2D, everything drawn in code — no images.

import { COLORS, ENEMY_TYPES, PLAYER, VIEW, WORLD, WIND } from './config.js';
import { windFactor, windKnots } from './sea.js';
import { cargoCount, contextHint, holdValue } from './cargo.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawSea(state) {
    const cam = state.camera;
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, COLORS.seaMid);
    g.addColorStop(0.55, COLORS.seaDeep);
    g.addColorStop(1, '#082e3a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // Sunset-gold reflection band, slanted with the wind.
    ctx.save();
    ctx.translate(VIEW.width / 2, VIEW.height / 2);
    ctx.rotate(state.sea.wind.dir + Math.PI / 2);
    const rg = ctx.createLinearGradient(-260, 0, 260, 0);
    rg.addColorStop(0, 'rgba(242,181,68,0)');
    rg.addColorStop(0.5, COLORS.sunGlow);
    rg.addColorStop(1, 'rgba(242,181,68,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(-260, -VIEW.height, 520, VIEW.height * 2);
    ctx.restore();

    // Two layers of travelling wave marks, clipped to the view.
    drawWaves(state, 1, COLORS.waveLine);
    drawWaves(state, 2, COLORS.waveLine2);
    drawChart(state);
  }

  function drawWaves(state, layer, color) {
    const cam = state.camera;
    const t = state.sea.time * (layer === 1 ? 1 : 0.6);
    const spacing = layer === 1 ? 90 : 140;
    const x0 = Math.max(0, Math.floor(cam.x / spacing) * spacing);
    const y0 = Math.max(0, Math.floor(cam.y / spacing) * spacing);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = x0; x < cam.x + VIEW.width + spacing; x += spacing) {
      for (let y = y0; y < cam.y + VIEW.height + spacing; y += spacing) {
        const wob = Math.sin((x * 0.01 + y * 0.013) + t * (layer === 1 ? 1.2 : 0.7) + layer * 2) * 8;
        const sx = x - cam.x + wob;
        const sy = y - cam.y + Math.cos(x * 0.008 + t) * 5;
        ctx.moveTo(sx - 16, sy);
        ctx.quadraticCurveTo(sx, sy - 6, sx + 16, sy);
      }
    }
    ctx.stroke();
  }

  // Parchment chart dressing: dashed trade routes, compass rose, X marks.
  function drawChart(state) {
    const cam = state.camera;
    const port = state.sea.islands[0];
    const treasure = state.sea.islands[1];
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    // Dashed route: home port -> reefs -> treasure isle.
    ctx.strokeStyle = COLORS.parchmentLine;
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(port.x, port.y);
    ctx.quadraticCurveTo(1300, 1000, 1360, 780);
    ctx.quadraticCurveTo(1800, 480, treasure.x, treasure.y);
    ctx.stroke();
    ctx.setLineDash([]);
    // Compass rose, bottom-right of the world.
    drawCompassRose(2230, 1180, 90, state.sea.time);
    // Big X over the treasure island.
    ctx.strokeStyle = 'rgba(242, 90, 60, 0.85)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    const X = treasure.x + 60, Y = treasure.y - 70;
    ctx.beginPath();
    ctx.moveTo(X - 26, Y - 26); ctx.lineTo(X + 26, Y + 26);
    ctx.moveTo(X + 26, Y - 26); ctx.lineTo(X - 26, Y + 26);
    ctx.stroke();
    ctx.restore();
  }

  function drawCompassRose(x, y, r, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = COLORS.parchmentLine;
    ctx.fillStyle = COLORS.parchmentFaint;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, TAU); ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const len = i % 4 === 0 ? r * 0.95 : r * 0.6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.parchment;
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', 0, -r - 18);
    ctx.restore();
  }

  function drawIsland(isle, state) {
    const t = state.sea.time;
    ctx.save();
    ctx.translate(isle.x, isle.y);
    // Sand ring.
    ctx.fillStyle = '#d9c08a';
    ctx.beginPath(); ctx.arc(0, 0, isle.r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8fae6b';
    ctx.beginPath(); ctx.arc(0, 0, isle.r * 0.78, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6f9a55';
    ctx.beginPath(); ctx.arc(-isle.r * 0.2, isle.r * 0.1, isle.r * 0.4, 0, TAU); ctx.fill();
    // Palm trees.
    for (const [px, py, s] of [[-30, -20, 1], [24, 30, 0.8], [44, -34, 0.9]]) {
      ctx.strokeStyle = '#6b4a2a';
      ctx.lineWidth = 4 * s;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + 6 * s, py - 18 * s, px + 12 * s, py - 26 * s); ctx.stroke();
      ctx.strokeStyle = '#3f7a44';
      ctx.lineWidth = 3 * s;
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI * 0.15 - i * 0.5 + Math.sin(t * 0.8 + px) * 0.08;
        ctx.beginPath();
        ctx.moveTo(px + 12 * s, py - 26 * s);
        ctx.quadraticCurveTo(px + 12 * s + Math.cos(a) * 16 * s, py - 26 * s + Math.sin(a) * 16 * s, px + 12 * s + Math.cos(a) * 26 * s, py - 26 * s + Math.sin(a) * 26 * s + 6 * s);
        ctx.stroke();
      }
    }
    if (isle.kind === 'port') {
      // Wooden jetty + houses.
      ctx.strokeStyle = '#7a5a34';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-isle.r * 0.7, isle.r * 0.75); ctx.lineTo(-isle.r * 0.7 - 70, isle.r * 0.75 + 40); ctx.stroke();
      ctx.fillStyle = '#b98a4a';
      for (const [hx, hy] of [[-40, 10], [10, -30], [40, 20]]) {
        ctx.fillRect(hx - 12, hy - 10, 24, 20);
        ctx.fillStyle = '#8e3b2f';
        ctx.beginPath(); ctx.moveTo(hx - 14, hy - 10); ctx.lineTo(hx, hy - 22); ctx.lineTo(hx + 14, hy - 10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#b98a4a';
      }
      ctx.fillStyle = COLORS.parchment;
      ctx.font = 'bold 17px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('HOME PORT', 0, isle.r + 26);
    } else {
      // Treasure isle: glowing chest + X.
      const glow = 0.5 + 0.3 * Math.sin(t * 2.5);
      ctx.fillStyle = `rgba(255, 215, 106, ${glow})`;
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill();
      ctx.fillStyle = '#8a5a22';
      ctx.fillRect(-16, -8, 32, 20);
      ctx.fillStyle = '#c9a227';
      ctx.fillRect(-16, -8, 32, 6);
      ctx.fillRect(-2, -8, 4, 20);
      ctx.fillStyle = COLORS.parchment;
      ctx.font = 'bold 17px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('TREASURE ISLE', 0, isle.r + 26);
      if (!state.dugTreasure) {
        ctx.strokeStyle = 'rgba(242, 90, 60, 0.9)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-42, -46); ctx.lineTo(-18, -22);
        ctx.moveTo(-18, -46); ctx.lineTo(-42, -22);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawReefs(state) {
    for (const reef of state.sea.reefs) {
      ctx.save();
      ctx.translate(reef.x, reef.y);
      ctx.fillStyle = '#5c5a52';
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        const rr = reef.r * (0.75 + 0.25 * Math.sin(i * 2.7));
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, reef.r + 6, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.font = 'bold 13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('~', 0, -reef.r * 0.4);
      ctx.restore();
    }
  }

  function drawCrate(crate, state) {
    const bob = Math.sin(state.sea.time * 1.6 + crate.bob) * 3;
    ctx.save();
    ctx.translate(crate.x, crate.y + bob);
    ctx.strokeStyle = 'rgba(255, 215, 106, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 20 + Math.sin(state.sea.time * 2 + crate.bob) * 2, 0, TAU); ctx.stroke();
    if (crate.kind === 'gold') {
      ctx.fillStyle = '#c9a227';
      ctx.fillRect(-11, -9, 22, 18);
      ctx.fillStyle = '#f4d76a';
      ctx.fillRect(-11, -9, 22, 5);
      ctx.strokeStyle = '#7a5a10';
      ctx.strokeRect(-11, -9, 22, 18);
    } else if (crate.kind === 'rum') {
      ctx.fillStyle = '#7a4a22';
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 13, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#d9c08a';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, -5, 11, 4, 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 5, 11, 4, 0, 0, TAU); ctx.stroke();
    } else {
      ctx.fillStyle = '#e8dcc3';
      ctx.beginPath(); ctx.moveTo(-11, 8); ctx.lineTo(-8, -10); ctx.lineTo(8, -10); ctx.lineTo(11, 8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8a6b3f';
      ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(8, -10); ctx.stroke();
    }
    ctx.restore();
  }

  // One ship, drawn from above: hull, deck seams, masts with billowing
  // sails, a waving flag. `sailFill` 0..1 is how much canvas is up.
  function drawShip(x, y, heading, opts) {
    const s = opts.scale ?? 1;
    const bob = Math.sin(opts.bobPhase ?? 0) * 1.5;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.rotate(heading + (opts.tilt ?? 0) * 0.5);
    if (opts.tilt) ctx.globalAlpha = 1 - opts.tilt * 0.45;
    const L = 46 * s, W = 16 * s;
    // Hull.
    ctx.fillStyle = opts.hullColor;
    ctx.beginPath();
    ctx.moveTo(L, 0);
    ctx.quadraticCurveTo(L * 0.7, W, L * 0.1, W * 0.95);
    ctx.quadraticCurveTo(-L * 0.7, W * 0.8, -L, 0);
    ctx.quadraticCurveTo(-L * 0.7, -W * 0.8, L * 0.1, -W * 0.95);
    ctx.quadraticCurveTo(L * 0.7, -W, L, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = opts.trim ?? '#c9a227';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Deck seams.
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) {
      ctx.moveTo(-L * 0.75, i * W * 0.32);
      ctx.lineTo(L * 0.8, i * W * 0.32);
    }
    ctx.stroke();
    // Stern trim.
    ctx.fillStyle = opts.trim ?? '#c9a227';
    ctx.fillRect(-L - 2, -W * 0.6, 5, W * 1.2);
    // Masts + sails, bellied out by the wind.
    const masts = opts.masts ?? 1;
    const belly = (opts.windBelly ?? 0.4) * 10 * s;
    for (let m = 0; m < masts; m++) {
      const mx = masts === 1 ? 0 : (m === 0 ? L * 0.35 : -L * 0.35);
      const mastH = (m === 0 ? 34 : 30) * s;
      ctx.strokeStyle = '#3a2a18';
      ctx.lineWidth = 2.5 * s;
      ctx.beginPath(); ctx.moveTo(mx, 0); ctx.lineTo(mx, -mastH); ctx.stroke();
      // Sail: a fore-and-aft triangle on the mast, its leech bellied out
      // by the wind — a sail, not a balloon.
      const fill = opts.sailFill ?? 1;
      if (fill > 0.05) {
        const sw = 30 * s * fill;
        const sh = mastH * 0.95 * fill;
        ctx.fillStyle = opts.sailColor;
        ctx.beginPath();
        ctx.moveTo(mx, -sh);
        ctx.quadraticCurveTo(mx - sw * 0.75 + belly, -sh * 0.5, mx - sw, -2);
        ctx.lineTo(mx + sw * 0.3, -2);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,0.15)';
        ctx.beginPath();
        ctx.moveTo(mx, -sh * 0.85);
        ctx.lineTo(mx - sw * 0.45, -2);
        ctx.stroke();
      }
      // Flag, waving.
      const wave = Math.sin((opts.time ?? 0) * 6 + m * 2) * 3;
      ctx.fillStyle = opts.flagColor;
      ctx.beginPath();
      ctx.moveTo(mx, -mastH);
      ctx.lineTo(mx + 14 * s, -mastH + 4 + wave);
      ctx.lineTo(mx, -mastH + 8);
      ctx.closePath(); ctx.fill();
    }
    // Smoke while sinking / hurt.
    if (opts.smoke) {
      ctx.fillStyle = 'rgba(40,40,40,0.55)';
      for (let i = 0; i < 3; i++) {
        const a = (opts.time ?? 0) * 0.7 + i * 2.1;
        ctx.beginPath();
        ctx.arc(-L * 0.3 + Math.cos(a) * 8, -10 - i * 6 + Math.sin(a) * 3, 6 + i * 2, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawArc(state) {
    const p = state.player;
    if (p.hull <= 0) return;
    const side = state.aimSide;
    const base = p.heading + (side === 'starboard' ? Math.PI / 2 : -Math.PI / 2);
    const ready = p.reload <= 0;
    ctx.save();
    ctx.translate(-state.camera.x, -state.camera.y);
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = ready ? COLORS.arc : COLORS.arcDim;
    ctx.fillStyle = ready ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.02)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, PLAYER.range, base - 0.42, base + 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    // Landing ring at the end of the arc.
    ctx.beginPath();
    ctx.arc(Math.cos(base) * PLAYER.range, Math.sin(base) * PLAYER.range, 26, 0, TAU);
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawBalls(state) {
    for (const b of state.balls) {
      const alpha = 1 - b.travelled / b.range;
      ctx.save();
      ctx.translate(b.x - state.camera.x, b.y - state.camera.y);
      ctx.fillStyle = `rgba(20, 12, 8, ${0.4 + alpha * 0.6})`;
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 220, 140, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    for (const s of state.splashes) {
      const f = s.t / s.life;
      ctx.save();
      ctx.translate(s.x - state.camera.x, s.y - state.camera.y);
      ctx.strokeStyle = `rgba(220, 240, 235, ${0.8 * (1 - f)})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 6 + f * 26, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    for (const fl of state.floats) {
      const f = fl.t / fl.life;
      ctx.save();
      ctx.translate(fl.x - state.camera.x, fl.y - state.camera.y - f * 26);
      ctx.globalAlpha = 1 - f;
      ctx.fillStyle = fl.color;
      ctx.font = 'bold 18px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(fl.text, 0, 0);
      ctx.restore();
    }
  }

  function drawWorld(state) {
    drawSea(state);
    ctx.save();
    ctx.translate(-state.camera.x, -state.camera.y);
    for (const isle of state.sea.islands) drawIsland(isle, state);
    ctx.restore();
    drawReefs(state);
    ctx.save();
    ctx.translate(-state.camera.x, -state.camera.y);
    for (const crate of state.crates) drawCrate(crate, state);
    ctx.restore();
    // Enemies, far ones first so the nearest reads on top.
    const sorted = [...state.enemies].sort((a, b) =>
      Math.hypot(b.x - state.player.x, b.y - state.player.y) - Math.hypot(a.x - state.player.x, a.y - state.player.y));
    ctx.save();
    ctx.translate(-state.camera.x, -state.camera.y);
    for (const e of sorted) {
      if (e.sinking >= 1.4) continue;
      const def = ENEMY_TYPES[e.type];
      const windBelly = Math.cos(e.heading - state.sea.wind.dir) * 0.5 + 0.5;
      drawShip(e.x, e.y, e.heading, {
        scale: def.scale, hullColor: def.hullColor, sailColor: def.sailColor,
        flagColor: def.flagColor, masts: def.masts, bobPhase: e.bobPhase,
        tilt: e.tilt, windBelly, time: state.sea.time,
        smoke: e.hull < e.maxHull * 0.5, trim: '#8a6b3f',
      });
      // Enemy hull bar.
      if (e.hull < e.maxHull && e.sinking === 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(e.x - 26, e.y - 52, 52, 6);
        ctx.fillStyle = e.hull < e.maxHull * 0.3 ? '#e74c3c' : '#e8b23a';
        ctx.fillRect(e.x - 25, e.y - 51, 50 * (e.hull / e.maxHull), 4);
      }
      if (e.sinking > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.font = 'bold 15px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('SINKING!', e.x, e.y - 72);
      }
    }
    // Player brig.
    const p = state.player;
    if (p.hull > 0) {
      const windBelly = Math.cos(p.heading - state.sea.wind.dir) * 0.5 + 0.5;
      drawShip(p.x, p.y, p.heading, {
        scale: 1, hullColor: COLORS.hull, sailColor: COLORS.sail,
        flagColor: COLORS.flag, masts: 2, bobPhase: p.bobPhase,
        sailFill: p.sail / 3, windBelly, time: state.sea.time,
        smoke: p.hull < 35, trim: COLORS.hullTrim,
      });
    }
    ctx.restore();
    drawArc(state);
    drawBalls(state);
  }

  // ---------- HUD ----------

  function panel(x, y, w, h) {
    ctx.fillStyle = COLORS.hudBg;
    ctx.strokeStyle = COLORS.hudBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  function drawCompass(state) {
    const w = state.sea.wind;
    const knots = windKnots(state.sea);
    panel(12, 12, 150, 92);
    ctx.save();
    ctx.translate(52, 58);
    ctx.strokeStyle = COLORS.parchment;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.stroke();
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', 0, -38);
    ctx.fillText('S', 0, 46);
    ctx.fillText('W', -38, 4);
    ctx.fillText('E', 38, 4);
    // Arrow points where the wind blows toward.
    ctx.rotate(w.dir + Math.PI / 2);
    ctx.fillStyle = COLORS.sunGold;
    ctx.beginPath();
    ctx.moveTo(0, -26); ctx.lineTo(7, 6); ctx.lineTo(0, 0); ctx.lineTo(-7, 6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${knots.toFixed(0)} kn`, 96, 44);
    if (w.gust) {
      ctx.fillStyle = COLORS.sunGold;
      ctx.fillText('GUST!', 96, 64);
    }
    const f = windFactor(state.player.heading, w.dir);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '13px Georgia, serif';
    ctx.fillText('Wind use', 96, 84);
    ctx.fillStyle = '#223a42';
    ctx.fillRect(96, 90, 52, 6);
    ctx.fillStyle = f > 0.85 ? '#7bc96f' : f > 0.5 ? '#e8b23a' : '#e74c3c';
    ctx.fillRect(96, 90, 52 * f, 6);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText(`${Math.round(f * 100)}%`, 152, 97);
  }

  function drawCrewPanel(state) {
    const p = state.player;
    panel(12, 114, 218, 196);
    ctx.textAlign = 'left';
    let y = 136;
    ctx.fillStyle = COLORS.sunGold;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText("CAPTAIN'S LEDGER", 24, y);
    y += 22;
    ctx.fillStyle = COLORS.hudText;
    ctx.font = '14px Georgia, serif';
    ctx.fillText('Hull', 24, y);
    ctx.fillStyle = '#223a42';
    ctx.fillRect(70, y - 11, 140, 10);
    ctx.fillStyle = p.hull > 50 ? COLORS.hpGood : p.hull > 25 ? '#e8b23a' : COLORS.hpBad;
    ctx.fillRect(70, y - 11, 140 * Math.max(0, p.hull / p.maxHull), 10);
    ctx.fillStyle = COLORS.hudText;
    ctx.fillText(`${Math.max(0, Math.ceil(p.hull))}`, 214, y);
    y += 24;
    ctx.fillText(`Crew  ${p.crew} hands`, 24, y);
    y += 22;
    const alloc = p.allocation === 'sails' ? 'ALL SAILS  [1]'
      : p.allocation === 'guns' ? 'ALL GUNS  [3]' : 'EVEN  [2]';
    ctx.fillText(`Orders  ${alloc}`, 24, y);
    y += 22;
    ctx.fillText(`Gold chest  ${p.cargo.gold}`, 24, y);
    y += 20;
    ctx.fillText(`Rum  ${p.cargo.rum}      Sugar  ${p.cargo.sugar}`, 24, y);
    y += 22;
    ctx.fillStyle = COLORS.sunGold;
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(`GOLD  ${p.gold}`, 24, y);
    y += 20;
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '13px Georgia, serif';
    ctx.fillText(`Hold ${cargoCount(p)}/${PLAYER.cargoCap}  ·  value ${holdValue(p)}`, 24, y);
  }

  function drawMinimap(state) {
    const mw = 190, mh = 108;
    const x0 = VIEW.width - mw - 12, y0 = 12;
    panel(x0, y0, mw, mh);
    const sx = mw / WORLD.width, sy = mh / WORLD.height;
    ctx.fillStyle = COLORS.seaMid;
    ctx.fillRect(x0 + 2, y0 + 2, mw - 4, mh - 4);
    for (const isle of state.sea.islands) {
      ctx.fillStyle = isle.kind === 'port' ? '#d9c08a' : '#8fae6b';
      ctx.beginPath();
      ctx.arc(x0 + isle.x * sx, y0 + isle.y * sy, Math.max(4, isle.r * sx), 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#5c5a52';
    for (const reef of state.sea.reefs) {
      ctx.beginPath();
      ctx.arc(x0 + reef.x * sx, y0 + reef.y * sy, 2.5, 0, TAU);
      ctx.fill();
    }
    if (!state.dugTreasure) {
      ctx.strokeStyle = '#ff5a3c';
      ctx.lineWidth = 2;
      const tx = x0 + 2260 * sx, ty = y0 + 280 * sy;
      ctx.beginPath();
      ctx.moveTo(tx - 4, ty - 4); ctx.lineTo(tx + 4, ty + 4);
      ctx.moveTo(tx + 4, ty - 4); ctx.lineTo(tx - 4, ty + 4);
      ctx.stroke();
    }
    for (const e of state.enemies) {
      if (e.sinking > 0) continue;
      ctx.fillStyle = '#ff5a3c';
      ctx.beginPath();
      ctx.arc(x0 + e.x * sx, y0 + e.y * sy, 3.5, 0, TAU);
      ctx.fill();
    }
    const p = state.player;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x0 + p.x * sx, y0 + p.y * sy, 4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x0 + p.x * sx, y0 + p.y * sy);
    ctx.lineTo(x0 + (p.x + Math.cos(p.heading) * 160) * sx, y0 + (p.y + Math.sin(p.heading) * 160) * sy);
    ctx.stroke();
  }

  function drawBottomBar(state) {
    const p = state.player;
    const w = 420, x0 = (VIEW.width - w) / 2, y0 = VIEW.height - 64;
    panel(x0, y0, w, 46);
    const ready = p.reload <= 0;
    const frac = ready ? 1 : 1 - p.reload / (PLAYER.reload * (p.allocation === 'guns' ? PLAYER.reloadGuns / PLAYER.reload : p.allocation === 'sails' ? 1.3 : 1));
    ctx.fillStyle = '#223a42';
    ctx.fillRect(x0 + 14, y0 + 12, 150, 10);
    ctx.fillStyle = ready ? COLORS.sunGold : '#e8b23a';
    ctx.fillRect(x0 + 14, y0 + 12, 150 * Math.max(0, frac), 10);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(ready ? 'CANNONS READY' : 'LOADING…', x0 + 176, y0 + 22);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '13px Georgia, serif';
    ctx.fillText(`Sails ${'▲'.repeat(p.sail)}${'·'.repeat(3 - p.sail)}`, x0 + 14, y0 + 38);
    const hint = contextHint(state);
    if (hint) {
      ctx.fillStyle = COLORS.sunGold;
      ctx.font = 'bold 14px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(hint, VIEW.width / 2, y0 - 12);
    }
  }

  function drawControlsLine() {
    ctx.fillStyle = 'rgba(242, 232, 205, 0.9)';
    ctx.font = '12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('← → steer · ↑ ↓ sails · SPACE fire · 1/2/3 crew · E port / dig · P pause · M mute', VIEW.width / 2, VIEW.height - 8);
  }

  function drawMessage(state) {
    if (state.messageT > 0 && state.message) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.messageT);
      ctx.fillStyle = COLORS.sunGold;
      ctx.font = 'bold 20px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.message, VIEW.width / 2, 150);
      ctx.restore();
    }
  }

  function drawOverlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(6, 20, 26, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText(title, VIEW.width / 2, 250);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = '20px Georgia, serif';
    let y = 300;
    for (const line of lines) {
      ctx.fillText(line, VIEW.width / 2, y);
      y += 32;
    }
  }

  function draw(state, screen, best) {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    drawWorld(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawCompass(state);
      drawCrewPanel(state);
      drawMinimap(state);
      drawBottomBar(state);
      drawControlsLine();
      drawMessage(state);
    }
    if (screen === SCREEN_TITLE) {
      drawCompass(state);
      drawCrewPanel(state);
      drawMinimap(state);
      drawOverlay("CANNON'S WAKE", [
        'Chase the wind. Sink the rich. Haul it home.',
        'Sail with the wind — against it you crawl.',
        '← → steer    ↑ ↓ sails    SPACE broadside    1/2/3 crew orders',
        'Sink ships, scoop the crates, sell at the home port. Dig the X!',
        `Best haul: ${best} gold`,
        '— PRESS SPACE TO SET SAIL —',
      ], COLORS.sunGold);
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('BECALMED', ['The sea waits. Press P to sail on.'], COLORS.hudText);
    } else if (screen === SCREEN_OVER) {
      const lines = state.victory
        ? [
          'The treasure is yours and the hold is full of gold.',
          `Ships sunk: ${state.stats.sunk}    Cargo sold: ${state.stats.soldGold} gold`,
          `Treasure dug: ${state.stats.dugGold} gold    Sinking bonus: ${state.stats.sunk * 25} gold`,
          `TOTAL HAUL: ${state.player.gold} gold     Best: ${Math.max(best, state.player.gold)} gold`,
          '— PRESS R TO SAIL AGAIN —',
        ]
        : [
          'Your brig went down with all hands.',
          `Ships sunk: ${state.stats.sunk}    Cargo sold: ${state.stats.soldGold} gold`,
          `Treasure dug: ${state.stats.dugGold} gold`,
          `FINAL HAUL: ${state.player.gold} gold     Best: ${Math.max(best, state.player.gold)} gold`,
          '— PRESS R TO SAIL AGAIN —',
        ];
      drawOverlay(state.victory ? 'A RICH VOYAGE!' : 'SHIPWRECKED!', lines, state.victory ? COLORS.sunGold : '#ff8a7a');
    }
    // Screen shake from broadsides, applied next frame by the camera.
    void WIND;
  }

  return { draw };
}

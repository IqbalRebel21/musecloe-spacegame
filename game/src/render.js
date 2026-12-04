// All drawing for STARWARD ATLAS. Canvas only; no DOM overlay, no external assets.
// Layout rules applied here: HUD never covers the ship's play area (slim top bar),
// log lines are short and fully inside their panel, labels stay inside the viewport,
// planets are smooth circles, the ship is large and clearly visible.
import { VIEW, WORLD, MISSION } from './config.js';
import { createRandom, clamp } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.scale(dpr, dpr);

  // ---- pre-rendered deep-space backdrop (nebula + stars), world-sized ----
  const bg = document.createElement('canvas');
  bg.width = WORLD.width; bg.height = WORLD.height;
  const b = bg.getContext('2d');
  b.fillStyle = '#04060f';
  b.fillRect(0, 0, WORLD.width, WORLD.height);
  const brng = createRandom(20261204);
  // Big visible nebulae — the backdrop must read as space, not empty black.
  const nebulae = [
    { x: 420, y: 420, r: 520, c: 'rgba(88,60,180,0.48)' },
    { x: 2150, y: 500, r: 560, c: 'rgba(20,110,140,0.44)' },
    { x: 1300, y: 1450, r: 620, c: 'rgba(170,60,90,0.40)' },
    { x: 700, y: 1150, r: 430, c: 'rgba(40,90,170,0.42)' },
    { x: 2050, y: 1300, r: 480, c: 'rgba(150,90,30,0.34)' },
    { x: 1300, y: 700, r: 380, c: 'rgba(70,140,120,0.32)' },
  ];
  for (const n of nebulae) {
    const g = b.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.c);
    g.addColorStop(0.6, n.c.replace(/[\d.]+\)$/, '0.12)'));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    b.fillStyle = g;
    b.beginPath(); b.arc(n.x, n.y, n.r, 0, Math.PI * 2); b.fill();
  }
  // Dense starfield: many bright stars, some with cross sparkle.
  for (let i = 0; i < 900; i += 1) {
    const x = brng.range(0, WORLD.width), y = brng.range(0, WORLD.height);
    const r = brng.range(0.5, 1.8);
    const a = brng.range(0.35, 1);
    b.fillStyle = brng.pick(['#ffffff', '#cfe4ff', '#ffe9c4', '#ffd2d2']);
    b.globalAlpha = a;
    b.beginPath(); b.arc(x, y, r, 0, Math.PI * 2); b.fill();
    if (r > 1.5) {
      b.globalAlpha = a * 0.5;
      b.fillRect(x - r * 4, y - 0.5, r * 8, 1);
      b.fillRect(x - 0.5, y - r * 4, 1, r * 8);
    }
  }
  b.globalAlpha = 1;
  // Faint asteroid-belt dust band (diagonal, matches the belt in world.js).
  b.strokeStyle = 'rgba(160,150,130,0.10)';
  b.lineWidth = 90;
  b.beginPath(); b.moveTo(700, 300); b.lineTo(2100, 1070); b.stroke();

  // Twinkling foreground stars (screen space, seeded).
  const twinkles = [];
  const trng = createRandom(77);
  for (let i = 0; i < 70; i += 1) twinkles.push({ x: trng.range(0, VIEW.width), y: trng.range(0, VIEW.height), r: trng.range(0.8, 2.2), ph: trng.range(0, Math.PI * 2) });

  function panel(x, y, w, h, alpha = 0.72) {
    ctx.fillStyle = `rgba(6,12,26,${alpha})`;
    ctx.strokeStyle = 'rgba(120,170,255,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill(); ctx.stroke();
  }
  function bar(x, y, w, h, frac, color, label, valueText) {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x, y, Math.max(4, w * clamp(frac, 0, 1)), h, 4); ctx.fill();
    ctx.fillStyle = '#eaf2ff';
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y - 9);
    ctx.textAlign = 'right';
    ctx.fillText(valueText, x + w, y - 9);
    ctx.textAlign = 'left';
  }
  function drawPlanet(p, camX, camY, time) {
    const sx = p.x - camX, sy = p.y - camY;
    // Atmosphere glow (smooth, round).
    const glow = ctx.createRadialGradient(sx, sy, p.r * 0.8, sx, sy, p.r * 1.55);
    glow.addColorStop(0, p.base + '44');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx, sy, p.r * 1.55, 0, Math.PI * 2); ctx.fill();
    // Rings behind the globe.
    if (p.kind === 'ringed') {
      ctx.save();
      ctx.translate(sx, sy); ctx.rotate(-0.42);
      ctx.strokeStyle = 'rgba(233,196,106,0.85)'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.85, p.r * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(233,196,106,0.4)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, p.r * 2.15, p.r * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // Globe: radial gradient, light from upper-left.
    const g = ctx.createRadialGradient(sx - p.r * 0.35, sy - p.r * 0.4, p.r * 0.1, sx, sy, p.r);
    g.addColorStop(0, p.base);
    g.addColorStop(0.75, p.base);
    g.addColorStop(1, p.deep);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, p.r, 0, Math.PI * 2); ctx.fill();
    // Surface detail, clipped to the disc so nothing pokes out.
    ctx.save();
    ctx.beginPath(); ctx.arc(sx, sy, p.r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    const drng = createRandom(Math.floor(p.x) + Math.floor(p.y));
    if (p.kind === 'ocean' || p.kind === 'desert' || p.kind === 'ice') {
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.ellipse(sx + drng.range(-p.r, p.r) * 0.6, sy + drng.range(-p.r, p.r) * 0.6, drng.range(6, 16), drng.range(4, 9), drng.range(0, 3), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (p.kind === 'volcanic') {
      ctx.fillStyle = 'rgba(255,120,40,0.5)';
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath(); ctx.arc(sx + drng.range(-p.r, p.r) * 0.5, sy + drng.range(-p.r, p.r) * 0.5, drng.range(3, 6), 0, Math.PI * 2); ctx.fill();
      }
    }
    if (p.kind === 'jungle' || p.kind === 'metal') {
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      for (let i = 0; i < 3; i += 1) ctx.fillRect(sx - p.r + drng.range(0, p.r), sy - p.r + drng.range(0, p.r * 2), drng.range(20, 50), 5);
    }
    // Terminator shadow on the lower-right.
    const sh = ctx.createRadialGradient(sx + p.r * 0.5, sy + p.r * 0.55, p.r * 0.2, sx + p.r * 0.3, sy + p.r * 0.3, p.r * 1.25);
    sh.addColorStop(0, 'rgba(0,0,10,0.42)');
    sh.addColorStop(1, 'rgba(0,0,10,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(sx - p.r, sy - p.r, p.r * 2, p.r * 2);
    ctx.restore();
    // Front ring arc for the ringed world.
    if (p.kind === 'ringed') {
      ctx.save();
      ctx.translate(sx, sy); ctx.rotate(-0.42);
      ctx.strokeStyle = 'rgba(233,196,106,0.9)'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.85, p.r * 0.5, 0, 0.15, Math.PI - 0.15); ctx.stroke();
      ctx.restore();
    }
    // Charted badge: small gold check at the top-right of the globe.
    if (p.charted) {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(sx + p.r * 0.72, sy - p.r * 0.72, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1a1200'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx + p.r * 0.72 - 5, sy - p.r * 0.72); ctx.lineTo(sx + p.r * 0.72 - 1, sy - p.r * 0.72 + 4); ctx.lineTo(sx + p.r * 0.72 + 6, sy - p.r * 0.72 - 5); ctx.stroke();
    }
    // Scan progress ring around the globe.
    if (p.scan > 0 && !p.charted) {
      ctx.strokeStyle = 'rgba(255,209,102,0.95)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(sx, sy, p.r + 12, -Math.PI / 2, -Math.PI / 2 + p.scan * Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText(`SCANNING ${Math.round(p.scan * 100)}%`, sx, Math.max(sy - p.r - 22, 84));
      ctx.textAlign = 'left';
    }
    // Name label, clamped inside the viewport; skip it when the globe itself
    // is off-screen (a label for an unseen planet reads as a defect).
    if (sx < -p.r * 0.5 || sx > VIEW.width + p.r * 0.5 || sy < -p.r * 0.5 || sy > VIEW.height + p.r * 0.5) return;
    ctx.font = `700 14px ${FONT}`;
    const w = ctx.measureText(p.name).width;
    const lx = clamp(sx - w / 2, 8, VIEW.width - w - 8);
    const ly = clamp(sy - p.r - 40, 82, VIEW.height - 8);
    ctx.fillStyle = p.charted ? '#ffd166' : '#ffffff';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(p.name, lx, ly);
    if (!p.charted) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = `11px ${FONT}`;
      ctx.fillText('UNCHARTED', lx, ly + 14);
    }
  }
  function drawShip(s, camX, camY, time) {
    const sx = s.x - camX, sy = s.y - camY;
    // Engine trail (behind the ship).
    for (const t of s.trail ?? []) {
      ctx.globalAlpha = Math.max(0, t.life / t.max) * 0.7;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.arc(t.x - camX, t.y - camY, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(s.angle + Math.PI / 2);
    // Glow so the ship reads against any background.
    ctx.shadowColor = '#66d9ff'; ctx.shadowBlur = 18;
    // Flame when thrusting.
    if (s.thrusting) {
      const fl = 16 + Math.sin(time * 40) * 5;
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath(); ctx.moveTo(-6, 14); ctx.lineTo(0, 14 + fl); ctx.lineTo(6, 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath(); ctx.moveTo(-3.5, 14); ctx.lineTo(0, 14 + fl * 0.6); ctx.lineTo(3.5, 14); ctx.closePath(); ctx.fill();
    }
    // Hull: a clear arrow-shaped survey ship, white body, cyan trim.
    ctx.fillStyle = '#eef6ff';
    ctx.beginPath();
    ctx.moveTo(0, -24); ctx.lineTo(7, -4); ctx.lineTo(17, 12); ctx.lineTo(8, 9);
    ctx.lineTo(4, 15); ctx.lineTo(-4, 15); ctx.lineTo(-8, 9); ctx.lineTo(-17, 12);
    ctx.lineTo(-7, -4);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#22b8e6';
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(5, -6); ctx.lineTo(-5, -6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffcf4d';
    ctx.beginPath(); ctx.arc(0, 2, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function drawAsteroid(a, camX, camY) {
    const sx = a.x - camX, sy = a.y - camY;
    ctx.save();
    ctx.translate(sx, sy); ctx.rotate(a.rot);
    const g = ctx.createRadialGradient(-a.r * 0.3, -a.r * 0.35, a.r * 0.1, 0, 0, a.r);
    g.addColorStop(0, '#8d97a5');
    g.addColorStop(1, '#3a414d');
    ctx.fillStyle = g;
    ctx.beginPath();
    const n = 9;
    for (let i = 0; i <= n; i += 1) {
      const ang = (i / n) * Math.PI * 2;
      const rr = a.r * (0.82 + 0.18 * Math.sin(a.seed * 40 + i * 2.7));
      const px = Math.cos(ang) * rr, py = Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.arc(-a.r * 0.25, -a.r * 0.2, a.r * 0.28, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(a.r * 0.3, a.r * 0.3, a.r * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (a.mined) {
      ctx.fillStyle = '#7ef0c1'; ctx.font = `700 11px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText('MINED', sx, sy - a.r - 6);
      ctx.textAlign = 'left';
    }
  }

  function draw(state, screen, best, muted) {
    const s = state.ship;
    // Camera follows the ship, clamped to the world.
    const camX = clamp(s.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
    const camY = clamp(s.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 22 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 22 : 0;
    const ox = camX + shakeX, oy = camY + shakeY;

    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    ctx.drawImage(bg, -ox, -oy);
    // Twinkling foreground stars.
    for (const t of twinkles) {
      ctx.globalAlpha = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(state.time * 1.5 + t.ph));
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Sector border (dashed) so the map reads as bounded and deliberate.
    ctx.strokeStyle = 'rgba(120,170,255,0.4)';
    ctx.setLineDash([14, 10]); ctx.lineWidth = 2;
    ctx.strokeRect(4 - ox, 4 - oy, WORLD.width - 8, WORLD.height - 8);
    ctx.setLineDash([]);

    // Fuel cells.
    for (const c of state.cells) {
      if (c.taken) continue;
      const sx = c.x - ox, sy = c.y - oy;
      if (sx < -40 || sx > VIEW.width + 40 || sy < 72 || sy > VIEW.height + 40) continue;
      const pulse = 1 + Math.sin(c.pulse) * 0.15;
      ctx.save();
      ctx.translate(sx, sy); ctx.scale(pulse, pulse);
      ctx.shadowColor = '#7ef0c1'; ctx.shadowBlur = 12;
      ctx.fillStyle = '#123f2e';
      ctx.strokeStyle = '#7ef0c1'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-11, -11, 22, 22, 5); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#7ef0c1';
      ctx.font = `700 15px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('F', 0, 1);
      ctx.restore();
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    }
    for (const a of state.asteroids) {
      const sx = a.x - ox, sy = a.y - oy;
      if (sx < -60 || sx > VIEW.width + 60 || sy < 68 || sy > VIEW.height + 60) continue;
      drawAsteroid(a, ox, oy);
    }
    // Planets sorted so nearer-to-camera order looks natural; draw far-to-near by y.
    const planets = [...state.planets].sort((p1, p2) => p1.y - p2.y);
    for (const p of planets) {
      const sx = p.x - ox, sy = p.y - oy;
      if (sx < -220 || sx > VIEW.width + 220 || sy < -220 || sy > VIEW.height + 220) continue;
      drawPlanet(p, ox, oy, state.time);
    }
    // Particles.
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x - ox, pt.y - oy, pt.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawShip({ ...s, trail: state.trail }, ox, oy, state.time);

    // Damage flash.
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255,60,40,${state.flash * 0.35})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }

    // ---------- HUD: one slim top bar, nothing floats over the playfield ----------
    panel(10, 8, VIEW.width - 20, 52, 0.78);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = `700 15px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('STARWARD ATLAS', 24, 34);
    bar(210, 22, 130, 10, state.fuel / 100, state.fuel < 25 ? '#ff5a4e' : '#ffb347', 'FUEL', `${Math.round(state.fuel)}%`);
    bar(380, 22, 130, 10, state.hull / 100, state.hull < 30 ? '#ff5a4e' : '#7ef0c1', 'HULL', `${Math.round(state.hull)}%`);
    ctx.font = `600 13px ${FONT}`; ctx.fillStyle = '#eaf2ff';
    ctx.fillText(`MINERALS  ${state.minerals}`, 545, 34);
    ctx.fillText(`CREDITS  ${state.credits}`, 690, 34);
    ctx.fillStyle = '#ffd166';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`CHARTED  ${state.charted}/7`, 830, 34);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = `600 13px ${FONT}`;
    const left = Math.max(0, Math.ceil(MISSION.timeLimit - state.time));
    ctx.fillText(`TIME  ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, 985, 34);
    ctx.fillStyle = 'rgba(234,242,255,0.6)';
    ctx.font = `11px ${FONT}`;
    ctx.fillText(muted ? 'MUTED (M)' : 'M mute · P pause', 1120, 34);
    ctx.textBaseline = 'alphabetic';

    // ---------- Discovery log: bottom-left, short lines, fully inside ----------
    const logLines = state.log.slice(0, 4);
    const logH = 30 + logLines.length * 19;
    panel(10, VIEW.height - 10 - logH, 372, logH, 0.72);
    ctx.fillStyle = '#9fc4ff'; ctx.font = `700 11px ${FONT}`;
    ctx.fillText('DISCOVERY LOG', 22, VIEW.height - 10 - logH + 17);
    ctx.font = `13px ${FONT}`;
    logLines.forEach((entry, i) => {
      ctx.fillStyle = i === 0 ? '#ffffff' : 'rgba(234,242,255,0.75)';
      ctx.fillText(entry.text, 22, VIEW.height - 10 - logH + 38 + i * 19);
    });

    // ---------- Minimap: bottom-right ----------
    const mmW = 196, mmH = 136;
    const mmX = VIEW.width - 10 - mmW, mmY = VIEW.height - 10 - mmH;
    panel(mmX, mmY, mmW, mmH, 0.72);
    ctx.fillStyle = '#9fc4ff'; ctx.font = `700 11px ${FONT}`;
    ctx.fillText('SECTOR MAP', mmX + 10, mmY + 16);
    const sx = (x) => mmX + 10 + (x / WORLD.width) * (mmW - 20);
    const sy = (y) => mmY + 26 + (y / WORLD.height) * (mmH - 36);
    for (const p of state.planets) {
      ctx.fillStyle = p.charted ? '#ffd166' : '#eaf2ff';
      ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), p.charted ? 4 : 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#7ef0c1';
    for (const c of state.cells) if (!c.taken) { ctx.fillRect(sx(c.x) - 1.5, sy(c.y) - 1.5, 3, 3); }
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath(); ctx.arc(sx(s.x), sy(s.y), 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(sx(s.x), sy(s.y), 6.5, 0, Math.PI * 2); ctx.stroke();

    // ---------- Screens ----------
    if (screen === SCREEN_TITLE) {
      // Dim the world a little below the HUD bar, but leave the right side visible.
      const dim = ctx.createLinearGradient(0, 0, VIEW.width, 0);
      dim.addColorStop(0, 'rgba(3,6,16,0.88)');
      dim.addColorStop(0.45, 'rgba(3,6,16,0.55)');
      dim.addColorStop(0.75, 'rgba(3,6,16,0)');
      ctx.fillStyle = dim;
      ctx.fillRect(0, 64, VIEW.width, VIEW.height - 64);
      panel(56, 120, 470, 460, 0.9);
      ctx.fillStyle = '#ffd166'; ctx.font = `700 15px ${FONT}`;
      ctx.fillText('KEPLER REACH  ·  SURVEY MISSION', 84, 168);
      ctx.fillStyle = '#ffffff'; ctx.font = `700 52px ${FONT}`;
      ctx.fillText('STARWARD', 82, 222);
      ctx.fillText('ATLAS', 82, 278);
      ctx.fillStyle = '#c9dcff'; ctx.font = `16px ${FONT}`;
      ctx.fillText('Chart all 7 worlds before your', 84, 316);
      ctx.fillText('fuel runs out. Mind the rocks.', 84, 340);
      ctx.fillStyle = '#eaf2ff'; ctx.font = `600 15px ${FONT}`;
      ctx.fillText('WASD / arrows — thrust & steer', 84, 392);
      ctx.fillText('SPACE — brake      G — autopilot', 84, 418);
      ctx.fillText('Click a planet — fly there', 84, 444);
      ctx.fillStyle = '#ffd166'; ctx.font = `700 15px ${FONT}`;
      ctx.fillText('7 worlds  ·  8 fuel cells  ·  1 ship', 84, 486);
      if (best > 0) {
        ctx.fillStyle = '#9fc4ff'; ctx.font = `600 14px ${FONT}`;
        ctx.fillText(`Best survey: ${best} credits`, 84, 516);
      }
      ctx.fillStyle = '#ffffff'; ctx.font = `700 18px ${FONT}`;
      ctx.fillText('ENTER or CLICK to launch', 84, 552);
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(3,6,16,0.6)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      panel(VIEW.width / 2 - 190, VIEW.height / 2 - 80, 380, 160, 0.92);
      ctx.fillStyle = '#ffffff'; ctx.font = `700 30px ${FONT}`; ctx.textAlign = 'center';
      ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 18);
      ctx.font = `15px ${FONT}`; ctx.fillStyle = '#c9dcff';
      ctx.fillText('P or ESC to resume  ·  R to restart', VIEW.width / 2, VIEW.height / 2 + 22);
      ctx.textAlign = 'left';
    }
    if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(3,6,16,0.62)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      const pw = 520, ph = 330;
      panel(VIEW.width / 2 - pw / 2, VIEW.height / 2 - ph / 2, pw, ph, 0.94);
      const cx = VIEW.width / 2;
      ctx.textAlign = 'center';
      ctx.fillStyle = state.won ? '#ffd166' : '#ff8a7a';
      ctx.font = `700 36px ${FONT}`;
      ctx.fillText(state.won ? 'SECTOR CHARTED!' : 'MISSION FAILED', cx, VIEW.height / 2 - ph / 2 + 62);
      ctx.fillStyle = '#eaf2ff'; ctx.font = `16px ${FONT}`;
      ctx.fillText(state.overReason, cx, VIEW.height / 2 - ph / 2 + 96);
      ctx.fillStyle = '#c9dcff'; ctx.font = `600 16px ${FONT}`;
      ctx.fillText(`Worlds charted: ${state.charted} / 7`, cx, VIEW.height / 2 - ph / 2 + 142);
      ctx.fillText(`Minerals: ${state.minerals}    Credits: ${state.credits}`, cx, VIEW.height / 2 - ph / 2 + 172);
      const mins = Math.floor(state.time / 60), secs = Math.floor(state.time % 60);
      ctx.fillText(`Survey time: ${mins}:${String(secs).padStart(2, '0')}`, cx, VIEW.height / 2 - ph / 2 + 202);
      ctx.fillStyle = '#ffffff'; ctx.font = `700 17px ${FONT}`;
      ctx.fillText('Press R to fly again', cx, VIEW.height / 2 - ph / 2 + 258);
      ctx.textAlign = 'left';
    }
  }

  return { draw };
}

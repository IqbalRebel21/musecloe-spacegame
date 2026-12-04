// STARWARD ATLAS — boot and the one loop. Fixed 1/60 s steps, render each frame.
// Screens: title → play → paused → over → (restart). ?seed=N fixes the sector.
// ?shot=title|play|planet|finish stages that scene, paints it twice and sets
// window.__shotReady for screenshots. ?auto=1 plays itself with the autopilot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom, clamp } from './random.js';
import { createWorld, EVENT_CELL, EVENT_CHARTED, EVENT_HIT, EVENT_MINERAL, EVENT_OVER } from './world.js';
import { ACTION_AUTO, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { autoInput, autoTarget, stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const autoMode = params.get('auto') === '1';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private mode: best lasts this visit only */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, audio.muted);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let auto = autoMode;
  let accumulator = 0;
  let last = performance.now();
  let thrustSfxAt = 0;
  let scanSfxAt = 0;

  function setStatus(text) { status.textContent = text; }

  function onAction(action) {
    audio.unlock();
    if (action === ACTION_MUTE) { const m = audio.toggleMute(); setStatus(m ? 'Sound muted.' : 'Sound on.'); return; }
    if (action === ACTION_AUTO) { auto = !auto; setStatus(auto ? 'Autopilot on.' : 'Autopilot off.'); return; }
    if (action === ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; setStatus('Paused.'); }
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; setStatus('Resumed.'); }
      return;
    }
    if (action === ACTION_RESTART) {
      if (screen === SCREEN_OVER || screen === SCREEN_PAUSED) {
        world.reset(); screen = SCREEN_PLAY; setStatus('New survey started.');
      }
      return;
    }
    if (action === ACTION_CONFIRM) {
      audio.click();
      if (screen === SCREEN_TITLE) { screen = SCREEN_PLAY; setStatus('Survey started. Chart all 7 worlds.'); }
      else if (screen === SCREEN_OVER) { world.reset(); screen = SCREEN_PLAY; setStatus('New survey started.'); }
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; setStatus('Resumed.'); }
      else if (screen === SCREEN_PLAY) {
        // Click a planet: autopilot there. Click is in CSS pixels; convert to world coords.
        const c = input.click;
        if (c) {
          const rect = canvas.getBoundingClientRect();
          const vx = (c.x / rect.width) * 1280;
          const vy = (c.y / rect.height) * 720;
          const st = world.state;
          const camX = clamp(st.ship.x - 640, 0, 2600 - 1280);
          const camY = clamp(st.ship.y - 360, 0, 1800 - 720);
          const wx = vx + camX, wy = vy + camY;
          let target = null; let bestD = Infinity;
          for (const p of st.planets) {
            const d = Math.hypot(wx - p.x, wy - p.y) - p.r;
            if (d < 40 && d < bestD) { bestD = d; target = p; }
          }
          if (target) { clickTarget = target; auto = true; setStatus(`Autopilot set: ${target.name}.`); }
        }
      }
    }
  }
  const input = createInput(canvas, { onAction });
  let clickTarget = null;

  function loop(now) {
    const frame = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (screen === SCREEN_PLAY) {
      accumulator += frame;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const target = auto ? (clickTarget && !clickTarget.charted ? clickTarget : autoTarget(world.state)) : null;
        const ev = world.step(STEP, auto ? autoInput() : input, target);
        if (ev & EVENT_CHARTED) audio.charted();
        if (ev & EVENT_CELL) audio.cell();
        if (ev & EVENT_HIT) audio.hit();
        if (ev & EVENT_MINERAL) audio.cell();
        if (world.state.ship.thrusting && now - thrustSfxAt > 140) { audio.thrust(); thrustSfxAt = now; }
        if (world.state.scanTarget && now - scanSfxAt > 300) { audio.scanTick(); scanSfxAt = now; }
        if (ev & EVENT_OVER) {
          if (world.state.won) audio.win(); else audio.lose();
          if (world.state.credits > best) { best = world.state.credits; saveBest(best); }
          screen = SCREEN_OVER;
          setStatus(world.state.won ? 'Sector charted! Mission complete.' : `Mission failed: ${world.state.overReason}`);
          break;
        }
      }
    }
    input.click = null;
    renderer.draw(world.state, screen, best, audio.muted);
    requestAnimationFrame(loop);
  }
  if (autoMode) { screen = SCREEN_PLAY; setStatus('Autopilot survey running.'); }
  window.__starward = { world, get screen() { return screen; } };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; setStatus('Paused.'); }
  });
  requestAnimationFrame(loop);
}

if (shot) runShot(shot);
else runGame();

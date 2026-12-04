// Screenshot scenes: each plays the real rules forward from a fresh world with a
// simple autopilot (steer to the nearest uncharted world, brake in range, scan),
// so every frame is what a real short game looks like, and the seed fixes it.
import { STEP, WORLD } from './config.js';
import { EVENT_CHARTED, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 40;
const PLANET_SECONDS = 75;
const FINISH_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

/** Nearest uncharted world from the ship, or null when all are charted. */
function nearestTarget(state) {
  let best = null; let bestD = Infinity;
  for (const p of state.planets) {
    if (p.charted) continue;
    const d = Math.hypot(p.x - state.ship.x, p.y - state.ship.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** Autopilot: fly to the nearest uncharted world and hold still to scan it. */
function autopilot(state) {
  const target = nearestTarget(state);
  if (!target) return null;
  // Aim at a point just outside the globe so the ship never touches its edge.
  const dx = state.ship.x - target.x, dy = state.ship.y - target.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  const stand = target.r + 95;
  return { x: target.x + (dx / d) * stand, y: target.y + (dy / d) * stand };
}

export function stageShot(name, world) {
  world.reset();
  const st = world.state;
  if (name === 'title') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) world.step(SAMPLE, { thrust: false, left: false, right: false, brake: false }, null);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'finish' ? FINISH_LIMIT_SECONDS : name === 'planet' ? PLANET_SECONDS : PLAY_SECONDS;
  let chartedAt = -1;
  for (let i = 0; i < limit / SAMPLE; i += 1) {
    const ev = world.step(SAMPLE, { thrust: false, left: false, right: false, brake: false }, autopilot(st));
    if (ev & EVENT_CHARTED) chartedAt = i;
    if (ev & EVENT_OVER) break;
    if (name === 'planet' && st.charted >= 2 && chartedAt >= 0 && i - chartedAt > 30) break; // just after the 2nd chart
    if (name === 'play' && st.charted >= 1) break; // right after the 1st chart
  }
  const over = st.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: st.credits };
}

// Real-time autopilot for self-testing (?auto=1): same pilot, running live.
export function autoTarget(state) { return autopilot(state); }
export function autoInput() { return { thrust: false, left: false, right: false, brake: false }; }

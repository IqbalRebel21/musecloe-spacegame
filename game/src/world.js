// World state + rules for STARWARD ATLAS. Pure logic: no canvas, no DOM.
// The ship charts worlds by holding still near them; asteroids hurt; fuel cells refuel.
import { ASTEROIDS, CELLS, ECONOMY, MISSION, PLANETS, SHIP, WORLD } from './config.js';
import { clamp, dist2 } from './random.js';

export const EVENT_CHARTED = 1;
export const EVENT_HIT = 2;
export const EVENT_CELL = 4;
export const EVENT_OVER = 8;
export const EVENT_MINERAL = 16;

export function createWorld(rand) {
  // Asteroid belt: a diagonal band across the sector + a scattered field.
  const asteroids = [];
  for (let i = 0; i < ASTEROIDS; i += 1) {
    const belt = i < 16;
    const x = belt ? rand.range(700, 2100) : rand.range(120, WORLD.width - 120);
    const y = belt
      ? clamp(300 + (x - 700) * 0.55 + rand.range(-130, 130), 140, WORLD.height - 140)
      : rand.range(140, WORLD.height - 140);
    asteroids.push({
      x, y, r: rand.range(13, 30),
      vx: rand.range(-11, 11), vy: rand.range(-8, 8),
      rot: rand.range(0, Math.PI * 2), vr: rand.range(-0.5, 0.5),
      seed: rand.next(), mined: false,
    });
  }
  const cells = [];
  for (let i = 0; i < CELLS; i += 1) {
    cells.push({
      x: rand.range(180, WORLD.width - 180), y: rand.range(180, WORLD.height - 180),
      taken: false, pulse: rand.range(0, Math.PI * 2),
    });
  }
  // Keep cells and asteroids clear of planets and of the spawn point.
  const clear = (x, y, pad) => {
    for (const p of PLANETS) if (dist2(x, y, p.x, p.y) < (p.r + pad) * (p.r + pad)) return false;
    if (dist2(x, y, 1300, 1500) < 220 * 220) return false; // spawn
    return true;
  };
  for (const c of cells) { let n = 0; while (!clear(c.x, c.y, 60) && n < 20) { c.x = rand.range(180, WORLD.width - 180); c.y = rand.range(180, WORLD.height - 180); n += 1; } }
  for (const a of asteroids) { let n = 0; while (!clear(a.x, a.y, 40) && n < 20) { a.x = rand.range(120, WORLD.width - 120); a.y = rand.range(140, WORLD.height - 140); n += 1; } }

  const state = {
    time: 0,
    ship: { x: 1300, y: 1500, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    fuel: ECONOMY.fuelStart,
    hull: ECONOMY.hullStart,
    minerals: 0,
    credits: 0,
    charted: 0,
    scanTarget: null,   // planet being scanned
    scanProgress: 0,
    log: [],            // { text, t } newest first, max 4
    asteroids,
    cells,
    planets: PLANETS.map((p) => ({ ...p, charted: false, scan: 0 })),
    over: false,
    won: false,
    overReason: '',
    shake: 0,
    flash: 0,
    particles: [],
    trail: [],
  };

  function log(text) {
    state.log.unshift({ text, t: state.time });
    if (state.log.length > 4) state.log.length = 4;
  }
  function burst(x, y, n, color, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = rand.next() * Math.PI * 2;
      const s = speed * (0.4 + rand.next() * 0.8);
      state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + rand.next() * 0.4, max: 0.9, color, r: 1.5 + rand.next() * 2.5 });
    }
  }
  function endRun(won, reason) {
    if (state.over) return;
    state.over = true; state.won = won; state.overReason = reason;
    if (won) burst(state.ship.x, state.ship.y, 60, '#ffd166', 260);
  }

  function reset() {
    const fresh = createWorld(rand);
    Object.assign(state, fresh.state);
    state.log.length = 0;
    log('SS WAYFARER entered the Kepler Reach.');
    log('Chart all 7 worlds before fuel runs out.');
  }
  log('SS WAYFARER entered the Kepler Reach.');
  log('Chart all 7 worlds before fuel runs out.');

  // dir: -1 | 0 | 1 steering (turn left / none / right). thrust: boolean. brake: boolean.
  // autopilotTarget: {x,y} | null — steer toward it instead of player input.
  function step(dt, input, autopilotTarget) {
    if (state.over) return 0;
    let events = 0;
    state.time += dt;
    const s = state.ship;

    // --- steering ---
    let steer = 0; let thrust = false; let brake = false;
    if (autopilotTarget) {
      const dx = autopilotTarget.x - s.x, dy = autopilotTarget.y - s.y;
      const want = Math.atan2(dy, dx);
      let diff = want - s.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      steer = diff > 0.08 ? 1 : diff < -0.08 ? -1 : 0;
      const d = Math.hypot(dx, dy);
      const speed = Math.hypot(s.vx, s.vy);
      thrust = d > 60 && Math.abs(diff) < 0.9;
      brake = d < 170 && speed > 70;
      if (d < 40) { thrust = false; brake = speed > 25; }
    } else {
      steer = input.left ? -1 : input.right ? 1 : 0;
      thrust = !!input.thrust;
      brake = !!input.brake;
    }
    s.angle += steer * 3.4 * dt;
    if (thrust && state.fuel > 0) {
      s.vx += Math.cos(s.angle) * SHIP.thrust * dt;
      s.vy += Math.sin(s.angle) * SHIP.thrust * dt;
      state.fuel = Math.max(0, state.fuel - ECONOMY.fuelDrain * dt);
      s.thrusting = true;
      state.trail.push({ x: s.x - Math.cos(s.angle) * 16, y: s.y - Math.sin(s.angle) * 16, life: 0.45, max: 0.45 });
    } else {
      s.thrusting = false;
      state.fuel = Math.max(0, state.fuel - ECONOMY.fuelIdle * dt);
    }
    if (brake) {
      const sp = Math.hypot(s.vx, s.vy);
      if (sp > 0) {
        const ns = Math.max(0, sp - SHIP.brake * dt);
        s.vx = (s.vx / sp) * ns; s.vy = (s.vy / sp) * ns;
      }
      state.fuel = Math.max(0, state.fuel - ECONOMY.fuelDrain * 0.4 * dt);
    }
    // drag + speed cap
    s.vx *= Math.max(0, 1 - SHIP.drag * dt);
    s.vy *= Math.max(0, 1 - SHIP.drag * dt);
    const sp = Math.hypot(s.vx, s.vy);
    if (sp > SHIP.maxSpeed) { s.vx = (s.vx / sp) * SHIP.maxSpeed; s.vy = (s.vy / sp) * SHIP.maxSpeed; }
    s.x = clamp(s.x + s.vx * dt, 24, WORLD.width - 24);
    s.y = clamp(s.y + s.vy * dt, 24, WORLD.height - 24);
    if (s.x <= 24 || s.x >= WORLD.width - 24) s.vx *= -0.4;
    if (s.y <= 24 || s.y >= WORLD.height - 24) s.vy *= -0.4;

    // --- asteroids drift + collide ---
    for (const a of state.asteroids) {
      a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vr * dt;
      if (a.x < 20) { a.x = 20; a.vx = Math.abs(a.vx); }
      if (a.x > WORLD.width - 20) { a.x = WORLD.width - 20; a.vx = -Math.abs(a.vx); }
      if (a.y < 20) { a.y = 20; a.vy = Math.abs(a.vy); }
      if (a.y > WORLD.height - 20) { a.y = WORLD.height - 20; a.vy = -Math.abs(a.vy); }
      const rr = a.r + SHIP.radius;
      if (dist2(s.x, s.y, a.x, a.y) < rr * rr) {
        // push the ship out, damage hull, brief invulnerability via knockback
        const d = Math.max(1, Math.hypot(s.x - a.x, s.y - a.y));
        s.x = a.x + ((s.x - a.x) / d) * rr; s.y = a.y + ((s.y - a.y) / d) * rr;
        s.vx = ((s.x - a.x) / d) * 180; s.vy = ((s.y - a.y) / d) * 180;
        state.hull = Math.max(0, state.hull - ECONOMY.asteroidHit);
        state.shake = 0.35; state.flash = 0.25;
        burst(s.x, s.y, 14, '#ff9f5a', 200);
        log('Hull hit! Asteroid strike -7%.');
        events |= EVENT_HIT;
        if (!a.mined) { a.mined = true; state.minerals += ECONOMY.mineralPerRock; state.credits += 15; events |= EVENT_MINERAL; log(`Mined +${ECONOMY.mineralPerRock} minerals from the rock.`); }
      }
    }

    // --- fuel cells ---
    for (const c of state.cells) {
      c.pulse += dt * 2;
      if (!c.taken && dist2(s.x, s.y, c.x, c.y) < 46 * 46) {
        c.taken = true;
        state.fuel = Math.min(100, state.fuel + ECONOMY.fuelCell);
        burst(c.x, c.y, 12, '#7ef0c1', 150);
        log(`Fuel cell secured. +${ECONOMY.fuelCell} fuel.`);
        events |= EVENT_CELL;
      }
    }

    // --- scanning: hold near an uncharted world ---
    let target = null;
    for (const p of state.planets) {
      if (p.charted) continue;
      const d = Math.hypot(s.x - p.x, s.y - p.y) - p.r;
      if (d < SHIP.scanRadius) { target = p; break; }
    }
    if (target) {
      state.scanTarget = target;
      state.scanProgress += dt / SHIP.scanTime;
      target.scan = state.scanProgress;
      if (state.scanProgress >= 1) {
        target.charted = true; target.scan = 1;
        state.charted += 1;
        state.credits += ECONOMY.chartCredits;
        burst(target.x, target.y, 26, '#ffd166', 220);
        log(`${target.name} charted! +${ECONOMY.chartCredits} credits.`);
        events |= EVENT_CHARTED;
        state.scanTarget = null; state.scanProgress = 0;
        if (state.charted >= MISSION.worlds) endRun(true, 'All 7 worlds charted.');
      }
    } else {
      state.scanTarget = null; state.scanProgress = 0;
      for (const p of state.planets) if (!p.charted) p.scan = 0;
    }

    // --- particles / trail decay ---
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.trail.length - 1; i >= 0; i -= 1) {
      state.trail[i].life -= dt;
      if (state.trail[i].life <= 0) state.trail.splice(i, 1);
    }
    state.shake = Math.max(0, state.shake - dt);
    state.flash = Math.max(0, state.flash - dt);

    // --- lose conditions ---
    if (state.hull <= 0) endRun(false, 'Hull destroyed by asteroids.');
    else if (state.fuel <= 0) endRun(false, 'Fuel exhausted, drifting in the dark.');
    else if (state.time >= MISSION.timeLimit) endRun(false, 'Survey window closed. Time ran out.');
    if (state.over) events |= EVENT_OVER;
    return events;
  }

  return { state, step, reset, log, endRun };
}

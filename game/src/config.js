// STARWARD ATLAS — tuning constants. All gameplay numbers live here.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1800 };
export const STEP = 1 / 60;
export const BEST_KEY = 'starward-atlas:v1:best';

export const SHIP = {
  radius: 15,
  thrust: 260,       // px/s^2
  maxSpeed: 300,     // px/s
  brake: 340,        // px/s^2 when braking
  drag: 0.35,        // mild space drag so the ship settles
  scanRadius: 150,   // how close a planet must be to scan
  scanTime: 2.2,     // seconds of steady scanning to chart a world
};

export const ECONOMY = {
  fuelStart: 100,
  fuelDrain: 1.15,   // per second of full thrust
  fuelIdle: 0.05,    // per second just for flying
  fuelCell: 26,      // fuel restored by one cell
  hullStart: 100,
  asteroidHit: 7,    // hull lost per asteroid bump
  chartCredits: 120, // credits per world charted
  mineralPerRock: 8, // minerals per asteroid mined (fly close + slow)
};

export const MISSION = {
  worlds: 7,
  timeLimit: 360,    // seconds; running out of time ends the run (score kept)
};

// Seven original worlds of the Kepler Reach sector.
export const PLANETS = [
  { name: 'AURELIA',  x: 420,  y: 330,  r: 62, base: '#e8b64c', deep: '#8a5a1d', kind: 'desert',  note: 'Golden dunes, old riverbeds' },
  { name: 'THALASSA', x: 1980, y: 350,  r: 70, base: '#3fa7d6', deep: '#123f63', kind: 'ocean',   note: 'One ocean, no land at all' },
  { name: 'KESTREL',  x: 2150, y: 1330, r: 58, base: '#c65b4e', deep: '#5e1f16', kind: 'volcanic', note: 'Volcanoes that never sleep' },
  { name: 'NYX',      x: 480,  y: 1420, r: 54, base: '#7d6bbf', deep: '#2c2150', kind: 'ice',     note: 'Dark side frozen solid' },
  { name: 'SOLMAR',   x: 1300, y: 900,  r: 78, base: '#e9c46a', deep: '#7a5c14', kind: 'ringed',  note: 'Rings of bright ice and dust' },
  { name: 'IOLANTHE', x: 1300, y: 260,  r: 46, base: '#58b368', deep: '#1d4d2b', kind: 'jungle',  note: 'Forests cover every shore' },
  { name: 'VESK',     x: 760,  y: 900,  r: 50, base: '#9aa5b1', deep: '#3c4650', kind: 'metal',   note: 'A dead world of black metal' },
];

// Fuel cells and asteroid belt, placed by seed (positions in world.js).
export const CELLS = 8;
export const ASTEROIDS = 26;

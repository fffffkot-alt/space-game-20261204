// Starlight Salvage — tuning numbers and colours in one place.
// The playfield is a fixed 1280x720 logical star chart; the renderer scales it to the window,
// so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 13,
  turn: 3.4, // radians per second
  thrust: 190, // px per second squared
  maxSpeed: 300,
  drag: 0.4, // velocity lost per second while coasting (fraction)
  fuelMax: 100,
  thrustDrain: 5.5, // fuel per second while thrusting
  idleDrain: 0.25, // fuel per second, always
  hullMax: 100,
};

export const SURVEY = {
  radius: 78, // how close the ship must hold to survey a world
  seconds: 2.2, // hold time to complete a survey
  fuelReward: 35,
  salvageReward: 25,
};

export const HOME = { x: 148, y: 360, radius: 92 };

/** The five worlds worth reaching, in chart order. Positions are fixed so every seed charts the same sky. */
export const PLANETS = [
  {
    id: 'emberfall', name: 'Emberfall', x: 668, y: 148, radius: 46,
    color: '#e2593a', dark: '#7a2413', glow: '#ff8a4d',
    kind: 'lava',
    blurb: 'A lava world, still cooling. Rivers of light run under a black crust.',
    find: 'Found glass dunes that sing when the wind crosses them.',
  },
  {
    id: 'tideglass', name: 'Tideglass', x: 950, y: 168, radius: 52,
    color: '#2fa8a0', dark: '#0d4a4e', glow: '#7fe8d8',
    kind: 'ocean',
    blurb: 'One endless ocean under a thin sky. No land, only weather.',
    find: 'Found a tide that rises twice a day and never falls the same way.',
  },
  {
    id: 'cinder', name: 'Cinder Hollow', x: 1064, y: 566, radius: 40,
    color: '#9a938a', dark: '#4c463f', glow: '#d8cfc2',
    kind: 'crater',
    blurb: 'A grey moon pitted with craters, each one a quiet old impact.',
    find: 'Found a crater lake of dust, frozen mid-splash a million years ago.',
  },
  {
    id: 'veyl', name: 'Veyl Bloom', x: 612, y: 592, radius: 44,
    color: '#8b5fd6', dark: '#3d2370', glow: '#c9a5ff',
    kind: 'ringed',
    blurb: 'A violet giant wearing a thin ring of ice, bright as a cut gem.',
    find: 'Found ring ice that holds tiny bubbles of older air.',
  },
  {
    id: 'lantern', name: 'Pale Lantern', x: 330, y: 128, radius: 36,
    color: '#bcd8ee', dark: '#5d7ea6', glow: '#eaf6ff',
    kind: 'ice',
    blurb: 'An ice world that glows faintly from within, like a lamp in fog.',
    find: 'Found light under the ice — slow, blue, and patient.',
  },
];

export const ASTEROIDS = { count: 14, minRadius: 9, maxRadius: 22, maxSpeed: 26, hitDamage: 8 };

export const PALETTE = {
  backdrop: '#05070f',
  panel: 'rgba(8, 14, 28, 0.82)',
  panelEdge: '#2a3a55',
  text: '#eef3fa',
  muted: '#9fb0c8',
  gold: '#f2c94c',
  fuel: '#4fc3f7',
  hull: '#e57373',
  accent: '#7fe8d8',
  danger: '#ff6b5e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best chart time is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-salvage.best-seconds';

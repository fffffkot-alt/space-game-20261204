// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot (point the nose
// at the next uncharted world, thrust when lined up, brake to hover inside its survey ring,
// then fly home once the chart is complete), so the frame is what a real game looks like and
// the same seed always gives the same frame.
import { HOME, STEP, SURVEY } from './config.js';
import { EVENT_LOST, EVENT_WIN } from './world.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 16;
const END_LIMIT_SECONDS = 900;

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Where the autopilot wants to go: the nearest uncharted world, or home once all are charted. */
function nextTarget(state) {
  let best = null;
  let bestD = Infinity;
  for (const planet of state.planets) {
    if (planet.surveyed) continue;
    const d = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y);
    if (d < bestD) {
      bestD = d;
      best = planet;
    }
  }
  if (best) return { x: best.x, y: best.y, hover: best.radius + SURVEY.radius - 12 };
  return { x: HOME.x, y: HOME.y, hover: HOME.radius - 20 };
}

/** One steering command for the autopilot: turn toward the wanted velocity, thrust when lined up. */
function autopilot(state) {
  const ship = state.ship;
  const target = nextTarget(state);
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  let wantVx = 0;
  let wantVy = 0;
  if (dist > target.hover) {
    const speed = Math.min(230, 40 + dist * 0.9);
    wantVx = (dx / dist) * speed;
    wantVy = (dy / dist) * speed;
  }
  const ex = wantVx - ship.vx;
  const ey = wantVy - ship.vy;
  const err = Math.hypot(ex, ey);
  if (err < 12) return { turn: 0, thrust: false };
  const wantAngle = Math.atan2(ey, ex);
  const diff = wrapAngle(wantAngle - ship.angle);
  return {
    turn: diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0,
    thrust: Math.abs(diff) < 0.8,
  };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best time to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { turn: 0, thrust: false }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  let events = 0;
  for (let i = 0; i < limit / STEP; i += 1) {
    events = world.step(STEP, autopilot(world.state), false);
    if (events & (EVENT_WIN | EVENT_LOST)) break;
  }
  const won = world.state.status === 'won';
  if (name === 'end') return { screen: won ? SCREEN_END : SCREEN_PLAY, best: won ? world.state.winSeconds : 0 };
  return { screen: world.state.status === 'lost' ? SCREEN_END : SCREEN_PLAY, best: 0 };
}

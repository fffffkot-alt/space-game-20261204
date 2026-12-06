// The world: one survey ship, five worlds to chart, a home station to return to, and the
// drifting rocks between them. Pure simulation — no drawing, no input — stepped in fixed
// 1/60 s slices so a screenshot staged from it is exactly what a short game really looks like.
import { ASTEROIDS, FIELD, HOME, PLANETS, SHIP, SURVEY } from './config.js';

export const EVENT_SURVEY = 1;
export const EVENT_WIN = 2;
export const EVENT_LOST = 4;
export const EVENT_HIT = 8;
export const EVENT_REFUEL = 16;

/** A steering command for one step: turn -1/0/1, thrust true/false. */
export function emptyInput() {
  return { turn: 0, thrust: false };
}

function makeAsteroids(random) {
  const rocks = [];
  for (let i = 0; i < ASTEROIDS.count; i += 1) {
    let x = 0;
    let y = 0;
    // Keep the lanes near home and near each world clear of rocks at spawn.
    for (let tries = 0; tries < 40; tries += 1) {
      x = 90 + random() * (FIELD.width - 180);
      y = 70 + random() * (FIELD.height - 140);
      const nearHome = Math.hypot(x - HOME.x, y - HOME.y) < 150;
      const nearPlanet = PLANETS.some((p) => Math.hypot(x - p.x, y - p.y) < p.radius + 90);
      if (!nearHome && !nearPlanet) break;
    }
    const angle = random() * Math.PI * 2;
    const speed = 6 + random() * (ASTEROIDS.maxSpeed - 6);
    rocks.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: ASTEROIDS.minRadius + random() * (ASTEROIDS.maxRadius - ASTEROIDS.minRadius),
      spin: (random() - 0.5) * 1.2,
      rot: random() * Math.PI * 2,
      seed: random(),
    });
  }
  return rocks;
}

export function createWorld(random) {
  const state = {
    time: 0,
    status: 'playing', // 'playing' | 'won' | 'lost'
    ship: {
      x: HOME.x + 70, y: HOME.y + 30, vx: 0, vy: 0,
      angle: -Math.PI / 2, fuel: SHIP.fuelMax, hull: SHIP.hullMax, thrusting: false,
    },
    planets: PLANETS.map((p) => ({ ...p, surveyed: false, progress: 0 })),
    asteroids: makeAsteroids(random),
    salvage: 0,
    surveyedCount: 0,
    log: ['Launched from Hearthgate Station. Chart all five worlds, then come home.'],
    selectedId: null,
    target: null, // {x, y} set by a mouse click: the ship flies there on its own
    invulnerable: 0,
    winSeconds: 0,
  };

  function log(message) {
    state.log.push(message);
    if (state.log.length > 40) state.log.shift();
  }

  function reset() {
    const fresh = createWorld(random);
    // Rebuild in place so every reference to `state` stays valid; copy the fresh state's
    // own fields, not the wrapper object.
    Object.assign(state, fresh.state);
    state.log = ['Launched from Hearthgate Station. Chart all five worlds, then come home.'];
  }

  function step(dt, input, ambient) {
    if (state.status !== 'playing') {
      // A finished chart keeps drifting gently behind the end screen.
      for (const rock of state.asteroids) {
        rock.x += rock.vx * dt;
        rock.y += rock.vy * dt;
        rock.rot += rock.spin * dt;
        if (rock.x < -30) rock.x = FIELD.width + 30;
        if (rock.x > FIELD.width + 30) rock.x = -30;
        if (rock.y < -30) rock.y = FIELD.height + 30;
        if (rock.y > FIELD.height + 30) rock.y = -30;
      }
      state.time += dt;
      return 0;
    }
    const ship = state.ship;
    state.time += dt;
    if (state.invulnerable > 0) state.invulnerable -= dt;

    // Steering: turn, then thrust along the nose. Fuel pays for thrust and for staying alive.
    ship.angle += input.turn * SHIP.turn * dt;
    ship.thrusting = false;
    if (input.thrust && ship.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.thrustDrain * dt);
      ship.thrusting = true;
    }
    ship.fuel = Math.max(0, ship.fuel - SHIP.idleDrain * dt);
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // The chart has edges: bounce softly off them rather than leaving the map.
    if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > FIELD.width - SHIP.radius) { ship.x = FIELD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > FIELD.height - SHIP.radius) { ship.y = FIELD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }

    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      if (rock.x < -30) rock.x = FIELD.width + 30;
      if (rock.x > FIELD.width + 30) rock.x = -30;
      if (rock.y < -30) rock.y = FIELD.height + 30;
      if (rock.y > FIELD.height + 30) rock.y = -30;
    }

    let events = 0;

    // Rocks: a bump costs hull and shoves the ship away; a short grace period follows.
    if (state.invulnerable <= 0) {
      for (const rock of state.asteroids) {
        const d = Math.hypot(ship.x - rock.x, ship.y - rock.y);
        if (d < ship.radius + rock.radius) {
          const nx = (ship.x - rock.x) / (d || 1);
          const ny = (ship.y - rock.y) / (d || 1);
          ship.vx = nx * 180;
          ship.vy = ny * 180;
          ship.hull = Math.max(0, ship.hull - ASTEROIDS.hitDamage);
          state.invulnerable = 1.5;
          log(`Hull struck by a drifting rock. Hull ${Math.round(ship.hull)}%.`);
          events |= EVENT_HIT;
          break;
        }
      }
    }
    if (ship.hull <= 0) {
      state.status = 'lost';
      log('The survey ship broke apart among the rocks.');
      return events | EVENT_LOST;
    }

    // Surveying: hold close to an uncharted world and its story is recorded.
    for (const planet of state.planets) {
      const d = Math.hypot(ship.x - planet.x, ship.y - planet.y);
      if (!planet.surveyed && d < planet.radius + SURVEY.radius) {
        planet.progress += dt / SURVEY.seconds;
        if (planet.progress >= 1) {
          planet.surveyed = true;
          planet.progress = 0;
          state.surveyedCount += 1;
          ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SURVEY.fuelReward);
          state.salvage += SURVEY.salvageReward;
          log(`${planet.name} charted. ${planet.find}`);
          events |= EVENT_SURVEY;
        }
      } else if (!planet.surveyed) {
        planet.progress = Math.max(0, planet.progress - dt / SURVEY.seconds);
      }
    }

    // Home: full refuel, and the win once every world is charted.
    const homeD = Math.hypot(ship.x - HOME.x, ship.y - HOME.y);
    if (homeD < HOME.radius) {
      if (ship.fuel < 70) {
        ship.fuel = SHIP.fuelMax;
        log('Docked at Hearthgate Station. Tanks full.');
        events |= EVENT_REFUEL;
      } else {
        ship.fuel = SHIP.fuelMax;
      }
      if (state.surveyedCount >= state.planets.length) {
        state.status = 'won';
        state.winSeconds = state.time;
        log(`Chart complete — all five worlds, and home again. ${Math.round(state.time)}s, ${state.salvage} salvage.`);
        return events | EVENT_WIN;
      }
    }
    void ambient;
    return events;
  }

  return { state, reset, step, log };
}

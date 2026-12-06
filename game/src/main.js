// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and end (chart complete, or ship lost).
//
// ?seed=N fixes the sky. ?shot=start|play|end (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_LOST, EVENT_REFUEL, EVENT_SURVEY, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_END, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, createRandom(seed + 101));
const audio = createAudio();

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      // Let an embedding page (a screenshot harness) know the scene is painted.
      try { window.parent.postMessage('starlight-shot-ready', '*'); } catch { /* embedded nowhere */ }
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.toLogical);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each survey.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    input.clearCourse();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Chart all five worlds, then return home.');
  }

  function endGame() {
    screen = SCREEN_END;
    if (world.state.status === 'won') {
      if (best === 0 || world.state.winSeconds < best) {
        best = world.state.winSeconds;
        saveBest(best);
      }
      audio.win();
      announce(`Chart complete in ${Math.round(world.state.winSeconds)} seconds.`);
    } else {
      audio.lost();
      announce('Ship lost.');
    }
  }

  /** Steer toward a clicked course target, or fly on the keys. Returns one step's command. */
  function steer() {
    const keys = input.keys();
    const course = input.course();
    if (course && !keys.thrust && keys.turn === 0) {
      const ship = world.state.ship;
      const dx = course.x - ship.x;
      const dy = course.y - ship.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 24) {
        input.clearCourse();
        world.state.target = null;
        return { turn: 0, thrust: false };
      }
      world.state.target = course;
      // Desired velocity toward the target, capped so the ship can stop there.
      const speed = Math.min(230, 40 + dist * 0.9);
      const wantVx = (dx / dist) * speed;
      const wantVy = (dy / dist) * speed;
      const ex = wantVx - ship.vx;
      const ey = wantVy - ship.vy;
      if (Math.hypot(ex, ey) < 12) return { turn: 0, thrust: false };
      const wantAngle = Math.atan2(ey, ex);
      let diff = wantAngle - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      return {
        turn: diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0,
        thrust: Math.abs(diff) < 0.8,
      };
    }
    world.state.target = null;
    // Down/S brakes: thrust backwards against the current velocity.
    if (keys.brake && !keys.thrust) {
      const ship = world.state.ship;
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed < 8) return { turn: keys.turn, thrust: false };
      const wantAngle = Math.atan2(-ship.vy, -ship.vx);
      let diff = wantAngle - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      return {
        turn: diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0,
        thrust: Math.abs(diff) < 0.8,
      };
    }
    return { turn: keys.turn, thrust: keys.thrust };
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      announce(audio.toggleMute() ? 'Sound muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_END)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    // A click during play selects a world (or sets a course); a click never pauses.
    const click = input.takeClick();
    if (click && screen === SCREEN_PLAY) {
      const hit = world.state.planets.find((p) => Math.hypot(click.x - p.x, click.y - p.y) < p.radius + 18);
      if (hit) {
        world.state.selectedId = hit.id;
        announce(`${hit.name}. ${hit.blurb}`);
      } else {
        world.state.selectedId = null;
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { turn: 0, thrust: false }, true);
      return;
    }
    const events = world.step(STEP, steer(), false);
    if (events & EVENT_SURVEY) {
      audio.survey();
      announce(world.state.log[world.state.log.length - 1]);
    }
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_REFUEL) audio.refuel();
    if (events & (EVENT_WIN | EVENT_LOST)) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starlight Salvage. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// The painter: a seeded nebula-and-starfield backdrop drawn once, then every frame the
// chart itself — home station, five worlds, drifting rocks, the ship — and the HUD: fuel and
// hull, salvage and beacons, the discovery log, and the selected world's story. The logical
// chart is always 1280x720; the canvas scales it to the window with letterboxing.
import { FIELD, HOME, PALETTE, FONT } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_END = 'end';

function hash(n) {
  let h = n * 2654435761;
  h ^= h >>> 13;
  h = Math.imul(h, 1597334677);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function createRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  // --- the sky, painted once from the seed ---
  const sky = document.createElement('canvas');
  sky.width = FIELD.width;
  sky.height = FIELD.height;
  {
    const s = sky.getContext('2d');
    const base = s.createLinearGradient(0, 0, 0, FIELD.height);
    base.addColorStop(0, '#070b1a');
    base.addColorStop(0.55, '#05070f');
    base.addColorStop(1, '#0a0616');
    s.fillStyle = base;
    s.fillRect(0, 0, FIELD.width, FIELD.height);
    const nebulae = [
      [220, 160, 340, '90, 60, 160'], [1020, 120, 300, '20, 90, 110'],
      [1080, 600, 320, '140, 60, 40'], [300, 620, 280, '40, 70, 130'],
      [640, 360, 420, '60, 40, 110'],
    ];
    for (const [x, y, r, rgb] of nebulae) {
      const g = s.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${rgb}, 0.28)`);
      g.addColorStop(1, `rgba(${rgb}, 0)`);
      s.fillStyle = g;
      s.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 320; i += 1) {
      const x = random() * FIELD.width;
      const y = random() * FIELD.height;
      const r = random() < 0.06 ? 1.8 : random() < 0.3 ? 1.1 : 0.6;
      const a = 0.35 + random() * 0.65;
      s.fillStyle = `rgba(255,255,255,${a})`;
      s.beginPath();
      s.arc(x, y, r, 0, Math.PI * 2);
      s.fill();
      if (r > 1.5) {
        s.strokeStyle = `rgba(255,255,255,${a * 0.5})`;
        s.beginPath();
        s.moveTo(x - 5, y); s.lineTo(x + 5, y);
        s.moveTo(x, y - 5); s.lineTo(x, y + 5);
        s.stroke();
      }
    }
  }

  function fit() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    const w = Math.floor(FIELD.width * scale);
    const h = Math.floor(FIELD.height * scale);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    canvas.style.left = `${Math.floor((window.innerWidth - w) / 2)}px`;
    canvas.style.top = `${Math.floor((window.innerHeight - h) / 2)}px`;
  }
  window.addEventListener('resize', fit);
  fit();

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * FIELD.width,
      y: ((clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  function text(str, x, y, size, color, align = 'left', weight = '') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
  }

  function bar(x, y, w, h, frac, color, label) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(4, w * Math.min(1, Math.max(0, frac))), h, 4);
    ctx.fill();
    text(label, x, y - 5, 11, PALETTE.muted);
  }

  function drawPlanet(planet, time) {
    const { x, y, radius: r } = planet;
    // Glow halo.
    const glow = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.1);
    glow.addColorStop(0, planet.glow + '33');
    glow.addColorStop(1, planet.glow + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.1, 0, Math.PI * 2);
    ctx.fill();
    // Body: lit from the upper left.
    const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    body.addColorStop(0, planet.color);
    body.addColorStop(0.75, planet.color);
    body.addColorStop(1, planet.dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    // Surface detail, fixed per world so it never shimmers.
    if (planet.kind === 'crater' || planet.kind === 'ice') {
      for (let i = 0; i < 9; i += 1) {
        const a = hash(planet.x + i * 7) * Math.PI * 2;
        const d = hash(planet.y + i * 13) * r * 0.62;
        const cr = 2 + hash(i * 31 + planet.x) * r * 0.16;
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, cr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (planet.kind === 'lava') {
      ctx.strokeStyle = 'rgba(255, 190, 90, 0.75)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const yy = y - r * 0.4 + i * r * 0.4;
        ctx.beginPath();
        ctx.moveTo(x - r * 0.7, yy);
        ctx.bezierCurveTo(x - r * 0.2, yy + 8, x + r * 0.2, yy - 8, x + r * 0.7, yy);
        ctx.stroke();
      }
    }
    if (planet.kind === 'ocean') {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(x, y - r * 0.15, r * 0.75, r * 0.22, -0.3, 0.4, 2.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.35, r * 0.55, r * 0.16, 0.25, 0.6, 2.6);
      ctx.stroke();
    }
    if (planet.kind === 'ringed') {
      ctx.strokeStyle = 'rgba(220, 200, 255, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.7, r * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(220, 200, 255, 0.25)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.7, r * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Survey ring: dashed while uncharted, gold and solid once charted.
    if (!planet.surveyed) {
      ctx.strokeStyle = 'rgba(242, 201, 76, 0.55)';
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r + 14, time * 0.15, time * 0.15 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (planet.progress > 0) {
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(x, y, r + 14, -Math.PI / 2, -Math.PI / 2 + planet.progress * Math.PI * 2);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r + 14, 0, Math.PI * 2);
      ctx.stroke();
      text('✓', x + r + 16, y - r - 8, 18, PALETTE.gold, 'center', 'bold');
    }
    // Name label.
    text(planet.name, x, y + r + 30, 13, PALETTE.text, 'center', '600');
    if (!planet.surveyed) text('uncharted', x, y + r + 46, 11, PALETTE.muted, 'center');
  }

  function drawHome(state, time) {
    const { x, y, radius: r } = HOME;
    const pulse = 0.5 + 0.2 * Math.sin(time * 1.5);
    const glow = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 1.6);
    glow.addColorStop(0, `rgba(127, 232, 216, ${0.22 * pulse + 0.1})`);
    glow.addColorStop(1, 'rgba(127, 232, 216, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7fe8d8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(127, 232, 216, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 48, time * 0.2, time * 0.2 + Math.PI * 1.4);
    ctx.stroke();
    ctx.fillStyle = '#c9fff4';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    // Docking arms.
    ctx.strokeStyle = '#5fae9f';
    ctx.lineWidth = 4;
    for (const a of [0.6, 2.2, 3.8, 5.4]) {
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 34, y + Math.sin(a) * 34);
      ctx.lineTo(x + Math.cos(a) * 56, y + Math.sin(a) * 56);
      ctx.stroke();
    }
    text('HEARTHGATE STATION', x, y + 78, 12, PALETTE.accent, 'center', '600');
    text(state.surveyedCount >= state.planets.length ? 'return here to finish' : 'home — refuel here', x, y + 94, 11, PALETTE.muted, 'center');
    if (state.surveyedCount >= state.planets.length) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, time * 0.3, time * 0.3 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawShip(state, time) {
    const ship = state.ship;
    const blink = state.invulnerable > 0 && Math.floor(time * 10) % 2 === 0;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting && !blink) {
      const fl = 16 + Math.sin(time * 40) * 5;
      const flame = ctx.createLinearGradient(-10, 0, -10 - fl, 0);
      flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
      flame.addColorStop(0.5, 'rgba(255, 130, 60, 0.8)');
      flame.addColorStop(1, 'rgba(255, 130, 60, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-10, -5);
      ctx.lineTo(-10 - fl, 0);
      ctx.lineTo(-10, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = blink ? 0.35 : 1;
    // Hull: a slim survey dart.
    const hull = ctx.createLinearGradient(-14, 0, 16, 0);
    hull.addColorStop(0, '#8fa8c8');
    hull.addColorStop(0.6, '#e8f0fa');
    hull.addColorStop(1, '#c8d8ea');
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -9);
    ctx.lineTo(-14, -4);
    ctx.lineTo(-14, 4);
    ctx.lineTo(-10, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2fa8a0';
    ctx.beginPath();
    ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Course line to the clicked target.
    if (state.target) {
      ctx.strokeStyle = 'rgba(127, 232, 216, 0.6)';
      ctx.setLineDash([4, 7]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(state.target.x, state.target.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = PALETTE.accent;
      ctx.beginPath();
      ctx.arc(state.target.x, state.target.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawAsteroids(state) {
    for (const rock of state.asteroids) {
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.rot);
      ctx.fillStyle = '#6d6a66';
      ctx.strokeStyle = '#8d8880';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const rr = rock.radius * (0.78 + hash(rock.seed * 100 + i) * 0.4);
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawHud(state, screen) {
    // Top bar.
    panel(10, 8, FIELD.width - 20, 52);
    text('STARLIGHT SALVAGE', 24, 40, 17, PALETTE.text, 'left', '700');
    bar(240, 30, 170, 10, state.ship.fuel / 100, PALETTE.fuel, `FUEL ${Math.round(state.ship.fuel)}%`);
    bar(440, 30, 130, 10, state.ship.hull / 100, PALETTE.hull, `HULL ${Math.round(state.ship.hull)}%`);
    text(`SALVAGE  ${state.salvage}`, 620, 40, 14, PALETTE.gold, 'left', '600');
    text(`BEACONS  ${state.surveyedCount} / ${state.planets.length}`, 770, 40, 14, PALETTE.text, 'left', '600');
    const mm = String(Math.floor(state.time / 60)).padStart(2, '0');
    const ss = String(Math.floor(state.time % 60)).padStart(2, '0');
    text(`${mm}:${ss}`, 960, 40, 14, PALETTE.muted, 'left');
    text(screen === SCREEN_PLAY ? 'M mute · P pause' : '', 1060, 40, 12, PALETTE.muted, 'left');

    // Discovery log, bottom left: the latest entries, laid out line by line so nothing
    // ever spills past the panel.
    panel(10, FIELD.height - 148, 380, 138);
    text('DISCOVERY LOG', 24, FIELD.height - 122, 12, PALETTE.accent, 'left', '700');
    {
      const lines = [];
      for (const entry of state.log.slice(-2)) {
        for (const line of wrapLines(entry, 352, 12)) lines.push(line);
        lines.push(''); // a breath between entries
      }
      let yy = FIELD.height - 100;
      for (const line of lines) {
        if (yy > FIELD.height - 24) break;
        if (line) {
          ctx.fillStyle = PALETTE.text;
          ctx.font = `12px ${FONT}`;
          ctx.textAlign = 'left';
          ctx.fillText(line, 24, yy);
        }
        yy += 16;
      }
    }

    // Side panel: the selected world's story, or the objective.
    const selected = state.planets.find((p) => p.id === state.selectedId) ?? null;
    panel(FIELD.width - 268, 72, 258, 168);
    if (selected) {
      text(selected.name.toUpperCase(), FIELD.width - 254, 100, 14, selected.glow, 'left', '700');
      text(selected.surveyed ? '✓ CHARTED' : 'UNCHARTED — fly close to survey', FIELD.width - 254, 120, 11, selected.surveyed ? PALETTE.gold : PALETTE.muted, 'left');
      wrapText(selected.blurb, FIELD.width - 254, 142, 230, 12, PALETTE.text);
      wrapText(selected.surveyed ? selected.find : 'Hold inside the dashed ring to record it.', FIELD.width - 254, 196, 230, 12, PALETTE.muted);
    } else {
      text('THE CHART', FIELD.width - 254, 100, 14, PALETTE.text, 'left', '700');
      wrapText('Chart all five worlds, then return to Hearthgate Station.', FIELD.width - 254, 124, 230, 12, PALETTE.text);
      wrapText('Click a world to read about it. Click empty space to set a course.', FIELD.width - 254, 168, 230, 12, PALETTE.muted);
      wrapText('WASD / arrows fly. Hold ↑ to thrust.', FIELD.width - 254, 212, 230, 12, PALETTE.muted);
    }
  }

  function wrapLines(str, maxWidth, size) {
    ctx.font = `${size}px ${FONT}`;
    const words = str.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function wrapText(str, x, y, maxWidth, size, color) {
    ctx.fillStyle = color;
    ctx.font = `${size}px ${FONT}`;
    ctx.textAlign = 'left';
    const lines = wrapLines(str, maxWidth, size);
    lines.forEach((line, i) => ctx.fillText(line, x, y + i * (size + 5)));
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(3, 5, 12, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(FIELD.width / 2 - 330, 150, 660, 340);
    text(title, FIELD.width / 2, 225, 44, accent, 'center', '800');
    let y = 275;
    for (const line of lines) {
      text(line, FIELD.width / 2, y, 16, PALETTE.text, 'center');
      y += 30;
    }
  }

  function draw(state, screen, best) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    ctx.drawImage(sky, 0, 0);
    // Faint chart grid.
    ctx.strokeStyle = 'rgba(120, 150, 200, 0.07)';
    ctx.lineWidth = 1;
    for (let x = 160; x < FIELD.width; x += 160) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, FIELD.height); ctx.stroke();
    }
    for (let y = 120; y < FIELD.height; y += 120) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(FIELD.width, y); ctx.stroke();
    }
    drawHome(state, state.time);
    for (const planet of state.planets) drawPlanet(planet, state.time);
    drawAsteroids(state);
    drawShip(state, state.time);
    drawHud(state, screen);

    if (screen === SCREEN_TITLE) {
      overlay('STARLIGHT SALVAGE', [
        'A survey ship, five uncharted worlds, and the long way home.',
        'Fly with WASD or the arrow keys — hold ↑ to thrust.',
        'Click a world to read its story. Click empty space to set a course.',
        'Hold close to a world to chart it. Mind your fuel: charting refuels you.',
        '',
        'Press Space or click to launch.',
      ], '#eef3fa');
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['The chart waits. Press P or click to keep flying.'], PALETTE.accent);
    } else if (screen === SCREEN_END) {
      if (state.status === 'won') {
        const lines = [
          `All five worlds charted in ${Math.round(state.winSeconds)} seconds.`,
          `${state.salvage} salvage recovered. The long way home is done.`,
          best ? `Best chart: ${Math.round(best)}s.` : '',
          '',
          'Press Space or click to fly again.',
        ];
        overlay('THE LONG WAY HOME', lines, PALETTE.gold);
      } else {
        overlay('SHIP LOST', [
          'The survey ship broke apart among the rocks.',
          `${state.surveyedCount} of ${state.planets.length} worlds were charted.`,
          '',
          'Press Space or click to try again.',
        ], PALETTE.danger);
      }
    }
  }

  return { draw, toLogical };
}

# Starlight Salvage

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/fffffkot-alt/space-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/fffffkot-alt/space-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original space exploration game, entered in make.fun's
**best-space-exploration-game-20261204-1200** competition.

## The game

You are the pilot of a lone survey ship, launched from **Hearthgate Station** into a
star chart of five uncharted worlds: the lava world **Emberfall**, the endless ocean of
**Tideglass**, cratered **Cinder Hollow**, ringed violet giant **Veyl Bloom**, and the
glowing ice world **Pale Lantern**. Each world has its own colour, terrain and story.

- **Fly** with WASD or the arrow keys — hold ↑ / W to thrust, ← / → to turn, ↓ / S to brake.
- **Click** a world to read its story; **click empty space** to set a course the ship
  flies on its own.
- **Survey** a world by holding inside its dashed ring until the chart records it.
  Surveying refuels your tanks and recovers salvage.
- **Mind your fuel** — thrusting burns it, and drifting rocks cost hull. Dock at
  Hearthgate to refuel.
- **Win** by charting all five worlds and returning home.

The HUD shows fuel, hull, salvage, beacons charted (n / 5), elapsed time, and the
discovery log of everything found. Title, play, pause and end screens; WebAudio bleeps
generated in code (M mutes); no network requests, no external files.

## Play it

Serve `game/` with any static server and open `index.html` in desktop Chrome:

```sh
node serve.ts   # http://localhost:8080
```

Screenshots are staged deterministically from the game's own code:

- `?shot=start&seed=1` — title screen over the live chart
- `?shot=play&seed=1` — mid-flight, mid-survey
- `?shot=end&seed=1` — the completed chart, home again

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored `vendor/makefun-game.ts` library.

## License

MIT — see [LICENSE](LICENSE).

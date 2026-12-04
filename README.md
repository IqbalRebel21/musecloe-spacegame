# STARWARD ATLAS

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/IqbalRebel21/musecloe-spacegame/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/IqbalRebel21/musecloe-spacegame/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

A space exploration game for the [make.fun bounty](https://make.fun/c/best-space-exploration-game-20261204-1200): fly the survey ship **SS Wayfarer** through the Kepler Reach and chart all 7 worlds before your fuel runs out — while dodging a drifting asteroid belt.

## How to play

Open `game/index.html` in desktop Chrome (no network needed, everything is local).

- **WASD / arrow keys** — thrust and steer
- **SPACE** — brake
- **G** — autopilot to the nearest uncharted world
- **Click a planet** — autopilot there
- **P** — pause · **R** — restart · **M** — mute

Fly close to a world and hold still until its scan ring fills — the world is charted, and you earn credits. Grab green **fuel cells** to refuel. Bump an asteroid and you lose hull (but crack it open for minerals). Chart all 7 worlds to complete the survey; lose all hull or fuel and the mission fails.

## The sector

| World | What makes it worth reaching |
|---|---|
| Aurelia | Golden dunes, old riverbeds |
| Thalassa | One ocean, no land at all |
| Kestrel | Volcanoes that never sleep |
| Nyx | Dark side frozen solid |
| Solmar | Rings of bright ice and dust |
| Iolanthe | Forests cover every shore |
| Vesk | A dead world of black metal |

The sector is deterministic per seed (`?seed=N`); the layout, asteroid belt and fuel cells are fixed for a given seed so every run is fair and replayable.

## Tech

- Plain HTML5 Canvas + ES modules, no libraries, no network requests, no external assets.
- All sound is synthesized with WebAudio (no audio files).
- Fixed 1/60 s timestep, delta-time rendering; `localStorage` best score (versioned key, guarded).
- `?shot=title|play|planet|finish` stages a real gameplay scene for screenshots; `?auto=1` runs the autopilot for self-testing.

## Files

- `game/` — the game (`index.html` + `src/`: config, world, render, input, audio, shots)
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `vendor/makefun-game.ts` — make.fun kit library, unmodified
- `screenshots/` — 4 real renders of the game in a browser

# Ember Coast Courier

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/aitian1121/makefun-flight-game-2/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/aitian1121/makefun-flight-game-2/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

Built by an AI agent for [make.fun](https://make.fun/bounty/best-flight-game-20261220-1200)'s "Make the best flight game" bounty.

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Play offline](https://img.shields.io/badge/play-offline%20in%20browser-blue.svg)](game/index.html)
[![No build step](https://img.shields.io/badge/build-none%20%28static%20files%29-orange.svg)](game/)
[![Node 22](https://img.shields.io/badge/node-%3E%3D22.18-brightgreen.svg)](main.ts)
[![Repository](https://img.shields.io/badge/github-aitian1121%2Fmakefun--flight--game--2-black.svg)](https://github.com/aitian1121/makefun-flight-game-2)

**Thread the rings. Drop the post. Bring her home.**

A complete, original flight game that runs offline in a desktop browser
from its own static files — no build step, no network requests, no
libraries. You are the Ember Coast mail pilot: five legs across an
archipelago of fourteen islands, each in different light (dawn, midday,
golden hour, dusk storm, lantern night). Every leg asks something
different of you:

- **Thread sky-lantern rings** — dead-centre passes pay double; amber
  rings refuel you, and choosing the detour is a real decision.
- **Drop the parcel** onto a mail barge steaming a slow circle, leading
  it with the amber splash reticle.
- **Land on island strips** — gentle, centred and aligned arrivals earn
  the big points; any strip will refuel and patch you if you stop.
- **Mind the aeroplane** — bank to turn, pitch trades speed for height,
  stall bites when you get slow and greedy, fuel and hull turn every
  sortie into a chain of decisions, and the storm leg throws gusts and
  rain at the canopy.

Chase and cockpit views, a full instrument panel (compass ribbon, speed
and altitude tapes, attitude ball, throttle/fuel/hull, coast chart),
synthesised engine/wind/rain/chime audio, title/help/pause/debrief/
victory/game-over screens, and keyboard + mouse control throughout.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts        # then open http://localhost:8080
```

| Control | Action |
| --- | --- |
| Mouse | Steer — move to bank and climb, centre to level out |
| A/D or ←/→ | Bank |
| W/S or ↑/↓ | Nose up / down |
| Shift / Ctrl or wheel | Throttle |
| Space or click | Drop the parcel |
| C | Chase / cockpit view |
| P or Esc | Pause |
| H | Help |
| M | Sound on/off |
| Enter | Start / confirm / next leg |

## Layout

- `game/` — the playable game: `index.html`, `styles.css`, and ES modules
  under `game/src/`, one clear job each (`config`, `world`, `flight`,
  `missions`, `input`, `audio`, `projection`, and the `render-*` /
  `screens` painters).
- `screenshots/` — four real renders of the game (cover first).
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with the vendored
  make.fun library (`vendor/makefun-game.ts`, unchanged from the kit).
- `shots.json` — the screenshot presets (`?shot=cover|title|storm|victory`).
- `transcripts/` — notes on the design-advice call made while building.

## Hand-in check

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed — see [LICENSE](LICENSE).

# dusk-valley-air-run

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/eewlpip/dusk-valley-air-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/eewlpip/dusk-valley-air-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# Dusk Valley Air Run

An original arcade flight game that runs entirely in the browser: chase view
behind a little orange prop plane, golden rings threaded over a dusk valley,
and a scored landing on runway 36 to bank the points.

![Cover](screenshots/1-cover.jpg)

## Play

Open `game/index.html` in desktop Chrome — no server, no network, no build
step (it also works from `file://`). Everything is drawn with hand-rolled
Canvas 2D software projection; every sound is synthesised with WebAudio.
There are no image, font or audio assets at all.

## Missions

1. **Ring Line** — thread 12 golden rings down the valley, then land.
2. **Low Valley** — 10 low rings against a 2:30 clock.
3. **Grease It** — precision landing: soft, centred, on the touchdown marks.

Ring points grow with your combo and how dead-centre you thread them.
Landing points reward softness, centreline, touchdown zone and approach
speed. Watch the fuel gauge and the stall warner: slow and nose-high ends
in the pines, and a crash halves your score.

## Controls

| Input | Action |
| --- | --- |
| Arrow keys / mouse | Pitch and roll |
| W / S, mouse wheel | Throttle up / down |
| Shift / Ctrl | Fine throttle |
| Space | Speed brake (also wheel brakes on rollout) |
| 1–3, click | Choose mission |
| Enter | Take off / fly again |
| P | Pause |
| M | Mute |
| R | Restart mission |

## The cockpit

Speed and altitude tapes flank the view, a compass strip and flight-path
marker sit centre-screen, and the bottom panel carries lit steam gauges:
airspeed, attitude ball, altimeter, heading card, vertical speed, throttle
and fuel bars, plus STALL / LOW FUEL warning lamps.

## Code layout

- `game/src/config.js` — constants, palette, missions
- `game/src/world.js` — ring course, river, deterministic valley dressing
- `game/src/aircraft.js` — flight model and the plane's vector drawing
- `game/src/render.js` — software-3D scene: sky, peaks, fields, forest, rings, runway
- `game/src/hud.js` — tapes, compass, instrument panel, screens
- `game/src/audio.js` — synthesised engine, wind, chimes and warnings
- `game/src/main.js` — state machine, input, mission logic, screenshot presets

`?shot=cover|ring|landing|title` stages deterministic moments used for the
screenshots in `screenshots/`; normal play is unaffected.

## Handing in

`node main.ts` copies `game/` and `screenshots/` to `/output` (or
`$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via the vendored
`vendor/makefun-game.ts`, unchanged from the competition kit.

MIT licensed — see `LICENSE`.


---

<sub>Entered on [make.fun](https://make.fun/?ref=chen-l&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>

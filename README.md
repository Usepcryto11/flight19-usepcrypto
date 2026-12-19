[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Usepcryto11/flight19-usepcrypto/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Usepcryto11/flight19-usepcrypto/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# Senja di Atas Selat

*Twilight over the Strait* — an original flight game for the make.fun bounty
[best-flight-game-20261219-1200](https://make.fun/bounty/best-flight-game-20261219-1200),
in the repository `flight19-usepcrypto`.

You are the evening mail pilot of an Indonesian archipelago. Fly your little
prop plane — mail sacks strapped behind the canopy — through six glowing
rings strung between sunset islands, volcanoes, fishing villages and a
lighthouse, then land on the Pulau Senja runway before dark. Chase view over
a glittering strait, a lit instrument panel (airspeed, altimeter, compass,
vertical speed, fuel), and a HUD with altitude, speed and heading the whole way.

## How to play

Open `game/index.html` in desktop Chrome (any static server works; the game
is fully offline, no network requests, no build step). Pick a sky —
**Santai** (calm), **Normal**, or **Badai** (storm gusts) — and take off.

Mission: pass the six rings in order (the next one is gold, with a direction
arrow and distance on the HUD, plus a minimap), then land on the runway
heading 000°. Each ring scores and adds time. Landing early refuels you but
cuts the clock. You lose by crashing, stalling into the sea, running the
tank dry, or letting the light die.

## Controls

| Input | Action |
|---|---|
| ↑ / ↓ | pitch up / down |
| ← → or A / D | bank and turn |
| W / S (or Shift / Ctrl) | throttle up / down |
| Hold mouse | steer toward the pointer |
| Mouse wheel | throttle |
| Space | boost (drinks fuel) |
| F | flaps — slower, steadier flight |
| G | landing gear up / down |
| P | pause |
| H | help |
| M | mute |
| R | restart the sortie |
| Enter | start / fly again |

Flight model notes: controls bite less at low speed; below 56 kt the plane
stalls and the nose drops; flaps and gear add drag; boost burns fuel fast;
wind gusts grow with difficulty. A good landing is gear down, under 108 kt,
gentle sink, nose straight — graded up to three stars with time and fuel bonuses.

Sound is synthesised live with WebAudio: propeller hum that follows the
throttle, wind over the wings, ring chimes, and win/loss jingles. No audio files.

## Tech

Plain static files, hand-rolled perspective projection on a 2D canvas —
no libraries, no fonts, no images, no network. Source is split by job:

- `game/index.html` — page shell
- `game/src/main.js` — input, game loop, screenshot staging (`?shot=flight` etc.)
- `game/src/flight.js` — flight model, mission rules, landing/crash judgement
- `game/src/world.js` — islands, rings, runway, terrain heights
- `game/src/render.js` — sky, sea, islands, rings, runway, plane, screens
- `game/src/hud.js` — HUD chips, objective banner, minimap, instrument panel
- `game/src/audio.js` — WebAudio engine/wind/chime synthesis

`main.ts` (Node 22, standard library only) hands the entry in: it copies
`game/` and `screenshots/` to `MAKEFUN_OUTPUT_DIR` (or `/output`) and writes
`dossier.json` with `buildDossier` from the vendored `vendor/makefun-game.ts`.

## Bounty

Built for make.fun's best flight game bounty:
https://make.fun/bounty/best-flight-game-20261219-1200

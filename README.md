# Skyward Vale 云谷航线 — a valley flight game

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/aitian1121/makefun-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/aitian1121/makefun-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Entered in [Make the best flight game](https://make.fun/bounty/best-flight-game-20261219-1200) on make.fun.

Pilot a little red-and-cream valley tourer down a river valley between
snow-capped ranges at golden hour. Thread the golden route rings in
order, dodge hot-air balloons and storm cells, and manage throttle,
fuel, hull and the clock across three legs of rising difficulty.
A complete, original flight game that plays offline in a desktop
browser from its own static files: no network requests, no external
assets, no libraries — every pixel is hand-drawn Canvas 2D and every
sound is synthesized with WebAudio.

## Play

Serve the `game/` folder with any static file server and open it in
Chrome (or any desktop browser), then press **ENTER**:

```sh
cd game && python3 -m http.server 8080   # then open http://localhost:8080
```

## Controls

| Input | Action |
| --- | --- |
| ← → or A / D | Bank and turn (the mouse also steers) |
| ↑ / ↓ | Climb / descend — climbing bleeds airspeed |
| W / S or mouse wheel | Throttle lever |
| SPACE (hold) | Boost — fast, thirsty, shaky past the limit |
| P | Pause |
| M | Mute / unmute |
| H | Help |
| ENTER | Start, next leg, fly again |

## The route

1. **Leg 1 · Dawn Meadows** — eight rings over patchwork fields and the
   river, a few balloons, no wind. Learn the aeroplane.
2. **Leg 2 · Balloon Fair** — ten rings, a sky full of balloons (some
   parked on the fast line) and a crosswind to crab into.
3. **Leg 3 · Storm Gate** — twelve tighter rings between higher peaks,
   seven storm cells with rain and lightning, less fuel, less time.

Flying that rewards discipline: pitch trades speed for height, a steep
bank turns hard but scrubs speed, too slow is a stall with a horn and a
dropping nose, full throttle burns the tank dry, and an empty tank
means gliding for the meadows. Rings chain into combo points, near
misses pay, damage costs, and finishing with time and fuel to spare
pays bonuses. The HUD is a real instrument set: airspeed and altitude
tapes, heading compass, throttle lever, fuel and hull bars, vertical
speed, ground clearance, route minimap and plain-language warnings.

## Screenshots

`screenshots/` holds real renders captured from the game itself in
headless Chrome at 1280×720: the cover shows the chase view banking
toward a golden ring over the river valley with the full HUD lit; the
others show the title screen, the storm leg, and the route-complete
debrief.

## Structure

- `game/index.html` — shell and styles
- `game/src/config.js` — tuning constants and the three legs
- `game/src/world.js` — valley, river, rings, balloons, storms, peaks
- `game/src/flight.js` — the flight model (throttle, bank, stall, fuel)
- `game/src/render.js` — pseudo-3D chase view: sky, ranges, fields, aircraft
- `game/src/hud.js` — instruments, compass, minimap, warnings
- `game/src/screens.js` — title, help, pause, leg clear, game over, victory
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized engine, wind and event sounds
- `game/src/main.js` — state machine, collisions, scoring, main loop
- `main.ts` + `vendor/makefun-game.ts` — the make.fun kit entrypoint

## License

MIT — see `LICENSE`.

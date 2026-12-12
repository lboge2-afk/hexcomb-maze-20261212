# Hexcomb — The Honey Route Home

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/lboge2-afk/hexcomb-maze-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/lboge2-afk/hexcomb-maze-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

You are the bee, and home is on the far rim of the comb. **Hexcomb** is a
maze game built on hexagonal honeycomb geometry: six seeded combs grow
from a small warm starter to the great Home Comb, each one timed and
step-counted against par. The whole comb is always in view, the hive
gate glows and pulses at the far rim, a compass points the way, and the
inset comb map fills gold as you explore.

Routes are decisions, not just corridors. Pale **wax walls** can be
melted open with a limited number of charges, turning a long detour
into a shortcut — if you spend them in the right place. **Pollen**
flowers reveal the map around you. **Nectar** drops pay big points,
and chaining drops inside a short combo window multiplies them up
to x5. **Sticky honey** pools make a step count double, patrolling
**wasps** sting for five seconds and knock you back a cell, and from
the second comb on, **cracked cells** crumble away behind you — the
way back is gone, so a wrong turn is a commitment. From the third
comb, **honey currents** carry you one cell along their arrow,
free of step cost but not always where you meant to go. Dead ends
you have already visited dim, so the comb keeps track of where you
have been. Finish a comb to earn one to three stars against par;
stars are saved between visits.

Everything is procedural: canvas art drawn in code, WebAudio bleeps
synthesised per event, no images, no libraries, no network requests.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Any static file
server pointed at `game/` works just as well.

## How to play

- **Q E A D Z C** — walk the six hex directions (each letter sits
  where that direction points); **W/S** and the **arrows** walk too
- **Click** a neighbouring cell to walk there; click through a wax
  wall to melt it
- **Space** — melt the wax wall you are facing (charges are limited)
- **R** restart the comb · **P** pause · **M** mute · **Esc** back to
  the comb list

## Layout

- `game/index.html` — the page; `game/src/` holds the ES modules:
  `hex.js` geometry, `maze.js` seeded comb generation, `levels.js`
  the six combs, `game.js` state and rules, `render.js` board art,
  `hud.js` stat bar, map and compass, `input.js`, `audio.js`, and
  `shots.js` for the deterministic screenshot scenes
- `main.ts` — hands the game in: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json`
- `screenshots/` — four real renders of the game in a browser

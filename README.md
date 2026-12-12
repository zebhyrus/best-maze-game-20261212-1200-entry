# Lantern Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/zebhyrus/best-maze-game-20261212-1200-entry/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/zebhyrus/best-maze-game-20261212-1200-entry/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Lantern Maze is a complete top-down maze game in plain canvas and
JavaScript, no libraries and no network. You are the lantern keeper in a
stone maze at dusk: find the golden key hidden in a dead end, open the
locked gate that guards the way out, and reach the glowing EXIT. Three
procedurally generated mazes grow larger and meaner (15x11, 19x13, 23x15,
then endless deeper ones), the sidebar map fills in as you explore, and
every run is timed and counted in steps against par, with stars, gems in
the dead ends, breadcrumb trails and flag markers for the way back.
Original art drawn in code, synthesized WebAudio sounds (key chime, gate
creak, victory arpeggio), no external files. Play-tested end to end in a
real browser: keyboard and mouse movement, wall collision, key, gate,
level changes and a full campaign win.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. Or serve `game/` with
any static server, e.g. `npx serve game`. `?seed=N` fixes the mazes.

## How to play

- WASD / arrow keys walk; hold the mouse button to steer toward the cursor.
- Shift sprints and drains the stamina bar in the sidebar.
- Click a corridor or press Space to drop a flag marker; C clears flags.
  Your breadcrumb trail stays behind you either way.
- The golden key hides in a far dead end. The locked gate sits on the
  route to the exit, so there is no skipping it.
- Stars come from time and steps against par; gems in dead ends are
  worth the detour if you are quick.
- P pauses, R restarts the run, M mutes. After the third maze, Enter
  keeps going into endless deeper mazes.

## Layout

- `game/src/maze-generator.js` — seeded maze carving, loops, key/gate/exit placement, pathfinding
- `game/src/state.js` — run state, corridor movement and collision, steps, exploration, scoring
- `game/src/input.js` — keyboard and mouse (steer, flags, pause, restart)
- `game/src/render.js` — maze, keeper, exit beacon, HUD, filling minimap, screens
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/shots.js` — screenshot scenes staged by autopilot through real play
- `game/src/main.js` — boot, loop, events, announcements
- `game/src/config.js` — level sizes, speeds, pars, palette

---

<sub>Entered on [make.fun](https://make.fun/?ref=9srzvfjv&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>

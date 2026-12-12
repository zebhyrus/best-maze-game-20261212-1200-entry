// Screenshot scenes. Each scene is real play: an autopilot walks the true
// solution path through the same updateRun simulation a human drives with
// keys, picking up the key, opening the gate and reaching exits for real.
// Nothing is pasted or posed; the timer, steps, explored map and trail in
// every shot are whatever that walk actually produced.

import { findPath } from './maze-generator.js';
import { updateRun, dropMarker, startLevel } from './state.js';

const DT = 1 / 60;

// Walk toward a cell along the shortest open route. Stops early when
// stopWhen(run) says so, or after maxSeconds of simulated walking.
export function walkToward(run, target, options) {
  const opts = options || {};
  const maxSteps = Math.floor((opts.maxSeconds || 120) / DT);
  let path = null;
  let waypoint = 0;
  let stuckFor = 0;
  let lastX = run.player.x;
  let lastY = run.player.y;
  for (let i = 0; i < maxSteps; i++) {
    if (run.phase !== 'playing') break;
    if (opts.stopWhen && opts.stopWhen(run)) break;
    const cell = { x: Math.floor(run.player.x), y: Math.floor(run.player.y) };
    if (!path || waypoint >= path.length) {
      // The gate seals the route only until the key is in hand; after that
      // the honest route goes through it and updateRun opens it on arrival.
      const sealed = !run.maze.door.open && !run.hasKey ? run.maze.door : null;
      path = findPath(run.maze, cell, target, sealed);
      waypoint = path && path.length > 1 ? 1 : 0;
      if (!path) break;
    }
    const goal = path[waypoint];
    const gx = goal.x + 0.5;
    const gy = goal.y + 0.5;
    const dx = gx - run.player.x;
    const dy = gy - run.player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.16) {
      waypoint++;
      continue;
    }
    // Steer straight at the waypoint centre; axis-separated collision
    // slides the keeper around corners the way a human hand would.
    const input = { dx: dx / dist, dy: dy / dist, sprint: !!opts.sprint };
    updateRun(run, input, DT);
    if (Math.hypot(run.player.x - lastX, run.player.y - lastY) < 0.001) {
      stuckFor++;
      if (stuckFor > 40) { path = null; stuckFor = 0; }
    } else {
      stuckFor = 0;
    }
    lastX = run.player.x;
    lastY = run.player.y;
  }
}

// Finish the current level honestly: key first (gate still locked), then
// through the gate to the exit, then let the clear banner roll over.
export function finishLevel(run) {
  walkToward(run, run.maze.key, { sprint: true });
  walkToward(run, run.maze.exit, { sprint: true });
  for (let i = 0; i < 60 * 4 && run.phase === 'levelclear'; i++) {
    updateRun(run, { dx: 0, dy: 0, sprint: false }, DT);
  }
}

function gateDistance(run) {
  const door = run.maze.door;
  const gx = (door.ax + door.bx) / 2 + 0.5;
  const gy = (door.ay + door.by) / 2 + 0.5;
  return Math.hypot(run.player.x - gx, run.player.y - gy);
}

export function stageShot(run, scene) {
  run.phase = 'playing';
  if (scene === 'cover') {
    // Mid-run on level 1: key in hand, flags dropped, map part-filled,
    // locked gate ahead and the exit light beyond it.
    dropMarker(run, run.player.x, run.player.y);
    // A short detour into a dead end for a gem, the way a real run goes.
    const start = { x: Math.floor(run.player.x), y: Math.floor(run.player.y) };
    const gemsByDistance = run.maze.gems
      .map((gem) => ({ gem, path: findPath(run.maze, start, gem, run.maze.door) }))
      .filter((entry) => entry.path)
      .sort((p, q) => p.path.length - q.path.length);
    if (gemsByDistance.length > 0) walkToward(run, gemsByDistance[0].gem, {});
    walkToward(run, run.maze.key, {});
    dropMarker(run, run.player.x, run.player.y);
    walkToward(run, run.maze.exit, {
      stopWhen: (r) => gateDistance(r) < 2.6,
    });
    dropMarker(run, run.player.x, run.player.y);
  } else if (scene === 'gate') {
    // The big third maze, the moment the golden gate swings open.
    finishLevel(run);
    finishLevel(run);
    walkToward(run, run.maze.key, { sprint: true });
    walkToward(run, run.maze.exit, {
      sprint: true,
      stopWhen: (r) => r.maze.door.open && gateDistance(r) < 1.4,
    });
  } else if (scene === 'end') {
    // A whole campaign walked end to end to the victory panel.
    finishLevel(run);
    finishLevel(run);
    walkToward(run, run.maze.key, { sprint: true });
    walkToward(run, run.maze.exit, { sprint: true });
  } else if (scene === 'title') {
    run.phase = 'title';
    startLevel(run, 1);
  }
  return run;
}

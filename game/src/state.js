// Run state and the per-frame simulation: smooth corridor movement with
// circle-vs-wall collision (the keeper slides along stone, never through
// it), step counting, minimap exploration, breadcrumbs, key/gate/gem
// pickups, the level timer and star scoring. Rendering and input live in
// their own modules; this one only answers "what happens next".

import {
  PLAYER_RADIUS, WALK_SPEED, SPRINT_SPEED, STAMINA_MAX, STAMINA_DRAIN,
  STAMINA_REGEN, REVEAL_RADIUS, MAX_MARKERS, TRAIL_EVERY,
  STAR_STEP_FACTOR, STAR_TIME_PER_CELL, levelSpec,
} from './config.js';
import { generateMaze, cellIndex } from './maze-generator.js';

export function createRun(seed) {
  const run = {
    seed,
    level: 1,
    phase: 'title', // title | playing | paused | levelclear | victory
    phaseTime: 0,
    totalTime: 0,
    totalSteps: 0,
    score: 0,
    stars: [], // per finished level
    gemsTotal: 0,
    message: '',
    messageTime: 0,
    maze: null,
    player: null,
    hasKey: false,
    levelTime: 0,
    levelSteps: 0,
    explored: new Set(),
    visited: new Set(),
    trail: [],
    markers: [],
    lastCell: null,
    stamina: STAMINA_MAX,
    facing: 1,
    walkCycle: 0,
    bumpCooldown: 0,
    hintCooldown: 0,
  };
  startLevel(run, 1);
  return run;
}

export function startLevel(run, level) {
  run.level = level;
  const spec = levelSpec(level);
  run.spec = spec;
  run.maze = generateMaze(spec, run.seed * 1000 + level * 77);
  run.player = { x: run.maze.start.x + 0.5, y: run.maze.start.y + 0.5 };
  run.hasKey = false;
  run.levelTime = 0;
  run.levelSteps = 0;
  run.explored = new Set();
  run.visited = new Set();
  run.trail = [{ x: run.player.x, y: run.player.y }];
  run.markers = [];
  run.lastCell = { x: run.maze.start.x, y: run.maze.start.y };
  run.stamina = STAMINA_MAX;
  revealAround(run);
  run.visited.add(cellIndex(run.maze, run.maze.start.x, run.maze.start.y));
}

export function restartRun(run) {
  run.totalTime = 0;
  run.totalSteps = 0;
  run.score = 0;
  run.stars = [];
  run.gemsTotal = 0;
  startLevel(run, 1);
  run.phase = 'playing';
  run.phaseTime = 0;
}

function revealAround(run) {
  const cx = Math.floor(run.player.x);
  const cy = Math.floor(run.player.y);
  for (let y = cy - REVEAL_RADIUS; y <= cy + REVEAL_RADIUS; y++) {
    for (let x = cx - REVEAL_RADIUS; x <= cx + REVEAL_RADIUS; x++) {
      if (x < 0 || y < 0 || x >= run.maze.cols || y >= run.maze.rows) continue;
      if (Math.hypot(x - cx, y - cy) <= REVEAL_RADIUS + 0.4) {
        run.explored.add(y * run.maze.cols + x);
      }
    }
  }
}

// Circle (player) against the wall segments of nearby cells. Each wall is
// a rectangle of WALL_THICKNESS centred on the cell edge, lengthened at the
// ends so corners seal. Positions are in cell units throughout.
const WALL_THICKNESS = 0.22;

function circleHitsRect(x, y, r, rx0, ry0, rx1, ry1) {
  const nearX = Math.max(rx0, Math.min(x, rx1));
  const nearY = Math.max(ry0, Math.min(y, ry1));
  return Math.hypot(x - nearX, y - nearY) < r;
}

function collides(maze, x, y) {
  const r = PLAYER_RADIUS;
  const t = WALL_THICKNESS / 2;
  const cx0 = Math.floor(x) - 1;
  const cy0 = Math.floor(y) - 1;
  for (let cy = cy0; cy <= cy0 + 2; cy++) {
    for (let cx = cx0; cx <= cx0 + 2; cx++) {
      if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) {
        // Outside the maze is solid stone.
        if (circleHitsRect(x, y, r, cx, cy, cx + 1, cy + 1)) return true;
        continue;
      }
      const w = maze.walls[cy * maze.cols + cx];
      if ((w & 1) && circleHitsRect(x, y, r, cx - t, cy - t, cx + 1 + t, cy + t)) return true;
      if ((w & 4) && circleHitsRect(x, y, r, cx - t, cy + 1 - t, cx + 1 + t, cy + 1 + t)) return true;
      if ((w & 8) && circleHitsRect(x, y, r, cx - t, cy - t, cx + t, cy + 1 + t)) return true;
      if ((w & 2) && circleHitsRect(x, y, r, cx + 1 - t, cy - t, cx + 1 + t, cy + 1 + t)) return true;
    }
  }
  const door = maze.door;
  if (door && !door.open) {
    const gx = (door.ax + door.bx) / 2 + 0.5;
    const gy = (door.ay + door.by) / 2 + 0.5;
    const half = 0.55;
    const thick = 0.22;
    const rect = door.ax === door.bx
      ? [gx - half, gy - thick, gx + half, gy + thick]
      : [gx - thick, gy - half, gx + thick, gy + half];
    if (circleHitsRect(x, y, r, rect[0], rect[1], rect[2], rect[3])) return true;
  }
  return false;
}

export function playerInsideWall(maze, x, y) {
  return collides(maze, x, y);
}

export function dropMarker(run, x, y) {
  if (run.markers.length >= MAX_MARKERS) run.markers.shift();
  run.markers.push({ x, y });
  return 'marker';
}

export function clearMarkers(run) {
  run.markers = [];
}

// input: { dx, dy, sprint } with dx/dy in -1..1 (keyboard or mouse steer).
// Returns event names ('step','bump','key','gate','gem','clear','victory',
// 'locked') so the caller can play sounds and announce them.
export function updateRun(run, input, dt) {
  const events = [];
  run.phaseTime += dt;
  if (run.messageTime > 0) run.messageTime -= dt;
  if (run.bumpCooldown > 0) run.bumpCooldown -= dt;
  if (run.hintCooldown > 0) run.hintCooldown -= dt;

  if (run.phase === 'levelclear' && run.phaseTime > 2.6) {
    startLevel(run, run.level + 1);
    run.phase = 'playing';
    run.phaseTime = 0;
    say(run, 'Level ' + run.level + ' — ' + run.spec.name);
    events.push('nextlevel');
  }
  if (run.phase !== 'playing') return events;

  run.levelTime += dt;
  run.totalTime += dt;

  let dx = input.dx;
  let dy = input.dy;
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }

  const sprinting = input.sprint && len > 0.05 && run.stamina > 1;
  if (sprinting) run.stamina = Math.max(0, run.stamina - STAMINA_DRAIN * dt);
  else run.stamina = Math.min(STAMINA_MAX, run.stamina + STAMINA_REGEN * dt);
  const speed = sprinting ? SPRINT_SPEED : WALK_SPEED;

  const p = run.player;
  const beforeX = p.x;
  const beforeY = p.y;
  // Axis-separated movement is what makes corridors feel right: push into
  // a wall diagonally and you slide along it instead of sticking.
  if (dx !== 0 && !collides(run.maze, p.x + dx * speed * dt, p.y)) {
    p.x += dx * speed * dt;
  }
  if (dy !== 0 && !collides(run.maze, p.x, p.y + dy * speed * dt)) {
    p.y += dy * speed * dt;
  }
  const moved = Math.hypot(p.x - beforeX, p.y - beforeY);
  if (len > 0.05 && moved < speed * dt * 0.25 && run.bumpCooldown <= 0) {
    events.push('bump');
    run.bumpCooldown = 0.35;
  }
  if (dx !== 0) run.facing = dx > 0 ? 1 : -1;
  if (moved > 0) run.walkCycle += moved * 2.4;

  // Steps count cells entered, the honest "how far did you wander" number.
  const cell = { x: Math.floor(p.x), y: Math.floor(p.y) };
  if (cell.x !== run.lastCell.x || cell.y !== run.lastCell.y) {
    run.levelSteps++;
    run.totalSteps++;
    run.lastCell = cell;
    run.visited.add(cellIndex(run.maze, cell.x, cell.y));
    events.push('step');
  }
  revealAround(run);

  const lastTrail = run.trail[run.trail.length - 1];
  if (Math.hypot(p.x - lastTrail.x, p.y - lastTrail.y) >= TRAIL_EVERY) {
    run.trail.push({ x: p.x, y: p.y });
    if (run.trail.length > 900) run.trail.shift();
  }

  collectPickups(run, events);
  checkGate(run, events);
  checkExit(run, events);
  return events;
}

function say(run, text) {
  run.message = text;
  run.messageTime = 2.8;
}

function collectPickups(run, events) {
  const p = run.player;
  const maze = run.maze;
  if (!run.hasKey && !maze.door.open &&
      Math.hypot(p.x - (maze.key.x + 0.5), p.y - (maze.key.y + 0.5)) < 0.55) {
    run.hasKey = true;
    run.score += 100;
    say(run, 'Golden key found! Now open the locked gate.');
    events.push('key');
  }
  for (const gem of maze.gems) {
    if (!gem.taken && Math.hypot(p.x - (gem.x + 0.5), p.y - (gem.y + 0.5)) < 0.5) {
      gem.taken = true;
      run.gemsTotal++;
      run.score += 150;
      events.push('gem');
    }
  }
}

function checkGate(run, events) {
  const door = run.maze.door;
  if (door.open) return;
  const gateX = (door.ax + door.bx) / 2 + 0.5;
  const gateY = (door.ay + door.by) / 2 + 0.5;
  const near = Math.hypot(run.player.x - gateX, run.player.y - gateY) < 0.95;
  if (!near) return;
  if (run.hasKey) {
    door.open = true;
    run.hasKey = false;
    run.score += 200;
    say(run, 'The gate swings open. The exit light is close!');
    events.push('gate');
  } else if (run.hintCooldown <= 0) {
    say(run, 'Locked gate. The golden key is hidden in a dead end.');
    run.hintCooldown = 3;
    events.push('locked');
  }
}

function checkExit(run, events) {
  const exit = run.maze.exit;
  if (Math.hypot(run.player.x - (exit.x + 0.5), run.player.y - (exit.y + 0.5)) > 0.5) return;
  const stars = starsFor(run);
  run.stars[run.level - 1] = stars;
  const timeBonus = Math.max(0, Math.round((parTime(run) - run.levelTime) * 10));
  run.score += 500 + stars * 250 + timeBonus;
  run.phaseTime = 0;
  if (run.level >= 3 && run.stars.filter(Boolean).length >= 3 && !run.endless) {
    run.phase = 'victory';
    events.push('victory');
  } else {
    run.phase = 'levelclear';
    events.push('clear');
  }
}

export function parTime(run) {
  return run.maze.parSteps * STAR_TIME_PER_CELL + 12;
}

export function starsFor(run) {
  const stepRatio = run.levelSteps / Math.max(1, run.maze.parSteps);
  const timeRatio = run.levelTime / parTime(run);
  const worst = Math.max(stepRatio / STAR_STEP_FACTOR[1], timeRatio / 1.6);
  if (stepRatio <= STAR_STEP_FACTOR[0] && timeRatio <= 1.15) return 3;
  if (worst <= 1) return 2;
  return 1;
}

export function exploredFraction(run) {
  return run.explored.size / (run.maze.cols * run.maze.rows);
}

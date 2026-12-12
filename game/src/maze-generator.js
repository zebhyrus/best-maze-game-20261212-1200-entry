// Procedural maze generation: an iterative recursive-backtracker carves a
// perfect maze, a few extra walls are knocked through so wrong turns can
// loop back instead of always dead-ending, then the exit, the locked gate,
// the golden key and the gems are placed by breadth-first distances so the
// key is always reachable before the gate and the gate always guards the
// way out.

import { makeRng, rngInt, shuffled } from './random.js';

export const NORTH = 1;
export const EAST = 2;
export const SOUTH = 4;
export const WEST = 8;

const DIRS = [
  { dx: 0, dy: -1, bit: NORTH, opposite: SOUTH },
  { dx: 1, dy: 0, bit: EAST, opposite: WEST },
  { dx: 0, dy: 1, bit: SOUTH, opposite: NORTH },
  { dx: -1, dy: 0, bit: WEST, opposite: EAST },
];

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

function carvePerfectMaze(cols, rows, rng) {
  const walls = new Uint8Array(cols * rows).fill(NORTH | EAST | SOUTH | WEST);
  const visited = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: 0 }];
  visited[0] = 1;
  while (stack.length > 0) {
    const here = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRS) {
      const nx = here.x + dir.dx;
      const ny = here.y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!visited[ny * cols + nx]) options.push({ dir, nx, ny });
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = options[rngInt(rng, options.length)];
    walls[here.y * cols + here.x] &= ~pick.dir.bit;
    walls[pick.ny * cols + pick.nx] &= ~pick.dir.opposite;
    visited[pick.ny * cols + pick.nx] = 1;
    stack.push({ x: pick.nx, y: pick.ny });
  }
  return walls;
}

// Knock through a handful of interior walls so the maze has loops: a wrong
// turn costs time and steps, but rarely forces a full backtrack.
function braidLoops(walls, cols, rows, rng) {
  const tries = Math.floor(cols * rows * 0.14);
  for (let i = 0; i < tries; i++) {
    const x = rngInt(rng, cols);
    const y = rngInt(rng, rows);
    const dir = DIRS[rngInt(rng, DIRS.length)];
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    walls[y * cols + x] &= ~dir.bit;
    walls[ny * cols + nx] &= ~dir.opposite;
  }
}

// Breadth-first distances over open passages. `blockedEdge` optionally seals
// one passage (the locked gate) so placement can ask "reachable without it".
export function bfsDistances(maze, from, blockedEdge) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [from];
  dist[cellIndex(maze, from.x, from.y)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const here = queue[head];
    const d = dist[cellIndex(maze, here.x, here.y)];
    for (const dir of DIRS) {
      if (maze.walls[cellIndex(maze, here.x, here.y)] & dir.bit) continue;
      const nx = here.x + dir.dx;
      const ny = here.y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      if (blockedEdge && isBlockedEdge(blockedEdge, here.x, here.y, nx, ny)) continue;
      if (dist[ny * maze.cols + nx] !== -1) continue;
      dist[ny * maze.cols + nx] = d + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

function isBlockedEdge(edge, ax, ay, bx, by) {
  return (
    (edge.ax === ax && edge.ay === ay && edge.bx === bx && edge.by === by) ||
    (edge.ax === bx && edge.ay === by && edge.bx === ax && edge.by === ay)
  );
}

// Shortest cell path from `from` to `to`, or null. The autopilot that stages
// screenshots and the playtest bot both walk this path through the real
// movement code.
export function findPath(maze, from, to, blockedEdge) {
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [from];
  prev[cellIndex(maze, from.x, from.y)] = -1;
  for (let head = 0; head < queue.length; head++) {
    const here = queue[head];
    if (here.x === to.x && here.y === to.y) break;
    for (const dir of DIRS) {
      if (maze.walls[cellIndex(maze, here.x, here.y)] & dir.bit) continue;
      const nx = here.x + dir.dx;
      const ny = here.y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      if (blockedEdge && isBlockedEdge(blockedEdge, here.x, here.y, nx, ny)) continue;
      if (prev[ny * maze.cols + nx] !== -2) continue;
      prev[ny * maze.cols + nx] = cellIndex(maze, here.x, here.y);
      queue.push({ x: nx, y: ny });
    }
  }
  if (prev[cellIndex(maze, to.x, to.y)] === -2) return null;
  const path = [];
  let at = cellIndex(maze, to.x, to.y);
  while (at !== -1) {
    path.push({ x: at % maze.cols, y: Math.floor(at / maze.cols) });
    at = prev[at];
  }
  return path.reverse();
}

function deadEnds(maze) {
  const out = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const w = maze.walls[y * maze.cols + x];
      const open = DIRS.filter((d) => !(w & d.bit)).length;
      if (open === 1) out.push({ x, y });
    }
  }
  return out;
}

// Bridges of the passage graph: edges whose removal splits the maze in
// two. The locked gate must sit on one, or a loop would let players walk
// around it and the key would be decoration.
function findBridges(maze) {
  const n = maze.cols * maze.rows;
  const disc = new Int32Array(n).fill(-1);
  const low = new Int32Array(n);
  const bridges = new Set();
  let timer = 0;
  function visit(x, y, parentEdge) {
    const id = y * maze.cols + x;
    disc[id] = low[id] = timer++;
    for (const dir of DIRS) {
      if (maze.walls[id] & dir.bit) continue;
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      const nid = ny * maze.cols + nx;
      const edge = Math.min(id, nid) + ':' + Math.max(id, nid);
      if (edge === parentEdge) continue;
      if (disc[nid] !== -1) {
        low[id] = Math.min(low[id], disc[nid]);
      } else {
        visit(nx, ny, edge);
        low[id] = Math.min(low[id], low[nid]);
        if (low[nid] > disc[id]) bridges.add(edge);
      }
    }
  }
  visit(0, 0, '');
  return bridges;
}

export function generateMaze(spec, seed) {
  const rng = makeRng(seed);
  const maze = {
    cols: spec.cols,
    rows: spec.rows,
    walls: null,
    start: { x: 0, y: spec.rows - 1 },
    exit: null,
    key: null,
    door: null,
    gems: [],
    solution: [],
    parSteps: 0,
  };

  // Carve until the solution route contains a bridge past its midpoint to
  // hang the locked gate on. Braiding usually leaves several; the retry
  // just keeps the guarantee honest for every seed.
  let solution = null;
  let gateAt = -1;
  for (let attempt = 0; attempt < 40 && gateAt === -1; attempt++) {
    maze.walls = carvePerfectMaze(spec.cols, spec.rows, rng);
    braidLoops(maze.walls, spec.cols, spec.rows, rng);

    // Exit: the cell farthest from the start, so the run crosses the maze.
    const fromStart = bfsDistances(maze, maze.start, null);
    let best = -1;
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        const d = fromStart[y * maze.cols + x];
        if (d > best) {
          best = d;
          maze.exit = { x, y };
        }
      }
    }

    solution = findPath(maze, maze.start, maze.exit, null);
    const bridges = findBridges(maze);
    const ideal = Math.floor(solution.length * 0.55);
    let bestGap = Infinity;
    for (let i = 3; i < solution.length - 2; i++) {
      const p = cellIndex(maze, solution[i - 1].x, solution[i - 1].y);
      const q = cellIndex(maze, solution[i].x, solution[i].y);
      const edge = Math.min(p, q) + ':' + Math.max(p, q);
      if (bridges.has(edge) && Math.abs(i - ideal) < bestGap) {
        bestGap = Math.abs(i - ideal);
        gateAt = i;
      }
    }
    if (gateAt === -1 && attempt === 39) gateAt = Math.max(2, ideal);
  }
  const a = solution[gateAt - 1];
  const b = solution[gateAt];
  maze.door = {
    ax: a.x, ay: a.y, bx: b.x, by: b.y,
    open: false,
  };

  // Key: a far dead end that is reachable while the gate is still locked.
  const sealed = bfsDistances(maze, maze.start, maze.door);
  const ends = deadEnds(maze).filter(
    (c) => sealed[cellIndex(maze, c.x, c.y)] > 4 &&
      !(c.x === maze.exit.x && c.y === maze.exit.y),
  );
  ends.sort((p, q) => sealed[cellIndex(maze, q.x, q.y)] - sealed[cellIndex(maze, p.x, p.y)]);
  if (ends.length > 0) {
    maze.key = ends[rngInt(rng, Math.min(3, ends.length))];
  } else {
    // No far dead end on the start side: hide the key in the farthest cell
    // the locked gate still lets the player reach.
    let far = maze.start;
    let farDist = -1;
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        const d = sealed[y * maze.cols + x];
        if (d > farDist && !(x === maze.exit.x && y === maze.exit.y)) {
          farDist = d;
          far = { x, y };
        }
      }
    }
    maze.key = far;
  }

  // Gems reward checking dead ends the solution never visits.
  const onSolution = new Set(solution.map((c) => cellIndex(maze, c.x, c.y)));
  const gemSpots = shuffled(rng, deadEnds(maze).filter(
    (c) => !onSolution.has(cellIndex(maze, c.x, c.y)) &&
      !(c.x === maze.key.x && c.y === maze.key.y) &&
      !(c.x === maze.start.x && c.y === maze.start.y),
  ));
  maze.gems = gemSpots.slice(0, spec.gems).map((c) => ({ x: c.x, y: c.y, taken: false }));

  // Par: start -> key -> gate -> exit, the honest shortest winning route.
  const toKey = findPath(maze, maze.start, maze.key, maze.door);
  const keyToExit = findPath(maze, maze.key, maze.exit, null);
  maze.solution = toKey.concat(keyToExit.slice(1));
  maze.parSteps = maze.solution.length - 1;
  return maze;
}


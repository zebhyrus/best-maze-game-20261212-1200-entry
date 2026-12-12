// Boot and the game loop: builds the run from the URL seed, wires input,
// audio and rendering together, turns simulation events into sounds and
// screen-reader announcements, and stages ?shot= scenes for screenshots.

import { createRun, updateRun, restartRun, startLevel, dropMarker, clearMarkers, playerInsideWall } from './state.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { draw, layout, screenToWorld } from './render.js';
import { stageShot } from './shots.js';
import { findPath } from './maze-generator.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const run = createRun(seed);
const audio = createAudio();

function announce(text) {
  status.textContent = text;
}

function confirm() {
  if (run.phase === 'title') {
    run.phase = 'playing';
    run.phaseTime = 0;
    announce('Level 1. Find the golden key, open the locked gate, reach the exit.');
  } else if (run.phase === 'victory') {
    run.endless = true;
    startLevel(run, run.level + 1);
    run.phase = 'playing';
    run.phaseTime = 0;
    announce('Deeper mazes. Level ' + run.level + '.');
  } else if (run.phase === 'levelclear') {
    run.phaseTime = 99; // skip the banner, next update opens the next maze
  }
}

const input = createInput(canvas, {
  onAnyInput() {
    audio.unlock();
  },
  onMarkerAtPlayer() {
    if (run.phase !== 'playing') return;
    dropMarker(run, run.player.x, run.player.y);
    audio.play('marker');
  },
  onMarkerAtScreen(sx, sy) {
    if (run.phase === 'title' || run.phase === 'victory') {
      confirm();
      return;
    }
    if (run.phase !== 'playing') return;
    const world = screenToWorld(run, canvas.clientWidth, canvas.clientHeight, sx, sy);
    if (world.x < 0 || world.y < 0 || world.x > run.maze.cols || world.y > run.maze.rows) return;
    dropMarker(run, world.x, world.y);
    audio.play('marker');
  },
  onClearMarkers() {
    clearMarkers(run);
  },
  onPause() {
    if (run.phase === 'playing') {
      run.phase = 'paused';
      announce('Paused.');
    } else if (run.phase === 'paused') {
      run.phase = 'playing';
      announce('Exploring again.');
    }
  },
  onRestart() {
    restartRun(run);
    announce('New run. Level 1.');
  },
  onMute() {
    announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
  },
  onConfirm: confirm,
});

const EVENT_SOUNDS = {
  step: null, // footsteps are too frequent for a synth tick every cell
  bump: 'bump',
  key: 'key',
  gate: 'gate',
  gem: 'gem',
  locked: 'locked',
  clear: 'clear',
  victory: 'victory',
  nextlevel: 'nextlevel',
};

function handleEvents(events) {
  for (const event of events) {
    const sound = EVENT_SOUNDS[event];
    if (sound) audio.play(sound);
    if (event === 'key') announce('Golden key found. Open the locked gate.');
    if (event === 'gate') announce('The gate swings open. Reach the glowing exit.');
    if (event === 'locked') announce('Locked gate. Find the golden key in a dead end.');
    if (event === 'clear') announce('Level clear.');
    if (event === 'victory') announce('You escaped the dark. Press Enter for deeper mazes.');
  }
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

if (shot) {
  stageShot(run, shot);
}

let lastTime = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastTime) / 1000);
  lastTime = nowMs;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!shot) {
    const lay = layout(run, width, height);
    input.playerScreenX = lay.ox + run.player.x * lay.cell;
    input.playerScreenY = lay.oy + run.player.y * lay.cell;
    handleEvents(updateRun(run, input.poll(), dt));
  }
  draw(ctx, run, width, height, nowMs / 1000, audio.muted);
  if (shot && !window.__shotReady) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for the browser playtest: read the run, ask the maze for
// its solution route, and check the keeper never ends a frame inside stone.
window.__maze = {
  run,
  findPath,
  playerInsideWall,
  snapshot() {
    return {
      phase: run.phase,
      level: run.level,
      x: run.player.x,
      y: run.player.y,
      cellX: Math.floor(run.player.x),
      cellY: Math.floor(run.player.y),
      hasKey: run.hasKey,
      gateOpen: run.maze.door.open,
      steps: run.levelSteps,
      time: run.levelTime,
      score: run.score,
      markers: run.markers.length,
      explored: run.explored.size,
      insideWall: playerInsideWall(run.maze, run.player.x, run.player.y),
      key: run.maze.key,
      exit: run.maze.exit,
      door: run.maze.door,
      cols: run.maze.cols,
      rows: run.maze.rows,
    };
  },
};

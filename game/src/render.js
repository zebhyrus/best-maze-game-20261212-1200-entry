// All drawing: the stone maze with its lantern glow, the keeper, the
// glowing exit, the golden gate and key, breadcrumb trail and flag
// markers, the top HUD (level, timer, steps, score), and the sidebar
// minimap that fills in as corridors are explored. Canvas 2D only, every
// shape drawn in code, no image files.

import { COLORS, formatTime, STAMINA_MAX } from './config.js';
import { exploredFraction, parTime } from './state.js';

const SIDEBAR = 308;
const TOPBAR = 62;

export function layout(run, width, height) {
  const areaW = width - SIDEBAR - 36;
  const areaH = height - TOPBAR - 30;
  const cell = Math.min(areaW / run.maze.cols, areaH / run.maze.rows);
  const mazeW = cell * run.maze.cols;
  const mazeH = cell * run.maze.rows;
  return {
    cell,
    ox: 18 + (areaW - mazeW) / 2,
    oy: TOPBAR + 14 + (areaH - mazeH) / 2,
    mazeW,
    mazeH,
    sidebarX: width - SIDEBAR + 14,
    sidebarW: SIDEBAR - 28,
  };
}

export function screenToWorld(run, width, height, sx, sy) {
  const lay = layout(run, width, height);
  return { x: (sx - lay.ox) / lay.cell, y: (sy - lay.oy) / lay.cell };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color;
  ctx.font = (weight || 700) + ' ' + size + 'px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function draw(ctx, run, width, height, now, muted) {
  const lay = layout(run, width, height);
  ctx.fillStyle = COLORS.page;
  ctx.fillRect(0, 0, width, height);
  drawTopBar(ctx, run, width, muted);
  drawMaze(ctx, run, lay, now);
  drawSidebar(ctx, run, lay, height, now);
  if (run.messageTime > 0 && run.phase === 'playing') drawToast(ctx, run, lay);
  if (run.phase === 'title') drawTitle(ctx, run, width, height, now);
  if (run.phase === 'paused') drawPaused(ctx, width, height);
  if (run.phase === 'levelclear') drawLevelClear(ctx, run, width, height);
  if (run.phase === 'victory') drawVictory(ctx, run, width, height, now);
}

function drawTopBar(ctx, run, width, muted) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(0, 0, width, TOPBAR);
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(0, TOPBAR - 2, width, 2);
  drawLanternIcon(ctx, 34, TOPBAR / 2, 1);
  text(ctx, 'LANTERN MAZE', 56, TOPBAR / 2 - 9, 21, COLORS.ink);
  text(ctx, 'Level ' + run.level + ' · ' + run.spec.name, 57, TOPBAR / 2 + 14, 13, COLORS.dim, 'left', 600);

  const stats = [
    ['TIME', formatTime(run.levelTime)],
    ['STEPS', String(run.levelSteps)],
    ['PAR', String(run.maze.parSteps)],
    ['SCORE', String(run.score)],
    ['GEMS', run.gemsTotal + ' ◆'],
  ];
  let x = 330;
  for (const [label, value] of stats) {
    text(ctx, label, x, TOPBAR / 2 - 12, 11, COLORS.dim, 'left', 700);
    text(ctx, value, x, TOPBAR / 2 + 12, 22, COLORS.ink);
    x += label === 'SCORE' ? 118 : 96;
  }

  // Key slot: filled gold once the key is in hand, hollow while it hides.
  const kx = width - SIDEBAR - 118;
  panel(ctx, kx, 9, 104, TOPBAR - 18);
  drawKeyIcon(ctx, kx + 24, TOPBAR / 2, run.hasKey || run.maze.door.open, 1);
  text(ctx, run.maze.door.open ? 'GATE OPEN' : run.hasKey ? 'KEY HELD' : 'NO KEY',
    kx + 42, TOPBAR / 2, 13, run.hasKey || run.maze.door.open ? COLORS.gold : COLORS.dim);
  if (muted) text(ctx, 'MUTED (M)', width - 18, 16, 11, COLORS.dim, 'right', 600);
}

function drawLanternIcon(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
  glow.addColorStop(0, 'rgba(255,201,77,0.55)');
  glow.addColorStop(1, 'rgba(255,201,77,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.goldDeep;
  ctx.lineWidth = 2.4;
  roundRect(ctx, -7, -10, 14, 20, 4);
  ctx.stroke();
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4, -10);
  ctx.quadraticCurveTo(0, -17, 4, -10);
  ctx.stroke();
  ctx.restore();
}

function drawKeyIcon(ctx, x, y, held, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-0.6);
  ctx.strokeStyle = held ? COLORS.gold : '#5a6484';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(-6, 0, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(15, 0);
  ctx.moveTo(10, 0);
  ctx.lineTo(10, 6);
  ctx.moveTo(15, 0);
  ctx.lineTo(15, 7);
  ctx.stroke();
  ctx.restore();
}

function drawMaze(ctx, run, lay, now) {
  const maze = run.maze;
  const cell = lay.cell;
  const tile = cell / 2;
  panel(ctx, lay.ox - 12, lay.oy - 12, lay.mazeW + 24, lay.mazeH + 24);

  // Floors: a quiet checker so corridors read against the stone.
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? COLORS.floorA : COLORS.floorB;
      ctx.fillRect(lay.ox + x * cell, lay.oy + y * cell, cell + 0.5, cell + 0.5);
    }
  }
  drawTrailAndMarkers(ctx, run, lay);
  for (const gem of maze.gems) if (!gem.taken) drawGem(ctx, lay, gem, now);
  if (!run.hasKey && !maze.door.open) drawKeyPickup(ctx, lay, maze.key, now);

  // Stone walls: thick segments centred on cell edges with a lit top and a
  // shaded foot, plus a post at every corner where walls meet. North and
  // west walls per cell cover the whole maze; the far edges close it.
  const thick = cell * 0.22;
  const wallRect = (x, y, w, h) => {
    ctx.fillStyle = COLORS.wallShade;
    ctx.fillRect(x, y + thick * 0.16, w, h);
    ctx.fillStyle = COLORS.wall;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = COLORS.wallTop;
    if (w >= h) ctx.fillRect(x, y, w, Math.max(2, thick * 0.3));
    else ctx.fillRect(x, y, Math.max(2, thick * 0.3), h);
  };
  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) {
      const w = maze.walls[cy * maze.cols + cx];
      const px = lay.ox + cx * cell;
      const py = lay.oy + cy * cell;
      if (w & 1) wallRect(px - thick / 2, py - thick / 2, cell + thick, thick);
      if (w & 8) wallRect(px - thick / 2, py - thick / 2, thick, cell + thick);
      if (cx === maze.cols - 1 && (w & 2)) {
        wallRect(px + cell - thick / 2, py - thick / 2, thick, cell + thick);
      }
      if (cy === maze.rows - 1 && (w & 4)) {
        wallRect(px - thick / 2, py + cell - thick / 2, cell + thick, thick);
      }
    }
  }
  void tile;

  // Exit portal and label draw over the stone so the way out is never
  // hidden behind the wall of the cell it sits in.
  drawExit(ctx, run, lay, now);
  drawGate(ctx, run, lay, now);
  drawKeeper(ctx, run, lay, now);

  // Lantern light: the edges of the maze fall into dusk, the keeper's
  // circle stays bright. Kept gentle so the whole maze stays readable.
  const px = lay.ox + run.player.x * cell;
  const py = lay.oy + run.player.y * cell;
  const light = ctx.createRadialGradient(px, py, cell * 1.2, px, py, cell * 9);
  light.addColorStop(0, 'rgba(6,8,20,0)');
  light.addColorStop(1, 'rgba(6,8,20,0.34)');
  ctx.fillStyle = light;
  ctx.fillRect(lay.ox - 12, lay.oy - 12, lay.mazeW + 24, lay.mazeH + 24);
}

function cellCenter(lay, c) {
  return { x: lay.ox + (c.x + 0.5) * lay.cell, y: lay.oy + (c.y + 0.5) * lay.cell };
}

function drawExit(ctx, run, lay, now) {
  const { x, y } = cellCenter(lay, run.maze.exit);
  const cell = lay.cell;
  const pulse = 0.75 + 0.25 * Math.sin(now * 3.2);
  const glow = ctx.createRadialGradient(x, y, 2, x, y, cell * 1.5);
  glow.addColorStop(0, 'rgba(94,242,184,' + 0.65 * pulse + ')');
  glow.addColorStop(1, 'rgba(94,242,184,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, cell * 1.5, 0, Math.PI * 2);
  ctx.fill();
  // Beacon pillar so the way out is findable across the whole maze.
  const beam = ctx.createLinearGradient(x, y - cell * 1.6, x, y);
  beam.addColorStop(0, 'rgba(94,242,184,0)');
  beam.addColorStop(1, 'rgba(94,242,184,' + 0.4 * pulse + ')');
  ctx.fillStyle = beam;
  ctx.fillRect(x - cell * 0.16, y - cell * 1.6, cell * 0.32, cell * 1.6);
  // Portal arch.
  ctx.strokeStyle = COLORS.exit;
  ctx.lineWidth = Math.max(3, cell * 0.1);
  ctx.beginPath();
  ctx.arc(x, y + cell * 0.08, cell * 0.34, Math.PI, 0);
  ctx.lineTo(x + cell * 0.34, y + cell * 0.42);
  ctx.moveTo(x - cell * 0.34, y + cell * 0.08);
  ctx.lineTo(x - cell * 0.34, y + cell * 0.42);
  ctx.stroke();
  ctx.fillStyle = 'rgba(94,242,184,0.35)';
  ctx.beginPath();
  ctx.arc(x, y + cell * 0.08, cell * 0.3, Math.PI, 0);
  ctx.lineTo(x + cell * 0.3, y + cell * 0.42);
  ctx.lineTo(x - cell * 0.3, y + cell * 0.42);
  ctx.closePath();
  ctx.fill();
  text(ctx, 'EXIT', x, y - cell * 0.52, Math.max(12, cell * 0.34), COLORS.exit, 'center');
}

function drawTrailAndMarkers(ctx, run, lay) {
  ctx.fillStyle = 'rgba(255,201,77,0.5)';
  for (const dot of run.trail) {
    ctx.beginPath();
    ctx.arc(lay.ox + dot.x * lay.cell, lay.oy + dot.y * lay.cell, Math.max(2, lay.cell * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const marker of run.markers) {
    const x = lay.ox + marker.x * lay.cell;
    const y = lay.oy + marker.y * lay.cell;
    ctx.strokeStyle = '#e8ecff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - lay.cell * 0.62);
    ctx.stroke();
    ctx.fillStyle = COLORS.marker;
    ctx.beginPath();
    ctx.moveTo(x, y - lay.cell * 0.62);
    ctx.lineTo(x + lay.cell * 0.42, y - lay.cell * 0.48);
    ctx.lineTo(x, y - lay.cell * 0.34);
    ctx.closePath();
    ctx.fill();
  }
}

function drawGem(ctx, lay, gem, now) {
  const { x, y } = cellCenter(lay, gem);
  const bob = Math.sin(now * 2.6 + gem.x * 1.7 + gem.y) * lay.cell * 0.05;
  const r = lay.cell * 0.2;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = COLORS.gem;
  ctx.fillRect(-r / 1.4, -r / 1.4, r * 1.42, r * 1.42);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(-r / 1.4, -r / 1.4, r * 0.6, r * 0.6);
  ctx.restore();
}

function drawKeyPickup(ctx, lay, key, now) {
  const { x, y } = cellCenter(lay, key);
  const bob = Math.sin(now * 3 + 1) * lay.cell * 0.06;
  const glow = ctx.createRadialGradient(x, y + bob, 2, x, y + bob, lay.cell * 0.85);
  glow.addColorStop(0, 'rgba(255,201,77,0.55)');
  glow.addColorStop(1, 'rgba(255,201,77,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y + bob, lay.cell * 0.85, 0, Math.PI * 2);
  ctx.fill();
  drawKeyIcon(ctx, x, y + bob, true, Math.max(0.9, lay.cell / 34));
}

function drawGate(ctx, run, lay, now) {
  const door = run.maze.door;
  const cell = lay.cell;
  const gx = lay.ox + ((door.ax + door.bx) / 2 + 0.5) * cell;
  const gy = lay.oy + ((door.ay + door.by) / 2 + 0.5) * cell;
  const vertical = door.ax === door.bx; // gate spans a horizontal passage
  ctx.save();
  ctx.translate(gx, gy);
  if (!vertical) ctx.rotate(Math.PI / 2);
  const w = cell * 0.92;
  const h = cell * 0.5;
  if (door.open) {
    // Swung-open leaves against the walls, passage clear.
    ctx.fillStyle = 'rgba(224,154,31,0.85)';
    ctx.fillRect(-w / 2, -h / 2, w * 0.16, h);
    ctx.fillRect(w / 2 - w * 0.16, -h / 2, w * 0.16, h);
    text(ctx, 'OPEN', 0, -h * 0.85, Math.max(11, cell * 0.3), COLORS.gold, 'center');
  } else {
    ctx.fillStyle = '#7a5210';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = COLORS.goldDeep;
    const bars = 5;
    for (let i = 0; i < bars; i++) {
      ctx.fillRect(-w / 2 + (i + 0.5) * (w / bars) - 2, -h / 2, 4, h);
    }
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(-w / 2, -3, w, 6);
    // Padlock.
    const sway = Math.sin(now * 2) * 0.06;
    ctx.save();
    ctx.rotate(sway);
    ctx.strokeStyle = '#ffe9b0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -2, cell * 0.13, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    roundRect(ctx, -cell * 0.16, -2, cell * 0.32, cell * 0.26, 3);
    ctx.fill();
    ctx.fillStyle = '#7a5210';
    ctx.beginPath();
    ctx.arc(0, cell * 0.1, cell * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawKeeper(ctx, run, lay, now) {
  const cell = lay.cell;
  const x = lay.ox + run.player.x * cell;
  const y = lay.oy + run.player.y * cell;
  const bob = Math.abs(Math.sin(run.walkCycle * Math.PI)) * cell * 0.05;
  // Shadow on the floor.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(x, y + cell * 0.34, cell * 0.3, cell * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak body.
  ctx.fillStyle = COLORS.cloak;
  ctx.beginPath();
  ctx.moveTo(x, y - cell * 0.42 - bob);
  ctx.quadraticCurveTo(x + cell * 0.34, y - cell * 0.1 - bob, x + cell * 0.3, y + cell * 0.36);
  ctx.quadraticCurveTo(x, y + cell * 0.46, x - cell * 0.3, y + cell * 0.36);
  ctx.quadraticCurveTo(x - cell * 0.34, y - cell * 0.1 - bob, x, y - cell * 0.42 - bob);
  ctx.fill();
  ctx.fillStyle = COLORS.cloakDeep;
  ctx.beginPath();
  ctx.moveTo(x, y - cell * 0.42 - bob);
  ctx.quadraticCurveTo(x + cell * 0.2, y, x + cell * 0.3, y + cell * 0.36);
  ctx.quadraticCurveTo(x + cell * 0.1, y + cell * 0.42, x, y + cell * 0.4);
  ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath();
  ctx.arc(x, y - cell * 0.3 - bob, cell * 0.19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2a20';
  ctx.beginPath();
  ctx.arc(x + run.facing * cell * 0.07, y - cell * 0.3 - bob, cell * 0.035, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.cloakDeep;
  ctx.lineWidth = Math.max(2.5, cell * 0.07);
  ctx.beginPath();
  ctx.arc(x, y - cell * 0.3 - bob, cell * 0.21, Math.PI * 0.95, Math.PI * 2.05);
  ctx.stroke();
  // Swinging lantern in the leading hand.
  const swing = Math.sin(run.walkCycle * Math.PI) * 0.35;
  const lx = x + run.facing * cell * 0.42;
  const ly = y + cell * 0.05 - bob + Math.abs(swing) * cell * 0.08;
  ctx.strokeStyle = '#ffd9b3';
  ctx.lineWidth = Math.max(2.5, cell * 0.08);
  ctx.beginPath();
  ctx.moveTo(x + run.facing * cell * 0.2, y - cell * 0.02 - bob);
  ctx.lineTo(lx, ly - cell * 0.16);
  ctx.stroke();
  drawLanternIcon(ctx, lx, ly, Math.max(0.8, cell / 40));
}

function drawSidebar(ctx, run, lay, height, now) {
  const x = lay.sidebarX;
  const w = lay.sidebarW;
  let y = TOPBAR + 14;
  panel(ctx, x, y, w, height - y - 16);

  text(ctx, 'MAP — fills as you explore', x + 16, y + 22, 14, COLORS.ink);
  const mapY = y + 38;
  const mapW = w - 32;
  const mapCell = Math.min(mapW / run.maze.cols, 240 / run.maze.rows);
  const mapH = mapCell * run.maze.rows;
  const mapX = x + 16 + (mapW - mapCell * run.maze.cols) / 2;
  drawMinimap(ctx, run, mapX, mapY, mapCell, now);
  y = mapY + mapH + 14;
  const pct = Math.round(exploredFraction(run) * 100);
  text(ctx, 'Explored ' + pct + '%', x + 16, y, 13, COLORS.dim, 'left', 600);
  text(ctx, 'Par time ' + formatTime(parTime(run)), x + w - 16, y, 13, COLORS.dim, 'right', 600);
  y += 16;
  // Explored bar.
  ctx.fillStyle = '#242c47';
  roundRect(ctx, x + 16, y, w - 32, 8, 4);
  ctx.fill();
  ctx.fillStyle = COLORS.exit;
  if (pct > 0) {
    roundRect(ctx, x + 16, y, Math.max(8, (w - 32) * pct / 100), 8, 4);
    ctx.fill();
  }
  y += 34;

  text(ctx, 'OBJECTIVE', x + 16, y, 13, COLORS.dim);
  y += 24;
  const objectives = [
    ['Find the golden key', run.hasKey || run.maze.door.open],
    ['Open the locked gate', run.maze.door.open],
    ['Reach the glowing EXIT', run.phase === 'victory' || run.phase === 'levelclear'],
  ];
  for (const [label, done] of objectives) {
    ctx.strokeStyle = done ? COLORS.exit : COLORS.dim;
    ctx.lineWidth = 2;
    roundRect(ctx, x + 16, y - 8, 16, 16, 4);
    ctx.stroke();
    if (done) {
      ctx.strokeStyle = COLORS.exit;
      ctx.beginPath();
      ctx.moveTo(x + 19, y);
      ctx.lineTo(x + 23, y + 4);
      ctx.lineTo(x + 30, y - 5);
      ctx.stroke();
    }
    text(ctx, label, x + 42, y, 15, done ? COLORS.dim : COLORS.ink, 'left', 600);
    y += 26;
  }
  y += 8;

  text(ctx, 'SPRINT', x + 16, y, 13, COLORS.dim);
  y += 14;
  ctx.fillStyle = '#242c47';
  roundRect(ctx, x + 16, y, w - 32, 10, 5);
  ctx.fill();
  if (run.stamina > 2) {
    ctx.fillStyle = run.stamina > 25 ? COLORS.gold : COLORS.danger;
    roundRect(ctx, x + 16, y, Math.max(10, (w - 32) * run.stamina / STAMINA_MAX), 10, 5);
    ctx.fill();
  }
  y += 38;

  text(ctx, 'CONTROLS', x + 16, y, 13, COLORS.dim);
  y += 24;
  const controls = [
    'WASD / arrows — walk',
    'Hold mouse — steer',
    'Shift — sprint',
    'Click / Space — drop flag',
    'C — clear flags',
    'P — pause · R — restart · M — mute',
  ];
  for (const line of controls) {
    text(ctx, line, x + 16, y, 14, COLORS.ink, 'left', 500);
    y += 23;
  }
  y += 6;
  text(ctx, 'Wrong turns cost time and steps.', x + 16, y, 13, COLORS.dim, 'left', 500);
  text(ctx, 'Flags and crumbs mark the way back.', x + 16, y + 20, 13, COLORS.dim, 'left', 500);
}

function drawMinimap(ctx, run, ox, oy, cell, now) {
  const maze = run.maze;
  ctx.fillStyle = '#0b0e1a';
  roundRect(ctx, ox - 6, oy - 6, maze.cols * cell + 12, maze.rows * cell + 12, 8);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.stroke();
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const seen = run.explored.has(y * maze.cols + x);
      const walked = run.visited.has(y * maze.cols + x);
      ctx.fillStyle = walked ? '#8fa3d9' : seen ? '#3d4a73' : '#141a2e';
      ctx.fillRect(ox + x * cell + 0.5, oy + y * cell + 0.5, cell - 1, cell - 1);
    }
  }
  // Walls between explored cells, so the map reads as corridors.
  ctx.strokeStyle = '#0b0e1a';
  ctx.lineWidth = Math.max(1.4, cell * 0.16);
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!run.explored.has(y * maze.cols + x)) continue;
      const w = maze.walls[y * maze.cols + x];
      const px = ox + x * cell;
      const py = oy + y * cell;
      if (w & 1) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (w & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (w & 2) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      if (w & 4) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    }
  }
  ctx.stroke();
  const dot = (c, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (c.x + 0.5) * cell, oy + (c.y + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  if (run.explored.has(maze.exit.y * maze.cols + maze.exit.x)) dot(maze.exit, COLORS.exit, cell * 0.34);
  if (!run.hasKey && !maze.door.open &&
      run.explored.has(maze.key.y * maze.cols + maze.key.x)) dot(maze.key, COLORS.gold, cell * 0.3);
  for (const marker of run.markers) {
    dot({ x: Math.floor(marker.x), y: Math.floor(marker.y) }, COLORS.marker, cell * 0.24);
  }
  const pulse = cell * (0.32 + 0.08 * Math.sin(now * 5));
  dot({ x: Math.floor(run.player.x), y: Math.floor(run.player.y) }, '#ffffff', pulse);
  dot({ x: Math.floor(run.player.x), y: Math.floor(run.player.y) }, COLORS.cloak, pulse * 0.62);
}

function drawToast(ctx, run, lay) {
  const label = run.message;
  ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
  const w = ctx.measureText(label).width + 44;
  const x = lay.ox + lay.mazeW / 2 - w / 2;
  const y = lay.oy + lay.mazeH - 56;
  ctx.fillStyle = 'rgba(16,20,36,0.92)';
  roundRect(ctx, x, y, w, 40, 20);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, label, lay.ox + lay.mazeW / 2, y + 21, 17, COLORS.ink, 'center');
}

function dim(ctx, width, height, alpha) {
  ctx.fillStyle = 'rgba(8,10,20,' + alpha + ')';
  ctx.fillRect(0, 0, width, height);
}

function drawStars(ctx, cx, y, count, size) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * size * 2.4;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    for (let p = 0; p < 10; p++) {
      const r = p % 2 === 0 ? size : size * 0.45;
      const a = -Math.PI / 2 + p * Math.PI / 5;
      if (p === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = i < count ? COLORS.gold : '#39436a';
    ctx.fill();
    ctx.restore();
  }
}

function drawTitle(ctx, run, width, height, now) {
  dim(ctx, width, height, 0.55);
  const cx = (width - SIDEBAR) / 2;
  const cy = height / 2;
  drawLanternIcon(ctx, cx, cy - 150, 2.2);
  text(ctx, 'LANTERN MAZE', cx, cy - 78, 58, COLORS.ink, 'center');
  text(ctx, 'Find the golden key · open the locked gate · reach the glowing EXIT',
    cx, cy - 34, 19, COLORS.gold, 'center', 600);
  text(ctx, 'Three mazes, each larger than the last. The map fills as you explore;',
    cx, cy + 4, 17, COLORS.dim, 'center', 500);
  text(ctx, 'every wrong turn costs time and steps. Flags mark the way back.',
    cx, cy + 30, 17, COLORS.dim, 'center', 500);
  const blink = 0.65 + 0.35 * Math.sin(now * 4);
  ctx.globalAlpha = blink;
  text(ctx, 'Press ENTER or click to start', cx, cy + 92, 22, COLORS.exit, 'center');
  ctx.globalAlpha = 1;
  text(ctx, 'WASD / arrows walk · hold mouse to steer · Shift sprint · click drops a flag',
    cx, cy + 132, 15, COLORS.dim, 'center', 500);
  void run;
}

function drawPaused(ctx, width, height) {
  dim(ctx, width, height, 0.6);
  text(ctx, 'PAUSED', (width - SIDEBAR) / 2, height / 2 - 20, 46, COLORS.ink, 'center');
  text(ctx, 'Press P to keep exploring', (width - SIDEBAR) / 2, height / 2 + 26, 18, COLORS.dim, 'center', 500);
}

function drawLevelClear(ctx, run, width, height) {
  dim(ctx, width, height, 0.45);
  const cx = (width - SIDEBAR) / 2;
  const cy = height / 2;
  panel(ctx, cx - 240, cy - 150, 480, 300);
  text(ctx, 'LEVEL ' + run.level + ' CLEAR!', cx, cy - 102, 36, COLORS.exit, 'center');
  drawStars(ctx, cx, cy - 44, run.stars[run.level - 1] || 1, 26);
  text(ctx, 'Time ' + formatTime(run.levelTime) + '   ·   Steps ' + run.levelSteps +
    ' (par ' + run.maze.parSteps + ')', cx, cy + 14, 19, COLORS.ink, 'center', 600);
  text(ctx, 'Score ' + run.score, cx, cy + 48, 19, COLORS.gold, 'center');
  text(ctx, 'Next maze opening…', cx, cy + 98, 16, COLORS.dim, 'center', 500);
}

function drawVictory(ctx, run, width, height, now) {
  dim(ctx, width, height, 0.5);
  const cx = (width - SIDEBAR) / 2;
  const cy = height / 2;
  panel(ctx, cx - 270, cy - 190, 540, 380);
  drawLanternIcon(ctx, cx, cy - 138, 1.7);
  text(ctx, 'YOU ESCAPED THE DARK!', cx, cy - 84, 36, COLORS.exit, 'center');
  const totalStars = run.stars.reduce((a, b) => a + (b || 0), 0);
  text(ctx, '★'.repeat(totalStars) + '☆'.repeat(Math.max(0, 9 - totalStars)),
    cx, cy - 38, 30, COLORS.gold, 'center');
  const lines = [
    'Total time   ' + formatTime(run.totalTime),
    'Total steps   ' + run.totalSteps,
    'Gems found   ' + run.gemsTotal + ' ◆',
    'Final score   ' + run.score,
  ];
  lines.forEach((line, i) => {
    text(ctx, line, cx, cy + 8 + i * 34, 20, COLORS.ink, 'center', 600);
  });
  const blink = 0.65 + 0.35 * Math.sin(now * 4);
  ctx.globalAlpha = blink;
  text(ctx, 'ENTER — keep going into deeper mazes · R — new run', cx, cy + 158, 16, COLORS.exit, 'center');
  ctx.globalAlpha = 1;
}

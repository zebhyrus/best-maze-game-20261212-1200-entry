// Lantern Maze tuning: level sizes, speeds, scoring pars and the palette.
// Every number the game balances on lives here so the other modules stay
// about behaviour, not magic constants.

export const LEVELS = [
  { name: 'Ember Court', cols: 15, rows: 11, gems: 4 },
  { name: 'Flooded Vault', cols: 19, rows: 13, gems: 6 },
  { name: 'The Long Dark', cols: 23, rows: 15, gems: 8 },
];

// Past the three campaign levels the maze keeps growing for endless play.
export function levelSpec(level) {
  if (level <= LEVELS.length) return LEVELS[level - 1];
  const extra = level - LEVELS.length;
  return {
    name: 'Deep Lantern ' + (extra + 1),
    cols: 23 + extra * 4,
    rows: 15 + extra * 2,
    gems: 8 + extra * 2,
  };
}

export const PLAYER_RADIUS = 0.2;      // in cell units, forgiving at corners
export const WALK_SPEED = 4.6;         // cells per second
export const SPRINT_SPEED = 7.0;       // cells per second while Shift is held
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 34;       // per second of sprinting
export const STAMINA_REGEN = 22;       // per second of not sprinting
export const REVEAL_RADIUS = 2;        // cells the minimap uncovers around you
export const MAX_MARKERS = 14;         // flag markers the player may drop
export const TRAIL_EVERY = 0.55;       // cells between breadcrumb dots

// Star pars are multiples of the true solution length (key detour included),
// so a clean run earns three stars and a wandering one still finishes.
export const STAR_STEP_FACTOR = [1.35, 2.0];   // <= first: 3 stars, <= second: 2
export const STAR_TIME_PER_CELL = 0.42;        // seconds of par per solution cell

export const COLORS = {
  page: '#10131f',
  panel: '#171c2e',
  panelEdge: '#2b3350',
  floorA: '#232a42',
  floorB: '#1e2438',
  wall: '#4a5878',
  wallTop: '#6b7ca6',
  wallShade: '#333e5c',
  ink: '#eef1ff',
  dim: '#9aa5c7',
  gold: '#ffc94d',
  goldDeep: '#e09a1f',
  exit: '#5ef2b8',
  exitDeep: '#1d9e6c',
  gem: '#6fd7ff',
  cloak: '#ff7a59',
  cloakDeep: '#d94f30',
  marker: '#ff5d8f',
  danger: '#ff6b6b',
};

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m + ':' + String(s).padStart(2, '0');
}

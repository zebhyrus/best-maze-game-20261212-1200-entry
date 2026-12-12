// Keyboard and mouse input. WASD/arrows walk, Shift sprints, Space drops a
// marker flag at your feet, C clears flags, P pauses, R restarts, M mutes.
// The mouse does two jobs: hold the button to steer the keeper toward the
// cursor, or click a corridor to plant a flag there for the way back.

export function createInput(canvas, hooks) {
  const keys = new Set();
  const input = {
    dx: 0,
    dy: 0,
    sprint: false,
    mouseX: 0,
    mouseY: 0,
    mouseHeld: false,
    // Set by main each frame: where the keeper stands on screen, so a held
    // mouse can steer relative to the character, not the window.
    playerScreenX: 0,
    playerScreenY: 0,
    poll() {
      let dx = 0;
      let dy = 0;
      if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
      if (keys.has('d') || keys.has('arrowright')) dx += 1;
      if (keys.has('w') || keys.has('arrowup')) dy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) dy += 1;
      if (dx === 0 && dy === 0 && input.mouseHeld) {
        const mx = input.mouseX - input.playerScreenX;
        const my = input.mouseY - input.playerScreenY;
        const dist = Math.hypot(mx, my);
        if (dist > 14) {
          // Steer along the dominant axis so corridors stay clean.
          if (Math.abs(mx) > Math.abs(my) * 1.6) dx = Math.sign(mx);
          else if (Math.abs(my) > Math.abs(mx) * 1.6) dy = Math.sign(my);
          else { dx = mx / dist; dy = my / dist; }
        }
      }
      input.dx = dx;
      input.dy = dy;
      input.sprint = keys.has('shift');
      return input;
    },
  };

  let pressX = 0;
  let pressY = 0;
  let pressTime = 0;

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(key);
    hooks.onAnyInput();
    if (key === ' ') hooks.onMarkerAtPlayer();
    if (key === 'c') hooks.onClearMarkers();
    if (key === 'p' || key === 'escape') hooks.onPause();
    if (key === 'r') hooks.onRestart();
    if (key === 'm') hooks.onMute();
    if (key === 'enter') hooks.onConfirm();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
  });
  window.addEventListener('blur', () => {
    keys.clear();
    input.mouseHeld = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    input.mouseX = event.clientX;
    input.mouseY = event.clientY;
  });
  canvas.addEventListener('pointerdown', (event) => {
    input.mouseX = event.clientX;
    input.mouseY = event.clientY;
    input.mouseHeld = true;
    pressX = event.clientX;
    pressY = event.clientY;
    pressTime = performance.now();
    hooks.onAnyInput();
  });
  canvas.addEventListener('pointerup', (event) => {
    input.mouseHeld = false;
    const quick = performance.now() - pressTime < 260;
    const still = Math.hypot(event.clientX - pressX, event.clientY - pressY) < 8;
    // A quick, still click plants a flag; a hold was steering instead.
    if (quick && still) hooks.onMarkerAtScreen(event.clientX, event.clientY);
    else hooks.onConfirm();
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

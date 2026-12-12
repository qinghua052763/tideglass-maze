// Keyboard and mouse input: held keys swim continuously, clicks pathfind.
export const KEY_DIRS = {
  ArrowUp: { x: 0, y: -1 }, KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 }, KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 },
};
export class Input {
  constructor(canvas, hooks) {
    this.held = [];
    this.hooks = hooks;
    window.addEventListener('keydown', (e) => {
      if (KEY_DIRS[e.code]) {
        e.preventDefault();
        if (!this.held.includes(e.code)) this.held.push(e.code);
        hooks.onDirection(KEY_DIRS[e.code]);
      } else if (['Enter', 'Space'].includes(e.code)) { e.preventDefault(); hooks.onConfirm(); }
      else if (e.code === 'KeyR') hooks.onRestart();
      else if (e.code === 'KeyP' || e.code === 'Escape') hooks.onPause();
      else if (e.code === 'KeyM') hooks.onMute();
      else if (e.code === 'KeyH') hooks.onHelp();
    });
    window.addEventListener('keyup', (e) => {
      this.held = this.held.filter((c) => c !== e.code);
    });
    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas.width / rect.width);
      const y = (e.clientY - rect.top) * (canvas.height / rect.height);
      hooks.onClick(x, y);
    });
  }
  currentDirection() {
    const code = this.held[this.held.length - 1];
    return code ? KEY_DIRS[code] : null;
  }
}

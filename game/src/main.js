// Tideglass Maze — game state, movement, pickups, tide shoves and the run clock.
import { VIEW, LEVELS, clamp, lerp } from './config.js';
import { buildLevel, findPath, keyOf, isFloor } from './maze.js';
import { drawBackdrop, drawMaze, drawSidebar, drawHeader, drawOverlay, mazeOrigin } from './render.js';
import { Input } from './input.js';
import { TideAudio } from './audio.js';
import { applyShotState } from './shots.js';
import { hashSeed } from './random.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const statusEl = document.getElementById('status');

export class TideglassGame {
  constructor() {
    this.audio = new TideAudio();
    this.baseSeed = params.has('seed') ? hashSeed(params.get('seed')) : (Date.now() % 1000000007);
    this.level = 0;
    this.totalScore = 0;
    this.state = 'title';
    this.frozenAt = null;
    this.startLevel(0, this.baseSeed);
    this.state = params.get('shot') ? 'playing' : 'title';
  }
  startLevel(level, seed) {
    this.level = level;
    this.maze = buildLevel(seed + level * 7919, LEVELS[level % LEVELS.length]);
    this.player = { ...this.maze.start };
    this.renderX = this.player.x;
    this.renderY = this.player.y;
    this.facing = { x: 1, y: 0 };
    this.moving = null; // {fromX, fromY, toX, toY, t}
    this.pathQueue = [];
    this.explored = new Set();
    this.revealAround(this.player, 3);
    this.hasKey = false;
    this.pearlsGot = 0;
    this.steps = 0;
    this.elapsed = 0;
    this.air = this.maze.spec.air;
    this.score = this.totalScore;
    this.particles = [];
    this.message = '';
    this.messageUntil = 0;
    this.lastStars = 0;
    this.announce(`${this.maze.spec.name}. Find the shell key, open the violet gate, reach the bell.`);
  }
  announce(msg) { if (statusEl) statusEl.textContent = msg; }
  say(msg, ms = 2600) {
    this.message = msg;
    this.messageUntil = performance.now() + ms;
    this.announce(msg);
  }
  revealAround(cell, radius) {
    for (let y = cell.y - radius; y <= cell.y + radius; y++)
      for (let x = cell.x - radius; x <= cell.x + radius; x++)
        if (x >= 0 && y >= 0 && x < this.maze.cols && y < this.maze.rows &&
            Math.hypot(x - cell.x, y - cell.y) <= radius + 0.4)
          this.explored.add(keyOf(x, y));
  }
  burst(cell, color, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.particles.push({
        x: cell.x + Math.cos(a) * 0.18, y: cell.y + Math.sin(a) * 0.18,
        vx: Math.cos(a) * 0.9, vy: Math.sin(a) * 0.9 - 0.5,
        life: 1, r: 2.5 + (i % 3), color,
      });
    }
  }
  canEnter(x, y) {
    if (!isFloor(this.maze, x, y)) return false;
    if (x === this.maze.gate.x && y === this.maze.gate.y && !this.maze.gate.open && !this.hasKey) return false;
    return true;
  }
  tryStep(dir) {
    if (this.state !== 'playing' || this.moving) return false;
    this.facing = dir;
    const nx = this.player.x + dir.x, ny = this.player.y + dir.y;
    if (nx === this.maze.gate.x && ny === this.maze.gate.y && !this.maze.gate.open) {
      if (!this.hasKey) {
        this.say('🔒 The violet gate needs the golden shell key 🗝');
        this.audio.bump();
        return false;
      }
      this.maze.gate.open = true;
      this.hasKey = false;
      this.score += 150;
      this.say('🟣 The tide-gate swings open! +150');
      this.audio.gate();
      this.burst(this.maze.gate, '#c77dff', 20);
    }
    if (!this.canEnter(nx, ny)) { this.audio.bump(); return false; }
    this.moving = { fromX: this.player.x, fromY: this.player.y, toX: nx, toY: ny, t: 0 };
    this.player = { x: nx, y: ny };
    this.steps++;
    this.audio.step();
    return true;
  }
  arrive() {
    const p = this.player;
    this.revealAround(p, 3);
    const pearl = this.maze.pearls.find((q) => !q.got && q.x === p.x && q.y === p.y);
    if (pearl) {
      pearl.got = true; this.pearlsGot++; this.score += 100;
      this.say(`🦪 Pearl! +100  (${this.pearlsGot}/${this.maze.pearls.length})`);
      this.audio.pearl(this.pearlsGot);
      this.burst(p, '#fff3c4');
    }
    if (!this.hasKey && !this.maze.gate.open && p.x === this.maze.key.x && p.y === this.maze.key.y) {
      this.hasKey = true; this.score += 100;
      this.say('🗝 Shell key found! Now open the violet gate 🟣');
      this.audio.key();
      this.burst(p, '#ffd166', 18);
    }
    const bubble = this.maze.bubbles.find((b) => !b.used && b.x === p.x && b.y === p.y);
    if (bubble) {
      bubble.used = true;
      this.air = Math.min(this.maze.spec.air, this.air + 30);
      this.say('🫧 Air bubble! +30s of air');
      this.audio.bubble();
      this.burst(p, '#a8ecff');
    }
    const tide = this.maze.tides.find((q) => q.x === p.x && q.y === p.y);
    if (tide && this.canEnter(p.x + tide.dir.x, p.y + tide.dir.y) &&
        !(p.x + tide.dir.x === this.maze.gate.x && p.y + tide.dir.y === this.maze.gate.y && !this.maze.gate.open)) {
      this.say(`≫ The tide shoves you ${tide.dir.name}!`);
      this.audio.tide();
      this.pathQueue = [];
      setTimeout(() => { if (this.state === 'playing' && !this.moving) this.tryStep(tide.dir); }, 90);
    }
    if (p.x === this.maze.exit.x && p.y === this.maze.exit.y) this.win();
  }
  win() {
    const timeBonus = Math.max(0, Math.round((this.maze.spec.par - this.elapsed) * 5));
    const pearlBonus = this.pearlsGot === this.maze.pearls.length ? 300 : 0;
    this.score += 500 + timeBonus + pearlBonus;
    this.totalScore = this.score;
    const efficient = this.steps <= (this.maze.solution.length - 1) * 1.45;
    const fast = this.elapsed <= this.maze.spec.par;
    this.lastStars = 1 + (efficient ? 1 : 0) + (fast ? 1 : 0);
    this.state = 'won';
    this.audio.bell();
    this.burst(this.maze.exit, '#ffd166', 30);
    this.announce(`Bell rung in ${Math.round(this.elapsed)} seconds, ${this.steps} steps, score ${this.score}.`);
  }
  lose() {
    this.state = 'lost';
    this.audio.lose();
    this.announce('Out of air. Press Enter to try again.');
  }
  confirm() {
    this.audio.wake();
    if (this.state === 'title') { this.state = 'playing'; this.say('🗝 Find the golden shell key first!'); }
    else if (this.state === 'won') {
      const next = this.level + 1;
      if (next >= LEVELS.length) { this.totalScore = 0; this.baseSeed = (Date.now() % 1000000007); this.startLevel(0, this.baseSeed); }
      else this.startLevel(next, this.baseSeed);
      this.state = 'playing';
    } else if (this.state === 'lost') { this.startLevel(this.level, this.baseSeed); this.state = 'playing'; }
    else if (this.state === 'paused') this.state = 'playing';
    else if (this.state === 'help') this.state = 'playing';
  }
  clickAt(px, py) {
    this.audio.wake();
    if (this.state !== 'playing') { this.confirm(); return; }
    const { x: ox, y: oy, cs } = mazeOrigin(this.maze);
    const cx = Math.floor((px - ox) / cs), cy = Math.floor((py - oy) / cs);
    if (!isFloor(this.maze, cx, cy)) return;
    const blocked = new Set();
    if (!this.maze.gate.open && !this.hasKey) blocked.add(keyOf(this.maze.gate.x, this.maze.gate.y));
    const path = findPath(this.maze, this.player, { x: cx, y: cy }, blocked);
    if (path.length > 1) {
      this.pathQueue = path.slice(1);
      this.say(`🧭 Swimming ${path.length - 1} cells…`, 1400);
    } else if (cx === this.maze.gate.x && cy === this.maze.gate.y && !this.hasKey) {
      this.say('🔒 That gate needs the shell key 🗝');
    }
  }
  update(dt) {
    if (this.state !== 'playing') return;
    this.elapsed += dt;
    this.air -= dt;
    if (this.air <= 0) { this.air = 0; this.lose(); return; }
    if (this.moving) {
      this.moving.t += dt / 0.13;
      const t = clamp(this.moving.t, 0, 1);
      const ease = 1 - Math.pow(1 - t, 2);
      this.renderX = lerp(this.moving.fromX, this.moving.toX, ease);
      this.renderY = lerp(this.moving.fromY, this.moving.toY, ease);
      if (this.moving.t >= 1) {
        this.renderX = this.moving.toX;
        this.renderY = this.moving.toY;
        this.moving = null;
        this.arrive();
      }
    } else if (this.pathQueue.length) {
      const next = this.pathQueue[0];
      const dir = { x: Math.sign(next.x - this.player.x), y: Math.sign(next.y - this.player.y) };
      if (this.tryStep(dir)) this.pathQueue.shift();
      else this.pathQueue = [];
    } else {
      const dir = input.currentDirection();
      if (dir) this.tryStep(dir);
    }
    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= dt * 0.6; p.life -= dt * 1.4;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
  draw(t) {
    drawBackdrop(ctx, t);
    drawHeader(ctx, this);
    drawMaze(ctx, this, t);
    drawSidebar(ctx, this, t);
    drawOverlay(ctx, this, t);
  }
}

const game = new TideglassGame();
const input = new Input(canvas, {
  onDirection: (dir) => { game.audio.wake(); if (game.state === 'playing') { game.pathQueue = []; game.tryStep(dir); } },
  onConfirm: () => game.confirm(),
  onRestart: () => { if (game.state !== 'title') { game.startLevel(game.level, game.baseSeed); game.state = 'playing'; } },
  onPause: () => { if (game.state === 'playing') game.state = 'paused'; else if (game.state === 'paused') game.state = 'playing'; },
  onMute: () => { game.audio.enabled = !game.audio.enabled; game.say(game.audio.enabled ? '🔊 Sound on' : '🔇 Sound off', 1200); },
  onHelp: () => { game.state = game.state === 'help' ? 'playing' : 'help'; },
  onClick: (x, y) => game.clickAt(x, y),
});
applyShotState(game, params.get('shot'));

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game.frozenAt === null) game.update(dt);
  game.draw(game.frozenAt ?? now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

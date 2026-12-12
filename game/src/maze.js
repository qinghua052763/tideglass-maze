// Maze generation: recursive backtracker, braided loops, a shell-key gate on the
// solution path, pearls in dead ends, air bubbles and tide currents that shove you.
import { mulberry32, shuffle } from './random.js';
import { TILE } from './config.js';

export const DIRS = [
  { x: 1, y: 0, name: 'east', arrow: '→' },
  { x: -1, y: 0, name: 'west', arrow: '←' },
  { x: 0, y: 1, name: 'south', arrow: '↓' },
  { x: 0, y: -1, name: 'north', arrow: '↑' },
];
export const keyOf = (x, y) => `${x},${y}`;
export const inBounds = (m, x, y) => x >= 0 && y >= 0 && x < m.cols && y < m.rows;
export const isFloor = (m, x, y) => inBounds(m, x, y) && m.grid[y][x] === TILE.FLOOR;

export function carveMaze(rng, cols, rows) {
  const grid = Array.from({ length: rows }, () => Array(cols).fill(TILE.WALL));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = TILE.FLOOR;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = shuffle(rng, DIRS).filter((d) => {
      const nx = cur.x + d.x * 2, ny = cur.y + d.y * 2;
      return nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[ny][nx] === TILE.WALL;
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[0];
    grid[cur.y + d.y][cur.x + d.x] = TILE.FLOOR;
    grid[cur.y + d.y * 2][cur.x + d.x * 2] = TILE.FLOOR;
    stack.push({ x: cur.x + d.x * 2, y: cur.y + d.y * 2 });
  }
  // Braid: knock through some walls so wrong turns loop back instead of dead-ending every time.
  let loops = Math.floor(cols * rows / 28);
  while (loops > 0) {
    const x = 1 + Math.floor(rng() * (cols - 2));
    const y = 1 + Math.floor(rng() * (rows - 2));
    if (grid[y][x] !== TILE.WALL) continue;
    const horiz = grid[y][x - 1] === TILE.FLOOR && grid[y][x + 1] === TILE.FLOOR;
    const vert = grid[y - 1][x] === TILE.FLOOR && grid[y + 1][x] === TILE.FLOOR;
    if (horiz !== vert) { grid[y][x] = TILE.FLOOR; loops--; }
  }
  return grid;
}

export function findPath(maze, from, to, blocked = new Set()) {
  const queue = [from];
  const prev = new Map([[keyOf(from.x, from.y), null]]);
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) {
      const path = [];
      let node = cur;
      while (node) { path.unshift(node); node = prev.get(keyOf(node.x, node.y)); }
      return path;
    }
    for (const d of DIRS) {
      const nx = cur.x + d.x, ny = cur.y + d.y, k = keyOf(nx, ny);
      if (!isFloor(maze, nx, ny) || prev.has(k) || blocked.has(k)) continue;
      prev.set(k, cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return [];
}

export function reachableCells(maze, from, blocked = new Set()) {
  const seen = new Set([keyOf(from.x, from.y)]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    for (const d of DIRS) {
      const nx = cur.x + d.x, ny = cur.y + d.y, k = keyOf(nx, ny);
      if (!isFloor(maze, nx, ny) || seen.has(k) || blocked.has(k)) continue;
      seen.add(k); queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

function floorCells(maze) {
  const cells = [];
  for (let y = 0; y < maze.rows; y++)
    for (let x = 0; x < maze.cols; x++)
      if (maze.grid[y][x] === TILE.FLOOR) cells.push({ x, y });
  return cells;
}
function deadEnds(maze) {
  return floorCells(maze).filter((c) =>
    DIRS.filter((d) => isFloor(maze, c.x + d.x, c.y + d.y)).length === 1);
}

export function buildLevel(seed, spec) {
  const rng = mulberry32(seed);
  const maze = { cols: spec.cols, rows: spec.rows, grid: carveMaze(rng, spec.cols, spec.rows), spec, seed };
  maze.start = { x: 1, y: 1 };
  // Exit: the floor cell farthest (by path) from the start, so the run is worth timing.
  let best = maze.start, bestLen = -1;
  for (const cell of floorCells(maze)) {
    const len = findPath(maze, maze.start, cell).length;
    if (len > bestLen) { bestLen = len; best = cell; }
  }
  maze.exit = best;
  maze.solution = findPath(maze, maze.start, maze.exit);
  // Violet tide-gate sits on the solution; its shell key hides in reachable side water.
  const gateAt = maze.solution[Math.floor(maze.solution.length * 0.62)];
  maze.gate = { ...gateAt, open: false };
  const beforeGate = reachableCells(maze, maze.start, new Set([keyOf(gateAt.x, gateAt.y)]));
  const keySpots = shuffle(rng, deadEnds(maze).filter((c) =>
    beforeGate.has(keyOf(c.x, c.y)) && !(c.x === 1 && c.y === 1)));
  maze.key = keySpots[0] || maze.solution[Math.floor(maze.solution.length * 0.3)];
  const taken = new Set([keyOf(1, 1), keyOf(maze.exit.x, maze.exit.y), keyOf(gateAt.x, gateAt.y), keyOf(maze.key.x, maze.key.y)]);
  const scatter = (count) => {
    const spots = shuffle(rng, floorCells(maze).filter((c) => !taken.has(keyOf(c.x, c.y))));
    const chosen = spots.slice(0, count);
    chosen.forEach((c) => taken.add(keyOf(c.x, c.y)));
    return chosen;
  };
  // Pearls reward exploring dead ends; the rest scatter through the corridors.
  const pearlEnds = shuffle(rng, deadEnds(maze).filter((c) => !taken.has(keyOf(c.x, c.y))));
  maze.pearls = pearlEnds.slice(0, Math.ceil(spec.pearls / 2)).map((c) => ({ ...c, got: false }));
  maze.pearls.forEach((p) => taken.add(keyOf(p.x, p.y)));
  maze.pearls.push(...scatter(spec.pearls - maze.pearls.length).map((c) => ({ ...c, got: false })));
  maze.bubbles = scatter(spec.bubbles).map((c) => ({ ...c, used: false }));
  maze.tides = scatter(spec.tides).map((c) => {
    const open = DIRS.filter((d) => isFloor(maze, c.x + d.x, c.y + d.y));
    const dir = open[Math.floor(rng() * open.length)] || DIRS[0];
    return { ...c, dir };
  });
  // Decorative coral / shell / starfish seeds, fixed per cell so frames are stable.
  maze.decor = new Map();
  for (const c of floorCells(maze)) if (rng() < 0.16) maze.decor.set(keyOf(c.x, c.y), Math.floor(rng() * 3));
  maze.wallDecor = new Map();
  for (let y = 0; y < maze.rows; y++)
    for (let x = 0; x < maze.cols; x++)
      if (maze.grid[y][x] === TILE.WALL && rng() < 0.22) maze.wallDecor.set(keyOf(x, y), Math.floor(rng() * 4));
  return maze;
}

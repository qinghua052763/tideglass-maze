// Tideglass Maze: shared constants for the sunken-bell labyrinth.
export const VIEW = { width: 1280, height: 720, mazeX: 28, mazeY: 92, mazeW: 876, mazeH: 600 };
export const COLORS = {
  abyss: '#04141f', deep: '#072635', panel: '#0a3042', panelEdge: '#1d5b72',
  floor: '#0d3d50', floorAlt: '#0f465a', explored: '#14536b',
  wall: '#e2725b', wallDark: '#9c4433', wallLight: '#ffb59d', coral: '#ff8c69',
  sand: '#f4d8a0', pearl: '#fff6e5', gold: '#ffd166', bell: '#ffe29a',
  player: '#7ef0d4', playerDark: '#0e7c86', key: '#ffd166', gate: '#c77dff',
  tide: '#38b6d3', air: '#a8ecff', danger: '#ff6b6b', text: '#eafcff', muted: '#9fc9d8',
};
export const LEVELS = [
  { name: 'Shallows of Glass', cols: 21, rows: 15, pearls: 8, bubbles: 3, tides: 4, par: 75, air: 95 },
  { name: 'Coral Galleries', cols: 25, rows: 17, pearls: 11, bubbles: 3, tides: 7, par: 105, air: 110 },
  { name: 'The Drowned Choir', cols: 29, rows: 19, pearls: 14, bubbles: 4, tides: 10, par: 140, air: 125 },
  { name: 'Bellvault Deep', cols: 33, rows: 21, pearls: 18, bubbles: 4, tides: 13, par: 180, air: 145 },
];
export const TILE = { WALL: 1, FLOOR: 0 };
export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }

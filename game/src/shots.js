// Deterministic screenshot states (?shot=play|deep|map|win&seed=N): real game
// states reached by walking the solution, so screenshots show actual play.
import { keyOf, findPath } from './maze.js';

export function applyShotState(game, shot) {
  if (!shot) return;
  if (shot === 'deep') game.startLevel(2, game.baseSeed);
  if (shot === 'win') game.startLevel(0, game.baseSeed);
  const maze = game.maze;
  const walk = (path, upto) => {
    for (const cell of path.slice(0, upto)) {
      game.player = { ...cell };
      game.revealAround(cell, 3);
    }
    game.renderX = game.player.x;
    game.renderY = game.player.y;
  };
  if (shot === 'play') {
    // Mid-run: key in hand, some pearls gathered, map half charted, clock running.
    const toKey = findPath(maze, maze.start, maze.key);
    walk(toKey, toKey.length);
    game.hasKey = true;
    const onward = findPath(maze, maze.key, maze.gate);
    walk(onward, Math.max(2, Math.floor(onward.length * 0.55)));
    game.steps = toKey.length + Math.floor(onward.length * 0.55) + 6;
    game.elapsed = 47;
    game.air = maze.spec.air - 34;
    maze.pearls.slice(0, 3).forEach((p) => { p.got = true; });
    game.pearlsGot = 3;
    game.score = 300;
    game.state = 'playing';
    game.say('🗝 Shell key in hand — the violet gate is ahead!', 999999999);
  } else if (shot === 'deep') {
    const path = maze.solution;
    walk(path, Math.floor(path.length * 0.45));
    game.steps = Math.floor(path.length * 0.45) + 18;
    game.elapsed = 96;
    game.air = maze.spec.air - 58;
    maze.pearls.slice(0, 5).forEach((p) => { p.got = true; });
    game.pearlsGot = 5;
    game.score = 740;
    game.state = 'playing';
    game.say('≫ Tide currents shove you — ride them or fight them!', 999999999);
  } else if (shot === 'map') {
    // Nearly charted: walk most of the solution and its branches.
    walk(maze.solution, Math.floor(maze.solution.length * 0.8));
    for (let y = 0; y < maze.rows; y++)
      for (let x = 0; x < maze.cols; x++)
        if ((x * 7 + y * 13) % 5 !== 0) game.explored.add(keyOf(x, y));
    game.hasKey = true;
    maze.gate.open = true;
    game.steps = 88;
    game.elapsed = 71;
    game.air = maze.spec.air - 22;
    maze.pearls.slice(0, 6).forEach((p) => { p.got = true; });
    game.pearlsGot = 6;
    game.score = 860;
    game.state = 'playing';
    game.say('🟣 Gate open — the bell is close now!', 999999999);
  } else if (shot === 'win') {
    walk(maze.solution, maze.solution.length);
    game.hasKey = true;
    maze.gate.open = true;
    game.steps = maze.solution.length + 9;
    game.elapsed = 63;
    game.air = maze.spec.air - 48;
    maze.pearls.slice(0, 6).forEach((p) => { p.got = true; });
    game.pearlsGot = 6;
    game.score = 1180;
    game.lastStars = 3;
    game.state = 'won';
  }
  game.frozenAt = 4200; // a fixed animation clock keeps screenshot frames stable
}

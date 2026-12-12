// Canvas rendering: coral walls, glassy water, the filling map and every overlay.
import { VIEW, COLORS, formatTime, clamp } from './config.js';
import { keyOf } from './maze.js';

export function cellSize(maze) {
  return Math.min(VIEW.mazeW / maze.cols, VIEW.mazeH / maze.rows);
}
export function mazeOrigin(maze) {
  const cs = cellSize(maze);
  return { x: VIEW.mazeX + (VIEW.mazeW - cs * maze.cols) / 2, y: VIEW.mazeY + (VIEW.mazeH - cs * maze.rows) / 2, cs };
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = COLORS.panel) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  roundRect(ctx, x, y, w, h, 18); ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  roundRect(ctx, x, y, w, h, 18); ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 2; ctx.stroke();
}
function text(ctx, str, x, y, size, color = COLORS.text, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawBackdrop(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#0a3a52'); g.addColorStop(0.55, COLORS.deep); g.addColorStop(1, COLORS.abyss);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Slow god-rays and drifting motes, all from t so a frozen frame is still pretty.
  ctx.save(); ctx.globalAlpha = 0.07; ctx.fillStyle = '#bff3ff';
  for (let i = 0; i < 5; i++) {
    const x = 90 + i * 270 + Math.sin(t * 0.00021 + i) * 36;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 90, 0); ctx.lineTo(x + 230, VIEW.height); ctx.lineTo(x + 40, VIEW.height); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.save(); ctx.fillStyle = 'rgba(190,240,255,.5)';
  for (let i = 0; i < 70; i++) {
    const x = (i * 173.3) % VIEW.width;
    const y = VIEW.height - ((i * 97.7 + t * 0.012 * (1 + (i % 3))) % VIEW.height);
    ctx.beginPath(); ctx.arc(x, y, 1 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawWallCell(ctx, maze, x, y, px, py, cs, seen) {
  const inset = Math.max(1, cs * 0.045);
  const g = ctx.createLinearGradient(px, py, px, py + cs);
  g.addColorStop(0, seen ? COLORS.wallLight : '#7c5a52');
  g.addColorStop(0.35, seen ? COLORS.wall : '#5d403c');
  g.addColorStop(1, seen ? COLORS.wallDark : '#3c2b2c');
  roundRect(ctx, px + inset, py + inset, cs - inset * 2, cs - inset * 2, cs * 0.22);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(70,25,18,.55)'; ctx.lineWidth = 1; ctx.stroke();
  const decor = maze.wallDecor.get(keyOf(x, y));
  if (seen && decor !== undefined) {
    ctx.save(); ctx.translate(px + cs / 2, py + cs / 2);
    if (decor === 0) { // coral sprig
      ctx.strokeStyle = '#ffd9c9'; ctx.lineWidth = Math.max(2, cs * 0.07); ctx.lineCap = 'round';
      for (const a of [-0.7, 0, 0.7]) { ctx.beginPath(); ctx.moveTo(0, cs * 0.24); ctx.quadraticCurveTo(Math.sin(a) * cs * 0.2, 0, Math.sin(a) * cs * 0.34, -cs * 0.3); ctx.stroke(); }
    } else if (decor === 1) { // barnacle dots
      ctx.fillStyle = 'rgba(255,240,220,.85)';
      for (const [dx, dy] of [[-0.18, -0.1], [0.14, 0.05], [-0.02, 0.2]]) { ctx.beginPath(); ctx.arc(dx * cs, dy * cs, cs * 0.09, 0, Math.PI * 2); ctx.fill(); }
    } else if (decor === 2) { // seaweed
      ctx.strokeStyle = '#2fae72'; ctx.lineWidth = Math.max(2, cs * 0.08); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-cs * 0.12, cs * 0.3); ctx.quadraticCurveTo(cs * 0.16, 0, -cs * 0.08, -cs * 0.32); ctx.stroke();
    } else { // starfish
      ctx.fillStyle = '#ffb703';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, r = (i % 2 ? 0.13 : 0.3) * cs;
        ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawFloorDecor(ctx, kind, cx, cy, cs) {
  ctx.save(); ctx.translate(cx, cy); ctx.globalAlpha = 0.8;
  if (kind === 0) { ctx.strokeStyle = 'rgba(244,216,160,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, cs * 0.22, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, cs * 0.12, Math.PI, 0); ctx.stroke(); }
  else if (kind === 1) { ctx.fillStyle = 'rgba(168,236,255,.55)'; for (const [dx, dy] of [[-0.16, 0.1], [0.12, -0.14], [0.2, 0.16]]) { ctx.beginPath(); ctx.arc(dx * cs, dy * cs, cs * 0.06, 0, Math.PI * 2); ctx.fill(); } }
  else { ctx.strokeStyle = 'rgba(47,174,114,.8)'; ctx.lineWidth = Math.max(2, cs * 0.06); ctx.beginPath(); ctx.moveTo(0, cs * 0.28); ctx.quadraticCurveTo(cs * 0.18, 0, 0, -cs * 0.28); ctx.stroke(); }
  ctx.restore();
}

export function drawMaze(ctx, game, t) {
  const { maze } = game;
  const { x: ox, y: oy, cs } = mazeOrigin(maze);
  panel(ctx, VIEW.mazeX - 10, VIEW.mazeY - 10, VIEW.mazeW + 20, VIEW.mazeH + 20, '#06222f');
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const px = ox + x * cs, py = oy + y * cs;
      const explored = game.explored.has(keyOf(x, y));
      const near = Math.hypot(x - game.player.x, y - game.player.y) <= 4.2;
      if (maze.grid[y][x] === 1) { drawWallCell(ctx, maze, x, y, px, py, cs, explored || near); continue; }
      ctx.fillStyle = explored ? ((x + y) % 2 ? COLORS.explored : '#175d78') : ((x + y) % 2 ? COLORS.floor : COLORS.floorAlt);
      ctx.fillRect(px, py, cs + 0.5, cs + 0.5);
      if (!explored && !near) { ctx.fillStyle = 'rgba(3,18,28,.42)'; ctx.fillRect(px, py, cs + 0.5, cs + 0.5); }
      const decor = maze.decor.get(keyOf(x, y));
      if (decor !== undefined && explored) drawFloorDecor(ctx, decor, px + cs / 2, py + cs / 2, cs);
    }
  }
  const centre = (c) => ({ x: ox + (c.x + 0.5) * cs, y: oy + (c.y + 0.5) * cs });
  // Tide currents: animated chevrons that warn before they shove you.
  for (const tide of maze.tides) {
    const c = centre(tide);
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(Math.atan2(tide.dir.y, tide.dir.x));
    ctx.strokeStyle = COLORS.tide; ctx.lineWidth = Math.max(2.5, cs * 0.1); ctx.lineCap = 'round';
    const slide = ((t * 0.004) % 1 - 0.5) * cs * 0.22;
    for (const off of [-0.16, 0.08]) {
      ctx.beginPath(); ctx.moveTo((off - 0.12) * cs + slide, -cs * 0.2); ctx.lineTo((off + 0.12) * cs + slide, 0); ctx.lineTo((off - 0.12) * cs + slide, cs * 0.2); ctx.stroke();
    }
    ctx.restore();
  }
  for (const bubble of maze.bubbles) {
    if (bubble.used) continue;
    const c = centre(bubble), bob = Math.sin(t * 0.004 + bubble.x) * cs * 0.06;
    ctx.save(); ctx.strokeStyle = COLORS.air; ctx.fillStyle = 'rgba(168,236,255,.22)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c.x, c.y + bob, cs * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(c.x - cs * 0.11, c.y + bob - cs * 0.12, cs * 0.07, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'AIR', c.x, c.y + bob + cs * 0.02, Math.max(8, cs * 0.24), '#dff8ff', 'center', 900);
    ctx.restore();
  }
  for (const pearl of maze.pearls) {
    if (pearl.got) continue;
    const c = centre(pearl), pulse = 1 + Math.sin(t * 0.006 + pearl.x * 2 + pearl.y) * 0.12;
    ctx.save(); ctx.shadowColor = '#fff3c4'; ctx.shadowBlur = 12;
    const g = ctx.createRadialGradient(c.x - 3, c.y - 3, 1, c.x, c.y, cs * 0.24 * pulse);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, COLORS.pearl); g.addColorStop(1, '#d9b98a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, cs * 0.21 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (!game.hasKey && !maze.gate.open) {
    const c = centre(maze.key);
    ctx.save(); ctx.translate(c.x, c.y + Math.sin(t * 0.005) * 2); ctx.rotate(-0.5);
    ctx.strokeStyle = COLORS.key; ctx.lineWidth = Math.max(3, cs * 0.11); ctx.lineCap = 'round';
    ctx.shadowColor = COLORS.key; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(-cs * 0.14, 0, cs * 0.17, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(cs * 0.34, 0); ctx.moveTo(cs * 0.24, 0); ctx.lineTo(cs * 0.24, cs * 0.16); ctx.moveTo(cs * 0.34, 0); ctx.lineTo(cs * 0.34, cs * 0.2); ctx.stroke();
    ctx.restore();
  }
  // The violet tide-gate.
  {
    const c = centre(maze.gate);
    ctx.save(); ctx.translate(c.x, c.y);
    if (maze.gate.open) {
      ctx.strokeStyle = 'rgba(199,125,255,.45)'; ctx.lineWidth = 3; ctx.setLineDash([5, 5]);
      roundRect(ctx, -cs * 0.42, -cs * 0.42, cs * 0.84, cs * 0.84, 8); ctx.stroke();
    } else {
      ctx.shadowColor = COLORS.gate; ctx.shadowBlur = 16;
      roundRect(ctx, -cs * 0.44, -cs * 0.44, cs * 0.88, cs * 0.88, 9);
      ctx.fillStyle = 'rgba(88,28,135,.88)'; ctx.fill();
      ctx.strokeStyle = COLORS.gate; ctx.lineWidth = 3; ctx.stroke();
      ctx.shadowBlur = 0; ctx.strokeStyle = '#e9d5ff'; ctx.lineWidth = Math.max(2, cs * 0.07);
      for (const off of [-0.24, 0, 0.24]) { ctx.beginPath(); ctx.moveTo(off * cs, -cs * 0.34); ctx.lineTo(off * cs, cs * 0.34); ctx.stroke(); }
      text(ctx, '🔒', 0, 1, Math.max(13, cs * 0.42), '#fff', 'center');
    }
    ctx.restore();
  }
  // Exit: the sunken bell, with a beam so the goal is always worth finding.
  {
    const c = centre(maze.exit);
    const pulse = 0.5 + Math.sin(t * 0.005) * 0.5;
    ctx.save();
    const beam = ctx.createLinearGradient(c.x, oy, c.x, c.y);
    beam.addColorStop(0, 'rgba(255,224,138,0)'); beam.addColorStop(1, `rgba(255,224,138,${0.22 + pulse * 0.16})`);
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(c.x - cs * 0.16, oy); ctx.lineTo(c.x + cs * 0.16, oy); ctx.lineTo(c.x + cs * 0.55, c.y); ctx.lineTo(c.x - cs * 0.55, c.y); ctx.closePath(); ctx.fill();
    ctx.shadowColor = COLORS.gold; ctx.shadowBlur = 22 + pulse * 14;
    roundRect(ctx, c.x - cs * 0.46, c.y - cs * 0.46, cs * 0.92, cs * 0.92, 10);
    ctx.fillStyle = 'rgba(120,72,0,.82)'; ctx.fill();
    ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 3; ctx.stroke();
    ctx.shadowBlur = 0;
    text(ctx, '🔔', c.x, c.y - cs * 0.1, Math.max(16, cs * 0.52), '#fff', 'center');
    text(ctx, 'EXIT', c.x, c.y + cs * 0.3, Math.max(8, cs * 0.23), COLORS.bell, 'center', 900);
    ctx.restore();
  }
  drawPlayer(ctx, game, ox, oy, cs, t);
  for (const p of game.particles) {
    ctx.save(); ctx.globalAlpha = clamp(p.life, 0, 1); ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(ox + (p.x + 0.5) * cs, oy + (p.y + 0.5) * cs, p.r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  if (game.message && t < game.messageUntil) {
    ctx.font = '800 19px "Trebuchet MS", Verdana, sans-serif';
    const w = ctx.measureText(game.message).width + 30;
    panel(ctx, VIEW.mazeX + VIEW.mazeW / 2 - Math.max(230, w / 2 + 40), VIEW.mazeY + VIEW.mazeH - 58, Math.max(460, w + 80), 44, 'rgba(4,32,46,.92)');
    text(ctx, game.message, VIEW.mazeX + VIEW.mazeW / 2, VIEW.mazeY + VIEW.mazeH - 36, 19, COLORS.bell, 'center', 800);
  }
}

function drawPlayer(ctx, game, ox, oy, cs, t) {
  const px = ox + (game.renderX + 0.5) * cs, py = oy + (game.renderY + 0.5) * cs;
  const bob = Math.sin(t * 0.006) * cs * 0.04;
  ctx.save(); ctx.translate(px, py + bob);
  ctx.shadowColor = COLORS.player; ctx.shadowBlur = 18;
  // Diver suit body, glass helmet, lantern.
  ctx.fillStyle = COLORS.playerDark;
  roundRect(ctx, -cs * 0.24, -cs * 0.02, cs * 0.48, cs * 0.42, cs * 0.18); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.fillRect(-cs * 0.24, cs * 0.16, cs * 0.48, cs * 0.08);
  const helm = ctx.createRadialGradient(-cs * 0.1, -cs * 0.28, 2, 0, -cs * 0.16, cs * 0.34);
  helm.addColorStop(0, '#eaffff'); helm.addColorStop(0.55, '#8fe3f2'); helm.addColorStop(1, '#1b7f96');
  ctx.fillStyle = helm; ctx.beginPath(); ctx.arc(0, -cs * 0.16, cs * 0.31, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = Math.max(2, cs * 0.07); ctx.stroke();
  ctx.fillStyle = '#17323d';
  const lookX = game.facing.x * cs * 0.07, lookY = game.facing.y * cs * 0.05;
  ctx.beginPath(); ctx.arc(-cs * 0.1 + lookX, -cs * 0.18 + lookY, cs * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cs * 0.1 + lookX, -cs * 0.18 + lookY, cs * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#17323d'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(lookX, -cs * 0.08 + lookY, cs * 0.1, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.shadowColor = '#ffe29a'; ctx.shadowBlur = 20;
  ctx.fillStyle = '#ffe29a'; ctx.beginPath(); ctx.arc(cs * 0.36, cs * 0.08, cs * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawMinimap(ctx, game, x, y, w, h) {
  const { maze } = game;
  panel(ctx, x, y, w, h, '#06222f');
  text(ctx, 'MAP — fills as you swim', x + 14, y + 20, 14, COLORS.muted, 'left', 900);
  const cs = Math.min((w - 24) / maze.cols, (h - 52) / maze.rows);
  const ox = x + (w - cs * maze.cols) / 2, oy = y + 36 + (h - 48 - cs * maze.rows) / 2;
  for (let cy = 0; cy < maze.rows; cy++) for (let cx = 0; cx < maze.cols; cx++) {
    if (!game.explored.has(keyOf(cx, cy))) continue;
    ctx.fillStyle = maze.grid[cy][cx] === 1 ? '#c65f49' : '#1d7d99';
    ctx.fillRect(ox + cx * cs, oy + cy * cs, cs + 0.4, cs + 0.4);
  }
  const dot = (c, color, r = 4) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(ox + (c.x + 0.5) * cs, oy + (c.y + 0.5) * cs, r, 0, Math.PI * 2); ctx.fill(); };
  dot(maze.exit, COLORS.gold, 5);
  if (!maze.gate.open) dot(maze.gate, COLORS.gate, 4);
  if (!game.hasKey && !maze.gate.open && game.explored.has(keyOf(maze.key.x, maze.key.y))) dot(maze.key, COLORS.key, 4);
  dot(game.player, '#ffffff', 5); dot(game.player, COLORS.player, 3.4);
  const pct = Math.round(100 * game.explored.size / (maze.cols * maze.rows));
  text(ctx, `${pct}% charted`, x + w - 14, y + 20, 14, COLORS.bell, 'right', 900);
}

export function drawSidebar(ctx, game, t) {
  const x = 936, w = 316;
  panel(ctx, x, 28, w, 664);
  text(ctx, '🌊 TIDEGLASS', x + w / 2, 62, 31, COLORS.text, 'center', 900);
  text(ctx, 'M A Z E', x + w / 2, 94, 22, COLORS.gold, 'center', 900);
  text(ctx, `Depth ${game.level + 1} · ${game.maze.spec.name}`, x + w / 2, 122, 15, COLORS.muted, 'center', 700);
  const rows = [
    ['⏱ TIME', formatTime(game.elapsed), `par ${formatTime(game.maze.spec.par)}`],
    ['👣 STEPS', String(game.steps), `best path ${game.maze.solution.length - 1}`],
    ['🦪 PEARLS', `${game.pearlsGot} / ${game.maze.pearls.length}`, `score ${game.score}`],
    ['🗝 SHELL KEY', game.maze.gate.open ? 'gate open' : game.hasKey ? 'in hand' : 'not found', 'opens violet gate'],
  ];
  rows.forEach(([label, value, note], i) => {
    const y = 152 + i * 52;
    roundRect(ctx, x + 16, y, w - 32, 44, 12);
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.045)' : 'rgba(126,240,212,.09)'; ctx.fill();
    text(ctx, label, x + 28, y + 22, 14, COLORS.muted, 'left', 900);
    text(ctx, value, x + w - 28, y + 16, 20, COLORS.text, 'right', 900);
    text(ctx, note, x + w - 28, y + 33, 11, COLORS.muted, 'right', 600);
  });
  // Air gauge: the cost of a wrong turn.
  const airY = 368, frac = clamp(game.air / game.maze.spec.air, 0, 1);
  text(ctx, '🫧 AIR', x + 16, airY, 14, COLORS.muted, 'left', 900);
  text(ctx, `${Math.ceil(game.air)}s`, x + w - 16, airY, 15, frac < 0.25 ? COLORS.danger : COLORS.air, 'right', 900);
  roundRect(ctx, x + 16, airY + 14, w - 32, 16, 8); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill();
  roundRect(ctx, x + 16, airY + 14, (w - 32) * frac, 16, 8);
  ctx.fillStyle = frac < 0.25 ? COLORS.danger : COLORS.tide; ctx.fill();
  drawMinimap(ctx, game, x + 16, 424, w - 32, 168);
  text(ctx, 'WASD / arrows swim · click to pathfind', x + w / 2, 616, 13, COLORS.muted, 'center', 700);
  text(ctx, 'R restart · P pause · M sound · H help', x + w / 2, 638, 13, COLORS.muted, 'center', 700);
  const dx = game.maze.exit.x - game.player.x, dy = game.maze.exit.y - game.player.y;
  const dist = Math.abs(dx) + Math.abs(dy);
  const arrow = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '→' : '←') : (dy > 0 ? '↓' : '↑');
  text(ctx, `🔔 bell ${arrow} ${dist} cells`, x + w / 2, 664, 15, COLORS.bell, 'center', 900);
}

export function drawHeader(ctx, game) {
  text(ctx, 'Find the shell key, open the violet gate, ring the sunken bell 🔔', 28, 34, 24, COLORS.text, 'left', 900);
  text(ctx, 'Pearls are optional treasure · tide chevrons shove you · air bubbles refill your tank', 28, 62, 15, COLORS.muted, 'left', 600);
}

export function drawOverlay(ctx, game, t) {
  if (game.state === 'playing') return;
  ctx.save(); ctx.fillStyle = 'rgba(2,16,26,.62)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 620, h = game.state === 'help' ? 470 : 400, x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(7,42,60,.97)');
  const cx = VIEW.width / 2;
  if (game.state === 'title') {
    text(ctx, '🌊 TIDEGLASS MAZE 🔔', cx, y + 66, 42, COLORS.text, 'center', 900);
    text(ctx, 'A sunken bell. A coral labyrinth. One tank of air.', cx, y + 108, 19, COLORS.muted, 'center', 700);
    const lines = [
      '🗝  Grab the golden shell key hidden in a dead end',
      '🟣  Open the violet tide-gate on the way to the exit',
      '🦪  Pearls raise your score — dead ends hide the best ones',
      '🫧  Air drains as you swim; bubbles refill it, wrong turns cost you',
      '🗺  Your map fills in as you explore. Time and steps are counted.',
    ];
    lines.forEach((line, i) => text(ctx, line, cx, y + 158 + i * 34, 17, COLORS.text, 'center', 700));
    const pulse = 0.75 + Math.sin(t * 0.006) * 0.25;
    ctx.save(); ctx.globalAlpha = pulse;
    roundRect(ctx, cx - 170, y + h - 78, 340, 52, 16); ctx.fillStyle = COLORS.gold; ctx.fill();
    text(ctx, '▶  PRESS ENTER OR CLICK TO DIVE', cx, y + h - 52, 19, '#4a2c00', 'center', 900);
    ctx.restore();
  } else if (game.state === 'won') {
    text(ctx, '🔔 THE BELL RINGS! 🔔', cx, y + 62, 40, COLORS.gold, 'center', 900);
    text(ctx, `Depth ${game.level + 1} cleared — ${game.maze.spec.name}`, cx, y + 102, 18, COLORS.muted, 'center', 700);
    const stars = game.lastStars || 1;
    text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), cx, y + 146, 44, COLORS.gold, 'center', 900);
    const rows = [
      ['Time', `${formatTime(game.elapsed)}  (par ${formatTime(game.maze.spec.par)})`],
      ['Steps', `${game.steps}  (shortest ${game.maze.solution.length - 1})`],
      ['Pearls', `${game.pearlsGot} / ${game.maze.pearls.length}`],
      ['Score', String(game.score)],
    ];
    rows.forEach(([k, v], i) => {
      text(ctx, k, cx - 150, y + 198 + i * 36, 18, COLORS.muted, 'left', 800);
      text(ctx, v, cx + 150, y + 198 + i * 36, 18, COLORS.text, 'right', 900);
    });
    roundRect(ctx, cx - 190, y + h - 72, 380, 50, 16); ctx.fillStyle = COLORS.player; ctx.fill();
    text(ctx, game.level + 1 < 4 ? '▼  ENTER: DIVE DEEPER' : '↻  ENTER: NEW EXPEDITION', cx, y + h - 47, 19, '#06333a', 'center', 900);
  } else if (game.state === 'lost') {
    text(ctx, '🫧 OUT OF AIR', cx, y + 80, 42, COLORS.danger, 'center', 900);
    text(ctx, 'The tide carries you back to the shallows…', cx, y + 126, 19, COLORS.muted, 'center', 700);
    text(ctx, `You charted ${Math.round(100 * game.explored.size / (game.maze.cols * game.maze.rows))}% of the maze in ${formatTime(game.elapsed)} and ${game.steps} steps.`, cx, y + 176, 17, COLORS.text, 'center', 700);
    text(ctx, 'Tip: bubbles refill air. The map remembers where you have been.', cx, y + 214, 16, COLORS.muted, 'center', 600);
    roundRect(ctx, cx - 170, y + h - 84, 340, 52, 16); ctx.fillStyle = COLORS.gold; ctx.fill();
    text(ctx, '↻  ENTER: TRY AGAIN', cx, y + h - 58, 20, '#4a2c00', 'center', 900);
  } else if (game.state === 'paused') {
    text(ctx, '⏸ PAUSED', cx, y + 120, 44, COLORS.text, 'center', 900);
    text(ctx, 'The water holds its breath.', cx, y + 168, 18, COLORS.muted, 'center', 700);
    text(ctx, 'P or Enter to keep swimming', cx, y + 230, 18, COLORS.bell, 'center', 800);
  } else if (game.state === 'help') {
    text(ctx, 'HOW TO PLAY', cx, y + 52, 34, COLORS.text, 'center', 900);
    const lines = [
      'Swim: WASD or arrow keys (hold to keep going)',
      'Mouse: click any corridor and you pathfind there',
      'Goal: shell key 🗝 → violet gate 🟣 → sunken bell 🔔 EXIT',
      'Pearls 🦪 score points; most hide in dead ends',
      'Tide chevrons ≫ shove you one cell — use or avoid them',
      'Air 🫧 drains over time; swim through bubbles to refill',
      'The sidebar map fills as you explore; time & steps count',
      'R restart depth · P pause · M mute · H close help',
    ];
    lines.forEach((line, i) => text(ctx, line, cx, y + 108 + i * 38, 17, COLORS.text, 'center', 700));
  }
  ctx.restore();
}

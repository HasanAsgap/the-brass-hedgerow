// THE BRASS HEDGEROW — deterministic maze generation + solvability (shared by game & gatekeeper)
(function (root) {
  "use strict";
  function rng(seed) { let a = seed >>> 0; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const LEVELS = [
    { name: "I. The Seedling Court", cols: 15, rows: 11, keys: 2, wardens: 1, pollen: 14, time: 150, hue: 96 },
    { name: "II. Pollen Arcade", cols: 17, rows: 11, keys: 2, wardens: 1, pollen: 18, time: 150, hue: 84 },
    { name: "III. The Sunken Orangery", cols: 17, rows: 13, keys: 3, wardens: 2, pollen: 20, time: 170, hue: 72 },
    { name: "IV. Clockwork Topiary", cols: 19, rows: 13, keys: 3, wardens: 2, pollen: 22, time: 170, hue: 58 },
    { name: "V. The Gilded Labyrinth", cols: 19, rows: 15, keys: 3, wardens: 3, pollen: 24, time: 190, hue: 46 },
    { name: "VI. Nightshade Rows", cols: 21, rows: 15, keys: 3, wardens: 3, pollen: 26, time: 190, hue: 128 },
    { name: "VII. The Flooded Parterre", cols: 21, rows: 15, keys: 4, wardens: 3, pollen: 28, time: 210, hue: 160 },
    { name: "VIII. Ember Conservatory", cols: 23, rows: 15, keys: 4, wardens: 4, pollen: 30, time: 210, hue: 24 },
    { name: "IX. Heart of the Hedgerow", cols: 23, rows: 17, keys: 4, wardens: 4, pollen: 34, time: 240, hue: 42 },
  ];
  // grid cells: 1=hedge wall, 0=path. Recursive-backtracker on odd lattice + braiding loops.
  function generate(levelIdx) {
    const L = LEVELS[levelIdx], cols = L.cols, rows = L.rows;
    const rand = rng(0xB0A55 + levelIdx * 7919);
    const g = Array.from({ length: rows }, () => Array(cols).fill(1));
    const stack = [[1, 1]]; g[1][1] = 0;
    const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
    while (stack.length) {
      const [x, y] = stack[stack.length - 1];
      const opts = dirs.filter(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && g[ny][nx] === 1; });
      if (!opts.length) { stack.pop(); continue; }
      const [dx, dy] = opts[Math.floor(rand() * opts.length)];
      g[y + dy / 2][x + dx / 2] = 0; g[y + dy][x + dx] = 0; stack.push([x + dx, y + dy]);
    }
    // braid: knock extra walls to create loops/shortcuts (routing decisions)
    let loops = Math.floor(cols * rows / 28);
    while (loops > 0) {
      const x = 1 + Math.floor(rand() * (cols - 2)), y = 1 + Math.floor(rand() * (rows - 2));
      if (g[y][x] === 1 && ((g[y][x - 1] === 0 && g[y][x + 1] === 0) || (g[y - 1][x] === 0 && g[y + 1][x] === 0))) { g[y][x] = 0; loops--; }
    }
    const start = { x: 1, y: 1 }, exit = { x: cols - 2, y: rows - 2 };
    g[start.y][start.x] = 0; g[exit.y][exit.x] = 0;
    const dist = bfs(g, start);
    // keys: far, spread-out reachable cells (dead-end-ish preferred)
    const cells = [];
    for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++)
      if (g[y][x] === 0 && dist[y][x] > 6 && !(x === exit.x && y === exit.y)) cells.push({ x, y, d: dist[y][x] });
    cells.sort((a, b) => b.d - a.d);
    const keys = [];
    for (const c of cells) { if (keys.length >= L.keys) break; if (keys.every(k => Math.abs(k.x - c.x) + Math.abs(k.y - c.y) >= 6)) keys.push({ x: c.x, y: c.y }); }
    // pollen orbs spread on paths
    const shuffled = cells.filter(c => !keys.some(k => k.x === c.x && k.y === c.y)).sort(() => rand() - 0.5);
    const pollen = shuffled.slice(0, L.pollen).map(c => ({ x: c.x, y: c.y }));
    // wardens spawn far from start
    const wardens = [];
    for (const c of cells) { if (wardens.length >= L.wardens) break; if (c.d > 14 && wardens.every(w => Math.abs(w.x - c.x) + Math.abs(w.y - c.y) >= 7)) wardens.push({ x: c.x, y: c.y }); }
    return { grid: g, cols, rows, start, exit, keys, pollen, wardens, level: L };
  }
  function bfs(g, s) {
    const rows = g.length, cols = g[0].length;
    const d = Array.from({ length: rows }, () => Array(cols).fill(-1));
    const q = [[s.x, s.y]]; d[s.y][s.x] = 0;
    while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && g[ny][nx] === 0 && d[ny][nx] === -1) { d[ny][nx] = d[y][x] + 1; q.push([nx, ny]); } } }
    return d;
  }
  function pathTo(g, s, t) {
    const rows = g.length, cols = g[0].length;
    const prev = new Map(), q = [[s.x, s.y]], seen = new Set([s.x + "," + s.y]);
    while (q.length) { const [x, y] = q.shift(); if (x === t.x && y === t.y) { const p = []; let cur = [x, y]; while (cur) { p.unshift({ x: cur[0], y: cur[1] }); cur = prev.get(cur[0] + "," + cur[1]); } return p; }
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx = x + dx, ny = y + dy, k = nx + "," + ny; if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && g[ny][nx] === 0 && !seen.has(k)) { seen.add(k); prev.set(k, [x, y]); q.push([nx, ny]); } } }
    return null;
  }
  const api = { LEVELS, generate, bfs, pathTo, rng };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MazeCore = api;
})(typeof window !== "undefined" ? window : globalThis);

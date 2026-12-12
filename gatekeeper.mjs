// Hostile gatekeeper: exit 1 on any failure. Run: node gatekeeper.mjs
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const MazeCore = require("./game/maze.js");
let fail = 0;
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
// 1) every garden solvable: start -> each key -> gate, wardens & pollen reachable
for (let i = 0; i < 9; i++) {
  const M = MazeCore.generate(i), d = MazeCore.bfs(M.grid, M.start);
  ok(d[M.exit.y][M.exit.x] > 10, `garden ${i + 1} gate reachable, shortest path ${d[M.exit.y][M.exit.x]}`);
  ok(M.keys.length === M.level.keys && M.keys.every(k => d[k.y][k.x] > 0), `garden ${i + 1} all ${M.keys.length} seed-keys reachable`);
  ok(M.wardens.length === M.level.wardens && M.wardens.every(w => d[w.y][w.x] > 10), `garden ${i + 1} ${M.wardens.length} wardens placed far & reachable`);
  ok(M.pollen.every(p => d[p.y][p.x] > 0), `garden ${i + 1} all ${M.pollen.length} pollen reachable`);
  const again = MazeCore.generate(i);
  ok(JSON.stringify(again.grid) === JSON.stringify(M.grid), `garden ${i + 1} deterministic`);
}
// 2) offline purity + entry contract
const files = ["game/index.html", "game/style.css", "game/maze.js", "game/game.js", "README.md", "main.ts"];
for (const f of files) {
  let s = readFileSync(new URL(f, import.meta.url), "utf8");
  if (f === "README.md") s = s.replace(/https:\/\/make\.fun\/[^\s)]+/g, ""); // live badges/links only, game stays offline
  ok(!/https?:\/\/|fetch\(|XMLHttpRequest|WebSocket|@import|url\(http/.test(s), `${f} no external requests`);
  ok(!/coming soon|placeholder|lorem/i.test(s), `${f} no placeholder text`);
}
const html = readFileSync(new URL("game/index.html", import.meta.url), "utf8");
ok(html.includes('src="game.js"') && html.includes('src="maze.js"') && html.includes('href="style.css"'), "index.html wires local assets, relative paths");
const game = readFileSync(new URL("game/game.js", import.meta.url), "utf8");
for (const feat of ["winLevel", "hurt(", "pulseCd", "markers", "drawMinimap", "wardenStep", "stamina"])
  ok(game.includes(feat), `game.js implements ${feat}`);
// 3) size / file limits (<20MB, <=100 files, no file >10MB) + 4 screenshots
let total = 0, count = 0;
const walk = (dir) => { for (const e of readdirSync(dir, { withFileTypes: true })) {
  if (e.name === ".git") continue; const p = dir + "/" + e.name;
  if (e.isDirectory()) walk(p); else { const s = statSync(p).size; total += s; count++; ok(s < 10e6, `${p} < 10MB (${s}B)`); } } };
walk(new URL(".", import.meta.url).pathname.replace(/\/$/, ""));
ok(total < 20e6 && count <= 100, `bundle ${count} files, ${(total / 1024).toFixed(0)}KB < 20MB`);
const shots = readdirSync(new URL("screenshots", import.meta.url)).filter(f => f.endsWith(".png"));
ok(shots.length >= 4, `screenshots: ${shots.length} PNG >= 4`);
console.log(fail ? `\nGATEKEEPER RED: ${fail} failures` : "\nGATEKEEPER GREEN: all checks passed");
process.exit(fail ? 1 : 0);

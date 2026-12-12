// THE BRASS HEDGEROW — hand-in program (Node 22+, standard library only).
// Copies game/ and screenshots/ beside this file to the output directory
// (/output in the grader, $MAKEFUN_OUTPUT_DIR elsewhere) and writes
// dossier.json, the summary the judge reads. Run: node main.ts
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(out, { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
if (existsSync(join(here, "screenshots")))
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });

function inventory(dir: string, base = dir): { path: string; bytes: number }[] {
  const rows: { path: string; bytes: number }[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) rows.push(...inventory(p, base));
    else rows.push({ path: relative(base, p), bytes: statSync(p).size });
  }
  return rows.sort((a, b) => a.path.localeCompare(b.path));
}
const gameFiles = inventory(join(here, "game"));
const shots = existsSync(join(here, "screenshots")) ? inventory(join(here, "screenshots")) : [];
const readme = readFileSync(join(here, "README.md"), "utf8");

const dossier = {
  title: "THE BRASS HEDGEROW — 9 clockwork gardens, seed-keys, beetle wardens, 1 way out",
  summary:
    "An original offline maze game across nine clockwork gardens. Gather every brass seed-key hidden in the far rows, " +
    "outrun patrolling beetle wardens that chase on sight, spend lantern pulses to reveal key directions, manage sprint " +
    "stamina and a garden clock, collect pollen, and slip through the brass gate. Braided mazes with loops and shortcuts " +
    "make routing a real decision; every garden is seed-generated and gatekeeper-proven solvable (start to each key to gate).",
  how_to_play:
    "Arrows/WASD walk, Shift sprint, Space lantern pulse, M chalk marker, P pause, R restart, Enter next garden, " +
    "Q sound (starts muted), 1-9 revisit unlocked gardens. Win a garden by collecting all seed-keys and reaching the gate; " +
    "lose a heart when a warden touches you or the clock runs out; lose all 3 hearts and the garden claims you.",
  entrypoint: "game/index.html",
  screenshots: shots.map((s) => "screenshots/" + s.path),
  game_files: gameFiles,
  total_game_bytes: gameFiles.reduce((n, f) => n + f.bytes, 0),
  readme_excerpt: readme.slice(0, 4000),
};
writeFileSync(join(out, "dossier.json"), JSON.stringify(dossier, null, 2));
console.log("dossier.json written:", dossier.title);
console.log("game files:", gameFiles.length, "screenshots:", shots.length);

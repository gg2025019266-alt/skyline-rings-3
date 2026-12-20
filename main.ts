// Skyline Rings — entry dossier generator (Node 22, type-stripping).
// Validates the static game package (entry page present, 3-4 real JPEG
// screenshots, no external URLs or network APIs in game files, LICENSE
// present), copies game/ + screenshots/ to the output directory, and
// writes dossier.json with the vendored buildDossier, byte for byte the
// way the scorer recomputes it.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || join(root, "out");

interface Check { name: string; ok: boolean; detail: string }
const checks: Check[] = [];
const check = (name: string, ok: boolean, detail: string) => checks.push({ name, ok, detail });

function walk(dir: string, base = ""): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    const rel = base ? base + "/" + name : name;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full, rel));
    else out.push(rel);
  }
  return out;
}

const gameDir = join(root, "game");
const shotDir = join(root, "screenshots");
check("index_html", existsSync(join(gameDir, "index.html")), "game/index.html present");
check("license", existsSync(join(root, "LICENSE")), "MIT LICENSE present");

const gameFiles = walk(gameDir);
check("game_files", gameFiles.includes("src/game.js") && gameFiles.includes("src/style.css"), gameFiles.join(", "));
let external = 0;
for (const rel of gameFiles) {
  if (!/\.(html|js|css)$/.test(rel)) continue;
  const text = readFileSync(join(gameDir, rel), "utf8");
  const urls = text.match(/https?:\/\/[^\s"'()]+/g) || [];
  external += urls.length;
  if (/fetch\(|XMLHttpRequest|WebSocket|sendBeacon/.test(text)) external++;
}
check("offline", external === 0, gameFiles.length + " game files, " + external + " external/network refs");

const shots = readdirSync(shotDir).filter((f) => /\.jpe?g$/i.test(f)).sort();
check("screenshots", shots.length >= 3 && shots.length <= 4, shots.length + " screenshots: " + shots.join(", "));
let shotsOk = shots.length > 0;
for (const s of shots) {
  const buf = readFileSync(join(shotDir, s));
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8;
  if (!isJpeg || buf.length > 262144) shotsOk = false;
}
check("screenshot_caps", shotsOk, "all JPEG, each <= 256 KiB");

mkdirSync(outDir, { recursive: true });
cpSync(gameDir, join(outDir, "game"), { recursive: true });
cpSync(shotDir, join(outDir, "screenshots"), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, "dossier.json"), dossier);
check("dossier", dossier.length > 0, "dossier.json " + dossier.length + " bytes");

let failed = 0;
for (const c of checks) {
  console.log((c.ok ? "PASS" : "FAIL") + " " + c.name + " — " + c.detail);
  if (!c.ok) failed++;
}
if (failed) { console.error(failed + " check(s) failed"); process.exit(1); }
console.log("Skyline Rings package OK (" + checks.length + " checks) -> " + outDir);

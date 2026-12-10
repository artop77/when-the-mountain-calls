// main.ts — hand in the game: copy game/ and screenshots/ from beside this
// file to /output and write /output/dossier.json with the kit's game library,
// unchanged. Node 22, standard library only. It runs twice, and both runs
// write the same bytes: nothing here reads the clock, the network or the
// environment beyond MAKEFUN_OUTPUT_DIR, which only stands in for /output
// outside the grader's container.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all,
// or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`main.ts: dossier.json written (${dossier.length.toLocaleString('en-US')} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    for (const line of quickRefusals(out)) console.error(`  ${line}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// A short second opinion when buildDossier refuses: every cap the entry
// breaks, one line each, so the refusal can be fixed without guessing.
function quickRefusals(dir: string): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  let entries = 0;
  let bytes = 0;
  const walk = (path: string, rel: string) => {
    for (const e of readdirSync(path, { withFileTypes: true })) {
      entries += 1;
      const child = join(path, e.name);
      const childRel = rel === '' ? e.name : `${rel}/${e.name}`;
      if (Buffer.byteLength(childRel) > 1000) {
        found.push(`dossier cap: game/${childRel} is a path over 1000 bytes`);
      }
      if (e.isDirectory()) walk(child, childRel);
      else if (e.isFile()) bytes += lstatSync(child).size;
      else found.push(`dossier: game/${childRel} is a symbolic link or special file`);
    }
  };
  try {
    walk(join(dir, 'game'), '');
  } catch {
    found.push('dossier: game/ cannot be read');
  }
  if (entries > 993) found.push(`dossier cap: game/ has ${n(entries)} files and directories (max 993)`);
  if (bytes > 50331648) found.push(`dossier cap: game/'s files come to ${n(bytes)} bytes (max 48 MiB)`);
  try {
    const indexBytes = lstatSync(join(dir, 'game', 'index.html')).size;
    if (indexBytes > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: game/index.html is ${n(indexBytes)} bytes (max 1 MiB)`);
    }
  } catch {
    found.push('dossier: game/index.html is missing');
  }
  try {
    const shots = readdirSync(join(dir, 'screenshots'), { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max 4)`);
    for (const name of shots) {
      const size = lstatSync(join(dir, 'screenshots', name)).size;
      if (size > 262144) found.push(`dossier cap: screenshots/${name} is ${n(size)} bytes (max 256 KiB)`);
    }
  } catch {
    found.push('dossier: screenshots/ cannot be read');
  }
  return found;
}

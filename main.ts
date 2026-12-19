// main.ts — hand-in program for "Senja di Atas Selat" (Node 22, stdlib only).
// Copies this repository's game/ and screenshots/ into the output directory
// (MAKEFUN_OUTPUT_DIR locally, /output in the grader) and writes dossier.json
// with the vendored make.fun library. The output directory itself is never
// deleted; only the entries inside it are cleared, so a mounted /output and
// its permissions survive. Output names are plain: game/, screenshots/,
// dossier.json directly inside the output directory. Two runs over the same
// repository write identical bytes.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: text_max_bytes shapes the dossier text; the rest refuse
// an entry the gate would refuse (screenshot count/size, game tree limits).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function clearInside(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function describeRefusal(err: Error): string {
  const lines = [`main.ts: dossier refused: ${err.message}`];
  const shotsDir = join(outputDir, 'screenshots');
  if (existsSync(shotsDir)) {
    for (const name of readdirSync(shotsDir).sort()) {
      const bytes = statSync(join(shotsDir, name)).size;
      lines.push(`  screenshots/${name}: ${bytes} bytes (max ${caps.screenshots?.max_bytes})`);
    }
  }
  lines.push(`  caps: text ${caps.text_max_bytes} bytes, screenshots max ${caps.screenshots?.max}, ` +
    `game max ${caps.game_max_files} files / ${caps.game_max_bytes} bytes / path ${caps.game_path_max_bytes} bytes`);
  return lines.join('\n');
}

clearInside(outputDir);
cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoDir, 'screenshots'))) {
  cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log('main.ts: wrote game/, screenshots/ and dossier.json to ' + outputDir);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(describeRefusal(err));
  process.exitCode = 1;
}

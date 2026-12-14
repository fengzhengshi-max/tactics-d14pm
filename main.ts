// Ember Banner — entry program for make.fun's "Make the best turn-based
// tactics game" bounty (Node 22, standard library only).
//
// The game itself is the static site under game/ (open game/index.html in a
// desktop browser; no network, no build step). This program hands it in: it
// copies game/ and screenshots/ next to itself into the output directory
// (/output in the grader, or $MAKEFUN_OUTPUT_DIR locally) and writes
// dossier.json there with the vendored make.fun library, exactly as the
// kit's starter does. Caps below mirror the scorer's published limits so a
// local run refuses anything the gate would refuse.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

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
  console.log(`Ember Banner handed in: game/ + screenshots/ copied to ${out}, dossier.json ${dossier.length} bytes.`);
  console.log('Play it by opening game/index.html in a desktop browser.');
} catch (err) {
  if (err instanceof DossierError) {
    console.error('Dossier refused:', err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

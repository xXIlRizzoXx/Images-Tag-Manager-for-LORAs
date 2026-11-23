/* ITALIANO: PROVA CHE LE PROVE NON DIPENDANO DA UN NODE CHE TOGLIE I TIPI TYPESCRIPT DA SOLO
   Da Node 22.18 / 23.6 import() di un file .ts funziona senza opzioni, perche' Node toglie i tipi da
   solo; con Node 20 o un Node 22 piu' vecchio da' ERR_UNKNOWN_FILE_EXTENSION. Il progetto non
   dichiara una versione minima di Node: una prova che importa un .ts direttamente fallisce solo su
   quei computer, e con lei "npm test" e "npm run electron:build". Le prove caricano i sorgenti .ts
   passando da esbuild.
   Prima una guardia leggeva il testo delle prove cercando i modi di caricare un .ts, e a ogni giro
   ne restava fuori uno (il percorso passato a una funzione, quello in un ciclo, createRequire con un
   altro nome). Ora scripts/run-tests.mjs fa girare ogni prova senza la rimozione dei tipi: una prova
   che carica un .ts, in qualunque modo, fallisce nella suite come su Node 20. Qui si prova che e'
   vero, facendo girare run-tests su prove finte che caricano un .ts nei modi che la vecchia guardia
   non vedeva (e in un processo figlio), accanto a una che non lo fa.
   Uso:  node scripts/test-tests-without-type-stripping.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST THAT THE TESTS DO NOT DEPEND ON A NODE THAT STRIPS TYPESCRIPT TYPES ON ITS OWN
   Since Node 22.18 / 23.6 import() of a .ts file works without flags, because Node strips the types;
   on Node 20 or an older Node 22 it gives ERR_UNKNOWN_FILE_EXTENSION. The project declares no minimum
   Node version: a test that imports a .ts directly fails only on those computers, and with it
   "npm test" and "npm run electron:build". Tests load the .ts sources through esbuild.
   A guard used to read the tests' text looking for the ways to load a .ts, and each round one was
   left out (the path passed to a function, the one in a loop, createRequire under another name). Now
   scripts/run-tests.mjs runs every test without type stripping: a test that loads a .ts, in any way,
   fails in the suite as on Node 20. Here that is proved, by running run-tests on fake tests that load a
   .ts in the ways the old guard did not see (and in a child process), next to one that does not.
   Usage:  node scripts/test-tests-without-type-stripping.mjs      (exits with code 1 if anything is off) */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const cartella = path.dirname(fileURLToPath(import.meta.url));
const radice = path.resolve(cartella, '..');
const { dice, esito } = creaControlli();
const TS = JSON.stringify(path.join(radice, 'src', 'utils', 'backdropClose.ts'));

// ITALIANO: premessa: con l'opzione un .ts importato direttamente non si carica davvero.
// ENGLISH: premise: with the flag a directly imported .ts really does not load.
if (process.allowedNodeEnvironmentFlags.has('--experimental-strip-types')) {
    const p = spawnSync(process.execPath, ['--no-experimental-strip-types', '--input-type=module', '-e',
        `import { pathToFileURL } from 'node:url'; try { await import(pathToFileURL(${TS}).href); console.log('CARICATO'); } catch (e) { console.log(e && e.code); }`],
    { cwd: radice, encoding: 'utf8' });
    dice('premessa: con --no-experimental-strip-types un .ts non si carica', 'ERR_UNKNOWN_FILE_EXTENSION', String(p.stdout).trim());
}

// ITALIANO: le prove finte: ognuna esce con 0 se il .ts si carica. Nella suite devono fallire tutte,
//           tranne quella che non carica niente.
// ENGLISH: the fake tests: each exits with 0 if the .ts loads. In the suite they must all fail,
//          except the one that loads nothing.
const testa = `import path from 'node:path';\nimport { pathToFileURL } from 'node:url';\n`;
const finte = {
    'test-a-percorso-in-una-funzione.mjs': `${testa}const carica = (file) => import(pathToFileURL(file).href);\nawait carica(${TS});\n`,
    'test-b-percorso-in-un-ciclo.mjs': `${testa}for (const file of [${TS}]) await import(pathToFileURL(file).href);\n`,
    'test-c-createrequire-con-un-altro-nome.mjs': `import { createRequire as nuovo } from 'node:module';\nconst prendi = nuovo(import.meta.url);\nprendi(${TS});\n`,
    'test-d-in-un-processo-figlio.mjs': `import { spawnSync } from 'node:child_process';\nconst r = spawnSync(process.execPath, ['--input-type=module', '-e', "import { pathToFileURL } from 'node:url'; await import(pathToFileURL(" + JSON.stringify(${TS}) + ").href);"], { encoding: 'utf8' });\nprocess.exit(r.status);\n`,
    'test-e-nessun-ts.mjs': `${testa}console.log(path.basename(pathToFileURL('x.mjs').href));\n`,
};
const prova = fs.mkdtempSync(path.join(os.tmpdir(), 'itm-prove-senza-tipi-'));
try {
    for (const [nome, testo] of Object.entries(finte)) fs.writeFileSync(path.join(prova, nome), testo);
    const r = spawnSync(process.execPath, [path.join(cartella, 'run-tests.mjs'), prova], { cwd: radice, encoding: 'utf8' });
    const righe = String(r.stdout || '').split('\n');
    const esitoDi = (nome) => (righe.find(l => l.includes(nome)) || '').trim().split(/\s+/)[0] || 'ASSENTE';
    for (const nome of Object.keys(finte)) {
        dice(`nella suite: ${nome}`, nome === 'test-e-nessun-ts.mjs' ? 'PASSA' : 'FALLISCE', esitoDi(nome));
    }
    dice('la suite con le prove finte esce con un errore', 1, r.status);
} finally {
    fs.rmSync(prova, { recursive: true, force: true });
}

process.exit(esito());

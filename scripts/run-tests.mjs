/* ITALIANO: ESEGUE TUTTE LE PROVE AUTOMATICHE DEL PROGETTO
   Lancia uno dopo l'altro tutti i file scripts/test-*.mjs e dice quali passano. Un test nuovo
   entra da solo: basta chiamarlo test-<qualcosa>.mjs e farlo uscire con codice 1 se fallisce.
   Le prove NON devono usare la rete, il Cestino di Windows, %APPDATA% o aprire finestre.
   Le prove girano senza la rimozione dei tipi TypeScript di Node (vedi sotto).
   Uso:  node scripts/run-tests.mjs [cartella]   (esce con codice 1 se anche una sola prova fallisce;
         la cartella, per le prove della guardia, sostituisce scripts/)

   ENGLISH: RUNS EVERY AUTOMATED TEST OF THE PROJECT
   Runs every scripts/test-*.mjs file in turn and reports which pass. A new test joins on its
   own: name it test-<something>.mjs and make it exit with code 1 on failure.
   Tests must NOT use the network, the Windows Recycle Bin, %APPDATA%, or open any window.
   Tests run without Node's TypeScript type stripping (see below).
   Usage:  node scripts/run-tests.mjs [folder]   (exits with code 1 if even one test fails; the folder,
           for the guard's tests, replaces scripts/) */

import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cartella = process.argv[2] ? path.resolve(process.argv[2]) : path.join(radice, 'scripts');
const prove = readdirSync(cartella).filter(f => /^test-.+\.mjs$/.test(f)).sort();

// ITALIANO: da Node 22.18 / 23.6 import() e require() di un file .ts funzionano senza opzioni, perche'
//           Node toglie i tipi da solo; con Node 20 o un Node 22 piu' vecchio no. Il progetto non
//           dichiara una versione minima di Node: le prove caricano i sorgenti .ts passando da esbuild.
//           Perche' una prova che li carica direttamente (in qualunque modo: percorso scritto, in una
//           variabile, passato a una funzione, in un ciclo, con createRequire...) fallisca QUI e non solo
//           su quei computer, ogni prova gira con --no-experimental-strip-types messo nelle opzioni
//           d'ambiente, che valgono anche per i processi Node che la prova lancia. Su un Node che non
//           ha l'opzione la rimozione dei tipi non c'e' proprio. La prova di questa regola e'
//           test-tests-without-type-stripping.mjs.
// ENGLISH: since Node 22.18 / 23.6 import() and require() of a .ts file work without flags, because
//          Node strips the types itself; with Node 20 or an older Node 22 they do not. The project
//          declares no minimum Node version: the tests load the .ts sources through esbuild. So that a
//          test loading them directly (in any way: written path, in a variable, passed to a function, in
//          a loop, with createRequire...) fails HERE and not only on those computers, every test runs
//          with --no-experimental-strip-types put in the environment options, which also apply to the
//          Node processes the test starts. On a Node without the flag there is no type stripping at all.
//          The test of this rule is test-tests-without-type-stripping.mjs.
const SENZA_TIPI = '--no-experimental-strip-types';
const ambiente = { ...process.env };
if (process.allowedNodeEnvironmentFlags.has('--experimental-strip-types') && !String(ambiente.NODE_OPTIONS || '').includes(SENZA_TIPI)) {
    ambiente.NODE_OPTIONS = `${ambiente.NODE_OPTIONS || ''} ${SENZA_TIPI}`.trim();
}

if (prove.length === 0) {
    console.log('Nessuna prova trovata in scripts/test-*.mjs');
    process.exit(1);
}

let fallite = 0;
for (const nome of prove) {
    const r = spawnSync(process.execPath, [path.join(cartella, nome)], { cwd: radice, encoding: 'utf8', env: ambiente });
    const ok = r.status === 0;
    if (!ok) fallite++;
    const ultima = String(r.stdout || '').trim().split('\n').filter(Boolean).pop() || '';
    console.log(`${ok ? 'PASSA ' : 'FALLISCE'}  ${nome}  —  ${ultima}`);
    if (!ok) {
        // ITALIANO: di una prova fallita si mostra tutto, altrimenti non si capisce cosa correggere.
        // ENGLISH: a failing test prints everything, otherwise nobody can tell what to fix.
        console.log(String(r.stdout || ''));
        console.log(String(r.stderr || ''));
    }
}

console.log(`\nESITO PROVE: ${fallite === 0 ? 'TUTTE PASSATE' : fallite + ' FALLITE'} (${prove.length} file)`);
process.exit(fallite === 0 ? 0 : 1);

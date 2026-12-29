/* ITALIANO: PROVA CHE merge-tag-suggestions RICONOSCA I TAG CON LA BARRA ROVESCIATA
   In scrittura --apply protegge con una barra sia l'apostrofo sia la barra rovesciata ('\m/' diventa
   '\\m/' nel file .ts), ma in lettura toglieva solo la protezione dell'apostrofo: '\m/', il gesto
   delle corna, non risultava mai gia' nel dizionario. Un secondo --apply lo scriveva di nuovo (due
   pillole uguali nei Tag Suggeriti) e il rapporto lo proponeva sempre come nuovo. La regola: ogni
   tag che lo script scrive, lo script lo rilegge uguale. Casi vicini: apostrofo da solo, apostrofo e
   barra insieme, parentesi protette dei prompt ('zzq \(series\)'), barra in fondo al tag.
   Si lancia lo script VERO su una copia del dizionario VERO in una cartella temporanea.
   Uso:  node scripts/test-merge-tag-backslash.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST THAT merge-tag-suggestions RECOGNISES TAGS WITH A BACKSLASH
   When writing, --apply protects both the apostrophe and the backslash with a backslash ('\m/'
   becomes '\\m/' in the .ts file), but when reading it only removed the apostrophe's protection:
   '\m/', the horns gesture, was never found in the dictionary. A second --apply wrote it again (two
   identical pills in the Suggested Tags) and the report always offered it as new. The rule: every
   tag the script writes, the script reads back the same. Neighbouring cases: apostrophe alone,
   apostrophe and backslash together, escaped prompt parentheses ('zzq \(series\)'), a trailing
   backslash. The REAL script runs on a copy of the REAL dictionary in a temporary folder.
   Usage:  node scripts/test-merge-tag-backslash.mjs      (exits with code 1 if anything is off) */

import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();

const prova = fs.mkdtempSync(path.join(os.tmpdir(), 'itm-merge-barra-'));
try {
    fs.mkdirSync(path.join(prova, 'scripts'));
    fs.mkdirSync(path.join(prova, 'src', 'constants'), { recursive: true });
    const script = path.join(prova, 'scripts', 'merge-tag-suggestions.mjs');
    const dizionario = path.join(prova, 'src', 'constants', 'tagSuggestions.ts');
    fs.copyFileSync(path.join(radice, 'scripts', 'merge-tag-suggestions.mjs'), script);
    fs.copyFileSync(path.join(radice, 'src', 'constants', 'tagSuggestions.ts'), dizionario);
    const lancia = (...arg) => execFileSync(process.execPath, [script, ...arg], { cwd: prova, encoding: 'utf8' });
    const leggi = () => fs.readFileSync(dizionario, 'utf8');
    const righe = (inizio) => leggi().split('\n').filter((r) => r.trim().startsWith(inizio)).length;

    // ITALIANO: a sinistra il tag, a destra come deve stare scritto nel file .ts.
    // ENGLISH: the tag on the left, how it must be written in the .ts file on the right.
    const TAG = {
        '\\m/': String.raw`{ tag: '\\m/',`,
        "zzq's eye": String.raw`{ tag: 'zzq\'s eye',`,
        "zzq\\'s": String.raw`{ tag: 'zzq\\\'s',`,
        'zzq \\(series\\)': String.raw`{ tag: 'zzq \\(series\\)',`,
        'zzq\\': String.raw`{ tag: 'zzq\\',`,
    };
    const nomi = Object.keys(TAG);
    const quante = () => Object.values(TAG).map(righe);
    dice('premessa: nessuno di questi tag e\' nel dizionario', [0, 0, 0, 0, 0], quante());

    fs.writeFileSync(path.join(prova, 'piano.json'), JSON.stringify(Object.fromEntries(nomi.map((t) => [t, { categoria: 'framing', it: 'x' }]))));
    lancia('--apply', 'piano.json');
    dice('il primo --apply scrive ogni tag una volta', [1, 1, 1, 1, 1], quante());

    const primaDelSecondo = leggi();
    const secondo = lancia('--apply', 'piano.json');
    for (const t of nomi) dice(`il secondo --apply dice "gia' presente" per ${t}`, true, secondo.includes(`${t} -> gia' presente in framing`));
    dice('il secondo --apply lascia una riga sola per tag', [1, 1, 1, 1, 1], quante());
    dice('il secondo --apply non tocca il dizionario', true, leggi() === primaDelSecondo);

    // ITALIANO: il passo 1 non li propone piu'; un tag davvero nuovo con la barra si'.
    // ENGLISH: step 1 no longer offers them; a really new tag with a backslash, yes.
    fs.writeFileSync(path.join(prova, 'in.txt'), [...nomi, "bird's-eye view", '\\zzq/'].join(', ') + '\n');
    lancia('in.txt', '--out', 'nuovi.json');
    dice('il rapporto propone solo il tag davvero nuovo', ['\\zzq/'], Object.keys(JSON.parse(fs.readFileSync(path.join(prova, 'nuovi.json'), 'utf8'))));
} finally {
    fs.rmSync(prova, { recursive: true, force: true });
}

process.exit(esito());

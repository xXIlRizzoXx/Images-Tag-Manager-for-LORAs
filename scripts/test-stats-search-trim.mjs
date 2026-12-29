/* ITALIANO: PROVA DI «CERCA TAG» NELLE STATISTICHE CON GLI SPAZI AI BORDI
   «smile » (con uno spazio in fondo, scritto o incollato) svuotava l'elenco e diceva «Nessun tag corrisponde» anche se
   il tag c'e': galleria, pannello in blocco e visualizzatore togliono gli spazi, le Statistiche no. E in un progetto
   senza tag la stessa frase usciva con la casella vuota, come se si fosse cercato qualcosa.
   Si eseguono i testi VERI di src/App.tsx: il calcolo dell'elenco e la frase dell'elenco vuoto.
   Uso:  node scripts/test-stats-search-trim.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF "SEARCH TAG" IN THE STATISTICS WITH SPACES AT THE ENDS
   "smile " (with a trailing space, typed or pasted) emptied the list and said "No tags match" even though the tag is
   there: gallery, bulk panel and viewer trim the text, the Statistics did not. And in a project with no tags the same
   sentence came out with the box empty, as if something had been searched for.
   The REAL texts of src/App.tsx run: the list's computation and the empty list's sentence.
   Usage:  node scripts/test-stats-search-trim.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
const { dice, esito } = creaControlli();

const inizio = sorgente.search(/ +const tagUsage\b/);
const fine = inizio < 0 ? -1 : sorgente.indexOf('return (', inizio);
const frase = fine < 0 ? null : /\{fullTagList\.length === 0 \? \(\s*<p[^>]*>\{([^}]+)\}<\/p>/.exec(sorgente.slice(fine));
if (!frase) { console.log('NO  elenco dei tag delle Statistiche non trovato in src/App.tsx'); process.exit(1); }
const blocco = (await esbuild.transform(sorgente.slice(inizio, fine), { loader: 'ts' })).code;
const t = { statsNoTagsMatch: 'nessuno corrisponde', noTagsInProject: 'nessun tag' };
// ITALIANO: la regola vera delle ricerche per tag (tagCase.ts), che questo testo usa.
// ENGLISH: the real rule of the tag searches (tagCase.ts), which this text uses.
const { perCercare } = await import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, 'src/utils/tagCase.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const statistiche = new Function('perCercare', 'statsImages', 'statsUniqueTags', 'totalImages', 'taggedImages', 'lang', 'deferredStatsSearch', 'statsSort', 't',
    `${blocco}\nreturn { elenco: fullTagList.map(x => x.tag), frase: fullTagList.length === 0 ? (${frase[1]}) : null };`);
const cerca = (testo, tags = ['smile', 'red hair']) => statistiche(perCercare, [{ tags }], tags, 1, tags.length ? 1 : 0, 'it', testo, 'name', t);

console.log('\n--- spazi ai bordi ---');
for (const testo of ['smile', 'smile ', ' smile', 'SMILE  ', '\u00a0smile']) dice(`«${testo}» trova smile`, { elenco: ['smile'], frase: null }, cerca(testo));
dice('solo spazi: come la casella vuota, tutti i tag', ['red hair', 'smile'], cerca('   ').elenco);

console.log('\n--- la frase dell\'elenco vuoto ---');
for (const testo of ['', '  ']) dice(`progetto senza tag, ricerca «${testo}»: non parla di una ricerca`, t.noTagsInProject, cerca(testo, []).frase);
dice('una ricerca che non trova niente', { elenco: [], frase: t.statsNoTagsMatch }, cerca('zzz'));

console.log('\n--- quello che NON deve cambiare ---');
dice('lo spazio in mezzo conta', [['red hair'], ['red hair'], []], [cerca('red hair').elenco, cerca('d h').elenco, cerca('redhair').elenco]);

process.exit(esito());

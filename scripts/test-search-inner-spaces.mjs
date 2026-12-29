/* ITALIANO: PROVA DELLE RICERCHE PER TAG CON GLI SPAZI DENTRO UN TAG
   Un .txt puo' avere «long  hair» con due spazi, o con lo spazio unificatore copiato dal web: il programma lo tiene
   com'e', ma sullo schermo si legge uguale a «long hair». Cercando «long hair» non lo trovava nessuna ricerca
   (galleria, pannello in blocco, Statistiche, visualizzatore), e «Seleziona tutte» lasciava fuori quella foto senza
   dire perche'. Ora per cercare un gruppo di spazi vale uno; la grafia del tag non cambia.
   Si eseguono i testi VERI: i filtri di src/App.tsx e src/components/Lightbox.tsx, e parseSidecarText.
   Uso:  node scripts/test-search-inner-spaces.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE TAG SEARCHES WITH SPACES INSIDE A TAG
   A .txt can hold "long  hair" with two spaces, or with the no-break space copied from the web: the program keeps it as
   it is, but on screen it reads the same as "long hair". Searching "long hair" no search found it (gallery, bulk panel,
   Statistics, viewer), and "Select all" left that photo out without saying why. Now, to search, a group of spaces
   counts as one; the tag's spelling does not change.
   The REAL code runs: the filters of src/App.tsx and src/components/Lightbox.tsx, and parseSidecarText.
   Usage:  node scripts/test-search-inner-spaces.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const { perCercare } = await carica('src/utils/tagCase.ts');
const { parseSidecarText } = await carica('src/utils/sidecarTags.ts');
const leggi = (rel) => fs.readFileSync(path.join(radice, rel), 'utf8').replace(/\r\n/g, '\n');
const app = leggi('src/App.tsx'), visore = leggi('src/components/Lightbox.tsx');
// ITALIANO: il testo da `da` compreso ad `a` escluso.  ENGLISH: the text from `da` included to `a` excluded.
const taglia = (testo, da, a) => {
    const i = testo.indexOf(da), j = i < 0 ? -1 : testo.indexOf(a, i);
    if (j < 0) { console.log('NO  non trovato: ' + da); process.exit(1); }
    return testo.slice(i, j);
};
// ITALIANO: una funzione con quel corpo vero; `perCercare` e' quella vera. ENGLISH: a function with that real body; `perCercare` is the real one.
const funzione = (nomi, corpo) => {
    const f = new Function('perCercare', ...nomi, esbuild.transformSync(`const __f = () => { ${corpo} };`, { loader: 'ts' }).code + '\nreturn __f();');
    return (...valori) => f(perCercare, ...valori);
};

const galleriaVera = funzione(['images', 'tagSearch', 'sortOrder', 'applySort'], taglia(app, 'let sorted = [...images].filter(', '}, [images, sortOrder, tagSearch]);'));
const bloccoVero = funzione(['bulkSearch', 'allUniqueTags', 'stagedBulkTags'], taglia(app, 'const q = ', '// ITALIANO: PRESTAZIONI') + '\nreturn displayTags;');
const statisticheVere = funzione(['deferredStatsSearch', 'statsUniqueTags', 'tagUsage', 'statsSort'], taglia(app, 'const cercaStat =', 'return (') + '\nreturn fullTagList;');
const visoreVero = funzione(['filterText', 'currentTags', 'globalTriggers', 'allTags'], taglia(visore, 'const filterLc =', 'const toggleTag =') + '\nreturn { sopra: appliedTags, sotto: availableTags };');

// ITALIANO: ogni ricerca torna i tag trovati (la galleria: quelli delle foto trovate).
// ENGLISH: every search returns the tags found (the gallery: those of the photos found).
const RICERCHE = {
    'galleria': (tags, testo) => galleriaVera(tags.map(tag => ({ tags: [tag], isTrashed: false })), testo, 'name-asc', l => l).flatMap(i => i.tags),
    'pannello in blocco': (tags, testo) => bloccoVero(testo, tags, []),
    'Statistiche': (tags, testo) => statisticheVere(testo, tags, new Map(), 'name').map(x => x.tag),
    'visualizzatore, tag della foto': (tags, testo) => visoreVero(testo, tags, [], []).sopra,
    'visualizzatore, tag delle altre foto': (tags, testo) => visoreVero(testo, [], [], tags).sotto,
};
const NBSP = '\u00a0';
const LETTI = parseSidecarText(`1girl, long hair, long  hair, long${NBSP}hair, smile`).tags;
const TRE = ['long hair', 'long  hair', `long${NBSP}hair`].sort();
dice('premessa: le tre grafie restano come sono scritte', TRE, LETTI.filter(x => x.startsWith('long')).sort());

for (const [nome, cerca] of Object.entries(RICERCHE)) {
    console.log(`\n--- ${nome} ---`);
    for (const testo of ['long hair', 'LONG hair ', 'long  hair', `long${NBSP}hair`, 'g h'])
        dice(`${JSON.stringify(testo)} trova le tre grafie, scritte com'erano`, TRE, cerca(LETTI, testo).sort());
    dice('una parola sola, con uno spazio in fondo', ['smile'], cerca(LETTI, 'smile '));
    dice('una parola che non c\'e\': niente', [], cerca(LETTI, 'zzz'));
    dice('«longhair» resta un\'altra cosa', [], cerca(LETTI, 'longhair'));
    for (const vuota of ['', '  ', NBSP]) dice(`${JSON.stringify(vuota)}: tutto`, [...LETTI].sort(), cerca(LETTI, vuota).sort());
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const foto = [['long  hair', 'smile'], ['long hair', 'hat'], ['smile']].map((tags, i) => ({ id: i, tags, isTrashed: false }));
    const trovate = (testo) => galleriaVera(foto, testo, 'name-asc', l => l).map(i => i.id);
    dice('galleria con due termini: servono tutti e due', [[0], [0, 1], [0, 2]], [trovate('long hair, smile'), trovate('long hair,'), trovate('smile')]);
    dice('una foto nel cestino non si trova', [], galleriaVera([{ ...foto[0], isTrashed: true }], 'long hair', 'name-asc', l => l));
}
dice('visualizzatore: la trigger resta davanti, e un tag gia\' sulla foto non si offre sotto', { sopra: ['ohwx  man', 'a man'], sotto: ['man b'] },
    visoreVero('man', ['a man', 'ohwx  man'], ['ohwx  man'], ['A man', 'man b', 'cat']));

process.exit(esito());

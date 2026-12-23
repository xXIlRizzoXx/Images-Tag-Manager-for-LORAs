/* ITALIANO: PROVA DEL FILTRO «CERCA O AGGIUNGI» NEL VISUALIZZATORE
   La casella filtra anche i tag gia' sulla foto. Scrivendo un tag nuovo la zona alta diceva «Su questa
   immagine (0) · Nessun tag su questa immagine» di una foto che i tag li ha, e bastava uno spazio in
   fondo («smile ») per far sparire anche il tag scritto. Ora con i tag nascosti dal filtro dice «Nessun
   tag trovato» e il conto porta il totale («0 / 3»); gli spazi ai lati non contano.
   Si disegna il visualizzatore vero (react-dom/server), cambiando solo il testo iniziale della casella.
   Uso:  node scripts/test-lightbox-filter-hides-tags.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE "SEARCH OR ADD" FILTER IN THE VIEWER
   The box also filters the tags already on the photo. Typing a new tag, the top zone said "On this image
   (0) · No tags on this image yet" about a photo that has tags, and one trailing space ("smile ") was
   enough to hide the very tag typed. Now with the tags hidden by the filter it says "No tags found" and
   the count carries the total ("0 / 3"); spaces at the sides do not matter.
   The real viewer is drawn (react-dom/server), changing only the box's initial text.
   Usage:  node scripts/test-lightbox-filter-hides-tags.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createRequire } from 'node:module';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();

const RIGA = "const [filterText, setFilterText] = useState('');";
const casella = {
    name: 'casella',
    setup(b) {
        b.onLoad({ filter: /Lightbox\.tsx$/ }, (a) => {
            const testo = fs.readFileSync(a.path, 'utf8');
            if (!testo.includes(RIGA)) { console.log('NO  lo stato filterText non trovato in Lightbox.tsx'); process.exit(1); }
            return { contents: testo.replace(RIGA, 'const [filterText, setFilterText] = useState(globalThis.__CASELLA__);'), loader: 'tsx' };
        });
    },
};
const uscita = await esbuild.build({
    stdin: {
        contents: `import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { Lightbox } from './src/components/Lightbox.tsx';
export { translations } from './src/constants.ts';
export const rendi = (props) => renderToStaticMarkup(createElement(Lightbox, props));`,
        resolveDir: radice, loader: 'tsx',
    },
    bundle: true, format: 'cjs', platform: 'node', write: false, logLevel: 'silent', plugins: [casella],
    define: { 'process.env.NODE_ENV': '"production"' },
});
const modulo = { exports: {} };
new Function('module', 'exports', 'require', uscita.outputFiles[0].text)(modulo, modulo.exports, createRequire(path.join(radice, 'package.json')));
const { rendi, translations } = modulo.exports;

const nulla = () => { };
// ITALIANO: le due zone del pannello, come testo: [zona alta, zona bassa].
// ENGLISH: the panel's two zones, as text: [top zone, bottom zone].
const zone = (lingua, testo, tags, allTags = ['1girl', 'dress', 'long hair', 'smile']) => {
    globalThis.__CASELLA__ = testo;
    const t = translations[lingua];
    const h = rendi({
        image: { id: 'a', tags, originalTags: tags, thumb: 'thumb.png', file: { name: 'a.png' }, width: 2048, height: 2048 },
        onClose: nulla, updateTags: nulla, allTags, t, onNext: nulla, onPrev: nulla, hasNext: false, hasPrev: false,
        slideDirection: null, showNotification: nulla, updateOriginalTags: nulla, dirHandle: null, isDarkMode: true,
        onMoveToTrash: nulla, imageIndex: 0, imageCount: 1, lang: lingua, globalTriggers: [],
    }).replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
    const alta = h.indexOf(t.lbAppliedTitle), bassa = h.indexOf(t.lbAvailableTitle, alta);
    return [h.slice(alta, bassa), h.slice(bassa, h.indexOf(t.saveSingleTxt, bassa))];
};
// ITALIANO: il conto accanto al titolo: "(3)" oppure "(0 / 3)". ENGLISH: the count by the title.
const conto = (zona) => (/\(([\d| /]+)\)/.exec(zona) || [])[1]?.replace(/\|/g, '');
const TRE = ['1girl', 'long hair', 'smile'];

console.log('\n--- foto con 3 tag, nella casella un tag che non ha ---');
for (const lingua of Object.keys(translations)) {
    const t = translations[lingua];
    const [alta] = zone(lingua, 'hat', TRE);
    dice(`${lingua}: non dice che la foto e' senza tag, ma che non ne ha trovati`, [false, true], [alta.includes(t.lbNoApplied), alta.includes(t.noTagsFound)]);
    dice(`${lingua}: il conto porta il totale`, '0 / 3', conto(alta));
}

console.log('\n--- spazi ai lati ---');
{
    const [alta, bassa] = zone('it', 'smile ', TRE);
    dice('«smile »: il tag che la foto ha resta in vista', [true, '1 / 3'], [alta.includes('|smile|'), conto(alta)]);
    dice('...e sotto non c\'e\' altro', true, bassa.includes(translations.it.noTagsFound));
    dice('« DRE »: trova il tag di un\'altra foto', true, zone('it', ' DRE ', TRE)[1].includes('|dress|'));
    const [a, b] = zone('it', '   ', TRE);
    dice('solo spazi: come la casella vuota', [zone('it', '', TRE)], [[a, b]]);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const [alta, bassa] = zone('it', '', TRE);
    dice('casella vuota: tutti i tag e il numero da solo', ['3', true], [conto(alta), TRE.every(x => alta.includes(`|${x}|`))]);
    dice('...sotto l\'altro tag del progetto', true, bassa.includes('|dress|'));
    for (const testo of ['', 'hat']) {
        const [vuota] = zone('it', testo, []);
        dice(`foto senza tag, casella «${testo}»: "Nessun tag su questa immagine"`, true, vuota.includes(translations.it.lbNoApplied));
    }
    dice('casella vuota e nessun altro tag: niente frase sotto', false, zone('it', '', TRE, TRE)[1].includes(translations.it.noTagsFound));
}

process.exit(esito());

/* ITALIANO: PROVA: IL TESTO DEL TRIANGOLO GIALLO SI LEGGE ANCHE SULLE SCHEDE PICCOLE
   In galleria e nel Cestino il messaggio era un riquadro largo 256 px dentro la scheda, che taglia quello che esce dai
   suoi bordi: con le schede sotto i 264 px mancava l'inizio di ogni riga. Stringerlo non basta: su una scheda da 150 px
   la frase andrebbe su nove righe e verrebbe tagliata in basso. Ora il testo sta nel `title`, che si disegna fuori dalla
   scheda, e il riquadro tagliato non c'e' piu'.
   Si disegna la GalleryCard VERA di src/App.tsx; per il Cestino si disegna il blocco vero del triangolo.
   Uso:  node scripts/test-quality-warning-small-cards.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST: THE YELLOW TRIANGLE'S TEXT CAN BE READ ON SMALL CARDS TOO
   In the gallery and in the Trash the message was a 256 px wide box inside the card, which cuts whatever leaves its
   edges: with cards under 264 px the start of every line was missing. Narrowing it is not enough: on a 150 px card the
   sentence would take nine lines and be cut at the bottom. Now the text is in the `title`, drawn outside the card, and
   the cut box is gone.
   The REAL GalleryCard of src/App.tsx is rendered; for the Trash the real triangle block is rendered.
   Usage:  node scripts/test-quality-warning-small-cards.mjs      (exits with code 1 if anything is off) */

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
const Q = await carica('src/utils/imageQuality.ts');
const t = (await carica('src/constants.ts')).translations.it;
const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8').replace(/\r\n/g, '\n');
const pezzo = (inizio, fine) => {
    const i = sorgente.indexOf(inizio), f = i < 0 ? -1 : sorgente.indexOf(fine, i);
    if (f < 0) { console.log('NO  non trovato in src/App.tsx: ' + inizio.trim()); process.exit(1); }
    return sorgente.slice(i, f + fine.length);
};
const h = (tipo, props, ...figli) => ({ tipo, props: { ...props }, figli });
const compila = async (testo) => (await esbuild.transform(testo, { loader: 'tsx', jsx: 'transform', jsxFactory: 'h' })).code;
const nomi = { h, React: { memo: (f) => f }, qualityWarningText: Q.qualityWarningText, senzaAnteprima: () => false };
for (const icona of ['AnteprimaNonDisponibile', 'AlertTriangle', 'Check', 'Trash2', 'X', 'Copy', 'ClipboardPaste', 'Clipboard', 'TagInput', 'Tag', 'TagIcon']) nomi[icona] = icona;
const esegui = (js, altri = {}) => { const n = { ...nomi, ...altri }; return new Function(...Object.keys(n), js)(...Object.values(n)); };

// ITALIANO: la parte della scheda con l'anteprima e il triangolo (il resto della scheda non c'entra).
// ENGLISH: the part of the card with the preview and the triangle (the rest of the card is not involved).
const scheda = pezzo('const GalleryCard = React.memo(function GalleryCard(', '    return (\n').replace(/^const GalleryCard = React\.memo\(function GalleryCard\(\{[^}]*\}: any\) \{/, '');
const galleria = await compila(scheda + pezzo('                {lowQuality && (', '\n                )}').trim().replace(/^\{/, '').replace(/\}$/, '') + ');');
const inizioCestino = sorgente.indexOf('alt="Trash preview"');
const cestino = await compila('return (' + (() => {
    const i = sorgente.indexOf('{qualityWarningText(t, img.width, img.height, lang) !== null && (', inizioCestino), f = sorgente.indexOf('\n                                                    )}', i);
    if (inizioCestino < 0 || i < 0 || f < 0) { console.log('NO  triangolo del Cestino non trovato in src/App.tsx'); process.exit(1); }
    return sorgente.slice(i + 1, f) + ')';
})() + ');');

const tutti = (n) => !n || typeof n !== 'object' ? [] : Array.isArray(n) ? n.flatMap(tutti) : [n, ...tutti(n.figli)];
const disegna = (js, width, height) => tutti(esegui(js, { img: { width, height }, lang: 'it', t, isDarkMode: true, viewMode: 'square' }));
const titoli = (nodi) => nodi.map(x => x.props.title).filter(Boolean);
const tagliati = (nodi) => nodi.filter(x => /\bw-64\b/.test(String(x.props.className || ''))).length;

for (const [dove, js] of [['galleria', galleria], ['Cestino', cestino]]) {
    console.log(`\n--- ${dove} ---`);
    for (const [cosa, w, a] of [['foto piccola (512x512)', 512, 512], ['foto che non si legge (0x0)', 0, 0]]) {
        const nodi = disegna(js, w, a);
        dice(`${cosa}: il triangolo c'e'`, 1, nodi.filter(x => x.tipo === 'AlertTriangle').length);
        dice(`${cosa}: il testo intero sta nel title`, [Q.qualityWarningText(t, w, a, 'it')], titoli(nodi));
        dice(`${cosa}: nessun riquadro largo 256 px dentro la scheda`, 0, tagliati(nodi));
    }
    dice('foto da 1 megapixel: niente triangolo e niente title', [0, []], [disegna(js, 1024, 1024).length, titoli(disegna(js, 1024, 1024))]);
}

process.exit(esito());

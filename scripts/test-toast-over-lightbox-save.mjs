/* ITALIANO: PROVA DELL'AVVISO CHE NON COPRE «SALVA FILE .TXT» NEL VISUALIZZATORE
   Nel visualizzatore, col pannello dei tag suggeriti chiuso, l'avviso verde in basso a destra stava
   esattamente sopra «Salva file .txt» e prendeva lui il clic: salvata una foto e passati alla dopo, il
   secondo Salva non partiva, sotto un avviso che diceva ancora «salvato con successo».
   Si disegna il Toast VERO (src/components/ui.tsx) con la riga VERA di src/App.tsx, con e senza una foto
   aperta, e dalle classi di Tailwind (un'unita' = 4 px) si ricava la fascia che occupa; quella del
   pulsante si ricava dalle classi VERE di src/components/Lightbox.tsx. Non c'e' un motore di disegno:
   una classe che cambia nome fa fallire la prova, che va riletta.
   Lo stesso col pannello in blocco ridotto a una riga (schermi bassi): l'avviso copriva «Apri il pannello» e la
   X. La fascia della riga si ricava dalle classi VERE di src/App.tsx.
   Col pannello aperto un avviso di due righe copriva «Conferma» e «Annulla»: comincia sopra il pannello.
   Casi vicini: in galleria, senza foto scelte, l'avviso resta in basso a destra; la X lo chiude sempre.
   Uso:  node scripts/test-toast-over-lightbox-save.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE NOTICE NOT COVERING "SAVE .TXT FILE" IN THE VIEWER
   In the viewer, with the suggested tags panel closed, the green notice at the bottom right sat exactly
   on "Save .txt file" and took the click: with one photo saved and moved on to the next, the second Save
   did not start, under a notice still saying "saved successfully".
   The REAL Toast (src/components/ui.tsx) is drawn with the REAL line of src/App.tsx, with and without an
   open photo, and the band it takes is worked out from the Tailwind classes (one unit = 4 px); the
   button's comes from the REAL classes of src/components/Lightbox.tsx. There is no layout engine: a class
   that changes name fails the test, which must then be read again.
   The same with the bulk panel reduced to one row (low screens): the notice covered "Open the panel" and the X.
   The band of the row is worked out from the REAL classes of src/App.tsx.
   With the panel open a notice of two lines covered "Confirm" and "Cancel": it starts above the panel.
   Neighbouring cases: in the gallery, with no photos picked, the notice stays at the bottom right; the X always
   closes it.
   Usage:  node scripts/test-toast-over-lightbox-save.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const richiedi = createRequire(import.meta.url);
const React = richiedi('react');
const { renderToStaticMarkup } = richiedi('react-dom/server');
const leggi = (f) => fs.readFileSync(path.join(radice, f), 'utf8').replace(/\r\n/g, '\n');

const uscita = await esbuild.build({
    stdin: { contents: `export { Toast } from ${JSON.stringify(path.join(radice, 'src/components/ui.tsx').replace(/\\/g, '/'))};`, resolveDir: radice, loader: 'ts' },
    bundle: true, write: false, format: 'cjs', platform: 'node', jsx: 'automatic', external: ['react', 'react/jsx-runtime', 'react-dom'], logLevel: 'silent',
});
const modulo = { exports: {} };
new Function('require', 'module', 'exports', uscita.outputFiles[0].text)(richiedi, modulo, modulo.exports);
const Toast = modulo.exports.Toast;

const rigaToast = leggi('src/App.tsx').split('\n').find(r => r.includes('<Toast ')) || '';
dice('la riga che mette l\'avviso in App.tsx c\'e\'', true, rigaToast !== '');
const codice = (await esbuild.transform(`const __el = (${rigaToast.trim().replace(/^\{/, '').replace(/\}$/, '')});`, { loader: 'tsx', jsx: 'transform', jsxFactory: 'React.createElement' })).code;
const elemento = new Function('React', 'Toast', 'toast', 'setToast', 'selectedImageId', 'sceltaInBlocco', 'bulkPanelRidotto', codice + '\nreturn __el;');
let toast = { show: true, id: 1, message: 'File TXT salvato con successo!', type: 'success' };
const avviso = (fotoAperta, scelta = false, ridotto = false) => elemento(React, Toast, toast, (f) => { toast = f(toast); }, fotoAperta, scelta, ridotto);
const classiAvviso = (...stato) => (/class="([^"]*)"/.exec(renderToStaticMarkup(avviso(...stato))) || [])[1].split(' ');

// ITALIANO: il numero di una classe (bottom-8 -> 32 px); assente = null.
// ENGLISH: the number of a class (bottom-8 -> 32 px); absent = null.
const px = (classi, nome) => { const c = classi.find(x => new RegExp('^' + nome + '-\\d+(\\.\\d+)?$').test(x)); return c ? Number(c.slice(nome.length + 1)) * 4 : null; };

const lb = leggi('src/components/Lightbox.tsx');
const classiDi = (re, nome) => { const m = re.exec(lb); if (!m) { console.log('NO  classi non trovate in Lightbox.tsx: ' + nome); process.exit(1); } return m[1].split(' '); };
const sfondo = classiDi(/className=\{`fixed inset-0 z-\[100\] flex \$\{[^}]*\} ([^`]*)`\}/, 'sfondo');
const file = classiDi(/className="(w-full h-full mx-auto flex [^"]*)"/, 'fila di foto e colonne');
const colonna = classiDi(/className=\{`(flex flex-col w-64 lg:w-80) \$\{/, 'colonna dei tag');
const riquadro = classiDi(/className=\{`(p-4 border-t) \$\{[^}]*\} shrink-0`\}>\n\s*<button onClick=\{handleSaveSingleTxt\}/, 'riquadro di Salva');
const salva = classiDi(/<button onClick=\{handleSaveSingleTxt\} className="([^"]*)"/, 'pulsante Salva');
dice('premessa: il pulsante e\' una riga di testo piccolo (20 px)', true, salva.includes('text-sm'));
const giu = px(sfondo, 'md:p') + 1 + px(riquadro, 'p');
const fasciaSalva = [giu, giu + 2 * px(salva, 'py') + 20];
// ITALIANO: dal bordo destro: margine, spazio lasciato dal pannello chiuso, larghezza della colonna.
// ENGLISH: from the right edge: margin, gap left by the closed panel, column width.
const colonnaDaDestra = px(sfondo, 'md:p') + px(file, 'lg:gap') + px(colonna, 'lg:w');
dice('premessa: Salva occupa da 41 a 77 px dal basso, la colonna arriva a 368 px da destra', [[41, 77], 368], [fasciaSalva, colonnaDaDestra]);

console.log('\n--- con una foto aperta nel visualizzatore ---');
{
    const c = classiAvviso('a');
    // ITALIANO: ancorato in basso, un testo su piu' righe cresce verso l'alto: basta il bordo di sotto.
    // ENGLISH: anchored at the bottom, a text on several lines grows upwards: the lower edge is enough.
    dice('l\'avviso comincia sopra il pulsante «Salva file .txt», quante che siano le sue righe', true, px(c, 'bottom') !== null && px(c, 'bottom') >= fasciaSalva[1] && px(c, 'top') === null);
    const massimo = /^max-w-\[calc\(100vw-(\d+)rem\)\]$/.exec(c.find(x => x.startsWith('max-w-')) || '');
    for (const finestra of [1040, 1280, 1920]) {
        const destra = massimo && px(c, 'left') !== null ? px(c, 'left') + finestra - Number(massimo[1]) * 16 : Infinity;
        dice(`finestra di ${finestra} px: il testo piu' lungo si ferma prima della colonna dei tag`, true, destra <= finestra - colonnaDaDestra);
    }
    dice('resta sopra il visualizzatore (z 9999 contro 100)', true, c.includes('z-[9999]'));
}

console.log('\n--- senza foto aperta (non deve cambiare) ---');
{
    const c = classiAvviso(null);
    dice('in basso a destra, largo al massimo il 90% della finestra', [32, 32, null, true], [px(c, 'bottom'), px(c, 'right'), px(c, 'left'), c.includes('max-w-[90vw]')]);
}

console.log('\n--- col pannello in blocco ridotto a una riga ---');
{
    const app = leggi('src/App.tsx');
    const classiApp = (re, nome) => { const m = re.exec(app); if (!m) { console.log('NO  classi non trovate in App.tsx: ' + nome); process.exit(1); } return m[1].split(' '); };
    const pagina = classiApp(/<div className="(relative z-10 w-full p-4 md:p-6 [^"]*)">/, 'margine della pagina');
    const riga = classiApp(/\$\{bulkPanelRidotto \? '([^']*)' : 'bottom-6 max-w-6xl p-4'\} left-0 right-0/, 'pannello ridotto');
    // ITALIANO: la riga e' alta quanto l'icona del titolo (18 px piu' p-1.5); in piu' il bordo della pagina e quelli del pannello.
    // ENGLISH: the row is as high as the title's icon (18 px plus p-1.5); add the page's border and the panel's own.
    const daSotto = px(pagina, 'md:p') + 1 + px(riga, 'bottom');
    const fascia = [daSotto, daSotto + 2 + 2 * px(riga, 'p') + 18 + 2 * 6];
    dice('premessa: la riga ridotta occupa da 33 a 81 px dal basso', [33, 81], fascia);
    // ITALIANO: il pannello aperto arriva al massimo al 46% della finestra, sopra bordi e margini.
    // ENGLISH: the open panel reaches at most 46% of the window, above borders and margins.
    const aperto = classiApp(/\$\{bulkPanelRidotto \? '[^']*' : '([^']*)'\} left-0 right-0/, 'pannello aperto');
    const altezza = /left-0 right-0 mx-auto [^`]*\bmax-h-\[(\d+)vh\]/.exec(app);
    dice('premessa: l\'altezza massima del pannello e\' in vh', true, !!altezza);
    const cp = classiAvviso(null, true, false);
    // ITALIANO: il bordo di sotto dell'avviso: bottom-8 o bottom-[calc(46vh+4rem)].  ENGLISH: the notice's lower edge.
    const sotto = (finestra) => { const m = /^bottom-\[calc\((\d+)vh\+([\d.]+)rem\)\]$/.exec(cp.find(x => x.startsWith('bottom-')) || ''); return m ? finestra * m[1] / 100 + m[2] * 16 : px(cp, 'bottom'); };
    for (const finestra of [600, 768, 864, 1080, 2160]) {
        const cima = px(pagina, 'md:p') + 1 + px(aperto, 'bottom') + finestra * altezza[1] / 100;
        dice(`pannello aperto, finestra alta ${finestra} px: l'avviso comincia sopra «Conferma» e tutto il pannello`, true, sotto(finestra) >= cima && px(cp, 'top') === null);
    }
    dice('...a destra, largo al massimo il 90%', [32, true], [px(cp, 'right'), cp.includes('max-w-[90vw]')]);
    const c = classiAvviso(null, true, true);
    dice('l\'avviso comincia sopra «Apri il pannello» e la X, quante che siano le sue righe', true, px(c, 'bottom') >= fascia[1] && px(c, 'top') === null);
    dice('...sempre a destra, largo al massimo il 90%', [32, true], [px(c, 'right'), c.includes('max-w-[90vw]')]);
    const inBasso = classiAvviso(null).join(' ');
    dice('nessuna foto scelta (lo stato «ridotto» resta vero): in basso', inBasso, classiAvviso(null, false, true).join(' '));
    dice('con una foto aperta vale la regola del visualizzatore', classiAvviso('a').join(' '), classiAvviso('a', true, true).join(' '));
    dice('...anche col pannello aperto', classiAvviso('a').join(' '), classiAvviso('a', true, false).join(' '));
}

console.log('\n--- la X chiude l\'avviso ---');
for (const [nome, ...stato] of [['nel visualizzatore', 'a'], ['in galleria', null], ['sopra il pannello ridotto', null, true, true], ['sopra il pannello aperto', null, true, false]]) {
    toast = { ...toast, show: true };
    dice(nome + ': la X riceve i clic', false, classiAvviso(...stato).includes('pointer-events-none'));
    avviso(...stato).props.onClose();
    dice(nome + ': l\'avviso sparisce', false, toast.show);
}

process.exit(esito());

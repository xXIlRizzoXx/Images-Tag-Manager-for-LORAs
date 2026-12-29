/* ITALIANO: PROVA DI INVIO SUL RIEPILOGO DELL'IMPORTAZIONE
   Scelta la cartella si apre il riepilogo, ma il fuoco della tastiera restava sul pulsante "Carica
   Cartella" li' sotto: Invio, premuto per confermare, riapriva la scelta della cartella. La regola:
   all'apertura il fuoco va su "Importa", tranne in due casi: l'utente sta scrivendo in una casella
   (il fuoco tolto a meta' confermerebbe un tag scritto a meta') e un'altra finestra copre il
   riepilogo (Invio importerebbe senza che si veda); chiusa quella finestra, il fuoco va su "Importa".
   Si esegue l'ImportSummaryDialog VERO di src/components/ui.tsx con un React finto, senza DOM. Che
   Invio prema il pulsante col fuoco lo fa Chromium: resta da vedere sul programma vero.
   Uso:  node scripts/test-import-summary-enter.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF ENTER ON THE IMPORT SUMMARY
   Once the folder is picked the summary opens, but keyboard focus stayed on the "Load Folder" button
   underneath: Enter, pressed to confirm, reopened the folder picker. The rule: on opening the focus
   goes to "Import", except in two cases: the user is typing in a field (focus taken away midway would
   confirm a half-written tag) and another dialog covers the summary (Enter would import unseen); once
   that dialog is closed, the focus goes to "Import".
   The REAL ImportSummaryDialog of src/components/ui.tsx runs with a fake React, no DOM. That Enter
   presses the focused button is Chromium's job: it is left to be seen on the real program.
   Usage:  node scripts/test-import-summary-enter.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const testoUi = fs.readFileSync(path.join(radice, 'src/components/ui.tsx'), 'utf8');
const icone = new Set([...testoUi.matchAll(/import\s*\{([^}]*)\}\s*from\s*'lucide-react'/g)].flatMap(m => m[1].split(',').map(s => s.trim()).filter(Boolean)));

// ITALIANO: gli effetti girano dopo ogni disegno se una dipendenza e' cambiata, come in React.
// ENGLISH: effects run after each render if a dependency changed, as in React.
const finti = {
    name: 'finti',
    setup(b) {
        b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'f' }));
        b.onResolve({ filter: /^react\/jsx(-dev)?-runtime$/ }, () => ({ path: 'jsx', namespace: 'f' }));
        b.onResolve({ filter: /^lucide-react$/ }, () => ({ path: 'lucide', namespace: 'f' }));
        b.onResolve({ filter: /utils\/soundManager$/ }, () => ({ path: 'suoni', namespace: 'f' }));
        b.onLoad({ filter: /.*/, namespace: 'f' }, (a) => {
            if (a.path === 'react') return { loader: 'js', contents: `
                const G = () => globalThis.__GANCI__;
                export const useState = (v) => { const S = G(); const i = S.i++; if (!(i in S.v)) S.v[i] = typeof v === 'function' ? v() : v; return [S.v[i], (x) => { S.v[i] = typeof x === 'function' ? x(S.v[i]) : x; }]; };
                export const useRef = (v) => { const S = G(); const i = S.i++; if (!(i in S.v)) S.v[i] = { current: v }; return S.v[i]; };
                export const useEffect = (f, dip) => { const S = G(); const i = S.i++; const prima = S.v[i]; if (!prima || !dip || dip.some((d, k) => !Object.is(d, prima[k]))) S.effetti.push(f); S.v[i] = dip; };
                export const useCallback = (f) => f;
                export const useMemo = (f) => f();
                const React = { useState, useRef, useEffect, useCallback, useMemo, memo: (c) => c };
                export default React;` };
            if (a.path === 'jsx') return { loader: 'js', contents: `
                export const jsx = (type, props, key) => ({ type, props, key });
                export const jsxs = jsx; export const Fragment = 'Fragment';` };
            if (a.path === 'lucide') return { loader: 'js', contents: `const I = () => null; export const ${[...icone].map(n => n + ' = I').join(', ')};` };
            return { loader: 'js', contents: 'export const soundManager = { pop(){}, click(){}, chime(){}, enabled: false };' };
        });
    },
};
const u = await esbuild.build({
    entryPoints: [path.join(radice, 'src/components/ui.tsx')], bundle: true, format: 'esm', platform: 'node', write: false,
    plugins: [finti], logLevel: 'silent', jsx: 'automatic', absWorkingDir: radice,
});
const UI = await import('data:text/javascript;base64,' + Buffer.from(u.outputFiles[0].text).toString('base64'));
const trova = (nodo, prova, fuori = []) => {
    if (!nodo || typeof nodo !== 'object') return fuori;
    if (Array.isArray(nodo)) { nodo.forEach(n => trova(n, prova, fuori)); return fuori; }
    if (prova(nodo)) fuori.push(nodo);
    if (nodo.props) trova(nodo.props.children, prova, fuori);
    return fuori;
};

const t = new Proxy({}, { get: (_, k) => String(k) });
const riepilogo = (n) => ({ imagesCount: n, textFilesCount: 0, imagesWithText: 0, imagesWithoutText: n, recupero: null });
// ITALIANO: i due pulsanti mettono su window la guardia del doppio clic (test-import-summary-double-click.mjs): qui non serve.
// ENGLISH: the two buttons put the double-click guard on window (test-import-summary-double-click.mjs): not needed here.
globalThis.window = { addEventListener() { }, removeEventListener() { } };
// ITALIANO: una finestra con i suoi stati; `attivo` e' l'elemento col fuoco. A ogni disegno i pulsanti
//           veri si montano (ref e autoFocus) e poi girano gli effetti.
// ENGLISH: a dialog with its own states; `attivo` is the focused element. At each render the real
//          buttons are mounted (ref and autoFocus), then the effects run.
const pagina = (attivo) => {
    const ganci = { i: 0, v: {}, effetti: [] };
    const doc = { activeElement: attivo };
    const conferme = [];
    let montati = false;
    const disegna = (props) => {
        globalThis.__GANCI__ = ganci; globalThis.document = doc;
        ganci.i = 0; ganci.effetti = [];
        const albero = UI.ImportSummaryDialog({ summary: riepilogo(3), t, lang: 'it', isDarkMode: true, onConfirm: (v) => conferme.push(v), onCancel() { }, ...props });
        const pulsanti = trova(albero, n => n.type === 'button');
        for (const p of pulsanti) {
            const el = { tagName: 'BUTTON', nome: p.props.children, premi: () => p.props.onClick(), focus() { doc.activeElement = this; } };
            if (p.props.ref) p.props.ref.current = el;
            if (p.props.autoFocus && !montati) el.focus();
        }
        montati = pulsanti.length > 0;
        ganci.effetti.forEach(f => f());
        delete globalThis.document;
        return pulsanti.length;
    };
    return { disegna, conferme, fuoco: () => doc.activeElement.nome, premi: () => doc.activeElement.premi?.(), attiva: (el) => { doc.activeElement = el; } };
};
const caricaCartella = () => ({ tagName: 'BUTTON', nome: 'loadFolder' });

console.log('\n--- scelta la cartella, il riepilogo si apre ---');
{
    const p = pagina(caricaCartella());
    p.disegna({ isOpen: false });
    dice('riepilogo chiuso: il fuoco non si muove', 'loadFolder', p.fuoco());
    p.disegna({ isOpen: true });
    dice('riepilogo aperto: il fuoco e\' su "Importa"', 'importButton', p.fuoco());
    p.premi();
    dice('...e premerlo conferma', [true], p.conferme);
    p.disegna({ isOpen: false });
    p.attiva(caricaCartella());
    p.disegna({ isOpen: true, summary: riepilogo(5) });
    dice('alla seconda apertura lo stesso', 'importButton', p.fuoco());
}

console.log('\n--- quando il fuoco NON va tolto ---');
for (const tagName of ['INPUT', 'TEXTAREA']) {
    const p = pagina({ tagName, nome: 'casella' });
    p.disegna({ isOpen: false });
    p.disegna({ isOpen: true });
    dice(`l'utente sta scrivendo (${tagName}): il fuoco resta nella casella`, 'casella', p.fuoco());
}
{
    const p = pagina({ tagName: 'BUTTON', nome: 'finestraSopra' });
    p.disegna({ isOpen: false, coperto: true });
    p.disegna({ isOpen: true, coperto: true });
    dice('un\'altra finestra copre il riepilogo: il fuoco resta li\'', 'finestraSopra', p.fuoco());
    p.disegna({ isOpen: true, coperto: false });
    dice('...chiusa quella finestra, il fuoco va su "Importa"', 'importButton', p.fuoco());
}
{
    // ITALIANO: un nuovo disegno con lo stesso riepilogo non riprende il fuoco (l'utente e' andato su Annulla con Tab).
    // ENGLISH: a new render with the same summary does not take the focus back (the user went to Cancel with Tab).
    const p = pagina(caricaCartella());
    const summary = riepilogo(3);
    p.disegna({ isOpen: true, summary });
    p.attiva({ tagName: 'BUTTON', nome: 'cancel' });
    p.disegna({ isOpen: true, summary });
    dice('un altro disegno non riporta il fuoco su "Importa"', 'cancel', p.fuoco());
}

console.log('\n--- App.tsx dice al riepilogo quali finestre lo coprono ---');
{
    // ITALIANO: le stesse finestre per cui un rilascio di foto viene rifiutato (il riepilogo si aprirebbe sotto).
    // ENGLISH: the same dialogs for which a photo drop is refused (the summary would open under them).
    const app = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
    const prop = (/<ImportSummaryDialog [^\n]*? coperto=\{([^}]*)\}/.exec(app) || ['', ''])[1];
    dice('chiave API, editor, spiegazione «?», "Salvare prima di chiudere?", "Sovrascrivere?"', [],
        ['isTagEditorOpen', 'isApiKeyDialogOpen', 'aiuto', 'saveCloseDialog.isOpen', 'confirmDialog.sopra'].filter(v => !prop.includes(v)));
}

process.exit(esito());

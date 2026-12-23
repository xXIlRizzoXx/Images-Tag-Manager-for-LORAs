/* ITALIANO: PROVA DELLA VIRGOLA ARRIVATA NELLA CASELLA DEI TAG SENZA IL TASTO VIRGOLA
   La dettatura di Windows (Win+H) e le tastiere cinese e giapponese scrivono il testo tutto insieme,
   senza mandare il tasto «,»: «red hair, blue eyes» restava intero e con Invio, uscendo dalla casella
   o con la X su una pillola diventava UN tag con la virgola dentro. Il .txt usciva con un doppione
   («blue eyes, cat, red hair, blue eyes,») e riaprendo la cartella i tag erano diversi; nel riquadro
   delle trigger la voce unica finiva su tutte le foto. La regola: il testo si divide sempre sulle
   virgole, come nelle altre caselle (splitTagInput), con una sola chiamata a setTags.
   Si esegue il TagInput VERO di src/components/ui.tsx con un React finto, senza DOM.
   Uso:  node scripts/test-tag-input-comma-without-key.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF A COMMA THAT REACHED THE TAG BOX WITHOUT THE COMMA KEY
   Windows dictation (Win+H) and the Chinese and Japanese keyboards insert the text in one go, without
   sending the "," key: "red hair, blue eyes" stayed whole and with Enter, on leaving the box or with
   the X on a pill it became ONE tag with the comma inside. The .txt came out with a duplicate ("blue
   eyes, cat, red hair, blue eyes,") and reopening the folder the tags were different; in the trigger
   box the single item went onto every photo. The rule: the text is always split on commas, as in the
   other boxes (splitTagInput), with a single call to setTags.
   The REAL TagInput of src/components/ui.tsx runs with a fake React, no DOM.
   Usage:  node scripts/test-tag-input-comma-without-key.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();

// ITALIANO: un React finto con useState/useRef a ganci numerati e un lucide-react finto (come in
//           test-tag-case-duplicates.mjs): il componente si chiama come una funzione e restituisce l'albero.
// ENGLISH: a fake React with numbered useState/useRef hooks and a fake lucide-react (as in
//          test-tag-case-duplicates.mjs): the component is called as a function and returns the tree.
const testoUi = fs.readFileSync(path.join(radice, 'src/components/ui.tsx'), 'utf8');
const icone = new Set();
for (const m of testoUi.matchAll(/import\s*\{([^}]*)\}\s*from\s*'lucide-react'/g)) {
    m[1].split(',').map(s => s.trim().split(/\s+as\s+/)[0]).filter(Boolean).forEach(n => icone.add(n));
}
const finti = {
    name: 'finti',
    setup(b) {
        b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'finto' }));
        b.onResolve({ filter: /^react\/jsx-runtime$/ }, () => ({ path: 'jsx', namespace: 'finto' }));
        b.onResolve({ filter: /^lucide-react$/ }, () => ({ path: 'lucide', namespace: 'finto' }));
        b.onResolve({ filter: /soundManager$/ }, () => ({ path: 'suoni', namespace: 'finto' }));
        b.onLoad({ filter: /.*/, namespace: 'finto' }, (a) => {
            if (a.path === 'react') return { loader: 'js', contents: `
                const G = () => globalThis.__GANCI__;
                export const useState = (v) => { const S = G(); const i = S.i++; if (!(i in S.v)) S.v[i] = typeof v === 'function' ? v() : v; return [S.v[i], (x) => { S.v[i] = typeof x === 'function' ? x(S.v[i]) : x; }]; };
                export const useRef = (v) => { const S = G(); const i = S.i++; if (!(i in S.v)) S.v[i] = { current: v }; return S.v[i]; };
                export const useEffect = () => {};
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

// ITALIANO: mette `testo` nella casella con il solo evento input (nessun tasto «,») e poi lo conferma:
//           con un tasto, uscendo dalla casella, o con la X sulla pillola `x`. Restituisce i tag,
//           quante volte e' stato chiamato setTags e cosa resta scritto.
// ENGLISH: puts `testo` in the box with the input event alone (no "," key) and then confirms it: with
//          a key, by leaving the box, or with the X on the pill `x`. Returns the tags, how many times
//          setTags was called and what is left in the box.
const conferma = (iniziali, testo, come, { isGlobal = false, x = '' } = {}) => {
    globalThis.__GANCI__ = { i: 0, v: {} };
    globalThis.document = { hasFocus: () => true, activeElement: null };
    let tags = [...iniziali];
    let chiamate = 0;
    const albero = () => { globalThis.__GANCI__.i = 0; return UI.TagInput({ tags, setTags: (n) => { tags = n; chiamate++; }, isGlobal, lang: 'en' }); };
    const campo = () => trova(albero(), n => n.type === 'input')[0];
    campo().props.onChange({ target: { value: testo } });
    if (come === 'esci') campo().props.onBlur({ target: {} });
    else if (come === 'x') {
        const pillola = trova(albero(), n => n.type === 'span' && n.key === x)[0];
        trova(pillola, n => n.type === 'button')[0].props.onClick({ stopPropagation() { } });
    } else campo().props.onKeyDown({ key: come, preventDefault() { } });
    const r = { tags, chiamate, casella: campo().props.value };
    delete globalThis.document;
    return r;
};
const FOTO = ['blue eyes', 'cat'];
const DETTATO = 'red hair, blue eyes';

console.log('\n--- card con «blue eyes» e «cat», testo «red hair, blue eyes» arrivato senza il tasto virgola ---');
const atteso = { tags: ['blue eyes', 'cat', 'red hair'], chiamate: 1, casella: '' };
dice('Invio: entra solo «red hair»', atteso, conferma(FOTO, DETTATO, 'Enter'));
dice('tasto virgola in fondo: lo stesso', atteso, conferma(FOTO, DETTATO, ','));
dice('uscendo dalla casella: lo stesso', atteso, conferma(FOTO, DETTATO, 'esci'));
dice('X su «cat»: resta «blue eyes» ed entra «red hair», con una sola modifica',
    { tags: ['blue eyes', 'red hair'], chiamate: 1, casella: '' }, conferma(FOTO, DETTATO, 'x', { x: 'cat' }));
dice('piu\' tag nuovi, vuoti e doppioni nel testo: ognuno una volta sola',
    ['blue eyes', 'cat', 'red hair', 'smile'], conferma(FOTO, ' red hair,, Smile , Red Hair,', 'Enter').tags.map(t => t.toLowerCase()));

console.log('\n--- riquadro delle trigger ---');
for (const come of ['Enter', 'esci']) {
    dice(`«ohwx, sks» (${come}): due trigger, non una con la virgola`, { tags: ['ohwx', 'sks'], chiamate: 1, casella: '' }, conferma([], 'ohwx, sks', come, { isGlobal: true }));
}

console.log('\n--- casi vicini ---');
dice('un tag semplice con Invio', { tags: [...FOTO, 'red dress'], chiamate: 1, casella: '' }, conferma(FOTO, ' red dress ', 'Enter'));
dice('una virgola in fondo al testo', { tags: [...FOTO, 'hat'], chiamate: 1, casella: '' }, conferma(FOTO, 'hat,', 'esci'));
dice('tag gia\' presente con Invio: niente di nuovo, il testo resta', { tags: FOTO, chiamate: 0, casella: 'Cat' }, conferma(FOTO, 'Cat', 'Enter'));
dice('tutti gia\' presenti con Invio: niente di nuovo, il testo resta', { tags: FOTO, chiamate: 0, casella: 'cat, Blue Eyes' }, conferma(FOTO, 'cat, Blue Eyes', 'Enter'));
dice('tutti gia\' presenti uscendo: niente di nuovo, la casella si svuota', { tags: FOTO, chiamate: 0, casella: '' }, conferma(FOTO, 'cat, Blue Eyes', 'esci'));
dice('X su «cat» con «cat» scritto: la pillola si toglie e non torna', { tags: ['blue eyes'], chiamate: 1, casella: '' }, conferma(FOTO, 'cat', 'x', { x: 'cat' }));
dice('X senza testo scritto', { tags: ['blue eyes'], chiamate: 1, casella: '' }, conferma(FOTO, '', 'x', { x: 'cat' }));
dice('solo virgole o spazi: nessun tag', [0, 0, 0], [conferma(FOTO, ',,', 'Enter').chiamate, conferma(FOTO, ' , ', 'esci').chiamate, conferma(FOTO, '   ', 'Enter').chiamate]);

process.exit(esito());

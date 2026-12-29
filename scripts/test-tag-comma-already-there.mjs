/* ITALIANO: PROVA DEL TASTO VIRGOLA DOPO UN TAG CHE C'E' GIA'
   Scrivendo «1girl, solo, hat» su una foto che ha gia' «1girl», la virgola veniva fermata e «1girl» restava nella
   casella: il tag dopo ci si attaccava («1girl solo») e finiva cosi' nel .txt, senza un avviso. Lo stesso nel
   riquadro delle trigger, in «Cerca o aggiungi» del visualizzatore e nei tag del progetto. Ora la virgola svuota la
   casella: quel tag c'e' gia'. Con Invio il testo resta, come prima.
   Si battono i tasti uno per uno: il carattere entra solo se il gestore non ferma il tasto. Si eseguono il TagInput
   VERO (ui.tsx) con un React finto e i due gestori VERI ritagliati da Lightbox.tsx e App.tsx.
   Uso:  node scripts/test-tag-comma-already-there.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE COMMA KEY AFTER A TAG THAT IS ALREADY THERE
   Typing "1girl, solo, hat" on a photo that already has "1girl", the comma was stopped and "1girl" stayed in the box:
   the next tag stuck to it ("1girl solo") and went like that into the .txt, with no notice. The same in the trigger
   box, in the viewer's "Search or add" and in the project tags. Now the comma empties the box: that tag is already
   there. With Enter the text stays, as before.
   The keys are pressed one by one: the character goes in only when the handler does not stop the key. The REAL TagInput
   (ui.tsx) runs with a fake React, and the two REAL handlers cut out of Lightbox.tsx and App.tsx.
   Usage:  node scripts/test-tag-comma-already-there.mjs      (exits with code 1 if anything is off) */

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

const T = await import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, 'src/utils/tagCase.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const leggi = (f) => fs.readFileSync(path.join(radice, f), 'utf8').replace(/\r\n/g, '\n');
const pezzo = (testo, da, a) => {
    const i = testo.indexOf(da), f = i < 0 ? -1 : testo.indexOf(a, i);
    if (f < 0) { console.log('NO  gestore non trovato: ' + da); process.exit(1); }
    return testo.slice(i, f + a.length);
};
const compila = async (testo) => (await esbuild.transform(testo, { loader: 'tsx' })).code;
const suono = { pop() { } };

// ITALIANO: le tre caselle: { premi(evento), scrivi(testo), testo(), tag(), chiamate() }.
// ENGLISH: the three boxes: { premi(event), scrivi(text), testo(), tag(), chiamate() }.
const scheda = (iniziali) => {
    globalThis.__GANCI__ = { i: 0, v: {} };
    let tags = [...iniziali], chiamate = 0;
    const campo = () => { globalThis.__GANCI__.i = 0; return trova(UI.TagInput({ tags, setTags: (n) => { tags = n; chiamate++; }, lang: 'en' }), n => n.type === 'input')[0].props; };
    return { premi: (e) => campo().onKeyDown(e), scrivi: (x) => campo().onChange({ target: { value: x } }), testo: () => campo().value, tag: () => tags, chiamate: () => chiamate };
};
const jsVisualizzatore = await compila(pezzo(leggi('src/components/Lightbox.tsx'), '    const handleSidebarKeyDown = ', '\n    };\n'));
const visualizzatore = (iniziali) => {
    let tags = [...iniziali], filtro = '', chiamate = 0;
    const premi = (e) => new Function('currentTags', 'filterText', 'splitTagInput', 'hasTagIgnoringCase', 'updateTags', 'setFilterText', 'soundManager', 'image', jsVisualizzatore + '\nreturn handleSidebarKeyDown;')(
        tags, filtro, T.splitTagInput, T.hasTagIgnoringCase, (_, n) => { tags = n; chiamate++; }, (v) => { filtro = v; }, suono, { id: 'a' })(e);
    return { premi, scrivi: (x) => { filtro = x; }, testo: () => filtro, tag: () => tags, chiamate: () => chiamate };
};
const app = leggi('src/App.tsx');
const casellaProgetto = app.slice(app.indexOf('placeholder={t.addTagToProject}'));
const jsProgetto = await compila('const f = ' + pezzo(casellaProgetto, '(e: any) => {', '\n                                }') + ';');
const progetto = (iniziali) => {
    let tags = [...iniziali], chiamate = 0;
    const target = { value: '' };
    const premi = (e) => new Function('allUniqueTags', 'splitTagInput', 'hasTagIgnoringCase', 'setCustomProjectTags', 'soundManager', jsProgetto + '\nreturn f;')(
        tags, T.splitTagInput, T.hasTagIgnoringCase, (f) => { tags = f(tags); chiamate++; }, suono)({ ...e, target });
    return { premi, scrivi: (x) => { target.value = x; }, testo: () => target.value, tag: () => tags, chiamate: () => chiamate };
};
// ITALIANO: batte `scritto` un tasto alla volta («\n» = Invio).  ENGLISH: types `scritto` one key at a time ("\n" = Enter).
const batti = (casella, scritto) => {
    globalThis.document = { hasFocus: () => true, activeElement: null };
    for (const c of scritto) {
        let fermato = false;
        casella.premi({ key: c === '\n' ? 'Enter' : c, preventDefault() { fermato = true; } });
        if (!fermato && c !== '\n') casella.scrivi(casella.testo() + c);
    }
    delete globalThis.document;
    return { tag: casella.tag(), chiamate: casella.chiamate(), testo: casella.testo() };
};

const CI_SONO = ['1girl', 'smile'];
for (const [nome, crea] of [['scheda e riquadro delle trigger', scheda], ['«Cerca o aggiungi» del visualizzatore', visualizzatore], ['tag del progetto', progetto]]) {
    console.log(`\n--- ${nome}: ci sono gia' «1girl» e «smile» ---`);
    const scrivi = (x) => batti(crea(CI_SONO), x);
    dice('«1girl, solo, hat» e Invio: entrano «solo» e «hat»', { tag: [...CI_SONO, 'solo', 'hat'], chiamate: 2, testo: '' }, scrivi('1girl, solo, hat\n'));
    dice('«hat, smile, solo» e Invio: entrano «hat» e «solo»', { tag: [...CI_SONO, 'hat', 'solo'], chiamate: 2, testo: '' }, scrivi('hat, smile, solo\n'));
    dice('con altre maiuscole: lo stesso', { tag: [...CI_SONO, 'solo'], chiamate: 1, testo: '' }, scrivi('1Girl, solo\n'));
    dice('la virgola dopo un tag gia\' presente svuota la casella e non cambia i tag', { tag: CI_SONO, chiamate: 0, testo: '' }, scrivi('smile,'));
    dice('tutti tag nuovi: come prima', { tag: [...CI_SONO, 'red dress', 'solo', 'hat'], chiamate: 3, testo: '' }, scrivi('red dress, solo, hat\n'));
    dice('Invio su un tag gia\' presente: il testo resta', { tag: CI_SONO, chiamate: 0, testo: 'smile' }, scrivi('smile\n'));
    dice('la virgola a casella vuota non scrive niente', { tag: CI_SONO, chiamate: 0, testo: '' }, scrivi(','));
}

process.exit(esito());

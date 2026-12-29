/* ITALIANO: PROVA DEL BORDO DEL PANNELLO «TAG SUGGERITI», TRASCINATO QUANDO E' AL TETTO
   Nel visualizzatore il pannello ha un tetto (nelle classi) che lascia posto alla foto. Il trascinamento non
   lo conosceva: con la finestra piccola il pannello restava fermo a 320 px, ma la larghezza contata saliva
   fino a 900, veniva ricordata e si ritrovava la volta dopo, anche in galleria, dove il tetto non c'e'.
   Si trascina il bordo del componente TagSuggestionsPanel VERO, con un React finto; la larghezza a schermo si
   calcola dalle classi vere (qui non si apre nessuna finestra).
   Uso:  node scripts/test-suggestions-panel-drag.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE EDGE OF THE "SUGGESTED TAGS" PANEL, DRAGGED WHEN IT IS AT ITS CAP
   In the viewer the panel has a cap (in the classes) that leaves room for the photo. Dragging did not know
   it: with a small window the panel stayed still at 320 px, but the counted width went up to 900, was
   remembered and came back the next time, in the gallery too, where there is no cap.
   The edge of the REAL TagSuggestionsPanel component is dragged, with a fake React; the width on screen is
   worked out from the real classes (no window is opened here).
   Usage:  node scripts/test-suggestions-panel-drag.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();

// ITALIANO: un React finto con ganci numerati ed effetti con dipendenze.  ENGLISH: a fake React with numbered hooks and effects with dependencies.
const REACT = `
let S = [], k = 0, effetti = [];
export const R = { nuovo() { S = []; }, inizia() { k = 0; effetti = []; }, fine() { for (const e of effetti) e(); } };
export const useState = (v) => { const i = k++, s = S; if (!(i in s)) s[i] = typeof v === 'function' ? v() : v; return [s[i], (x) => { s[i] = typeof x === 'function' ? x(s[i]) : x; }]; };
export const useRef = (v) => { const i = k++; if (!(i in S)) S[i] = { current: v }; return S[i]; };
export const useEffect = (f, d) => { const i = k++, s = S, p = s[i]; if (!p || d.some((x, j) => x !== p.d[j])) effetti.push(() => { if (p && p.c) p.c(); s[i] = { d, c: f() }; }); };
export default {};`;
const uscita = await esbuild.build({
    stdin: { contents: "export { TagSuggestionsPanel } from './src/components/TagSuggestionsPanel'; export { R } from 'react';", resolveDir: radice, loader: 'ts' },
    bundle: true, format: 'esm', platform: 'node', write: false, jsx: 'automatic', logLevel: 'silent',
    plugins: [{
        name: 'finti',
        setup(b) {
            b.onResolve({ filter: /^react(\/jsx-runtime)?$|^lucide-react$/ }, (a) => ({ path: a.path, namespace: 'finto' }));
            b.onLoad({ filter: /.*/, namespace: 'finto' }, (a) => ({
                loader: 'js', contents: a.path === 'react' ? REACT
                    : a.path === 'lucide-react' ? 'module.exports = new Proxy({}, { get: () => "i" });'
                        : 'export const jsx = (t, p) => ({ t, p }); export const jsxs = jsx; export const Fragment = "F";',
            }));
        },
    }],
});

const CHIAVE = 'tagSuggestionsPanelWidth';
const memoria = new Map();
const ascolti = {};
globalThis.window = globalThis;
globalThis.localStorage = { getItem: (k) => memoria.get(k) ?? null, setItem: (k, v) => memoria.set(k, v) };
globalThis.document = { body: { style: {} }, addEventListener: (n, f) => { ascolti[n] = f; }, removeEventListener: (n, f) => { if (ascolti[n] === f) delete ascolti[n]; } };
const M = await import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));

/* ITALIANO: il pannello appena montato in una pagina larga `pagina`; `trascina(...)` preme sul bordo, porta il
             pannello a ogni larghezza data e lascia. `schermo()` = la larghezza che si vede, con il tetto delle classi.
   ENGLISH: the panel just mounted in a page `pagina` wide; `trascina(...)` presses the edge, takes the panel to each
            given width and lets go. `schermo()` = the width one sees, with the cap of the classes. */
const pannello = (pagina, isLightbox, ricordata) => {
    M.R.nuovo(); memoria.clear();
    if (ricordata) memoria.set(CHIAVE, String(ricordata));
    globalThis.innerWidth = pagina;
    // ITALIANO: il contenitore del visualizzatore: la pagina meno i margini (p-4, md:p-6).  ENGLISH: the viewer's container: the page minus its padding (p-4, md:p-6).
    const contenitore = { clientWidth: pagina - (pagina >= 768 ? 48 : 32) };
    const destra = pagina - 344;
    let v;
    const disegna = () => {
        M.R.inizia();
        v = M.TagSuggestionsPanel({ isOpen: true, isLightbox, onClose() { }, onTagClick() { }, lang: 'it', isDarkMode: true, t: {} });
        v.p.ref.current = { getBoundingClientRect: () => ({ right: destra }), offsetParent: contenitore, parentElement: contenitore };
        M.R.fine();
    };
    const contata = () => parseInt(v.p.style.width, 10);
    const tetto = () => {
        const largo = /(?:^|\s)lg:max-w-\[calc\(100vw_-_([\d.]+)rem\)\]/.exec(v.p.className);
        const stretto = /max-lg:max-w-\[calc\(100%_-_([\d.]+)rem\)\]/.exec(v.p.className);
        const c = pagina >= 1024 ? largo : stretto;
        return c ? (pagina >= 1024 ? pagina : contenitore.clientWidth) - Number(c[1]) * 16 : Infinity;
    };
    disegna();
    return {
        contata, tetto, schermo: () => Math.min(contata(), tetto()), ricordata: () => Number(memoria.get(CHIAVE)),
        trascina: (...larghezze) => {
            const bordo = [v.p.children].flat(9).find(n => n && n.p && n.p.role === 'separator');
            bordo.p.onMouseDown({ preventDefault() { }, stopPropagation() { } }); disegna();
            for (const l of larghezze) { ascolti.mousemove({ clientX: destra - l }); disegna(); }
            ascolti.mouseup({}); disegna();
        },
    };
};

console.log('\n--- nel visualizzatore, oltre il tetto ---');
for (const [pagina, massimo] of [[1024, 320], [1264, 560], [1366, 662], [900, 524]]) {
    const p = pannello(pagina, true);
    dice(`premessa: pagina ${pagina}, il tetto delle classi e' ${massimo}`, massimo, p.tetto());
    p.trascina(400, 600, 800);
    dice('...trascinato a 800: si ricorda la larghezza che si vede', [massimo, massimo, massimo], [p.schermo(), p.contata(), p.ricordata()]);
}
{
    const p = pannello(1024, true, 900);
    p.trascina(300);
    dice('una larghezza di 900 scelta a schermo intero: il bordo segue subito il mouse', [300, 300], [p.schermo(), p.ricordata()]);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const p = pannello(1904, true); p.trascina(500, 1200);
    dice('a schermo intero si arriva ancora a 900', [900, 900], [p.schermo(), p.ricordata()]);
    const s = pannello(1366, true); s.trascina(500);
    dice('sotto il tetto la larghezza e\' quella del mouse', [500, 500], [s.schermo(), s.ricordata()]);
    const m = pannello(1024, true); m.trascina(100);
    dice('il minimo resta 240', [240, 240], [m.schermo(), m.ricordata()]);
    const c = pannello(1024, true, 900); c.trascina();
    dice('un clic sul bordo senza muovere non tocca la larghezza ricordata', [320, 900], [c.schermo(), c.ricordata()]);
    for (const pagina of [900, 1024]) {
        const g = pannello(pagina, false); g.trascina(800);
        const a800 = [g.schermo(), g.ricordata()];
        g.trascina(1200);
        dice(`in galleria (pagina ${pagina}) nessun tetto: 800, e al massimo 900`, [800, 800, 900], [...a800, g.ricordata()]);
    }
}

process.exit(esito());

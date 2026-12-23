/* ITALIANO: PROVA: LA FOTO DOPO UNA FOTO INGRANDITA SI APRE AL CENTRO
   Nel visualizzatore, con una foto ingrandita e il mouse a destra, la freccia apriva la foto dopo a zoom zero ma con la
   posizione dell'ultimo punto del mouse: spostata di lato, e cosi' tutte le successive. Lo stesso quando la foto aperta
   si ricaricava dal disco. Ora al cambio di foto (o di file) torna al centro anche la posizione.
   Si esegue il componente Lightbox VERO con useState e useEffect finti.
   Uso:  node scripts/test-lightbox-zoom-recentered.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST: THE PHOTO AFTER A ZOOMED ONE OPENS CENTRED
   In the viewer, with a photo zoomed in and the mouse on the right, the arrow opened the next photo at zoom zero but
   with the position of the last mouse point: off to one side, and so were all the following ones. The same when the open
   photo was reloaded from disk. Now a change of photo (or of file) puts the position back to the centre too.
   The REAL Lightbox component is run with fake useState and useEffect.
   Usage:  node scripts/test-lightbox-zoom-recentered.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

// ITALIANO: ganci numerati ed effetti con dipendenze.  ENGLISH: numbered hooks and effects with dependencies.
let celle = [], n = 0, effetti = [];
const cambiato = (a, b) => !a || !b || a.length !== b.length || a.some((x, i) => !Object.is(x, b[i]));
globalThis.__ganci = {
    useState(v) { const i = n++; if (!(i in celle)) celle[i] = typeof v === 'function' ? v() : v; return [celle[i], (x) => { celle[i] = typeof x === 'function' ? x(celle[i]) : x; }]; },
    useRef(v) { const i = n++; if (!(i in celle)) celle[i] = { current: v }; return celle[i]; },
    useCallback(f) { n++; return f; }, useMemo(f) { n++; return f(); },
    useEffect(f, d) { const i = n++, c = celle[i]; if (!c || cambiato(c.d, d)) effetti.push(() => { if (c && c.via) c.via(); celle[i] = { d, via: f() }; }); },
};
const uscita = await esbuild.build({
    stdin: { contents: "export { Lightbox } from './src/components/Lightbox.tsx';", resolveDir: radice, loader: 'tsx' },
    bundle: true, format: 'cjs', platform: 'node', write: false, logLevel: 'silent',
    plugins: [{ name: 'ganci', setup(b) {
        b.onResolve({ filter: /^react$/ }, (a) => a.namespace === 'ganci' ? undefined : { path: 'react', namespace: 'ganci' });
        b.onLoad({ filter: /.*/, namespace: 'ganci' }, () => ({ resolveDir: radice, loader: 'js', contents:
            "import * as R from 'react'; export * from 'react'; export default (R.default || R); export const { useState, useRef, useEffect, useCallback, useMemo } = globalThis.__ganci;" }));
    } }],
});
const modulo = { exports: {} };
globalThis.window = { addEventListener() { }, removeEventListener() { } };
globalThis.document = { activeElement: null };
new Function('module', 'exports', 'require', uscita.outputFiles[0].text)(modulo, modulo.exports, require);

const nulla = () => { }, t = new Proxy({}, { get: (_, k) => String(k) });
const foto = (id) => ({ id, name: id + '.png', tags: [], originalTags: [], thumb: 'x', width: 1024, height: 1536, file: new File(['x'], id + '.png') });
let image = foto('a');
const disegna = () => {
    let el;
    for (let giro = 0; giro < 5; giro++) {
        n = 0; effetti = [];
        el = modulo.exports.Lightbox({ image, onClose: nulla, updateTags: nulla, allTags: [], t, onNext: nulla, onPrev: nulla, hasNext: true, hasPrev: true, showNotification: nulla, isDarkMode: true, lang: 'en', globalTriggers: [] });
        effetti.forEach(f => f());
    }
    return el;
};
const cerca = (nodo, vale) => {
    if (!nodo || typeof nodo !== 'object') return null;
    if (Array.isArray(nodo)) { for (const x of nodo) { const r = cerca(x, vale); if (r) return r; } return null; }
    return vale(nodo) ? nodo : cerca(nodo.props && nodo.props.children, vale);
};
const vista = () => { const s = cerca(disegna(), x => x.props && x.props.style && x.props.style.backgroundPosition !== undefined).props.style; return `${s.backgroundSize} @ ${s.backgroundPosition}`; };
const mouse = (gesto, x, y) => cerca(disegna(), k => k.key === image.id && k.props.onMouseMove).props[gesto]({ clientX: x, clientY: y, currentTarget: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 800 }) } });

console.log('\n--- si ingrandisce e si passa alla foto dopo ---');
dice('la prima foto si apre al centro', 'contain @ center', vista());
mouse('onClick', 500, 400); mouse('onMouseMove', 900, 400);
dice('ingrandita: la vista segue il mouse', '200% @ 90% 50%', vista());
image = foto('b');
dice('la foto dopo si apre al centro', 'contain @ center', vista());
image = foto('c');
dice('...e anche quella dopo ancora', 'contain @ center', vista());

console.log('\n--- la foto aperta e ingrandita si ricarica dal disco (stesso id, file nuovo) ---');
mouse('onClick', 100, 200);
dice('ingrandita', '200% @ 10% 25%', vista());
image = { ...image, file: new File(['y'], 'c.png') };
dice('ricaricata: al centro', 'contain @ center', vista());

console.log('\n--- quello che NON deve cambiare ---');
mouse('onClick', 900, 400);
image = { ...image, tags: ['smile'] };
dice('un tag aggiunto non tocca lo zoom', '200% @ 90% 50%', vista());
mouse('onClick', 900, 400);
dice('secondo clic: piu\' grande', '350% @ 90% 50%', vista());
mouse('onClick', 900, 400);
dice('terzo clic: torna intera, al centro', 'contain @ center', vista());

process.exit(esito());

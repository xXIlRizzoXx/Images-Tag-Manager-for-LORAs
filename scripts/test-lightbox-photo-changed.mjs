/* ITALIANO: PROVA DEL VISUALIZZATORE CON UNA FOTO CAMBIATA DA UN ALTRO PROGRAMMA
   Una PNG aperta con "Carica Immagini" e poi ritoccata altrove non si legge piu' (il File preso
   all'importazione e' un'istantanea, vedi src/utils/freshFile.ts). Il visualizzatore diceva "formato
   non supportato... oppure file danneggiato": falso, e senza il rimedio. La regola: quando l'immagine
   HD da' errore si prova a leggere un byte del file; se non si legge si mostra aiPhotoUnreadable (causa
   e rimedio, la frase dell'AI), se si legge resta imageUnreadable (TIFF, HEIC, file rovinato).
   Si esegue il componente VERO src/components/Lightbox.tsx con un React finto, senza DOM, e si fa
   scattare il suo onError. Il file cambiato e' vero: fs.openAsBlob rifiuta di leggere un file
   riscritto con lo stesso NotReadableError di Chromium.
   Uso:  node scripts/test-lightbox-photo-changed.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE VIEWER WITH A PHOTO CHANGED BY ANOTHER PROGRAM
   A PNG opened with "Load Images" and then retouched elsewhere can no longer be read (the File taken
   at import is a snapshot, see src/utils/freshFile.ts). The viewer said "unsupported format... or a
   damaged file": false, and with no remedy. The rule: when the HD image fails, one byte of the file is
   read; if it cannot be read aiPhotoUnreadable is shown (cause and remedy, the AI's sentence), if it can
   imageUnreadable stays (TIFF, HEIC, damaged file).
   The REAL component src/components/Lightbox.tsx runs with a fake React, no DOM, and its onError is
   fired. The changed file is real: fs.openAsBlob refuses to read a rewritten file with the same
   NotReadableError as Chromium.
   Usage:  node scripts/test-lightbox-photo-changed.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();

const finti = {
    name: 'finti',
    setup(b) {
        b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'f' }));
        b.onResolve({ filter: /^react\/jsx(-dev)?-runtime$/ }, () => ({ path: 'jsx', namespace: 'f' }));
        b.onResolve({ filter: /utils\/soundManager$/ }, () => ({ path: 'suoni', namespace: 'f' }));
        b.onResolve({ filter: /^lucide-react$/ }, () => ({ path: 'lucide', namespace: 'f' }));
        b.onLoad({ filter: /.*/, namespace: 'f' }, (a) => {
            // ITALIANO: gli effetti girano dopo il disegno se una dipendenza e' cambiata, con la loro pulizia prima.
            // ENGLISH: effects run after the render if a dependency changed, with their cleanup first.
            if (a.path === 'react') return { loader: 'js', contents: `
                const G = () => globalThis.__GANCI__;
                export const useState = (v) => { const S = G(); const i = S.i++; if (!(i in S.v)) S.v[i] = typeof v === 'function' ? v() : v; return [S.v[i], (x) => { S.v[i] = typeof x === 'function' ? x(S.v[i]) : x; }]; };
                export const useRef = (v) => { const S = G(); const i = S.i++; if (!(i in S.v)) S.v[i] = { current: v }; return S.v[i]; };
                export const useEffect = (f, dip) => { const S = G(); const i = S.i++; const p = S.v[i]; if (p && dip && !dip.some((d, k) => !Object.is(d, p.dip[k]))) return; S.effetti.push(() => { p?.pulisci?.(); S.v[i] = { dip, pulisci: f() }; }); };
                export const useLayoutEffect = useEffect;
                export const useCallback = (f) => f;
                export const useMemo = (f) => f();
                export const memo = (c) => c;
                const React = { useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo, memo };
                export default React;` };
            if (a.path === 'jsx') return { loader: 'js', contents: `
                export const jsx = (type, props, key) => ({ type, props, key });
                export const jsxs = jsx; export const Fragment = 'Fragment';` };
            if (a.path === 'lucide') return { loader: 'js', contents: 'module.exports = new Proxy({}, { get: () => () => null });' };
            return { loader: 'js', contents: 'export const soundManager = { pop(){}, click(){}, chime(){}, enabled: false };' };
        });
    },
};
const compila = async (contents) => {
    const u = await esbuild.build({ stdin: { contents, resolveDir: radice, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', write: false, plugins: [finti], logLevel: 'silent', jsx: 'automatic', absWorkingDir: radice });
    return import('data:text/javascript;base64,' + Buffer.from(u.outputFiles[0].text).toString('base64'));
};
const { Lightbox, translations } = await compila("export { Lightbox } from './src/components/Lightbox.tsx'; export { translations } from './src/constants.ts';");
const t = translations.en;

const visita = (nodo, f) => {
    if (Array.isArray(nodo)) { nodo.forEach(n => visita(n, f)); return; }
    if (!nodo || typeof nodo !== 'object') return;
    f(nodo);
    if (nodo.props) visita(nodo.props.children, f);
};
const giri = async (n = 30) => { for (let i = 0; i < n; i++) await new Promise(ok => setImmediate(ok)); };
// ITALIANO: con un file vero si aspetta che la rotella sparisca, al massimo circa 5 secondi: `giri` dura meno di
//           un millisecondo e la prova cadeva per caso se il disco tardava. Se resta, fallisce il controllo che segue.
// ENGLISH: with a real file the spinner is awaited to go away, for about 5 seconds at most: `giri` lasts less than
//          a millisecond and the test failed at random if the disk was late. If it stays, the next check fails.
const finche = async (v) => { for (let i = 0; i < 330 && v.velo() === 'rotella'; i++) await new Promise(ok => setTimeout(ok, 15)); };

// ITALIANO: il visualizzatore aperto: `mostra(foto)` disegna finche' gli stati si fermano; `errore()` fa
//           scattare l'onError dell'immagine HD di adesso; `velo()` dice cosa si legge sopra la foto.
// ENGLISH: the open viewer: `mostra(foto)` renders until the states settle; `errore()` fires the onError
//          of the current HD image; `velo()` tells what is read over the photo.
let indirizzi = 0;
globalThis.window = { addEventListener() { }, removeEventListener() { } };
URL.createObjectURL = () => 'blob:hd-' + (++indirizzi);
URL.revokeObjectURL = () => { };
const visualizzatore = () => {
    const ganci = { i: 0, v: {}, effetti: [] };
    let foto = null;
    const disegna = () => {
        let albero;
        for (let k = 0; k < 4; k++) {
            globalThis.__GANCI__ = ganci;
            ganci.i = 0; ganci.effetti = [];
            const no = () => { };
            albero = Lightbox({ image: foto, onClose: no, updateTags: no, allTags: [], t, onNext: no, onPrev: no, hasNext: true, hasPrev: true, slideDirection: null,
                showNotification: no, updateOriginalTags: no, dirHandle: null, isDarkMode: false, onMoveToTrash: no, imageIndex: 0, imageCount: 2, lang: 'en', globalTriggers: [] });
            ganci.effetti.forEach(f => f());
        }
        return albero;
    };
    const cerca = (prova) => { const fuori = []; visita(disegna(), n => { if (prova(n)) fuori.push(n); }); return fuori; };
    return {
        mostra: (f) => { foto = f; disegna(); },
        errore: () => { cerca(n => n.type === 'img' && n.props.alt === 'HD')[0].props.onError({}); },
        velo: () => {
            const testi = cerca(n => n.type === 'span').map(n => n.props.children);
            return testi.includes(t.aiPhotoUnreadable) ? 'non si legge piu\'' : testi.includes(t.imageUnreadable) ? 'formato o danneggiato' : testi.includes(t.loadingHD) ? 'rotella' : 'niente';
        },
    };
};
const foto = (id, file) => ({ id, name: id + '.png', tags: [], originalTags: [], thumb: 'thumb.png', file, width: 2048, height: 2048 });

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'itm-foto-cambiata-'));
try {
    const suDisco = async (nome, testo) => {
        const p = path.join(temp, nome);
        fs.writeFileSync(p, testo);
        const blob = await fs.openAsBlob(p);
        // ITALIANO: la lettura e' quella vera, ma sempre in ritardo di 20 ms, come con il disco occupato.
        // ENGLISH: the read is the real one, but always 20 ms late, as with a busy disk.
        const lento = { slice: (da, a) => ({ arrayBuffer: async () => { await new Promise(ok => setTimeout(ok, 20)); return blob.slice(da, a).arrayBuffer(); } }) };
        return { p, blob: lento };
    };

    console.log('\n--- foto senza cartella ritoccata in un altro programma ---');
    {
        const { p, blob } = await suDisco('ritoccata.png', 'prima');
        fs.writeFileSync(p, 'ritoccata e salvata, piu\' lunga di prima');
        let regola = '';
        try { await blob.slice(0, 1).arrayBuffer(); } catch (e) { regola = e.name; }
        dice('premessa: il file preso all\'importazione non si legge piu\'', 'NotReadableError', regola);
        const v = visualizzatore();
        v.mostra(foto('a', blob));
        dice('prima dell\'errore: la rotella', 'rotella', v.velo());
        v.errore();
        await finche(v);
        dice('si dice che non si legge piu\' dal disco, con il rimedio', 'non si legge piu\'', v.velo());
    }
    {
        const { p, blob } = await suDisco('cancellata.png', 'prima');
        fs.rmSync(p);
        const v = visualizzatore();
        v.mostra(foto('a', blob));
        v.errore();
        await finche(v);
        dice('foto cancellata dal disco: lo stesso', 'non si legge piu\'', v.velo());
    }

    console.log('\n--- foto che si legge ma non si puo\' mostrare: come prima ---');
    for (const [nome, testo] of [['foto.tif', 'II*'], ['vuota.png', '']]) {
        const { blob } = await suDisco(nome, testo);
        const v = visualizzatore();
        v.mostra(foto('a', blob));
        v.errore();
        await finche(v);
        dice(`${nome}: "formato non supportato oppure file danneggiato"`, 'formato o danneggiato', v.velo());
    }

    console.log('\n--- la risposta del disco arriva tardi, dopo il passaggio a un\'altra foto ---');
    {
        let rifiuta = () => { };
        const lento = { slice: () => ({ arrayBuffer: () => new Promise((_, no) => { rifiuta = () => no(new Error('NotReadableError')); }) }) };
        const buono = { slice: () => ({ arrayBuffer: async () => new ArrayBuffer(1) }) };
        const v = visualizzatore();
        v.mostra(foto('a', lento));
        v.errore();
        await giri();
        v.mostra(foto('b', buono));
        dice('la foto nuova si sta caricando', 'rotella', v.velo());
        v.errore();
        await giri();
        dice('la foto nuova ha la sua frase', 'formato o danneggiato', v.velo());
        rifiuta();
        await giri();
        dice('...e la risposta in ritardo della foto di prima non la cambia', 'formato o danneggiato', v.velo());
    }
    {
        let rifiuta = () => { };
        const lento = { slice: () => ({ arrayBuffer: () => new Promise((_, no) => { rifiuta = () => no(new Error('NotReadableError')); }) }) };
        const v = visualizzatore();
        v.mostra(foto('a', lento));
        v.errore();
        // ITALIANO: la foto da cartella si rilegge dal disco: stesso id, file nuovo.
        // ENGLISH: the photo from a folder is re-read from disk: same id, new file.
        v.mostra(foto('a', { slice: () => ({ arrayBuffer: async () => new ArrayBuffer(1) }) }));
        rifiuta();
        await giri();
        dice('foto riletta dalla cartella nel frattempo: si carica, senza frasi d\'errore', 'rotella', v.velo());
    }
} finally {
    fs.rmSync(temp, { recursive: true, force: true });
}

process.exit(esito());

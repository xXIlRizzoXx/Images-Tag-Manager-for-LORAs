/* ITALIANO: BANCO DI PROVA DELL'EDITOR DEI FILE DI TAG
   Esegue il componente TagFileEditor VERO con un React finto (ganci numerati, effetti con dipendenze) e
   file finti, di cui la prova decide quando finiscono la lettura e la scrittura. I testi sono le loro
   chiavi (tagEditorSave...). Nato da test-tag-editor-slow-save.mjs, che ha la sua copia.
   Non e' una prova: run-tests.mjs lancia solo i file test-*.mjs.

   ENGLISH: TEST BENCH OF THE TAG FILE EDITOR
   Runs the REAL TagFileEditor component with a fake React (numbered hooks, effects with dependencies) and
   fake files, whose read and write end when the test says so. The texts are their keys (tagEditorSave...).
   Born from test-tag-editor-slow-save.mjs, which has its own copy.
   Not a test: run-tests.mjs only runs test-*.mjs files. */

import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ITALIANO: un React finto con ganci numerati ed effetti con dipendenze.  ENGLISH: a fake React with numbered hooks and effects with dependencies.
const REACT = `
let S = [], k = 0, effetti = [];
export const R = { nuovo() { S = []; }, inizia() { k = 0; effetti = []; }, fine() { for (const e of effetti) e(); }, sporco: false };
export const useState = (v) => { const i = k++; const s = S; if (!(i in s)) s[i] = typeof v === 'function' ? v() : v;
    return [s[i], (x) => { const n = typeof x === 'function' ? x(s[i]) : x; if (n !== s[i]) { s[i] = n; R.sporco = true; } }]; };
export const useRef = (v) => { const i = k++; if (!(i in S)) S[i] = { current: v }; return S[i]; };
export const useEffect = (f, d) => { const i = k++; const s = S, p = s[i]; if (!p || !d || d.some((x, j) => x !== p.d[j])) effetti.push(() => { if (p && p.c) p.c(); s[i] = { d, c: f() }; }); };`;
const finti = {
    name: 'finti',
    setup(b) {
        b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'finto' }));
        b.onResolve({ filter: /^react\/jsx-runtime$/ }, () => ({ path: 'jsx', namespace: 'finto' }));
        b.onResolve({ filter: /^lucide-react$/ }, () => ({ path: 'lucide', namespace: 'finto' }));
        b.onResolve({ filter: /soundManager$/ }, () => ({ path: 'suoni', namespace: 'finto' }));
        b.onLoad({ filter: /.*/, namespace: 'finto' }, (a) => ({
            loader: 'js', contents: a.path === 'react' ? REACT
                : a.path === 'jsx' ? 'export const jsx = (t, p) => ({ t, p }); export const jsxs = jsx; export const Fragment = "F";'
                    : a.path === 'lucide' ? 'export const X = "i", FilePlus2 = "i", FolderOpen = "i", Save = "i", Tag = "i", ListPlus = "i", FileX2 = "i";'
                        : 'export const soundManager = { pop() { }, click() { }, chime() { } };',
        }));
    },
};
const uscita = await esbuild.build({
    stdin: { contents: "export { TagFileEditor } from './src/components/TagFileEditor'; export { R } from 'react';", resolveDir: radice, loader: 'ts' },
    bundle: true, format: 'esm', platform: 'node', write: false, jsx: 'automatic', plugins: [finti], logLevel: 'silent',
});
const M = await import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));

globalThis.window = globalThis;
// ITALIANO: i pulsanti che chiudono mettono un ascoltatore su window (fermaClicDiSeguito).  ENGLISH: the closing buttons put a listener on window.
globalThis.addEventListener = () => { }; globalThis.removeEventListener = () => { };
export const attendi = async () => { for (let i = 0; i < 8; i++) await new Promise(ok => setTimeout(ok, 0)); };
// ITALIANO: un file sul disco; con `lento` la scrittura resta ferma finche' la prova non chiama sblocca().
// ENGLISH: a file on disk; with `lento` the write stays still until the test calls sblocca().
// ITALIANO: con `letturaLenta` anche la lettura resta ferma, finche' la prova non chiama leggi().
// ENGLISH: with `letturaLenta` the read stays still too, until the test calls leggi().
export const file = (nome, testo, lento = false) => {
    const f = { name: nome, testo, lento, letturaLenta: false, scritture: 0, sblocca: () => { }, leggi: () => { } };
    f.getFile = async () => { if (f.letturaLenta) await new Promise(ok => { f.leggi = ok; }); return new File([f.testo], nome, { type: 'text/plain' }); };
    f.createWritable = async () => { let s = ''; return {
        write: async (x) => { s += x; },
        close: async () => { if (f.lento) await new Promise(ok => { f.sblocca = ok; }); f.testo = s; f.scritture++; },
        abort: async () => { },
    }; };
    return f;
};
const testi = new Proxy({}, { get: (_, k) => String(k) });
const piatto = (n) => n == null || typeof n === 'boolean' ? [] : Array.isArray(n) ? n.flatMap(piatto) : typeof n === 'object' ? [n, ...piatto(n.p && n.p.children)] : [n];
const scritto = (n) => piatto(n).filter(x => typeof x === 'string' || typeof x === 'number').join('').trim();

/* ITALIANO: l'editor appena aperto, foglio bianco. `apri(f)` e `salvaCome(f)` scelgono il file nella finestra finta.
   ENGLISH: the editor just opened, blank sheet. `apri(f)` and `salvaCome(f)` pick the file in the fake dialog.
   ITALIANO: `altre` = altre proprieta' passate all'editor (projectTags, onDirtyChange, scritturaInCorso).
   ENGLISH: `altre` = more properties handed to the editor (projectTags, onDirtyChange, scritturaInCorso). */
export const editor = (altre = {}) => {
    M.R.nuovo();
    const e = { avvisi: [], alProgetto: [] };
    const props = { isOpen: true, onClose() { props.isOpen = false; }, t: testi, isDarkMode: true, lang: 'en', showNotification: (m, tipo) => e.avvisi.push([m, tipo]),
        onFileSaved: (nome, tags) => e.alProgetto.push([nome, tags.join('|')]), projectTags: [], onImportTagsToProject() { }, ...altre };
    let albero;
    const disegna = () => { do { M.R.sporco = false; M.R.inizia(); albero = M.TagFileEditor(props); M.R.fine(); } while (M.R.sporco); return piatto(albero); };
    const tasto = (nome) => disegna().filter(n => n.t === 'button' && scritto(n) === nome).pop();
    e.premi = async (nome) => {
        const b = tasto(nome);
        // ITALIANO: un pulsante spento o assente non fa niente: lo dice il controllo dopo.  ENGLISH: an off or missing button does nothing: the next check tells.
        if (!b || b.p.disabled) { console.log(`    (pulsante ${b ? 'spento' : 'assente'}: ${nome})`); return; }
        b.p.onClick(); disegna(); await attendi(); disegna();
    };
    const casella = () => disegna().find(n => n.t === 'input' && n.p.type === 'text');
    e.digita = (testo) => { casella().p.onChange({ target: { value: testo } }); disegna(); };
    e.aggiungi = (tag) => { e.digita(tag); casella().p.onKeyDown({ key: 'Enter', preventDefault() { } }); disegna(); };
    e.togli = (tag) => { piatto(disegna().find(n => n.t === 'span' && n.p.title && scritto(n) === tag)).find(n => n.t === 'button').p.onClick(); disegna(); };
    e.casella = () => casella().p.value;
    e.titolo = () => scritto(disegna().find(n => n.t === 'p'));
    e.tag = () => disegna().filter(n => n.t === 'span' && n.p.title).map(scritto).join('|');
    e.chiede = (testo) => disegna().some(n => n.t === 'p' && scritto(n) === testo);
    e.x = () => { disegna().find(n => n.t === 'button').p.onClick(); disegna(); return e.chiede('tagEditorDiscardConfirm'); };
    e.apri = async (f) => {
        globalThis.showOpenFilePicker = async () => [f];
        await e.premi('tagEditorOpen');
        if (e.chiede('tagEditorDiscardConfirm')) await e.premi('closeWithoutSaving');
    };
    // ITALIANO: «Apri» senza rispondere alla domanda di scarto, e la via di riserva (il campo file, senza handle).
    // ENGLISH: "Open" without answering the discard question, and the fallback way (the file input, no handle).
    e.scegli = async (f) => { globalThis.showOpenFilePicker = async () => [f]; await e.premi('tagEditorOpen'); };
    e.scegliRiserva = async (f) => { disegna().find(n => n.t === 'input' && n.p.type === 'file').p.onChange({ target: { files: [f], value: '' } }); await attendi(); disegna(); };
    e.nuovo = async () => { await e.premi('tagEditorNew'); if (e.chiede('tagEditorDiscardConfirm')) await e.premi('closeWithoutSaving'); };
    e.salvaCome = async (f) => { globalThis.showSaveFilePicker = async () => f; await e.premi('tagEditorSaveAs'); };
    e.salvaEChiudi = async () => { await e.premi('tagEditorCloseFile'); await e.premi('saveAndClose'); };
    e.finisci = async (f) => { f.sblocca(); await attendi(); disegna(); };
    // ITALIANO: la X con «Chiudi senza salvare», e la riapertura della finestra (il componente resta montato, come in App).
    // ENGLISH: the X with "Close without saving", and the window reopened (the component stays mounted, as in App).
    e.scarta = async () => { const chiesto = e.x(); if (chiesto) await e.premi('closeWithoutSaving'); return chiesto; };
    e.riapri = async () => { props.isOpen = true; disegna(); await attendi(); disegna(); };
    // ITALIANO: chiude la finestra dell'editor senza passare dalla X.  ENGLISH: closes the editor window without going through the X.
    e.chiudiFinestra = () => { props.isOpen = false; disegna(); };
    return e;
};

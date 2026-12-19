/* ITALIANO: PROVA DELLA X DELLA FINESTRA CON UN TAG SCRITTO E NON CONFERMATO
   Un tag scritto nella casella di una card, o una trigger nel suo riquadro, senza premere Invio, stava solo nella
   casella: con la X (o Alt+F4) il programma, se non c'era altro da salvare, si chiudeva senza chiedere niente e la
   parola non andava ne' nel .txt ne' nel backup anti-crash. Con «Salva Modifiche» invece entrava, perche' il clic
   toglie il fuoco alla casella. Ora la chiusura la fa entrare come con Invio, poi decide come sempre.
   Si eseguono il TagInput VERO (src/components/ui.tsx, con un React finto) e i testi VERI di src/App.tsx: il gestore
   beforeunload, updateImageTags e handleGlobalTagsChange.
   Uso:  node scripts/test-window-close-pending-tag.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE WINDOW'S X WITH A TAG TYPED AND NOT CONFIRMED
   A tag typed in a card's box, or a trigger in its own box, without pressing Enter, lived only in the box: with the
   X (or Alt+F4) the program, when there was nothing else to save, closed asking nothing and the word reached
   neither the .txt nor the crash backup. With "Save Changes" it did go in, because the click takes the focus from
   the box. Now closing puts it in as Enter does, then decides as always.
   The REAL TagInput (src/components/ui.tsx, with a fake React) and the REAL texts of src/App.tsx run: the beforeunload
   handler, updateImageTags and handleGlobalTagsChange.
   Usage:  node scripts/test-window-close-pending-tag.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();

// ITALIANO: React e icone finti: gli stati stanno in una lista, per posizione.
// ENGLISH: fake React and icons: the states live in a list, by position.
const finti = { name: 'finti', setup(b) {
    b.onResolve({ filter: /^(react|react\/jsx-runtime|lucide-react)$|soundManager$/ }, a => ({ path: a.path, namespace: 'finto' }));
    b.onLoad({ filter: /.*/, namespace: 'finto' }, (a) => ({ loader: 'js', contents: a.path === 'lucide-react' ? 'module.exports = new Proxy({}, { get: (_, k) => k === "__esModule" ? false : String(k) });'
        : /soundManager$/.test(a.path) ? 'module.exports = { soundManager: { pop() {}, click() {}, chime() {} } };' : `
        const G = () => globalThis.__GANCI__;
        const useState = (v) => { const S = G(), i = S.i++; if (!(i in S.v)) S.v[i] = typeof v === 'function' ? v() : v; return [S.v[i], (x) => { S.v[i] = typeof x === 'function' ? x(S.v[i]) : x; }]; };
        const el = (type, props) => ({ type, props });
        module.exports = { useState, useRef: (v) => useState({ current: v })[0], useEffect() {}, useCallback: (f) => f, useMemo: (f) => f(), memo: (c) => c, jsx: el, jsxs: el, Fragment: 'F' };
        module.exports.default = module.exports;` }));
} };
const carica = async (rel, altro = {}) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent', ...altro,
})).outputFiles[0].text).toString('base64'));
const UI = await carica('src/components/ui.tsx', { plugins: [finti], jsx: 'automatic' });
const G = await carica('src/utils/closeGuard.ts');
const TC = await carica('src/utils/tagCase.ts');

const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
const ritaglia = async (intestazione, chiusura) => {
    const inizio = sorgente.indexOf(intestazione);
    chiusura.lastIndex = Math.max(inizio, 0);
    const fine = inizio < 0 ? null : chiusura.exec(sorgente);
    if (!fine) { console.log('NO  non trovato in src/App.tsx: ' + intestazione.trim()); process.exit(1); }
    return (await esbuild.transform(sorgente.slice(inizio, fine.index + fine[0].length), { loader: 'ts' })).code;
};
const codiceX = await ritaglia('        const allaChiusura = (e: BeforeUnloadEvent) => {', /\r?\n        \};\r?\n/g);
const codiceTag = await ritaglia('    const updateImageTags = useCallback(', /\r?\n    \}, \[globalTriggers\]\);\r?\n/g);
const codiceTrigger = await ritaglia('    const handleGlobalTagsChange = (', /\r?\n    \};\r?\n/g);
const nomiRef = [...new Set((codiceX + codiceTag + codiceTrigger).match(/\b\w+Ref\b/g))];
const nulla = () => { };

const trovaInput = (n) => {
    if (!n || typeof n !== 'object') return null;
    if (Array.isArray(n)) { for (const x of n) { const r = trovaInput(x); if (r) return r; } return null; }
    return n.type === 'input' ? n : trovaInput(n.props && n.props.children);
};
class Tasto { constructor(type, dati) { this.type = type; Object.assign(this, dati); } preventDefault() { } }

/* ITALIANO: il programma con una foto aperta (tag «cat», niente da salvare) e `scritto` nella casella che ha il
   fuoco: quella della card o il riquadro delle trigger. `attiva` = la finestra ha il fuoco (document.hasFocus).
   ENGLISH: the program with one open photo (tag "cat", nothing to save) and `scritto` in the box that has the focus:
   the card's or the trigger box. `attiva` = the window has the focus (document.hasFocus). */
const programma = ({ scritto, dove = 'card', electron = true, attiva = true, tags = ['cat'], altroCampo = false, refs: altriRef = {} }) => {
    const p = { finestra: null, avvisi: [], memoria: null };
    const refs = Object.fromEntries(nomiRef.map(n => [n, { current: false }]));
    Object.assign(refs, {
        imagesRef: { current: [{ id: 'a', file: { name: 'a.png' }, tags, originalTags: ['cat'], backupKey: 'E:\\ds\x1fa.png', lottoImport: 'l1', cartellaImport: '' }] },
        globalTriggersRef: { current: [] }, fotoChiuseRef: { current: new Map() }, lottiSessioneRef: { current: new Set() }, saveCloseDialogRef: { current: { isOpen: false } },
        salvataggioInCartellaRef: { current: { attivo: false, chiudi: null } }, ...altriRef,
    });
    p.refs = refs;
    const ganci = { v: [], i: 0 };
    const disegna = () => {
        globalThis.__GANCI__ = ganci; ganci.i = 0;
        const img = refs.imagesRef.current[0];
        return trovaInput(UI.TagInput(dove === 'card' ? { tags: img.tags, setTags: (t) => f.updateImageTags('a', t) }
            : { tags: refs.globalTriggersRef.current, setTags: f.handleGlobalTagsChange, isGlobal: true }));
    };
    // ITALIANO: l'elemento col fuoco come nel browser: gli attributi di TagInput, il suo testo, i tasti che gli arrivano.
    // ENGLISH: the focused element as in the browser: TagInput's attributes, its text, the keys that reach it.
    const casella = {
        tagName: 'INPUT',
        get value() { return disegna().props.value; },
        matches: (sel) => { const attr = (/\[([\w-]+)\]/.exec(sel) || [])[1]; return !altroCampo && sel.startsWith('input') && attr in disegna().props; },
        dispatchEvent: (e) => { if (e.type === 'keydown' && e.bubbles) disegna().props.onKeyDown(e); return true; },
        blur: () => disegna().props.onBlur(),
    };
    const documento = { hasFocus: () => attiva, activeElement: casella, body: {} };
    globalThis.document = documento;
    const nomi = ['window', 'document', 'KeyboardEvent', 'localStorage', 'dirHandle', 'scriviBackupSubito', 'modificheNonSalvate', 'showNotification', 't', 'setIsTagEditorOpen', 'setSaveCloseDialog', 'setTimeout',
        'useCallback', 'globalTriggers', 'setImages', 'setGlobalTriggers', 'uniqueTagsIgnoringCase', 'hasTagIgnoringCase', 'setHistory'];
    const f = new Function(...nomi, ...nomiRef, codiceX + codiceTag + codiceTrigger + '\nreturn { allaChiusura, updateImageTags, handleGlobalTagsChange };')(
        { electronAPI: electron ? {} : undefined, close: nulla }, documento, Tasto,
        { getItem: () => p.memoria, setItem: (k, v) => { p.memoria = v; }, removeItem: () => { p.memoria = null; } }, null,
        G.scriviBackupSubito, G.modificheNonSalvate, (m) => p.avvisi.push(m), new Proxy({}, { get: (_, k) => String(k) }), nulla, (d) => { p.finestra = d; }, (fn) => { fn(); return 1; },
        (x) => x, [], nulla, nulla, TC.uniqueTagsIgnoringCase, TC.hasTagIgnoringCase, nulla, ...nomiRef.map(n => refs[n]));
    disegna().props.onChange({ target: { value: scritto } });
    p.x = () => { const e = { fermata: false, preventDefault() { this.fermata = true; } }; f.allaChiusura(e); return e.fermata; };
    p.tag = () => refs.imagesRef.current[0].tags;
    p.backup = () => (p.memoria ? JSON.parse(p.memoria).sources.flatMap(s => Object.values(s.data).map(v => v.tags)) : null);
    p.resta = () => disegna().props.value;
    return p;
};
const aperta = (p) => !!(p.finestra && p.finestra.isOpen);

console.log('\n--- «red hat» scritto in una card, senza Invio ---');
for (const [nome, attiva] of [['X o Alt+F4', true], ['chiusa dalla barra delle applicazioni (finestra non attiva)', false]]) {
    const p = programma({ scritto: 'red hat', attiva });
    dice(nome + ': la chiusura si ferma e chiede se salvare', [true, true], [p.x(), aperta(p)]);
    dice('...la parola e\' un tag della foto, e la casella e\' vuota', [['cat', 'red hat'], ''], [p.tag(), p.resta()]);
    dice('...ed e\' nel backup anti-crash', [['cat', 'red hat']], p.backup());
}

console.log('\n--- «ohwx» scritto nel riquadro delle trigger, senza Invio ---');
{
    const p = programma({ scritto: 'ohwx', dove: 'trigger' });
    dice('la chiusura si ferma e chiede se salvare', [true, true], [p.x(), aperta(p)]);
    dice('la trigger e\' nel riquadro, davanti ai tag della foto e nel backup', [['ohwx'], ['ohwx', 'cat'], [['ohwx', 'cat']]], [p.refs.globalTriggersRef.current, p.tag(), p.backup()]);
}

console.log('\n--- quando non c\'e\' niente da far entrare si chiude subito, come prima ---');
for (const [nome, opzioni] of [
    ['casella vuota', { scritto: '' }],
    ['solo spazi', { scritto: '   ' }],
    ['un tag che la foto ha gia\'', { scritto: 'cat' }],
    ['lo stesso con altre maiuscole', { scritto: 'Cat' }],
    ['il fuoco e\' in un altro campo (la ricerca)', { scritto: 'red hat', altroCampo: true }],
    ['anteprima del browser', { scritto: 'red hat', electron: false }],
]) {
    const p = programma(opzioni);
    dice(nome, [false, false, ['cat'], null], [p.x(), aperta(p), p.tag(), p.backup()]);
}

console.log('\n--- casi vicini ---');
{
    const p = programma({ scritto: 'red hat', tags: ['cat', 'dog'] });
    dice('con un\'altra modifica da salvare: la domanda di sempre, e la parola e\' compresa', [true, true, ['cat', 'dog', 'red hat']], [p.x(), aperta(p), p.tag()]);
    const s = programma({ scritto: 'red hat', refs: { permettiChiusuraRef: { current: true } } });
    dice('dopo «Chiudi senza salvare» la finestra si chiude e basta', [false, ['cat']], [s.x(), s.tag()]);
    const w = programma({ scritto: 'red hat', refs: { isSavingRef: { current: true } } });
    dice('durante una scrittura la prima X avvisa, la seconda chiude, e la parola e\' nel backup', [true, ['closeWhileWriting'], false, [['cat', 'red hat']]], [w.x(), w.avvisi, w.x(), w.backup()]);
}

process.exit(esito());

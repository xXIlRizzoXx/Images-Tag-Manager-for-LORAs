/* ITALIANO: PROVA DI Ctrl+Z PREMUTO MENTRE IL PROGRAMMA DISEGNA UNA MODIFICA DELL'AI
   Una modifica che non nasce da un clic (AI via MCP, «Tagga tutte con AI») diventa un passo della cronologia
   in un compito DOPO il disegno, e la cronologia nuova si disegna dopo ancora. Un Ctrl+Z premuto in mezzo
   vedeva la cronologia di prima: toglieva due passi insieme (i tag dell'AI e quelli messi a mano dall'utente)
   e il passo dell'AI non veniva registrato, quindi Ctrl+Shift+Z non riportava piu' niente. Ora il tasto aspetta
   che l'ultima modifica sia un passo, poi annulla quella.
   React VERO (produzione) su un DOM finto, con i testi VERI di src/App.tsx: l'effetto della cronologia, handleUndo,
   handleRedo e l'effetto della tastiera. Il disegno della galleria e' finto e dura 60 ms.
   Uso:  node scripts/test-undo-during-ai-redraw.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF Ctrl+Z PRESSED WHILE THE PROGRAM IS DRAWING AN AI CHANGE
   A change that does not come from a click (AI through MCP, "Auto-tag all with AI") becomes a history step in a
   task AFTER the redraw, and the new history is drawn even later. A Ctrl+Z pressed in between saw the earlier
   history: it removed two steps together (the AI's tags and the ones the user typed by hand) and the AI's step was
   not recorded, so Ctrl+Shift+Z brought nothing back. Now the key waits for the last change to be a step, then
   undoes that one.
   REAL React (production) on a fake DOM, with the REAL texts of src/App.tsx: the history effect, handleUndo,
   handleRedo and the keyboard effect. The gallery redraw is fake and takes 60 ms.
   Usage:  node scripts/test-undo-during-ai-redraw.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

process.env.NODE_ENV = 'production';
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const nulla = () => { };
const nodo = () => ({ nodeType: 1, tagName: 'DIV', nodeName: 'DIV', namespaceURI: 'http://www.w3.org/1999/xhtml', firstChild: null, lastChild: null, childNodes: [], textContent: '', addEventListener: nulla, removeEventListener: nulla, appendChild: nulla, removeChild: nulla, insertBefore: nulla, setAttribute: nulla, removeAttribute: nulla, style: {} });
const documento = { ...nodo(), nodeType: 9, nodeName: '#document', createElement: nodo, createTextNode: nodo, documentElement: nodo(), body: nodo(), activeElement: null };
documento.defaultView = globalThis; globalThis.window = globalThis; globalThis.document = documento;
globalThis.HTMLIFrameElement = class { }; globalThis.getSelection = () => null; globalThis.addEventListener = nulla; globalThis.removeEventListener = nulla;
const richiedi = createRequire(import.meta.url);
const React = richiedi('react');
const { createRoot } = richiedi('react-dom/client');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const H = await carica('src/utils/historyUtils.ts');
const K = await carica('src/utils/shortcuts.ts');
const C = await carica('src/utils/tagCase.ts');

const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8').replace(/\r\n/g, '\n');
const tra = (inizio, fine, da = 0) => {
    const i = sorgente.indexOf(inizio, da), j = i < 0 ? -1 : sorgente.indexOf(fine, i);
    if (i < 0 || j < 0) { console.log('NO  non trovato in src/App.tsx: ' + inizio.trim()); process.exit(1); }
    return sorgente.slice(i, j + fine.length);
};
// ITALIANO: dal ref della bandierina di Annulla fino alla fine dell'effetto della cronologia (con quello che c'e' in
//           mezzo), l'allineamento di imagesRef, Annulla, Ripeti e, dopo lo stato della finestra di aiuto, tutto fino
//           alla fine dell'effetto della tastiera.
// ENGLISH: from the undo flag's ref to the end of the history effect (with whatever is in between), the imagesRef
//          alignment, Undo, Redo and, after the help window's state, everything to the end of the keyboard effect.
const AIUTO = '    const [aiuto, setAiuto] = useState<AiutoImpostazioni | null>(null);\n';
const testi = [
    tra('    const isUndoRedoAction = useRef(false);', '\n    }, [images]);'),
    tra('    useLayoutEffect(() => { imagesRef.current = images; }', '\n'),
    tra('    const handleUndo = useCallback(', '    }, [history, historyIndex, t]);'),
    tra('    const handleRedo = useCallback(', '    }, [history, historyIndex, t]);'),
    tra(AIUTO, '\n    }, [handleUndo, handleRedo,').slice(AIUTO.length) + ']);',
];
const codice = (await esbuild.transform(testi.join('\n'), { loader: 'ts' })).code;
const corpo = new Function('__s', 'with (__s) {\n' + codice + '\nconst importInCorsoRef = { current: [] };\nreturn { isUndoRedoAction };\n}');
const dorme = (ms) => new Promise(ok => setTimeout(ok, ms));

// ITALIANO: il programma con due foto importate (a, b) e il tag «MANO» messo a mano su a: 3 passi.
// ENGLISH: the program with two imported photos (a, b) and the tag "MANO" put by hand on a: 3 steps.
const programma = async () => {
    const p = { lento: 0, avvisi: 0, stato: null, scritto: null, sopra: false };
    const ascolta = new Set();
    const finestra = { addEventListener: (tipo, f) => ascolta.add(f), removeEventListener: (tipo, f) => ascolta.delete(f) };
    const doc = { get activeElement() { return p.scritto === null ? { tagName: 'BODY' } : { tagName: 'INPUT', type: 'text', value: p.scritto }; } };
    const chiusa = { isOpen: false };
    function App() {
        const s = {};
        for (const [nome, v] of [['images', []], ['history', []], ['historyIndex', -1], ['globalTriggers', []], ['customProjectTags', []], ['confirmDialog', chiusa]]) {
            [s[nome], s['set' + nome[0].toUpperCase() + nome.slice(1)]] = React.useState(v);
        }
        for (const [nome, v] of [['imagesRef', []], ['triggerHistoryRef', []], ['triggerEntrateRef', []], ['customTagsHistoryRef', []], ['customProjectTagsRef', []], ['elencoRegistratoRef', []], ['globalTriggersRef', []],
            ['tagDelleTriggerRef', new WeakMap()], ['txtAllImportRef', new Map()], ['passoElencoChiestoRef', false], ['discoNotoRef', new Map()]]) s[nome] = React.useRef(v);
        const [t] = React.useState({});
        if (p.lento) { const fine = Date.now() + p.lento; while (Date.now() < fine); }
        corpo({ ...H, ...K, ...C, ...s, t, window: finestra, document: doc, setToast: () => { p.avvisi++; },
            useEffect: React.useEffect, useLayoutEffect: React.useLayoutEffect, useCallback: React.useCallback, useRef: React.useRef,
            isTagEditorOpen: false, saveCloseDialog: chiusa, importSummary: chiusa, isApiKeyDialogOpen: false, isStatsOpen: false, exportChoice: null,
            updateAskOpen: false, updateFound: null, aiuto: null });
        p.stato = s;
        return null;
    }
    const contenitore = nodo(); contenitore.ownerDocument = documento;
    createRoot(contenitore).render(React.createElement(App));
    await dorme(40);
    // ITALIANO: React da' la precedenza a quello che nasce da un clic o da un tasto, e lo capisce da window.event.
    // ENGLISH: React gives precedence to what comes from a click or a key, and tells from window.event.
    const dallUtente = (tipo, f) => { globalThis.event = { type: tipo }; try { f(); } finally { globalThis.event = undefined; } };
    p.mano = (tag) => dallUtente('click', () => p.stato.setImages(v => v.map(x => x.id === 'a' ? { ...x, tags: [...x.tags, tag] } : x)));
    // ITALIANO: come il gestore MCP: imagesRef subito, poi setImages.  ENGLISH: like the MCP handler: imagesRef at once, then setImages.
    p.ai = (tag = 'AI') => { const metti = (v) => v.map(x => ({ ...x, tags: [...x.tags, tag] })); p.stato.imagesRef.current = metti(p.stato.imagesRef.current); p.stato.setImages(metti); };
    p.tasto = (ripeti = false) => {
        const e = { ctrlKey: true, shiftKey: ripeti, altKey: false, key: ripeti ? 'Z' : 'z', code: 'KeyZ', fermato: false, preventDefault() { this.fermato = true; } };
        dallUtente('keydown', () => { for (const f of [...ascolta]) f(e); });
        return e.fermato;
    };
    p.tag = () => p.stato.images.map(x => x.tags.join('+'));
    p.passi = () => p.stato.history.length;
    p.stato.setImages([{ id: 'a', tags: ['uno'] }, { id: 'b', tags: ['uno'] }]); await dorme(40);
    p.mano('MANO'); await dorme(40);
    return p;
};
const riposo = async (p) => { await dorme(450); p.lento = 0; };
const ripeti = async (p, volte) => { for (let i = 0; i < volte; i++) { p.tasto(true); await dorme(40); } };
const MANO = ['uno+MANO', 'uno'], AI = ['uno+MANO+AI', 'uno+AI'];

console.log('\n--- Ctrl+Z mentre si disegna la modifica dell\'AI ---');
for (const ms of [0, 20, 40, 100, 150, 250]) {
    const p = await programma();
    p.lento = 60;
    setTimeout(() => { p.ai(); if (ms === 0) p.tasto(); }, 0);
    if (ms) setTimeout(() => p.tasto(), ms);
    await riposo(p);
    const dopo = p.tag(), avvisi = p.avvisi;
    await ripeti(p, 2);
    dice(`tasto ${ms ? 'a ' + ms + ' ms' : 'prima del disegno'}: toglie solo i tag dell'AI, un avviso, e Ctrl+Shift+Z li riporta`, [MANO, 1, AI, 4], [dopo, avvisi, p.tag(), p.passi()]);
}

console.log('\n--- due Ctrl+Z ravvicinati durante il disegno ---');
{
    const p = await programma();
    p.lento = 60;
    setTimeout(() => p.ai(), 0);
    setTimeout(() => p.tasto(), 20); setTimeout(() => p.tasto(), 25);
    await riposo(p); await dorme(200);
    const dopo = p.tag();
    await ripeti(p, 1);
    const uno = p.tag();
    await ripeti(p, 2);
    dice('tolgono due passi esatti, e tutti e due tornano', [['uno', 'uno'], MANO, AI, 4], [dopo, uno, p.tag(), p.passi()]);
}

console.log('\n--- Ctrl+Shift+Z durante il disegno ---');
{
    const p = await programma();
    p.tasto(); await dorme(40);
    p.lento = 60;
    setTimeout(() => p.ai(), 0);
    setTimeout(() => p.tasto(true), 20);
    await riposo(p);
    dice('la modifica dell\'AI e\' l\'ultima: non c\'e\' niente da rifare, e non sparisce', ['uno+AI', 'uno+AI'], p.tag());
    p.tasto(); await dorme(40);
    dice('...e Ctrl+Z la toglie', ['uno', 'uno'], p.tag());
}

console.log('\n--- cronologia piena (50 passi) ---');
{
    const p = await programma();
    for (let i = 0; i < 52; i++) { p.mano('n' + i); await dorme(2); }
    await dorme(60);
    const prima = p.tag();
    p.lento = 30;
    setTimeout(() => p.ai(), 0); setTimeout(() => p.tasto(), 15);
    await riposo(p);
    dice('toglie solo i tag dell\'AI', [50, prima], [p.passi(), p.tag()]);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const p = await programma();
    const fermato = p.tasto();
    dice('niente in corso: Ctrl+Z parte subito', [true, 1], [fermato, p.avvisi]);
    await dorme(40);
    dice('...e toglie l\'ultima modifica', ['uno', 'uno'], p.tag());
    await ripeti(p, 1);
    p.scritto = 'ca';
    dice('con del testo nella casella Ctrl+Z resta della casella', [false, MANO], [p.tasto(), p.tag()]);
    p.scritto = null;
    p.lento = 60;
    setTimeout(() => p.ai(), 0);
    setTimeout(() => { p.scritto = 'ca'; dice('anche durante il disegno', false, p.tasto()); p.scritto = null; }, 20);
    await riposo(p);
    dice('...e non annulla niente', AI, p.tag());
}
{
    const p = await programma();
    p.lento = 60;
    setTimeout(() => p.ai(), 0);
    setTimeout(() => { p.tasto(); p.stato.setConfirmDialog({ isOpen: true }); }, 20);
    await riposo(p);
    dice('una conferma aperta mentre il tasto aspettava: non si annulla sotto la finestra', AI, p.tag());
}
{
    // ITALIANO: se il passo non arriva mai, il tasto non resta muto: dopo 2 secondi parte lo stesso.
    // ENGLISH: if the step never comes the key does not stay silent: after 2 seconds it runs anyway.
    const p = await programma();
    p.stato.passoElencoChiestoRef.current = true;
    p.tasto();
    await dorme(2300);
    dice('attesa senza fine: dopo 2 secondi Ctrl+Z parte comunque', ['uno', 'uno'], p.tag());
}

process.exit(esito());

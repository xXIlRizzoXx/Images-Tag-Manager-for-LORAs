/* ITALIANO: PROVA DI CTRL+Z SULL'IMPORTAZIONE DOPO «CHIUDI PROGETTO» -> «SALVA E CHIUDI»
   Con dei tag da salvare si preme «Chiudi progetto» e «Salva e chiudi», poi si apre un'altra cartella e
   si preme Ctrl+Z per togliere l'importazione: non succedeva niente e non compariva nessun avviso. Il
   salvataggio accende la bandierina «questo cambio non e' un passo» e la chiusura arrivava prima del
   disegno: l'effetto della cronologia la trovava accesa e non registrava la galleria vuota, cioe' il
   passo a cui Ctrl+Z torna. Dopo «Chiudi senza salvare», e all'avvio, funzionava.
   Si eseguono con React vero, su un documento finto, i testi VERI dell'effetto della cronologia, di
   handleUndo, handleSaveAndCloseProject, closeProjectNow e della fine di performSave (src/App.tsx).
   Uso:  node scripts/test-save-close-undo-next-import.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF CTRL+Z ON THE IMPORT AFTER "CLOSE PROJECT" -> "SAVE AND CLOSE"
   With tags to save, "Close project" and "Save and close" are pressed, then another folder is opened and
   Ctrl+Z is pressed to remove the import: nothing happened and no notice appeared. Saving turns on the
   "this change is not a step" flag and the close came before the redraw: the history effect found it on
   and did not record the empty gallery, that is the step Ctrl+Z goes back to. After "Close without
   saving", and at startup, it worked.
   The REAL text of the history effect, handleUndo, handleSaveAndCloseProject, closeProjectNow and the end
   of performSave (src/App.tsx) runs with the real React, on a fake document.
   Usage:  node scripts/test-save-close-undo-next-import.mjs      (exits with code 1 if anything is off) */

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
const C = await carica('src/utils/tagCase.ts');

const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8').replace(/\r\n/g, '\n');
const tra = (inizio, fine) => {
    const i = sorgente.indexOf(inizio), j = i < 0 ? -1 : sorgente.indexOf(fine, i);
    if (i < 0 || j < 0) { console.log('NO  non trovato in src/App.tsx: ' + inizio.trim()); process.exit(1); }
    return sorgente.slice(i, j + fine.length);
};
// ITALIANO: di performSave la scrittura dei .txt e' finta (30 ms); da "segno come salvati" in poi e' il testo vero.
// ENGLISH: in performSave the .txt writing is fake (30 ms); from "mark as saved" on it is the real text.
const testi = [
    tra('    const isUndoRedoAction = useRef(false);', '\n    }, [images]);'),
    tra('    useLayoutEffect(() => { imagesRef.current = images; }', '\n'),
    tra('    const handleUndo = useCallback(', '    }, [history, historyIndex, t]);'),
    tra('    const closeProjectNow = () => {', '\n    };\n'),
    tra('    const handleDiscardAndClose = () => {', '\n    };\n'),
    tra('    const handleSaveAndCloseProject = async () => {', '\n    };\n'),
    `const performSave = async (imagesToSave, fraseNonScritte = '', blocca = false) => {
        const savedIds = new Set(imagesToSave.map(i => i.id)), total = imagesToSave.length, failedNames = [], doppie = [];
        let scaricate = 0, svuotate = 0;
        await scritturaFinta();
        const allineaGemelli = await gemelliDelTxt();\n` + tra('        if (savedIds.size > 0) {\n            // ITALIANO: segnare i file', '        return riuscito;\n') + '};',
    'const handleSaveChanges = async () => performSave(images);',
];
const codice = (await esbuild.transform(testi.join('\n'), { loader: 'ts' })).code;
const corpo = new Function('__s', 'with (__s) {\n' + codice + '\nreturn { handleUndo, handleSaveAndCloseProject, handleDiscardAndClose };\n}');
const dorme = (ms) => new Promise(ok => setTimeout(ok, ms));
// ITALIANO: aspetta i disegni di React contando i giri del ciclo degli eventi (in Node React lavora con setImmediate),
// non un tempo: con il PC occupato un timer scade prima che il disegno sia finito e la prova cade senza motivo.
// ENGLISH: waits for React's redraws by counting event-loop turns (in Node React works with setImmediate), not a
// time: on a busy PC a timer expires before the redraw is finished and the test fails for no reason.
const disegnato = async () => { for (let i = 0; i < 50; i++) await new Promise(ok => setImmediate(ok)); };

// ITALIANO: importa una foto, le mette un tag, chiude con `chiudi`, importa un'altra foto e preme Ctrl+Z.
// ENGLISH: imports a photo, gives it a tag, closes with `chiudi`, imports another photo and presses Ctrl+Z.
const prova = async (chiudi) => {
    const p = { avvisi: [] };
    function App() {
        const s = {};
        for (const [nome, v] of [['images', []], ['history', []], ['historyIndex', -1], ['globalTriggers', []], ['customProjectTags', []]]) {
            [s[nome], s['set' + nome[0].toUpperCase() + nome.slice(1)]] = React.useState(v);
        }
        for (const [nome, v] of [['imagesRef', []], ['triggerHistoryRef', []], ['triggerEntrateRef', []], ['customTagsHistoryRef', []], ['customProjectTagsRef', []], ['elencoRegistratoRef', []], ['globalTriggersRef', []],
            ['tagDelleTriggerRef', new WeakMap()], ['txtAllImportRef', new Map()], ['passoElencoChiestoRef', false], ['discoNotoRef', new Map()], ['fotoChiuseRef', new Map()], ['progettoGenRef', 0],
            ['aiCancelRequestedRef', false], ['aiAbortControllerRef', null], ['mcpFineRef', null], ['isSavingRef', false], ['confirmDialogRef', null], ['avvisoSalvataggioRef', '']]) s[nome] = React.useRef(v);
        const [t] = React.useState({ undoSuccess: 'annullata' });
        p.f = corpo({ ...H, ...C, ...s, t, setToast: (x) => p.avvisi.push(x.message), scritturaFinta: () => dorme(30), localStorage: {},
            useEffect: React.useEffect, useLayoutEffect: React.useLayoutEffect, useCallback: React.useCallback, useRef: React.useRef,
            ultimoSvuotamento: null, soundManager: { chime: nulla, pop: nulla }, fotoDaSalvare: () => false, gemelliDelTxt: async () => nulla,
            setAiCancelRequested: nulla, backupDopoChiusura: nulla, releaseThumbnails: nulla, liberaAnteprimeProgetto: nulla, setUltimoSvuotamento: nulla, setSelectedForBulk: nulla,
            setStagedBulkTags: nulla, setDirHandle: nulla, setSelectedImageId: nulla, setCopiedTags: nulla, setTagSearch: nulla, setBulkSearch: nulla, showNotification: nulla,
            setSaveCloseDialog: nulla, chiudiFinestraSeRichiesto: nulla });
        p.s = s;
        return null;
    }
    const contenitore = nodo(); contenitore.ownerDocument = documento;
    createRoot(contenitore).render(React.createElement(App));
    await disegnato();
    p.s.setImages([{ id: 'a', tags: ['x'], originalTags: ['x'] }]); await disegnato();
    p.s.setImages(v => v.map(i => ({ ...i, tags: ['x', 'y'] }))); await disegnato();
    await p.f[chiudi](); await disegnato();
    const dopoChiusura = [p.s.images.length, p.s.history.length, p.s.historyIndex];
    p.s.setImages([{ id: 'n1', tags: ['z'], originalTags: ['z'] }]); await disegnato();
    p.avvisi.length = 0;
    p.f.handleUndo(); await disegnato();
    return { dopoChiusura, foto: p.s.images.length, avvisi: p.avvisi };
};

for (const [nome, chiudi] of [['Salva e chiudi', 'handleSaveAndCloseProject'], ['Chiudi senza salvare (non deve cambiare)', 'handleDiscardAndClose']]) {
    console.log(`\n--- ${nome} ---`);
    const r = await prova(chiudi);
    dice('chiuso: galleria vuota, e la cronologia riparte da quel passo', [0, 1, 0], r.dopoChiusura);
    dice('nuova cartella e Ctrl+Z: l\'importazione si annulla, con l\'avviso', [0, ['annullata']], [r.foto, r.avvisi]);
}

process.exit(esito());

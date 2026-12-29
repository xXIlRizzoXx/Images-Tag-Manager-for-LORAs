/* ITALIANO: PROVA: Ctrl+Z E Ctrl+Shift+Z ASPETTANO LA FINE DI UN'IMPORTAZIONE
   «Importa» confronta le foto in arrivo con quelle aperte una volta sola, all'inizio, e le mette in galleria solo dopo
   le miniature. Un Ctrl+Shift+Z (o Ctrl+Z) premuto nel mezzo rimetteva in galleria proprio quelle foto, e alla fine
   ogni foto era doppia: due schede sullo stesso .txt, con l'avviso verde di sempre. Ora, finche' un'importazione di
   questo progetto non e' finita, i due tasti non cambiano niente e lo dicono.
   Si eseguono i testi VERI di src/App.tsx: il gestore dei tasti, handleUndo, handleRedo, confermaImport e
   processImportData (import-harness.mjs).
   Uso:  node scripts/test-undo-during-import.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST: Ctrl+Z AND Ctrl+Shift+Z WAIT FOR AN IMPORT TO END
   "Import" compares the photos coming in with the open ones only once, at the start, and puts them in the gallery only
   after the thumbnails. A Ctrl+Shift+Z (or Ctrl+Z) pressed in between put those very photos back in the gallery, and in
   the end every photo was there twice: two cards on the same .txt, with the usual green notice. Now, until an import of
   this project is over, the two keys change nothing and say so.
   The REAL code of src/App.tsx is run: the key handler, handleUndo, handleRedo, confermaImport and processImportData
   (import-harness.mjs).
   Usage:  node scripts/test-undo-during-import.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';
import { creaApp, t } from './import-harness.mjs';
import { cartella } from './backup-sessions-harness.mjs';

const { dice, esito } = creaControlli();
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const H = await carica('src/utils/historyUtils.ts');
const R = await carica('src/utils/shortcuts.ts');
const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
const ritaglia = (inizio, chiusura) => {
    chiusura.lastIndex = Math.max(inizio, 0);
    const fine = inizio < 0 ? null : chiusura.exec(sorgente);
    if (!fine) { console.log('NO  gestori di Ctrl+Z non trovati in src/App.tsx'); process.exit(1); }
    return sorgente.slice(inizio, fine.index + fine[0].length);
};
const gancio = (nome) => ritaglia(sorgente.indexOf(`    const ${nome} = useCallback(`), /\r?\n    \}, \[history, historyIndex, t\]\);\r?\n/g);
const tasti = ritaglia(sorgente.lastIndexOf('const handleKeyDown = (e: KeyboardEvent) => {', sorgente.indexOf('handleUndo();')), /\r?\n        \};\r?\n/g);
const codice = (await esbuild.transform(gancio('handleUndo') + gancio('handleRedo') + tasti, { loader: 'ts' })).code;

/* ITALIANO: l'app dell'importazione con la sua cronologia. `premi(maiuscolo)` = Ctrl+Z (o Ctrl+Shift+Z) dal gestore vero.
   ENGLISH: the import app with its history. `premi(maiuscolo)` = Ctrl+Z (or Ctrl+Shift+Z) through the real handler. */
const scena = () => {
    const app = creaApp(), passi = { tutti: [[]], i: 0 };
    const s = { app };
    s.registra = () => { passi.tutti = [...passi.tutti.slice(0, passi.i + 1), app.images]; passi.i = passi.tutti.length - 1; };
    s.premi = (maiuscolo = false) => {
        const chiuso = { isOpen: false };
        const nomi = {
            ...R, useCallback: (f) => f, nearestDifferentStep: H.nearestDifferentStep, withLiveOriginalTags: H.withLiveOriginalTags, t,
            history: passi.tutti, historyIndex: passi.i, setHistoryIndex: (v) => { passi.i = v; }, setImages: (v) => { app.images = v; app.refs.imagesRef.current = v; },
            triggerHistoryRef: { current: [] }, globalTriggersRef: { current: [] }, customTagsHistoryRef: { current: [] }, customProjectTagsRef: { current: [] }, isUndoRedoAction: { current: false },
            discoNotoRef: { current: new Map() }, tagDelleTriggerRef: { current: new WeakMap() }, setGlobalTriggers() { }, elencoRegistratoRef: { current: [] }, setCustomProjectTags() { },
            setToast: (v) => app.notifiche.push([v.message, v.type]), showNotification: (m, tipo) => app.notifiche.push([m, tipo]),
            document: { activeElement: { tagName: 'BODY' } }, importInCorsoRef: app.refs.importInCorsoRef, progettoGenRef: app.refs.progettoGenRef,
            isTagEditorOpen: false, confirmDialog: chiuso, saveCloseDialog: chiuso, importSummary: chiuso, isApiKeyDialogOpen: false, isStatsOpen: false, exportChoice: null, updateAskOpen: false, updateFound: null, aiuto: null,
        };
        app.notifiche.length = 0;
        new Function(...Object.keys(nomi), codice + '\nreturn handleKeyDown;')(...Object.values(nomi))(
            { ctrlKey: true, shiftKey: maiuscolo, key: maiuscolo ? 'Z' : 'z', code: 'KeyZ', preventDefault() { } });
        return [...app.notifiche];
    };
    // ITALIANO: la X su una foto: esce dalla galleria, resta fra le chiuse, ed e' un passo.
    // ENGLISH: the X on a photo: it leaves the gallery, stays among the closed ones, and is a step.
    s.chiudi = (nome) => {
        const f = app.images.find(i => i.file.name === nome);
        app.refs.fotoChiuseRef.current.set(f.id, { id: f.id, name: nome, lotto: f.lottoImport, cartella: f.cartellaImport, foto: f });
        app.images = app.images.filter(i => i !== f); app.refs.imagesRef.current = app.images; s.registra();
    };
    s.importa = () => app.conferma(cartella('ds', ['ds/1.png', 'ds/2.png', 'ds/3.png']));
    s.miniature = async () => { while (app.refs.importAttiviRef.current === 0) await new Promise(ok => setTimeout(ok, 5)); };
    s.nomi = () => app.images.map(i => i.file.name);
    return s;
};
const TUTTE = ['1.png', '2.png', '3.png'], ASPETTA = [[t.folderOpenBusy, 'info']];

console.log('\n--- A: Ctrl+Z annulla l\'importazione, si riapre la cartella, Ctrl+Shift+Z ---');
for (const [quando, attesa] of [['mentre si confrontano le foto aperte', async () => { }], ['mentre si fanno le miniature', (s) => s.miniature()]]) {
    const s = scena();
    await s.importa(); s.registra();
    dice('premessa: Ctrl+Z svuota la galleria', [[[t.undoSuccess, 'info']], []], [s.premi(), s.nomi()]);
    const fine = s.importa();
    await attesa(s);
    dice(`${quando}: il tasto non cambia niente e lo dice`, [ASPETTA, []], [s.premi(true), s.nomi()]);
    await fine; s.registra();
    dice('...e alla fine ogni foto c\'e\' una volta sola', TUTTE, s.nomi());
}

console.log('\n--- B: X sulla 2, si riapre la cartella, Ctrl+Z ---');
{
    const s = scena();
    await s.importa(); s.registra(); s.chiudi('2.png');
    const fine = s.importa();
    await s.miniature();
    dice('durante l\'importazione: il tasto non cambia niente e lo dice', [ASPETTA, ['1.png', '3.png']], [s.premi(), s.nomi()]);
    await fine; s.registra();
    dice('...e alla fine ogni foto c\'e\' una volta sola', TUTTE, [...s.nomi()].sort());
    dice('a importazione finita Ctrl+Z la annulla', [[[t.undoSuccess, 'info']], ['1.png', '3.png']], [s.premi(), s.nomi()]);
    dice('...e Ctrl+Shift+Z la ripristina', [[[t.redoSuccess, 'info']], TUTTE], [s.premi(true), [...s.nomi()].sort()]);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const s = scena();
    await s.importa(); s.registra(); s.chiudi('2.png');
    const fine = s.importa();
    await s.miniature();
    // ITALIANO: Reset o Chiudi progetto: quell'importazione non e' piu' di questo progetto, e le sue foto non entrano.
    // ENGLISH: Reset or Close project: that import no longer belongs to this project, and its photos do not come in.
    s.app.refs.progettoGenRef.current++;
    dice('importazione di un progetto gia\' chiuso: Ctrl+Z funziona', [[[t.undoSuccess, 'info']], TUTTE], [s.premi(), [...s.nomi()].sort()]);
    await fine;
    dice('...e le sue foto non entrano', TUTTE, [...s.nomi()].sort());
}
{
    const s = scena();
    await s.importa(); s.registra();
    await s.app.conferma({ ...cartella('ds2', ['ds2/4.png']), txtFiles: null });
    dice('importazione fallita: non resta segnata come in corso', [['error'], 0], [s.app.notifiche.slice(-1).map(n => n[1]), s.app.refs.importInCorsoRef.current.length]);
    dice('...e Ctrl+Z funziona', [[[t.undoSuccess, 'info']], []], [s.premi(), s.nomi()]);
}

process.exit(esito());

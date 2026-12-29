/* ITALIANO: PROVA: MENTRE «SALVA MODIFICHE» SCRIVE NON SI APRE UNA CARTELLA
   Con un salvataggio lento si premeva Reset (o la X su una foto) e si riapriva la stessa cartella: i .txt venivano letti
   prima che il salvataggio li scrivesse, e le foto entravano con i tag vecchi segnate come salvate, mentre sul disco
   c'erano quelli nuovi. Ora, finche' «Salva Modifiche» non ha finito (domanda «Sovrascrivere?» compresa), le quattro
   aperture non partono e lo dicono, e una lettura con dentro la fine di un salvataggio non apre il riepilogo e invita
   a riaprire (come per lo svuotamento, vedi test-import-during-empty-trash.mjs).
   Si eseguono i testi VERI di src/App.tsx, con un disco finto.
   Uso:  node scripts/test-open-during-save.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST: NO FOLDER IS OPENED WHILE "SAVE CHANGES" IS WRITING
   With a slow save the user pressed Reset (or the X on a photo) and reopened the same folder: the .txt files were read
   before the save wrote them, and the photos came in with the old tags, marked as saved, while the disk held the new
   ones. Now, until "Save Changes" is done ("Overwrite?" question included), the four openings do not start and say so,
   and a read with the end of a save inside it does not open the summary and asks to open again (as for the emptying, see
   test-import-during-empty-trash.mjs).
   The REAL code of src/App.tsx is run, with a fake disk.
   Usage:  node scripts/test-open-during-save.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';
import { creaApp, cronologia as H } from './trash-harness.mjs';
import { creaApp as creaImport, t } from './import-harness.mjs';

const { dice, esito } = creaControlli();
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const S = await carica('src/utils/sidecarTags.ts');
const P = await carica('src/utils/pathUtils.ts');
const B = await carica('src/utils/tagBackup.ts');
const FS = await carica('src/utils/folderScan.ts');
const IF = await carica('src/utils/imageFile.ts');

const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
const ritaglia = (intestazione, chiusura = /\r?\n    \};\r?\n/g) => {
    const i = sorgente.indexOf(intestazione);
    chiusura.lastIndex = Math.max(i, 0);
    const fine = i < 0 ? null : chiusura.exec(sorgente);
    if (!fine) { console.log('NO  non trovato in src/App.tsx: ' + intestazione.trim()); process.exit(1); }
    return sorgente.slice(i, fine.index + fine[0].length);
};
const compila = async (pezzi) => (await esbuild.transform(pezzi.join('\n'), { loader: 'ts' })).code;
const esegui = (js, nomi, cosa) => new Function(...Object.keys(nomi), js + `\nreturn ${cosa};`)(...Object.values(nomi));
const salvataggio = await compila(['getOrderedTagString', 'fuoriGalleria', 'seguiFuoriGalleria', 'gemelliDelTxt', 'confermaSovrascrittura', 'performSave', 'handleSaveChanges'].map(n => ritaglia(`    const ${n} = `)));
const aperture = await compila([
    ritaglia('const makeBackupKeyer = ', /\r?\n\};\r?\n/g), ...['calculateImportSummary', 'importaCartellaScelta', 'handleLoadFolderClick', 'handleFolderUploadFallback', 'loadSidecarTxtFiles', 'handleImagesUpload', 'apriCartellaTrascinata'].map(n => ritaglia(`    const ${n} = `)),
    ritaglia('    const handleDroppedFiles = useCallback(', /\r?\n    \}, \[[^\]\r\n]*\]\);\r?\n/g),
]);

const muto = { log() { }, warn() { }, error() { } };
const chiuso = { isOpen: false };

/* ITALIANO: a, b, c aperte da una cartella, «dog» aggiunto ad a e b. salva() = «Salva Modifiche», che resta ferma sulla
             scrittura di a.txt finche' la prova non chiama finisci() (con `rotta` quella scrittura fallisce). `domanda` = la
             risposta a «Sovrascrivere?».
   ENGLISH: a, b, c open from a folder, "dog" added to a and b. salva() = "Save Changes", held on writing a.txt until the
            test calls finisci() (with `rotta` that write fails). `domanda` = the answer to "Overwrite?". */
const scena = async ({ rotta = false } = {}) => {
    const disco = new Map(['a', 'b', 'c'].flatMap(x => [[x + '.png', 'img'], [x + '.txt', 'cat,']]));
    const s = { disco, avvisi: [], riepilogo: null, selettori: 0, campoCartella: { value: 'x', click() { s.selettori++; } }, campoFoto: { value: 'x' }, primaDellaFine: null, domanda: null };
    let sblocca = () => { };
    const file = (n) => ({ name: n, type: n.endsWith('.txt') ? 'text/plain' : 'image/png', percorso: 'E:\\ds\\' + n, size: 3, lastModified: 1, webkitRelativePath: 'ds/' + n,
        arrayBuffer: async () => new TextEncoder().encode(disco.get(n)).buffer });
    s.file = file;
    s.dir = { kind: 'directory', name: 'ds', requestPermission: async () => 'granted', isSameEntry: async (o) => o === s.dir,
        getFileHandle: async (n) => {
            if (!disco.has(n)) throw new DOMException('x', 'NotFoundError');
            return { name: n, getFile: async () => file(n), createWritable: async () => {
                let testo = '';
                return { write: async (x) => { testo += x; }, abort: async () => { }, close: async () => {
                    if (n === 'a.txt') { await new Promise(ok => { sblocca = ok; }); if (rotta) throw new Error('disco staccato'); }
                    disco.set(n, testo);
                } };
            } };
        },
        async *values() { for (const n of [...disco.keys()].sort()) yield { kind: 'file', name: n, getFile: async () => file(n) }; if (s.primaDellaFine) await s.primaDellaFine(); } };
    const api = { beginFolderPick: async () => { }, takePickedFolderPath: async () => 'E:\\ds', getPathForFile: (f) => f.percorso || 'E:\\ds\\' + f.name,
        readSidecarTags: async () => { if (s.primaDellaFine) await s.primaDellaFine(); return []; } };
    const app = creaApp(['a', 'b', 'c'].map(id => ({ id, file: { name: id + '.png', size: 3, lastModified: 1 }, thumb: 'x', tags: ['cat'], originalTags: ['cat'], isTrashed: false, dirHandle: s.dir, width: 1, height: 1, lottoImport: 'L0', cartellaImport: 'ds' })), { api });
    s.app = app;
    await app.attendi();
    app.modifica(p => p.map(i => i.id === 'c' ? i : { ...i, tags: ['cat', 'dog'] })); await app.attendi();
    s.salvaTxtRef = { current: { attivo: false, finiti: 0 } };
    s.salva = () => {
        s.lavoro = esegui(salvataggio, {
            images: app.stato.images, globalTriggers: [], t, imagesRef: app.refs.imagesRef, importInCorsoRef: { current: [] }, window: { electronAPI: api }, document: {}, URL, Blob, console: muto, salvaTxtRef: s.salvaTxtRef,
            salvataggioSingoloInCorso: () => false, sidecarTagFileName: P.sidecarTagFileName, buildTagFileName: P.buildTagFileName, tagDopoEditor: S.tagDopoEditor, testoTxtSulDisco: S.testoTxtSulDisco,
            txtCambiatoSulDisco: S.txtCambiatoSulDisco, txtNonLettoInVigore: S.txtNonLettoInVigore, fotoDaSalvare: S.fotoDaSalvare, TXT_MAX_BYTES: 1 << 20, globalTriggersRef: app.refs.globalTriggersRef,
            tagDelleTriggerRef: app.refs.tagDelleTriggerRef, portaSegno: H.portaSegno, usciteConLaTrigger: H.usciteConLaTrigger, triggerHistoryRef: app.refs.triggerHistoryRef, withLiveOriginalTags: H.withLiveOriginalTags, fotoNeiPassi: H.fotoNeiPassi, seguiTxtNeiPassi: H.seguiTxtNeiPassi,
            cronologiaRef: app.refs.cronologiaRef, discoNotoRef: app.refs.discoNotoRef, isUndoRedoAction: app.refs.isUndoRedoAction, setImages: (v) => app.modifica(v), setHistory: (v) => { app.stato.history = v(app.stato.history); },
            setIsSaving() { }, setImportProgress() { }, showNotification() { }, soundManager: { chime() { } }, avvisoSalvataggioRef: { current: '' }, salvataggioInCartellaRef: { current: { attivo: false, chiudi: null } },
            chiusuraInScritturaRef: { current: false }, domandaSovrascritturaRef: { current: null }, confirmDialogRef: { current: chiuso }, setConfirmDialog: (d) => { if (d.isOpen) s.rispondi = d; },
        }, 'handleSaveChanges')();
        return app.attendi(20);
    };
    s.finisci = async () => { sblocca(); await s.lavoro; await app.attendi(20); };
    s.reset = async () => { app.render().handleResetProject(); await app.attendi(); app.stato.confirmDialog.onConfirm(); await app.attendi(); };
    s.chiudi = async (id) => { app.modifica(p => p.filter(i => i.id !== id)); await app.attendi(); };
    s.fn = esegui(aperture, {
        window: { showDirectoryPicker: async () => { s.selettori++; return s.dir; }, electronAPI: api }, t, showNotification: (m, tipo) => s.avvisi.push([m, tipo]), setImportSummary: (v) => { s.riepilogo = v; }, salvaTxtRef: s.salvaTxtRef,
        folderInputRef: { current: s.campoCartella }, imagesInputRef: { current: s.campoFoto }, scanDirectoryHandle: FS.scanDirectoryHandle, useCallback: (f) => f, isTagEditorOpen: false, isApiKeyDialogOpen: false, aiuto: null,
        saveCloseDialog: chiuso, confirmDialogRef: { current: chiuso }, importSummaryRef: { current: chiuso }, fileDiMac: FS.fileDiMac, eFileImmagine: IF.eFileImmagine, aperturaCartellaRef: { current: false }, cartellaProtettaOraRef: { current: 0 },
        svuotamentoInCorsoRef: { current: false }, svuotamentiRef: { current: 0 }, ripristinoInCorsoRef: { current: false }, imagesRef: app.refs.imagesRef, makeFolderKeyer: S.makeFolderKeyer, cartellaImmagine: S.cartellaImmagine,
        cartellaTesto: S.cartellaTesto, fileDaSidecar: S.fileDaSidecar, BACKUP_KEY_SEP: B.BACKUP_KEY_SEP, recuperoDellImport: B.recuperoDellImport, localStorage: { getItem: () => null }, console: muto,
    }, '{ handleLoadFolderClick, handleFolderUploadFallback, handleImagesUpload, handleDroppedFiles }');
    // ITALIANO: apre in un modo e dice che cosa si vede: quante foto nel riepilogo (null = non aperto) e gli avvisi.
    // ENGLISH: opens one way and tells what shows: how many photos in the summary (null = not opened) and the notices.
    s.apre = async (come = 'cartella') => {
        s.avvisi.length = 0; s.riepilogo = null;
        if (come === 'cartella') await s.fn.handleLoadFolderClick();
        else if (come === 'cartella trascinata') await s.fn.handleDroppedFiles([{ name: 'ds', type: '' }], [Promise.resolve(s.dir)]);
        else if (come === 'foto trascinate') await s.fn.handleDroppedFiles([file('a.png')]);
        else if (come === 'Carica immagini') await s.fn.handleImagesUpload({ target: { files: [file('a.png')] } });
        else await s.fn.handleFolderUploadFallback({ target: { files: [file('a.png')] } });
        return [s.riepilogo && s.riepilogo.pendingData.imgFiles.length, [...s.avvisi]];
    };
    // ITALIANO: «Importa»: le foto entrate, con i tag.  ENGLISH: "Import": the photos that came in, with their tags.
    s.importa = async () => {
        const imp = creaImport({ iniziali: app.stato.images });
        if (s.riepilogo) await imp.conferma(s.riepilogo.pendingData);
        return imp.images.map(i => `${i.file.name}: ${i.tags.join(', ')}`).sort();
    };
    return s;
};
const ASPETTA = [null, [[t.openWhileSaving, 'info']]], RIAPRI = [null, [[t.openSaveFinished, 'info']]];
const GIUSTE = ['a.png: cat, dog', 'b.png: cat, dog', 'c.png: cat'];
dice('le due frasi ci sono', ['string', 'string'], [typeof t.openWhileSaving, typeof t.openSaveFinished]);

for (const [come, togli] of [['Reset', s => s.reset()], ['la X su a.png', s => s.chiudi('a')]]) {
    console.log(`\n--- si salva, ${come}, si riapre la cartella ---`);
    const s = await scena();
    await s.salva(); await togli(s);
    dice('premessa: a.txt non e\' ancora scritto', 'cat,', s.disco.get('a.txt'));
    dice('"Carica Cartella": non si apre e lo dice, senza far scegliere', [ASPETTA, 0], [await s.apre(), s.selettori]);
    for (const altro of ['cartella trascinata', 'foto trascinate', 'Carica immagini', 'campo del browser']) dice(altro, ASPETTA, await s.apre(altro));
    dice('i due campi sono liberati', ['', ''], [s.campoFoto.value, s.campoCartella.value]);
    await s.finisci();
    dice('a salvataggio finito si apre', [3, []], await s.apre());
    dice('...e le foto hanno i tag del disco', GIUSTE, await s.importa());
}

console.log('\n--- la lettura e\' cominciata prima ---');
for (const come of ['cartella', 'cartella trascinata', 'foto trascinate', 'Carica immagini']) {
    const s = await scena();
    s.primaDellaFine = async () => { s.primaDellaFine = null; await s.salva(); };
    dice(`${come}: il salvataggio comincia durante la lettura e non e' finito`, ASPETTA, await s.apre(come));
    // ITALIANO: la lettura parte come se il salvataggio non ci fosse ancora, e finisce dopo di lui.
    // ENGLISH: the read starts as if the save were not there yet, and ends after it.
    const inCorso = s.salvaTxtRef.current.attivo;
    s.salvaTxtRef.current.attivo = false;
    s.primaDellaFine = async () => { s.primaDellaFine = null; s.salvaTxtRef.current.attivo = inCorso; await s.finisci(); };
    dice(`${come}: finito durante la lettura, si invita a riaprire`, RIAPRI, await s.apre(come));
    dice('...e riaprendo il riepilogo si apre', [come.startsWith('cartella') ? 3 : 1, []], await s.apre(come));
}

console.log('\n--- la domanda «Sovrascrivere?» ---');
for (const risposta of ['onCancel', 'onConfirm']) {
    const s = await scena();
    s.disco.set('a.txt', 'cat, hat,'); s.disco.set('b.txt', 'cat, hat,');
    await s.salva();
    dice('domanda aperta: il salvataggio non e\' finito, non si apre', [true, ASPETTA], [Boolean(s.rispondi), await s.apre()]);
    s.rispondi[risposta](); await s.app.attendi(20);
    if (risposta === 'onConfirm') { dice('con "si\'" scrive: non si apre', ASPETTA, await s.apre()); await s.finisci(); }
    else await s.lavoro;
    await s.app.attendi(20);
    dice(`...finito (${risposta === 'onCancel' ? 'no' : 'si\''}): si apre`, [3, []], await s.apre());
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const s = await scena({ rotta: true });
    await s.salva(); await s.finisci();
    dice('scrittura fallita: la cartella si apre lo stesso', ['cat,', [3, []]], [s.disco.get('a.txt'), await s.apre()]);
}
{
    const s = await scena();
    await s.salva(); await s.finisci(); await s.salva(); await s.lavoro;
    dice('niente da salvare: la cartella si apre', [3, []], await s.apre());
}
dice('un\'esportazione non scrive i .txt della cartella: non ferma le aperture', false, ritaglia('    const exportAllAsZip = async ').includes('salvaTxtRef'));

process.exit(esito());

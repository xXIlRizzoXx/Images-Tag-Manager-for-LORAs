/* ITALIANO: BANCO DI PROVA DI "IMPORTA" DEL RIEPILOGO (confermaImport + processImportData)
   Taglia dal VERO src/App.tsx confermaImport, processImportData e i pezzi che usano (asDirHandle,
   makeBackupKeyer, percorsiSuDisco) e li esegue con un'app finta, come test-import-reopen.mjs.
   Gli identificatori liberi sono passati per nome: una correzione che ne aggiunge uno a queste
   funzioni lo aggiunge anche qui.
   Non e' una prova: run-tests.mjs lancia solo i file test-*.mjs.

   ENGLISH: TEST BENCH FOR THE SUMMARY'S "IMPORT" (confermaImport + processImportData)
   Cuts confermaImport, processImportData and the pieces they use (asDirHandle, makeBackupKeyer,
   percorsiSuDisco) out of the REAL src/App.tsx and runs them with a fake app, as test-import-reopen.mjs
   does. The free identifiers are passed by name: a fix adding one to these functions adds it here too.
   Not a test: run-tests.mjs only runs test-*.mjs files. */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const A = await carica('src/utils/alreadyOpen.ts');
const S = await carica('src/utils/sidecarTags.ts');
const B = await carica('src/utils/tagBackup.ts');
const N = await carica('src/utils/importNotice.ts');
const H = await carica('src/utils/historyUtils.ts');
const P = await carica('src/utils/pathUtils.ts');
export const t = (await carica('src/constants.ts')).translations.en;

const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
const ritaglia = (inizioRe, chiusura) => {
    const m = inizioRe.exec(sorgente);
    if (!m) { console.log('NO  non trovato in src/App.tsx: ' + inizioRe); process.exit(1); }
    chiusura.lastIndex = m.index;
    const fine = chiusura.exec(sorgente);
    return sorgente.slice(m.index, fine.index + fine[0].length);
};
const dentro = () => /\r?\n    \};\r?\n/g;
const testo = [
    ritaglia(/const asDirHandle = /, /;\r?\n/g),
    ritaglia(/const makeBackupKeyer = /, /\r?\n\};\r?\n/g),
    ritaglia(/    const percorsiSuDisco = /, dentro()),
    ritaglia(/    const confermaImport = (async )?\([^)]*\) => \{/, dentro()),
    ritaglia(/    const processImportData = async \(/, dentro()),
].join('\n');
const codice = (await esbuild.transform(testo, { loader: 'ts' })).code;
const NOMI = ['importSummary', 'window', 'fotoGiaAperte', 'fileGiaAperti', 'imagesRef', 'setImportSummary', 'folderInputRef', 'showNotification', 't',
    'progettoGenRef', 'importInCorsoRef', 'nuovoIdFoto', 'makeFolderKeyer', 'BACKUP_KEY_SEP',
    'globalTriggersRef', 'setImages', 'setDirHandle', 'setIsImporting', 'setImportProgress', 'folderSignature', 'backupDellImport', 'localStorage',
    'TXT_MAX_BYTES', 'parseSidecarText', 'generateThumbnail', 'tagDiImport', 'tagDaRipristinare', 'recuperataConLeTrigger', 'anteprimeProgettoRef', 'soundManager',
    'avvisoImport', 'console', 'URL', 'leggiTestoSidecar', 'importAttiviRef', 'ripristinoInCorsoRef', 'isUndoRedoAction', 'setHistory', 'recuperoDellImport', 'ripresiSuFotoAperta', 'voceInSospeso',
    // ITALIANO: la foto ricollegata alla cartella porta il segno dei tag delle trigger (portaSegno in historyUtils).
    // ENGLISH: the photo relinked to its folder carries the trigger-tag mark (portaSegno in historyUtils).
    'portaSegno', 'tagDelleTriggerRef',
    // ITALIANO: la sorgente del backup tolta quando le foto della cartella sono tutte gia' aperte (tagBackup.ts).
    // ENGLISH: the backup source removed when the folder's photos are all already open (tagBackup.ts).
    'senzaSorgenteDellImport',
    // ITALIANO: i lotti e le modifiche della copia gia' decisi in questa sessione (li legge scriviBackupSubito).
    // ENGLISH: the batches and the backup's edits already decided in this session (scriviBackupSubito reads them).
    'lottiSessioneRef',
    // ITALIANO: le foto chiuse con la X: contano nell'impronta del loro lotto anche quando si cerca la copia.
    // ENGLISH: the photos closed with the X: they count in their batch's fingerprint when looking for the backup too.
    'fotoChiuseRef',
    // ITALIANO: per rileggere un .txt che il programma ha scritto mentre l'import era in corso.
    // ENGLISH: to read back a .txt the program wrote while the import was running.
    'sidecarTagFileName', 'testoTxtSulDisco'];
const fabbrica = new Function(...NOMI, codice + '\nreturn { confermaImport, processImportData, makeBackupKeyer };');

/* ITALIANO: l'app finta, con le foto `iniziali` gia' aperte. `percorsi` = Electron con i percorsi
   su disco (getPathForFile da' file.percorso). render(d) = le funzioni vere con il riepilogo `d`
   aperto; `riepilogoAperto` dice se "Importa" l'ha chiuso. `trigger` = il riquadro delle trigger durante l'import.
   `miniatura(file)` = facoltativa, una miniatura che finisce quando dice la prova.
   `ponte` = facoltativo, l'app di trash-harness.mjs: foto e cronologia sono le sue, con gli
   aggiornamenti disegnati a gruppi come fa React (qui invece ogni setImages vale un disegno).
   ENGLISH: the fake app, with the `iniziali` photos already open. `percorsi` = Electron with paths on
   disk (getPathForFile gives file.percorso). render(d) = the real functions with summary `d` open;
   `riepilogoAperto` tells whether "Import" closed it. `trigger` = the trigger box during the import.
   `miniatura(file)` = optional, a thumbnail that ends when the test says so.
   `ponte` = optional, the trash-harness.mjs app: photos and history are its own, with the updates
   drawn in batches as React does (here, instead, every setImages counts as one redraw). */
export const creaApp = ({ iniziali = [], percorsi = true, backup = null, trigger = [], miniatura = null, ponte = null } = {}) => {
    // ITALIANO: cambiStoria = gli aggiornamenti passati a setHistory, da applicare a una cronologia (vedi trash-harness).
    // ENGLISH: cambiStoria = the updates handed to setHistory, to apply to a history (see trash-harness).
    const app = { images: [...iniziali], notifiche: [], riepilogoAperto: true, passiSaltati: 0, cambiStoria: [] };
    const refs = { imagesRef: { current: app.images }, importInCorsoRef: { current: [] }, progettoGenRef: { current: 0 }, importAttiviRef: { current: 0 },
        ripristinoInCorsoRef: { current: false }, isUndoRedoAction: { current: false }, tagDelleTriggerRef: { current: new WeakMap() }, lottiSessioneRef: { current: new Set() }, fotoChiuseRef: { current: new Map() } };
    if (ponte) for (const nome of ['imagesRef', 'isUndoRedoAction', 'tagDelleTriggerRef']) refs[nome] = ponte.refs[nome];
    let id = 0;
    // ITALIANO: il backup anti-crash in un localStorage finto ma vivo: quello che il programma ci scrive si
    //           rilegge (app.backup()), e il riepilogo di "Importa" lo usa.
    // ENGLISH: the crash backup in a fake but live localStorage: what the program writes there is read back
    //          (app.backup()), and the "Import" summary uses it.
    let backupVivo = backup;
    const memoria = {
        getItem: (k) => (k === 'tagBackup' ? backupVivo : null),
        setItem: (k, v) => { if (k === 'tagBackup') backupVivo = String(v); },
        removeItem: (k) => { if (k === 'tagBackup') backupVivo = null; },
    };
    app.backup = () => backupVivo;
    // ITALIANO: lo stesso localStorage finto, per scriverci il backup vero (vedi backup-sessions-harness.mjs).
    // ENGLISH: the same fake localStorage, to write the real backup into (see backup-sessions-harness.mjs).
    app.memoria = memoria;
    const finestra = percorsi ? { electronAPI: { getPathForFile: (f) => f.percorso || '' } } : {};
    const setImages = ponte ? ponte.imposta('images') : (f) => {
        // ITALIANO: come l'effetto della cronologia: un cambio con isUndoRedoAction non diventa un passo.
        // ENGLISH: like the history effect: a change with isUndoRedoAction does not become a step.
        if (refs.isUndoRedoAction.current) { refs.isUndoRedoAction.current = false; app.passiSaltati++; }
        app.images = typeof f === 'function' ? f(app.images) : f;
        refs.imagesRef.current = app.images;
    };
    app.render = (d, riepilogo = null) => fabbrica({ isOpen: true, pendingData: d, summary: riepilogo }, finestra, A.fotoGiaAperte, A.fileGiaAperti, refs.imagesRef,
        (v) => { if (v && v.isOpen === false) app.riepilogoAperto = false; if (v && v.isOpen === true) app.riepilogoRiaperto = v; }, { current: null },
        (m, tipo) => app.notifiche.push([m, tipo]), t, refs.progettoGenRef, refs.importInCorsoRef, () => 'lotto' + (++id), S.makeFolderKeyer, B.BACKUP_KEY_SEP,
        { current: trigger }, setImages, () => { }, () => { }, () => { },
        B.folderSignature, B.backupDellImport, memoria, 1024 * 1024, S.parseSidecarText,
        async (f) => { if (miniatura) await miniatura(f); return { url: '', width: 1, height: 1 }; }, S.tagDiImport, B.tagDaRipristinare, B.recuperataConLeTrigger,
        { current: new Set() }, { chime() { } }, N.avvisoImport, { log() { }, warn() { }, error() { } }, { revokeObjectURL() { } }, S.leggiTestoSidecar,
        refs.importAttiviRef, refs.ripristinoInCorsoRef, refs.isUndoRedoAction, ponte ? ponte.imposta('history') : (f) => { app.cambiStoria.push(f); }, B.recuperoDellImport, B.ripresiSuFotoAperta, B.voceInSospeso || (() => false),
        H.portaSegno || ((da, copia) => copia), refs.tagDelleTriggerRef, B.senzaSorgenteDellImport || ((grezzo) => grezzo), refs.lottiSessioneRef, refs.fotoChiuseRef,
        P.sidecarTagFileName, S.testoTxtSulDisco);
    app.refs = refs;
    // ITALIANO: la finestra finta (window), per aggiungere altri canali di electronAPI.  ENGLISH: the fake window, to add more electronAPI channels.
    app.finestra = finestra;
    // ITALIANO: "Importa" del riepilogo, fino alla fine dell'import che fa partire (se ne fa partire uno).
    // ENGLISH: the summary's "Import", until the end of the import it starts (when it starts one).
    // ITALIANO: `recupera` = la casella "Recupera dalla copia di sicurezza" del riepilogo (assente = come prima).
    // ENGLISH: `recupera` = the summary's "Recover from the local backup" checkbox (absent = as before).
    app.conferma = async (d, ...recupera) => {
        const prima = refs.importAttiviRef.current;
        // ITALIANO: il riepilogo come lo calcola il programma (calculateImportSummary): con la casella se c'e' un backup.
        // ENGLISH: the summary as the program computes it (calculateImportSummary): with the checkbox when there is a backup.
        // ITALIANO: con le chiavi di backup delle foto, come calculateImportSummary.
        // ENGLISH: with the photos' backup keys, as calculateImportSummary.
        // ITALIANO: ma senza i lotti in memoria: qui il backup vivo di questa sessione si annuncia ancora, come un
        //           riepilogo calcolato prima, cosi' resta provata la guardia di confermaImport (caso R1). Il
        //           riepilogo vero si prova in test-backup-all-already-open (casi P3 e P3b).
        // ENGLISH: but without the batches in memory: here this session's live backup is still announced, like a
        //          summary computed earlier, so confermaImport's guard stays tested (case R1). The real summary is
        //          tested in test-backup-all-already-open (cases P3 and P3b).
        const chiave = app.render(d).makeBackupKeyer;
        const chiaveDi = chiave(d.folderOf, d.relPathOf), fogliaDi = chiave(d.folderOf, null);
        const chiavi = d.imgFiles.flatMap(f => [chiaveDi(f), fogliaDi(f)]);
        await app.render(d, { recupero: B.recuperoDellImport(backupVivo, d.handle, d.imgFiles, chiavi) }).confermaImport(...recupera);
        for (let i = 0; i < 500 && refs.importAttiviRef.current > prima; i++) await new Promise(ok => setTimeout(ok, 10));
    };
    app.nomi = () => app.images.map(i => i.file.name);
    app.ultimo = () => app.notifiche[app.notifiche.length - 1];
    return app;
};
// ITALIANO: una cartella scelta col selettore (`disco` = quale cartella vera e'); removeEntry annota.
// ENGLISH: a folder picked with the picker (`disco` = which real folder it is); removeEntry records.
export const cartella = (disco, nome) => {
    const c = { disco, name: nome, rimossi: [], getFileHandle() { } };
    c.isSameEntry = async (o) => Boolean(o) && o.disco === c.disco;
    c.removeEntry = async (n) => { c.rimossi.push(n); };
    return c;
};
// ITALIANO: il riepilogo di "Carica cartella" su `h`. ENGLISH: the "Load folder" summary on `h`.
export const riepilogo = (h, nomi, { percorsi = true, dimensione = 10, data = 1000 } = {}) => {
    const imgFiles = nomi.map(n => ({ name: n, percorso: percorsi ? 'E:\\' + h.name + '\\' + n : '', size: dimensione, lastModified: data }));
    const folderOf = new Map(imgFiles.map(f => [f, h]));
    const pathOf = percorsi ? new Map(imgFiles.map(f => [f, f.percorso])) : null;
    return { imgFiles, txtFiles: [], handle: h, folderOf, relPathOf: null, pathOf, cartellaRelOf: null };
};

/* ITALIANO: PROVA: MENTRE «ANNULLA LO SVUOTAMENTO» RIMETTE I FILE NON SI APRE UNA CARTELLA
   L'annullamento riprende prima le immagini e solo dopo i loro .txt. Chiudendo intanto il progetto e riaprendo la
   stessa cartella, il riepilogo contava foto senza testo: finito l'annullamento e premuto «Importa» entravano senza
   tag, segnate come salvate, con l'avviso verde, e i loro .txt erano sul disco. Fermare solo «Importa» non basta:
   dopo si usa l'elenco letto prima. Ora le quattro aperture non partono e lo dicono, e una lettura con dentro la
   fine di un annullamento non apre il riepilogo e invita a riaprire (come per lo svuotamento, vedi
   test-import-during-empty-trash.mjs).
   Si eseguono i testi VERI di src/App.tsx, con il disco e il Cestino di Windows finti.
   Uso:  node scripts/test-open-during-undo-empty.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST: NO FOLDER IS OPENED WHILE "UNDO THE EMPTYING" PUTS THE FILES BACK
   The undo takes the images back first and their .txt files only afterwards. Closing the project meanwhile and
   reopening the same folder, the summary counted photos without text: once the undo was over and "Import" pressed they
   came in without tags, marked as saved, with the green notice, while their .txt files were on disk. Stopping just
   "Import" is not enough: the list read earlier is used afterwards. Now the four openings do not start and say so, and
   a read with the end of an undo inside it does not open the summary and asks to open again (as for the emptying, see
   test-import-during-empty-trash.mjs).
   The REAL code of src/App.tsx is run, with a fake disk and a fake Windows Recycle Bin.
   Usage:  node scripts/test-open-during-undo-empty.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';
import { creaApp, apiFinta, foto } from './trash-harness.mjs';
import { creaApp as creaImport, t } from './import-harness.mjs';

const { dice, esito } = creaControlli();
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const S = await carica('src/utils/sidecarTags.ts');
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
const codice = (await esbuild.transform([
    ritaglia('const makeBackupKeyer = ', /\r?\n\};\r?\n/g), ritaglia('    const calculateImportSummary = '), ritaglia('    const importaCartellaScelta = async '),
    ritaglia('    const handleLoadFolderClick = async '), ritaglia('    const handleFolderUploadFallback = async '), ritaglia('    const loadSidecarTxtFiles = async '),
    ritaglia('    const handleImagesUpload = async '), ritaglia('    const apriCartellaTrascinata = async '),
    ritaglia('    const handleDroppedFiles = useCallback(', /\r?\n    \}, \[[^\]\r\n]*\]\);\r?\n/g),
].join('\n'), { loader: 'ts' })).code;
const NOMI = ['window', 't', 'showNotification', 'setImportSummary', 'folderInputRef', 'imagesInputRef', 'scanDirectoryHandle', 'useCallback', 'isTagEditorOpen',
    'isApiKeyDialogOpen', 'aiuto', 'saveCloseDialog', 'confirmDialogRef', 'fileDiMac', 'eFileImmagine', 'aperturaCartellaRef', 'cartellaProtettaOraRef', 'svuotamentoInCorsoRef', 'svuotamentiRef', 'ripristinoInCorsoRef', 'imagesRef',
    'makeFolderKeyer', 'cartellaImmagine', 'cartellaTesto', 'fileDaSidecar', 'BACKUP_KEY_SEP', 'recuperoDellImport', 'localStorage', 'console', 'importSummaryRef'];
const fabbrica = new Function(...NOMI, codice + '\nconst salvaTxtRef = { current: { attivo: false, finiti: 0 } };\nreturn { handleLoadFolderClick, handleFolderUploadFallback, handleImagesUpload, handleDroppedFiles };');

const TESTI = { 'a.txt': 'red hair, smile', 'b.txt': 'blue eyes', 'c.txt': 'car' };
const nome = (p) => p.slice(p.lastIndexOf('\\') + 1);

/* ITALIANO: c in galleria, a e b svuotate dal cestino, «Annulla lo svuotamento» fermo fra le immagini e i .txt, progetto
             chiuso. `finisci` fa tornare i .txt (o rompe il canale, con `guasto`).
   ENGLISH: c in the gallery, a and b emptied from the trash, "Undo the emptying" held between the images and the .txt
            files, project closed. `finisci` brings the .txt files back (or breaks the channel, with `guasto`). */
const scena = async ({ guasto = false } = {}) => {
    const disco = new Set(['c.png', 'c.txt']);
    let sblocca = null;
    const testi = new Promise(ok => { sblocca = ok; });
    const api = apiFinta({ ripristino: async (percorsi) => {
        if (percorsi[0].endsWith('.txt')) { await testi; if (guasto) throw new Error('canale chiuso'); }
        percorsi.forEach(p => disco.add(nome(p)));
        return { results: percorsi.map(p => ({ percorso: p, esito: 'ok' })) };
    } });
    const app = creaApp(['a', 'b', 'c'].map(x => foto(x, { cestinata: x !== 'c' })), { api });
    await app.attendi();
    await app.render().handleEmptyTrash(); await app.attendi(20);
    const conto = app.refs.svuotamentiRef.current;
    const annullo = app.render().annullaSvuotamento(); await app.attendi(20);
    app.render().closeProjectNow(); await app.attendi(20);

    const file = (n) => ({ name: n, type: n.endsWith('.txt') ? 'text/plain' : 'image/png', percorso: 'E:\\dataset\\' + n, size: 10, lastModified: 1, webkitRelativePath: 'dataset/' + n,
        arrayBuffer: async () => new TextEncoder().encode(TESTI[n] || '').buffer, text: async () => TESTI[n] || '' });
    const s = { app, disco, file, avvisi: [], riepilogo: null, selettori: 0, campoCartella: { value: 'x', click() { s.selettori++; } }, campoFoto: { value: 'x' }, primaDellaFine: null };
    s.cresciuto = () => app.refs.svuotamentiRef.current - conto;
    s.finisci = async () => { sblocca(); await annullo; await app.attendi(20); };
    s.dir = { kind: 'directory', name: 'dataset', requestPermission: async () => 'granted', isSameEntry: async (o) => o === s.dir, getFileHandle() { },
        async *values() {
            for (const n of [...disco].sort()) yield { kind: 'file', name: n, getFile: async () => file(n) };
            if (s.primaDellaFine) await s.primaDellaFine();
        } };
    const finestra = { showDirectoryPicker: async () => { s.selettori++; return s.dir; }, electronAPI: { beginFolderPick: async () => { }, takePickedFolderPath: async () => 'E:\\dataset',
        getPathForFile: (f) => f.percorso, readSidecarTags: async () => { if (s.primaDellaFine) await s.primaDellaFine(); return []; } } };
    s.fn = fabbrica(finestra, t, (m, tipo) => s.avvisi.push([m, tipo]), (v) => { s.riepilogo = v; }, { current: s.campoCartella }, { current: s.campoFoto }, FS.scanDirectoryHandle, (f) => f, false,
        false, null, { isOpen: false }, { current: { isOpen: false } }, FS.fileDiMac, IF.eFileImmagine, { current: false }, { current: 0 }, app.refs.svuotamentoInCorsoRef, app.refs.svuotamentiRef, app.refs.ripristinoInCorsoRef, app.refs.imagesRef,
        S.makeFolderKeyer, S.cartellaImmagine, S.cartellaTesto, S.fileDaSidecar, B.BACKUP_KEY_SEP, B.recuperoDellImport, { getItem: () => null }, { log() { }, warn() { }, error() { } }, { current: { isOpen: false } });
    return s;
};
const ASPETTA = [[t.undoEmptyWorking, 'info']], RIAPRI = [[t.openTrashChanged, 'info']];
const conteggi = (s) => s.riepilogo && [s.riepilogo.summary.imagesWithText, s.riepilogo.summary.imagesWithoutText];

console.log('\n--- annullamento in corso, progetto chiuso: nessuna apertura parte ---');
{
    const s = await scena();
    dice('premessa: le immagini sono tornate, i loro .txt no', ['a.png', 'b.png', 'c.png', 'c.txt'], [...s.disco].sort());
    await s.fn.handleLoadFolderClick();
    dice('"Carica Cartella": nessun selettore, nessun riepilogo, lo si dice', [0, null, ASPETTA], [s.selettori, conteggi(s), s.avvisi]);
    s.avvisi.length = 0; await s.fn.handleDroppedFiles([{ name: 'dataset', type: '' }], [Promise.resolve(s.dir)]);
    dice('cartella trascinata', [null, ASPETTA], [conteggi(s), s.avvisi]);
    s.avvisi.length = 0; await s.fn.handleDroppedFiles([s.file('a.png')]);
    dice('foto trascinate', [null, ASPETTA], [conteggi(s), s.avvisi]);
    s.avvisi.length = 0; await s.fn.handleImagesUpload({ target: { files: [s.file('a.png')] } });
    dice('"Carica immagini": campo liberato', [null, '', ASPETTA], [conteggi(s), s.campoFoto.value, s.avvisi]);
    s.avvisi.length = 0; await s.fn.handleFolderUploadFallback({ target: { files: [s.file('a.png')] } });
    dice('la cartella dal campo del browser: campo liberato', [null, '', ASPETTA], [conteggi(s), s.campoCartella.value, s.avvisi]);

    s.avvisi.length = 0; await s.finisci();
    await s.fn.handleLoadFolderClick();
    dice('ad annullamento finito la cartella si apre, tutte con il testo', [[3, 0], []], [conteggi(s), s.avvisi]);
    const imp = creaImport();
    if (s.riepilogo) await imp.conferma(s.riepilogo.pendingData);
    dice('...e "Importa" mette i tag dei .txt', [['a.png', 'red hair, smile'], ['b.png', 'blue eyes'], ['c.png', 'car']], imp.images.map(i => [i.file.name, i.tags.join(', ')]).sort());
}

console.log('\n--- la lettura e\' cominciata prima della fine dell\'annullamento ---');
{
    const s = await scena();
    // ITALIANO: la spia si accende dopo l'inizio della lettura: si parte come se l'annullamento non ci fosse ancora.
    // ENGLISH: the flag turns on after the read has begun: it starts as if the undo were not there yet.
    const prima = async (apri) => { s.avvisi.length = 0; s.app.refs.ripristinoInCorsoRef.current = false; await apri(); return [conteggi(s), s.avvisi]; };
    s.primaDellaFine = async () => { s.app.refs.ripristinoInCorsoRef.current = true; };
    dice('annullamento ancora in corso alla fine della lettura', [null, ASPETTA], await prima(() => s.fn.handleLoadFolderClick()));
    s.primaDellaFine = s.finisci;
    dice('annullamento finito durante la lettura: si invita a riaprire', [null, RIAPRI], await prima(() => s.fn.handleLoadFolderClick()));
    s.primaDellaFine = null;
    dice('...e riaprendo il riepilogo e\' giusto', [[3, 0], []], await prima(() => s.fn.handleLoadFolderClick()));
}
{
    const s = await scena();
    s.app.refs.ripristinoInCorsoRef.current = false; s.primaDellaFine = s.finisci;
    await s.fn.handleImagesUpload({ target: { files: [s.file('a.png')] } });
    dice('"Carica immagini": lo stesso', [null, RIAPRI], [conteggi(s), s.avvisi]);
}
for (const guasto of [false, true]) {
    const s = await scena({ guasto });
    dice(`il conto cresce solo alla fine (${guasto ? 'canale rotto' : 'riuscito'})`, 0, s.cresciuto());
    await s.finisci();
    dice('...una volta, e la spia si spegne', [1, false], [s.cresciuto(), s.app.refs.ripristinoInCorsoRef.current]);
}

process.exit(esito());

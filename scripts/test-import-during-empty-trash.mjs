/* ITALIANO: PROVA: MENTRE SI SVUOTA IL CESTINO NON SI APRE UNA CARTELLA
   "Svuota Cestino" toglie i file uno alla volta, ma le foto escono dal progetto solo alla fine. Riaprendo
   intanto la stessa cartella, la scansione trovava anche i file non ancora tolti; premuto "Importa" a
   svuotamento finito, quelle foto non risultavano piu' "gia' aperte" ed entravano come nuove, senza il
   loro file sul disco. Fermare solo "Importa" non basta: il riepilogo sarebbe ancora quello vecchio. Ora
   "Carica Cartella", "Carica immagini", il trascinamento e il ripiego del browser non partono finche' il
   programma sta togliendo i file, e lo dicono. Una scansione partita prima e finita durante lo svuotamento
   non apre il riepilogo. I campi dei file si liberano sempre, o la stessa scelta non ripartirebbe.
   Si eseguono i testi VERI di src/App.tsx.
   Uso:  node scripts/test-import-during-empty-trash.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST: NO FOLDER IS OPENED WHILE THE TRASH IS BEING EMPTIED
   "Empty Trash" removes the files one at a time, but the photos leave the project only at the end. Opening
   the same folder meanwhile, the scan also found the files not removed yet; pressing "Import" once the
   emptying was over, those photos no longer counted as "already open" and came in as new ones, without their
   file on disk. Stopping just "Import" is not enough: the summary would still be the old one. Now "Load
   Folder", "Load images", the drop and the browser fallback do not start while the program is removing the
   files, and say so. A scan started before and ended during the emptying does not open the summary. The file
   fields are always cleared, or the same choice would not fire again.
   The REAL code of src/App.tsx is run.
   Usage:  node scripts/test-import-during-empty-trash.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
// ITALIANO: gli avvisi in console della scansione sono ATTESI.  ENGLISH: the scan's console warnings are EXPECTED.
console.warn = () => { };
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const S = await carica('src/utils/sidecarTags.ts');
const B = await carica('src/utils/tagBackup.ts');
const FS = await carica('src/utils/folderScan.ts');
const IF = await carica('src/utils/imageFile.ts');
const lingue = (await carica('src/constants.ts')).translations;
const t = lingue.en;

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
    'isApiKeyDialogOpen', 'aiuto', 'saveCloseDialog', 'fileDiMac', 'eFileImmagine', 'aperturaCartellaRef', 'cartellaProtettaOraRef', 'svuotamentoInCorsoRef', 'imagesRef',
    'makeFolderKeyer', 'cartellaImmagine', 'cartellaTesto', 'fileDaSidecar', 'BACKUP_KEY_SEP', 'recuperoDellImport', 'localStorage', 'console'];
const fabbrica = new Function(...NOMI, codice + '\nreturn { handleLoadFolderClick, handleFolderUploadFallback, handleImagesUpload, handleDroppedFiles };');

const file = (nome) => ({ name: nome, type: /\.txt$/.test(nome) ? 'text/plain' : 'image/png', size: 10, lastModified: 1, webkitRelativePath: 'img/' + nome });
// ITALIANO: una cartella con a.png; `alGiro` gira mentre la si legge; `rotta` = una voce che non si legge.
// ENGLISH: a folder with a.png; `alGiro` runs while it is being read; `rotta` = an entry that cannot be read.
const cartella = ({ alGiro = () => { }, rotta = false } = {}) => ({
    kind: 'directory', name: 'img', requestPermission: async () => 'granted',
    async *values() {
        alGiro();
        yield { kind: 'file', name: 'a.png', getFile: async () => file('a.png') };
        if (rotta) yield { kind: 'file', name: 'z.png', getFile: async () => { throw new Error('bloccata'); } };
    },
});
const ambiente = (inCorso, { selettore = true, dir = null } = {}) => {
    const r = { avvisi: [], riepiloghi: 0, selettori: 0, registrazioni: 0, clicCampo: 0, spia: { current: inCorso }, campoCartella: { value: 'x', click() { r.clicCampo++; } }, campoFoto: { value: 'x' } };
    const finestra = { electronAPI: { beginFolderPick: async () => { r.registrazioni++; }, takePickedFolderPath: async () => 'E:\\img', getPathForFile: (f) => 'E:\\img\\' + f.name, readSidecarTags: async () => [] } };
    if (selettore) finestra.showDirectoryPicker = async () => { r.selettori++; return dir || cartella(); };
    r.fn = fabbrica(finestra, t, (m, tipo) => r.avvisi.push([m, tipo]), (v) => { if (v.isOpen) r.riepiloghi++; }, { current: r.campoCartella }, { current: r.campoFoto }, FS.scanDirectoryHandle, (f) => f, false,
        false, null, { isOpen: false }, FS.fileDiMac, IF.eFileImmagine, { current: false }, { current: 0 }, r.spia, { current: [] },
        S.makeFolderKeyer, S.cartellaImmagine, S.cartellaTesto, S.fileDaSidecar, B.BACKUP_KEY_SEP, B.recuperoDellImport, { getItem: () => null }, { log() { }, warn() { }, error() { } });
    return r;
};
const AVVISO = [[t.openWhileEmptying, 'info']];
const trascinaCartella = (r, dir = cartella()) => r.fn.handleDroppedFiles([{ name: 'img', type: '' }], [Promise.resolve(dir)]);

console.log('\n--- svuotamento in corso: nessuna apertura parte ---');
{
    const r = ambiente(true);
    await r.fn.handleLoadFolderClick();
    dice('"Carica Cartella": nessun selettore, nessun riepilogo, lo si dice', [0, 0, 0, AVVISO], [r.selettori, r.registrazioni, r.riepiloghi, r.avvisi]);
    const b = ambiente(true, { selettore: false });
    await b.fn.handleLoadFolderClick();
    dice('...nemmeno il campo di ripiego del browser', [0, AVVISO], [b.clicCampo, b.avvisi]);
    await b.fn.handleFolderUploadFallback({ target: { files: [file('a.png')] } });
    dice('...e se la cartella arriva dal campo: niente riepilogo, campo liberato', [0, '', 2], [b.riepiloghi, b.campoCartella.value, b.avvisi.length]);
}
{
    const r = ambiente(true);
    await r.fn.handleImagesUpload({ target: { files: [file('a.png')] } });
    dice('"Carica immagini": niente riepilogo, campo liberato', [0, '', AVVISO], [r.riepiloghi, r.campoFoto.value, r.avvisi]);
    const f = ambiente(true);
    await f.fn.handleDroppedFiles([file('a.png')]);
    dice('foto trascinate: niente riepilogo', [0, AVVISO], [f.riepiloghi, f.avvisi]);
    const c = ambiente(true);
    await trascinaCartella(c);
    dice('cartella trascinata: niente riepilogo e nessuna registrazione del percorso', [0, 0, AVVISO], [c.riepiloghi, c.registrazioni, c.avvisi]);
}

console.log('\n--- scansione partita prima e finita durante lo svuotamento ---');
{
    const r = ambiente(false);
    await trascinaCartella(r, cartella({ alGiro: () => { r.spia.current = true; }, rotta: true }));
    dice('il riepilogo non si apre e l\'avviso non viene coperto da quello delle voci saltate', [0, AVVISO], [r.riepiloghi, r.avvisi]);
    r.spia.current = false;
    await trascinaCartella(r);
    dice('finito lo svuotamento, la stessa cartella si apre', 1, r.riepiloghi);
}

console.log('\n--- quello che NON deve cambiare (nessuno svuotamento) ---');
{
    const r = ambiente(false, { dir: cartella({ rotta: true }) });
    await r.fn.handleLoadFolderClick();
    dice('"Carica Cartella" apre il riepilogo e dice le voci saltate', [1, 1, [[t.folderEntriesSkipped.replace('{n}', '1'), 'info']]], [r.selettori, r.riepiloghi, r.avvisi]);
    const i = ambiente(false);
    await i.fn.handleImagesUpload({ target: { files: [file('a.png')] } });
    await i.fn.handleDroppedFiles([file('a.png')]);
    await trascinaCartella(i);
    await i.fn.handleFolderUploadFallback({ target: { files: [file('a.png')] } });
    dice('immagini, trascinamento, cartella trascinata e ripiego aprono il riepilogo, senza avvisi', [4, []], [i.riepiloghi, i.avvisi]);
    dice('la frase esiste nelle nove lingue', [], ['it', 'en', 'fr', 'es', 'de', 'zh', 'ja', 'pt', 'ru'].filter(l => typeof lingue[l].openWhileEmptying !== 'string' || lingue[l].openWhileEmptying.length < 15));
}

process.exit(esito());

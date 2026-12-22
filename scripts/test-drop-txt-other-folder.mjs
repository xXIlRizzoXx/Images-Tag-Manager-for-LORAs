/* ITALIANO: PROVA: FOTO E .TXT TRASCINATI DA CARTELLE DIVERSE
   Si trascinano insieme E:\foto\a.png e il suo a.txt preso da un'altra cartella; accanto alla foto non c'e'
   nessun .txt. I tag entravano, ma anche come "quello che c'e' sul disco accanto alla foto"
   (originalTags): "Salva Modifiche" rispondeva "Nessuna modifica da salvare." e in E:\foto non nasceva
   nessun a.txt, quindi Kohya trovava la foto senza didascalia. Ora la foto risulta da salvare.
   Casi vicini che non devono cambiare: il .txt letto accanto alla foto; l'anteprima nel browser, dove il
   percorso della foto non si conosce; un .txt trascinato che non si legge; una foto senza .txt; il
   recupero dopo un crash; la foto da salvare non fa comparire "Sovrascrivere?" (accanto non c'e' niente).
   Si eseguono i testi VERI di src/App.tsx: loadSidecarTxtFiles, handleDroppedFiles, confermaImport e
   processImportData (import-harness.mjs).
   Uso:  node scripts/test-drop-txt-other-folder.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST: PHOTO AND .TXT DROPPED FROM DIFFERENT FOLDERS
   E:\foto\a.png is dropped together with its a.txt taken from another folder; there is no .txt next to the
   photo. The tags came in, but also as "what is on disk next to the photo" (originalTags): "Save Changes"
   answered "No changes to save." and no a.txt appeared in E:\foto, so Kohya found the photo with no
   caption. Now the photo counts as unsaved.
   Neighbouring cases that must not change: the .txt read next to the photo; the browser preview, where the
   photo's path is unknown; a dropped .txt that cannot be read; a photo with no .txt; the recovery after a
   crash; the unsaved photo does not bring up "Overwrite?" (there is nothing next to it).
   The REAL code of src/App.tsx is run: loadSidecarTxtFiles, handleDroppedFiles, confermaImport and
   processImportData (import-harness.mjs).
   Usage:  node scripts/test-drop-txt-other-folder.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';
import { creaApp, t } from './import-harness.mjs';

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
const ritaglia = (intestazione, chiusura) => {
    const i = sorgente.indexOf(intestazione);
    chiusura.lastIndex = Math.max(i, 0);
    const fine = i < 0 ? null : chiusura.exec(sorgente);
    if (!fine) { console.log('NO  non trovato in src/App.tsx: ' + intestazione.trim()); process.exit(1); }
    return sorgente.slice(i, fine.index + fine[0].length);
};
const codice = (await esbuild.transform(ritaglia('    const loadSidecarTxtFiles = async ', /\r?\n    \};\r?\n/g)
    + ritaglia('    const handleDroppedFiles = useCallback(', /\r?\n    \}, \[[^\]\r\n]*\]\);\r?\n/g), { loader: 'ts' })).code;
const NOMI = ['window', 'cartellaImmagine', 'cartellaTesto', 'fileDaSidecar', 'useCallback', 'showNotification', 't', 'calculateImportSummary', 'console',
    'isTagEditorOpen', 'isApiKeyDialogOpen', 'fileDiMac', 'aiuto', 'saveCloseDialog', 'eFileImmagine', 'cartellaProtettaOraRef', 'svuotamentoInCorsoRef'];
const fabbrica = new Function(...NOMI, codice + '\nreturn handleDroppedFiles;');

const file = (nome, testo, percorso) => Object.assign(new File([testo], nome, { type: /\.txt$/.test(nome) ? 'text/plain' : 'image/png' }), { percorso });
// ITALIANO: trascina `files` (disco = i .txt accanto alle foto, per percorso) e preme "Importa".
// ENGLISH: drops `files` (disco = the .txt files next to the photos, by path) and presses "Import".
const trascina = async (files, { disco = {}, electron = true, backup = null, trigger = [] } = {}) => {
    let dati = null;
    const api = {
        getPathForFile: (f) => f.percorso || '',
        readSidecarTags: async (percorsi) => percorsi.map(p => p.replace(/\.[^.\\]+$/, '.txt')).filter(p => p in disco)
            .map(p => ({ name: p.slice(p.lastIndexOf('\\') + 1), dir: p.slice(0, p.lastIndexOf('\\')), ...(disco[p] === null ? { skipped: true } : { content: disco[p] }) })),
    };
    const fn = fabbrica(electron ? { electronAPI: api } : {}, S.cartellaImmagine, S.cartellaTesto, S.fileDaSidecar, (f) => f, () => { }, t,
        (imgFiles, txtFiles, handle = null, folderOf = null, relPathOf = null, pathOf = null, cartellaRelOf = null) => { dati = { imgFiles, txtFiles, handle, folderOf, relPathOf, pathOf, cartellaRelOf }; },
        { log() { }, warn() { }, error() { } }, false, false, FS.fileDiMac, null, { isOpen: false }, IF.eFileImmagine, { current: 0 }, { current: false });
    await fn(files);
    const app = creaApp({ percorsi: electron, backup, trigger });
    await app.conferma(dati);
    app.foto = (nome) => app.images.find(i => i.file.name === nome);
    app.stato = (nome) => { const f = app.foto(nome); return [f.tags, f.originalTags, S.fotoDaSalvare(f, trigger)]; };
    return app;
};
const A = () => file('a.png', 'x', 'E:\\foto\\a.png');
const ATXT = (testo = 'solo, 1girl') => file('a.txt', testo, 'E:\\altra\\a.txt');

console.log('\n--- a.png da E:\\foto e a.txt da un\'altra cartella, trascinati insieme ---');
{
    const app = await trascina([A(), ATXT()]);
    dice('i tag entrano, ma accanto alla foto non c\'e\' niente: la foto e\' da salvare', [['solo', '1girl'], [], true], app.stato('a.png'));
    dice('...e prima di scrivere non c\'e\' niente da sovrascrivere', false, S.txtCambiatoSulDisco(null, app.foto('a.png').originalTags));
    const due = await trascina([A(), ATXT(), file('b.png', 'x', 'E:\\foto\\b.png')]);
    dice('una foto senza .txt nello stesso trascinamento non e\' da salvare', [[], [], false], due.stato('b.png'));
    const trig = await trascina([A(), ATXT('ohwx, solo')], { trigger: ['ohwx'] });
    dice('con la trigger gia\' nel .txt trascinato: da salvare', [['ohwx', 'solo'], [], true], trig.stato('a.png'));
}
{
    // ITALIANO: dopo un crash, le stesse foto con le modifiche fatte sopra quei tag: si recuperano.
    // ENGLISH: after a crash, the same photos with the edits made on top of those tags: they are recovered.
    const chiave = 'E:\\foto' + B.BACKUP_KEY_SEP + 'a.png';
    const backup = JSON.stringify({ ts: 5000, folder: '', sources: [{ signature: B.folderSignature('', ['a.png']), data: { [chiave]: { tags: ['solo', 'cat'], base: B.improntaTag([]) } } }] });
    const app = await trascina([A(), ATXT()], { backup });
    dice('recupero dopo un crash: tornano i tag modificati, ancora da salvare', [['solo', 'cat'], [], true], app.stato('a.png'));
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const accanto = await trascina([A(), ATXT('altro')], { disco: { 'E:\\foto\\a.txt': 'solo, 1girl' } });
    dice('.txt accanto alla foto: vince quello e la foto e\' gia\' salvata', [['solo', '1girl'], ['solo', '1girl'], false], accanto.stato('a.png'));
    const browser = await trascina([A(), ATXT()], { electron: false });
    dice('browser, percorso sconosciuto: come prima', [['solo', '1girl'], ['solo', '1girl'], false], browser.stato('a.png'));
    const rotto = await trascina([A(), Object.assign(ATXT(), { arrayBuffer: async () => { throw new Error('bloccato'); }, text: async () => { throw new Error('bloccato'); } })], { trigger: ['ohwx'] });
    dice('.txt trascinato che non si legge: resta la regola dei .txt non letti', [[['ohwx'], ['ohwx'], false], true],
        [rotto.stato('a.png'), S.txtNonLettoInVigore(rotto.foto('a.png'))]);
}

process.exit(esito());

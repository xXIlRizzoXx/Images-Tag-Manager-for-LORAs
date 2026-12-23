/* ITALIANO: PROVA: FOTO TRASCINATE DA UNO .ZIP APERTO IN ESPLORA FILE
   Le foto dentro uno .zip non hanno un percorso: Chromium ne fa una copia nella cartella temporanea di
   Windows, consegna quella e la cancella alla chiusura. Entravano come foto normali: "Salva Modifiche"
   scriveva i .txt accanto alle copie, diceva che era andato bene, e i tag andavano persi. Lo stesso con i
   programmi di archiviazione, che estraggono in una sottocartella temporanea. Ora il rilascio si ferma
   con un avviso.
   Casi vicini che non devono cambiare: una foto in una cartella normale; una cartella dal nome simile
   ("Temp2"); il browser e un ponte senza il controllo nuovo; il controllo che da' errore; una apertura
   alla volta anche durante il controllo; dopo un rifiuto si puo' trascinare di nuovo.
   Si eseguono i testi VERI: loadSidecarTxtFiles e handleDroppedFiles di src/App.tsx, e i canali di
   electron/main.cjs (main-harness.mjs) su cartelle finte, con una "cartella temporanea" finta.
   Uso:  node scripts/test-drop-from-zip.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST: PHOTOS DROPPED FROM A .ZIP OPEN IN FILE EXPLORER
   Photos inside a .zip have no path: Chromium copies them into the Windows temporary folder, hands that
   copy over and deletes it on closing. They came in as normal photos: "Save Changes" wrote the .txt files
   next to the copies, said it went well, and the tags were lost. The same with archive programs, which
   extract into a temporary subfolder. Now the drop stops with a notice.
   Neighbouring cases that must not change: a photo in a normal folder; a folder with a similar name
   ("Temp2"); the browser and a bridge without the new check; the check failing; one opening at a time
   during the check too; after a refusal one can drop again.
   The REAL code is run: loadSidecarTxtFiles and handleDroppedFiles from src/App.tsx, and the channels of
   electron/main.cjs (main-harness.mjs) on fake folders, with a fake "temporary folder".
   Usage:  node scripts/test-drop-from-zip.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { caricaMain, creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const S = await carica('src/utils/sidecarTags.ts');
const FS = await carica('src/utils/folderScan.ts');
const IF = await carica('src/utils/imageFile.ts');
const lingue = (await carica('src/constants.ts')).translations;
const t = lingue.en;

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
    'isTagEditorOpen', 'isApiKeyDialogOpen', 'fileDiMac', 'aiuto', 'saveCloseDialog', 'confirmDialogRef', 'eFileImmagine', 'cartellaProtettaOraRef', 'svuotamentoInCorsoRef', 'ripristinoInCorsoRef', 'makeFolderKeyer', 'svuotamentiRef', 'importSummaryRef', 'aperturaCartellaRef'];
const fabbrica = new Function(...NOMI, codice + '\nconst salvaTxtRef = { current: { attivo: false, finiti: 0 } };\nreturn handleDroppedFiles;');

// ITALIANO: le cartelle finte. `Temp` fa da cartella temporanea di Windows; il programma la conosce con un
//           altro nome (`TEMP~1`, un collegamento), come quando Windows la da' nella forma breve.
// ENGLISH: the fake folders. `Temp` stands for the Windows temporary folder; the program knows it by another
//          name (`TEMP~1`, a link), as when Windows gives it in its short form.
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'itm-drop-zip-'));
const cartella = (...p) => { const d = path.join(base, ...p); fs.mkdirSync(d, { recursive: true }); return d; };
const TEMP = cartella('Temp'), ESTRATTA = cartella('Temp', '7zE1', 'foto'), TEMP2 = cartella('Temp2'), NORMALE = cartella('Foto');
const BREVE = path.join(base, 'TEMP~1');
fs.symlinkSync(TEMP, BREVE, 'junction');
for (const d of [TEMP, ESTRATTA, TEMP2, NORMALE]) for (const n of ['a.png', 'b.png']) fs.writeFileSync(path.join(d, n), 'x');
fs.writeFileSync(path.join(TEMP, 'a.txt'), 'cat');

const { handlers } = caricaMain({ temp: BREVE });
const canale = handlers.get('images:in-temp-folder');
const chiama = (percorsi) => (canale ? canale(null, percorsi) : 'canale assente');

const foto = (...p) => { const percorso = path.join(...p); return Object.assign(new File(['x'], path.basename(percorso), { type: /\.txt$/.test(percorso) ? 'text/plain' : 'image/png' }), { percorso }); };
const creaPagina = ({ electron = true, controllo = canale ? (p) => canale(null, p) : undefined } = {}) => {
    const app = { avvisi: [], riepiloghi: [] };
    const api = {
        getPathForFile: (f) => f.percorso || '',
        readSidecarTags: (p) => handlers.get('images:read-sidecar-tags')(null, p),
        ...(controllo ? { isInTempFolder: controllo } : {}),
    };
    app.apertura = { current: false };
    app.rilascia = fabbrica(electron ? { electronAPI: api } : {}, S.cartellaImmagine, S.cartellaTesto, S.fileDaSidecar, (f) => f, (testo) => app.avvisi.push(testo), t,
        (imgFiles, txtFiles) => app.riepiloghi.push([imgFiles.map((f) => f.name), txtFiles.map((f) => f.name)]),
        { log() { }, warn() { }, error() { } }, false, false, FS.fileDiMac, null, { isOpen: false }, { current: { isOpen: false } }, IF.eFileImmagine, { current: 0 }, { current: false }, { current: false }, S.makeFolderKeyer, { current: 0 }, { current: { isOpen: false } }, app.apertura);
    return app;
};
const trascina = async (files, opzioni) => { const app = creaPagina(opzioni); await app.rilascia(files); return [app.riepiloghi, app.avvisi, app.apertura.current]; };
const FERMATO = [[], [t.dropFromTemp], false];

try {
    console.log('\n--- dalla cartella temporanea: il rilascio si ferma e lo dice ---');
    dice('una foto da uno .zip', FERMATO, await trascina([foto(TEMP, 'a.png')]));
    dice('foto e .txt da uno .zip', FERMATO, await trascina([foto(TEMP, 'a.png'), foto(TEMP, 'a.txt')]));
    dice('una sottocartella temporanea (programma di archiviazione)', FERMATO, await trascina([foto(ESTRATTA, 'b.png')]));
    dice('basta una foto temporanea fra le altre: non se ne importa meta\'', FERMATO, await trascina([foto(NORMALE, 'a.png'), foto(TEMP, 'b.png')]));

    console.log('\n--- quello che NON deve cambiare ---');
    const ENTRA = (...nomi) => [[[nomi, []]], [], false];
    dice('una foto in una cartella normale entra', ENTRA('a.png'), await trascina([foto(NORMALE, 'a.png')]));
    dice('una cartella dal nome simile (Temp2) non si ferma', ENTRA('a.png', 'b.png'), await trascina([foto(TEMP2, 'a.png'), foto(TEMP2, 'b.png')]));
    dice('nel browser (nessun ponte) come prima', ENTRA('a.png'), await trascina([foto(TEMP, 'a.png')], { electron: false }));
    dice('un ponte senza il controllo: come prima', [[[['a.png'], ['a.txt']]], [], false], await trascina([foto(TEMP, 'a.png')], { controllo: null }));
    dice('il controllo da\' errore: la foto entra e l\'apertura si libera', ENTRA('a.png'), await trascina([foto(NORMALE, 'a.png')], { controllo: async () => { throw new Error('rotto'); } }));
    const app = creaPagina();
    await app.rilascia([foto(TEMP, 'a.png')]);
    await app.rilascia([foto(NORMALE, 'a.png')]);
    dice('dopo un rifiuto si puo\' trascinare di nuovo', [[[['a.png'], []]], [t.dropFromTemp]], [app.riepiloghi, app.avvisi]);
    // ITALIANO: il secondo rilascio arriva mentre il primo e' ancora al controllo.
    // ENGLISH: the second drop arrives while the first one is still being checked.
    let libera;
    const lenta = creaPagina({ controllo: () => new Promise((ok) => { libera = ok; }) });
    const primo = lenta.rilascia([foto(NORMALE, 'a.png')]);
    await new Promise((ok) => setTimeout(ok, 20));
    await Promise.race([lenta.rilascia([foto(NORMALE, 'b.png')]), new Promise((ok) => setTimeout(ok, 200))]);
    if (libera) libera(false);
    await primo;
    dice('una apertura alla volta anche durante il controllo', [[[['a.png'], []]], [t.folderOpenBusy]], [lenta.riepiloghi, lenta.avvisi]);

    console.log('\n--- il canale di main.cjs ---');
    dice('maiuscole diverse: riconosciuta', true, await chiama([path.join(TEMP, 'a.png').toUpperCase()]));
    dice('percorso scritto con l\'altro nome della cartella: riconosciuta', true, await chiama([path.join(BREVE, 'a.png')]));
    dice('una foto gia\' sparita dalla cartella temporanea: riconosciuta', true, await chiama([path.join(TEMP, 'sparita.png')]));
    dice('cartella normale e Temp2: no', false, await chiama([path.join(NORMALE, 'a.png'), path.join(TEMP2, 'a.png')]));
    dice('valori che non sono percorsi: no', [false, false, false], [await chiama(null), await chiama([]), await chiama([null, 7, '', 'a.png'])]);

    console.log('\n--- il messaggio ---');
    for (const l of Object.keys(lingue)) dice(l + ': il messaggio c\'e\' e nomina lo .zip', true, /\.zip/i.test(lingue[l].dropFromTemp || ''));
} finally {
    // ITALIANO: prima il collegamento, poi le cartelle finte. ENGLISH: the link first, then the fake folders.
    try { fs.unlinkSync(BREVE); } catch (_) { try { fs.rmdirSync(BREVE); } catch (__) { /* ignore */ } }
    fs.rmSync(base, { recursive: true, force: true });
}
process.exit(esito());

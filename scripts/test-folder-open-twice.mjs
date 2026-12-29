/* ITALIANO: PROVA DI DUE APERTURE DI CARTELLA UNA SOPRA L'ALTRA
   Mentre il programma legge una cartella grande (con "Carica Cartella" o trascinandola) non si vede
   niente a schermo, e l'utente puo' ripetere il gesto. La seconda apertura riapriva la finestra di
   registrazione del percorso nel processo principale (beginFolderPick azzera i candidati); la prima,
   finendo, ritirava il percorso e la chiudeva, e la seconda riceveva '': le sue foto entravano
   senza percorso vero, e svuotando il cestino arrivava la seconda conferma con la cancellazione
   definitiva al posto del Cestino di Windows. La regola: finche' una cartella si sta aprendo, un
   secondo "Carica Cartella" o una seconda cartella trascinata non partono e lo si dice; finita la
   prima (bene, annullata, vuota o illeggibile) si apre di nuovo come sempre. Lo stesso con il
   riepilogo gia' aperto: "Carica Cartella" e "Carica Immagini" (Invio o Tab sui pulsanti sotto) non
   aprono un'altra scelta, che ne prenderebbe il posto.
   Si eseguono i testi VERI presi da src/App.tsx: importaCartellaScelta, handleLoadFolderClick,
   apriCartellaTrascinata e handleDroppedFiles, con la scansione vera (src/utils/folderScan.ts) su
   cartelle finte e un processo principale finto che si comporta come quello vero.
   Uso:  node scripts/test-folder-open-twice.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF TWO FOLDER OPENINGS ON TOP OF EACH OTHER
   While the app reads a large folder (with "Load Folder" or by dropping it) nothing shows on screen,
   and the user may repeat the gesture. The second opening reopened the main process's path
   recording window (beginFolderPick resets the candidates); the first, on finishing, collected the
   path and closed it, and the second got '': its photos came in without a real path, and emptying
   the trash brought the second confirmation with permanent deletion instead of the Windows Recycle
   Bin. The rule: while a folder is being opened, a second "Load Folder" or a second dropped folder
   does not start and the user is told; once the first is over (fine, cancelled, empty or
   unreadable) opening works again as always. The same with the summary already open: "Load Folder" and
   "Load Images" (Enter or Tab on the buttons underneath) do not open another picker, whose summary
   would take its place.
   The REAL text taken from src/App.tsx is run: importaCartellaScelta, handleLoadFolderClick,
   apriCartellaTrascinata and handleDroppedFiles, with the real scan (src/utils/folderScan.ts) over
   fake folders and a fake main process behaving like the real one.
   Usage:  node scripts/test-folder-open-twice.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => {
    const uscita = await esbuild.build({
        entryPoints: [path.join(radice, rel)],
        bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
    });
    return import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));
};
const lingue = (await carica('src/constants.ts')).translations;
const t = lingue.en;
const { scanDirectoryHandle, fileDiMac } = await carica('src/utils/folderScan.ts');
const { eFileImmagine } = await carica('src/utils/imageFile.ts');
const { dice, esito } = creaControlli();
console.warn = () => {};
console.error = () => {};

const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
const ritaglia = (da, a) => {
    const i = sorgente.indexOf(da);
    const j = i < 0 ? -1 : sorgente.indexOf(a, i);
    if (i < 0 || j < 0) { console.log('NO  non trovato in src/App.tsx: ' + da.trim()); process.exit(1); }
    return sorgente.slice(i, j);
};
const pezzoCartella = ritaglia('    const importaCartellaScelta = async (', '    const handleFolderUploadFallback');
const inizioDrop = sorgente.indexOf('    const apriCartellaTrascinata = async (');
const chiusura = /\r?\n    \}, \[([^\]]*)\]\);\r?\n/g;
chiusura.lastIndex = Math.max(inizioDrop, 0);
const fineDrop = inizioDrop < 0 ? null : chiusura.exec(sorgente);
if (!fineDrop) { console.log('NO  apriCartellaTrascinata / handleDroppedFiles non trovati'); process.exit(1); }
const pezzoDrop = sorgente.slice(inizioDrop, fineDrop.index + fineDrop[0].length);
const pezzoFoto = sorgente.includes('    const handleLoadImagesClick = ') ? ritaglia('    const handleLoadImagesClick = ', '    const handleImagesUpload = async (')
    : '    const handleLoadImagesClick = () => imagesInputRef.current?.click();\n';
const js = (await esbuild.transform(pezzoCartella + pezzoFoto + ritaglia('    const handleImagesUpload = async (', '    // ITALIANO: TRASCINAMENTO (drag & drop)') + pezzoDrop, { loader: 'ts' })).code;
const fabbrica = new Function('svuotamentiRef', 'svuotamentoInCorsoRef', 'ripristinoInCorsoRef', 'window', 't', 'showNotification', 'calculateImportSummary', 'folderInputRef', 'scanDirectoryHandle',
    'useCallback', 'loadSidecarTxtFiles', 'isTagEditorOpen', 'isApiKeyDialogOpen', 'fileDiMac', 'aperturaCartellaRef', 'aiuto', 'saveCloseDialog', 'confirmDialogRef',
    'importSummaryRef', 'imagesInputRef', 'eFileImmagine', js + '\nconst salvaTxtRef = { current: { attivo: false, finiti: 0 } };\nreturn { handleLoadFolderClick, handleLoadImagesClick, handleImagesUpload, apriCartellaTrascinata, handleDroppedFiles };');

const OCCUPATO = t.folderOpenBusy || '(testo folderOpenBusy mancante)';
const file = (name, type) => ({ name, type, size: 10, lastModified: 1 });
const voceFile = (f) => ({ kind: 'file', name: f.name, getFile: async () => f });
// ITALIANO: una cartella la cui lettura resta sospesa finche' la prova non chiama libera().
// ENGLISH: a folder whose read stays pending until the test calls libera().
const cartella = (name, voci, { sospesa = false } = {}) => {
    let libera = () => { };
    const pronta = sospesa ? new Promise(ok => { libera = ok; }) : Promise.resolve();
    const c = {
        kind: 'directory', name, letture: 0,
        requestPermission: async () => 'granted',
        values() {
            c.letture++;
            let i = 0;
            return {
                [Symbol.asyncIterator]() { return this; },
                async next() { await pronta; return i < voci.length ? { value: voci[i++], done: false } : { value: undefined, done: true }; },
            };
        },
    };
    c.libera = () => libera();
    return c;
};
const fotoIn = (nome, opz) => cartella(nome, [voceFile(file(nome + '-a.jpg', 'image/jpeg')), voceFile(file(nome + '-b.png', 'image/png'))], opz);

/* ITALIANO: il processo principale finto fa come quello vero (folder:begin-pick azzera i candidati e
   apre la registrazione; folder:take-picked-dir la chiude e restituisce il percorso solo se la
   registrazione e' ancora aperta da quando la cartella e' stata letta).
   ENGLISH: the fake main process acts like the real one (folder:begin-pick resets the candidates and
   opens the recording; folder:take-picked-dir closes it and returns the path only if the recording
   is still open since the folder was read). */
const ambiente = ({ selettore = null, testi = async () => { } } = {}) => {
    const r = { inizi: 0, riepiloghi: [], notifiche: [], selettori: 0, campo: 0, campoFoto: 0, riepilogo: { current: { isOpen: false } } };
    let aperta = false, generazione = 0;
    const window = {
        showDirectoryPicker: selettore ? async () => { r.selettori++; return selettore(); } : undefined,
        electronAPI: {
            beginFolderPick: async () => { r.inizi++; aperta = true; generazione++; },
            takePickedFolderPath: async (prove) => {
                const vale = aperta && prove.length > 0;
                aperta = false;
                return vale ? 'D:\\foto\\' + generazione : '';
            },
        },
    };
    const fn = fabbrica({ current: 0 }, { current: false }, { current: false }, window, t, (m, tipo) => r.notifiche.push([m, tipo]),
        (img, txt, handle, folderOf, relPathOf, pathOf) => {
            r.riepilogo.current = { isOpen: true };
            r.riepiloghi.push({ cartella: handle ? handle.name : null, percorsi: pathOf ? img.map(f => pathOf.get(f) || '') : null });
        },
        { current: { click: () => { r.campo++; } } }, scanDirectoryHandle,
        (f) => f, async () => { await testi(); return { txtFiles: [], folderOf: null }; }, false, false, fileDiMac, { current: false }, null, { isOpen: false }, { current: { isOpen: false } },
        r.riepilogo, { current: { value: 'x', click: () => { r.campoFoto++; } } }, eFileImmagine);
    return { r, ...fn };
};
const giri = async (n = 20) => { for (let i = 0; i < n; i++) await new Promise(ok => setImmediate(ok)); };
const occupato = (r) => r.notifiche.some(([m]) => m === OCCUPATO);

console.log('\n--- "Carica Cartella" premuto di nuovo mentre la prima cartella si legge ---');
{
    const prima = fotoIn('uno', { sospesa: true });
    const seconda = fotoIn('due');
    const scelte = [prima, seconda];
    const { r, handleLoadFolderClick } = ambiente({ selettore: () => scelte.shift() });
    const lettura = handleLoadFolderClick();
    await giri();
    dice('premessa: la prima cartella si sta leggendo', 1, prima.letture);
    await handleLoadFolderClick();
    dice('la seconda apertura non riapre la registrazione del percorso', 1, r.inizi);
    dice('...non apre un altro selettore', 1, r.selettori);
    dice('...e dice che una cartella si sta ancora aprendo', true, occupato(r));
    prima.libera();
    await lettura;
    dice('la prima cartella arriva con i suoi percorsi veri', [{ cartella: 'uno', percorsi: ['D:\\foto\\1\\uno-a.jpg', 'D:\\foto\\1\\uno-b.png'] }], r.riepiloghi);
    r.riepilogo.current = { isOpen: false };
    await handleLoadFolderClick();
    dice('finita la prima, "Carica Cartella" apre di nuovo, con i percorsi veri', { cartella: 'due', percorsi: ['D:\\foto\\2\\due-a.jpg', 'D:\\foto\\2\\due-b.png'] }, r.riepiloghi[1]);
}

console.log('\n--- una cartella trascinata mentre un\'altra si legge (e viceversa) ---');
{
    const prima = fotoIn('uno', { sospesa: true });
    const { r, handleLoadFolderClick, handleDroppedFiles } = ambiente({ selettore: () => prima });
    const lettura = handleLoadFolderClick();
    await giri();
    await handleDroppedFiles([{ name: 'due', type: '' }], [Promise.resolve(fotoIn('due'))]);
    dice('cartella trascinata durante "Carica Cartella": non parte, lo si dice', [1, true], [r.inizi, occupato(r)]);
    prima.libera();
    await lettura;
    dice('...e la prima tiene il suo percorso', ['D:\\foto\\1\\uno-a.jpg', 'D:\\foto\\1\\uno-b.png'], r.riepiloghi[0]?.percorsi);
}
{
    const trascinata = fotoIn('uno', { sospesa: true });
    const { r, handleLoadFolderClick, handleDroppedFiles } = ambiente({ selettore: () => fotoIn('due') });
    const lettura = handleDroppedFiles([{ name: 'uno', type: '' }], [Promise.resolve(trascinata)]);
    await giri();
    await handleLoadFolderClick();
    await handleDroppedFiles([{ name: 'tre', type: '' }], [Promise.resolve(fotoIn('tre'))]);
    dice('"Carica Cartella" o una seconda cartella trascinata durante la lettura: non partono', [1, 0], [r.inizi, r.selettori]);
    trascinata.libera();
    await lettura;
    dice('...e la cartella trascinata tiene il suo percorso', ['D:\\foto\\1\\uno-a.jpg', 'D:\\foto\\1\\uno-b.png'], r.riepiloghi[0]?.percorsi);
}

// ITALIANO: con il riepilogo aperto Invio ripremeva il pulsante sotto: la seconda scelta sostituiva la prima.
// ENGLISH: with the summary open Enter pressed the button underneath again: the second choice replaced the first.
console.log('\n--- "Carica Cartella" e "Carica Immagini" con il riepilogo aperto ---');
{
    const scelte = [fotoIn('uno'), fotoIn('due')];
    const { r, handleLoadFolderClick, handleLoadImagesClick } = ambiente({ selettore: () => scelte.shift() });
    await handleLoadFolderClick();
    dice('premessa: il riepilogo della prima cartella e\' aperto', [1, true], [r.riepiloghi.length, r.riepilogo.current.isOpen]);
    await handleLoadFolderClick();
    dice('"Carica Cartella": nessun altro selettore, nessuna registrazione', [1, 1], [r.selettori, r.inizi]);
    dice('...e il riepilogo resta quello della prima cartella', ['uno'], r.riepiloghi.map(x => x.cartella));
    handleLoadImagesClick();
    dice('"Carica Immagini": il selettore non si apre', 0, r.campoFoto);
    dice('niente avvisi: il riepilogo e\' gia\' davanti', [], r.notifiche);
    r.riepilogo.current = { isOpen: false };
    handleLoadImagesClick();
    await handleLoadFolderClick();
    dice('chiuso il riepilogo, tutti e due i pulsanti funzionano', [1, 2], [r.campoFoto, r.selettori]);
}
{
    // ITALIANO: senza showDirectoryPicker "Carica Cartella" usa il campo nascosto: la stessa regola.
    // ENGLISH: without showDirectoryPicker "Load Folder" uses the hidden input: the same rule.
    const { r, handleLoadFolderClick } = ambiente();
    r.riepilogo.current = { isOpen: true };
    await handleLoadFolderClick();
    dice('anche con il campo nascosto', 0, r.campo);
}

// ITALIANO: una cartella lenta che finiva di leggersi sostituiva il riepilogo delle foto sciolte scelte nel
//           frattempo (e viceversa): «Importa» faceva entrare solo le seconde, senza dirlo.
// ENGLISH: a slow folder that finished being read replaced the summary of the loose photos picked meanwhile
//          (and the other way round): "Import" brought in only the latter, without saying so.
console.log('\n--- foto sciolte mentre una cartella si legge ---');
{
    const lenta = fotoIn('uno', { sospesa: true });
    const { r, handleLoadFolderClick, handleLoadImagesClick, handleImagesUpload, handleDroppedFiles } = ambiente({ selettore: () => lenta });
    const lettura = handleLoadFolderClick();
    await giri();
    const scelte = { target: { files: [file('x.png', 'image/png')] } };
    handleLoadImagesClick();
    dice('"Carica Immagini" durante la lettura: il selettore non si apre, lo si dice', [0, 1], [r.campoFoto, r.notifiche.filter(([m]) => m === OCCUPATO).length]);
    await handleImagesUpload(scelte);
    dice('...e foto gia\' scelte non aprono un riepilogo', [0, 2], [r.riepiloghi.length, r.notifiche.filter(([m]) => m === OCCUPATO).length]);
    await handleDroppedFiles([file('y.png', 'image/png')], [Promise.resolve({ kind: 'file' })]);
    dice('...ne\' le foto trascinate', [0, 3], [r.riepiloghi.length, r.notifiche.filter(([m]) => m === OCCUPATO).length]);
    lenta.libera();
    await lettura;
    dice('alla fine un solo riepilogo, quello della cartella', ['uno'], r.riepiloghi.map(x => x.cartella));
    r.riepilogo.current = { isOpen: false };
    handleLoadImagesClick();
    await handleImagesUpload(scelte);
    dice('risposto al riepilogo, "Carica Immagini" funziona di nuovo', [1, ['uno', null]], [r.campoFoto, r.riepiloghi.map(x => x.cartella)]);
}
{
    // ITALIANO: il contrario: i .txt accanto alle foto sciolte arrivano piano (disco di rete).
    // ENGLISH: the other way round: the .txt files next to the loose photos arrive slowly (network drive).
    for (const [nome, apri] of [['"Carica Immagini"', (a) => a.handleImagesUpload({ target: { files: [file('x.png', 'image/png')] } })], ['foto trascinate', (a) => a.handleDroppedFiles([file('x.png', 'image/png')])]]) {
        let libera = () => { };
        const a = ambiente({ selettore: () => fotoIn('due'), testi: () => new Promise(ok => { libera = ok; }) });
        const lettura = apri(a);
        await giri();
        await a.handleLoadFolderClick();
        await a.handleDroppedFiles([file('y.png', 'image/png')]);
        dice(nome + ' in lettura: cartella e altre foto aspettano, lo si dice', [0, 0, 2], [a.r.selettori, a.r.riepiloghi.length, a.r.notifiche.filter(([m]) => m === OCCUPATO).length]);
        libera();
        await lettura;
        a.r.riepilogo.current = { isOpen: false };
        await a.handleLoadFolderClick();
        dice('...finita la lettura si apre il loro riepilogo, poi la cartella si puo\' aprire', [null, 'due'], a.r.riepiloghi.map(x => x.cartella));
    }
}

console.log('\n--- dopo ogni modo di finire si riapre come sempre ---');
{
    let giro = 0;
    const { r, handleLoadFolderClick } = ambiente({ selettore: () => {
        giro++;
        if (giro === 1) throw Object.assign(new Error('annullata'), { name: 'AbortError' });
        if (giro === 2) return cartella('vuota', [voceFile(file('x.txt', 'text/plain'))]);
        if (giro === 3) { const c = cartella('rotta', []); c.values = () => { throw Object.assign(new Error('rotta'), { name: 'NotReadableError' }); }; return c; }
        if (giro === 4) throw Object.assign(new Error('iframe'), { name: 'SecurityError' });
        return fotoIn('buona');
    } });
    for (let i = 0; i < 5; i++) await handleLoadFolderClick();
    dice('annullata, vuota, illeggibile, ripiego del campo nascosto, poi buona: cinque aperture', [5, 5, 1], [r.inizi, r.selettori, r.campo]);
    dice('...l\'ultima arriva con i suoi percorsi', ['D:\\foto\\5\\buona-a.jpg', 'D:\\foto\\5\\buona-b.png'], r.riepiloghi.at(-1)?.percorsi);
    dice('...e nessun "si sta gia\' aprendo"', false, occupato(r));
}
{
    const { r, handleDroppedFiles } = ambiente();
    const negata = fotoIn('no');
    negata.requestPermission = async () => 'denied';
    await handleDroppedFiles([{ name: 'no', type: '' }], [Promise.resolve(negata)]);
    await handleDroppedFiles([{ name: 'si', type: '' }], [Promise.resolve(fotoIn('si'))]);
    dice('cartella trascinata senza permesso, poi un\'altra: la seconda si apre', [2, ['D:\\foto\\2\\si-a.jpg', 'D:\\foto\\2\\si-b.png'], false],
        [r.inizi, r.riepiloghi.at(-1)?.percorsi, occupato(r)]);
}

console.log('\n--- la frase nuova esiste nelle nove lingue ---');
for (const [l, testi] of Object.entries(lingue)) {
    dice(`${l}: folderOpenBusy`, true, typeof testi.folderOpenBusy === 'string' && testi.folderOpenBusy.length > 10);
}

process.exit(esito());

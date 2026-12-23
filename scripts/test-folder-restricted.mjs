/* ITALIANO: PROVA DELLE CARTELLE PROTETTE DA CHROMIUM (Desktop, Documenti, Download, AppData...)
   Electron 43 non apre da solo certe cartelle scelte con «Carica Cartella» o trascinate: manda al
   processo principale l'evento 'file-system-access-restricted' e aspetta la risposta 'allow',
   'deny' o 'tryAgain'. Prima nessuno lo ascoltava: la cartella non si apriva e l'utente non vedeva
   niente. Qui si carica il main.cjs VERO con un Electron finto e si pretende che:
   - l'ascoltatore sia registrato sulla sessione;
   - la risposta arrivi SEMPRE, una volta sola, anche con dati strani;
   - le cartelle dell'utente (Desktop, Documenti, Download, una cartella sotto AppData come quella
     di un kohya installato da Stability Matrix, un altro disco) si aprano;
   - Windows, Programmi, la cartella dei dati del programma, la radice di C:, la cartella utente
     intera (contiene i dati del programma) e .ssh restino chiuse, e la pagina venga avvisata
     (canale 'folder:restricted') cosi' puo' dire perche';
   - una cartella aperta cosi' entri fra le candidate di «Carica Cartella» (percorso per il Cestino);
   - le cartelle di rete per cui Electron chiede (WSL, condivisioni nascoste nome$, Documenti
     spostati su un server, il disco D$ di un altro PC) si aprano, senza aprire le strade di rete che
     tornano al disco di questo PC (\\localhost, il /mnt/c di WSL) ne' le cartelle di Windows e dei
     programmi di un altro (C$\Windows, ADMIN$), e senza dare al Cestino un percorso di rete.
   Niente finestre, niente rete, nessun percorso vero dell'utente: i percorsi sono finti.
   Uso:  node scripts/test-folder-restricted.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE FOLDERS CHROMIUM PROTECTS (Desktop, Documents, Downloads, AppData...)
   Electron 43 does not open some folders picked with "Load Folder" or dropped by itself: it sends
   the main process the 'file-system-access-restricted' event and waits for 'allow', 'deny' or
   'tryAgain'. Nobody listened before: the folder did not open and the user saw nothing. The REAL
   main.cjs is loaded with a fake Electron; the user's folders must open, the system and program
   folders must stay closed with the page told why, and the answer must always arrive once. The
   network folders Electron asks about (WSL, hidden name$ shares, Documents moved to a server, the D$
   disk of another PC) must open too, but not the network roads back to this PC's own disk nor the
   Windows and program folders of another one, and no network path may ever reach the Recycle Bin. */

import fs from 'node:fs';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import { creaControlli } from './main-harness.mjs';

const require = createRequire(import.meta.url);
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const vietato = (cosa) => () => { throw new Error(`test: ${cosa} is not allowed in tests`); };

// ITALIANO: un PC finto: le cartelle di sistema vengono dalle variabili d'ambiente, la cartella dei
//           dati del programma da app.getPath('userData').
// ENGLISH: a fake PC: system folders come from the environment, the program's data folder from
//          app.getPath('userData').
const UTENTE = 'C:\\Users\\prova';
const USER_DATA = UTENTE + '\\AppData\\Roaming\\images-tag-manager';
process.env.SystemRoot = 'C:\\Windows';
process.env.windir = 'C:\\Windows';
process.env.ProgramFiles = 'C:\\Program Files';
process.env['ProgramFiles(x86)'] = 'C:\\Program Files (x86)';
process.env.ProgramW6432 = 'C:\\Program Files';
process.env.ProgramData = 'C:\\ProgramData';

const ascoltiSessione = new Map();
const handlers = new Map();
const electronFinto = {
    app: {
        isPackaged: true, getLocale: () => 'en-US', getVersion: () => '0.0.0',
        getPath: (nome) => (nome === 'userData' ? USER_DATA : path.join(os.tmpdir(), 'itm-test-userdata-missing')),
        requestSingleInstanceLock: () => true, quit() {}, on() {},
        whenReady: () => Promise.resolve(),
    },
    // ITALIANO: la prima finestra ferma il resto dell'avvio: l'ascoltatore e' gia' registrato.
    // ENGLISH: the first window stops the rest of the startup: the listener is registered by then.
    BrowserWindow: class { constructor() { throw new Error('test: no window'); } static getAllWindows() { return []; } },
    ipcMain: { handle: (canale, fn) => handlers.set(canale, fn), on() {} },
    net: { request: vietato('the network') },
    safeStorage: { isEncryptionAvailable: () => false, encryptString: vietato('safeStorage'), decryptString: vietato('safeStorage') },
    session: { defaultSession: { webRequest: { onHeadersReceived() {} },
        setPermissionRequestHandler() {}, setPermissionCheckHandler() {},
        on(ev, fn) { ascoltiSessione.set(ev, fn); return this; } } },
    Menu: { setApplicationMenu() {} },
    shell: { trashItem: vietato('the Recycle Bin'), openExternal: vietato('opening addresses') },
};
const cpFinto = { ...require('node:child_process'), spawn: vietato('starting programs'), exec: vietato('starting programs'), execFile: vietato('starting programs') };
const caricaOriginale = Module._load;
Module._load = function (richiesta, ...resto) {
    if (richiesta === 'electron') return electronFinto;
    if (richiesta === 'child_process' || richiesta === 'node:child_process') return cpFinto;
    return caricaOriginale.call(this, richiesta, ...resto);
};
const avvisiOriginali = console.warn;
const erroriOriginali = console.error;
console.warn = () => {};
console.error = () => {};
const suRifiuto = (e) => { if (!String(e && e.message).includes('test: no window')) erroriOriginali('rifiuto inatteso:', e); };
process.on('unhandledRejection', suRifiuto);

let codice = 1;
let cartellaProva = null;
try {
    require(path.join(radice, 'electron', 'main.cjs'));
    await new Promise((r) => setTimeout(r, 0));

    const ascolta = ascoltiSessione.get('file-system-access-restricted');
    dice('premessa: main.cjs ascolta l\'evento file-system-access-restricted', 'function', typeof ascolta);

    // ITALIANO: una chiamata come la fa Electron; si contano le risposte e gli avvisi alla pagina.
    // ENGLISH: one call the way Electron makes it; answers and notices to the page are counted.
    const chiedi = (percorso, { isDirectory = true, dettagli } = {}) => {
        const risposte = [];
        const avvisi = [];
        const webContents = { isDestroyed: () => false, send: (canale, ...arg) => avvisi.push({ canale, arg }) };
        const d = dettagli !== undefined ? dettagli : { origin: 'file://', isDirectory, path: percorso, webContents };
        try { if (typeof ascolta === 'function') ascolta({}, d, (r) => risposte.push(r)); } catch (e) { risposte.push('ECCEZIONE: ' + e.message); }
        return { risposte, avvisi };
    };

    console.log('\n--- cartelle dell\'utente: si aprono ---');
    for (const p of [UTENTE + '\\Desktop', UTENTE + '\\Documents', UTENTE + '\\Downloads',
        UTENTE + '\\AppData\\Roaming\\StabilityMatrix\\Packages\\kohya_ss\\dataset',
        UTENTE + '\\AppData\\Local\\dataset', 'D:\\', 'D:\\Foto\\lora']) {
        const { risposte, avvisi } = chiedi(p);
        dice(`${p} -> allow, una risposta, nessun avviso`, [['allow'], 0], [risposte, avvisi.length]);
    }
    dice('un file sul Desktop (finestra Salva) -> allow', ['allow'], chiedi(UTENTE + '\\Desktop\\estensione.mcpb', { isDirectory: false }).risposte);

    console.log('\n--- cartelle di sistema e del programma: restano chiuse e la pagina sa perche\' ---');
    for (const p of ['C:\\', 'C:\\Windows', 'C:\\windows\\System32', 'C:\\Program Files\\Qualcosa',
        'C:\\Program Files (x86)', 'C:\\ProgramData\\x', USER_DATA, USER_DATA + '\\sotto',
        UTENTE + '\\AppData\\Roaming', UTENTE, 'C:\\Users', UTENTE + '\\.ssh']) {
        const { risposte, avvisi } = chiedi(p);
        dice(`${p} -> deny, una risposta, la pagina avvisata su folder:restricted che e' una cartella`, [['deny'], [{ canale: 'folder:restricted', arg: [true] }]], [risposte, avvisi]);
    }
    dice('un file dentro i dati del programma -> deny', ['deny'], chiedi(USER_DATA + '\\secrets.json', { isDirectory: false }).risposte);

    for (const p of ['C:\\Windows\\Web\\Wallpaper\\Windows\\img0.jpg', 'C:\\Program Files\\Qualcosa\\output\\a.png']) {
        const { risposte, avvisi } = chiedi(p, { isDirectory: false });
        dice(`${p} -> deny, e l'avviso dice che e' un file`, [['deny'], [{ canale: 'folder:restricted', arg: [false] }]], [risposte, avvisi]);
    }
    dice('se Electron non dice cos\'era, l\'avviso vale come cartella', [{ canale: 'folder:restricted', arg: [true] }], chiedi('C:\\Windows', { isDirectory: null }).avvisi);

    console.log('\n--- cartelle di rete scelte dall\'utente: si aprono ---');
    for (const p of ['\\\\wsl.localhost\\Ubuntu\\home\\prova\\kohya_ss\\dataset', '\\\\wsl.localhost\\Ubuntu\\mnt\\d\\foto\\lora',
        '\\\\wsl.localhost\\Ubuntu\\mnt\\dati\\foto', '\\\\nas\\foto$', '\\\\nas\\foto$\\dataset', '\\\\nas\\casa\\Documenti', '\\\\srv\\utenti\\prova\\Desktop',
        '\\\\nas\\D$\\foto\\lora', '\\\\nas\\d$', '\\\\nas\\D$\\', '\\\\nas\\C$\\Users\\prova\\foto']) {
        const { risposte, avvisi } = chiedi(p);
        dice(`${p} -> allow, una risposta, nessun avviso`, [['allow'], 0], [risposte, avvisi.length]);
    }
    for (const p of ['\\\\nas\\foto$\\dataset\\tag.txt', '\\\\wsl.localhost\\Ubuntu\\home\\prova\\dataset.zip']) {
        const { risposte, avvisi } = chiedi(p, { isDirectory: false });
        dice(`un file, ${p} (finestre Apri e Salva) -> allow, nessun avviso`, [['allow'], 0], [risposte, avvisi.length]);
    }

    console.log('\n--- strade di rete che tornano a questo PC, chiavi e forme strane: restano chiuse ---');
    const pc = os.hostname();
    for (const [nome, p] of [['\\\\localhost\\C$\\Windows'], ['\\\\LOCALHOST\\Users\\prova'], ['\\\\localhost.\\foto$'], ['\\\\127.0.0.1\\C$'], ['\\\\127.0.0.1\\foto$'],
        ['\\\\<questo PC>\\C$\\Windows', `\\\\${pc}\\C$\\Windows`], ['\\\\<questo PC in minuscolo>\\dati$', `\\\\${pc.toLowerCase()}\\dati$`], ['\\\\<questo PC>.local\\dati$', `\\\\${pc}.local\\dati$`],
        ['\\\\nas\\C$\\Windows'], ['\\\\nas\\c$'], ['\\\\nas\\ADMIN$\\System32'],
        ['\\\\nas\\C$\\Program Files\\x'], ['\\\\nas\\D$\\foto\\.ssh'], ['\\\\nas\\D$\\..\\x'],
        ['\\\\localhost\\D$\\foto'], ['\\\\<questo PC>\\D$\\foto', `\\\\${pc}\\D$\\foto`],
        ['\\\\wsl.localhost\\Ubuntu\\mnt\\c\\Windows'], ['\\\\wsl.localhost\\Ubuntu\\mnt\\c'], ['\\\\wsl.localhost.\\Ubuntu\\mnt\\c\\Users\\prova'],
        ['\\\\wsl.localhost\\Ubuntu\\.\\mnt\\c\\Windows'], ['\\\\wsl$\\Ubuntu\\mnt\\c\\Windows'],
        ['\\\\wsl.localhost\\Ubuntu\\mnt\\c' + USER_DATA.slice(2)], ['\\\\wsl.localhost\\Ubuntu\\mnt'], ['\\\\wsl.localhost\\Ubuntu'],
        ['\\\\wsl.localhost\\Ubuntu\\home\\prova\\.ssh'], ['\\\\nas\\foto$\\.gnupg'], ['\\\\nas\\foto$\\..\\x'],
        ['\\\\?\\UNC\\nas\\foto$'], ['\\\\.\\C$\\x'], ['//nas/foto$/dataset'], ['\\\\nas']]) {
        const { risposte, avvisi } = chiedi(p || nome);
        dice(`${nome} -> deny, una risposta, la pagina avvisata`, [['deny'], [{ canale: 'folder:restricted', arg: [true] }]], [risposte, avvisi]);
    }
    {
        // ITALIANO: AppData spostata su un server aziendale: i dati del programma restano chiusi li'.
        // ENGLISH: AppData moved to a company server: the program's data stay closed over there too.
        const getPathPrima = electronFinto.app.getPath;
        electronFinto.app.getPath = () => '\\\\srv\\profili$\\prova\\images-tag-manager';
        dice('dati del programma su un server -> deny, anche per la cartella che li contiene; accanto si apre', [['deny'], ['deny'], ['allow']],
            ['\\\\srv\\profili$\\prova\\images-tag-manager', '\\\\srv\\profili$\\prova', '\\\\srv\\profili$\\prova\\foto'].map((p) => chiedi(p).risposte));
        electronFinto.app.getPath = () => '\\\\srv\\D$\\profili\\prova\\images-tag-manager';
        dice('lo stesso se il server li tiene su D$', [['deny'], ['deny'], ['allow']],
            ['\\\\srv\\D$\\profili\\prova\\images-tag-manager', '\\\\srv\\D$\\profili', '\\\\srv\\D$\\profili\\prova\\foto'].map((p) => chiedi(p).risposte));
        electronFinto.app.getPath = getPathPrima;
    }

    console.log('\n--- dati strani: la risposta arriva comunque, una volta ---');
    dice('dettagli mancanti -> deny una volta', ['deny'], chiedi('', { dettagli: null }).risposte);
    dice('percorso relativo -> deny una volta', ['deny'], chiedi('cartella\\relativa').risposte);
    dice('percorso con .. -> deny una volta', ['deny'], chiedi(UTENTE + '\\Desktop\\..\\..\\..\\Windows').risposte);
    dice('percorso device -> deny una volta', ['deny'], chiedi('\\\\?\\C:\\Windows').risposte);
    {
        const risposte = [];
        const webContents = { isDestroyed: () => false, send: () => { throw new Error('pagina chiusa'); } };
        try { ascolta && ascolta({}, { isDirectory: true, path: 'C:\\Windows', webContents }, (r) => risposte.push(r)); } catch (e) { risposte.push('ECCEZIONE'); }
        dice('pagina che non riceve l\'avviso -> deny una volta, nessuna eccezione', ['deny'], risposte);
    }

    console.log('\n--- una cartella aperta cosi\' entra fra le candidate di «Carica Cartella» ---');
    cartellaProva = fs.mkdtempSync(path.join(os.tmpdir(), 'itm-cartella-protetta-'));
    fs.writeFileSync(path.join(cartellaProva, 'foto.png'), 'x');
    const st = fs.statSync(path.join(cartellaProva, 'foto.png'));
    await handlers.get('folder:begin-pick')();
    const { risposte } = chiedi(cartellaProva);
    dice('premessa: la cartella temporanea si apre', ['allow'], risposte);
    const preso = await handlers.get('folder:take-picked-dir')({}, [{ rel: '', name: 'foto.png', size: st.size, mtime: st.mtimeMs }]);
    dice('take-picked-dir restituisce la cartella aperta', cartellaProva, preso);

    // ITALIANO: la rete e' finta: fs.statSync risponde per \\nas come se la foto ci fosse.
    // ENGLISH: the network is fake: fs.statSync answers for \\nas as if the photo were there.
    const statVero = fs.statSync;
    fs.statSync = (p, ...resto) => (String(p).startsWith('\\\\nas\\') ? st : statVero(p, ...resto));
    try {
        const prove = [{ rel: '', name: 'foto.png', size: st.size, mtime: st.mtimeMs }];
        await handlers.get('folder:begin-pick')();
        chiedi('\\\\nas\\foto$\\dataset');
        dice('una cartella di rete aperta cosi\' non viene mai restituita (Cestino bloccato)', '', await handlers.get('folder:take-picked-dir')({}, prove));
        await handlers.get('folder:begin-pick')();
        chiedi('\\\\nas\\D$\\foto');
        dice('neanche il disco D$ di un altro PC (e mai come D:\\ di questo)', '', await handlers.get('folder:take-picked-dir')({}, prove));
        await handlers.get('folder:begin-pick')();
        chiedi(cartellaProva);
        chiedi('\\\\nas\\foto$\\dataset');
        dice('e conta nel confronto: con una copia locale uguale non vince nessuna', '', await handlers.get('folder:take-picked-dir')({}, prove));
    } finally { fs.statSync = statVero; }

    console.log('\n--- la pagina dice all\'utente perche\' la cartella non si apre ---');
    const app = fs.readFileSync(path.join(radice, 'src', 'App.tsx'), 'utf8');
    dice('App.tsx ascolta onFolderRestricted e mostra t.folderProtected', true,
        /onFolderRestricted\?\.\(\(eCartella\) => \{ if \(eCartella === false && Date\.now\(\) <= fotoRilasciateFinoRef\.current\) return; cartellaProtettaOraRef\.current = Date\.now\(\); showNotification\(t\.folderProtected, 'error'\); \}\)/.test(app));
    const costanti = fs.readFileSync(path.join(radice, 'src', 'constants.ts'), 'utf8');
    dice('folderProtected c\'e\' in tutte e nove le lingue', 9, (costanti.match(/^ {8}folderProtected: "/gm) || []).length);

    codice = esito();
} finally {
    Module._load = caricaOriginale;
    console.warn = avvisiOriginali;
    console.error = erroriOriginali;
    if (cartellaProva) { try { fs.rmSync(cartellaProva, { recursive: true, force: true }); } catch (_) { /* ignore */ } }
}
process.exit(codice);

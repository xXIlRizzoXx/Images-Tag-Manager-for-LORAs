/* ITALIANO: PROVA DEL NUMERO DI VERSIONE NELLA BARRA DEL TITOLO
   main.cjs crea la finestra principale con il titolo «Images Tag Manager for LORAs v<versione>», ma
   la pagina (index.html) ha un suo <title> senza versione, ed Electron, quando la pagina ha un
   <title>, lo mette nella finestra al posto di quello scritto da main.cjs (evento
   'page-title-updated'). La finestra e' nascosta finche' la pagina non e' pronta: la versione nella
   barra del titolo, nella barra delle applicazioni e in Alt+Tab non si vedeva mai. Ora la finestra
   principale ferma quel cambio (preventDefault) e tiene il titolo con la versione. La schermata di
   avvio non viene toccata.
   Si carica il main.cjs VERO con un Electron finto che "apre" finestre finte: niente compare sullo
   schermo, niente rete.
   Uso:  node scripts/test-main-window-title.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE VERSION NUMBER IN THE TITLE BAR
   main.cjs creates the main window with the title "Images Tag Manager for LORAs v<version>", but the
   page (index.html) has a <title> of its own without the version, and Electron, when the page has a
   <title>, puts it in the window instead of the one main.cjs wrote ('page-title-updated' event). The
   window stays hidden until the page is ready: the version in the title bar, the taskbar and Alt+Tab
   was never seen. Now the main window stops that change (preventDefault) and keeps the title with the
   version. The splash screen is left alone.
   The REAL main.cjs is loaded with a fake Electron that "opens" fake windows: nothing appears on
   screen, no network.
   Usage:  node scripts/test-main-window-title.mjs      (exits with code 1 if anything is off) */

import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { creaControlli } from './main-harness.mjs';

const require = createRequire(import.meta.url);
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const vietato = (cosa) => () => { throw new Error(`test: ${cosa} is not allowed in tests`); };

// ITALIANO: finestre finte: annotano le opzioni e gli ascoltatori, e permettono di lanciare gli eventi.
// ENGLISH: fake windows: they record options and listeners, and let the test fire the events.
const finestre = [];
const creaEmettitore = () => {
    const ascolto = new Map();
    return {
        on(ev, fn) { if (!ascolto.has(ev)) ascolto.set(ev, []); ascolto.get(ev).push(fn); return this; },
        once(ev, fn) { return this.on(ev, fn); },
        emetti(ev, ...arg) { for (const fn of ascolto.get(ev) || []) fn(...arg); },
        ascoltatori(ev) { return (ascolto.get(ev) || []).length; },
    };
};
class FinestraFinta {
    constructor(opzioni) {
        Object.assign(this, creaEmettitore());
        this.opzioni = opzioni;
        this.distrutta = false;
        this.webContents = Object.assign(creaEmettitore(), { setWindowOpenHandler() {}, reload() {} });
        finestre.push(this);
    }
    loadFile() {}
    loadURL() {}
    show() {}
    maximize() {}
    close() { this.distrutta = true; this.emetti('closed'); }
    isDestroyed() { return this.distrutta; }
    isMinimized() { return false; }
    restore() {}
    focus() {}
    static getAllWindows() { return finestre.filter((f) => !f.distrutta); }
}
const electronFinto = {
    app: {
        isPackaged: true,
        getLocale: () => 'en-US',
        getVersion: () => '0.0.0',
        getPath: () => path.join(os.tmpdir(), 'itm-test-userdata-missing'),
        requestSingleInstanceLock: () => true,
        quit() {},
        on() {},
        whenReady: () => Promise.resolve(),
    },
    BrowserWindow: FinestraFinta,
    ipcMain: { handle() {}, on() {} },
    net: { request: vietato('the network') },
    safeStorage: { isEncryptionAvailable: () => false, encryptString: vietato('safeStorage'), decryptString: vietato('safeStorage') },
    session: { defaultSession: { webRequest: { onHeadersReceived() {} }, setPermissionRequestHandler() {}, setPermissionCheckHandler() {}, on() {} } },
    Menu: { setApplicationMenu() {} },
    shell: { trashItem: vietato('the Recycle Bin'), openExternal: vietato('opening addresses') },
};
const cpFinto = { ...require('node:child_process'), spawn: vietato('starting programs'), exec: vietato('starting programs'), execFile: vietato('starting programs') };

const versione = JSON.parse(fs.readFileSync(path.join(radice, 'package.json'), 'utf8')).version;
const caricaOriginale = Module._load;
Module._load = function (richiesta, ...resto) {
    if (richiesta === 'electron') return electronFinto;
    if (richiesta === 'child_process' || richiesta === 'node:child_process') return cpFinto;
    return caricaOriginale.call(this, richiesta, ...resto);
};
let codice = 1;
try {
    require(path.join(radice, 'electron', 'main.cjs'));
    await new Promise((r) => setTimeout(r, 0));
    const splash = finestre.find((f) => f.opzioni && f.opzioni.frame === false);
    const principale = finestre.find((f) => f !== splash);
    dice('ci sono la schermata di avvio e la finestra principale', [true, true], [Boolean(splash), Boolean(principale)]);

    const indice = fs.readFileSync(path.join(radice, 'index.html'), 'utf8');
    dice('premessa: la pagina ha un suo <title> (che Electron metterebbe nella finestra)', true, /<title>[^<]+<\/title>/.test(indice));
    dice(`la finestra principale nasce con il titolo che porta la versione (v${versione})`,
        `Images Tag Manager for LORAs v${versione}`, principale && principale.opzioni.title);

    // ITALIANO: Electron manda 'page-title-updated' con il titolo della pagina: se nessuno chiama
    //           preventDefault, quel titolo prende il posto di quello della finestra.
    // ENGLISH: Electron sends 'page-title-updated' with the page title: unless someone calls
    //          preventDefault, that title replaces the window's.
    let fermato = 0;
    principale.emetti('page-title-updated', { preventDefault: () => { fermato++; } }, 'Images Tag Manager for LORAs', true);
    dice('il titolo della pagina non sostituisce quello con la versione (preventDefault chiamato)', 1, fermato);
    dice('...con un solo ascoltatore', 1, principale.ascoltatori('page-title-updated'));
    dice('la schermata di avvio non viene toccata', 0, splash.ascoltatori('page-title-updated'));

    codice = esito();
} finally {
    Module._load = caricaOriginale;
}
// ITALIANO: il cronometro di 20 secondi della finestra resta acceso: si esce subito.
// ENGLISH: the window's 20-second watchdog stays armed: exit right away.
process.exit(codice);

/* ITALIANO: PROVA DELLE DOMANDE DI UN'AI ARRIVATE MENTRE LA PAGINA NON ASCOLTA
   Il server MCP risponde appena parte il processo principale, ma la pagina ascolta 'mcp:request' solo
   quando React e' montato. Una chiamata arrivata prima (avvio, ricarica dopo un crollo) andava a una
   finestra che non ascoltava, e si perdeva: l'AI restava ferma 60 secondi e poi riceveva «did not answer
   in time». Lo stesso per le chiamate gia' consegnate a una pagina che crolla.
   Ora le domande aspettano che la pagina sia pronta (lo dice chiamando mcp:get-status, nello stesso
   effetto in cui comincia ad ascoltare) e partono una volta sola, in ordine; quelle gia' consegnate a una
   pagina che muore o si ricarica ricevono subito un errore, e non si ripetono: la modifica poteva essere
   gia' fatta.
   Si carica il main.cjs VERO con un Electron finto (finestre finte, niente sullo schermo) e un server MCP
   finto che consegna la funzione con cui il server vero fa le domande. I 60 secondi scattano a mano.
   Uso:  node scripts/test-mcp-page-not-ready.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE AI'S QUESTIONS THAT ARRIVE WHILE THE PAGE IS NOT LISTENING
   The MCP server answers as soon as the main process starts, but the page listens to 'mcp:request' only
   once React is mounted. A call arriving earlier (start-up, reload after a crash) went to a window that was
   not listening, and was lost: the AI stood still for 60 seconds and then got "did not answer in time". The
   same for the calls already delivered to a page that crashes.
   Now the questions wait for the page to be ready (it says so by calling mcp:get-status, in the same effect
   where it starts listening) and leave once, in order; those already delivered to a page that dies or
   reloads get an error at once, and are not repeated: the change may have been made already.
   The REAL main.cjs is loaded with a fake Electron (fake windows, nothing on screen) and a fake MCP server
   that hands over the function the real server asks its questions with. The 60 seconds are fired by hand.
   Usage:  node scripts/test-mcp-page-not-ready.mjs      (exits with code 1 if anything is off) */

import Module, { createRequire } from 'node:module';
import { EventEmitter } from 'node:events';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';

const require = createRequire(import.meta.url);
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const vietato = (cosa) => () => { throw new Error(`test: ${cosa} is not allowed in tests`); };

const cartella = fs.mkdtempSync(path.join(os.tmpdir(), 'itm-mcp-pronta-'));
fs.writeFileSync(path.join(cartella, 'mcp.json'), JSON.stringify({ acceso: true, codice: 'k'.repeat(32) }));
const gestori = new Map();
const ascolti = new Map();
const finestre = [];
class FinestraFinta extends EventEmitter {
    constructor(opzioni) {
        super();
        this.opzioni = opzioni;
        this.distrutta = false;
        this.mandati = [];
        this.webContents = Object.assign(new EventEmitter(), {
            send: (canale, dati) => { if (canale === 'mcp:request') this.mandati.push(dati); },
            setWindowOpenHandler() {}, getURL: () => '', reload() {},
        });
        finestre.push(this);
    }
    loadFile() {} loadURL() {} show() {} maximize() {} focus() {}
    close() { this.distrutta = true; this.emit('closed'); }
    isDestroyed() { return this.distrutta; }
    static getAllWindows() { return finestre.filter((f) => !f.distrutta); }
}
const electronFinto = {
    app: {
        isPackaged: true, getLocale: () => 'en-US', getVersion: () => '0.0.0', getPath: () => cartella,
        requestSingleInstanceLock: () => true, quit() {}, on() {}, whenReady: () => Promise.resolve(),
    },
    BrowserWindow: FinestraFinta,
    ipcMain: { handle: (canale, fn) => gestori.set(canale, fn), on: (canale, fn) => ascolti.set(canale, fn) },
    net: { request: vietato('the network') },
    safeStorage: { isEncryptionAvailable: () => false, encryptString: vietato('safeStorage'), decryptString: vietato('safeStorage') },
    session: { defaultSession: { webRequest: { onHeadersReceived() {} }, setPermissionRequestHandler() {}, setPermissionCheckHandler() {}, on() {} } },
    Menu: { setApplicationMenu() {} },
    shell: { trashItem: vietato('the Recycle Bin'), openExternal: vietato('opening addresses') },
};
const cpFinto = { ...require('node:child_process'), spawn: vietato('starting programs'), exec: vietato('starting programs'), execFile: vietato('starting programs') };
let chiedi = null;
const serverFinto = { avviaServerMcp: async (opzioni) => { chiedi = opzioni.chiedi; return { porta: 37620, chiudi: async () => {} }; } };

// ITALIANO: le attese lunghe (il minuto delle domande, la schermata di avvio) si annotano e scattano a mano.
// ENGLISH: the long waits (the questions' minute, the splash screen) are recorded and fired by hand.
const cronometri = [];
const setTimeoutVero = globalThis.setTimeout;
const clearTimeoutVero = globalThis.clearTimeout;
globalThis.setTimeout = (fn, ms, ...a) => {
    if (!(ms >= 20000)) return setTimeoutVero(fn, ms, ...a);
    const c = { fn, ms, vivo: true };
    cronometri.push(c);
    return c;
};
globalThis.clearTimeout = (c) => { if (cronometri.includes(c)) c.vivo = false; else clearTimeoutVero(c); };
const caricaOriginale = Module._load;
Module._load = function (richiesta, ...resto) {
    if (richiesta === 'electron') return electronFinto;
    if (richiesta === 'child_process' || richiesta === 'node:child_process') return cpFinto;
    if (richiesta === './mcp-server.cjs') return serverFinto;
    return caricaOriginale.call(this, richiesta, ...resto);
};
const erroriOriginali = console.error;
console.error = () => {};
let codice = 1;
try {
    require(path.join(radice, 'electron', 'main.cjs'));
    const giro = () => new Promise((r) => setTimeoutVero(r, 5));
    for (let i = 0; i < 200 && !chiedi; i++) await giro();
    const splash = finestre.find((f) => f.opzioni && f.opzioni.frame === false);
    const finestra = finestre.find((f) => f !== splash);
    dice('premessa: finestra creata e server acceso come l\'ultima volta', [true, true], [Boolean(finestra), Boolean(chiedi)]);

    const pagina = finestra.webContents;
    const statoDa = (mittente) => gestori.get('mcp:get-status')(mittente ? { sender: mittente } : undefined);
    const rispondi = (m, risultato) => ascolti.get('mcp:response')({ sender: pagina }, { id: m.id, risposta: { risultato } });
    // ITALIANO: una domanda, con la risposta (o null finche' non c'e').
    // ENGLISH: one question, with its answer (or null until there is one).
    const domanda = (nome) => { const d = { nome, risposta: null }; chiedi(nome, {}).then((r) => { d.risposta = r; }); return d; };
    const consegnate = () => finestra.mandati.map((m) => m.strumento);
    const azzera = () => { finestra.mandati.length = 0; };
    const minutoDopo = () => { const c = cronometri.filter((x) => x.vivo && x.ms === 60000); for (const x of c) { x.vivo = false; x.fn(); } return c.length; };

    console.log('\n--- all\'avvio: la pagina non ascolta ancora ---');
    const a = domanda('add_tags');
    const b = domanda('list_photos');
    await giro();
    dice('le domande aspettano, non vanno a una pagina che non ascolta', [], consegnate());
    pagina.emit('did-navigate');
    statoDa(null);
    statoDa(splash.webContents);
    dice('solo la finestra principale puo\' dirsi pronta', [], consegnate());
    dice('mcp:get-status risponde lo stato come prima', [true, true, 37620], (({ acceso, attivo, porta }) => [acceso, attivo, porta])(statoDa(pagina)));
    dice('la pagina e\' pronta: arrivano, una volta, in ordine', ['add_tags', 'list_photos'], consegnate());
    dice('...con numeri diversi e gli argomenti', [true, {}], [finestra.mandati[0]?.id !== finestra.mandati[1]?.id, finestra.mandati[0]?.argomenti]);
    statoDa(pagina);
    dice('la pagina chiede ancora lo stato (lo fa spesso): niente si ripete', 2, consegnate().length);
    for (const m of [...finestra.mandati]) rispondi(m, m.strumento + ' fatto');
    await giro();
    dice('le due AI ricevono la risposta vera', ['add_tags fatto', 'list_photos fatto'], [a.risposta?.risultato, b.risposta?.risultato]);

    console.log('\n--- a pagina pronta non cambia niente ---');
    azzera();
    const c = domanda('get_photo');
    dice('la domanda parte subito', ['get_photo'], consegnate());
    dice('senza risposta scade dopo un minuto, come prima', [1, 'Images Tag Manager did not answer in time.'], [minutoDopo(), (await giro(), c.risposta?.errore)]);

    // ITALIANO: la pagina che muore, e quella che si ricarica (il pulsante della schermata di errore).
    // ENGLISH: the page that dies, and the one that reloads (the error screen's button).
    for (const [titolo, muore] of [
        ['la pagina crolla e si ricarica', () => { pagina.emit('render-process-gone', {}, { reason: 'oom' }); }],
        ['la pagina si ricarica da sola', () => { pagina.emit('did-navigate'); }],
        ['il processo della pagina viene chiuso', () => { pagina.emit('render-process-gone', {}, { reason: 'killed' }); }],
    ]) {
        console.log(`\n--- ${titolo} ---`);
        statoDa(pagina);
        azzera();
        const inCorso = domanda('set_tags');
        const vecchia = finestra.mandati[0];
        muore();
        await giro();
        dice('la domanda gia\' consegnata riceve subito un errore che lo spiega', true, /reloaded/.test(inCorso.risposta?.errore || ''));
        azzera();
        const durante = domanda('add_tags');
        await giro();
        dice('una domanda arrivata adesso aspetta', [[], null], [consegnate(), durante.risposta]);
        pagina.emit('did-navigate');
        statoDa(pagina);
        dice('la pagina nuova riceve solo quella, non la vecchia', ['add_tags'], consegnate());
        if (vecchia) rispondi(vecchia, 'in ritardo');
        if (finestra.mandati[0]) rispondi(finestra.mandati[0], 'ok');
        await giro();
        dice('...e la sua risposta arriva all\'AI', 'ok', durante.risposta?.risultato);
    }

    console.log('\n--- chi non aspetta piu\' non viene consegnato dopo ---');
    pagina.emit('did-navigate');
    azzera();
    const scaduta = domanda('set_tags');
    minutoDopo();
    await giro();
    dice('scaduta mentre aspettava: l\'errore di sempre', 'Images Tag Manager did not answer in time.', scaduta.risposta?.errore);
    const spenta = domanda('add_tags');
    await gestori.get('mcp:set-enabled')({}, false);
    await giro();
    dice('server spento: chiusa subito', 'The MCP server was switched off.', spenta.risposta?.errore);
    statoDa(pagina);
    dice('quando la pagina e\' pronta nessuna delle due viene fatta', [], consegnate());

    console.log('\n--- la pagina si dice pronta solo quando ascolta ---');
    const app = fs.readFileSync(path.join(radice, 'src', 'App.tsx'), 'utf8').replace(/\r\n/g, '\n');
    // ITALIANO: getStatus e onRequest stanno nello stesso effetto, senza attese in mezzo: la risposta del
    //           processo principale arriva sempre dopo che l'ascolto e' cominciato.
    // ENGLISH: getStatus and onRequest sit in the same effect, with no waits in between: the main
    //          process's answer always arrives after the listening has started.
    const effetto = (app.match(/api\.getStatus\(\)\.then\(setMcpStato\)[\s\S]*?api\.onRequest\(/) || [''])[0];
    dice('mcp:get-status e l\'ascolto partono nello stesso effetto, senza await', [true, false], [effetto.length > 0 && effetto.length < 200, /await/.test(effetto)]);

    codice = esito();
} catch (e) {
    console.log(e);
    codice = 1;
} finally {
    Module._load = caricaOriginale;
    console.error = erroriOriginali;
    globalThis.setTimeout = setTimeoutVero;
    globalThis.clearTimeout = clearTimeoutVero;
    fs.rmSync(cartella, { recursive: true, force: true });
}
process.exit(codice);

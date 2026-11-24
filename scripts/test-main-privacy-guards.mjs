/* ITALIANO: PROVA DI TRE PROMESSE DI RISERVATEZZA DEL PROCESSO PRINCIPALE (electron/main.cjs)
   Il README promette che la chiave API non e' mai salvata in chiaro e che il programma contatta solo
   due indirizzi (Google e, se l'utente ha detto si', GitHub per la versione nuova). Il codice lo fa,
   ma nessuna prova chiamava i tre canali che lo garantiscono: una modifica sbagliata passava verde.
   Qui si chiamano i gestori VERI di main.cjs, con un Electron finto:
   1. 'secure-storage:set' con la cifratura di Windows non disponibile risponde false e non scrive
      niente: la chiave non finisce in secrets.json, ne' in chiaro ne' in base64. Con la cifratura
      disponibile il file contiene solo la forma cifrata, e la lettura la restituisce uguale.
   2. 'shell:open-external' apre solo indirizzi http/https: file:, ms-settings:, javascript:, mailto:,
      un testo non valido o un valore che non e' testo rispondono false e non arrivano a Windows.
   3. 'updates:check' chiede una sola cosa, all'indirizzo delle versioni pubblicate su api.github.com,
      e la pagina che propone e' su github.com.
   Niente rete (net.request e' finto e annota soltanto), niente finestre, niente programmi. La
   cartella dei dati e' una cartella temporanea, tolta alla fine.
   Uso:  node scripts/test-main-privacy-guards.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THREE PRIVACY PROMISES OF THE MAIN PROCESS (electron/main.cjs)
   The README promises that the API key is never stored in clear text and that the program contacts
   only two addresses (Google and, if the user said yes, GitHub for the new version). The code does so,
   but no test called the three channels that guarantee it: a wrong change went through green.
   Here the REAL main.cjs handlers are called, with a fake Electron:
   1. 'secure-storage:set' with Windows encryption unavailable answers false and writes nothing: the
      key does not reach secrets.json, neither in clear nor in base64. With encryption available the
      file holds only the encrypted form, and reading it back gives the same key.
   2. 'shell:open-external' opens only http/https addresses: file:, ms-settings:, javascript:, mailto:,
      an invalid text or a value that is not text answer false and never reach Windows.
   3. 'updates:check' asks one thing only, at the published-releases address on api.github.com, and
      the page it offers is on github.com.
   No network (net.request is fake and only records), no windows, no programs. The data folder is a
   temporary folder, removed at the end.
   Usage:  node scripts/test-main-privacy-guards.mjs      (exits with code 1 if anything is off) */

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

const cartellaDati = fs.mkdtempSync(path.join(os.tmpdir(), 'itm-privacy-'));
const fileSegreti = path.join(cartellaDati, 'secrets.json');
const leggiSegreti = () => (fs.existsSync(fileSegreti) ? fs.readFileSync(fileSegreti, 'utf8') : '');

// ITALIANO: la "cifratura" finta rovescia i bit: il risultato non e' ne' il testo ne' il suo base64.
// ENGLISH: the fake "encryption" flips the bits: the result is neither the text nor its base64.
let cifraturaDisponibile = false;
const rovescia = (buf) => Buffer.from(buf.map((b) => b ^ 0xa5));
const aperti = [];
const richieste = [];
const gestori = new Map();
const electronFinto = {
    app: {
        isPackaged: true,
        getLocale: () => 'en-US',
        getVersion: () => '1.0.0',
        getPath: () => cartellaDati,
        requestSingleInstanceLock: () => true,
        quit() {},
        on() {},
        whenReady: () => new Promise(() => {}),
    },
    BrowserWindow: class { constructor() { throw new Error('test: no window in tests'); } static getAllWindows() { return []; } },
    ipcMain: { handle: (canale, fn) => gestori.set(canale, fn), on() {} },
    net: {
        request: (opzioni) => {
            const ascolto = new Map();
            const r = { opzioni, ascolto, setHeader() {}, on(ev, fn) { ascolto.set(ev, fn); return r; }, end() {} };
            richieste.push(r);
            return r;
        },
    },
    safeStorage: {
        isEncryptionAvailable: () => cifraturaDisponibile,
        encryptString: (testo) => { if (!cifraturaDisponibile) throw new Error('encryption not available'); return rovescia(Buffer.from(testo, 'utf8')); },
        decryptString: (buf) => { if (!cifraturaDisponibile) throw new Error('encryption not available'); return rovescia(buf).toString('utf8'); },
    },
    session: { defaultSession: {} },
    Menu: { setApplicationMenu() {} },
    shell: { trashItem: vietato('the Recycle Bin'), openExternal: async (indirizzo) => { aperti.push(indirizzo); } },
};
const cpFinto = { ...require('node:child_process'), spawn: vietato('starting programs'), exec: vietato('starting programs'), execFile: vietato('starting programs') };

const caricaOriginale = Module._load;
Module._load = function (richiesta, ...resto) {
    if (richiesta === 'electron') return electronFinto;
    if (richiesta === 'child_process' || richiesta === 'node:child_process') return cpFinto;
    return caricaOriginale.call(this, richiesta, ...resto);
};
let codice = 1;
try {
    try {
        require(path.join(radice, 'electron', 'main.cjs'));
    } finally {
        Module._load = caricaOriginale;
    }
    const chiama = (canale, ...argomenti) => {
        const g = gestori.get(canale);
        if (!g) throw new Error(`test: channel ${canale} is not registered`);
        return g({}, ...argomenti);
    };

    console.log('\n--- 1. la chiave API non e\' mai salvata in chiaro ---');
    const CHIAVE = 'AIza-SEGRETO-di-prova-123';
    const base64 = (t) => Buffer.from(t, 'utf8').toString('base64');
    cifraturaDisponibile = false;
    dice('cifratura non disponibile: il salvataggio risponde false', false, await chiama('secure-storage:set', 'geminiApiKey', CHIAVE));
    dice('...e la chiave non e\' nel file dei segreti, ne\' in chiaro ne\' in base64', [false, false],
        [leggiSegreti().includes(CHIAVE), leggiSegreti().includes(base64(CHIAVE))]);
    cifraturaDisponibile = true;
    dice('cifratura disponibile: il salvataggio risponde true', true, await chiama('secure-storage:set', 'geminiApiKey', CHIAVE));
    const salvato = leggiSegreti();
    dice('...il file c\'e\' e ha la voce geminiApiKey', true, salvato !== '' && typeof JSON.parse(salvato).geminiApiKey === 'string');
    dice('...ma solo in forma cifrata: niente chiave in chiaro ne\' in base64', [false, false],
        [salvato.includes(CHIAVE), salvato.includes(base64(CHIAVE))]);
    dice('...e la lettura restituisce la chiave uguale', CHIAVE, await chiama('secure-storage:get', 'geminiApiKey'));
    cifraturaDisponibile = false;
    const ALTRA = 'AIza-ALTRA-chiave-456';
    dice('di nuovo senza cifratura: una chiave nuova non si salva', false, await chiama('secure-storage:set', 'geminiApiKey', ALTRA));
    dice('...il file resta quello di prima (nessuna chiave nuova, in chiaro o in base64)', [salvato, false, false],
        [leggiSegreti(), leggiSegreti().includes(ALTRA), leggiSegreti().includes(base64(ALTRA))]);
    dice('...e senza cifratura la lettura non restituisce niente', '', await chiama('secure-storage:get', 'geminiApiKey'));

    console.log('\n--- 2. si aprono solo indirizzi web (http/https) ---');
    for (const indirizzo of ['file:///C:/Windows/System32/calc.exe', 'ms-settings:', 'javascript:alert(1)', 'mailto:a@b.c', 'non valido', '', 123, null]) {
        dice(`rifiutato: ${JSON.stringify(indirizzo)}`, false, await chiama('shell:open-external', indirizzo));
    }
    dice('...e nessuno di questi arriva a Windows', [], aperti);
    dice('https://example.com/ si apre', true, await chiama('shell:open-external', 'https://example.com/'));
    dice('http://example.com/pagina si apre', true, await chiama('shell:open-external', 'http://example.com/pagina'));
    dice('...e a Windows arrivano esattamente quei due indirizzi', ['https://example.com/', 'http://example.com/pagina'], aperti);

    console.log('\n--- 3. il controllo della versione nuova chiede solo a GitHub ---');
    const risposta = chiama('updates:check');
    dice('una sola richiesta', 1, richieste.length);
    const indirizzo = String(richieste[0] && richieste[0].opzioni && richieste[0].opzioni.url);
    dice('...a https://api.github.com/repos/.../releases/latest', true,
        indirizzo.startsWith('https://api.github.com/repos/') && indirizzo.endsWith('/releases/latest'));
    dice('...con il metodo GET', 'GET', richieste[0] && richieste[0].opzioni && richieste[0].opzioni.method);
    // ITALIANO: GitHub risponde che c'e' una versione nuova: la pagina proposta deve essere su github.com.
    // ENGLISH: GitHub answers that a new version exists: the page offered must be on github.com.
    const corpo = new Map();
    const rispostaFinta = { statusCode: 200, resume() {}, on(ev, fn) { corpo.set(ev, fn); } };
    richieste[0].ascolto.get('response')(rispostaFinta);
    corpo.get('data')(Buffer.from(JSON.stringify({ tag_name: 'v99.0.0' })));
    corpo.get('end')();
    const nuova = await risposta;
    dice('...e la versione nuova rimanda a una pagina su https://github.com/', [true, '99.0.0'],
        [Boolean(nuova && String(nuova.pagina).startsWith('https://github.com/')), nuova && nuova.versione]);
    dice('nessun\'altra richiesta di rete', 1, richieste.length);

    codice = esito();
} catch (e) {
    console.error('ERRORE:', e && e.stack ? e.stack : e);
    codice = 1;
} finally {
    fs.rmSync(cartellaDati, { recursive: true, force: true });
}
process.exit(codice);

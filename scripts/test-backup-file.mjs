/* ITALIANO: PROVA: IL BACKUP ANTI-CRASH SOPRAVVIVE A UN'USCITA BRUSCA
   Il backup stava solo nel localStorage, che Chromium scrive sul disco qualche secondo dopo. Provato
   sull'exe vero il 20/10/2026: tag aggiunto senza salvare, processo ucciso dopo pochi secondi, al
   riavvio il backup non c'era e la modifica era persa; dopo 16 secondi invece c'era. Ora ogni
   scrittura del backup va anche in un file di userData, scritto subito dal processo principale (con
   fsync e rinomina); all'avvio, prima che l'app parta, il file torna nel localStorage se e' piu'
   recente. Togliere il backup (Reset) scrive una "lapide" datata, cosi' un backup vecchio rimasto nel
   localStorage non torna.
   Si eseguono src/utils/backupFile.ts, closeGuard.ts e tagBackup.ts veri, e i canali backup:read e
   backup:write veri di electron/main.cjs (vedi main-harness.mjs) su una cartella temporanea.
   Uso:  node scripts/test-backup-file.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST: THE CRASH BACKUP SURVIVES A SUDDEN EXIT
   The backup lived only in localStorage, which Chromium writes to disk a few seconds later. Tried on
   the real exe on 20/10/2026: a tag added without saving, the process killed after a few seconds, on
   restart the backup was not there and the edit was lost; after 16 seconds it was there. Now every
   backup write also goes to a userData file, written at once by the main process (with fsync and
   rename); at start-up, before the app starts, the file goes back into localStorage when it is newer.
   Removing the backup (Reset) writes a dated "tombstone", so an old backup left in localStorage does
   not come back.
   The REAL src/utils/backupFile.ts, closeGuard.ts and tagBackup.ts run, and the REAL backup:read and
   backup:write channels of electron/main.cjs (see main-harness.mjs) on a temporary folder.
   Usage:  node scripts/test-backup-file.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { caricaMain, creaControlli } from './main-harness.mjs';
import { creaApp, cartella, riepilogo } from './import-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const F = await carica('src/utils/backupFile.ts');
const G = await carica('src/utils/closeGuard.ts');
const B = await carica('src/utils/tagBackup.ts');
const { dice, esito } = creaControlli();

const cartellaDati = fs.mkdtempSync(path.join(os.tmpdir(), 'itm-backup-file-'));
const { handlers } = caricaMain({ userData: cartellaDati });
const fileBackup = path.join(cartellaDati, 'crash-backup.json');
const api = {
    readCrashBackup: async () => handlers.get('backup:read')({}),
    writeCrashBackup: async (v) => handlers.get('backup:write')({}, v),
};
// ITALIANO: un localStorage finto in memoria (quello che Chromium ha davvero scritto sul disco).
// ENGLISH: a fake in-memory localStorage (what Chromium has really written to disk).
const memoria = (iniziale = {}) => {
    const m = new Map(Object.entries(iniziale));
    return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, clear: () => m.clear(),
        getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
const pausa = () => new Promise(ok => setTimeout(ok, 0));
const NOMI = ['a.png', 'b.png', 'c.png'];

try {
    console.log('\n--- i canali del processo principale ---');
    dice('senza file: backup:read risponde null', null, await api.readCrashBackup());
    dice('backup:write scrive il testo', true, await api.writeCrashBackup('{"ts":5}'));
    dice('...e backup:read lo rilegge', '{"ts":5}', await api.readCrashBackup());
    dice('nessun file temporaneo rimasto', false, fs.existsSync(fileBackup + '.tmp'));
    dice('un valore che non e\' testo non scrive niente', [false, '{"ts":5}'], [await api.writeCrashBackup({ ts: 9 }), await api.readCrashBackup()]);
    dice('un testo vuoto non scrive niente', false, await api.writeCrashBackup(''));
    dice('oltre 16 MB non scrive niente', false, await api.writeCrashBackup('x'.repeat(16 * 1024 * 1024 + 1)));
    fs.writeFileSync(fileBackup, Buffer.alloc(16 * 1024 * 1024 + 10, 0x20));
    dice('un file oltre 16 MB non si legge', null, await api.readCrashBackup());
    fs.rmSync(fileBackup);

    console.log('\n--- l\'involucro del localStorage ---');
    {
        const vero = memoria({ lingua: 'it' });
        const scritti = [];
        const ls = F.archivioConCopiaSuFile(() => vero, { writeCrashBackup: async (v) => { scritti.push(v); return true; } });
        ls.setItem('lingua', 'en');
        dice('le altre chiavi vanno solo al localStorage vero', [['en'], []], [[vero.getItem('lingua')], scritti]);
        ls.setItem('tagBackup', '{"ts":7}');
        dice('il backup va al localStorage E al file', ['{"ts":7}', ['{"ts":7}']], [vero.getItem('tagBackup'), scritti]);
        ls.removeItem('tagBackup');
        const lapide = JSON.parse(scritti[1] || '{}');
        dice('togliere il backup scrive una lapide datata nel file', [null, true, true], [vero.getItem('tagBackup'), lapide.vuoto === true, lapide.ts > 0]);
        ls.removeItem('tagBackup');
        ls.removeItem('tagBackup');
        dice('togliere un backup che non c\'e\' (riscrittura senza modifiche) non riscrive il file', 2, scritti.length);
        dice('getItem, length e key leggono il vero', ['en', 1, 'lingua'], [ls.getItem('lingua'), ls.length, ls.key(0)]);
        const pieno = { ...memoria(), setItem() { throw new Error('QuotaExceededError'); } };
        const scritti2 = [];
        const ls2 = F.archivioConCopiaSuFile(pieno, { writeCrashBackup: async (v) => { scritti2.push(v); return true; } });
        let errore = null;
        try { ls2.setItem('tagBackup', '{"ts":8}'); } catch (e) { errore = e.message; }
        dice('localStorage pieno: l\'errore arriva a chi scrive (che lo gestisce) e il file non si tocca', ['QuotaExceededError', []], [errore, scritti2]);
        const ls3 = F.archivioConCopiaSuFile(memoria(), { writeCrashBackup: () => { throw new Error('rotto'); } });
        let ok = true;
        try { ls3.setItem('tagBackup', '{"ts":9}'); } catch (_) { ok = false; }
        dice('un canale rotto non rompe la scrittura nel localStorage', true, ok);
        const ls4 = F.archivioConCopiaSuFile(memoria(), null);
        ls4.setItem('tagBackup', '{"ts":1}');
        dice('nel browser (niente electronAPI) fa solo il localStorage', '{"ts":1}', ls4.getItem('tagBackup'));
        let chiesto = 0;
        F.archivioConCopiaSuFile(() => { chiesto++; throw new Error('SecurityError'); }, null);
        dice('il localStorage vero non si legge al caricamento (un SecurityError resta dentro le chiamate)', 0, chiesto);
    }

    console.log('\n--- all\'avvio vince il piu\' recente ---');
    {
        const conFile = (testo) => ({ readCrashBackup: async () => testo });
        let v = memoria();
        dice('localStorage vuoto, file con il backup: torna dal file', ['file', '{"ts":10}'], [await F.allineaBackupDaFile(v, conFile('{"ts":10}')), v.getItem('tagBackup')]);
        v = memoria({ tagBackup: '{"ts":20}' });
        dice('localStorage piu\' recente: resta il suo', ['invariato', '{"ts":20}'], [await F.allineaBackupDaFile(v, conFile('{"ts":10}')), v.getItem('tagBackup')]);
        v = memoria({ tagBackup: '{"ts":10}' });
        dice('file piu\' recente: vince il file', ['file', '{"ts":30}'], [await F.allineaBackupDaFile(v, conFile('{"ts":30}')), v.getItem('tagBackup')]);
        v = memoria({ tagBackup: '{"ts":10}' });
        dice('lapide piu\' recente (Reset non ancora scritto da Chromium): il backup vecchio sparisce', ['tolto', null],
            [await F.allineaBackupDaFile(v, conFile('{"ts":40,"vuoto":true}')), v.getItem('tagBackup')]);
        v = memoria({ tagBackup: '{"ts":50}' });
        dice('lapide piu\' vecchia: il backup resta', ['invariato', '{"ts":50}'], [await F.allineaBackupDaFile(v, conFile('{"ts":40,"vuoto":true}')), v.getItem('tagBackup')]);
        v = memoria({ tagBackup: '{"ts":10}' });
        dice('file illeggibile: niente cambia', ['invariato', '{"ts":10}'], [await F.allineaBackupDaFile(v, conFile('{rotto')), v.getItem('tagBackup')]);
        v = memoria();
        dice('nessun file: niente cambia', ['invariato', null], [await F.allineaBackupDaFile(v, conFile(null)), v.getItem('tagBackup')]);
        dice('nel browser: niente cambia', 'invariato', await F.allineaBackupDaFile(memoria(), undefined));
        dice('un canale che fallisce: niente cambia', 'invariato', await F.allineaBackupDaFile(memoria(), { readCrashBackup: async () => { throw new Error('x'); } }));
    }

    console.log('\n--- il caso dell\'exe: modifica, processo ucciso prima che Chromium scriva, riavvio ---');
    {
        const h = cartella('disco1', 'ds');
        const prima = creaApp();
        await prima.conferma(riepilogo(h, NOMI));
        const modificate = prima.images.map(i => i.file.name === 'b.png' ? { ...i, tags: [...i.tags, 'nuovo'] } : i);
        // ITALIANO: la sessione: il backup si scrive con la funzione vera, attraverso l'involucro.
        // ENGLISH: the session: the backup is written with the real function, through the wrapper.
        const inMemoria = memoria();
        G.scriviBackupSubito(F.archivioConCopiaSuFile(() => inMemoria, api), modificate, [], 'ds');
        await pausa();
        dice('premessa: il backup c\'e\' nel localStorage della sessione', true, inMemoria.getItem('tagBackup') !== null);
        // ITALIANO: il processo muore: Chromium non ha ancora scritto niente, il localStorage al riavvio e' vuoto.
        // ENGLISH: the process dies: Chromium has not written anything yet, localStorage on restart is empty.
        const dopoCrash = memoria();
        dice('al riavvio il backup torna dal file', 'file', await F.allineaBackupDaFile(dopoCrash, api));
        const d = riepilogo(h, NOMI);
        dice('...e il riepilogo lo annuncia (1 foto)', 1, (B.recuperoDellImport(dopoCrash.getItem('tagBackup'), d.handle, d.imgFiles) || {}).n);
        const dopo = creaApp({ backup: dopoCrash.getItem('tagBackup') });
        await dopo.conferma(riepilogo(h, NOMI), true);
        dice('...e con la spunta b.png riprende il tag non salvato', ['nuovo'], (dopo.images.find(i => i.file.name === 'b.png') || {}).tags);
    }

    console.log('\n--- Reset: il backup tolto non torna ---');
    {
        const vecchio = JSON.stringify({ ts: Date.now() - 1000, folder: 'ds', sources: [] });
        await api.writeCrashBackup(vecchio);
        const sessione = memoria({ tagBackup: vecchio });
        F.archivioConCopiaSuFile(() => sessione, api).removeItem('tagBackup');
        await pausa();
        // ITALIANO: Chromium non ha scritto la rimozione: al riavvio il localStorage ha ancora il vecchio.
        // ENGLISH: Chromium did not write the removal: on restart localStorage still has the old one.
        const riavvio = memoria({ tagBackup: vecchio });
        dice('al riavvio la lapide toglie il backup vecchio', ['tolto', null], [await F.allineaBackupDaFile(riavvio, api), riavvio.getItem('tagBackup')]);
    }

    // ITALIANO: un altro programma (antivirus, copie di sicurezza) tiene aperto crash-backup.json: Windows
    //           rifiuta la rinomina (EPERM). Se si perde la lapide, il file vecchio vince all'avvio e le
    //           modifiche buttate via con "Chiudi senza salvare" tornano. I rifiuti sono finti e contati.
    // ENGLISH: another program (antivirus, backup tool) holds crash-backup.json open: Windows refuses the
    //          rename (EPERM). If the tombstone is lost, the old file wins at start-up and the edits
    //          thrown away with "Close without saving" come back. The refusals are fake and counted.
    console.log('\n--- il file della copia e\' tenuto aperto da un altro programma ---');
    {
        const veri = { renameSync: fs.renameSync, writeFileSync: fs.writeFileSync };
        const errore = (code) => Object.assign(new Error(code), { code });
        // ITALIANO: rinomine = quante rinomine rifiutare; dirette = quante scritture dirette sul file vero.
        // ENGLISH: rinomine = how many renames to refuse; dirette = how many direct writes to the real file.
        const conFileOccupato = async ({ rinomine, dirette }, fai) => {
            const visti = { rinomine: 0, dirette: 0 };
            const erroreConsole = console.error;
            console.error = () => { /* i rifiuti finti non sporcano l'uscita / the fake refusals stay out of the output */ };
            fs.renameSync = (da, a) => { if (a === fileBackup && visti.rinomine++ < rinomine) throw errore('EPERM'); return veri.renameSync(da, a); };
            fs.writeFileSync = (p, ...resto) => { if (p === fileBackup && visti.dirette++ < dirette) throw errore('EBUSY'); return veri.writeFileSync(p, ...resto); };
            try { return { esito: await fai(), visti }; } finally { Object.assign(fs, veri); console.error = erroreConsole; }
        };
        const vecchio = JSON.stringify({ ts: 100, folder: 'ds', sources: [] });
        const lapide = JSON.stringify({ ts: 200, vuoto: true });
        const nuovo = JSON.stringify({ ts: 200, folder: 'ds', sources: [] });
        const sulDisco = () => fs.readFileSync(fileBackup, 'utf8');
        const temporaneo = () => fs.existsSync(fileBackup + '.tmp');

        fs.writeFileSync(fileBackup, vecchio);
        let r = await conFileOccupato({ rinomine: Infinity, dirette: 0 }, () => api.writeCrashBackup(lapide));
        dice('rinomina rifiutata: la lapide arriva lo stesso nel file', [true, lapide, false], [r.esito, sulDisco(), temporaneo()]);
        fs.writeFileSync(fileBackup, vecchio);
        r = await conFileOccupato({ rinomine: Infinity, dirette: 2 }, () => api.writeCrashBackup(lapide));
        dice('rifiutata per un attimo anche la scrittura diretta: si riprova e la lapide arriva', [true, lapide, false], [r.esito, sulDisco(), temporaneo()]);
        fs.writeFileSync(fileBackup, vecchio);
        const inizio = Date.now();
        r = await conFileOccupato({ rinomine: Infinity, dirette: Infinity }, () => api.writeCrashBackup(lapide));
        dice('file sempre occupato: risponde false, il vecchio resta intero e l\'attesa e\' breve', [false, vecchio, false, true],
            [r.esito, sulDisco(), temporaneo(), Date.now() - inizio < 1500]);
        r = await conFileOccupato({ rinomine: Infinity, dirette: 0 }, () => api.writeCrashBackup(nuovo));
        dice('un backup vero non si scrive mai direttamente: false, e il vecchio resta intero', [false, vecchio, false, 0], [r.esito, sulDisco(), temporaneo(), r.visti.dirette]);

        // ITALIANO: il file tenuto aperto per davvero, in lettura (su Windows la rinomina da' EPERM).
        // ENGLISH: the file really held open, for reading (on Windows the rename gives EPERM).
        const h = cartella('disco2', 'ds');
        const app = creaApp();
        await app.conferma(riepilogo(h, NOMI));
        const modificate = app.images.map(i => i.file.name === 'b.png' ? { ...i, tags: [...i.tags, 'sbagliato'] } : i);
        const sessione = memoria();
        const ls = F.archivioConCopiaSuFile(() => sessione, api);
        G.scriviBackupSubito(ls, modificate, [], 'ds');
        await pausa();
        dice('premessa: le modifiche non salvate sono nel file', true, sulDisco().includes('sbagliato'));
        const fd = fs.openSync(fileBackup, 'r');
        try { G.backupDopoChiusura(ls, modificate, []); await pausa(); } finally { fs.closeSync(fd); }
        const dopo = memoria();
        dice('"Chiudi senza salvare" col file aperto da un altro: all\'avvio dopo non torna niente', ['invariato', null], [await F.allineaBackupDaFile(dopo, api), dopo.getItem('tagBackup')]);
    }

    console.log('\n--- la lapide rifiutata si riscrive alla rimozione dopo ---');
    {
        const prova = (risposte) => {
            const scritti = [];
            const vero = memoria();
            const ls = F.archivioConCopiaSuFile(() => vero, { writeCrashBackup: (v) => { scritti.push(JSON.parse(v)); const x = risposte.shift(); return typeof x === 'function' ? x() : Promise.resolve(x ?? true); } });
            return { scritti, vero, ls };
        };
        const lapidi = (p) => p.scritti.filter(v => v.vuoto === true).length;
        let p = prova([true, false, true]);
        p.ls.setItem('tagBackup', '{"ts":1}'); p.ls.removeItem('tagBackup'); await pausa();
        p.ls.removeItem('tagBackup'); await pausa();
        dice('lapide rifiutata: la rimozione dopo la riscrive, anche se la voce non c\'e\' piu\'', 2, lapidi(p));
        p.ls.removeItem('tagBackup'); await pausa();
        dice('...e una volta scritta non si riscrive piu\'', 2, lapidi(p));
        p = prova([true, () => Promise.reject(new Error('canale')), true]);
        p.ls.setItem('tagBackup', '{"ts":1}'); p.ls.removeItem('tagBackup'); await pausa();
        p.ls.removeItem('tagBackup'); await pausa();
        dice('lo stesso se il canale da\' errore', 2, lapidi(p));
        // ITALIANO: la risposta "false" arriva dopo che un backup nuovo e' partito: la lapide e' superata.
        // ENGLISH: the "false" answer arrives after a new backup has started: the tombstone is outdated.
        let rispondi = null;
        p = prova([true, () => new Promise(ok => { rispondi = ok; }), true]);
        p.ls.setItem('tagBackup', '{"ts":1}'); p.ls.removeItem('tagBackup');
        p.ls.setItem('tagBackup', '{"ts":2}'); rispondi(false); await pausa();
        dice('un backup nuovo annulla la lapide in sospeso: l\'ultima cosa scritta e\' il backup', [1, 2], [lapidi(p), p.scritti.at(-1).ts]);
        p.vero.removeItem('tagBackup'); p.ls.removeItem('tagBackup'); await pausa();
        dice('...e la risposta arrivata tardi non la fa riscrivere', 1, lapidi(p));
        p = prova([false]);
        p.ls.setItem('tagBackup', '{"ts":1}'); await pausa();
        p.vero.removeItem('tagBackup'); p.ls.removeItem('tagBackup'); await pausa();
        dice('un backup vero rifiutato non fa scrivere lapidi', 0, lapidi(p));
        const senza = F.archivioConCopiaSuFile(memoria({ tagBackup: '{"ts":1}' }), null);
        senza.removeItem('tagBackup'); senza.removeItem('tagBackup');
        dice('nel browser (niente electronAPI) togliere il backup funziona come prima', null, senza.getItem('tagBackup'));
    }

    console.log('\n--- il programma usa davvero l\'involucro e l\'allineamento ---');
    {
        const app = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
        const avvio = fs.readFileSync(path.join(radice, 'src/main.tsx'), 'utf8');
        const dich = app.indexOf('const localStorage = archivioConCopiaSuFile(() => window.localStorage, (window as any).electronAPI);');
        dice('App.tsx: "localStorage" e\' l\'involucro, dichiarato prima del componente', true, dich > 0 && dich < app.indexOf('export default function App'));
        dice('App.tsx: i backup passano dall\'involucro (scriviBackupSubito e backupDopoChiusura ricevono "localStorage")', true,
            /scriviBackupSubito\(localStorage,/.test(app) && /backupDopoChiusura\(localStorage,/.test(app) && !/window\.localStorage\.(setItem|removeItem)/.test(app));
        dice('main.tsx: l\'app parte dopo allineaBackupDaFile, con un tempo massimo', true,
            /allineaBackupDaFile\(/.test(avvio) && /\.finally\(\(\) => \{ clearTimeout\(attesa\); parti\(\); \}\)/.test(avvio) && /setTimeout\(parti, \d+\)/.test(avvio));
    }
} finally {
    fs.rmSync(cartellaDati, { recursive: true, force: true });
}

process.exit(esito());

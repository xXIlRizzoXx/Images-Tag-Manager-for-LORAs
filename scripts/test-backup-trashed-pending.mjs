/* ITALIANO: PROVA DEL RECUPERO DOPO UN CROLLO CON UNA FOTO NEL CESTINO DEL PROGRAMMA
   La modifica rimasta da un crollo di una foto che sta nel cestino del programma non puo' tornare: nessuno l'ha ripresa
   ne' scartata, eppure usciva dalla copia di sicurezza appena si apriva la cartella intera, con foto nuove o con le foto
   tutte gia' aperte, e senza dirlo. Ora vale una regola sola (voceInSospeso in src/utils/tagBackup.ts): una voce esce solo
   se la foto l'ha ripresa, se l'utente l'ha scartata, salvata o annullata, o se sulla foto c'e' una modifica a mano.
   Si eseguono confermaImport, processImportData e calculateImportSummary VERI di src/App.tsx, con piu' crolli di fila
   (backup-sessions-harness.mjs). In fondo, sequenze casuali.
   Uso:  node scripts/test-backup-trashed-pending.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE RECOVERY AFTER A CRASH WITH A PHOTO IN THE PROGRAM'S TRASH
   The edit left by a crash on a photo sitting in the program's trash cannot come back: nobody took it back or discarded
   it, and yet it left the backup as soon as the whole folder was opened, with new photos or with the photos all already
   open, without saying so. Now a single rule holds (voceInSospeso in src/utils/tagBackup.ts): an entry leaves only if the
   photo took it back, if the user discarded, saved or undid it, or if the photo has an edit made by hand.
   The REAL confermaImport, processImportData and calculateImportSummary of src/App.tsx run, over several crashes in a row
   (backup-sessions-harness.mjs). At the end, random sequences.
   Usage:  node scripts/test-backup-trashed-pending.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

// ITALIANO: le attese brevi del programma (300 ms per import) qui non servono.  ENGLISH: the program's short waits (300 ms per import) are not needed here.
const timerVero = globalThis.setTimeout;
globalThis.setTimeout = (f, ms, ...a) => (ms <= 300 ? setImmediate(f, ...a) : timerVero(f, ms, ...a));
const { creaSessioni, cartella, cartellaDiRete, sciolte } = await import('./backup-sessions-harness.mjs');
const { dice, esito } = creaControlli();
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const C = await carica('src/utils/closeGuard.ts'), B = await carica('src/utils/tagBackup.ts'), S = await carica('src/utils/sidecarTags.ts');

const DISCO = ['ds/10_a/1.png', 'ds/10_b/2.png'], [UNO, DUE] = DISCO, DS = 'ds|2|1.png|2.png';
const apri = (s, quale, ...r) => s.apri(cartella(quale, DISCO), ...r);
const crollata = async (...con) => { const s = creaSessioni(); await apri(s, 'ds'); s.tagga(con, 'red'); s.crollo(); return s; };
const nellaDs = (s) => s.sorgenti().filter(x => x[0] === DS).map(x => x[1]);

console.log('\n--- «Carica Cartella» con foto nuove ---');
{
    const s = await crollata(UNO, DUE);
    await apri(s, 'ds/10_a'); s.cestina(UNO);
    dice('annuncia e rimette solo la foto che non e\' nel cestino', [[1], { [UNO]: '', [DUE]: 'red' }], [await apri(s, 'ds'), s.tag()]);
    dice('nella copia una sola ds, con tutte e due le voci', [[UNO, DUE]], nellaDs(s));
    s.scrivi(); s.scrivi();
    dice('...anche dopo altre scritture', [[UNO, DUE]], nellaDs(s));
    s.cestina(UNO, false); s.salvate();
    dice('ripristinata, e salvata l\'altra: resta la sua voce', [[UNO]], nellaDs(s));
    s.crollo();
    dice('dopo un altro crollo ds la propone, e torna', [[1], { [UNO]: 'red', [DUE]: '' }], [await apri(s, 'ds'), s.tag()]);
    s.salvate(); s.crollo();
    dice('salvata: non si propone piu\'', [null], await apri(s, 'ds'));
}
{
    const s = await crollata(UNO);
    await apri(s, 'ds/10_a'); s.cestina(UNO);
    dice('modifica solo sulla foto nel cestino: niente da annunciare, ma la voce resta', [[null], [[UNO]]], [await apri(s, 'ds'), nellaDs(s)]);
    s.crollo();
    dice('crollo con la foto ancora nel cestino: ds la propone', [[1], 'red'], [await apri(s, 'ds'), s.tag()[UNO]]);
}
{
    const s = await crollata(UNO, DUE);
    await apri(s, 'ds/10_a'); s.cestina(UNO); await apri(s, 'ds'); s.cestina(UNO, false); s.chiudi(UNO);
    s.crollo();
    dice('ripristinata e chiusa con la X, che non ne parla: si propone ancora', [[2], 'red'], [await apri(s, 'ds'), s.tag()[UNO]]);
}
{
    // ITALIANO: la voce entra in ogni passo della cronologia: un Ctrl+Z che toglie la foto dal cestino non la perde.
    // ENGLISH: the entry goes into every history step: a Ctrl+Z taking the photo out of the trash does not lose it.
    const s = await crollata(UNO, DUE);
    await apri(s, 'ds/10_a'); const prima = s.app.images; s.cestina(UNO); await apri(s, 'ds');
    const passo = s.app.cambiStoria.reduce((storia, f) => f(storia), [prima])[0];
    s.app.images = passo; s.app.refs.imagesRef.current = passo; s.scrivi(); s.crollo();
    dice('Ctrl+Z fino a prima del cestino: la sottocartella la propone', [[1], 'red'], [await apri(s, 'ds/10_a'), s.tag()[UNO]]);
}

console.log('\n--- le foto della cartella sono gia\' tutte aperte ---');
for (const [nome, con, annunciate] of [['modifica su tutte e due', [UNO, DUE], [1]], ['modifica solo su quella nel cestino', [UNO], [null]]]) {
    const s = await crollata(...con);
    await apri(s, 'ds/10_a'); await apri(s, 'ds/10_b'); s.cestina(UNO);
    dice(`${nome}: annuncia solo quello che puo' tornare`, annunciate, await apri(s, 'ds'));
    dice('...la voce della foto nel cestino resta', [[UNO]], nellaDs(s));
    dice('...riaprendo ds non si annuncia di continuo', [[null], [[UNO]]], [await apri(s, 'ds'), nellaDs(s)]);
    s.cestina(UNO, false);
    dice('ripristinata, ds la propone e torna', [[1], 'red', []], [await apri(s, 'ds'), s.tag()[UNO], nellaDs(s)]);
}
{
    const F = (...x) => sciolte(x.map(k => `F/${k}.png`));
    const s = creaSessioni(); await s.apri(F(2, 3)); s.tagga(['F/2.png'], 'red'); s.crollo();
    await s.apri(F(1, 2)); s.cestina('F/2.png'); await s.apri(F(2, 3)); await s.apri(F(2, 3)); await s.apri(F(2, 3));
    s.cestina('F/2.png', false);
    dice('foto sciolte, riaperte piu\' volte: ripristinata, torna', [[1], 'red'], [await s.apri(F(2, 3)), s.tag()['F/2.png']]);
}

console.log('\n--- quello che NON deve cambiare ---');
for (const tutte of [false, true]) {
    const inizio = async () => { const s = await crollata(UNO, DUE); await apri(s, 'ds/10_a'); if (tutte) await apri(s, 'ds/10_b'); return s; };
    const dove = tutte ? 'tutte aperte' : 'con foto nuove';
    {
        const s = await inizio(); s.cestina(UNO); await apri(s, 'ds', false); s.cestina(UNO, false); s.crollo();
        dice(`${dove}, casella tolta: esce solo la voce annunciata, quella nel cestino resta`, [[1], { [UNO]: 'red', [DUE]: '' }], [await apri(s, 'ds'), s.tag()]);
    }
    {
        const s = await inizio(); s.cestina(UNO); await apri(s, 'ds', false); s.cestina(UNO, false); s.crollo(); await apri(s, 'ds', false); s.crollo();
        dice(`${dove}, casella tolta quando e' annunciata: esce anche quella`, [null], await apri(s, 'ds'));
    }
    {
        const s = await inizio(); s.tagga([UNO], 'mia'); s.cestina(UNO); await apri(s, 'ds'); s.salvate(); s.cestina(UNO, false); s.crollo();
        dice(`${dove}, ritoccata a mano e poi nel cestino: la voce vecchia non torna`, false, JSON.stringify([await apri(s, 'ds'), s.tag()]).includes('red'));
    }
    {
        const s = await inizio(); s.tagga([UNO], 'mia'); await apri(s, 'ds');
        dice(`${dove}, ritoccata a mano in galleria: vale la sua modifica`, 'mia', s.tag()[UNO]);
    }
}
{
    const s = await crollata(UNO, DUE);
    await apri(s, 'ds/10_a'); s.cestina(UNO); await apri(s, 'ds'); s.cestina(UNO, false); s.tagga([UNO], 'mia'); s.crollo();
    dice('ripristinata e poi ritoccata: dopo un crollo torna la modifica a mano', [[2], 'mia'], [await apri(s, 'ds'), s.tag()[UNO]]);
}
{
    const s = await crollata(UNO, DUE);
    await apri(s, 'ds/10_a'); s.cestina(UNO); await apri(s, 'ds');
    s.app.images = s.app.images.filter(i => !i.isTrashed); s.app.refs.imagesRef.current = s.app.images; s.scrivi();
    dice('eliminata svuotando il cestino: la voce esce', false, JSON.stringify(s.sorgenti()).includes('1.png"]'));
}
{
    const s = await crollata(UNO, DUE);
    await apri(s, 'ds/10_a'); s.cestina(UNO); await apri(s, 'ds');
    C.backupDopoChiusura(s.app.memoria, s.app.images, s.chiuse.values());
    dice('«Chiudi progetto»: esce con la sua cartella', [], s.sorgenti());
}
{
    // ITALIANO: il .txt cambiato dopo il crollo: vince il disco, la voce non e' in sospeso.
    // ENGLISH: the .txt changed after the crash: the disk wins, the entry is not pending.
    const voce = { tags: ['red'], base: B.improntaTag([]), da: 'x' }, img = (altro) => ({ tags: [], originalTags: [], isTrashed: true, ...altro });
    dice('voceInSospeso: sul disco come allora, con la trigger attiva, cambiato, gia\' ripresa, ritoccata',
        [true, true, false, false, false], [img({}), img({ tags: ['ohwx'] }), img({ tags: ['cat'], originalTags: ['cat'] }), img({ origineCopia: 'x' }), img({ tags: ['mia'] })]
            .map(i => B.voceInSospeso(voce, i, ['ohwx'])));
}

console.log('\n--- cartelle di rete, senza percorsi: con la casella tolta esce quello che e\' stato annunciato, e solo quello ---');
for (const tutte of [false, true]) {
    const rete = (q) => cartellaDiRete(q, DISCO), dove = tutte ? 'tutte aperte' : 'con foto nuove';
    const inizio = async () => { const s = creaSessioni(); await s.apri(rete('ds')); s.tagga(DISCO, 'red'); s.crollo(); return s; };
    const dopo = async (s) => { s.cestina(UNO, false); s.crollo(); return [await s.apri(rete('ds')), s.tag()[UNO]]; };
    {
        // ITALIANO: la foto nel cestino ha il percorso («Carica immagini»), il file in arrivo no: il riepilogo la conta.
        // ENGLISH: the photo in the trash has its path ("Load images"), the incoming file does not: the summary counts it.
        const s = await inizio(); await s.apri(sciolte(tutte ? DISCO : [UNO])); s.cestina(UNO);
        dice(`${dove}, foto con il percorso e file senza: annunciate 2, scartate 2`, [[2], [[null], '']], [await s.apri(rete('ds'), false), await dopo(s)]);
    }
    {
        // ITALIANO: annunciate 2, con la casella; il riepilogo si riapre con 1, e li' la casella si toglie.
        // ENGLISH: 2 announced, box ticked; the summary reopens with 1, and there the box is unticked.
        const s = await inizio(); await s.apri(rete('ds/10_a')); if (tutte) await s.apri(rete('ds/10_b')); s.cestina(UNO);
        s.app.riepilogoRiaperto = null;
        await s.app.render(rete('ds'), { recupero: { n: 2, ts: 1 } }).confermaImport(true);
        const riaperto = s.app.riepilogoRiaperto.summary;
        await s.app.render(rete('ds'), riaperto).confermaImport(false); s.scrivi();
        dice(`${dove}, casella tolta nel riepilogo riaperto con 1: quella nel cestino, non contata, resta`, [1, [[1], 'red']], [riaperto.recupero.n, await dopo(s)]);
    }
    {
        const s = await inizio(); await s.apri(rete('ds/10_a')); if (tutte) await s.apri(rete('ds/10_b')); s.cestina(UNO);
        dice(`${dove}, casella tolta subito: annunciate 2, scartate 2`, [[2], [[null], '']], [await s.apri(rete('ds'), false), await dopo(s)]);
    }
}

console.log('\n--- il riepilogo vero (calculateImportSummary) ---');
{
    const app = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8').replace(/\r\n/g, '\n');
    const taglia = (da, a) => { const i = app.indexOf(da), j = app.indexOf(a, i); if (i < 0 || j < 0) { console.log('NO  non trovato: ' + da); process.exit(1); } return app.slice(i, j + a.length); };
    const js = (await esbuild.transform([taglia('const makeBackupKeyer = ', '\n};\n'), taglia('    const percorsiSuDisco = ', '\n    };\n'), taglia('    const calculateImportSummary = (', '\n    };\n')].join('\n'), { loader: 'ts' })).code;
    const riepilogo = (s, d) => {
        let v = null;
        new Function('svuotamentoInCorsoRef', 'ripristinoInCorsoRef', 'makeFolderKeyer', 'setImportSummary', 'recuperoDellImport', 'localStorage', 'BACKUP_KEY_SEP', 'imagesRef', 'window',
            js + '\nconst salvaTxtRef = { current: { attivo: false, finiti: 0 } };\nreturn calculateImportSummary;')(
            { current: false }, { current: false }, S.makeFolderKeyer, (x) => { v = x; }, B.recuperoDellImport, s.app.memoria, B.BACKUP_KEY_SEP, s.app.refs.imagesRef, s.app.finestra,
        )(d.imgFiles, d.txtFiles, d.handle, d.folderOf, d.relPathOf, d.pathOf, d.cartellaRelOf);
        return v.summary.recupero ? v.summary.recupero.n : null;
    };
    const s = await crollata(UNO, DUE), ds = () => cartella('ds', DISCO), prima = riepilogo(s, ds());
    await apri(s, 'ds/10_a'); s.cestina(UNO);
    const nelCestino = riepilogo(s, ds()); s.cestina(UNO, false);
    dice('conta 2 foto, 1 con l\'altra nel cestino, e di nuovo 2', [2, 1, 2], [prima, nelCestino, riepilogo(s, ds())]);
}

console.log('\n--- sequenze casuali: aprire, taggare, cestinare, ripristinare, crollare ---');
{
    let seme = 2411;
    const caso = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 2 ** 32; };
    const uno = (l) => l[Math.floor(caso() * l.length)];
    const perse = [];
    for (let g = 0; g < 150; g++) {
        const s = creaSessioni(), attese = new Map(), fatto = [];
        const foto = (p) => s.app.images.find(i => i.file.percorso.slice(3).split('\\').join('/') === p);
        for (let k = 0, n = 0; k < 12; k++) {
            const r = caso(), p = uno(DISCO), i = foto(p);
            if (r < .35 || s.app.images.length === 0) { const q = uno(['ds', 'ds/10_a', 'ds/10_b']); await apri(s, q); fatto.push('apri ' + q); }
            else if (!i) continue;
            else if (r < .55 && !i.isTrashed && !attese.has(p)) { s.tagga([p], 't' + (++n)); fatto.push('tagga ' + p); }
            else if (r < .8) {
                // ITALIANO: ripresa e poi cestinata: le modifiche di una foto nel cestino non si copiano, come sempre.
                // ENGLISH: taken back and then trashed: the edits of a photo in the trash are not backed up, as always.
                if (!i.isTrashed && i.tags.includes(attese.get(p))) attese.delete(p);
                s.cestina(p, !i.isTrashed); fatto.push('cestino ' + p);
            }
            else if (r < .9) {
                for (const x of s.app.images) if (!x.isTrashed && x.tags.length > 0) attese.set(x.file.percorso.slice(3).split('\\').join('/'), x.tags[x.tags.length - 1]);
                s.crollo(); fatto.push('CROLLO');
            }
            // ITALIANO: ogni modifica rimasta da un crollo e' sulla foto o nella copia.  ENGLISH: every edit left by a crash is on the photo or in the backup.
            for (const [q, tag] of attese) {
                const f = foto(q);
                if (!(f && f.tags.includes(tag)) && !(s.app.backup() || '').includes(`"${tag}"`)) { perse.push(fatto.join(', ') + ': ' + q); k = 99; break; }
            }
        }
    }
    dice('nessuna modifica persa', [], perse.slice(0, 2));
}

process.exit(esito());

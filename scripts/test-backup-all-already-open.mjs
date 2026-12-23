/* ITALIANO: PROVA DEL RECUPERO DOPO UN CRASH QUANDO LE FOTO DELLA CARTELLA SONO TUTTE GIA' APERTE
   Crash con la cartella ds aperta (10_face e 20_body, 4 foto con un tag aggiunto e non salvato). Alla
   ripartenza l'utente apre 10_face, poi 20_body (il riepilogo non propone niente: l'impronta e' quella
   di ds), poi ds: il riepilogo dice «Foto con modifiche non salvate: 4» con la casella spuntata, ma
   «Importa» rispondeva solo «Foto gia' aperte, non aggiunte di nuovo: 4» e usciva PRIMA del recupero:
   nessuna foto riprendeva le modifiche, togliendo la spunta non si scartava niente, e ogni riapertura
   di ds annunciava di nuovo 4 foto. Lo stesso con le foto trascinate e poi la loro cartella aperta con
   «Carica cartella».
   Ora con la casella spuntata le voci tornano sulle foto gia' aperte (stessa regola di processImportData:
   ripresiSuFotoAperta) e l'avviso dice quante; con la casella tolta non torna niente; in tutti e due i
   casi la sorgente della cartella esce dal backup e non viene piu' annunciata. Se il numero giusto e'
   un altro, il riepilogo si riapre con quello (come per l'import con foto nuove).
   Casi vicini: la stessa cartella riaperta con le foto gia' nel suo lotto (nessun recupero da fare)
   dice solo «gia' aperte» come prima; le modifiche recuperate restano nel backup delle sottocartelle.
   Si eseguono i testi VERI di confermaImport e processImportData (scripts/import-harness.mjs) e le
   regole vere di src/utils/tagBackup.ts e src/utils/closeGuard.ts.
   Uso:  node scripts/test-backup-all-already-open.mjs   (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE RECOVERY AFTER A CRASH WHEN THE FOLDER'S PHOTOS ARE ALL ALREADY OPEN
   Crash with folder ds open (10_face and 20_body, 4 photos with an unsaved added tag). On restart the
   user opens 10_face, then 20_body (the summary offers nothing: the fingerprint is ds's), then ds: the
   summary says "Photos with unsaved changes: 4" with the box ticked, but "Import" only answered
   "Photos already open, not added again: 4" and left BEFORE the recovery: no photo took its edits back,
   unticking discarded nothing, and every reopening of ds announced 4 photos again. The same with the
   photos dropped and then their folder opened with "Load folder".
   Now with the box ticked the entries come back on the photos already open (same rule as
   processImportData: ripresiSuFotoAperta) and the notice says how many; with the box unticked nothing
   comes back; in both cases the folder's source leaves the backup and is no longer announced. When the
   right number is another, the summary reopens with it (as for the import with new photos).
   Neighbouring cases: the same folder reopened with the photos already in its own batch (nothing to
   recover) only says "already open" as before; the recovered edits stay in the subfolders' backup.
   The REAL texts of confermaImport and processImportData (scripts/import-harness.mjs) and the real
   rules of src/utils/tagBackup.ts and src/utils/closeGuard.ts are run. */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';
import { creaApp, t } from './import-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const B = await carica('src/utils/tagBackup.ts');
const C = await carica('src/utils/closeGuard.ts');
const S = await carica('src/utils/sidecarTags.ts');
const { dice, esito } = creaControlli();

const BS = '\\';
const memoria = (iniziale = null) => {
    let v = iniziale;
    return { getItem: (k) => (k === 'tagBackup' ? v : null), setItem: (k, x) => { if (k === 'tagBackup') v = String(x); }, removeItem: () => { v = null; }, get valore() { return v; } };
};
const maniglia = (disco, nome) => { const c = { disco, name: nome, getFileHandle() { } }; c.isSameEntry = async (o) => Boolean(o) && o.disco === c.disco; return c; };
const p = (...parti) => ['E:', ...parti].join(BS);
const foto = (nome, ...cartelle) => ({ name: nome, percorso: p(...cartelle, nome), size: 10, lastModified: 1000 });
const sotto = (nomeSotto, nomi) => {
    const h = maniglia('ds/' + nomeSotto, nomeSotto);
    const imgFiles = nomi.map(n => foto(n, 'ds', nomeSotto));
    return { imgFiles, txtFiles: [], handle: h, folderOf: new Map(imgFiles.map(f => [f, h])), relPathOf: new Map(imgFiles.map(f => [f, nomeSotto])),
        pathOf: new Map(imgFiles.map(f => [f, f.percorso])), cartellaRelOf: null };
};
const madre = () => {
    const h = maniglia('ds', 'ds'), h1 = maniglia('ds/10_face', '10_face'), h2 = maniglia('ds/20_body', '20_body');
    const a1 = foto('a1.png', 'ds', '10_face'), a2 = foto('a2.png', 'ds', '10_face'), b1 = foto('b1.png', 'ds', '20_body'), b2 = foto('b2.png', 'ds', '20_body');
    const tutte = [a1, a2, b1, b2];
    return { imgFiles: tutte, txtFiles: [], handle: h, folderOf: new Map([[a1, h1], [a2, h1], [b1, h2], [b2, h2]]),
        relPathOf: new Map([[a1, 'ds/10_face'], [a2, 'ds/10_face'], [b1, 'ds/20_body'], [b2, 'ds/20_body']]),
        pathOf: new Map(tutte.map(f => [f, f.percorso])), cartellaRelOf: null };
};
const cartellaF = () => {
    const h = maniglia('F', 'F');
    const imgFiles = ['a.png', 'b.png', 'c.png'].map(n => foto(n, 'F'));
    return { imgFiles, txtFiles: [], handle: h, folderOf: new Map(imgFiles.map(f => [f, h])), relPathOf: new Map(imgFiles.map(f => [f, 'F'])),
        pathOf: new Map(imgFiles.map(f => [f, f.percorso])), cartellaRelOf: null };
};
const sciolte = (nomi) => {
    const imgFiles = nomi.map(n => foto(n, 'F'));
    return { imgFiles, txtFiles: [], handle: null, folderOf: new Map(imgFiles.map(f => [f, S.cartellaImmagine(f.percorso)])), relPathOf: null, pathOf: null, cartellaRelOf: null };
};
// ITALIANO: il riepilogo che il programma mostrerebbe aprendo `d` con questo backup (calculateImportSummary).
// ENGLISH: the summary the program would show opening `d` with this backup (calculateImportSummary).
const riepilogoDi = (app, grezzo, d) => {
    const chiave = app.render(d).makeBackupKeyer;
    const cd = chiave(d.folderOf, d.relPathOf), fd = chiave(d.folderOf, null);
    return B.recuperoDellImport(grezzo, d.handle, d.imgFiles, d.imgFiles.flatMap(f => [cd(f), fd(f)]));
};
const conIlTag = (app) => app.images.filter(i => i.tags.includes('nuovo tag')).map(i => i.file.name).sort();
// ITALIANO: il backup lasciato da una sessione chiusa di colpo con `d` aperta e un tag aggiunto a tutte.
// ENGLISH: the backup left by a session that crashed with `d` open and a tag added to all of them.
const crash = async (d, cartellaCorrente) => {
    const st = memoria();
    const app1 = creaApp();
    await app1.conferma(d);
    C.scriviBackupSubito(st, app1.images.map(i => ({ ...i, tags: [...i.tags, 'nuovo tag'] })), [], cartellaCorrente, [], new Set());
    return st.valore.split('"lotto":"lotto').join('"lotto":"prima');
};
// ITALIANO: la scrittura del backup un secondo dopo, con i lotti di questa sessione.
// ENGLISH: the backup write one second later, with this session's batches.
const unSecondoDopo = (app) => {
    const st = memoria(app.backup());
    C.scriviBackupSubito(st, app.images, [], '', [], new Set());
    return st.valore;
};
const restituite = (n) => t.importRestoredFromBackup.replace('{n}', String(n));
const giaAperte = (n) => t.importAlreadyOpen.replace('{n}', String(n));

console.log('\n--- caso A: crash con ds; alla ripartenza 10_face, 20_body, poi ds con la casella spuntata ---');
{
    const grezzo = await crash(madre(), 'ds');
    const app = creaApp({ backup: grezzo });
    await app.conferma(sotto('10_face', ['a1.png', 'a2.png']), true);
    await app.conferma(sotto('20_body', ['b1.png', 'b2.png']), true);
    dice('premessa: 4 foto aperte, nessuna con il tag del backup', [4, []], [app.images.length, conIlTag(app)]);
    dice('premessa: aprendo ds il riepilogo annuncia 4 foto', 4, (riepilogoDi(app, app.backup(), madre()) || {}).n);
    app.riepilogoRiaperto = null;
    await app.conferma(madre(), true);
    dice('«Importa»: le quattro foto riprendono il tag del backup', ['a1.png', 'a2.png', 'b1.png', 'b2.png'], conIlTag(app));
    dice('...nessuna foto entra una seconda volta', 4, app.images.length);
    dice('...il riepilogo non si riapre', null, app.riepilogoRiaperto);
    dice('...l\'avviso dice le foto recuperate e quelle gia\' aperte', [restituite(4) + ' · ' + giaAperte(4), 'success'], app.ultimo());
    const dopo = unSecondoDopo(app);
    dice('un secondo dopo, riaprendo ds il riepilogo non annuncia piu\' niente', null, riepilogoDi(app, dopo, madre()));
    dice('...e le modifiche recuperate restano nel backup (10_face e 20_body)', [2, 2],
        [(riepilogoDi(app, dopo, sotto('10_face', ['a1.png', 'a2.png'])) || {}).n, (riepilogoDi(app, dopo, sotto('20_body', ['b1.png', 'b2.png'])) || {}).n]);
    const n = app.notifiche.length;
    await app.conferma(madre(), true);
    dice('ds aperta ancora: solo «gia\' aperte», niente cambia', [[giaAperte(4), 'info'], ['a1.png', 'a2.png', 'b1.png', 'b2.png'], 1],
        [app.ultimo(), conIlTag(app), app.notifiche.length - n]);
}

console.log('\n--- caso B: crash con F; alla ripartenza le 3 foto trascinate, poi «Carica cartella» F ---');
{
    const grezzo = await crash(cartellaF(), 'F');
    const app = creaApp({ backup: grezzo });
    await app.conferma(sciolte(['a.png', 'b.png', 'c.png']), true);
    dice('premessa: aprendo F il riepilogo annuncia 3 foto', 3, (riepilogoDi(app, app.backup(), cartellaF()) || {}).n);
    await app.conferma(cartellaF(), true);
    dice('«Importa»: le tre foto riprendono il tag del backup', ['a.png', 'b.png', 'c.png'], conIlTag(app));
    dice('...con l\'avviso giusto', [restituite(3) + ' · ' + giaAperte(3), 'success'], app.ultimo());
    dice('...e la sorgente di F non si annuncia piu\'', null, riepilogoDi(app, unSecondoDopo(app), cartellaF()));
}

console.log('\n--- caso C: casella tolta («queste modifiche vengono scartate») ---');
{
    const grezzo = await crash(madre(), 'ds');
    const app = creaApp({ backup: grezzo });
    await app.conferma(sotto('10_face', ['a1.png', 'a2.png']), true);
    await app.conferma(sotto('20_body', ['b1.png', 'b2.png']), true);
    await app.conferma(madre(), false);
    dice('nessuna foto riprende il tag', [], conIlTag(app));
    dice('...l\'avviso dice solo «gia\' aperte»', [giaAperte(4), 'info'], app.ultimo());
    dice('...e le modifiche sono davvero scartate: ds non le annuncia piu\'', null, riepilogoDi(app, app.backup(), madre()));
}

console.log('\n--- caso D: una foto con una modifica sua: il riepilogo si riapre con il numero giusto ---');
{
    const grezzo = await crash(madre(), 'ds');
    const app = creaApp({ backup: grezzo });
    await app.conferma(sotto('10_face', ['a1.png', 'a2.png']), true);
    await app.conferma(sotto('20_body', ['b1.png', 'b2.png']), true);
    app.images = app.images.map(i => (i.file.name === 'b2.png' ? { ...i, tags: ['mio'] } : i));
    app.refs.imagesRef.current = app.images;
    app.riepilogoRiaperto = null;
    await app.conferma(madre(), true);
    dice('il riepilogo si riapre con 3 foto e niente e\' cambiato', [3, []], [app.riepilogoRiaperto && app.riepilogoRiaperto.summary.recupero && app.riepilogoRiaperto.summary.recupero.n, conIlTag(app)]);
    if (app.riepilogoRiaperto) await app.render(madre(), app.riepilogoRiaperto.summary).confermaImport(true);
    dice('«Importa» sul riepilogo riaperto: tornano le altre tre, b2 tiene la sua modifica', [['a1.png', 'a2.png', 'b1.png'], ['mio']],
        [conIlTag(app), app.images.find(i => i.file.name === 'b2.png').tags]);
    dice('...con l\'avviso giusto', [restituite(3) + ' · ' + giaAperte(4), 'success'], app.ultimo());
}

console.log('\n--- caso E (vicino): ds riaperta con le foto gia\' nel suo lotto, con modifiche non salvate ---');
{
    const app = creaApp();
    await app.conferma(madre(), true);
    app.images = app.images.map(i => ({ ...i, tags: [...i.tags, 'mio'] }));
    app.refs.imagesRef.current = app.images;
    const st = memoria();
    C.scriviBackupSubito(st, app.images, [], 'ds', [], new Set());
    const app2 = creaApp({ iniziali: app.images, backup: st.valore });
    app2.riepilogoRiaperto = null;
    await app2.conferma(madre(), true);
    dice('solo «gia\' aperte», nessun riepilogo riaperto, niente cambia', [[giaAperte(4), 'info'], null, 4],
        [app2.ultimo(), app2.riepilogoRiaperto, app2.images.filter(i => i.tags.includes('mio')).length]);
    dice('...e il backup delle modifiche di questa sessione resta', st.valore, app2.backup());
}

// ITALIANO: la sorgente trovata e' il backup VIVO di questa sessione (il suo lotto e' quello di foto in memoria):
//           non e' un recupero. Prima, togliendo la spunta, la sorgente usciva dal localStorage e la modifica
//           non salvata di b.png non era piu' nel backup finche' l'utente non cambiava di nuovo qualcosa.
// ENGLISH: the source found is THIS session's LIVE backup (its batch is the one of photos in memory): it is not
//          a recovery. Unticking used to take the source out of localStorage, and b.png's unsaved edit was no
//          longer in the backup until the user changed something again.
console.log('\n--- caso R1: stessa sessione, a.png sciolta poi la cartella F, modifiche su a e b, F riaperta ---');
for (const spunta of [false, true]) {
    const app1 = creaApp();
    await app1.conferma(sciolte(['a.png']), true);
    await app1.conferma(cartellaF(), true);
    const lotti = new Set(app1.images.map(i => i.lottoImport));
    dice('(spunta ' + spunta + ') premessa: a.png in un lotto, b e c in un altro', 2, lotti.size);
    const modificate = app1.images.map(i => (i.file.name === 'a.png' || i.file.name === 'b.png') ? { ...i, tags: [...i.tags, 'mio'] } : i);
    const st = memoria();
    C.scriviBackupSubito(st, modificate, [], 'F', [], new Set());
    const app2 = creaApp({ iniziali: modificate, backup: st.valore });
    dice('(spunta ' + spunta + ') premessa: la sorgente viva di F contiene la modifica di b.png', true,
        JSON.parse(st.valore).sources.some(s => s.lotto && lotti.has(s.lotto) && Object.keys(s.data).includes('F' + B.BACKUP_KEY_SEP + 'b.png')));
    app2.riepilogoRiaperto = null;
    await app2.conferma(cartellaF(), spunta);
    dice('(spunta ' + spunta + ') «Importa»: solo «gia\' aperte», nessun riepilogo riaperto', [[giaAperte(3), 'info'], null], [app2.ultimo(), app2.riepilogoRiaperto]);
    dice('(spunta ' + spunta + ') ...il backup resta identico a prima', st.valore, app2.backup());
    dice('(spunta ' + spunta + ') ...e le foto tengono le loro modifiche', ['a.png', 'b.png'], app2.images.filter(i => i.tags.includes('mio')).map(i => i.file.name).sort());
}

// ITALIANO: il recupero annunciato non si applica a nessuna foto (hanno tutte modifiche loro): la sorgente esce
//           comunque dal backup e si dice solo «gia' aperte». Prima il riepilogo si riapriva senza la casella,
//           la sorgente restava e ogni riapertura di ds annunciava di nuovo le stesse 4 foto, senza modo di scartarle.
// ENGLISH: the announced recovery applies to no photo (they all have edits of their own): the source leaves the
//          backup anyway and only "already open" is said. The summary used to reopen without the checkbox, the
//          source stayed and every reopening of ds announced the same 4 photos again, with no way to discard them.
console.log('\n--- caso R2: crash con ds; alla ripartenza 10_face e 20_body rifatte a mano; poi ds ---');
{
    const grezzo = await crash(madre(), 'ds');
    const app = creaApp({ backup: grezzo });
    await app.conferma(sotto('10_face', ['a1.png', 'a2.png']), true);
    await app.conferma(sotto('20_body', ['b1.png', 'b2.png']), true);
    app.images = app.images.map(i => ({ ...i, tags: [...i.tags, 'mio'] }));
    app.refs.imagesRef.current = app.images;
    const dopo = unSecondoDopo(app);
    dice('premessa: un secondo dopo, aprendo ds il riepilogo annuncia 4 foto', 4, (riepilogoDi(app, dopo, madre()) || {}).n);
    const app2 = creaApp({ iniziali: app.images, backup: dopo });
    app2.riepilogoRiaperto = null;
    await app2.conferma(madre(), true);
    dice('«Importa»: il riepilogo non si riapre senza casella', null, app2.riepilogoRiaperto);
    dice('...l\'avviso dice solo «gia\' aperte», le foto tengono le loro modifiche', [[giaAperte(4), 'info'], 4, []],
        [app2.ultimo(), app2.images.filter(i => i.tags.includes('mio')).length, conIlTag(app2)]);
    dice('...e riaprendo ds il riepilogo non annuncia piu\' niente', null, riepilogoDi(app2, app2.backup(), madre()));
    dice('...nemmeno dopo la scrittura del backup un secondo dopo', null, riepilogoDi(app2, unSecondoDopo(app2), madre()));
    dice('...e le modifiche fatte a mano restano nel backup (10_face e 20_body)', [2, 2],
        [(riepilogoDi(app2, app2.backup(), sotto('10_face', ['a1.png', 'a2.png'])) || {}).n, (riepilogoDi(app2, app2.backup(), sotto('20_body', ['b1.png', 'b2.png'])) || {}).n]);
}

// ITALIANO: il riepilogo VERO (calculateImportSummary di src/App.tsx con makeBackupKeyer), come in
//           test-backup-ask.mjs, con le foto in memoria dell'app finta (imagesRef). Il riepilogo di
//           app.conferma (import-harness) non toglie il backup vivo: cosi' il caso R1 prova anche la
//           guardia di confermaImport, per un riepilogo calcolato prima.
// ENGLISH: the REAL summary (src/App.tsx's calculateImportSummary with makeBackupKeyer), as in
//          test-backup-ask.mjs, with the fake app's photos in memory (imagesRef). app.conferma's summary
//          (import-harness) does not drop the live backup: so case R1 also tests confermaImport's guard,
//          for a summary computed earlier.
const sorgenteApp = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
const ritagliaApp = (intestazione, chiusura) => {
    const inizio = sorgenteApp.indexOf(intestazione);
    chiusura.lastIndex = Math.max(inizio, 0);
    const fine = inizio < 0 ? null : chiusura.exec(sorgenteApp);
    if (!fine) { console.log('NO  non trovato in src/App.tsx: ' + intestazione.trim()); process.exit(1); }
    return sorgenteApp.slice(inizio, fine.index + fine[0].length);
};
const codiceRiepilogo = (await esbuild.transform(ritagliaApp('const makeBackupKeyer = ', /\r?\n\};\r?\n/g) + '\n' +
    ritagliaApp('    const calculateImportSummary = (', /\r?\n    \};\r?\n/g), { loader: 'ts' })).code;
const riepilogoVero = (app, grezzo, d) => {
    let stato = null;
    new Function('svuotamentoInCorsoRef', 'ripristinoInCorsoRef', 'makeFolderKeyer', 'setImportSummary', 'recuperoDellImport', 'localStorage', 'BACKUP_KEY_SEP', 'imagesRef', codiceRiepilogo + '\nconst salvaTxtRef = { current: { attivo: false, finiti: 0 } };\nreturn calculateImportSummary;')(
        { current: false }, { current: false }, S.makeFolderKeyer, (v) => { stato = v; }, B.recuperoDellImport, { getItem: (k) => (k === 'tagBackup' ? grezzo : null) }, B.BACKUP_KEY_SEP, app.refs.imagesRef,
    )(d.imgFiles, d.txtFiles, d.handle, d.folderOf, d.relPathOf, d.pathOf, d.cartellaRelOf);
    return stato && stato.summary ? stato.summary : null;
};
// ITALIANO: le foto di 20_body ancora in arrivo: il loro import e' in corso (importInCorsoRef), non sono
//           ancora in galleria e non hanno un id.
// ENGLISH: 20_body's photos still on their way: their import is running (importInCorsoRef), they are not
//          in the gallery yet and have no id.
const inArrivo = (app) => {
    const d = sotto('20_body', ['b1.png', 'b2.png']);
    app.refs.importInCorsoRef.current = [{ progetto: 0, foto: d.imgFiles.map(f => ({ percorso: f.percorso, nome: f.name, cartella: d.handle,
        dimensione: f.size, modificata: f.lastModified, lotto: '', cartellaImport: '20_body' })) }];
};
// ITALIANO: l'import di 20_body finisce, il backup si riscrive un secondo dopo, poi si riapre ds.
// ENGLISH: 20_body's import ends, the backup is rewritten one second later, then ds is reopened.
const finisceEPoiDs = async (app) => {
    app.refs.importInCorsoRef.current = [];
    await app.conferma(sotto('20_body', ['b1.png', 'b2.png']), true);
    const app3 = creaApp({ iniziali: app.images, backup: unSecondoDopo(app) });
    const annunciate = (riepilogoDi(app3, app3.backup(), madre()) || {}).n;
    app3.riepilogoRiaperto = null;
    await app3.conferma(madre(), true);
    if (app3.riepilogoRiaperto) await app3.render(madre(), app3.riepilogoRiaperto.summary).confermaImport(true);
    return { app3, annunciate };
};

// ITALIANO: ds aperta mentre 20_body si sta ancora importando: le foto di 20_body contano come «gia' aperte»
//           ma senza id, e non si considerano. Prima la sorgente di ds usciva intera dal backup, con dentro le
//           modifiche non salvate di b1 e b2: finito l'import di 20_body, riaprendo ds non tornava niente.
//           Ora escono solo le voci delle foto considerate (a1 e a2); quelle di b1 e b2 restano recuperabili.
// ENGLISH: ds opened while 20_body is still being imported: 20_body's photos count as "already open" but
//          with no id, and are not considered. ds's source used to leave the backup whole, with b1's and b2's
//          unsaved edits in it: once 20_body's import ended, reopening ds brought nothing back. Now only the
//          considered photos' entries (a1 and a2) leave; b1's and b2's stay recoverable.
console.log('\n--- caso P1: crash con ds; 10_face rifatta a mano; ds aperta mentre 20_body si importa ancora ---');
{
    const grezzo = await crash(madre(), 'ds');
    const app = creaApp({ backup: grezzo });
    await app.conferma(sotto('10_face', ['a1.png', 'a2.png']), true);
    app.images = app.images.map(i => ({ ...i, tags: [...i.tags, 'mio'] }));
    app.refs.imagesRef.current = app.images;
    const app2 = creaApp({ iniziali: app.images, backup: unSecondoDopo(app) });
    inArrivo(app2);
    dice('premessa: aprendo ds il riepilogo annuncia 4 foto', 4, (riepilogoDi(app2, app2.backup(), madre()) || {}).n);
    app2.riepilogoRiaperto = null;
    await app2.conferma(madre(), true);
    dice('«Importa»: solo «gia\' aperte», nessun riepilogo riaperto, 10_face tiene le sue modifiche', [[giaAperte(4), 'info'], null, []],
        [app2.ultimo(), app2.riepilogoRiaperto, conIlTag(app2)]);
    dice('...le modifiche di b1 e b2 restano nel backup: ds annuncia ancora 2 foto', 2, (riepilogoDi(app2, app2.backup(), madre()) || {}).n);
    const { app3, annunciate } = await finisceEPoiDs(app2);
    dice('finito l\'import di 20_body, riaprendo ds il riepilogo annuncia 2 foto', 2, annunciate);
    dice('...«Importa» rimette b1 e b2, a1 e a2 tengono le loro modifiche', [['b1.png', 'b2.png'], [restituite(2) + ' · ' + giaAperte(4), 'success'], ['a1.png', 'a2.png']],
        [conIlTag(app3), app3.ultimo(), app3.images.filter(i => i.tags.includes('mio')).map(i => i.file.name).sort()]);
    dice('...e poi ds non annuncia piu\' niente', null, riepilogoDi(app3, app3.backup(), madre()));
}

// ITALIANO: come P1 ma 10_face senza modifiche sue: il riepilogo si riapre con 2, «Importa» rimette a1 e a2.
//           Prima toglieva la sorgente intera, con dentro anche b1 e b2.
// ENGLISH: as P1 but 10_face with no edits of its own: the summary reopens with 2, "Import" puts a1 and a2
//          back. It used to remove the whole source, b1 and b2 included.
console.log('\n--- caso P2: come P1, ma 10_face senza modifiche sue ---');
{
    const grezzo = await crash(madre(), 'ds');
    const app = creaApp({ backup: grezzo });
    await app.conferma(sotto('10_face', ['a1.png', 'a2.png']), true);
    const app2 = creaApp({ iniziali: app.images, backup: unSecondoDopo(app) });
    inArrivo(app2);
    app2.riepilogoRiaperto = null;
    await app2.conferma(madre(), true);
    dice('il riepilogo si riapre con 2 foto', 2, app2.riepilogoRiaperto && app2.riepilogoRiaperto.summary.recupero && app2.riepilogoRiaperto.summary.recupero.n);
    if (app2.riepilogoRiaperto) await app2.render(madre(), app2.riepilogoRiaperto.summary).confermaImport(true);
    dice('«Importa» sul riepilogo riaperto: tornano a1 e a2', [['a1.png', 'a2.png'], [restituite(2) + ' · ' + giaAperte(4), 'success']], [conIlTag(app2), app2.ultimo()]);
    dice('...le modifiche di b1 e b2 restano nel backup: ds annuncia ancora 2 foto', 2, (riepilogoDi(app2, app2.backup(), madre()) || {}).n);
    const { app3, annunciate } = await finisceEPoiDs(app2);
    dice('finito l\'import di 20_body, riaprendo ds il riepilogo annuncia 2 foto', 2, annunciate);
    dice('...«Importa» rimette b1 e b2 (a1 e a2 le avevano gia\')', [['a1.png', 'a2.png', 'b1.png', 'b2.png'], [restituite(2) + ' · ' + giaAperte(4), 'success']],
        [conIlTag(app3), app3.ultimo()]);
}
// ITALIANO: con la casella tolta si scarta quello che il riepilogo ha annunciato (4 foto, anche b1 e b2): la
//           sorgente esce intera, come nel caso C.
// ENGLISH: with the box unticked what the summary announced is discarded (4 photos, b1 and b2 too): the source
//          leaves whole, as in case C.
console.log('\n--- caso P2b: come P2, ma con la casella tolta ---');
{
    const grezzo = await crash(madre(), 'ds');
    const app = creaApp({ backup: grezzo });
    await app.conferma(sotto('10_face', ['a1.png', 'a2.png']), true);
    const app2 = creaApp({ iniziali: app.images, backup: unSecondoDopo(app) });
    inArrivo(app2);
    await app2.conferma(madre(), false);
    dice('niente torna, solo «gia\' aperte», e ds non annuncia piu\' niente', [[], [giaAperte(4), 'info'], null],
        [conIlTag(app2), app2.ultimo(), riepilogoDi(app2, app2.backup(), madre())]);
}

// ITALIANO: il riepilogo VERO non propone il recupero del backup vivo di questa sessione (la sorgente scritta da
//           un lotto ancora in memoria), con la stessa regola di confermaImport. Prima mostrava la casella
//           «Recupera...» e diceva che senza la spunta le modifiche venivano scartate: falso in tutte e due le
//           direzioni, perche' «Importa» non recupera e non scarta niente.
// ENGLISH: the REAL summary does not offer to recover this session's live backup (the source written by a batch
//          still in memory), with the same rule as confermaImport. It used to show the "Recover..." box and say
//          that unticked the edits were discarded: false both ways, since "Import" recovers and discards nothing.
console.log('\n--- caso P3: stessa sessione, a.png sciolta poi la cartella F, modifiche su a e b: il riepilogo di F ---');
{
    const app1 = creaApp();
    await app1.conferma(sciolte(['a.png']), true);
    await app1.conferma(cartellaF(), true);
    const modificate = app1.images.map(i => (i.file.name === 'a.png' || i.file.name === 'b.png') ? { ...i, tags: [...i.tags, 'mio'] } : i);
    const st = memoria();
    C.scriviBackupSubito(st, modificate, [], 'F', [], new Set());
    const app2 = creaApp({ iniziali: modificate, backup: st.valore });
    const r = riepilogoVero(app2, st.valore, cartellaF());
    dice('il riepilogo di F non ha la casella del recupero', [true, null], [r !== null, r && r.recupero]);
    for (const spunta of [false, true]) {
        const app3 = creaApp({ iniziali: modificate, backup: st.valore });
        app3.riepilogoRiaperto = null;
        await app3.render(cartellaF(), r).confermaImport(spunta);
        dice('(spunta ' + spunta + ') «Importa»: solo «gia\' aperte», backup identico, nessun riepilogo riaperto', [[giaAperte(3), 'info'], st.valore, null],
            [app3.ultimo(), app3.backup(), app3.riepilogoRiaperto]);
    }
}
console.log('\n--- caso P3b: F aperta intera, una modifica non salvata su b.png, F riaperta ---');
{
    const app1 = creaApp();
    await app1.conferma(cartellaF(), true);
    const modificate = app1.images.map(i => (i.file.name === 'b.png') ? { ...i, tags: [...i.tags, 'mio'] } : i);
    const st = memoria();
    C.scriviBackupSubito(st, modificate, [], 'F', [], new Set());
    const app2 = creaApp({ iniziali: modificate, backup: st.valore });
    const r = riepilogoVero(app2, st.valore, cartellaF());
    dice('il riepilogo di F non ha la casella del recupero', [true, null], [r !== null, r && r.recupero]);
    app2.riepilogoRiaperto = null;
    await app2.render(cartellaF(), r).confermaImport(true);
    dice('«Importa»: solo «gia\' aperte», backup identico', [[giaAperte(3), 'info'], st.valore], [app2.ultimo(), app2.backup()]);
    // ITALIANO: controprova: lo stesso backup dopo un crash (lotto di una sessione precedente, nessuna foto in
    //           memoria) si annuncia ancora: la regola non tocca il recupero vero.
    // ENGLISH: counter-check: the same backup after a crash (batch of an earlier session, no photo in memory) is
    //          still announced: the rule does not touch the real recovery.
    const dopoCrash = st.valore.split('"lotto":"lotto').join('"lotto":"prima');
    dice('controprova: dopo un crash lo stesso backup si annuncia ancora (1 foto)', 1, ((riepilogoVero(creaApp({ backup: dopoCrash }), dopoCrash, cartellaF()) || {}).recupero || {}).n);
}

process.exit(esito());

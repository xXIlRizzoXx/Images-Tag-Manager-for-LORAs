/* ITALIANO: PROVA: IL BACKUP ANTI-CRASH SI APPLICA SOLO SE L'UTENTE LO VUOLE
   Riaprendo una cartella con modifiche non salvate rimaste da una sessione interrotta, il backup
   anti-crash si applicava senza chiedere niente: l'utente scopriva dopo, da un avviso, che delle foto
   avevano tag diversi dal .txt. Ora il riepilogo dell'importazione lo dice prima (quante foto, di
   quando) con una casella "Recupera dalla copia di sicurezza locale...", spuntata di serie: con la
   spunta le modifiche tornano come prima, senza spunta l'import prende i .txt cosi' come sono.
   Si eseguono calculateImportSummary, confermaImport e processImportData VERI di src/App.tsx (vedi
   import-harness.mjs), con un localStorage finto.
   Uso:  node scripts/test-backup-ask.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST: THE CRASH BACKUP IS APPLIED ONLY WHEN THE USER WANTS IT
   Reopening a folder with unsaved edits left from an interrupted session, the crash backup was applied
   without asking: the user found out afterwards, from a notice, that some photos had tags different
   from the .txt. Now the import summary says it first (how many photos, from when) with a "Recover
   this folder's unsaved changes from the local backup" checkbox, ticked by default: ticked the edits
   come back as before, unticked the import takes the .txt files as they are.
   The REAL calculateImportSummary, confermaImport and processImportData of src/App.tsx run (see
   import-harness.mjs), with a fake localStorage.
   Usage:  node scripts/test-backup-ask.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { creaApp, cartella, riepilogo } from './import-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const B = await carica('src/utils/tagBackup.ts');
const S = await carica('src/utils/sidecarTags.ts');
const { dice, esito } = creaControlli();
const NOMI = ['a.png', 'b.png', 'c.png'];

// ITALIANO: la sessione interrotta: si apre la cartella, si aggiunge un tag a b.png, e il backup si scrive.
// ENGLISH: the interrupted session: the folder is opened, a tag is added to b.png, and the backup is written.
const h = cartella('disco1', 'ds');
const prima = creaApp();
await prima.conferma(riepilogo(h, NOMI));
const modificate = prima.images.map(i => i.file.name === 'b.png' ? { ...i, tags: [...i.tags, 'nuovo'] } : i);
const costruito = B.costruisciBackup(modificate, [], 'ds');
const backup = costruito ? JSON.stringify({ ts: Date.UTC(2026, 9, 18, 10, 30), ...costruito }) : null;
dice('premessa: il backup della sessione interrotta esiste', true, backup !== null);

console.log('\n--- il riepilogo dice prima che c\'e\' qualcosa da recuperare ---');
const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
const inizio = sorgente.indexOf('    const calculateImportSummary = (');
const fine = /\r?\n    \};\r?\n/g; fine.lastIndex = inizio;
const corpo = fine.exec(sorgente);
if (inizio < 0 || !corpo) { console.log('NO  calculateImportSummary non trovata'); process.exit(1); }
// ITALIANO: con la chiave di backup vera (makeBackupKeyer di App.tsx): il riepilogo conta solo le voci di queste foto.
// ENGLISH: with the real backup key (App.tsx's makeBackupKeyer): the summary counts only these photos' entries.
const iChiave = sorgente.indexOf('const makeBackupKeyer = ');
const fineChiave = /\r?\n\};\r?\n/g; fineChiave.lastIndex = Math.max(iChiave, 0);
const corpoChiave = iChiave < 0 ? null : fineChiave.exec(sorgente);
if (!corpoChiave) { console.log('NO  makeBackupKeyer non trovata'); process.exit(1); }
const codice = (await esbuild.transform(sorgente.slice(iChiave, corpoChiave.index + corpoChiave[0].length) + '\n' +
    sorgente.slice(inizio, corpo.index + corpo[0].length), { loader: 'ts' })).code;
const riepilogoCon = (salvato, d) => {
    let stato = null;
    // ITALIANO: nessuna foto in memoria (imagesRef): il backup trovato non e' quello vivo di questa sessione.
    // ENGLISH: no photo in memory (imagesRef): the backup found is not this session's live one.
    new Function('svuotamentoInCorsoRef', 'ripristinoInCorsoRef', 'makeFolderKeyer', 'setImportSummary', 'recuperoDellImport', 'localStorage', 'BACKUP_KEY_SEP', 'imagesRef', codice + '\nconst salvaTxtRef = { current: { attivo: false, finiti: 0 } };\nreturn calculateImportSummary;')(
        { current: false }, { current: false }, S.makeFolderKeyer, (v) => { stato = v; }, B.recuperoDellImport, { getItem: (k) => (k === 'tagBackup' ? salvato : null) }, B.BACKUP_KEY_SEP, { current: [] },
    )(d.imgFiles, d.txtFiles, d.handle, d.folderOf, d.relPathOf, d.pathOf, d.cartellaRelOf);
    return stato && stato.summary;
};
// ITALIANO: la data e' quella della sorgente di questa cartella (visto), non quella generale del backup.
// ENGLISH: the date is this folder's source one (visto), not the backup's overall one.
const vistoDs = JSON.parse(backup).sources[0].visto;
dice('con un backup per questa cartella il riepilogo lo annuncia (foto e data della sua sorgente)', { n: 1, ts: vistoDs },
    (riepilogoCon(backup, riepilogo(h, NOMI)) || {}).recupero || null);
{
    // ITALIANO: un'altra cartella scritta dopo rinnova la data generale, non quella di "ds".
    // ENGLISH: another folder written later renews the overall date, not "ds"'s one.
    const dati = JSON.parse(backup);
    const conAltra = JSON.stringify({ ...dati, ts: Date.UTC(2026, 9, 25), sources: [...dati.sources, { signature: B.folderSignature('mario', ['m.png']), data: { x: { tags: ['t'] } }, visto: Date.UTC(2026, 9, 25) }] });
    dice('...anche dopo che un\'altra cartella ha riscritto il backup', vistoDs, ((riepilogoCon(conAltra, riepilogo(h, NOMI)) || {}).recupero || {}).ts);
}
dice('senza backup niente casella', null, (riepilogoCon(null, riepilogo(h, NOMI)) || {}).recupero || null);
dice('backup di un\'altra cartella (impronta diversa): niente casella', null, (riepilogoCon(backup, riepilogo(cartella('disco2', 'altra'), NOMI)) || {}).recupero || null);

console.log('\n--- la finestra del riepilogo mostra la casella ---');
{
    // ITALIANO: react-dom/server usa require: il pacchetto va in un file .cjs temporaneo, poi si toglie.
    // ENGLISH: react-dom/server uses require: the bundle goes to a temporary .cjs file, removed afterwards.
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'itm-backup-ask-'));
    const uscita = path.join(temp, 'finestra.cjs');
    await esbuild.build({ stdin: { contents: "export { ImportSummaryDialog } from './src/components/ui.tsx'; export { renderToStaticMarkup } from 'react-dom/server'; export { createElement } from 'react'; export { translations } from './src/constants.ts';", resolveDir: radice, loader: 'ts' },
        bundle: true, format: 'cjs', platform: 'node', outfile: uscita, logLevel: 'silent', jsx: 'automatic' });
    const M = createRequire(import.meta.url)(uscita);
    fs.rmSync(temp, { recursive: true, force: true });
    const t = M.translations.it;
    const html = (recupero) => M.renderToStaticMarkup(M.createElement(M.ImportSummaryDialog, { isOpen: true, t, lang: 'it', isDarkMode: true, onConfirm() { }, onCancel() { },
        summary: { imagesCount: 3, textFilesCount: 0, imagesWithText: 0, imagesWithoutText: 3, recupero } }));
    const con = html({ n: 1, ts: Date.UTC(2026, 9, 18, 10, 30) });
    dice('con qualcosa da recuperare: la casella c\'e\' ed e\' spuntata', [true, true], [con.includes(t.importRecoverBackup.replace(/'/g, '&#x27;')), /type="checkbox"[^>]*checked/.test(con)]);
    dice('...con il numero di foto e la data', [true, true], [con.includes(t.importRecoverBackupPhotos.replace('{n}', '1')), con.includes(t.importRecoverBackupDate.split('{data}')[0])]);
    dice('senza niente da recuperare: nessuna casella', false, html(null).includes('type="checkbox"'));
}

console.log('\n--- "Importa" con la casella spuntata: le modifiche tornano (come prima) ---');
{
    const app = creaApp({ backup });
    await app.conferma(riepilogo(h, NOMI), true);
    dice('b.png torna con il tag non salvato', ['nuovo'], (app.images.find(i => i.file.name === 'b.png') || {}).tags);
    dice('l\'avviso conta la foto recuperata', true, app.notifiche.some(([m]) => String(m).includes('1')));
}
console.log('\n--- "Importa" senza spunta: si prendono i .txt cosi\' come sono ---');
{
    const app = creaApp({ backup });
    await app.conferma(riepilogo(h, NOMI), false);
    dice('b.png resta come sul disco', [], (app.images.find(i => i.file.name === 'b.png') || {}).tags);
    dice('nessuna foto da salvare', [], app.images.filter(i => JSON.stringify(i.tags) !== JSON.stringify(i.originalTags)).map(i => i.file.name));
}
console.log('\n--- foto gia\' aperte: l\'impronta dell\'import puo\' trovare un backup che il riepilogo non aveva annunciato ---');
{
    // ITALIANO: crash con "ds" = a, b, c, d (b modificata). Nella sessione nuova d.png e' gia' aperta da sola:
    //           il riepilogo (tutte e quattro) non trova il backup, l'import (a, b, c) si'. Prima lo applicava
    //           senza chiedere; ora il riepilogo si riapre con la casella.
    // ENGLISH: crash with "ds" = a, b, c, d (b edited). In the new session d.png is already open on its own:
    //          the summary (all four) does not find the backup, the import (a, b, c) does. It used to apply it
    //          without asking; now the summary reopens with the checkbox.
    const h2 = cartella('disco3', 'ds');
    const tre = ['a.png', 'b.png', 'c.png'];
    const prima2 = creaApp();
    await prima2.conferma(riepilogo(h2, tre));
    const salvato = JSON.stringify({ ts: 1, ...B.costruisciBackup(prima2.images.map(i => i.file.name === 'b.png' ? { ...i, tags: [...i.tags, 'nuovo'] } : i), [], 'ds') });
    const sciolta = { id: 'gia', file: { name: 'd.png', percorso: 'E:\\ds\\d.png', size: 10, lastModified: 1000 }, tags: [], originalTags: [], isTrashed: false, dirHandle: null, lottoImport: 'L0', cartellaImport: '' };
    const app = creaApp({ backup: salvato, iniziali: [sciolta] });
    const d = riepilogo(h2, [...tre, 'd.png']);
    let riaperto = null;
    const fab = app.render(d, { recupero: B.recuperoDellImport(salvato, d.handle, d.imgFiles) });
    dice('premessa: il riepilogo su tutte e quattro non annuncia niente', null, B.recuperoDellImport(salvato, d.handle, d.imgFiles));
    void fab; void riaperto;
    await app.conferma(d);
    dice('b.png NON prende il backup senza che l\'utente l\'abbia visto', [], (app.images.find(i => i.file.name === 'b.png') || {}).tags || []);
    // ITALIANO: d.png e' della cartella ma in un altro lotto: ora conta nell'impronta delle foto nuove (vedi
    //           nomiImpronta in confermaImport), che e' quella del riepilogo (tutte e quattro). Come
    //           riaprendo la cartella normalmente, il backup di tre foto non combacia: niente da chiedere.
    // ENGLISH: d.png belongs to the folder but to another batch: it now counts in the new photos'
    //          fingerprint (see nomiImpronta in confermaImport), which is the summary's (all four). As when
    //          reopening the folder normally, the three-photo backup does not match: nothing to ask.
    dice('le foto nuove hanno l\'impronta del riepilogo: il riepilogo non si riapre', undefined, ((app.riepilogoRiaperto || {}).summary || {}).recupero?.n);
}
{
    // ITALIANO: la cartella riaperta con una foto in piu' (c.png) entra nel lotto di quelle gia' aperte: l'impronta
    //           dell'import e' quella della sola c.png e trova il backup di quando la cartella aveva solo c.png,
    //           che il riepilogo (tutte e tre) non annunciava: il riepilogo si riapre con la casella.
    // ENGLISH: the folder reopened with one more photo (c.png) joins the batch of those already open: the import's
    //          fingerprint is c.png's alone and finds the backup from when the folder held only c.png, which the
    //          summary (all three) did not announce: the summary reopens with the checkbox.
    const h3 = cartella('disco4', 'ds');
    const prima3 = creaApp();
    await prima3.conferma(riepilogo(h3, ['c.png']));
    // ITALIANO: il lotto della sessione vecchia ha un altro nome, come gli id casuali del programma: con lo stesso
    //           la sorgente sembrerebbe la copia viva di questa sessione, che non si propone.
    // ENGLISH: the old session's batch has another name, like the program's random ids: with the same one the
    //          source would look like this session's live backup, which is not offered.
    const salvato = JSON.stringify({ ts: 1, ...B.costruisciBackup(prima3.images.map(i => ({ ...i, tags: [...i.tags, 'nuovo'] })), [], 'ds') }).split('"lotto":"lotto').join('"lotto":"vecchio-lotto');
    const app = creaApp({ backup: salvato });
    await app.conferma(riepilogo(h3, ['a.png', 'b.png']));
    const d = riepilogo(h3, ['a.png', 'b.png', 'c.png']);
    dice('premessa: il riepilogo su tutte e tre non annuncia niente', null, B.recuperoDellImport(salvato, d.handle, d.imgFiles));
    await app.conferma(d);
    dice('c.png NON prende il backup senza che l\'utente l\'abbia visto', [], (app.images.find(i => i.file.name === 'c.png') || {}).tags || []);
    dice('il riepilogo si riapre con la casella (foto: 1)', 1, ((app.riepilogoRiaperto || {}).summary || {}).recupero?.n);
}

console.log('\n--- senza dire niente (vecchi chiamanti): come prima, il backup si applica ---');
{
    const app = creaApp({ backup });
    await app.conferma(riepilogo(h, NOMI));
    dice('b.png torna con il tag non salvato', ['nuovo'], (app.images.find(i => i.file.name === 'b.png') || {}).tags);
}

process.exit(esito());

/* ITALIANO: PROVA DELL'AVVISO QUANDO IL BACKUP RIMETTE MENO FOTO DI QUELLE ANNUNCIATE
   Il riepilogo conta le voci del backup della cartella («Foto con modifiche non salvate: N»), ma quali
   tornano davvero lo decide tagDaRipristinare: una voce non torna se il .txt e' cambiato dopo il backup
   (vince il .txt) o se il .txt contiene gia' quella lista. Prima l'avviso finale non lo diceva:
   1) .txt riscritti da un altro programma dopo il crash: riepilogo 3, avviso «Immagini caricate: 3»
      in verde, nessuna modifica tornata e nessuna parola (un secondo dopo il backup spariva);
   2) «Salva» interrotto con due .txt su tre gia' scritti: riepilogo 3, avviso «recuperate: 1»;
   3) un .txt con lo stesso tag in due grafie e nessuna modifica: riepilogo 1, niente recuperato.
   Ora l'avviso dice anche, con una frase intera, quante foto annunciate sono rimaste come nel loro file
   di tag, e non e' piu' verde di riuscita. Casi vicini: tutto recuperato come annunciato, casella tolta
   e nessun backup: l'avviso resta quello di prima.
   Si eseguono i testi VERI di confermaImport e processImportData (scripts/import-harness.mjs), le
   regole vere di src/utils/tagBackup.ts, src/utils/closeGuard.ts e src/utils/importNotice.ts.
   Uso:  node scripts/test-backup-announced-not-recovered.mjs   (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE NOTICE WHEN THE BACKUP PUTS BACK FEWER PHOTOS THAN ANNOUNCED
   The summary counts the folder's backup entries ("Photos with unsaved changes: N"), but which come
   back is decided by tagDaRipristinare: an entry does not come back when the .txt changed after the
   backup (the .txt wins) or already holds that list. The final notice used to say nothing: (1) .txt
   files rewritten by another program after the crash: summary 3, green "Images loaded: 3", no edit
   back and no word (a second later the backup was gone); (2) "Save" interrupted with two .txt out of
   three written: summary 3, notice "recovered: 1"; (3) a .txt with the same tag in two spellings and
   no edit: summary 1, nothing recovered. Now the notice also says, in a whole sentence, how many
   announced photos stayed as in their tag file, and it is no longer a green success. Neighbouring
   cases: everything recovered as announced, box unticked and no backup: the notice is as before. */

import * as esbuild from 'esbuild';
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
const N = await carica('src/utils/importNotice.ts');
const { dice, esito } = creaControlli();

const BS = '\\';
const memoria = (iniziale = null) => {
    let v = iniziale;
    return { getItem: (k) => (k === 'tagBackup' ? v : null), setItem: (k, x) => { if (k === 'tagBackup') v = String(x); }, removeItem: () => { v = null; }, get valore() { return v; } };
};
const maniglia = (disco, nome) => { const c = { disco, name: nome, getFileHandle() { } }; c.isSameEntry = async (o) => Boolean(o) && o.disco === c.disco; return c; };
const foto = (nome) => ({ name: nome, percorso: ['E:', 'F', nome].join(BS), size: 10, lastModified: 1000 });
const txt = (nome, testo) => ({ name: nome, size: testo.length, lastModified: 2000, text: async () => testo });
const cartellaF = (testi) => {
    const h = maniglia('F', 'F');
    const imgFiles = ['a.png', 'b.png', 'c.png'].map(foto);
    const txtFiles = Object.entries(testi).map(([n, s]) => txt(n.replace('.png', '.txt'), s));
    return { imgFiles, txtFiles, handle: h, folderOf: new Map([...imgFiles, ...txtFiles].map(f => [f, h])), relPathOf: new Map([...imgFiles, ...txtFiles].map(f => [f, 'F'])),
        pathOf: new Map(imgFiles.map(f => [f, f.percorso])), cartellaRelOf: null };
};
const riepilogoDi = (app, grezzo, d) => {
    const chiave = app.render(d).makeBackupKeyer;
    const cd = chiave(d.folderOf, d.relPathOf), fd = chiave(d.folderOf, null);
    return B.recuperoDellImport(grezzo, d.handle, d.imgFiles, d.imgFiles.flatMap(f => [cd(f), fd(f)]));
};
const dopoIlCrash = (grezzo) => grezzo.split('"lotto":"lotto').join('"lotto":"prima');
// ITALIANO: il backup di una sessione chiusa di colpo con F aperta e `aggiunto` messo su ogni foto (null = nessuna modifica).
// ENGLISH: the backup of a session that crashed with F open and `aggiunto` put on every photo (null = no edit).
const crash = async (testi, aggiunto) => {
    const st = memoria();
    const app1 = creaApp();
    await app1.conferma(cartellaF(testi));
    C.scriviBackupSubito(st, app1.images.map(i => (aggiunto ? { ...i, tags: [...i.tags, aggiunto] } : i)), [], 'F', [], new Set());
    return st.valore ? dopoIlCrash(st.valore) : null;
};
const caricate = (n) => t.successImport.replace('{n}', String(n));
const recuperate = (n) => t.importRestoredFromBackup.replace('{n}', String(n));
const nonApplicate = (n) => (t.importBackupNotApplied || 'MANCA importBackupNotApplied').replace('{n}', String(n));
const prima = { 'a.png': '1girl, smile', 'b.png': '1girl, hat', 'c.png': '1girl, dress' };

console.log('\n--- caso 1: i tre .txt riscritti da un altro programma dopo il crash ---');
{
    const grezzo = await crash(prima, 'modifica non salvata');
    const app = creaApp({ backup: grezzo });
    const d = cartellaF({ 'a.png': '1girl, smile, solo', 'b.png': '1girl, hat, solo', 'c.png': '1girl, dress, solo' });
    dice('premessa: il riepilogo annuncia 3 foto', 3, (riepilogoDi(app, grezzo, d) || {}).n);
    await app.conferma(d, true);
    dice('premessa: vince il .txt (nessuna foto riprende la modifica)', 0, app.images.filter(i => i.tags.includes('modifica non salvata')).length);
    dice('l\'avviso dice che 3 foto sono rimaste come nel loro file di tag, e non e\' verde', [caricate(3) + ' · ' + nonApplicate(3), 'info'], app.ultimo());
}

console.log('\n--- caso 2: «Salva» interrotto, due .txt su tre gia\' scritti ---');
{
    const grezzo = await crash(prima, 'nuovo');
    const app = creaApp({ backup: grezzo });
    const d = cartellaF({ 'a.png': '1girl, smile, nuovo', 'b.png': '1girl, hat, nuovo', 'c.png': '1girl, dress' });
    dice('premessa: il riepilogo annuncia 3 foto', 3, (riepilogoDi(app, grezzo, d) || {}).n);
    await app.conferma(d, true);
    dice('premessa: tutte e tre hanno «nuovo»', 3, app.images.filter(i => i.tags.includes('nuovo')).length);
    dice('l\'avviso dice 1 recuperata e 2 rimaste come nel loro file', [caricate(3) + ' · ' + recuperate(1) + ' · ' + nonApplicate(2), 'info'], app.ultimo());
}

console.log('\n--- caso 3: nessuna modifica, un .txt con «Smile, smile» ---');
{
    const testi = { 'a.png': '1girl, Smile, smile', 'b.png': '1girl, hat', 'c.png': '1girl, dress' };
    const grezzo = await crash(testi, null);
    const app = creaApp({ backup: grezzo });
    const d = cartellaF(testi);
    const r = riepilogoDi(app, grezzo, d);
    if (r) {
        dice('premessa: il riepilogo annuncia 1 foto', 1, r.n);
        await app.conferma(d, true);
        dice('l\'avviso dice 1 foto rimasta come nel suo file', [caricate(3) + ' · ' + nonApplicate(1), 'info'], app.ultimo());
    } else {
        dice('nessun backup per una foto senza modifiche: niente da annunciare', null, r);
    }
}

console.log('\n--- casi vicini ---');
{
    const grezzo = await crash(prima, 'modifica');
    const app = creaApp({ backup: grezzo });
    await app.conferma(cartellaF(prima), true);
    dice('tutto recuperato come annunciato: avviso di prima, verde', [caricate(3) + ' · ' + recuperate(3), 'success'], app.ultimo());
    const app2 = creaApp({ backup: grezzo });
    await app2.conferma(cartellaF(prima), false);
    dice('casella tolta: avviso di prima, nessuna frase in piu\'', [caricate(3), 'success'], app2.ultimo());
    const app3 = creaApp();
    await app3.conferma(cartellaF(prima), true);
    dice('nessun backup: avviso di prima', [caricate(3), 'success'], app3.ultimo());
}

console.log('\n--- avvisoImport da sola ---');
{
    const testi = { ...t };
    dice('annunciate 1, recuperate 0: frase al singolare con 1', [caricate(5) + ' · ' + nonApplicate(1), 'info'],
        Object.values(N.avvisoImport(testi, { caricate: 5, ripristinate: 0, saltati: 0, accorciati: 0, annunciate: 1 })));
    dice('annunciate uguali alle recuperate: nessuna frase in piu\'', [caricate(5) + ' · ' + recuperate(2), 'success'],
        Object.values(N.avvisoImport(testi, { caricate: 5, ripristinate: 2, saltati: 0, accorciati: 0, annunciate: 2 })));
    dice('con dei .txt accorciati l\'avviso resta un errore', 'error',
        N.avvisoImport(testi, { caricate: 5, ripristinate: 0, saltati: 0, accorciati: 1, annunciate: 2 }).tipo);
    dice('senza «annunciate» l\'avviso e\' quello di prima', [caricate(5), 'success'],
        Object.values(N.avvisoImport(testi, { caricate: 5, ripristinate: 0, saltati: 0, accorciati: 0 })));
}

process.exit(esito());

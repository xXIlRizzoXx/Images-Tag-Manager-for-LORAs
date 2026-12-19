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
   4) trigger «ohwx» non salvata, crash, «ohwx» riscritta nel riquadro PRIMA di riaprire la cartella:
      le foto hanno gia' a schermo la modifica del backup, il .txt no. L'avviso diceva «rimaste come nel
      loro file, che contiene gia' quelle modifiche»: ora contano come recuperate. Vale anche se la
      trigger era gia' nel .txt ma non in testa. Restano fra le non applicate i .txt cambiati o gia'
      scritti, e una trigger tolta prima del crash che il riquadro rimette: per questa la frase dava due
      motivi falsi («il file e' cambiato o contiene gia' quelle modifiche»), ora dice anche il terzo.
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
   cases: everything recovered as announced, box unticked and no backup: the notice is as before.
   (4) trigger "ohwx" unsaved, crash, "ohwx" typed in the box again BEFORE reopening the folder: the
   photos already show the backup's edit, the .txt does not hold it. The notice said "left as in their
   file, which already holds those changes": now they count as recovered. Also when the trigger was in
   the .txt but not first. Still not applied: .txt files changed or already written, and a trigger
   removed before the crash that the box puts back: for this one the sentence gave two false reasons
   ("the file changed or already holds those changes"), now it gives the third one too. */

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
const S = await carica('src/utils/sidecarTags.ts');
const { translations: T } = await carica('src/constants.ts');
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
// ITALIANO: `aggiunto` puo' essere una funzione: i tag della foto -> quelli dopo la modifica.
// ENGLISH: `aggiunto` can be a function: the photo's tags -> those after the edit.
const crash = async (testi, aggiunto) => {
    const st = memoria();
    const app1 = creaApp();
    await app1.conferma(cartellaF(testi));
    C.scriviBackupSubito(st, app1.images.map(i => (aggiunto ? { ...i, tags: typeof aggiunto === 'function' ? aggiunto(i.tags) : [...i.tags, aggiunto] } : i)), [], 'F', [], new Set());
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

console.log('\n--- caso 4: la trigger del backup riscritta nel riquadro prima di riaprire la cartella ---');
{
    const inTesta = (tags) => ['ohwx', ...tags.filter(x => x !== 'ohwx')];
    const grezzo = await crash(prima, inTesta);
    const riapri = async (testi, trigger, backup = grezzo) => {
        const app = creaApp({ backup, trigger });
        const d = cartellaF(testi);
        dice('premessa: il riepilogo annuncia 3 foto', 3, (riepilogoDi(app, backup, d) || {}).n);
        await app.conferma(d, true);
        return app;
    };
    const daSalvare = (app) => app.images.filter(i => S.fotoDaSalvare(i, ['ohwx'])).length;

    const app = await riapri(prima, ['ohwx']);
    dice('premessa: «ohwx» a schermo e non nei .txt, tre foto da salvare', [['ohwx', '1girl', 'smile'], ['1girl', 'smile'], 3], [app.images[0].tags, app.images[0].originalTags, daSalvare(app)]);
    dice('l\'avviso dice 3 recuperate, verde', [caricate(3) + ' · ' + recuperate(3), 'success'], app.ultimo());

    const due = await riapri(prima, ['ohwx', 'stile']);
    dice('con una seconda trigger nel riquadro: 3 recuperate', [caricate(3) + ' · ' + recuperate(3), 'success'], due.ultimo());

    const cambiati = await riapri({ 'a.png': '1girl, smile, solo', 'b.png': '1girl, hat, solo', 'c.png': '1girl, dress, solo' }, ['ohwx']);
    dice('.txt riscritti dopo il crash: 3 non applicate', [caricate(3) + ' · ' + nonApplicate(3), 'info'], cambiati.ultimo());

    const aMeta = await riapri({ 'a.png': 'ohwx, 1girl, smile', 'b.png': 'ohwx, 1girl, hat', 'c.png': '1girl, dress' }, ['ohwx']);
    dice('due .txt su tre gia\' scritti con la trigger: 1 recuperata e 2 non applicate', [caricate(3) + ' · ' + recuperate(1) + ' · ' + nonApplicate(2), 'info'], aMeta.ultimo());
    dice('e da salvare resta solo quella', 1, daSalvare(aMeta));

    // ITALIANO: la trigger era gia' nei .txt, ma non in testa: la modifica e' averla portata davanti.
    // ENGLISH: the trigger was already in the .txt files, but not first: the edit is having moved it to the front.
    const inMezzo = { 'a.png': '1girl, ohwx, smile', 'b.png': '1girl, ohwx, hat', 'c.png': '1girl, ohwx, dress' };
    const ordine = await riapri(inMezzo, ['ohwx'], await crash(inMezzo, inTesta));
    dice('trigger gia\' nei .txt ma non in testa: foto da salvare, 3 recuperate', [3, caricate(3) + ' · ' + recuperate(3), 'success'], [daSalvare(ordine), ...ordine.ultimo()]);
    const ordineVuoto = await riapri(inMezzo, [], await crash(inMezzo, inTesta));
    dice('lo stesso col riquadro vuoto: l\'ordine non torna, 3 non applicate come prima', [0, caricate(3) + ' · ' + nonApplicate(3), 'info'], [daSalvare(ordineVuoto), ...ordineVuoto.ultimo()]);

    // ITALIANO: la modifica era AVER TOLTO la trigger: il riquadro la rimette, quindi non e' a schermo.
    // ENGLISH: the edit was HAVING REMOVED the trigger: the box puts it back, so it is not on screen.
    const tolta = (tags) => tags.filter(x => x !== 'ohwx');
    const davanti = { 'a.png': 'ohwx, 1girl, smile', 'b.png': 'ohwx, 1girl, hat', 'c.png': 'ohwx, 1girl, dress' };
    const rimessa = await riapri(davanti, ['ohwx'], await crash(davanti, tolta));
    dice('trigger tolta prima del crash e di nuovo nel riquadro: non recuperate', [0, caricate(3) + ' · ' + nonApplicate(3), 'info'], [daSalvare(rimessa), ...rimessa.ultimo()]);
    const rimessaInMezzo = await riapri(inMezzo, ['ohwx'], await crash(inMezzo, tolta));
    dice('lo stesso con la trigger non in testa nel .txt: non recuperate, e le foto sono da salvare (trigger portata davanti)',
        [3, caricate(3) + ' · ' + nonApplicate(3), 'info'], [daSalvare(rimessaInMezzo), ...rimessaInMezzo.ultimo()]);
    // ITALIANO: qui il .txt non e' cambiato, non contiene la modifica e la foto non e' nemmeno «come nel suo file»:
    //           la frase deve dire anche il terzo motivo, in ogni lingua, e non promettere piu' quello stato.
    // ENGLISH: here the .txt did not change, does not hold the edit, and the photo is not even "as in its file":
    //          the sentence must also give the third reason, in every language, and no longer promise that state.
    const trigger = { it: /trigger word/i, en: /trigger word/i, fr: /trigger word/i, es: /trigger word/i, de: /Trigger-Wörter/, zh: /触发词/, ja: /トリガーワード/, pt: /palavras-gatilho/i, ru: /триггер/i };
    const comeNelFile = /come nel loro file|as in their tag file|comme dans leur fichier|como en su archivo|wie in ihrer Tag-Datei|保持标签文件内容|タグファイルのまま|como no seu arquivo|как в их файле/i;
    dice('le lingue controllate sono tutte quelle del programma', Object.keys(T).sort(), Object.keys(trigger).sort());
    for (const [lingua, parola] of Object.entries(trigger)) {
        const frase = T[lingua].importBackupNotApplied;
        dice(lingua + ': la frase nomina le trigger word, non dice «come nel loro file» e ha {n} una volta', [true, false, 2],
            [parola.test(frase), comeNelFile.test(frase), frase.split('{n}').length]);
    }

    // ITALIANO: due grafie dello stesso tag nel .txt non sono una modifica, nemmeno con una trigger nuova.
    // ENGLISH: two spellings of the same tag in the .txt are not an edit, not even with a new trigger.
    dice('«Smile, smile» e una trigger mai salvata: la voce non conta', false,
        B.recuperataConLeTrigger ? B.recuperataConLeTrigger({ tags: ['1girl', 'Smile'], base: B.improntaTag(['1girl', 'Smile', 'smile']) }, ['ohwx', '1girl', 'Smile'], ['1girl', 'Smile', 'smile'], ['ohwx']) : 'MANCA recuperataConLeTrigger');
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

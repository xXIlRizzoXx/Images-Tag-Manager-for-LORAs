/* ITALIANO: PROVA DI "ANNULLA LO SVUOTAMENTO" DOPO UN «SALVA MODIFICHE» LENTO
   a.txt e' gia' scritto e il Salva va ancora avanti su b.txt: intanto a.png va nel cestino e si svuota. Finito il
   Salva, "Annulla lo svuotamento" la rimetteva col ricordo del disco di PRIMA del Salva: un Salva senza toccare
   niente chiedeva «Sovrascrivere?», e un tag tolto restava nel .txt con «Nessuna modifica da salvare». Ora la
   foto torna col ricordo del disco di adesso, come con Ctrl+Z.
   Si eseguono i testi VERI presi da src/App.tsx (trash-harness.mjs, piu' il Salva), con un disco finto.
   Uso:  node scripts/test-undo-empty-during-save.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF "UNDO THE EMPTYING" AFTER A SLOW "SAVE CHANGES"
   a.txt is already written and the Save is still going on b.txt: meanwhile a.png is trashed and the trash
   emptied. Once the Save ended, "Undo the emptying" put it back with the record of the disk from BEFORE the
   Save: a Save without touching anything asked "Overwrite?", and a removed tag stayed in the .txt with "No
   changes to save". Now the photo comes back with the record of the disk as it is now, as with Ctrl+Z.
   The REAL code taken from src/App.tsx is run (trash-harness.mjs, plus the Save), with a fake disk.
   Usage:  node scripts/test-undo-empty-during-save.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaApp, cronologia as H, sorgenteApp, t } from './trash-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const S = await carica('src/utils/sidecarTags.ts');
const P = await carica('src/utils/pathUtils.ts');
const ritaglia = (nome) => {
    const i = sorgenteApp.indexOf(`    const ${nome} = `), chiusura = /\r?\n    \};\r?\n/g;
    chiusura.lastIndex = Math.max(i, 0);
    const f = i < 0 ? null : chiusura.exec(sorgenteApp);
    if (!f) { console.log('NO  non trovato in src/App.tsx: ' + nome); process.exit(1); }
    return sorgenteApp.slice(i, f.index + f[0].length);
};
const codice = (await esbuild.transform(['getOrderedTagString', 'fuoriGalleria', 'seguiFuoriGalleria', 'gemelliDelTxt', 'confermaSovrascrittura', 'performSave', 'handleSaveChanges'].map(ritaglia).join('\n'), { loader: 'ts' })).code;
const nome = (p) => p.slice(p.lastIndexOf('\\') + 1);
const errore = () => new DOMException('not found', 'NotFoundError');

// ITALIANO: la cartella E:\ds con le sue foto (`file`, tutte con il tag «cat»), il Cestino di Windows e il programma.
// ENGLISH: the folder E:\ds with its photos (`file`, all tagged "cat"), the Windows Recycle Bin and the program.
const prepara = async (...file) => {
    const disco = new Map(), cestino = new Map();
    let ferma = '', sblocca = () => { };
    // ITALIANO: il Cestino di Windows che risponde piano.  ENGLISH: the Windows Recycle Bin answering slowly.
    const attesa = { ritorno: null };
    for (const f of file) { disco.set(f, 'img'); disco.set(P.sidecarTagFileName(f), 'cat,'); }
    const ds = { name: 'ds', isSameEntry: async (o) => o === ds, getFileHandle: async (n, opz) => {
        if (!disco.has(n) && !(opz && opz.create)) throw errore();
        return { name: n, getFile: async () => new File([disco.get(n) || ''], n), createWritable: async () => {
            let s = '';
            return { write: async (x) => { s += x; }, abort: async () => { }, close: async () => { if (ferma === n) { ferma = ''; await new Promise(ok => { sblocca = ok; }); } disco.set(n, s); } };
        } };
    } };
    const api = {
        getPathForFile: (f) => 'E:\\ds\\' + f.name,
        trashFiles: async (ps) => { ps.forEach(p => { if (disco.has(nome(p))) { cestino.set(nome(p), disco.get(nome(p))); disco.delete(nome(p)); } }); return { ok: true, trashed: ps.length, failed: 0, results: ps.map(() => 'ok') }; },
        restoreTrashed: async (ps) => (await attesa.ritorno, { results: ps.map(p => { if (!cestino.has(nome(p))) return { percorso: p, esito: 'nonTrovato' }; disco.set(nome(p), cestino.get(nome(p))); cestino.delete(nome(p)); return { percorso: p, esito: 'ok' }; }) }),
        readSidecarTags: async (ps) => { if (p.senzaLettura) throw new Error('readSidecarTags'); return ps.map(p => P.sidecarTagFileName(nome(p))).filter(n => disco.has(n)).map(n => ({ name: n, dir: 'E:\\ds', content: disco.get(n) })); },
    };
    const app = creaApp(file.map(f => ({ id: f, file: { name: f, size: 1, lastModified: 1 }, thumb: 'x', tags: ['cat'], originalTags: ['cat'], isTrashed: false, dirHandle: ds, width: 1, height: 1 })), { api });
    await app.attendi();
    const p = { app, disco, cestino, attesa, domande: 0 };
    const dialogo = { current: { isOpen: false } }, nulla = () => { };
    const avvia = () => {
        const r = app.refs;
        const amb = { images: app.stato.images, globalTriggers: [], t, imagesRef: r.imagesRef, importInCorsoRef: { current: [] }, window: { electronAPI: api }, document: {}, URL, Blob, console: { log: nulla, warn: nulla, error: nulla },
            sidecarTagFileName: P.sidecarTagFileName, buildTagFileName: P.buildTagFileName, ...S, TXT_MAX_BYTES: 1 << 20,
            globalTriggersRef: r.globalTriggersRef, triggerHistoryRef: r.triggerHistoryRef, tagDelleTriggerRef: r.tagDelleTriggerRef, cronologiaRef: r.cronologiaRef, discoNotoRef: r.discoNotoRef, isUndoRedoAction: r.isUndoRedoAction,
            portaSegno: H.portaSegno, usciteConLaTrigger: H.usciteConLaTrigger, withLiveOriginalTags: H.withLiveOriginalTags, fotoNeiPassi: H.fotoNeiPassi, seguiTxtNeiPassi: H.seguiTxtNeiPassi,
            setImages: (v) => app.modifica(v), setHistory: (v) => { app.stato.history = v(app.stato.history); }, setIsSaving: nulla, setImportProgress: nulla,
            showNotification: (m, tipo) => app.notifiche.push([m, tipo]), soundManager: { chime: nulla }, avvisoSalvataggioRef: { current: '' }, salvataggioInCartellaRef: { current: {} },
            chiusuraInScritturaRef: { current: false }, domandaSovrascritturaRef: { current: null }, confirmDialogRef: dialogo, salvataggioSingoloInCorso: () => false,
            // ITALIANO: «Sovrascrivere?»: si conta e si risponde di no.  ENGLISH: "Overwrite?": counted, and answered no.
            setConfirmDialog: (d) => { if (d.isOpen) { p.domande++; setTimeout(d.onCancel, 0); } } };
        return new Function(...Object.keys(amb), codice + '\nconst salvaTxtRef = { current: { attivo: false, finiti: 0 } };\nreturn handleSaveChanges;')(...Object.values(amb))();
    };
    p.salva = async () => { await avvia(); await app.attendi(); return app.notifiche.at(-1)[0]; };
    // ITALIANO: «Salva Modifiche» fermo sulla scrittura di `n`; torna chi lo lascia finire.
    // ENGLISH: "Save Changes" held on the write of `n`; returns whoever lets it finish.
    p.salvaFermo = async (n) => { ferma = n; const lavoro = avvia(); for (let i = 0; i < 40; i++) await new Promise(ok => setTimeout(ok, 1)); return async () => { sblocca(); await lavoro; await app.attendi(); }; };
    p.metti = async (id, ...tags) => { app.modifica(x => x.map(i => (i.id === id ? { ...i, tags } : i))); await app.attendi(); };
    p.svuota = async (...ids) => { for (const id of ids) { app.cestina(id); await app.attendi(); } await app.render().handleEmptyTrash(); await app.attendi(); };
    p.annullaSvuotamento = async () => { await app.render().annullaSvuotamento(); await app.attendi(); app.render().handleRestoreAll(); await app.attendi(); };
    // ITALIANO: [i tag a schermo, il ricordo del disco].  ENGLISH: [the tags on screen, the record of the disk].
    p.vedi = (id) => { const f = app.stato.images.find(i => i.id === id); return f ? [f.tags, f.originalTags] : null; };
    return p;
};

for (const quando of ['DURANTE il Salva', 'dopo il Salva', 'DURANTE il Salva, che finisce mentre i file tornano']) {
    console.log(`\n--- cestino svuotato ${quando} ---`);
    const p = await prepara('a.png', 'b.png');
    await p.metti('a.png', 'cat', 'dog'); await p.metti('b.png', 'cat', 'dog');
    const finisci = await p.salvaFermo('b.txt');
    dice('premessa: a.txt e\' gia\' scritto, b.txt no', ['cat, dog,', 'cat,'], [p.disco.get('a.txt'), p.disco.get('b.txt')]);
    if (quando === 'dopo il Salva') { await finisci(); await p.svuota('a.png'); await p.annullaSvuotamento(); }
    else if (quando === 'DURANTE il Salva') { await p.svuota('a.png'); await finisci(); await p.annullaSvuotamento(); }
    else {
        await p.svuota('a.png');
        let risponde; p.attesa.ritorno = new Promise(ok => { risponde = ok; });
        const ritorno = p.annullaSvuotamento();
        await finisci(); risponde(); await ritorno;
    }
    dice('a.png torna col ricordo del .txt appena scritto', [['cat', 'dog'], ['cat', 'dog']], p.vedi('a.png'));
    dice('un Salva senza toccare niente non chiede niente', [t.noChanges, 0], [await p.salva(), p.domande]);
    await p.metti('a.png', 'cat');
    dice('tolto «dog», Salva lo toglie anche dal .txt', [0, 'cat,'], [(await p.salva(), p.domande), p.disco.get('a.txt')]);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    // ITALIANO: una modifica fatta dopo la scrittura del suo .txt resta da salvare.
    // ENGLISH: an edit made after its .txt was written is still to be saved.
    const p = await prepara('a.png', 'b.png');
    await p.metti('a.png', 'cat', 'dog'); await p.metti('b.png', 'cat', 'dog');
    const finisci = await p.salvaFermo('b.txt');
    await p.metti('a.png', 'cat', 'dog', 'hat'); await p.svuota('a.png'); await finisci(); await p.annullaSvuotamento();
    dice('la modifica dopo la scrittura resta da salvare', [['cat', 'dog', 'hat'], ['cat', 'dog']], p.vedi('a.png'));
    await p.salva();
    dice('...e Salva la scrive senza domande', [0, 'cat, dog, hat,'], [p.domande, p.disco.get('a.txt')]);
}
{
    // ITALIANO: a.png e a.jpg hanno lo stesso a.txt: a.png svuotata mentre si salva a.jpg prende i tag scritti da lei.
    // ENGLISH: a.png and a.jpg share a.txt: a.png emptied while a.jpg is being saved takes the tags it wrote.
    const p = await prepara('a.png', 'a.jpg', 'b.png');
    await p.metti('a.jpg', 'cat', 'red'); await p.metti('b.png', 'cat', 'dog');
    const finisci = await p.salvaFermo('b.txt');
    await p.svuota('a.png'); await finisci(); await p.annullaSvuotamento();
    dice('la gemella torna con i tag che l\'altra foto ha scritto nel .txt', [['cat', 'red'], ['cat', 'red']], p.vedi('a.png'));
    await p.metti('a.png', 'cat', 'red', 'hat'); await p.salva();
    dice('...e un suo Salva non li toglie', [0, 'cat, hat, red,'], [p.domande, p.disco.get('a.txt')]);
}

// ITALIANO: a.png e a.jpg con lo stesso a.txt, a.png svuotata dal cestino: non e' piu' ne' in galleria ne' nei passi, e a
//           fine Salva nessuno cercava le sue gemelle. a.jpg restava coi tag vecchi e «Nessuna modifica da salvare».
// ENGLISH: a.png and a.jpg sharing a.txt, a.png emptied from the trash: it is no longer in the gallery nor in the steps,
//          and at the end of the Save nobody looked for its twins. a.jpg kept the old tags and "No changes to save".
for (const durante of [true, false]) {
    console.log(`\n--- gemelle, a.png svuotata ${durante ? 'DURANTE' : 'dopo'} il Salva che l'ha scritta ---`);
    const p = await prepara('a.png', 'a.jpg', 'b.png');
    await p.metti('a.png', 'cat', 'dog'); await p.metti('b.png', 'cat', 'dog');
    const finisci = await p.salvaFermo('b.txt');
    if (durante) { await p.svuota('a.png'); await finisci(); } else { await finisci(); await p.svuota('a.png'); }
    dice('a.jpg segue il .txt scritto', ['cat, dog,', [['cat', 'dog'], ['cat', 'dog']]], [p.disco.get('a.txt'), p.vedi('a.jpg')]);
    if (durante) dice('...anche in ogni passo della cronologia', [], p.app.stato.history.flat().filter(f => f.id === 'a.jpg' && f.tags.join() !== 'cat,dog').map(f => f.tags));
    dice('...e non c\'e\' niente da salvare', [t.noChanges, 0], [await p.salva(), p.domande]);
    // ITALIANO: a.jpg risalvata senza «dog», poi a.png torna: deve dire quello che c'e' nel .txt.
    // ENGLISH: a.jpg saved again without "dog", then a.png comes back: it must say what the .txt holds.
    await p.metti('a.jpg', 'cat'); await p.salva();
    await p.annullaSvuotamento();
    dice('...tolto «dog» da a.jpg e salvato, a.png torna con i tag del .txt', ['cat,', [['cat'], ['cat']]], [p.disco.get('a.txt'), p.vedi('a.png')]);
}
{
    // ITALIANO: a.jpg con modifiche sue, fatte durante il Salva: restano sopra quelle scritte.
    // ENGLISH: a.jpg with edits of its own, made during the Save: they stay on top of the written ones.
    const p = await prepara('a.png', 'a.jpg', 'b.png');
    await p.metti('a.png', 'cat', 'dog'); await p.metti('b.png', 'cat', 'dog');
    const finisci = await p.salvaFermo('b.txt');
    await p.metti('a.jpg', 'cat', 'hat'); await p.svuota('a.png'); await finisci();
    const [tag, disco] = p.vedi('a.jpg');
    dice('una modifica di a.jpg fatta intanto resta, sopra i tag scritti', [['cat', 'dog', 'hat'], ['cat', 'dog']], [[...tag].sort(), disco]);
}

// ITALIANO: svuotate tutte e due (in un colpo o una alla volta) mentre il Salva, che ha gia' scritto a.txt per a.png, va
//           avanti: l'ultima porta via a.txt con se', e il suo .txt non si riguardava. a.jpg tornava «salvata» con «cat», e
//           il Salva dopo chiedeva «Sovrascrivere?» (con un si' toglieva «dog» dal .txt).
// ENGLISH: both emptied (at once or one at a time) while the Save, which already wrote a.txt for a.png, goes on: the last
//          one takes a.txt along, and its .txt was not looked at again. a.jpg came back "saved" with "cat", and the next
//          Save asked "Overwrite?" (a yes removed "dog" from the .txt).
for (const [come, svuota] of [['insieme', (p) => p.svuota('a.png', 'a.jpg')], ['in due svuotamenti', async (p) => { await p.svuota('a.png'); await p.svuota('a.jpg'); }]]) {
    for (const durante of [true, false]) {
        console.log(`\n--- gemelle svuotate tutte e due, ${come}, ${durante ? 'DURANTE' : 'dopo'} il Salva ---`);
        const p = await prepara('a.png', 'a.jpg', 'b.png');
        await p.metti('a.png', 'cat', 'dog'); await p.metti('b.png', 'cat', 'dog');
        const finisci = await p.salvaFermo('b.txt');
        if (durante) { await svuota(p); await finisci(); } else { await finisci(); await svuota(p); }
        await p.annullaSvuotamento();
        dice('a.jpg torna con quello che c\'e\' nel .txt', ['cat, dog,', [['cat', 'dog'], ['cat', 'dog']]], [p.disco.get('a.txt'), p.vedi('a.jpg')]);
        dice('...e non c\'e\' niente da salvare', [t.noChanges, 0], [await p.salva(), p.domande]);
        await p.metti('a.jpg', 'cat', 'dog', 'hat'); await p.salva();
        dice('...un tag in piu\' si salva senza domande', [0, 'cat, dog, hat,'], [p.domande, p.disco.get('a.txt')]);
    }
}
// ITALIANO: gemelle senza a.txt: lo scrive il primo Salva per a.png, svuotata intanto; poi a.txt se ne va con a.jpg (la X nel
//           cestino). a.png tornava «salvata» senza il suo .txt e senza avvisi: si guardava il ricordo del disco di allora, vuoto.
// ENGLISH: twins with no a.txt: the first Save writes it for a.png, emptied meanwhile; then a.txt goes away with a.jpg (the X in
//          the trash). a.png came back "saved" without its .txt and with no notice: the record of the disk of then, empty, was looked at.
for (const [quando, durante] of [['DURANTE', true], ['dopo', false]]) {
    for (const [come, via] of [['con la X su a.jpg', async (p) => { p.app.cestina('a.jpg'); await p.app.attendi(); await p.app.render().handleDeletePermanently('a.jpg'); await p.app.attendi(); }], ['da fuori', async (p) => { p.disco.delete('a.txt'); }]]) {
        console.log(`\n--- gemelle al primo Salva, a.png svuotata ${quando} il Salva, a.txt sparito ${come} ---`);
        const p = await prepara('a.png', 'a.jpg', 'b.png');
        p.disco.delete('a.txt');
        p.app.modifica(x => x.map(i => (i.id === 'b.png' ? i : { ...i, tags: [], originalTags: [] }))); await p.app.attendi();
        await p.metti('a.png', 'red hair', 'smile'); await p.metti('b.png', 'cat', 'dog');
        const finisci = await p.salvaFermo('b.txt');
        dice('premessa: a.txt e\' gia\' scritto', 'red hair, smile,', p.disco.get('a.txt'));
        if (durante) { await p.svuota('a.png'); await finisci(); } else { await finisci(); await p.svuota('a.png'); }
        dice('premessa: a.txt resta, serve ad a.jpg', true, p.disco.has('a.txt'));
        await via(p);
        dice('premessa: a.txt non c\'e\' piu\'', false, p.disco.has('a.txt'));
        const n = p.app.notifiche.length;
        await p.annullaSvuotamento();
        dice('a.png torna con i suoi tag, da salvare', [['red hair', 'smile'], []], p.vedi('a.png'));
        dice('...l\'avviso non dice solo che e\' tornata', false, p.app.notifiche.slice(n).some(([m]) => m === t.undoEmptyDone.replace('{n}', '1')));
        await p.salva();
        dice('...e Salva riscrive a.txt senza domande', [0, 'red hair, smile,'], [p.domande, p.disco.get('a.txt')]);
    }
}
{
    // ITALIANO: lo stesso, svuotate insieme, con a.txt che non torna dal Cestino di Windows.
    // ENGLISH: the same, emptied together, with a.txt not coming back from the Windows Recycle Bin.
    const p = await prepara('a.png', 'a.jpg', 'b.png');
    p.disco.delete('a.txt');
    p.app.modifica(x => x.map(i => (i.id === 'b.png' ? i : { ...i, tags: [], originalTags: [] }))); await p.app.attendi();
    await p.metti('a.png', 'red hair', 'smile'); await p.metti('b.png', 'cat', 'dog');
    const finisci = await p.salvaFermo('b.txt');
    await p.svuota('a.png', 'a.jpg'); await finisci();
    dice('gemelle svuotate insieme al primo Salva: a.txt e\' andato via con loro', [false, true], [p.disco.has('a.txt'), p.cestino.delete('a.txt')]);
    await p.annullaSvuotamento();
    dice('...se non torna, a.png resta da salvare', [['red hair', 'smile'], []], p.vedi('a.png'));
    await p.salva();
    dice('...e Salva riscrive a.txt senza domande', [0, 'red hair, smile,'], [p.domande, p.disco.get('a.txt')]);
}
{
    // ITALIANO: una foto senza gemelle: il suo .txt ha gli stessi tag in un altro ordine (Salva li scrive in fila), e
    //           torna com'era. Una modifica sua non salvata resta sopra.
    // ENGLISH: a photo with no twin: its .txt has the same tags in another order (Save writes them sorted), and it comes
    //          back as it was. An unsaved edit of its own stays on top.
    const p = await prepara('a.png', 'b.png');
    await p.metti('a.png', 'dog', 'cat'); await p.salva();
    dice('premessa: nel .txt in ordine, nel programma no', ['cat, dog,', [['dog', 'cat'], ['dog', 'cat']]], [p.disco.get('a.txt'), p.vedi('a.png')]);
    await p.svuota('a.png'); await p.annullaSvuotamento();
    dice('una foto senza gemelle torna com\'era', [['dog', 'cat'], ['dog', 'cat']], p.vedi('a.png'));
    await p.metti('a.png', 'dog', 'cat', 'hat'); await p.svuota('a.png'); await p.annullaSvuotamento();
    dice('...e con la sua modifica da salvare', [['dog', 'cat', 'hat'], ['dog', 'cat']], p.vedi('a.png'));
    const n = p.app.notifiche.length;
    await p.svuota('a.png'); p.senzaLettura = true; await p.annullaSvuotamento();
    dice('...anche se i .txt non si rileggono, senza avvisi di .txt mancanti', [[['dog', 'cat', 'hat'], ['dog', 'cat']], true], [p.vedi('a.png'), p.app.notifiche.slice(n).some(([m]) => m === t.undoEmptyDone.replace('{n}', '1'))]);
}

process.exit(esito());

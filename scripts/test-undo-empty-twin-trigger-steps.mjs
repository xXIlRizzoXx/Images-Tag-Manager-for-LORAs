/* ITALIANO: PROVA DI Ctrl+Z DOPO «ANNULLA LO SVUOTAMENTO» SU DUE FOTO CON LO STESSO .txt
   a.png e a.jpg usano lo stesso a.txt. Si svuota a.png, si scrive ohwx nel riquadro delle trigger e si salva
   (a.txt diventa «ohwx, cat»), si annulla lo svuotamento e si fa Ctrl+Z: il riquadro si svuotava e a.jpg
   tornava [cat], ma a.png restava [ohwx, cat]. Con ohwx cambiata in sks, a.png restava con sks. In ogni passo
   riquadro, a.jpg e a.png devono dire la stessa cosa.
   Si eseguono i testi VERI di src/App.tsx (trash-harness.mjs) con un disco finto.
   Uso:  node scripts/test-undo-empty-twin-trigger-steps.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF Ctrl+Z AFTER "UNDO THE EMPTYING" ON TWO PHOTOS WITH THE SAME .txt
   a.png and a.jpg use the same a.txt. a.png is emptied, ohwx is typed in the trigger box and saved (a.txt
   becomes "ohwx, cat"), the emptying is undone and Ctrl+Z is pressed: the box emptied and a.jpg went back to
   [cat], but a.png stayed [ohwx, cat]. With ohwx changed into sks, a.png kept sks. In every step box, a.jpg
   and a.png must say the same thing.
   The REAL code of src/App.tsx runs (trash-harness.mjs) with a fake disk.
   Usage:  node scripts/test-undo-empty-twin-trigger-steps.mjs      (exits with code 1 if anything is off) */

import { creaApp, apiFinta } from './trash-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const D = 'E:\\dataset\\';
const foto = (id, tags, originalTags = tags) => ({ id, file: { name: 'a.' + id, percorso: D + 'a.' + id }, thumb: 'blob:finto/' + id,
    tags: [...tags], originalTags: [...originalTags], isTrashed: false, dirHandle: null, width: 1, height: 1 });

/* ITALIANO: l'app con a.png e a.jpg e il loro a.txt. `riquadro(l)` = le trigger scritte nel riquadro; `salva()` =
   il Salva di a.jpg (e delle gemelle ancora in galleria), fuori dalla cronologia; `svuota()` = a.png nel cestino e
   via; `annulla()` = Annulla lo svuotamento; `vista()` = riquadro, tag di a.png, tag di a.jpg.
   ENGLISH: the app with a.png and a.jpg and their a.txt. `riquadro(l)` = the triggers typed in the box; `salva()` =
   the Save of a.jpg (and of the twins still in the gallery), outside the history; `svuota()` = a.png into the trash
   and out; `annulla()` = Undo the emptying; `vista()` = box, a.png's tags, a.jpg's tags. */
const nuova = async (tags = ['cat'], png = tags, conB = false) => {
    const a = { disco: tags.join(', ') };
    const altra = { ...foto('b', tags), file: { name: 'b.png', percorso: D + 'b.png' } };
    const app = creaApp([foto('png', png, tags), foto('jpg', tags), ...(conB ? [altra] : [])], { api: apiFinta({ txtSulDisco: () => a.disco }) });
    await app.attendi();
    const fai = async (f) => { f(); await app.attendi(); };
    a.riquadro = (l) => fai(() => app.render().handleGlobalTagsChange(l));
    a.salva = async () => {
        a.disco = app.stato.images.find(i => i.id === 'jpg').tags.join(', ');
        await fai(() => { app.refs.isUndoRedoAction.current = true; app.modifica(p => p.map(i => ({ ...i, originalTags: [...i.tags] }))); });
    };
    a.tag = (id, f) => fai(() => app.modifica(p => p.map(i => (i.id === id ? { ...i, tags: f(i.tags) } : i))));
    a.svuota = async () => { app.cestina('png'); await app.attendi(); await app.render().handleEmptyTrash(); await app.attendi(); };
    a.annulla = async () => { await app.render().annullaSvuotamento(); await app.attendi(10); };
    a.indietro = () => fai(() => app.render().handleUndo());
    a.avanti = () => fai(() => app.render().handleRedo());
    a.foto = (id) => app.stato.images.find(i => i.id === id);
    // ITALIANO: «Chiudi immagine» e l'import sono passi della cronologia.  ENGLISH: "Close image" and the import are history steps.
    a.chiudi = (id) => fai(() => app.modifica(p => p.filter(i => i.id !== id)));
    a.apri = (f) => fai(() => app.modifica(p => [...p, f]));
    a.vista = () => [app.stato.globalTriggers, (a.foto('png') || {}).tags, (a.foto('jpg') || {}).tags];
    return a;
};
const uguali = (trigger, tags) => [trigger, tags, tags];

console.log('\n--- la trigger cambiata e salvata mentre a.png era svuotata ---');
{
    const a = await nuova();
    await a.svuota(); await a.riquadro(['ohwx']); await a.salva(); await a.annulla();
    dice('ohwx scritta: a.png torna con ohwx, salvata', [uguali(['ohwx'], ['ohwx', 'cat']), ['ohwx', 'cat']], [a.vista(), a.foto('png').originalTags]);
    await a.indietro();
    dice('Ctrl+Z: via ohwx dal riquadro e da tutte e due', uguali([], ['cat']), a.vista());
    await a.avanti();
    dice('Ctrl+Shift+Z: torna su tutte e due', uguali(['ohwx'], ['ohwx', 'cat']), a.vista());
}
{
    const a = await nuova();
    await a.riquadro(['ohwx']); await a.salva(); await a.svuota(); await a.riquadro(['sks']); await a.salva(); await a.annulla();
    dice('ohwx cambiata in sks: a.png torna con sks', uguali(['sks'], ['sks', 'cat']), a.vista());
    await a.indietro();
    dice('Ctrl+Z: ohwx dappertutto', uguali(['ohwx'], ['ohwx', 'cat']), a.vista());
    await a.avanti();
    dice('Ctrl+Shift+Z: sks dappertutto', uguali(['sks'], ['sks', 'cat']), a.vista());
}
{
    const a = await nuova(['ohwx', 'cat']);
    await a.riquadro(['ohwx']); await a.salva(); await a.svuota(); await a.riquadro(['sks']); await a.salva(); await a.annulla();
    await a.indietro();
    dice('ohwx gia\' nei .txt all\'import, poi sks, Ctrl+Z: ohwx dappertutto', uguali(['ohwx'], ['ohwx', 'cat']), a.vista());
}
{
    const a = await nuova();
    await a.svuota(); await a.riquadro(['ohwx']); await a.riquadro(['ohwx', 'sks']); await a.salva(); await a.annulla();
    await a.indietro();
    dice('due trigger in due passi, un Ctrl+Z: resta la prima', uguali(['ohwx'], ['ohwx', 'cat']), a.vista());
    await a.indietro();
    dice('due Ctrl+Z: nessuna', uguali([], ['cat']), a.vista());
}

{
    const a = await nuova();
    await a.riquadro(['ohwx']); await a.salva(); await a.svuota(); await a.riquadro([]); await a.salva(); await a.annulla();
    dice('ohwx tolta e salvata: a.png torna senza', uguali([], ['cat']), a.vista());
    await a.indietro();
    dice('Ctrl+Z: ohwx dappertutto', uguali(['ohwx'], ['ohwx', 'cat']), a.vista());
}

// ITALIANO: una trigger salvata nel .txt e poi cambiata o tolta senza salvare: a.png la riprendeva dal file, a.jpg no, e il
//           Salva rifiutava tutte e due. E una trigger che era gia' nel .txt: tornando a prima di lei la riprendeva solo a.jpg.
// ENGLISH: a trigger saved in the .txt and then changed or removed without saving: a.png took it back from the file, a.jpg did
//          not, and Save refused both. And a trigger that was already in the .txt: going back to before it only a.jpg had it again.
console.log('\n--- la trigger salvata e poi cambiata o tolta senza salvare ---');
{
    const a = await nuova();
    await a.svuota(); await a.riquadro(['ohwx']); await a.salva(); await a.riquadro(['sks']); await a.annulla();
    dice('ohwx, Salva, sks: a.png torna senza ohwx, da salvare', [uguali(['sks'], ['sks', 'cat']), ['ohwx', 'cat']], [a.vista(), a.foto('png').originalTags]);
    await a.indietro();
    dice('Ctrl+Z: ohwx dappertutto', uguali(['ohwx'], ['ohwx', 'cat']), a.vista());
    await a.indietro();
    dice('due Ctrl+Z: nessuna trigger', uguali([], ['cat']), a.vista());
    await a.avanti(); await a.avanti();
    dice('due Ctrl+Shift+Z: di nuovo sks', uguali(['sks'], ['sks', 'cat']), a.vista());
}
{
    const a = await nuova();
    await a.svuota(); await a.riquadro(['ohwx']); await a.salva(); await a.riquadro([]); await a.annulla();
    dice('ohwx, Salva, tolta: a.png torna senza', uguali([], ['cat']), a.vista());
    await a.indietro();
    dice('Ctrl+Z: ohwx dappertutto', uguali(['ohwx'], ['ohwx', 'cat']), a.vista());
}
{
    const a = await nuova();
    await a.svuota(); await a.riquadro(['ohwx']); await a.salva(); await a.indietro(); await a.annulla();
    dice('ohwx, Salva, Ctrl+Z: a.png torna senza', uguali([], ['cat']), a.vista());
    await a.avanti();
    dice('Ctrl+Shift+Z: ohwx dappertutto', uguali(['ohwx'], ['ohwx', 'cat']), a.vista());
}
{
    const a = await nuova(['ohwx', 'cat']);
    await a.svuota(); await a.tag('jpg', (l) => [...l, 'dog']); await a.salva(); await a.riquadro(['ohwx']); await a.riquadro(['sks']); await a.annulla();
    dice('ohwx gia\' nel .txt, «dog» salvato, ohwx, sks: a.png come a.jpg', uguali(['sks'], ['sks', 'cat', 'dog']), a.vista());
    await a.indietro(); await a.indietro();
    dice('due Ctrl+Z, prima della trigger: ohwx del .txt su tutte e due', uguali([], ['ohwx', 'cat', 'dog']), a.vista());
}
{
    const a = await nuova();
    await a.svuota(); await a.riquadro(['ohwx']); await a.salva(); await a.riquadro(['sks']);
    await a.tag('jpg', () => ['sks', 'ohwx', 'cat']); await a.salva(); await a.annulla();
    dice('ohwx riscritta a mano su a.jpg e salvata: a.png la tiene, salvata', [uguali(['sks'], ['sks', 'ohwx', 'cat']), ['sks', 'ohwx', 'cat']], [a.vista(), a.foto('png').originalTags]);
}
{
    // ITALIANO: dopo Ctrl+Z una modifica taglia il passo con la trigger: il .txt salvato allora la contiene ancora.
    // ENGLISH: after Ctrl+Z an edit cuts the step with the trigger: the .txt saved then still holds it.
    const a = await nuova();
    await a.svuota(); await a.riquadro(['ohwx']); await a.salva(); await a.indietro(); await a.tag('jpg', (l) => [...l, 'dog']); await a.annulla();
    dice('ohwx, Salva, Ctrl+Z e una modifica: a.png torna senza ohwx', [[], ['cat'], ['cat', 'dog']], a.vista());
}
{
    const a = await nuova();
    await a.riquadro(['sks']); await a.salva(); await a.svuota(); await a.riquadro([]); await a.salva(); await a.riquadro(['sks']); await a.annulla();
    dice('sks tolta e salvata, poi riscritta: a.png la ha come a.jpg', uguali(['sks'], ['sks', 'cat']), a.vista());
    await a.indietro();
    dice('Ctrl+Z: via da tutte e due', uguali([], ['cat']), a.vista());
}
{
    // ITALIANO: a.jpg chiusa con la X prima dell'annullamento: nel passo a schermo non c'e' gemella, valgono le regole delle altre foto.
    // ENGLISH: a.jpg closed with the X before the undo: the step on screen has no twin, the rules of the other photos apply.
    const a = await nuova(['cat'], undefined, true);
    const dueFoto = () => [a.vista()[0], a.foto('png').tags, a.foto('b').tags];
    await a.svuota(); await a.riquadro(['ohwx']); await a.salva(); await a.riquadro(['sks']); await a.chiudi('jpg'); await a.annulla();
    dice('gemella chiusa, ohwx salvata e poi sks: a.png come b.png', uguali(['sks'], ['sks', 'cat']), dueFoto());
    await a.indietro(); await a.indietro();
    dice('Ctrl+Z fino a ohwx: dappertutto', uguali(['ohwx'], ['ohwx', 'cat']), dueFoto());
    await a.indietro();
    dice('e ancora: nessuna', uguali([], ['cat']), dueFoto());
}
{
    // ITALIANO: a.jpg aperta dopo: nei passi prima non c'e'.  ENGLISH: a.jpg opened later: it is not in the steps before.
    const a = await nuova(['ohwx', 'cat'], undefined, true);
    const dueFoto = () => [a.vista()[0], a.foto('png').tags, a.foto('b').tags];
    const jpg = foto('jpg2', ['ohwx', 'cat']);
    await a.chiudi('jpg'); await a.riquadro(['ohwx']); await a.svuota();
    await a.apri({ ...jpg, id: 'jpg', file: { name: 'a.jpg', percorso: D + 'a.jpg' } });
    await a.riquadro(['sks']); await a.salva(); await a.annulla();
    dice('gemella aperta dopo: a.png come b.png', uguali(['sks'], ['sks', 'cat']), dueFoto());
    await a.indietro(); await a.indietro(); await a.indietro();
    dice('tre Ctrl+Z, prima della trigger e senza gemella: ohwx del .txt su tutte e due', uguali([], ['ohwx', 'cat']), dueFoto());
}

console.log('\n--- la trigger era gia\' nel .txt: tornare a prima di lei ---');
{
    const a = await nuova(['ohwx', 'cat']);
    await a.riquadro(['ohwx']); await a.svuota(); await a.riquadro(['sks']); await a.salva(); await a.annulla();
    await a.indietro(); await a.indietro();
    dice('sks al posto di ohwx, due Ctrl+Z: ohwx del .txt su tutte e due', uguali([], ['ohwx', 'cat']), a.vista());
    await a.avanti();
    dice('Ctrl+Shift+Z: ohwx come trigger', uguali(['ohwx'], ['ohwx', 'cat']), a.vista());
    await a.avanti();
    dice('e poi sks', uguali(['sks'], ['sks', 'cat']), a.vista());
}
{
    const a = await nuova(['ohwx', 'cat']);
    await a.riquadro(['ohwx']); await a.svuota(); await a.riquadro([]); await a.riquadro(['sks']); await a.salva(); await a.annulla();
    await a.indietro();
    dice('tolta e poi sks, un Ctrl+Z: nessuna delle due', uguali([], ['cat']), a.vista());
    await a.indietro(); await a.indietro();
    dice('tre Ctrl+Z: ohwx del .txt su tutte e due', uguali([], ['ohwx', 'cat']), a.vista());
}
{
    const a = await nuova(['ohwx', 'cat']);
    await a.svuota(); await a.riquadro(['ohwx', 'sks']); await a.riquadro([]); await a.salva(); await a.annulla();
    dice('trigger scritte e tolte dopo lo svuotamento: a.png senza, come a.jpg', uguali([], ['cat']), a.vista());
    await a.indietro(); await a.indietro();
    dice('due Ctrl+Z: ohwx del .txt su tutte e due', uguali([], ['ohwx', 'cat']), a.vista());
}
{
    const a = await nuova(['cat', 'OHWX', 'dog']);
    await a.riquadro(['ohwx']); await a.svuota(); await a.tag('jpg', (l) => [...l, 'red']); await a.salva(); await a.annulla();
    await a.indietro(); await a.indietro();
    dice('«OHWX» in mezzo al .txt: riprende grafia e posto', [[], ['cat', 'OHWX', 'dog'], true], [a.vista()[0], a.vista()[2], a.vista()[1].join().startsWith('cat,OHWX,dog')]);
}

console.log('\n--- a.txt cambiato da un altro programma, che ci mette una parola gia\' stata una trigger ---');
{
    // ITALIANO: a.jpg non sa niente di quella parola: seguire lei la toglieva da a.png, e «Salva Modifiche» la
    //           cancellava dal file senza chiedere. Ora a.png torna come il file, gia' salvata.
    // ENGLISH: a.jpg knows nothing of that word: following it removed the word from a.png, and "Save Changes" wiped it
    //          from the file without asking. Now a.png comes back like the file, already saved.
    const png = (a) => [a.foto('png').tags, a.foto('png').originalTags];
    const comeIlFile = (...tags) => [tags, tags];
    {
        const a = await nuova();
        await a.svuota(); await a.riquadro(['sks']); await a.riquadro([]); a.disco = 'cat, sks'; await a.annulla();
        dice('trigger scritta e tolta dopo lo svuotamento: a.png come il file', [comeIlFile('cat', 'sks'), ['cat']], [png(a), a.foto('jpg').tags]);
        await a.indietro();
        dice('Ctrl+Z, con sks nel riquadro: a.png la tiene', [['sks'], true], [a.vista()[0], a.foto('png').tags.includes('sks')]);
        await a.indietro();
        dice('due Ctrl+Z: a.png come il file', comeIlFile('cat', 'sks'), png(a));
        await a.avanti(); await a.avanti();
        dice('due Ctrl+Shift+Z: di nuovo come il file', comeIlFile('cat', 'sks'), png(a));
    }
    {
        const a = await nuova();
        await a.riquadro(['sks']); await a.svuota(); await a.riquadro([]); a.disco = 'cat, sks'; await a.annulla();
        dice('trigger nel riquadro allo svuotamento e tolta dopo: a.png come il file', comeIlFile('cat', 'sks'), png(a));
        await a.indietro(); await a.indietro();
        dice('due Ctrl+Z, prima della trigger: a.png tiene la parola del file', [[], ['cat', 'sks']], [a.vista()[0], [...a.foto('png').tags].sort()]);
    }
    {
        const a = await nuova();
        await a.svuota(); await a.riquadro(['sks']); a.disco = 'cat, sks'; await a.annulla(); await a.indietro();
        dice('trigger ancora nel riquadro, poi Ctrl+Z: a.png tiene la parola del file', [[], ['cat', 'sks']], [a.vista()[0], [...a.foto('png').tags].sort()]);
    }
    {
        const a = await nuova();
        await a.svuota(); await a.riquadro(['sks', 'ohwx']); await a.salva(); await a.riquadro([]); a.disco = 'sks, ohwx, cat, dog'; await a.annulla();
        dice('trigger salvate dal programma e «dog» da fuori: le trigger escono come da a.jpg, «dog» resta', [['cat', 'dog'], ['cat']], [a.foto('png').tags, a.foto('jpg').tags]);
    }
}

console.log('\n--- la trigger scritta diversa nel .txt (SKS), Salva, un Ctrl+Z, «Annulla lo svuotamento», Ctrl+Shift+Z ---');
{
    // ITALIANO: la foto tornata ha gia' SKS, scritto diverso e non davanti: restava cosi', da salvare, e il Salva dopo
    //           metteva la trigger in fondo al .txt di tutte e due.
    // ENGLISH: the returned photo already has SKS, spelled differently and not in front: it stayed so, unsaved, and the
    //          next Save put the trigger at the end of the .txt of both.
    for (const [tags, altra] of [[['cat', 'SKS', 'dog'], ['sks', 'cat', 'dog']], [['SKS', 'cat', 'dog'], ['sks', 'cat', 'dog']], [['cat', 'sks', 'dog'], ['sks', 'cat', 'dog']]]) {
        const a = await nuova(tags);
        await a.riquadro(['sks']); await a.svuota(); await a.salva(); await a.indietro(); await a.annulla();
        if (tags[1] !== 'sks') dice(`${tags}: con il riquadro vuoto tutte e due come il .txt di prima`, uguali([], tags), a.vista());
        await a.avanti();
        dice(`${tags}, Ctrl+Shift+Z: la trigger davanti e uguale su tutte e due, a.png salvata`, [uguali(['sks'], altra), altra], [a.vista(), a.foto('png').originalTags]);
    }
    {
        const a = await nuova(['cat', 'SKS', 'dog']);
        await a.riquadro(['ohwx', 'sks']); await a.svuota(); await a.salva(); await a.indietro(); await a.annulla(); await a.avanti();
        dice('due trigger, una sola nel .txt: davanti tutte e due, nell\'ordine del riquadro', uguali(['ohwx', 'sks'], ['ohwx', 'sks', 'cat', 'dog']), a.vista());
    }
    {
        // ITALIANO: la trigger tolta a mano da a.png non deve tornare.  ENGLISH: the trigger removed by hand from a.png must not come back.
        const a = await nuova(['cat', 'SKS', 'dog']);
        await a.riquadro(['sks']); await a.tag('png', l => l.filter(x => x !== 'sks')); await a.svuota(); await a.salva(); await a.indietro(); await a.annulla();
        const prima = a.vista()[1];
        await a.avanti(); await a.indietro();
        dice('trigger tolta a mano da a.png: avanti e indietro la lasciano com\'era', prima, a.vista()[1]);
    }
    {
        // ITALIANO: a.jpg ha perso a mano una delle due trigger: a.png tiene le sue, nell'ordine del riquadro.
        // ENGLISH: a.jpg lost one of the two triggers by hand: a.png keeps its own, in the order of the box.
        const a = await nuova(['cat']);
        await a.riquadro(['ohwx', 'sks']); await a.svuota(); await a.salva(); await a.tag('jpg', l => l.filter(x => x !== 'ohwx')); await a.annulla();
        await a.indietro(); await a.avanti();
        dice('ohwx tolta a mano da a.jpg: a.png tiene ohwx e sks in ordine', [['ohwx', 'sks'], ['ohwx', 'sks', 'cat'], ['sks', 'cat']], a.vista());
    }
}

console.log('\n--- ohwx gia\' nel .txt, cambiata in sks, Salva, due Ctrl+Z, «Annulla lo svuotamento», due Ctrl+Shift+Z ---');
{
    const a = await nuova(['ohwx', 'cat']);
    await a.riquadro(['ohwx']); await a.riquadro(['sks']); await a.svuota(); await a.salva(); await a.indietro(); await a.indietro(); await a.annulla();
    dice('riquadro vuoto: ohwx del .txt su tutte e due', uguali([], ['ohwx', 'cat']), a.vista());
    await a.avanti();
    dice('un Ctrl+Shift+Z: ohwx su tutte e due', uguali(['ohwx'], ['ohwx', 'cat']), a.vista());
    await a.avanti();
    dice('due: sks su tutte e due, ohwx non resta su a.png, che e\' salvata', [uguali(['sks'], ['sks', 'cat']), ['sks', 'cat']], [a.vista(), a.foto('png').originalTags]);
    await a.indietro(); await a.indietro();
    dice('e due Ctrl+Z la ridanno a tutte e due', uguali([], ['ohwx', 'cat']), a.vista());
}
{
    // ITALIANO: senza gemella a schermo comanda il file, come prima.  ENGLISH: with no twin on screen the file rules, as before.
    const a = await nuova(['ohwx', 'cat'], ['ohwx', 'cat'], true);
    await a.riquadro(['ohwx']); await a.riquadro(['sks']); await a.svuota(); await a.salva(); await a.indietro(); await a.indietro(); await a.chiudi('jpg'); await a.annulla();
    dice('a.jpg chiusa prima di annullare: a.png torna come il file', [[], ['cat']], a.vista().slice(0, 2));
}

console.log('\n--- una parola che era la trigger, riscritta o tolta A MANO su a.jpg e salvata, poi «Annulla lo svuotamento» ---');
{
    const aMano = (a, f) => a.tag('jpg', f), SKS = l => [...l, 'sks'], pari = (a) => [a.vista(), a.foto('png').originalTags];
    for (const [txt, primaSalva] of [[['cat', 'sks', 'dog'], false], [['cat', 'dog'], true]]) {
        const a = await nuova(txt);
        await a.riquadro(['sks']); if (primaSalva) await a.salva(); await a.riquadro([]);
        await a.svuota(); await aMano(a, SKS); await a.salva(); await a.annulla();
        dice(`${txt}, sks scritta e tolta come trigger, poi a mano su a.jpg: a.png la riprende, salvata`, [uguali([], ['cat', 'dog', 'sks']), ['cat', 'dog', 'sks']], pari(a));
        await a.indietro();
        dice('...Ctrl+Z: via da tutte e due', uguali([], ['cat', 'dog']), a.vista());
        await a.avanti();
        dice('...Ctrl+Shift+Z: di nuovo su tutte e due', uguali([], ['cat', 'dog', 'sks']), a.vista());
    }
    for (const [txt, primaSalva] of [[['cat', 'dog'], false], [['cat', 'dog'], true], [['cat', 'sks', 'dog'], false]]) {
        const a = await nuova(txt);
        await a.riquadro(['sks']); if (primaSalva) await a.salva(); await a.svuota(); await a.riquadro([]);
        await aMano(a, SKS); await a.salva(); await a.annulla();
        const ultimo = a.vista();
        await a.indietro();
        dice(`${txt}, svuotata con sks nel riquadro${primaSalva ? ' e salvata' : ''}, un Ctrl+Z: nessuna delle due la ha`, uguali([], ['cat', 'dog']), a.vista());
        await a.indietro();
        dice('...due: come trigger su tutte e due', uguali(['sks'], ['sks', 'cat', 'dog']), a.vista());
        await a.avanti(); await a.avanti();
        dice('...due Ctrl+Shift+Z: a mano su tutte e due', [uguali([], ['cat', 'dog', 'sks']), ultimo], [a.vista(), ultimo]);
    }
    // ITALIANO: `dove` = quando si scrive la trigger rispetto allo svuotamento; ohwx resta nel riquadro ma va via da a.jpg.
    // ENGLISH: `dove` = when the trigger is typed with respect to the emptying; ohwx stays in the box but leaves a.jpg.
    for (const [nome, txt, dove, salva, resta] of [['salvata', ['cat'], 'dopo', true, ['cat']], ['salvata, con dog aggiunto', ['cat'], 'dopo', true, ['cat', 'dog']],
        ['mai salvata', ['cat'], 'dopo', false, ['cat']], ['gia\' nel .txt', ['ohwx', 'cat'], 'dopo', false, ['cat']], ['scritta prima dello svuotamento e salvata dopo', ['cat'], 'prima', true, ['cat']]]) {
        const a = await nuova(txt);
        if (dove === 'prima') await a.riquadro(['ohwx']);
        await a.svuota(); if (dove === 'dopo') await a.riquadro(['ohwx']);
        if (salva) await a.salva();
        await aMano(a, () => resta); await a.salva(); await a.annulla();
        dice(`trigger ${nome}, tolta a mano da a.jpg: a.png non la riceve, salvata`, [uguali(['ohwx'], resta), resta], pari(a));
        await a.indietro();
        dice('...Ctrl+Z: ohwx su tutte e due', [['ohwx'], true, true], [a.vista()[0], a.foto('png').tags[0] === 'ohwx', a.foto('jpg').tags[0] === 'ohwx']);
    }
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const a = await nuova(['cat', 'sks', 'dog']);
    await a.tag('png', l => l.filter(x => x !== 'sks')); await a.svuota(); await a.tag('jpg', l => [...l, 'red']); await a.salva(); await a.annulla();
    dice('sks tolta a mano da a.png, senza trigger: resta tolta', ['cat', 'dog', 'red'], a.foto('png').tags);
}
{
    const a = await nuova(['cat', 'sks', 'dog']);
    await a.riquadro(['sks']); await a.tag('png', l => l.filter(x => x !== 'sks')); await a.riquadro([]);
    await a.svuota(); await a.tag('jpg', l => [...l, 'sks']); await a.salva(); await a.annulla();
    dice('sks tolta a mano da a.png quando era la trigger: resta tolta', ['cat', 'dog'], a.foto('png').tags);
}
{
    // ITALIANO: senza un'altra foto con lo stesso .txt valgono sempre le trigger del riquadro.
    // ENGLISH: with no other photo using the same .txt the box's triggers always hold.
    const a = await nuova(['cat'], undefined, true);
    await a.svuota(); await a.chiudi('jpg'); await a.riquadro(['ohwx']); await a.annulla();
    dice('trigger nuova, a.jpg chiusa: a.png la riceve', [['ohwx'], ['ohwx', 'cat']], a.vista().slice(0, 2));
}
{
    const a = await nuova();
    await a.svuota(); await a.tag('jpg', () => ['cat', 'dog']); await a.salva(); await a.riquadro(['ohwx']); await a.annulla();
    dice('.txt riscritto con «dog» e senza la trigger nuova: a.png la riceve lo stesso', uguali(['ohwx'], ['ohwx', 'cat', 'dog']), a.vista());
    await a.indietro();
    dice('...e Ctrl+Z la toglie, «dog» resta', uguali([], ['cat', 'dog']), a.vista());
}
{
    const a = await nuova(['cat'], ['cat', 'ohwx']);
    await a.svuota(); await a.riquadro(['ohwx']); await a.salva(); await a.annulla(); await a.indietro();
    dice('«ohwx» gia\' scritto a mano su a.png: Ctrl+Z non lo toglie', true, a.foto('png').tags.includes('ohwx'));
}
{
    const a = await nuova();
    await a.riquadro(['ohwx']); await a.salva();
    await a.tag('png', (l) => l.filter(x => x !== 'ohwx'));
    await a.svuota(); await a.riquadro(['sks']); await a.salva(); await a.annulla(); await a.indietro();
    dice('ohwx tolta a mano da a.png prima dello svuotamento: Ctrl+Z non gliela rimette, a.jpg la riprende', [['ohwx'], ['cat'], ['ohwx', 'cat']], a.vista());
}
{
    const a = await nuova(['ohwx', 'cat']);
    await a.riquadro(['ohwx']); await a.svuota(); await a.indietro(); await a.tag('jpg', () => ['cat']); await a.salva(); await a.annulla();
    dice('ohwx tolta a mano da a.jpg e salvata: a.png non la riprende', uguali([], ['cat']), a.vista());
}
{
    const a = await nuova();
    await a.svuota(); await a.riquadro(['ohwx']); await a.annulla(); await a.indietro();
    dice('senza Salva in mezzo: come prima', uguali([], ['cat']), a.vista());
}

process.exit(esito());

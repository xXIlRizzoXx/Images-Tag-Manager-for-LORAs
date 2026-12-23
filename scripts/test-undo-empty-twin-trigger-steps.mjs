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
const nuova = async (tags = ['cat'], png = tags) => {
    const a = { disco: tags.join(', ') };
    const app = creaApp([foto('png', png, tags), foto('jpg', tags)], { api: apiFinta({ txtSulDisco: () => a.disco }) });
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
    a.vista = () => [app.stato.globalTriggers, (a.foto('png') || {}).tags, a.foto('jpg').tags];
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

console.log('\n--- quello che NON deve cambiare ---');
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
    const a = await nuova();
    await a.svuota(); await a.riquadro(['ohwx']); await a.annulla(); await a.indietro();
    dice('senza Salva in mezzo: come prima', uguali([], ['cat']), a.vista());
}

process.exit(esito());

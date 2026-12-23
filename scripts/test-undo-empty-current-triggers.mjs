/* ITALIANO: PROVA: LE FOTO RIMESSE DA "ANNULLA LO SVUOTAMENTO" SEGUONO IL RIQUADRO DELLE TRIGGER
   Difetto 1: B nel cestino, "Svuota Cestino", trigger ohwx scritta (A la riceve), "Annulla lo svuotamento"
   e "Ripristina": B tornava senza ohwx e risultava salvata, quindi il suo .txt restava senza trigger e
   nessuno lo diceva. Con ohwx cambiata in sks B tornava con la vecchia ohwx come tag qualsiasi.
   Difetto 2: ohwx scritta PRIMA dello svuotamento, B svuotata e rimessa, Ctrl+Z: riquadro e A perdevano
   ohwx, B no, e nessun altro Ctrl+Z la toglieva: ogni passo della cronologia riceveva la stessa B.
   Ora si applica alla foto la sola differenza fra il riquadro dello svuotamento e quello di adesso (o quello
   del passo).
   Difetto 3: dataset riaperto, ohwx gia' nei .txt di A e B: B svuotata, ohwx cambiata in sks con A in
   galleria, annullamento: A = [sks], B = [sks, ohwx], due trigger. Il cambio e' un passo, e Ctrl+Z ridà ohwx
   a B: quindi esce anche da lei, come da ogni foto del progetto. Resta solo dove Ctrl+Z non la ridarebbe
   (cambio a galleria vuota) e nei passi di PRIMA della trigger, dove era solo il tag del suo .txt.
   Casi vicini: una trigger tolta a mano da B non torna; originalTags non cambia; le modifiche a mano restano;
   un .txt non letto non diventa da salvare; un .txt condiviso cambiato nel frattempo; annullamento in due volte.
   Si eseguono i testi VERI di src/App.tsx, compreso handleGlobalTagsChange (vedi trash-harness.mjs).
   Uso:  node scripts/test-undo-empty-current-triggers.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST: THE PHOTOS PUT BACK BY "UNDO THE EMPTYING" FOLLOW THE TRIGGER BOX
   Fault 1: B in the trash, "Empty Trash", trigger ohwx typed (A gets it), "Undo the emptying" and
   "Restore": B came back without ohwx and counted as saved, so its .txt stayed with no trigger and nobody
   said so. With ohwx changed into sks B came back with the old ohwx as an ordinary tag.
   Fault 2: ohwx typed BEFORE the emptying, B emptied and put back, Ctrl+Z: the box and A lost ohwx, B did
   not, and no further Ctrl+Z removed it: every history step received the same B.
   Now only the difference between the box of the emptying and the current one (or the step's one) is
   applied to the photo.
   Fault 3: reopened dataset, ohwx already in the .txt of A and B: B emptied, ohwx changed into sks with A in
   the gallery, undo: A = [sks], B = [sks, ohwx], two triggers. The change is a step, and Ctrl+Z gives ohwx
   back to B: so it leaves her too, as it leaves every photo of the project. It stays only where Ctrl+Z would
   not give it back (change made with an empty gallery) and in the steps BEFORE the trigger, where it was
   just the tag of her .txt.
   Neighbouring cases: a trigger removed from B by hand does not come back; originalTags does not change;
   edits by hand stay; an unread .txt does not become unsaved; a shared .txt changed meanwhile; an undo in two goes.
   The REAL code of src/App.tsx is run, handleGlobalTagsChange included (see trash-harness.mjs).
   Usage:  node scripts/test-undo-empty-current-triggers.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaApp, apiFinta, foto, t } from './trash-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const uscita = await esbuild.build({ entryPoints: [path.join(radice, 'src/utils/sidecarTags.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent' });
const { fotoDaSalvare } = await import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));

const di = (app, id) => app.stato.images.find(i => i.id === id);
const tagDi = (app, id) => di(app, id)?.tags;
const daSalvare = (app, id) => fotoDaSalvare(di(app, id), app.refs.globalTriggersRef.current);
const annullate = (app, da) => app.notifiche.slice(da).filter(([m]) => m === t.undoSuccess).length;
const scrivi = async (app, trigger) => { app.render().handleGlobalTagsChange(trigger); await app.attendi(); };
const tagga = async (app, id, tags) => { app.modifica(prev => prev.map(i => (i.id === id ? { ...i, tags } : i))); await app.attendi(); };
const cestina = async (app, ...ids) => { for (const id of ids) { app.cestina(id); await app.attendi(); } };
const svuota = async (app) => { await app.render().handleEmptyTrash(); await app.attendi(10); };
const annulla = async (app) => { await app.render().annullaSvuotamento(); await app.attendi(10); };
const ripristina = async (app, id) => { app.render().handleRestore(id); await app.attendi(); };
const ctrlZ = async (app) => { app.render().handleUndo(); await app.attendi(10); };
const ctrlShiftZ = async (app) => { app.render().handleRedo(); await app.attendi(10); };
const conTag = (id, tags, altro = {}) => ({ ...foto(id, { cestinata: false }), tags, originalTags: [...tags], ...altro });
const apri = async (iniziali = [conTag('A', ['tag A']), conTag('B', ['tag B'])], api = apiFinta({ txtSulDisco: () => true })) => {
    const app = creaApp(iniziali, { api });
    await app.attendi();
    return app;
};

console.log('\n--- riquadro cambiato fra lo svuotamento e l\'annullamento ---');
{
    const app = await apri();
    await cestina(app, 'B'); await svuota(app);
    await scrivi(app, ['ohwx']);
    dice('premessa: A riceve la trigger', ['ohwx', 'tag A'], tagDi(app, 'A'));
    await annulla(app); await ripristina(app, 'B');
    dice('trigger scritta dopo lo svuotamento: B torna con ohwx davanti', ['ohwx', 'tag B'], tagDi(app, 'B'));
    dice('...con il ricordo del disco di prima, quindi da salvare', [['tag B'], true], [di(app, 'B').originalTags, daSalvare(app, 'B')]);
}
{
    const app = await apri();
    await scrivi(app, ['ohwx']);
    await cestina(app, 'B'); await svuota(app);
    await scrivi(app, ['sks']);
    await annulla(app); await ripristina(app, 'B');
    dice('ohwx cambiata in sks: B torna con sks e senza ohwx, come A', [['sks', 'tag A'], ['sks', 'tag B']], [tagDi(app, 'A'), tagDi(app, 'B')]);
}
{
    const app = await apri();
    await scrivi(app, ['ohwx']);
    await cestina(app, 'B'); await svuota(app);
    await scrivi(app, []);
    await annulla(app);
    dice('trigger tolta: B torna senza ohwx, e non c\'e\' niente da salvare', [['tag B'], false], [tagDi(app, 'B'), daSalvare(app, 'B')]);
}
{
    const app = await apri();
    await scrivi(app, ['ohwx']);
    await cestina(app, 'A', 'B'); await svuota(app);
    dice('premessa: galleria vuota', [], app.vista());
    await scrivi(app, ['sks']);
    await annulla(app);
    dice('riquadro cambiato a galleria VUOTA: anche li\' le foto tornano con sks', [['sks', 'tag A'], ['sks', 'tag B'], ['sks']],
        [tagDi(app, 'A'), tagDi(app, 'B'), app.stato.globalTriggers]);
}
{
    const app = await apri();
    await scrivi(app, ['uno', 'due']);
    await cestina(app, 'B'); await svuota(app);
    await scrivi(app, ['due', 'tre']);
    await annulla(app);
    dice('due trigger, una tolta e una aggiunta: l\'ordine e\' quello del riquadro', ['due', 'tre', 'tag B'], tagDi(app, 'B'));
}

console.log('\n--- quello che la foto aveva di suo non cambia ---');
{
    const app = await apri();
    await scrivi(app, ['ohwx']);
    await tagga(app, 'B', ['tag B']);
    await cestina(app, 'B'); await svuota(app); await annulla(app);
    dice('trigger tolta a mano da B e riquadro uguale: non torna', ['tag B'], tagDi(app, 'B'));
    const due = await apri();
    await scrivi(due, ['ohwx']);
    await tagga(due, 'B', ['tag B']);
    await cestina(due, 'B'); await svuota(due);
    await scrivi(due, ['ohwx', 'sks']);
    await annulla(due);
    dice('...e se si aggiunge sks B riceve solo sks', ['sks', 'tag B'], tagDi(due, 'B'));
}
{
    const app = await apri([conTag('A', ['tag A']), conTag('B', ['ohwx', 'tag B'])]);
    await scrivi(app, ['ohwx']);
    await cestina(app, 'B'); await svuota(app);
    await scrivi(app, []);
    await annulla(app);
    dice('ohwx era gia\' nel .txt di B: tolta la trigger con A in galleria, esce anche da B', ['tag B'], tagDi(app, 'B'));
    dice('...e B e\' da salvare, perche\' il suo .txt ha ancora ohwx', [['ohwx', 'tag B'], true], [di(app, 'B').originalTags, daSalvare(app, 'B')]);
    await ctrlZ(app);
    dice('...e Ctrl+Z la ridà a riquadro, A e B', [['ohwx'], ['ohwx', 'tag A'], ['ohwx', 'tag B']], [app.stato.globalTriggers, tagDi(app, 'A'), tagDi(app, 'B')]);
    await ctrlZ(app);
    dice('...e il passo di PRIMA della trigger la lascia su B: era nel suo .txt', [[], ['tag A'], ['ohwx', 'tag B']], [app.stato.globalTriggers, tagDi(app, 'A'), tagDi(app, 'B')]);
    await ctrlShiftZ(app); await ctrlShiftZ(app);
    dice('...e Ctrl+Shift+Z fino in fondo la ritoglie', [[], ['tag A'], ['tag B']], [app.stato.globalTriggers, tagDi(app, 'A'), tagDi(app, 'B')]);
}
{
    // ITALIANO: il dataset riaperto: ohwx e' gia' nei .txt di tutte e due.
    // ENGLISH: the reopened dataset: ohwx is already in the .txt of both.
    const riaperto = () => apri([conTag('A', ['ohwx', 'tag A']), conTag('B', ['ohwx', 'tag B'])]);
    const app = await riaperto();
    await scrivi(app, ['ohwx']);
    await cestina(app, 'B'); await svuota(app);
    await scrivi(app, ['sks']);
    await annulla(app);
    const passo = app.stato.history[app.stato.historyIndex];
    dice('galleria e passo a schermo hanno le stesse foto', true, app.stato.images.every((f, k) => passo[k] === f));
    await ripristina(app, 'B');
    dice('dataset riaperto, ohwx cambiata in sks: B torna come A, senza la trigger vecchia', [['sks', 'tag A'], ['sks', 'tag B']], [tagDi(app, 'A'), tagDi(app, 'B')]);
    await ctrlZ(app); await ctrlZ(app);
    dice('...e con Ctrl+Z torna ohwx', [['ohwx'], ['ohwx', 'tag A'], ['ohwx', 'tag B']], [app.stato.globalTriggers, tagDi(app, 'A'), tagDi(app, 'B')]);
    const vuota = await riaperto();
    await scrivi(vuota, ['ohwx']);
    await cestina(vuota, 'A', 'B'); await svuota(vuota);
    await scrivi(vuota, ['sks']);
    await annulla(vuota);
    dice('lo stesso a galleria VUOTA: Ctrl+Z non la ridarebbe, quindi resta su tutte e due', [['sks', 'ohwx', 'tag A'], ['sks', 'ohwx', 'tag B']], [tagDi(vuota, 'A'), tagDi(vuota, 'B')]);
    const indietro = await riaperto();
    await scrivi(indietro, ['ohwx']);
    await cestina(indietro, 'B'); await svuota(indietro);
    await ctrlZ(indietro);
    dice('premessa: Ctrl+Z prima dell\'annullamento porta al riquadro senza ohwx', [[], ['ohwx', 'tag A']], [indietro.stato.globalTriggers, tagDi(indietro, 'A')]);
    await annulla(indietro);
    dice('tornati con Ctrl+Z a prima della trigger: B tiene l\'ohwx del suo .txt, come A', ['ohwx', 'tag B'], tagDi(indietro, 'B'));
    const durante = await riaperto();
    await scrivi(durante, ['ohwx']);
    await cestina(durante, 'B'); await svuota(durante);
    const inCorso = durante.render().annullaSvuotamento();
    durante.render().handleGlobalTagsChange(['sks']);
    await inCorso; await durante.attendi(10);
    dice('trigger cambiata MENTRE i file tornano: lo stesso, e galleria e passo sono uguali', [['sks', 'tag B'], true],
        [tagDi(durante, 'B'), durante.stato.images.every((f, k) => durante.stato.history[durante.stato.historyIndex][k] === f)]);
}
{
    const app = await apri([conTag('A', ['tag A']), conTag('B', ['OHWX', 'tag B'])]);
    await cestina(app, 'B'); await svuota(app);
    await scrivi(app, ['ohwx']);
    await annulla(app);
    dice('B ha gia\' OHWX: nessun doppione, vince la grafia del riquadro', ['ohwx', 'tag B'], tagDi(app, 'B'));
}
{
    const ricordo = ['tag B'];
    const app = await apri([conTag('A', ['tag A']), { ...conTag('B', ['tag B']), originalTags: ricordo, baseTxtNonLetto: ricordo }]);
    await cestina(app, 'B'); await svuota(app);
    await scrivi(app, ['ohwx']);
    await annulla(app);
    dice('.txt di B mai letto: la trigger sale sulla foto ma non la rende da salvare', [['ohwx', 'tag B'], false], [tagDi(app, 'B'), daSalvare(app, 'B')]);
}
{
    // ITALIANO: a.png e A.jpg con lo stesso .txt, che resta sul disco per la seconda e nel frattempo cambia.
    // ENGLISH: a.png and A.jpg with the same .txt, which stays on disk for the second and changes meanwhile.
    let disco = 'tag B,';
    const gemella = { ...conTag('C', ['tag B']), file: { name: 'B.jpg', percorso: 'E:\\dataset\\B.jpg' } };
    const app = await apri([conTag('B', ['tag B']), gemella], apiFinta({ txtSulDisco: () => disco }));
    await cestina(app, 'B'); await svuota(app);
    await scrivi(app, ['ohwx']);
    disco = 'ohwx, tag B, dog,';
    await annulla(app);
    dice('.txt condiviso riscritto con ohwx e dog: B prende tutti e due, una volta sola', [['ohwx', 'tag B', 'dog'], ['ohwx', 'tag B', 'dog']],
        [tagDi(app, 'B'), di(app, 'B').originalTags]);
    disco = 'tag B, dog,';
    const altra = await apri([conTag('B', ['tag B']), gemella], apiFinta({ txtSulDisco: () => disco }));
    await cestina(altra, 'B'); await svuota(altra);
    await scrivi(altra, ['ohwx']);
    await annulla(altra);
    dice('...riscritto senza ohwx: B la riceve lo stesso ed e\' da salvare', [['ohwx', 'tag B', 'dog'], true], [tagDi(altra, 'B'), daSalvare(altra, 'B')]);
}
{
    let giro = 0;
    const app = await apri([conTag('A', ['tag A']), conTag('B', ['tag B']), conTag('C', ['tag C'])], apiFinta({ txtSulDisco: () => true,
        ripristino: (percorsi) => ({ results: percorsi.map(p => ({ percorso: p, esito: giro === 0 && /C\.png$/.test(p) ? 'fallito' : 'ok' })) }) }));
    await scrivi(app, ['ohwx']);
    await cestina(app, 'B', 'C'); await svuota(app);
    await scrivi(app, ['sks']);
    await annulla(app);
    dice('annullamento parziale: torna solo B, con sks', [['A', 'B(cestino)'], ['sks', 'tag B']], [app.vista(), tagDi(app, 'B')]);
    giro = 1;
    await scrivi(app, ['zeta']);
    await annulla(app);
    dice('...e il secondo riporta C con la trigger di quel momento', ['zeta', 'tag C'], tagDi(app, 'C'));
}

console.log('\n--- Ctrl+Z dopo l\'annullamento di uno svuotamento parziale ---');
{
    const app = await apri();
    await scrivi(app, ['ohwx']);
    await cestina(app, 'B'); await svuota(app); await annulla(app);
    const n = app.notifiche.length;
    await ctrlZ(app);
    dice('un Ctrl+Z toglie la trigger dal riquadro, da A e da B', [[], ['tag A'], ['tag B'], 1],
        [app.stato.globalTriggers, tagDi(app, 'A'), tagDi(app, 'B'), annullate(app, n)]);
    dice('...e B e\' ancora nel cestino dell\'app', ['A', 'B(cestino)'], app.vista());
    await ctrlShiftZ(app);
    dice('Ctrl+Shift+Z la rimette su tutte e due e nel riquadro', [['ohwx'], ['ohwx', 'tag A'], ['ohwx', 'tag B']],
        [app.stato.globalTriggers, tagDi(app, 'A'), tagDi(app, 'B')]);
}
{
    const app = await apri([conTag('A', ['tag A']), conTag('B', ['ohwx', 'tag B'])]);
    await scrivi(app, ['ohwx']);
    await cestina(app, 'B'); await svuota(app); await annulla(app); await ctrlZ(app);
    dice('ohwx era gia\' nel .txt di B: Ctrl+Z la lascia su B', [[], ['ohwx', 'tag B']], [app.stato.globalTriggers, tagDi(app, 'B')]);
}
{
    const app = await apri();
    await scrivi(app, ['ohwx']);
    await tagga(app, 'B', ['ohwx', 'a mano', 'tag B']);
    await cestina(app, 'B'); await svuota(app); await annulla(app); await ctrlZ(app);
    dice('un tag messo a mano su B prima del cestino resta dopo Ctrl+Z', [[], ['a mano', 'tag B']], [app.stato.globalTriggers, tagDi(app, 'B')]);
}
{
    const app = await apri();
    await scrivi(app, ['ohwx']);
    await scrivi(app, []);
    await cestina(app, 'B'); await svuota(app); await annulla(app); await ctrlZ(app);
    dice('trigger tolta prima dello svuotamento: Ctrl+Z la rimette anche su B', [['ohwx'], ['ohwx', 'tag A'], ['ohwx', 'tag B']],
        [app.stato.globalTriggers, tagDi(app, 'A'), tagDi(app, 'B')]);
}
{
    const app = await apri();
    await cestina(app, 'B'); await svuota(app);
    await scrivi(app, ['ohwx']);
    await annulla(app);
    await ctrlZ(app);
    dice('trigger scritta dopo lo svuotamento: Ctrl+Z la toglie da riquadro, A e B', [[], ['tag A'], ['tag B']],
        [app.stato.globalTriggers, tagDi(app, 'A'), tagDi(app, 'B')]);
    await ctrlShiftZ(app);
    dice('...e Ctrl+Shift+Z la rimette ovunque', [['ohwx'], ['ohwx', 'tag A'], ['ohwx', 'tag B']],
        [app.stato.globalTriggers, tagDi(app, 'A'), tagDi(app, 'B')]);
}
{
    // ITALIANO: il segno dei tag delle trigger resta giusto: a galleria vuota, togliendo ohwx, esce dai passi.
    // ENGLISH: the trigger-tag mark stays right: with an empty gallery, removing ohwx takes it out of the steps.
    const app = await apri();
    await cestina(app, 'B'); await svuota(app);
    await scrivi(app, ['ohwx']);
    await annulla(app);
    app.modifica(() => []); await app.attendi();
    await scrivi(app, []);
    await ctrlZ(app);
    dice('foto tornata, galleria svuotata, trigger tolta, Ctrl+Z: ohwx non torna su B', [['tag A'], ['tag B']], [tagDi(app, 'A'), tagDi(app, 'B')]);
}
{
    const app = await apri();
    await scrivi(app, ['ohwx']);
    await cestina(app, 'B'); await svuota(app); await annulla(app);
    const passi = app.stato.history.map((p, j) => [app.refs.triggerHistoryRef.current[j], p]).filter(([, p]) => p.length > 0);
    dice('in ogni passo riquadro e foto sono d\'accordo', [], passi.filter(([r, p]) => p.some(f => f.tags.includes('ohwx') !== r.includes('ohwx'))).map(([r]) => r));
}

process.exit(esito());

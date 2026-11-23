/* ITALIANO: PROVA: Ctrl+Shift+Z VERSO LA GALLERIA SVUOTATA RIMETTE TRIGGER ED ELENCO DI QUEL MOMENTO
   Due foto A e B; A chiusa con la X della card (resta nei passi vecchi), poi un tag nell'elenco del
   progetto e la trigger ohwx, B nel cestino e «Svuota Cestino»: lo svuotamento toglie B da tutti i
   passi, e i passi dopo la chiusura di A restano vuoti. Ctrl+Z riportava A con il riquadro e l'elenco
   di allora (giusto), ma Ctrl+Shift+Z arrivava al PRIMO passo vuoto e non rimetteva niente, perche'
   riquadro ed elenco si rimettevano solo nei passi con foto: la trigger e il tag dell'elenco restavano
   persi, e una trigger TOLTA prima dello svuotamento tornava nel riquadro (e nelle foto caricate dopo).
   Ora Ctrl+Shift+Z va all'ULTIMO passo vuoto della fila (lo stato vero a galleria vuota) e ne rimette
   riquadro ed elenco. Casi vicini: Ctrl+Shift+Z oltre la fila vuota arriva alle foto importate dopo;
   un altro Ctrl+Shift+Z alla fine non fa niente e non avvisa.
   Si eseguono i testi VERI presi da src/App.tsx (vedi trash-harness.mjs).
   Uso:  node scripts/test-redo-empty-gallery-triggers.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST: Ctrl+Shift+Z TO THE EMPTIED GALLERY PUTS BACK THAT MOMENT'S TRIGGERS AND TAG LIST
   Two photos A and B; A closed with the card's X (it stays in the older steps), then a tag in the
   project list and the trigger ohwx, B trashed and "Empty Trash": the emptying removes B from every
   step, and the steps after A's close stay empty. Ctrl+Z brought back A with the box and list of then
   (right), but Ctrl+Shift+Z reached the FIRST empty step and put back nothing, because box and list
   were put back only on steps with photos: the trigger and the list tag stayed lost, and a trigger
   REMOVED before the emptying came back into the box (and onto photos loaded later). Now Ctrl+Shift+Z
   goes to the LAST empty step of the run (the real state with the empty gallery) and puts back its box
   and list. Neighbouring cases: Ctrl+Shift+Z past the empty run reaches the photos imported later;
   one more Ctrl+Shift+Z at the end does nothing and gives no notice.
   The REAL code taken from src/App.tsx is run (see trash-harness.mjs). */

import { creaApp, apiFinta, foto, t } from './trash-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const ripristinate = (app, da) => app.notifiche.slice(da).filter(([m]) => m === t.redoSuccess).length;
// ITALIANO: come handleGlobalTagsChange con foto in galleria: riquadro e foto cambiano insieme.
// ENGLISH: like handleGlobalTagsChange with photos in the gallery: box and photos change together.
const scriviTrigger = async (app, trigger) => {
    const prima = app.stato.globalTriggers;
    app.stato.globalTriggers = trigger;
    app.refs.globalTriggersRef.current = trigger;
    app.modifica(prev => prev.map(i => ({ ...i, tags: [...trigger, ...i.tags.filter(x => !trigger.includes(x) && !prima.includes(x))] })));
    await app.attendi();
};
// ITALIANO: come l'effetto dell'elenco dei tag del progetto con foto in galleria: un passo con le stesse foto.
// ENGLISH: like the project tag list effect with photos in the gallery: a step with the same photos.
const scriviElenco = async (app, elenco) => {
    app.refs.customProjectTagsRef.current = elenco;
    app.modifica(prev => [...prev]);
    await app.attendi();
};
const chiudiConLaX = async (app, id) => { app.modifica(prev => prev.filter(i => i.id !== id)); await app.attendi(); };
const svuota = async (app, id) => {
    app.cestina(id);
    await app.attendi();
    await app.render().handleEmptyTrash();
    await app.attendi(10);
};
const stato = (app) => ({ foto: app.vista(), trigger: app.stato.globalTriggers, elenco: app.refs.elencoRegistratoRef.current });

console.log('\n--- caso 1: trigger ed elenco scritti dopo la X su A, poi B svuotata ---');
{
    const app = creaApp([foto('A', { cestinata: false }), foto('B', { cestinata: false })], { api: apiFinta({ txtSulDisco: () => true }) });
    await app.attendi();
    await chiudiConLaX(app, 'A');
    await scriviElenco(app, ['mio tag']);
    await scriviTrigger(app, ['ohwx']);
    await svuota(app, 'B');
    const prima = stato(app);
    dice('premessa: galleria vuota, riquadro ["ohwx"], elenco ["mio tag"]', { foto: [], trigger: ['ohwx'], elenco: ['mio tag'] }, prima);
    app.render().handleUndo();
    await app.attendi(10);
    dice('Ctrl+Z: torna A con il riquadro e l\'elenco di allora (vuoti)', { foto: ['A'], trigger: [], elenco: [] }, stato(app));
    const n = app.notifiche.length;
    app.render().handleRedo();
    await app.attendi(10);
    dice('Ctrl+Shift+Z: galleria vuota con il riquadro e l\'elenco di prima', prima, stato(app));
    dice('...con un solo "Azione ripristinata"', 1, ripristinate(app, n));
    dice('...e la cronologia e\' sull\'ultimo passo', app.stato.history.length - 1, app.stato.historyIndex);
    const n2 = app.notifiche.length;
    app.render().handleRedo();
    await app.attendi(10);
    dice('un altro Ctrl+Shift+Z non cambia niente e non avvisa', [prima, 0], [stato(app), ripristinate(app, n2)]);

    // ITALIANO: caso vicino: foto importata dopo; Ctrl+Z due volte e Ctrl+Shift+Z due volte.
    // ENGLISH: neighbouring case: photo imported later; Ctrl+Z twice and Ctrl+Shift+Z twice.
    app.modifica(prev => [...prev, { ...foto('C', { cestinata: false }), tags: ['ohwx', 'tag C'] }]);
    await app.attendi();
    app.render().handleUndo();
    await app.attendi(10);
    dice('dopo l\'import di C, Ctrl+Z: galleria vuota con ohwx e "mio tag"', { foto: [], trigger: ['ohwx'], elenco: ['mio tag'] }, stato(app));
    app.render().handleUndo();
    await app.attendi(10);
    dice('altro Ctrl+Z: torna A, riquadro ed elenco vuoti', { foto: ['A'], trigger: [], elenco: [] }, stato(app));
    app.render().handleRedo();
    await app.attendi(10);
    dice('Ctrl+Shift+Z: galleria vuota con ohwx e "mio tag"', { foto: [], trigger: ['ohwx'], elenco: ['mio tag'] }, stato(app));
    app.render().handleRedo();
    await app.attendi(10);
    dice('altro Ctrl+Shift+Z: torna C, con ohwx e "mio tag"', { foto: ['C'], trigger: ['ohwx'], elenco: ['mio tag'] }, stato(app));
}

console.log('\n--- caso 2: trigger TOLTA prima dello svuotamento ---');
{
    const app = creaApp([foto('A', { cestinata: false }), foto('B', { cestinata: false })], { api: apiFinta({ txtSulDisco: () => true }) });
    await app.attendi();
    await scriviTrigger(app, ['ohwx']);
    await chiudiConLaX(app, 'A');
    await scriviTrigger(app, []);
    await svuota(app, 'B');
    dice('premessa: galleria vuota, riquadro []', { foto: [], trigger: [] }, { foto: app.vista(), trigger: app.stato.globalTriggers });
    app.render().handleUndo();
    await app.attendi(10);
    dice('Ctrl+Z: torna A con la trigger di allora', { foto: ['A'], trigger: ['ohwx'] }, { foto: app.vista(), trigger: app.stato.globalTriggers });
    app.render().handleRedo();
    await app.attendi(10);
    dice('Ctrl+Shift+Z: il riquadro torna [] (la trigger tolta non ritorna)', { foto: [], trigger: [] }, { foto: app.vista(), trigger: app.stato.globalTriggers });
    dice('...e anche il ricordo usato per le foto caricate dopo e\' []', [], app.refs.globalTriggersRef.current);
}

process.exit(esito());

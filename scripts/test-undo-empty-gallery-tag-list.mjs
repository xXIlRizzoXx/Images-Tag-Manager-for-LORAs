/* ITALIANO: PROVA DELL'ELENCO DEI TAG DEL PROGETTO CAMBIATO A GALLERIA VUOTA
   Ogni cambio del solo elenco dei tag del progetto diventa un passo della cronologia. A galleria
   vuota quel passo era vuoto e inutile (Ctrl+Z non ci si ferma mai), ma faceva due danni:
   1) dopo un Ctrl+Z di troppo (galleria vuota, Ctrl+Shift+Z riporta tutto) un tag scritto
      nell'elenco, «Pulisci tag inutilizzati» o un file aperto nell'editor dei file di tag
      tagliavano i passi da rifare: le foto e le loro modifiche non salvate non tornavano piu';
   2) un tag aggiunto PRIMA di caricare le foto lasciava un passo vuoto fra la galleria iniziale e
      l'import, che «Annulla lo svuotamento» poi riempiva con la sola foto tornata.
   Ora a galleria vuota il cambio dell'elenco non crea un passo: l'import dopo lo registra nel suo.
   Casi aggiunti dopo (problemi noti prima della 2.0.4):
   3) la X su un tag dell'elenco e «Elimina tutti i tag» a galleria vuota rifacevano l'elenco delle
      foto (vuoto ma nuovo) e quindi il passo vuoto che tagliava i passi da rifare;
   4) l'elenco portato in ogni passo confrontava le maiuscole: «Foo» e «foo» finivano insieme;
   5) le trigger word scritte o tolte a galleria vuota tornavano com'erano con Ctrl+Shift+Z.
   6) anche le trigger portate in ogni passo confrontavano le maiuscole: «Foo» e «foo» insieme nel riquadro;
   7) togliendo una trigger a galleria vuota spariva da ogni passo anche il tag uguale che la foto aveva
      gia' nel .txt o come tag normale: ora esce solo dove l'aveva messa la trigger.
   8) ...ma un tag scritto a mano (prima di una trigger scritta a galleria vuota, o dopo averlo tolto
      dalla foto) usciva lo stesso, e dopo un salvataggio, con oltre 50 passi, la trigger messa
      all'import restava in quasi tutti i passi.
   9) ...e con una cronologia di oltre 50 passi il tag scritto a mano usciva lo stesso: i passi in cui
      era stato scritto non c'erano piu', e la foto veniva confrontata con il .txt dell'import.
   10) una trigger scritta e poi tolta a galleria vuota lasciava il tag uguale del .txt davanti e con la grafia
      della trigger: tutte le foto erano da salvare.
   11) ...e con un'altra trigger gia' nel riquadro del passo riprendeva posto e grafia di un passo piu' vecchio.
   12) ...anche se quell'altra trigger era stata scritta a galleria vuota pure lei: la foto modificata e salvata dopo
      tornava da salvare, con il tag spostato e la grafia della trigger, che il Salva metteva nel .txt.
   Si eseguono i testi VERI di src/App.tsx con il banco di prova scripts/undo-harness.mjs.
   Uso:  node scripts/test-undo-empty-gallery-tag-list.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE PROJECT TAG LIST CHANGED WITH AN EMPTY GALLERY
   Every change of the project tag list alone becomes a history step. With an empty gallery that
   step was empty and useless (Ctrl+Z never stops there), but it did two kinds of harm:
   1) after one Ctrl+Z too many (empty gallery, Ctrl+Shift+Z brings everything back) a tag typed in
      the list, "Clean unused tags" or a file opened in the tag file editor cut the steps to redo:
      the photos and their unsaved edits never came back;
   2) a tag added BEFORE loading the photos left an empty step between the initial gallery and the
      import, which "Undo the emptying" then filled with the returned photo alone.
   Now with an empty gallery the list change makes no step: the import after records it in its own.
   Cases added later (known issues before 2.0.4):
   3) the X on a tag of the list and "Delete all tags" with an empty gallery rebuilt the photo list
      (empty but new) and so made the empty step that cut the steps to redo;
   4) the list carried into every step compared case: "Foo" and "foo" ended up together;
   5) trigger words typed or removed with an empty gallery went back to how they were on Ctrl+Shift+Z.
   6) the triggers carried into every step compared case too: "Foo" and "foo" together in the box;
   7) removing a trigger with an empty gallery also took from every step the equal tag the photo already
      had in its .txt or as an ordinary tag: now it only leaves where the trigger had put it.
   8) ...but a tag typed by hand (before a trigger typed with an empty gallery, or after removing it
      from the photo) left all the same, and after a save, with over 50 steps, the trigger set at
      import stayed in almost every step.
   9) ...and with a history over 50 steps the tag typed by hand left all the same: the steps where it
      had been typed were gone, and the photo was checked against the import's .txt.
   10) a trigger typed and then removed with an empty gallery left the equal tag of the .txt in front, spelled
      like the trigger: every photo had to be saved.
   11) ...and with another trigger already in the step's box it took back the place and spelling of an older step.
   12) ...even when that other trigger had been typed with an empty gallery too: the photo edited and saved later came
      back unsaved, with the tag moved and spelled like the trigger, and Save put that into the .txt.
   The REAL texts of src/App.tsx run on the scripts/undo-harness.mjs bench.
   Usage:  node scripts/test-undo-empty-gallery-tag-list.mjs      (exits with code 1 if anything is off) */

import { creaControlli } from './main-harness.mjs';
import { creaApp, foto } from './undo-harness.mjs';

const { dice, esito } = creaControlli();
const undo = async (r) => { r.render().handleUndo(); await r.attendi(); };
const redo = async (r) => { r.render().handleRedo(); await r.attendi(); };
const schermo = (r) => r.stato.images.map(f => f.id + ':' + f.tags.join('+'));

const passiDi = (r) => r.stato.history.map(p => p.map(f => f.id + ':' + f.tags.join('+')));

console.log('\n--- Ctrl+Z oltre l\'import, poi un tag nell\'elenco, poi Ctrl+Shift+Z ---');
{
    const r = creaApp([foto('a', ['ohwx']), foto('b', ['ohwx'])]);
    r.importa(); await r.attendi();
    r.modifica(prev => prev.map(f => f.id === 'a' ? { ...f, tags: [...f.tags, 'hat'] } : f)); await r.attendi();
    await undo(r); await undo(r);
    dice('premessa: due Ctrl+Z, galleria vuota', [], schermo(r));
    r.aggiungiAlProgetto('foo'); await r.attendi();
    dice('il tag scritto a galleria vuota non taglia i passi da rifare', 3, r.stato.history.length);
    await redo(r); await redo(r);
    dice('due Ctrl+Shift+Z: le foto tornano con la modifica non salvata', ['a:ohwx+hat', 'b:ohwx'], schermo(r));
    // ITALIANO: e «foo» resta nell'elenco: prima ogni Ctrl+Shift+Z rimetteva l'elenco salvato nel passo,
    //           che «foo» non l'aveva, e il tag spariva senza avviso.
    // ENGLISH: and "foo" stays in the list: every Ctrl+Shift+Z used to put back the list saved in the step,
    //          which did not have "foo", and the tag vanished with no notice.
    dice('due Ctrl+Shift+Z: «foo» resta nell\'elenco dei tag del progetto', ['foo'], r.stato.customProjectTags);
    await undo(r);
    dice('un Ctrl+Z dopo: «foo» resta ancora', ['foo'], r.stato.customProjectTags);
}

console.log('\n--- «Pulisci tag inutilizzati» a galleria vuota, un tag nuovo, poi Ctrl+Shift+Z ---');
{
    // ITALIANO: anche un tag TOLTO a galleria vuota resta tolto: l'elenco scritto dopo l'ultimo passo vale.
    // ENGLISH: a tag REMOVED with an empty gallery stays removed too: the list written after the last step wins.
    const r = creaApp([foto('a', ['ohwx'])]);
    r.aggiungiAlProgetto('vecchio'); await r.attendi();
    r.importa(); await r.attendi();
    r.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'hat'] }))); await r.attendi();
    await undo(r); await undo(r);
    dice('premessa: galleria vuota, l\'elenco ha «vecchio»', [[], ['vecchio']], [schermo(r), r.stato.customProjectTags]);
    r.render().handleCleanUnusedTags(); await r.attendi();
    r.aggiungiAlProgetto('nuovo'); await r.attendi();
    dice('premessa: l\'elenco ora ha solo «nuovo»', ['nuovo'], r.stato.customProjectTags);
    await redo(r); await redo(r);
    dice('due Ctrl+Shift+Z: le foto tornano e l\'elenco resta quello scritto dopo', [['a:ohwx+hat'], ['nuovo']], [schermo(r), r.stato.customProjectTags]);
}

console.log('\n--- tag aggiunto all\'elenco PRIMA di caricare le foto ---');
{
    const r = creaApp([foto('a', ['ohwx'])]);
    r.aggiungiAlProgetto('pre'); await r.attendi();
    dice('nessun passo vuoto in piu\' prima dell\'import', 1, r.stato.history.length);
    r.importa(); await r.attendi();
    dice('cronologia: galleria vuota, poi l\'import', [[], ['a']], r.stato.history.map(p => p.map(f => f.id)));
    dice('il passo dell\'import ricorda l\'elenco con «pre»', ['pre'], r.refs.customTagsHistoryRef.current[r.stato.historyIndex]);
    await undo(r);
    dice('Ctrl+Z fino a prima dell\'import: la galleria si svuota, l\'elenco resta', [[], ['pre']], [r.stato.images, r.stato.customProjectTags]);
}

console.log('\n--- X su un tag dell\'elenco a galleria vuota, poi Ctrl+Shift+Z ---');
{
    const r = creaApp([foto('a', ['ohwx'])]);
    r.aggiungiAlProgetto('vecchio'); await r.attendi();
    r.importa(); await r.attendi();
    r.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'hat'] }))); await r.attendi();
    await undo(r); await undo(r);
    dice('premessa: galleria vuota, l\'elenco ha «vecchio»', [[], ['vecchio']], [schermo(r), r.stato.customProjectTags]);
    r.render().handleDeleteTagFromProject('vecchio'); await r.attendi();
    dice('la X non taglia i passi da rifare', 3, r.stato.history.length);
    await redo(r); await redo(r);
    dice('due Ctrl+Shift+Z: la foto torna con la modifica non salvata, «vecchio» resta tolto', [['a:ohwx+hat'], []], [schermo(r), r.stato.customProjectTags]);
}

console.log('\n--- «Elimina tutti i tag» a galleria vuota, poi Ctrl+Shift+Z ---');
{
    const r = creaApp([foto('a', ['ohwx'])]);
    r.importa(); await r.attendi();
    r.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'hat'] }))); await r.attendi();
    await undo(r); await undo(r);
    r.render().handleDeleteAllTags(); await r.attendi();
    r.stato.confirmDialog.onConfirm(); await r.attendi();
    dice('«Elimina tutti i tag» non taglia i passi da rifare', 3, r.stato.history.length);
    await redo(r); await redo(r);
    dice('due Ctrl+Shift+Z: la foto torna con la modifica non salvata', ['a:ohwx+hat'], schermo(r));
}

console.log('\n--- maiuscole: «Foo» tolto con la X, galleria svuotata, poi «foo» scritto ---');
{
    const r = creaApp([foto('a', ['ohwx'])]);
    r.aggiungiAlProgetto('Foo'); await r.attendi();
    r.importa(); await r.attendi();
    r.render().handleDeleteTagFromProject('Foo'); await r.attendi();
    r.modifica(() => []); await r.attendi();
    r.aggiungiAlProgetto('foo'); await r.attendi();
    dice('ogni passo ha il tag una volta sola, con la grafia che aveva gia\'', [['Foo'], ['Foo'], ['foo'], ['foo']], r.refs.customTagsHistoryRef.current);
    await undo(r); await undo(r);
    dice('due Ctrl+Z: l\'elenco non mostra «Foo» e «foo» insieme', ['Foo'], r.stato.customProjectTags);
}

console.log('\n--- trigger scritta o tolta a galleria vuota, poi Ctrl+Shift+Z ---');
{
    // ITALIANO: il cambio vale per tutti i passi: riquadro e foto dicono la stessa cosa.
    // ENGLISH: the change holds for every step: box and photos say the same thing.
    // ITALIANO: `nelTxt` = «ohwx» e' anche nel .txt delle foto; se no ce l'ha messa la trigger all'import
    //           (originalTags senza «ohwx», come lo fa tagDiImport).
    // ENGLISH: `nelTxt` = "ohwx" is also in the photos' .txt; otherwise the trigger put it there at import
    //          (originalTags without "ohwx", as tagDiImport makes it).
    const preparata = async (nelTxt = false) => {
        const daTrigger = (f) => nelTxt ? f : { ...f, originalTags: f.originalTags.filter(t => t !== 'ohwx') };
        const r = creaApp([daTrigger(foto('a', ['ohwx'])), daTrigger(foto('b', ['ohwx', 'cat']))], { trigger: ['ohwx'] });
        r.importa(); await r.attendi();
        r.modifica(prev => prev.map(f => f.id === 'a' ? { ...f, tags: [...f.tags, 'hat'] } : f)); await r.attendi();
        await undo(r); await undo(r);
        return r;
    };
    const r = await preparata();
    r.render().handleGlobalTagsChange(['ohwx', 'sks']); await r.attendi();
    dice('la trigger scritta non taglia i passi da rifare', 3, r.stato.history.length);
    await redo(r); await redo(r);
    dice('due Ctrl+Shift+Z: la trigger scritta resta nel riquadro', ['ohwx', 'sks'], r.stato.globalTriggers);
    dice('...ed e\' sulle foto, dopo le altre trigger', ['a:ohwx+sks+hat', 'b:ohwx+sks+cat'], schermo(r));
    await undo(r);
    dice('un Ctrl+Z dopo: toglie «hat», la trigger resta', [['a:ohwx+sks', 'b:ohwx+sks+cat'], ['ohwx', 'sks']], [schermo(r), r.stato.globalTriggers]);

    const t2 = await preparata();
    t2.render().handleGlobalTagsChange([]); await t2.attendi();
    await redo(t2); await redo(t2);
    dice('trigger tolta a galleria vuota: non torna con Ctrl+Shift+Z', [[], ['a:hat', 'b:cat']], [t2.stato.globalTriggers, schermo(t2)]);

    // ITALIANO: decisione del 23/11: il tag uguale che le foto avevano gia' nel .txt resta in ogni passo;
    //           esce solo dal riquadro. Prima spariva da tutta la cronologia senza Ctrl+Z.
    // ENGLISH: decision of 23/11: the equal tag the photos already had in their .txt stays in every step;
    //          it only leaves the box. It used to vanish from the whole history with no Ctrl+Z.
    const t3 = await preparata(true);
    t3.render().handleGlobalTagsChange([]); await t3.attendi();
    dice('trigger tolta a galleria vuota: il tag del .txt resta nei passi', [['a:ohwx', 'b:ohwx+cat'], ['a:ohwx+hat', 'b:ohwx+cat']],
        [t3.stato.history[1].map(f => f.id + ':' + f.tags.join('+')), t3.stato.history[2].map(f => f.id + ':' + f.tags.join('+'))]);
    await redo(t3); await redo(t3);
    dice('...e due Ctrl+Shift+Z lo mostrano sulle foto, con il riquadro vuoto', [[], ['a:ohwx+hat', 'b:ohwx+cat']], [t3.stato.globalTriggers, schermo(t3)]);
}

console.log('\n--- trigger scritta e tolta a galleria vuota, foto con lo stesso tag nel .txt ---');
{
    // ITALIANO: il caso del revisore: la trigger scritta a galleria vuota non mette niente (la foto ha gia'
    //           «ohwx» dal .txt), quindi tolta non deve togliere niente.
    // ENGLISH: the reviewer's case: the trigger typed with an empty gallery puts nothing (the photo already
    //          has "ohwx" from its .txt), so removing it must remove nothing.
    const r = creaApp([foto('a', ['ohwx', 'cat'])]);
    r.importa(); await r.attendi();
    r.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'hat'] }))); await r.attendi();
    await undo(r); await undo(r);
    dice('premessa: galleria vuota, nessuna trigger', [[], []], [schermo(r), r.stato.globalTriggers]);
    r.render().handleGlobalTagsChange(['ohwx']); await r.attendi();
    r.render().handleGlobalTagsChange([]); await r.attendi();
    await redo(r); await redo(r);
    dice('due Ctrl+Shift+Z: «ohwx» del .txt c\'e\' ancora, il riquadro e\' vuoto', [['a:ohwx+cat+hat'], []], [schermo(r), r.stato.globalTriggers]);

    // ITALIANO: invece la trigger scritta a galleria vuota su una foto che non aveva il tag lo mette, e tolta lo toglie.
    // ENGLISH: whereas the trigger typed with an empty gallery on a photo without the tag puts it, and removed removes it.
    const s = creaApp([foto('a', ['cat'])]);
    s.importa(); await s.attendi();
    s.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'hat'] }))); await s.attendi();
    await undo(s); await undo(s);
    s.render().handleGlobalTagsChange(['ohwx']); await s.attendi();
    dice('la trigger scritta a galleria vuota va sulle foto dei passi', [['a:ohwx+cat'], ['a:ohwx+cat+hat']],
        [s.stato.history[1].map(f => f.id + ':' + f.tags.join('+')), s.stato.history[2].map(f => f.id + ':' + f.tags.join('+'))]);
    s.render().handleGlobalTagsChange([]); await s.attendi();
    await redo(s); await redo(s);
    dice('...e tolta a galleria vuota ne esce di nuovo', [['a:cat+hat'], []], [schermo(s), s.stato.globalTriggers]);
}

console.log('\n--- trigger scritta e tolta a galleria vuota: il tag che c\'era gia\' riprende grafia e posto ---');
{
    // ITALIANO: con «cat, SKS, dog» nel .txt la trigger «sks» lo metteva davanti con la sua grafia, e toltala restava
    //           li': tutte le foto erano da salvare, e Ctrl+Z non rimediava (il cambio vale per tutti i passi).
    // ENGLISH: with "cat, SKS, dog" in the .txt the trigger "sks" put it in front with its own spelling, and once
    //          removed it stayed there: every photo had to be saved, and Ctrl+Z was no remedy (the change holds for every step).
    const daSalvare = (r) => r.stato.images.filter(f => JSON.stringify(f.tags) !== JSON.stringify(f.originalTags)).length;
    const scrivi = async (r, l) => { r.render().handleGlobalTagsChange(l); await r.attendi(); };
    for (const [nome, tags, box = ['sks']] of [['altra grafia e in mezzo', ['cat', 'SKS', 'dog']], ['solo il posto', ['cat', 'sks', 'dog']],
        ['due trigger insieme', ['OHWX', 'cat', 'SKS'], ['sks', 'ohwx']], ['controllo: senza quel tag', ['cat', 'dog']]]) {
        const r = creaApp([foto('a', tags), foto('b', ['x', ...tags])]);
        r.importa(); await r.attendi(); await undo(r);
        await scrivi(r, box); await scrivi(r, []); await redo(r);
        dice(`${nome}: foto come nel .txt, riquadro vuoto, niente da salvare`, [['a:' + tags.join('+'), 'b:x+' + tags.join('+')], [], 0], [schermo(r), r.stato.globalTriggers, daSalvare(r)]);
    }

    // ITALIANO: due trigger scritte una dopo l'altra, tolte una alla volta nei due ordini.
    // ENGLISH: two triggers typed one after the other, removed one at a time in both orders.
    for (const [resta, prima] of [['ohwx', 'ohwx+cat+SKS+dog'], ['sks', 'sks+OHWX+cat+dog']]) {
        const r = creaApp([foto('a', ['OHWX', 'cat', 'SKS', 'dog'])]);
        r.importa(); await r.attendi(); await undo(r);
        await scrivi(r, ['sks']); await scrivi(r, ['sks', 'ohwx']); await scrivi(r, [resta]);
        dice(`resta «${resta}»: davanti lei, l'altro tag al suo posto`, [[], ['a:' + prima]], passiDi(r));
        await scrivi(r, []); await redo(r);
        dice('...e tolta anche lei tutto come nel .txt', [['a:OHWX+cat+SKS+dog'], 0], [schermo(r), daSalvare(r)]);
    }

    // ITALIANO: ogni passo riprende il SUO posto: nel terzo l'utente aveva spostato il tag in fondo. La foto senza il
    //           tag lo perde con la trigger.
    // ENGLISH: every step takes back ITS OWN place: in the third the user had moved the tag to the end. The photo without
    //          the tag loses it with the trigger.
    const m = creaApp([foto('a', ['cat', 'SKS', 'dog']), foto('b', ['dog'])]);
    m.importa(); await m.attendi();
    m.modifica(prev => prev.map(f => f.id === 'a' ? { ...f, tags: ['cat', 'dog', 'SKS'] } : f)); await m.attendi();
    m.modifica(prev => prev.map(f => f.id === 'a' ? { ...f, tags: ['SKS', 'cat', 'dog'] } : f)); await m.attendi();
    await undo(m); await undo(m); await undo(m);
    await scrivi(m, ['sks']); await scrivi(m, []);
    const attesi = [[], ['a:cat+SKS+dog', 'b:dog'], ['a:cat+dog+SKS', 'b:dog'], ['a:SKS+cat+dog', 'b:dog']];
    dice('tag spostato a mano in un passo dopo: ogni passo resta com\'era', attesi, passiDi(m));
    await scrivi(m, ['sks']); await scrivi(m, []);
    dice('...anche al secondo giro', attesi, passiDi(m));

    // ITALIANO: la foto modificata mentre la trigger c'era e' una copia nuova: vale il ricordo del passo prima.
    // ENGLISH: the photo edited while the trigger was there is a new copy: the record of the step before holds.
    const h = creaApp([foto('a', ['cat', 'SKS', 'dog'])]);
    h.importa(); await h.attendi(); await undo(h);
    await scrivi(h, ['sks']); await redo(h);
    h.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'hat'] }))); await h.attendi();
    await undo(h); await undo(h); await scrivi(h, []);
    dice('foto modificata con la trigger nel riquadro: il tag torna al suo posto anche li\'', [[], ['a:cat+SKS+dog'], ['a:cat+SKS+dog+hat']], passiDi(h));

    // ITALIANO: dopo un Salva con la trigger il .txt e' «sks, cat, dog»: rimetterlo com'era farebbe risultare da salvare
    //           una foto salvata.
    // ENGLISH: after a Save with the trigger the .txt is "sks, cat, dog": putting it back as it was would make a saved
    //          photo look unsaved.
    const s = creaApp([foto('a', ['cat', 'SKS', 'dog'])]);
    s.importa(); await s.attendi(); await undo(s);
    await scrivi(s, ['sks']); await redo(s);
    s.refs.isUndoRedoAction.current = true;
    s.modifica(prev => prev.map(f => ({ ...f, originalTags: [...f.tags] }))); await s.attendi();
    await undo(s); await scrivi(s, []); await redo(s);
    dice('salvata con la trigger: resta com\'e\' nel .txt di adesso', [['a:sks+cat+dog'], 0], [schermo(s), daSalvare(s)]);
}

console.log('\n--- trigger tolta a galleria vuota: tag messo a mano prima della trigger ---');
{
    // ITALIANO: «a» aveva «ohwx» come tag normale (scritto a mano) prima che diventasse trigger: resta.
    //           «b» l'ha avuto dalla trigger: esce. In ogni passo, anche in quelli prima della trigger.
    // ENGLISH: "a" had "ohwx" as an ordinary tag (typed by hand) before it became a trigger: it stays.
    //          "b" got it from the trigger: it leaves. In every step, also those before the trigger.
    const r = creaApp([foto('a', ['cat']), foto('b', ['dog'])]);
    r.importa(); await r.attendi();
    r.modifica(prev => prev.map(f => f.id === 'a' ? { ...f, tags: [...f.tags, 'ohwx'] } : f)); await r.attendi();
    r.render().handleGlobalTagsChange(['ohwx']); await r.attendi();
    dice('premessa: la trigger con le foto in galleria', ['a:ohwx+cat', 'b:ohwx+dog'], schermo(r));
    r.modifica(() => []); await r.attendi();
    r.render().handleGlobalTagsChange([]); await r.attendi();
    const passi = r.stato.history.map(p => p.map(f => f.id + ':' + f.tags.join('+')));
    dice('ogni passo: «ohwx» resta su «a», esce da «b»', [[], ['a:cat', 'b:dog'], ['a:cat+ohwx', 'b:dog'], ['a:ohwx+cat', 'b:dog'], []], passi);
    dice('...e nessun riquadro dei passi ha piu\' «ohwx»', [[], [], [], [], []], r.refs.triggerHistoryRef.current);
    await undo(r);
    dice('Ctrl+Z: le foto tornano senza la trigger messa dal riquadro', [['a:ohwx+cat', 'b:dog'], []], [schermo(r), r.stato.globalTriggers]);
}

console.log('\n--- trigger tolta a galleria vuota con un\'altra grafia ---');
{
    // ITALIANO: il passo ha «Foo» (con la sua grafia), il riquadro di adesso «foo»: togliendo «foo» esce anche «Foo».
    // ENGLISH: the step has "Foo" (with its spelling), the current box "foo": removing "foo" removes "Foo" too.
    const r = creaApp([foto('a', ['x'])]);
    r.importa(); await r.attendi();
    r.render().handleGlobalTagsChange(['Foo']); await r.attendi();
    r.render().handleGlobalTagsChange([]); await r.attendi();
    r.modifica(() => []); await r.attendi();
    r.render().handleGlobalTagsChange(['foo']); await r.attendi();
    dice('ogni riquadro ha la trigger una volta sola, con la grafia che aveva gia\'', [['foo'], ['foo'], ['Foo'], ['foo'], ['foo']], r.refs.triggerHistoryRef.current);
    await undo(r); await undo(r);
    dice('due Ctrl+Z: il riquadro non mostra «Foo» e «foo» insieme', [['Foo'], ['a:Foo+x']], [r.stato.globalTriggers, schermo(r)]);
    await redo(r); await redo(r);
    dice('premessa: di nuovo a galleria vuota con «foo»', [[], ['foo']], [schermo(r), r.stato.globalTriggers]);
    r.render().handleGlobalTagsChange([]); await r.attendi();
    dice('tolta «foo»: esce da ogni riquadro e da ogni foto, anche scritta «Foo»', [[[], [], [], [], []], [[], ['a:x'], ['a:x'], ['a:x'], []]],
        [r.refs.triggerHistoryRef.current, r.stato.history.map(p => p.map(f => f.id + ':' + f.tags.join('+')))]);
}

// ITALIANO: una foto la cui trigger «ohwx» l'ha messa l'import (il suo .txt non l'ha), come tagDiImport.
// ENGLISH: a photo whose trigger "ohwx" was put by the import (its .txt does not have it), as tagDiImport does.
const conTriggerDiImport = (id, tags) => ({ ...foto(id, tags), originalTags: tags.filter(t => t !== 'ohwx') });

console.log('\n--- trigger scritta e tolta a galleria vuota dopo un tag scritto a mano ---');
{
    // ITALIANO: il caso S1 della revisione: «ohwx» scritto a mano al secondo passo, poi Ctrl+Z fino alla galleria
    //           vuota, trigger «ohwx» scritta e tolta. Resta dove era scritto a mano, esce dove l'ha messo la trigger.
    // ENGLISH: the review's S1 case: "ohwx" typed by hand at the second step, then Ctrl+Z down to the empty gallery,
    //          trigger "ohwx" typed and removed. It stays where it was typed by hand, it leaves where the trigger put it.
    const r = creaApp([foto('a', ['cat'])]);
    r.importa(); await r.attendi();
    r.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'ohwx'] }))); await r.attendi();
    r.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'hat'] }))); await r.attendi();
    await undo(r); await undo(r); await undo(r);
    dice('premessa: galleria vuota, «ohwx» scritto a mano dal secondo passo', [[], ['a:cat'], ['a:cat+ohwx'], ['a:cat+ohwx+hat']], passiDi(r));
    r.render().handleGlobalTagsChange(['ohwx']); await r.attendi();
    r.render().handleGlobalTagsChange([]); await r.attendi();
    dice('tolta: esce solo dal passo dove l\'aveva messa la trigger', [[], ['a:cat'], ['a:cat+ohwx'], ['a:cat+ohwx+hat']], passiDi(r));
    await redo(r); await redo(r); await redo(r);
    dice('tre Ctrl+Shift+Z: il tag scritto a mano c\'e\' ancora, il riquadro e\' vuoto', [['a:cat+ohwx+hat'], []], [schermo(r), r.stato.globalTriggers]);

    // ITALIANO: due giri di trigger scritta e tolta, con una modifica normale in mezzo: vale lo stesso.
    // ENGLISH: two rounds of trigger typed and removed, with an ordinary edit in between: the same holds.
    const s = creaApp([foto('a', ['cat']), foto('b', ['dog'])]);
    s.importa(); await s.attendi();
    s.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, f.id === 'a' ? 'ohwx' : 'hat'] }))); await s.attendi();
    await undo(s); await undo(s);
    s.render().handleGlobalTagsChange(['ohwx']); await s.attendi();
    await redo(s); await redo(s);
    s.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'sun'] }))); await s.attendi();
    s.modifica(() => []); await s.attendi();
    s.render().handleGlobalTagsChange([]); await s.attendi();
    s.render().handleGlobalTagsChange(['ohwx']); await s.attendi();
    s.render().handleGlobalTagsChange([]); await s.attendi();
    dice('due giri: «ohwx» resta su «a» (a mano) dal secondo passo, esce da «b» ovunque',
        [[], ['a:cat', 'b:dog'], ['a:cat+ohwx', 'b:dog+hat'], ['a:cat+ohwx+sun', 'b:dog+hat+sun'], []], passiDi(s));
}

console.log('\n--- trigger dell\'import tolta dalla foto e riscritta a mano ---');
{
    // ITALIANO: il caso S2: la trigger «ohwx» c'e' dall'import, l'utente la toglie dalla foto e poi riscrive «ohwx» a mano.
    // ENGLISH: the S2 case: the trigger "ohwx" is there from the import, the user removes it from the photo, then types "ohwx" by hand.
    const r = creaApp([conTriggerDiImport('a', ['ohwx', 'cat'])], { trigger: ['ohwx'] });
    r.importa(); await r.attendi();
    r.modifica(prev => prev.map(f => ({ ...f, tags: f.tags.filter(t => t !== 'ohwx') }))); await r.attendi();
    r.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'ohwx'] }))); await r.attendi();
    r.modifica(() => []); await r.attendi();
    r.render().handleGlobalTagsChange([]); await r.attendi();
    dice('esce dal passo dell\'import, resta dove l\'utente l\'ha riscritta', [[], ['a:cat'], ['a:cat'], ['a:cat+ohwx'], []], passiDi(r));
}

console.log('\n--- trigger dell\'import tolta a galleria vuota dopo un salvataggio ---');
{
    // ITALIANO: il caso della revisione: dopo «Salva» il .txt ha la trigger (originalTags la contiene). Con pochi
    //           passi o con oltre 50 (il passo dell'import non c'e' piu') la trigger esce da tutti i passi.
    // ENGLISH: the review's case: after "Save" the .txt holds the trigger (originalTags contains it). With few
    //          steps or with over 50 (the import step is gone) the trigger leaves every step.
    for (const n of [3, 55]) {
        const r = creaApp([conTriggerDiImport('a', ['ohwx', 'cat'])], { trigger: ['ohwx'] });
        r.importa(); await r.attendi();
        // ITALIANO: come performSave: originalTags = i tag scritti, senza passo.
        // ENGLISH: like performSave: originalTags = the tags written, no step.
        r.refs.isUndoRedoAction.current = true;
        r.modifica(prev => prev.map(f => ({ ...f, originalTags: [...f.tags] }))); await r.attendi();
        for (let k = 0; k < n; k++) { r.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 't' + k] }))); await r.attendi(); }
        r.modifica(() => []); await r.attendi();
        r.render().handleGlobalTagsChange([]); await r.attendi();
        dice(`${n} modifiche dopo il salvataggio: nessun passo ha piu' «ohwx»`, 0, passiDi(r).filter(p => p.some(x => /ohwx/.test(x))).length);
    }
}

console.log('\n--- trigger tolta a galleria vuota: maiuscole e foto importate dopo ---');
{
    // ITALIANO: la trigger «OHWX» messa all'import su «a» (il .txt non l'ha) e su «b» il cui .txt ha «ohwx»; poi
    //           «c» importata dopo (il .txt non l'ha). Esce da «a» e «c», resta su «b»: e' del suo .txt.
    // ENGLISH: the trigger "OHWX" set at import on "a" (the .txt lacks it) and on "b" whose .txt has "ohwx"; then
    //          "c" imported later (the .txt lacks it). It leaves "a" and "c", it stays on "b": it belongs to its .txt.
    const r = creaApp([{ ...foto('a', ['OHWX', 'cat']), originalTags: ['cat'] }, { ...foto('b', ['OHWX', 'dog']), originalTags: ['ohwx', 'dog'] }], { trigger: ['OHWX'] });
    r.importa(); await r.attendi();
    r.modifica(prev => [...prev, { ...foto('c', ['OHWX', 'cow']), originalTags: ['cow'] }]); await r.attendi();
    r.modifica(() => []); await r.attendi();
    r.render().handleGlobalTagsChange([]); await r.attendi();
    dice('«a» e «c» perdono la trigger, «b» la tiene', [[], ['a:cat', 'b:OHWX+dog'], ['a:cat', 'b:OHWX+dog', 'c:cow'], []], passiDi(r));

    // ITALIANO: «OHWX» scritto a mano, poi la trigger «ohwx» scritta e tolta a galleria vuota: il tag a mano resta.
    // ENGLISH: "OHWX" typed by hand, then the trigger "ohwx" typed and removed with an empty gallery: the hand tag stays.
    const s = creaApp([foto('a', ['cat'])]);
    s.importa(); await s.attendi();
    s.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'OHWX'] }))); await s.attendi();
    await undo(s); await undo(s);
    s.render().handleGlobalTagsChange(['ohwx']); await s.attendi();
    s.render().handleGlobalTagsChange([]); await s.attendi();
    dice('il tag a mano con un\'altra grafia resta, quello della trigger esce', [[], ['a:cat'], ['a:cat+OHWX']], passiDi(s));
}

console.log('\n--- trigger tolta a galleria vuota con una cronologia corta e con una oltre 50 passi ---');
{
    // ITALIANO: lo stesso gesto deve dare lo stesso esito con 3 e con 55 modifiche (oltre 50 passi il passo dell'import e
    //           quelli in cui l'utente ha scritto il tag a mano escono dalla cronologia). Prima, con 55, la foto del primo
    //           passo rimasto veniva confrontata con il .txt dell'import e il tag scritto a mano usciva da tutti i passi.
    // ENGLISH: the same gesture must give the same outcome with 3 and with 55 edits (over 50 steps the import step and
    //          the ones where the user typed the tag by hand leave the history). With 55 the photo of the first step left
    //          used to be checked against the import's .txt, and the tag typed by hand left every step.
    const conOhwx = (r) => passiDi(r).filter(p => p.some(x => /ohwx/.test(x))).length;
    const conFoto = (r) => passiDi(r).filter(p => p.length > 0).length;
    const ultimoConFoto = (r) => passiDi(r).filter(p => p.length > 0).at(-1);
    for (const n of [3, 55]) {
        // ITALIANO: T1, la trigger dell'import tolta dalla foto e riscritta a mano, poi n modifiche. Esce solo dal passo
        //           dell'import (se c'e' ancora), resta dove l'utente l'ha riscritta.
        // ENGLISH: T1, the import's trigger removed from the photo and typed again by hand, then n edits. It only leaves
        //          the import step (if still there), it stays where the user typed it again.
        const r = creaApp([conTriggerDiImport('a', ['ohwx', 'cat'])], { trigger: ['ohwx'] });
        r.importa(); await r.attendi();
        r.modifica(prev => prev.map(f => ({ ...f, tags: f.tags.filter(t => t !== 'ohwx') }))); await r.attendi();
        r.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'ohwx'] }))); await r.attendi();
        for (let k = 0; k < n; k++) { r.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 't' + k] }))); await r.attendi(); }
        r.modifica(() => []); await r.attendi();
        r.render().handleGlobalTagsChange([]); await r.attendi();
        dice(`T1, ${n} modifiche: «ohwx» scritta a mano resta in ogni passo dopo la riscrittura`, n === 3 ? 4 : 49, conOhwx(r));
        dice(`T1, ${n} modifiche: l'ultimo passo con la foto ha ancora «ohwx»`, true, ultimoConFoto(r).some(x => /ohwx/.test(x)));

        // ITALIANO: T2, «ohwx» scritto a mano, poi la trigger «ohwx» scritta con le foto, poi n modifiche: resta ovunque.
        // ENGLISH: T2, "ohwx" typed by hand, then the trigger "ohwx" typed with the photos, then n edits: it stays everywhere.
        const s = creaApp([foto('a', ['cat'])]);
        s.importa(); await s.attendi();
        s.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'ohwx'] }))); await s.attendi();
        s.render().handleGlobalTagsChange(['ohwx']); await s.attendi();
        for (let k = 0; k < n; k++) { s.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 't' + k] }))); await s.attendi(); }
        s.modifica(() => []); await s.attendi();
        s.render().handleGlobalTagsChange([]); await s.attendi();
        dice(`T2, ${n} modifiche: «ohwx» scritto a mano prima della trigger resta in ogni passo dove c'era`,
            [n === 3 ? 5 : 49, n === 3 ? 6 : 49], [conOhwx(s), conFoto(s)]);

        // ITALIANO: T3, come T1 ma con un Salva subito dopo la riscrittura a mano.
        // ENGLISH: T3, like T1 but with a Save right after typing it again by hand.
        const u = creaApp([conTriggerDiImport('a', ['ohwx', 'cat'])], { trigger: ['ohwx'] });
        u.importa(); await u.attendi();
        u.modifica(prev => prev.map(f => ({ ...f, tags: f.tags.filter(t => t !== 'ohwx') }))); await u.attendi();
        u.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'ohwx'] }))); await u.attendi();
        u.refs.isUndoRedoAction.current = true;
        u.modifica(prev => prev.map(f => ({ ...f, originalTags: [...f.tags] }))); await u.attendi();
        for (let k = 0; k < n; k++) { u.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 't' + k] }))); await u.attendi(); }
        u.modifica(() => []); await u.attendi();
        u.render().handleGlobalTagsChange([]); await u.attendi();
        dice(`T3, ${n} modifiche con un salvataggio: «ohwx» scritta a mano resta`, n === 3 ? 4 : 49, conOhwx(u));
        dice(`T3, ${n} modifiche con un salvataggio: l'ultimo passo con la foto ha ancora «ohwx»`, true, ultimoConFoto(u).some(x => /ohwx/.test(x)));

        // ITALIANO: T5, la trigger scritta a galleria vuota, Ctrl+Shift+Z, Salva, n modifiche: e' della trigger, esce ovunque.
        // ENGLISH: T5, the trigger typed with an empty gallery, Ctrl+Shift+Z, Save, n edits: it is the trigger's, it leaves everywhere.
        const v = creaApp([foto('a', ['cat'])]);
        v.importa(); await v.attendi();
        await undo(v);
        v.render().handleGlobalTagsChange(['ohwx']); await v.attendi();
        await redo(v);
        v.refs.isUndoRedoAction.current = true;
        v.modifica(prev => prev.map(f => ({ ...f, originalTags: [...f.tags] }))); await v.attendi();
        for (let k = 0; k < n; k++) { v.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 't' + k] }))); await v.attendi(); }
        v.modifica(() => []); await v.attendi();
        v.render().handleGlobalTagsChange([]); await v.attendi();
        dice(`T5, ${n} modifiche: la trigger scritta a galleria vuota esce da tutti i passi`, 0, conOhwx(v));
    }

    // ITALIANO: T4, la trigger tolta dal riquadro con le foto, riscritta a mano, poi rimessa come trigger: esce solo dal
    //           passo dell'import.
    // ENGLISH: T4, the trigger removed from the box with the photos, typed again by hand, then set as a trigger again: it
    //          only leaves the import step.
    const r = creaApp([conTriggerDiImport('a', ['ohwx', 'cat'])], { trigger: ['ohwx'] });
    r.importa(); await r.attendi();
    r.render().handleGlobalTagsChange([]); await r.attendi();
    r.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'ohwx'] }))); await r.attendi();
    r.render().handleGlobalTagsChange(['ohwx']); await r.attendi();
    r.modifica(() => []); await r.attendi();
    r.render().handleGlobalTagsChange([]); await r.attendi();
    dice('T4: esce dal passo dell\'import, resta dove era scritta a mano', [[], ['a:cat'], ['a:cat'], ['a:cat+ohwx'], ['a:ohwx+cat'], []], passiDi(r));
}

console.log('\n--- lo stesso con un\'altra trigger gia\' nel riquadro, e i tag cambiati e salvati dopo ---');
{
    // ITALIANO: `passi` = le modifiche ai tag dopo la trigger ohwx; poi Salva, Ctrl+Z fino alla galleria vuota, sks scritta e
    //           tolta (o con wlop in mezzo), e tutto rifatto: la foto deve essere quella di prima, gia' salvata.
    // ENGLISH: `passi` = the tag edits after the trigger ohwx; then Save, Ctrl+Z down to the empty gallery, sks typed and
    //          removed (or with wlop in between), and everything redone: the photo must be the earlier one, already saved.
    const giro = async (tags, trigger, passi, aVuoto = [['sks'], []], salva = true) => {
        const r = creaApp([foto('a', tags)]);
        r.importa(); await r.attendi();
        if (trigger.length > 0) { r.render().handleGlobalTagsChange(trigger); await r.attendi(); }
        for (const f of passi) { r.modifica(prev => prev.map(x => ({ ...x, tags: f(x.tags) }))); await r.attendi(); }
        if (salva) { r.refs.isUndoRedoAction.current = true; r.modifica(prev => prev.map(x => ({ ...x, originalTags: [...x.tags] }))); await r.attendi(); }
        const n = r.stato.history.length - 1, prima = passiDi(r);
        for (let k = 0; k < n; k++) await undo(r);
        for (const l of aVuoto) { r.render().handleGlobalTagsChange(l); await r.attendi(); }
        for (let k = 0; k < n; k++) await redo(r);
        const f = r.stato.images[0];
        return [f.tags, JSON.stringify(f.tags) === JSON.stringify(f.originalTags), JSON.stringify(passiDi(r)) === JSON.stringify(prima)];
    };
    const TXT = ['cat', 'SKS', 'dog'];
    dice('ohwx nel riquadro, SKS diventata sks e spostata: torna salvata e identica', [['ohwx', 'sks', 'cat', 'dog', 'hat'], true, true],
        await giro(TXT, ['ohwx'], [() => ['ohwx', 'sks', 'cat', 'dog', 'hat']]));
    dice('ohwx nel riquadro, SKS tolta e poi riscritta sks: idem', [['ohwx', 'cat', 'dog', 'sks'], true, true],
        await giro(TXT, ['ohwx'], [l => l.filter(x => x !== 'SKS'), l => [...l, 'sks']]));
    dice('ohwx nel riquadro, il tag solo spostato: idem', [['ohwx', 'cat', 'dog', 'sks'], true, true],
        await giro(['cat', 'sks', 'dog'], ['ohwx'], [() => ['ohwx', 'cat', 'dog', 'sks']]));
    dice('...e senza salvare: torna identica', [['ohwx', 'cat', 'dog', 'sks'], false, true],
        await giro(TXT, ['ohwx'], [() => ['ohwx', 'cat', 'dog', 'sks']], undefined, false));
    dice('due trigger a galleria vuota, scritte una alla volta e tolte: idem', [['ohwx', 'cat', 'dog', 'sks'], true, true],
        await giro(TXT, ['ohwx'], [() => ['ohwx', 'cat', 'dog', 'sks']], [['sks'], ['sks', 'cat'], ['cat'], []]));
    dice('controllo, senza ohwx: come prima', [['sks', 'cat', 'dog', 'hat'], true, true],
        await giro(TXT, [], [() => ['sks', 'cat', 'dog', 'hat']]));
}

console.log('\n--- due trigger scritte a galleria vuota, una prima e una dopo la modifica della foto (Salva vero) ---');
{
    // ITALIANO: foto «cat, dog, hat» importata; `prima` scritta nel riquadro a galleria vuota; la modifica (con l'ordine di
    //           updateImageTags: trigger davanti, poi alfabetico) e il Salva; di nuovo a galleria vuota, `dopo` scritta e
    //           tolta; Ctrl+Shift+Z fino in fondo. Restituisce i tag, se e' salvata, e cosa scrive un altro Salva.
    // ENGLISH: photo "cat, dog, hat" imported; `prima` typed in the box with an empty gallery; the edit (in updateImageTags'
    //          order: triggers in front, then alphabetical) and Save; empty gallery again, `dopo` typed and removed;
    //          Ctrl+Shift+Z to the end. Returns the tags, whether it is saved, and what another Save writes.
    const giro = async (prima, tags, dopo, salva = true) => {
        const scritti = [], dir = { isSameEntry: async (a) => a === dir };
        dir.getFileHandle = async () => ({ createWritable: async () => ({ write: async (s) => { scritti.push(String(s)); }, close: async () => { } }) });
        const r = creaApp([foto('a', ['cat', 'dog', 'hat'], dir)]);
        const riquadro = async (l) => { r.render().handleGlobalTagsChange(l); await r.attendi(); };
        r.importa(); await r.attendi(); await undo(r);
        if (prima.length > 0) await riquadro(prima);
        await redo(r);
        r.modifica(p => p.map(x => ({ ...x, tags: [...tags] }))); await r.attendi();
        if (salva) { await r.render().handleSaveChanges(); await r.attendi(); }
        let n = 0;
        for (; r.stato.images.length > 0 && n < 9; n++) await undo(r);
        await riquadro([...prima, dopo]); await riquadro(prima);
        for (let k = 0; k < n; k++) await redo(r);
        const f = r.stato.images[0];
        scritti.length = 0;
        const salvata = JSON.stringify(f.tags) === JSON.stringify(f.originalTags);
        if (salva) { await r.render().handleSaveChanges(); await r.attendi(); }
        return [f.tags, salvata, scritti];
    };
    const CAT = ['sks', 'Cat', 'dog', 'hat'];
    dice('cat riscritto «Cat» e salvato: resta «Cat», salvata, niente da scrivere', [CAT, true, []], await giro(['sks'], CAT, 'cat'));
    dice('aggiunto new, poi la trigger hat: il tag resta al suo posto', [['sks', 'cat', 'dog', 'hat', 'new'], true, []], await giro(['sks'], ['sks', 'cat', 'dog', 'hat', 'new'], 'hat'));
    dice('senza salvare: gli stessi tag, ancora da salvare', [CAT, false, []], await giro(['sks'], CAT, 'cat', false));
    dice('controllo, senza sks scritta prima', [['Cat', 'dog', 'hat'], true, []], await giro([], ['Cat', 'dog', 'hat'], 'cat'));
}

console.log('\n--- quello che NON deve cambiare ---');
{
    // ITALIANO: a galleria piena il cambio del solo elenco resta un passo, e Ctrl+Z lo toglie.
    // ENGLISH: with photos in the gallery a list-only change is still a step, and Ctrl+Z removes it.
    const r = creaApp([foto('a', ['ohwx'])]);
    r.importa(); await r.attendi();
    const passi = r.stato.history.length;
    r.aggiungiAlProgetto('foo'); await r.attendi();
    dice('galleria piena: il tag dell\'elenco e\' un passo', passi + 1, r.stato.history.length);
    await undo(r);
    dice('Ctrl+Z toglie «foo», la foto resta', [['a:ohwx'], []], [schermo(r), r.stato.customProjectTags]);
}
{
    // ITALIANO: a galleria piena la X, «Elimina tutti i tag» e le trigger restano passi, e Ctrl+Z li toglie.
    // ENGLISH: with photos in the gallery the X, "Delete all tags" and the triggers are still steps, and Ctrl+Z removes them.
    const r = creaApp([foto('a', ['ohwx', 'cat'])], { trigger: ['ohwx'] });
    r.importa(); await r.attendi();
    const passi = r.stato.history.length;
    r.render().handleDeleteTagFromProject('cat'); await r.attendi();
    dice('galleria piena: la X e\' un passo e toglie il tag dalla foto', [passi + 1, ['a:ohwx']], [r.stato.history.length, schermo(r)]);
    await undo(r);
    dice('Ctrl+Z rimette il tag', ['a:ohwx+cat'], schermo(r));
    r.render().handleDeleteAllTags(); await r.attendi();
    r.stato.confirmDialog.onConfirm(); await r.attendi();
    dice('galleria piena: «Elimina tutti i tag» e\' un passo, la trigger resta', ['a:ohwx'], schermo(r));
    await undo(r);
    dice('Ctrl+Z rimette i tag', ['a:ohwx+cat'], schermo(r));
    const prima = r.stato.history.slice(0, r.stato.historyIndex + 1).map(p => p.map(f => f.tags.join('+')));
    r.render().handleGlobalTagsChange(['ohwx', 'sks']); await r.attendi();
    dice('galleria piena: la trigger nuova va sulla foto', ['a:ohwx+sks+cat'], schermo(r));
    dice('...e i passi di prima non cambiano', prima, r.stato.history.slice(0, prima.length).map(p => p.map(f => f.tags.join('+'))));
    await undo(r);
    dice('Ctrl+Z toglie la trigger dal riquadro e dalla foto', [['ohwx'], ['a:ohwx+cat']], [r.stato.globalTriggers, schermo(r)]);
}

process.exit(esito());

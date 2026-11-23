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
   The REAL texts of src/App.tsx run on the scripts/undo-harness.mjs bench.
   Usage:  node scripts/test-undo-empty-gallery-tag-list.mjs      (exits with code 1 if anything is off) */

import { creaControlli } from './main-harness.mjs';
import { creaApp, foto } from './undo-harness.mjs';

const { dice, esito } = creaControlli();
const undo = async (r) => { r.render().handleUndo(); await r.attendi(); };
const redo = async (r) => { r.render().handleRedo(); await r.attendi(); };
const schermo = (r) => r.stato.images.map(f => f.id + ':' + f.tags.join('+'));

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

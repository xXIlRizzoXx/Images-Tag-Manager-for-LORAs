/* ITALIANO: PROVA DELL'ORIGINE DEI TAG DELLE TRIGGER NELLE FOTO COPIATE DENTRO LA CRONOLOGIA
   Togliendo una trigger a galleria vuota esce dai passi solo dove l'aveva messa la trigger, non dove
   la foto aveva gia' quel tag nel .txt o dove era stato scritto a mano (decisione del 23/11/2026).
   L'origine sta in una WeakMap legata agli oggetti delle foto (segnaTagDelleTrigger, segnaPassoNuovo).
   Alcune strade copiano una foto dentro i passi della cronologia senza farne uno nuovo: la ricarica
   di una foto ritoccata fuori (rifai), la cartella ricollegata (collega), le gemelle dello stesso
   .txt allineate al Salva (allinea), le foto rimesse da «Annulla lo svuotamento». Le copie nascevano
   senza segno: alla modifica dopo, o nei passi rimasti oltre i 50, venivano confrontate con il .txt
   dell'import e un tag uguale alla trigger scritto a mano era preso per della trigger e tolto, con
   una cronologia corta dopo una modifica e con oltre 50 passi anche senza.
   Ora ogni copia prende il segno dell'oggetto da cui nasce (portaSegno), ristretto ai suoi tag.
   Casi: R1 (trigger dell'import tolta dalla foto e riscritta a mano), R2 (scritto a mano, poi la
   trigger scritta con le foto) e R0 (trigger dell'import mai toccata: deve uscire), con 3 e 55
   modifiche, con e senza una modifica dopo la ricarica; G (gemella con il tag scritto a mano,
   allineata dal «Salva file .txt» dell'altra), con 3 e 55 modifiche; A (foto rimessa da «Annulla lo
   svuotamento»: il suo segno, anche dopo una modifica).
   Si eseguono i testi VERI di src/App.tsx (la ricarica ritagliata intera) con scripts/undo-harness.mjs
   e scripts/trash-harness.mjs.
   Uso:  node scripts/test-trigger-origin-copied-photos.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE ORIGIN OF TRIGGER TAGS IN PHOTOS COPIED INSIDE THE HISTORY
   Removing a trigger with an empty gallery takes it out of the steps only where the trigger had put
   it, not where the photo already had that tag in its .txt or where it was typed by hand (decision
   of 23/11/2026). The origin lives in a WeakMap tied to the photo objects (segnaTagDelleTrigger,
   segnaPassoNuovo). Some paths copy a photo inside the history steps without making a new one: the
   reload of a photo retouched elsewhere (rifai), the relinked folder (collega), the twins of the
   same .txt synced on Save (allinea), the photos put back by "Undo the emptying". The copies were
   born without a mark: at the next edit, or in the steps left past 50, they were checked against the
   import's .txt and a tag equal to the trigger typed by hand was taken for the trigger's and
   removed, with a short history after an edit and with over 50 steps even without one.
   Now every copy takes the mark of the object it comes from (portaSegno), narrowed to its tags.
   Cases: R1 (import trigger removed from the photo and typed again by hand), R2 (typed by hand, then
   the trigger typed with the photos) and R0 (import trigger never touched: it must leave), with 3 and
   55 edits, with and without an edit after the reload; G (twin with the tag typed by hand, synced by
   the other one's "Save .txt file"), with 3 and 55 edits; A (photo put back by "Undo the emptying":
   its mark, also after an edit).
   The REAL texts of src/App.tsx (the whole reload cut out) run on scripts/undo-harness.mjs and
   scripts/trash-harness.mjs.
   Usage:  node scripts/test-trigger-origin-copied-photos.mjs      (exits with code 1 if anything is off) */

import { creaControlli } from './main-harness.mjs';
import { creaApp, foto, haRicarica, cartellaFinta } from './undo-harness.mjs';
import { creaApp as creaCestino, foto as fotoCestino, apiFinta, haEffettoTxtImport } from './trash-harness.mjs';

const { dice, esito } = creaControlli();
if (!haRicarica) { console.log('NO  la ricarica (rifai) non trovata in src/App.tsx'); process.exit(1); }

const OHWX = /(^|[:+])ohwx(\+|$)/;
// ITALIANO: per ogni passo con foto, i tag della foto `id`.  ENGLISH: for every step with photos, the tags of photo `id`.
const passiDi = (r, id = 'a') => r.stato.history.filter(p => p.length).map(p => {
    const f = p.find(x => x.id === id);
    return f ? f.id + ':' + f.tags.join('+') : '';
});
const conOhwx = (r, id) => passiDi(r, id).filter(x => OHWX.test(x)).length;
const ultimo = (r, id) => passiDi(r, id).at(-1);
// ITALIANO: la trigger messa all'import: nei tag ma non nel .txt.  ENGLISH: the trigger set at import: in the tags, not in the .txt.
const conTriggerDiImport = (id, tags) => ({ ...foto(id, tags), originalTags: tags.filter(t => t !== 'ohwx') });
const modifiche = async (r, n, prefisso = 't') => {
    for (let k = 0; k < n; k++) { r.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, prefisso + k] }))); await r.attendi(); }
};
const togliTriggerAGalleriaVuota = async (r) => {
    r.modifica(() => []); await r.attendi();
    r.render().handleGlobalTagsChange([]); await r.attendi();
};

console.log('\n--- R1: trigger dell\'import tolta e riscritta a mano, ricarica dopo un ritocco esterno ---');
for (const n of [3, 55]) {
    for (const dopo of [false, true]) {
        const r = creaApp([conTriggerDiImport('a', ['ohwx', 'cat'])], { trigger: ['ohwx'] });
        r.importa(); await r.attendi();
        r.modifica(prev => prev.map(f => ({ ...f, tags: f.tags.filter(t => t !== 'ohwx') }))); await r.attendi();
        r.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'ohwx'] }))); await r.attendi();
        await modifiche(r, n);
        r.ricarica('a'); await r.attendi();
        dice(`R1 ${n}${dopo ? ' +1' : ''}: la ricarica ha cambiato file senza fare un passo`, [true, n === 3 ? 7 : 50],
            [r.stato.images[0].file.ritoccata === true, r.stato.history.length]);
        if (dopo) { r.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'dopo'] }))); await r.attendi(); }
        await togliTriggerAGalleriaVuota(r);
        const attesi = n === 3 ? (dopo ? 5 : 4) : 49;
        dice(`R1, ${n} modifiche, ${dopo ? 'con' : 'senza'} una modifica dopo la ricarica: «ohwx» scritta a mano resta dove c'era`,
            [attesi, true], [conOhwx(r, 'a'), OHWX.test(ultimo(r, 'a'))]);
    }
}

console.log('\n--- R2: «ohwx» scritto a mano, poi la trigger scritta con le foto, ricarica ---');
for (const n of [3, 55]) {
    for (const dopo of [false, true]) {
        const r = creaApp([foto('a', ['cat'])]);
        r.importa(); await r.attendi();
        r.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'ohwx'] }))); await r.attendi();
        r.render().handleGlobalTagsChange(['ohwx']); await r.attendi();
        // ITALIANO: le n modifiche dopo la ricarica (con) o prima (senza).  ENGLISH: the n edits after the reload (with) or before (without).
        if (!dopo) await modifiche(r, n);
        r.ricarica('a'); await r.attendi();
        if (dopo) await modifiche(r, n);
        await togliTriggerAGalleriaVuota(r);
        dice(`R2, ${n} modifiche ${dopo ? 'dopo la' : 'prima della'} ricarica: «ohwx» resta in ogni passo dove c'era`,
            [n === 3 ? 5 : 49, n === 3 ? 6 : 49, true], [conOhwx(r, 'a'), passiDi(r, 'a').length, OHWX.test(ultimo(r, 'a'))]);
    }
}

console.log('\n--- R0: la trigger dell\'import mai toccata esce ancora da tutti i passi ---');
for (const n of [3, 55]) {
    for (const dopo of [false, true]) {
        const r = creaApp([conTriggerDiImport('a', ['ohwx', 'cat'])], { trigger: ['ohwx'] });
        r.importa(); await r.attendi();
        await modifiche(r, n);
        r.ricarica('a'); await r.attendi();
        if (dopo) { r.modifica(prev => prev.map(f => ({ ...f, tags: [...f.tags, 'x'] }))); await r.attendi(); }
        await togliTriggerAGalleriaVuota(r);
        dice(`R0, ${n} modifiche, ${dopo ? 'con' : 'senza'} una modifica dopo la ricarica: «ohwx» esce da ogni passo`, 0, conOhwx(r, 'a'));
    }
}

console.log('\n--- G: gemella dello stesso .txt allineata dal «Salva file .txt» dell\'altra ---');
for (const n of [3, 55]) {
    // ITALIANO: a.png e a.jpg nella stessa cartella hanno un solo a.txt. «ohwx» scritto a mano su a.jpg, poi la
    //           trigger «ohwx» scritta con le foto (va su a.png come trigger), poi il .txt di a.png salvato dal
    //           visualizzatore: a.jpg viene allineata (copiata) nel passo attuale. Togliendo la trigger a galleria
    //           vuota «ohwx» deve uscire da a.png e restare su a.jpg.
    // ENGLISH: a.png and a.jpg in the same folder share one a.txt. "ohwx" typed by hand on a.jpg, then the trigger
    //          "ohwx" typed with the photos (it goes on a.png as a trigger), then a.png's .txt saved from the viewer:
    //          a.jpg is synced (copied) in the current step. Removing the trigger with an empty gallery, "ohwx" must
    //          leave a.png and stay on a.jpg.
    const ds = cartellaFinta();
    const r = creaApp([{ ...foto('A', ['cat'], ds), file: { name: 'a.png' } }, { ...foto('B', ['cat'], ds), file: { name: 'a.jpg' } }]);
    r.importa(); await r.attendi();
    r.modifica(prev => prev.map(f => (f.id === 'B' ? { ...f, tags: [...f.tags, 'ohwx'] } : f))); await r.attendi();
    r.render().handleGlobalTagsChange(['ohwx']); await r.attendi();
    const prima = r.fotoCon('B');
    await r.render().updateOriginalTags('A', [...r.fotoCon('A').tags]); await r.attendi();
    dice(`G ${n}: la gemella e' stata allineata (copiata) con «ohwx»`, [true, true], [r.fotoCon('B') !== prima, OHWX.test('B:' + r.fotoCon('B').tags.join('+'))]);
    await modifiche(r, n);
    await togliTriggerAGalleriaVuota(r);
    dice(`G, ${n} modifiche: «ohwx» scritto a mano resta sulla gemella, esce da a.png`, [true, false],
        [OHWX.test(ultimo(r, 'B')), OHWX.test(ultimo(r, 'A'))]);
}

console.log('\n--- A: foto rimessa da «Annulla lo svuotamento» ---');
{
    // ITALIANO: «ohwx» scritto a mano su A, poi la trigger «ohwx» scritta (A l'ha gia': non e' della trigger), A nel
    //           cestino, Svuota, Annulla lo svuotamento: la foto tornata entra in ogni passo senza farne uno. Deve
    //           portare il segno di prima (nessun tag della trigger), anche dopo una modifica: senza segno veniva
    //           confrontata con il .txt dell'import e «ohwx» diventava della trigger.
    // ENGLISH: "ohwx" typed by hand on A, then the trigger "ohwx" typed (A already has it: not the trigger's), A in the
    //          trash, Empty, Undo the emptying: the returned photo enters every step without making one. It must carry
    //          the earlier mark (no trigger tag), also after an edit: with no mark it was checked against the import's
    //          .txt and "ohwx" became the trigger's.
    const app = creaCestino([fotoCestino('A', { cestinata: false })], { api: apiFinta({ txtSulDisco: () => true }) });
    await app.attendi();
    app.modifica(prev => prev.map(i => ({ ...i, tags: [...i.tags, 'ohwx'] }))); await app.attendi();
    app.stato.globalTriggers = ['ohwx']; app.refs.globalTriggersRef.current = ['ohwx'];
    app.modifica(prev => prev.map(i => ({ ...i, tags: ['ohwx', ...i.tags.filter(x => x !== 'ohwx')] }))); await app.attendi();
    const segni = app.refs.tagDelleTriggerRef.current;
    dice('premessa: «ohwx» scritto a mano non e\' della trigger', [], segni.get(app.stato.images[0]));
    app.cestina('A'); await app.attendi();
    await app.render().handleEmptyTrash(); await app.attendi(10);
    await app.render().annullaSvuotamento(); await app.attendi(10);
    const tornata = app.stato.images.find(i => i.id === 'A');
    dice('la foto tornata porta il segno di prima, in galleria e in ogni passo', [true, [], true],
        [!!tornata && tornata.tags.includes('ohwx'), segni.get(tornata),
            app.stato.history.every(p => p.every(i => i.id !== 'A' || (segni.get(i) || ['?']).length === 0))]);
    app.modifica(prev => prev.map(i => ({ ...i, tags: [...i.tags, 'dopo'] }))); await app.attendi();
    dice('...e dopo una modifica «ohwx» non diventa della trigger', [], segni.get(app.stato.images.find(i => i.id === 'A')));
}

console.log('\n--- U: Ctrl+Z, Salva e Ctrl+Shift+Z prima di svuotare il cestino, poi «Annulla lo svuotamento» ---');
for (const n of [3, 55]) {
    // ITALIANO: come A, con B che prende la trigger come trigger e n modifiche prima del cestino; poi Ctrl+Z, Salva
    //           (nessun passo, originalTags = i tag scritti) e Ctrl+Shift+Z: Ctrl+Shift+Z rifa' in galleria la foto
    //           cestinata come copia (il ricordo del disco e' cambiato), e proprio quella copia e' la foto che Svuota
    //           cestino ricorda e che «Annulla lo svuotamento» rimette in ogni passo. Senza segno, alla modifica dopo
    //           veniva confrontata con il .txt dell'import (senza «ohwx») e «ohwx» scritto a mano diventava della
    //           trigger: togliendo la trigger a galleria vuota spariva da tutti i passi. Il gesto finale gira con
    //           l'handleGlobalTagsChange vero (banco della cronologia) sugli stessi passi, segni e .txt dell'import.
    // ENGLISH: like A, with B taking the trigger as a trigger and n edits before the trash; then Ctrl+Z, Save (no step,
    //          originalTags = the tags written) and Ctrl+Shift+Z: Ctrl+Shift+Z redoes the trashed photo in the gallery
    //          as a copy (the record of the disk changed), and that very copy is the photo Empty trash remembers and
    //          "Undo the emptying" puts back in every step. With no mark, at the next edit it was checked against the
    //          import's .txt (without "ohwx") and "ohwx" typed by hand became the trigger's: removing the trigger with
    //          an empty gallery made it vanish from every step. The final gesture runs the real handleGlobalTagsChange
    //          (history bench) on the same steps, marks and import .txt.
    const app = creaCestino([fotoCestino('A', { cestinata: false }), fotoCestino('B', { cestinata: false })], { api: apiFinta({ txtSulDisco: () => true }) });
    await app.attendi();
    const txt = app.refs.txtAllImportRef.current;
    dice(`U ${n}: il banco del cestino ricorda il .txt letto all'import`, [true, ['tag A'], ['tag B']], [haEffettoTxtImport, txt.get('A'), txt.get('B')]);
    app.modifica(prev => prev.map(i => (i.id === 'A' ? { ...i, tags: [...i.tags, 'ohwx'] } : i))); await app.attendi();
    app.stato.globalTriggers = ['ohwx']; app.refs.globalTriggersRef.current = ['ohwx'];
    app.modifica(prev => prev.map(i => ({ ...i, tags: ['ohwx', ...i.tags.filter(x => x !== 'ohwx')] }))); await app.attendi();
    await modifiche(app, n);
    const segni = app.refs.tagDelleTriggerRef.current;
    const fotoA = () => app.stato.images.find(i => i.id === 'A');
    app.cestina('A'); await app.attendi();
    app.render().handleUndo(); await app.attendi();
    // ITALIANO: il Salva, come performSave: nessun passo, originalTags = i tag scritti.
    // ENGLISH: the Save, like performSave: no step, originalTags = the tags written.
    app.refs.isUndoRedoAction.current = true;
    app.modifica(prev => prev.map(i => ({ ...i, originalTags: [...i.tags] }))); await app.attendi();
    app.render().handleRedo(); await app.attendi();
    dice(`U ${n}: dopo Ctrl+Shift+Z A e' nel cestino, copiata in galleria con il segno del suo passo`, [true, true, []],
        [!!fotoA() && fotoA().isTrashed, fotoA() !== app.stato.history[app.stato.historyIndex].find(i => i.id === 'A'), segni.get(fotoA())]);
    await app.render().handleEmptyTrash(); await app.attendi(10);
    await app.render().annullaSvuotamento(); await app.attendi(10);
    dice(`U ${n}: la foto tornata porta il segno di prima`, [true, []], [!!fotoA() && fotoA().tags.includes('ohwx'), segni.get(fotoA())]);
    app.modifica(prev => prev.map(i => ({ ...i, tags: [...i.tags, 'dopo'] }))); await app.attendi();
    dice(`U ${n}: dopo una modifica «ohwx» scritto a mano non e' della trigger, in nessun passo`, [[], true],
        [segni.get(fotoA()), app.stato.history.every(p => p.every(i => i.id !== 'A' || (segni.get(i) || ['?']).length === 0))]);
    app.modifica(() => []); await app.attendi();
    const g = creaApp([]);
    await g.attendi();
    g.refs.tagDelleTriggerRef.current = segni;
    g.refs.txtAllImportRef.current = app.refs.txtAllImportRef.current;
    g.refs.triggerHistoryRef.current = app.refs.triggerHistoryRef.current;
    g.stato.history = app.stato.history; g.stato.historyIndex = app.stato.historyIndex;
    g.stato.images = []; g.stato.globalTriggers = ['ohwx'];
    g.render().handleGlobalTagsChange([]); await g.attendi();
    const conA = passiDi(g, 'A').filter(Boolean), conB = passiDi(g, 'B').filter(Boolean);
    dice(`U ${n}: togliendo la trigger a galleria vuota «ohwx» resta su A in ogni passo ed esce da B`, [true, true, 0],
        [conA.length > 0 && conA.every(x => OHWX.test(x)), conB.length > 0, conOhwx(g, 'B')]);
}

process.exit(esito());

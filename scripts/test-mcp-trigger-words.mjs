/* ITALIANO: PROVA DEGLI STRUMENTI MCP PER LE TRIGGER WORD (add_trigger_words, remove_trigger_words)
   Un'AI esterna puo' mettere e togliere le trigger word del riquadro «Trigger Words Globali». Lo fa
   per la STESSA strada del riquadro (handleGlobalTagsChange di src/App.tsx), quindi valgono le sue
   regole: la trigger va in testa a tutte le foto aperte, un passo di Ctrl+Z, l'origine dei tag
   segnata (togliendola a galleria vuota resta il tag uguale scritto a mano), niente sul disco.
   Si eseguono i testi VERI: eseguiStrumentoMcp (src/utils/mcpBridge.ts), il gestore MCP e l'avviso
   di src/App.tsx (mcpGestoreRef, mcpAvvisoRef) e, con il banco scripts/undo-harness.mjs,
   handleGlobalTagsChange, l'effetto della cronologia, Ctrl+Z e Ctrl+Shift+Z.
   Ogni scenario si fa due volte: con l'AI e con il riquadro a mano, e il risultato deve essere uguale.
   Il server vero (porta 37620) non si tocca: il server si prova in test-mcp-server.mjs su una porta libera.
   Uso:  node scripts/test-mcp-trigger-words.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE MCP TOOLS FOR THE TRIGGER WORDS (add_trigger_words, remove_trigger_words)
   An external AI can add and remove the trigger words of the "Global Trigger Words" box. It does so
   the SAME way as the box (handleGlobalTagsChange in src/App.tsx), so its rules hold: the trigger
   goes first on every open photo, one Ctrl+Z step, the tags' origin marked (removing it with an empty
   gallery keeps the equal tag typed by hand), nothing on disk.
   The REAL texts run: eseguiStrumentoMcp (src/utils/mcpBridge.ts), the MCP handler and the notice of
   src/App.tsx (mcpGestoreRef, mcpAvvisoRef) and, on the scripts/undo-harness.mjs bench,
   handleGlobalTagsChange, the history effect, Ctrl+Z and Ctrl+Shift+Z.
   Every scenario runs twice: with the AI and with the box by hand, and the result must be the same.
   The real server (port 37620) is not touched: the server is tested in test-mcp-server.mjs on a free port.
   Usage:  node scripts/test-mcp-trigger-words.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';
import { creaApp, foto, t } from './undo-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const carica = async (rel) => {
    const uscita = await esbuild.build({ entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent' });
    return import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));
};
const B = await carica('src/utils/mcpBridge.ts');
const G = await carica('src/utils/closeGuard.ts');

// ITALIANO: due pezzi veri di App.tsx: l'avviso e il gestore MCP.  ENGLISH: two real pieces of App.tsx: the notice and the MCP handler.
const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
const pezzo = (testa) => {
    const inizio = sorgente.indexOf(testa);
    const chiusura = /\r?\n    \};\r?\n/g;
    chiusura.lastIndex = Math.max(inizio, 0);
    const fine = inizio < 0 ? null : chiusura.exec(sorgente);
    if (!fine) { console.log(`NO  "${testa.trim()}" non trovato in src/App.tsx`); process.exit(1); }
    return sorgente.slice(inizio, fine.index + fine[0].length);
};
const codiceGestore = (await esbuild.transform(pezzo('    mcpAvvisoRef.current = () => {') + pezzo('    mcpGestoreRef.current = async (r: McpRichiesta) => {'), { loader: 'ts' })).code;
const NOMI = ['mcpGestoreRef', 'eseguiStrumentoMcp', 'imagesRef', 'globalTriggersRef', 'setImages', 'fotoPerMcp', 'fileDiAdesso', 'console',
    'window', 'showNotification', 't', 'setToast', 'fotoDaSalvare', 'mcpCambiateRef', 'mcpFineRef', 'mcpAvvisoRef', 'handleGlobalTagsChange',
    'mcpTurnoTriggerRef', 'aspettaDisegno', 'aggiungiModificaAi', 'modificaAiRimasta'];
const muto = { log() { }, warn() { }, error() { } };

// ITALIANO: collega il gestore MCP vero all'app finta del banco. Come in App.tsx il gestore nasce a ogni
//           render (aggancia()), con le funzioni di quel render: chiamate arrivate prima del render dopo
//           usano ancora quelle (il caso delle chiamate in fila nello stesso turno).
// ENGLISH: wires the real MCP handler to the bench's fake app. As in App.tsx the handler is born on every
//          render (aggancia()), with that render's functions: calls arriving before the next render still
//          use them (the case of calls in a row in the same turn).
const conMcp = (r) => {
    const m = { risposte: [], fine: [], toast: null, cambiate: { current: new Map() } };
    const rif = { current: null };
    const avviso = { current: null };
    // ITALIANO: come un useRef: lo stesso oggetto per tutti i render.  ENGLISH: like a useRef: the same object for every render.
    const turnoTrigger = { current: null };
    m.aggancia = () => {
        const funzioni = r.render();
        const dip = {
            mcpGestoreRef: rif, eseguiStrumentoMcp: B.eseguiStrumentoMcp, imagesRef: r.refs.imagesRef, globalTriggersRef: r.refs.globalTriggersRef,
            setImages: r.modifica, fotoPerMcp: async () => null, fileDiAdesso: async () => null, console: muto,
            window: { electronAPI: { mcp: { respond: (id, risposta) => m.risposte.push(risposta) } } },
            showNotification: () => { }, t, setToast: (v) => { m.toast = typeof v === 'function' ? v(m.toast || {}) : v; },
            fotoDaSalvare: G.fotoDaSalvare, mcpCambiateRef: m.cambiate,
            mcpFineRef: { current: { inizio: () => 0, fine: (c) => m.fine.push(c), ferma: () => { } } },
            mcpAvvisoRef: avviso, handleGlobalTagsChange: funzioni.handleGlobalTagsChange,
            mcpTurnoTriggerRef: turnoTrigger, aspettaDisegno: funzioni.aspettaDisegno,
            aggiungiModificaAi: B.aggiungiModificaAi, modificaAiRimasta: B.modificaAiRimasta,
        };
        new Function(...NOMI, codiceGestore)(...NOMI.map(n => dip[n]));
        return rif.current;
    };
    let n = 0;
    // ITALIANO: una chiamata, con un render prima e l'attesa dei disegni dopo.  ENGLISH: one call, a render before and the redraws after.
    m.chiama = async (strumento, argomenti) => {
        await m.aggancia()({ id: ++n, strumento, argomenti });
        await r.attendi();
        return m.risposte.at(-1);
    };
    // ITALIANO: l'avviso di fine lavoro, con il messaggio di prima gia' sparito.  ENGLISH: the end-of-work notice, the earlier message already gone.
    m.fineLavoro = () => { m.toast = null; avviso.current(); return m.toast && m.toast.message; };
    // ITALIANO: piu' chiamate nello stesso turno, tutte con il gestore dello stesso render.
    // ENGLISH: several calls in the same turn, all with the same render's handler.
    m.inFila = async (chiamate) => {
        const gestore = m.aggancia();
        await Promise.all(chiamate.map(([strumento, argomenti]) => gestore({ id: ++n, strumento, argomenti })));
        await r.attendi();
        return m.risposte.slice(-chiamate.length);
    };
    return m;
};

const undo = async (r) => { r.render().handleUndo(); await r.attendi(); };
const redo = async (r) => { r.render().handleRedo(); await r.attendi(); };
const schermo = (r) => r.stato.images.map(f => f.id + ':' + f.tags.join('+'));
const passiDi = (r) => r.stato.history.map(p => p.map(f => f.id + ':' + f.tags.join('+')));
// ITALIANO: tutto quello che l'utente vede e che Ctrl+Z ricorda.  ENGLISH: everything the user sees and Ctrl+Z remembers.
const tutto = (r) => ({ foto: schermo(r), riquadro: r.stato.globalTriggers, passi: passiDi(r), riquadri: r.refs.triggerHistoryRef.current, indice: r.stato.historyIndex });
const due = async () => {
    const r = creaApp([foto('a', ['cat']), foto('b', ['dog'])]);
    r.importa(); await r.attendi();
    return r;
};

// ITALIANO: la finestra di conferma di «Elimina tutti i tag» resta aperta quanto vuole l'utente, e teneva le trigger
//           di quando si era aperta: una messa intanto dall'AI spariva da tutte le foto ma restava nel riquadro, i
//           .txt uscivano senza e l'AI che riprovava riceveva «gia' presente».
// ENGLISH: the "Delete all tags" confirmation stays open as long as the user likes, and it kept the triggers from when
//          it had opened: one added meanwhile by the AI vanished from every photo but stayed in the box, the .txt files
//          came out without it and the AI trying again was told "already present".
console.log('\n--- «Elimina tutti i tag»: le trigger cambiate dall\'AI con la conferma aperta ---');
{
    const r = await due(), m = conMcp(r);
    r.render().handleDeleteAllTags(); await r.attendi();
    const conferma = r.stato.confirmDialog.onConfirm;
    await m.chiama('add_trigger_words', { words: ['ohwx'] });
    dice('premessa: la trigger e\' arrivata a conferma aperta', [['ohwx'], ['a:ohwx+cat', 'b:ohwx+dog']], [r.stato.globalTriggers, schermo(r)]);
    conferma(); await r.attendi();
    dice('confermando, la trigger resta su tutte le foto e nel riquadro', [['ohwx'], ['a:ohwx', 'b:ohwx']], [r.stato.globalTriggers, schermo(r)]);
    await undo(r);
    dice('Ctrl+Z riporta i tag tolti, con la trigger', ['a:ohwx+cat', 'b:ohwx+dog'], schermo(r));
}
{
    const r = await due(), m = conMcp(r);
    await m.chiama('add_trigger_words', { words: ['ohwx', 'sks'] });
    r.render().handleDeleteAllTags(); await r.attendi();
    const conferma = r.stato.confirmDialog.onConfirm;
    await m.chiama('remove_trigger_words', { words: ['ohwx'] });
    conferma(); await r.attendi();
    dice('il contrario: una trigger tolta dall\'AI a conferma aperta non torna', [['sks'], ['a:sks', 'b:sks']], [r.stato.globalTriggers, schermo(r)]);
}

console.log('\n--- eseguiStrumentoMcp da solo: le regole del riquadro ---');
{
    const ctx = (trigger, fotoAperte = [{ id: 'a', tags: [] }]) => {
        const c = { chiamate: [], trigger };
        c.foto = () => fotoAperte;
        c.trigger = () => c.trigger_;
        c.trigger_ = trigger;
        c.applica = () => { throw new Error('applica non va usata per le trigger'); };
        c.applicaTrigger = (nuove) => { c.chiamate.push(nuove); c.trigger_ = nuove; return { cambiate: fotoAperte.filter(f => !f.isTrashed).map(f => f.id), cestino: fotoAperte.filter(f => f.isTrashed).length }; };
        c.immagine = async () => null;
        return c;
    };
    let c = ctx(['OHWX']);
    let r = await B.eseguiStrumentoMcp('add_trigger_words', { words: ['sks', 'ohwx'] }, c);
    dice('aggiunta: in coda al riquadro, quella gia\' presente (maiuscole diverse) resta com\'era',
        [[['OHWX', 'sks']], ['OHWX', 'sks'], ['sks'], ['OHWX'], 1, 1], [c.chiamate, r.risultato.trigger_words, r.risultato.added, r.risultato.already_present, r.risultato.photos_changed, r.cambiate]);
    dice('la risposta dice che sul disco non c\'e\' ancora niente («Save Changes»)', true, /Save Changes/.test(r.risultato.note));
    c = ctx(['ohwx']);
    r = await B.eseguiStrumentoMcp('add_trigger_words', { words: ['OHWX'] }, c);
    dice('trigger gia\' presente: il riquadro non cambia, nessuna foto cambiata', [[], ['ohwx'], [], ['ohwx'], 0, 0],
        [c.chiamate, r.risultato.trigger_words, r.risultato.added, r.risultato.already_present, r.risultato.photos_changed, r.cambiate]);
    c = ctx([]);
    r = await B.eseguiStrumentoMcp('add_trigger_words', { words: ['ohwx, sks', '  my  char ', 'OHWX'] }, c);
    dice('virgola: divide in due trigger (come incollarle); spazi ripuliti; doppioni uniti con la prima grafia',
        [['ohwx', 'sks', 'my char']], c.chiamate);
    for (const vuote of [[], [''], ['  '], [','], [' , '], undefined, 'ohwx']) {
        c = ctx(['ohwx']);
        r = await B.eseguiStrumentoMcp('add_trigger_words', { words: vuote }, c);
        const r2 = await B.eseguiStrumentoMcp('remove_trigger_words', { words: vuote }, c);
        dice(`trigger vuota o mancante (${JSON.stringify(vuote)}): errore, niente cambia`, ['No trigger word given.', 'No trigger word given.', []], [r.errore, r2.errore, c.chiamate]);
    }
    c = ctx(['OHWX', 'sks']);
    r = await B.eseguiStrumentoMcp('remove_trigger_words', { words: ['ohwx', 'nope'] }, c);
    dice('tolta senza badare alle maiuscole; quella che non c\'e\' finisce in not_found', [[['sks']], ['sks'], ['OHWX'], ['nope']],
        [c.chiamate, r.risultato.trigger_words, r.risultato.removed, r.risultato.not_found]);
    c = ctx(['sks']);
    r = await B.eseguiStrumentoMcp('remove_trigger_words', { words: ['ohwx'] }, c);
    dice('togliere una trigger che non c\'e\': il riquadro non cambia', [[], [], ['ohwx'], 0], [c.chiamate, r.risultato.removed, r.risultato.not_found, r.cambiate]);
    c = ctx([], []);
    r = await B.eseguiStrumentoMcp('add_trigger_words', { words: ['ohwx'] }, c);
    dice('nessuna foto caricata: il riquadro cambia lo stesso e la nota lo dice', [[['ohwx']], true], [c.chiamate, /^No photo is loaded:/.test(r.risultato.note)]);
    // ITALIANO: R3, la nota senza foto dice il vero su Ctrl+Z.  ENGLISH: R3, the note with no photo tells the truth about Ctrl+Z.
    const tolteSenza = await B.eseguiStrumentoMcp('remove_trigger_words', { words: ['ohwx'] }, c);
    dice('R3: senza foto la nota dice che Ctrl+Z non lo annulla e come si torna indietro (aggiunta e tolta)', [true, true, true, true],
        [/Ctrl\+Z does not/.test(r.risultato.note), /remove_trigger_words/.test(r.risultato.note), /Ctrl\+Z does not/.test(tolteSenza.risultato.note), /add_trigger_words/.test(tolteSenza.risultato.note)]);
    c = ctx(['x'], [{ id: 'a', tags: ['x'], isTrashed: true }]);
    r = await B.eseguiStrumentoMcp('remove_trigger_words', { words: ['x'] }, c);
    // ITALIANO: R4, solo foto nel cestino: cambiano anche loro, come col riquadro a mano, e la risposta lo dice.
    // ENGLISH: R4, only trashed photos: they change too, as with the box by hand, and the answer says so.
    dice('R4: solo foto nel cestino: nessuna foto aperta cambiata, ma la risposta conta quelle nel cestino e non dice «solo il riquadro»',
        [0, 1, true, true, false], [r.risultato.photos_changed, r.risultato.trashed_photos_changed, /trash/.test(r.risultato.note), /Ctrl\+Z/.test(r.risultato.note), /removed from the box\.$/.test(r.risultato.note)]);
    c = ctx(['x'], [{ id: 'a', tags: ['x'] }, { id: 'b', tags: ['x'], isTrashed: true }]);
    r = await B.eseguiStrumentoMcp('remove_trigger_words', { words: ['x'] }, c);
    dice('R4: foto aperte e foto nel cestino: conta le une e le altre, la nota dice «Save Changes» e nomina il cestino',
        [1, 1, true, true], [r.risultato.photos_changed, r.risultato.trashed_photos_changed, /Save Changes/.test(r.risultato.note), /trash/.test(r.risultato.note)]);
    const senza = { foto: () => [], trigger: () => [], applica: () => { }, immagine: async () => null };
    dice('un programma senza applicaTrigger risponde con un errore, non finge', true,
        /cannot change the trigger words/.test((await B.eseguiStrumentoMcp('add_trigger_words', { words: ['ohwx'] }, senza)).errore || ''));
}

console.log('\n--- add_trigger_words con le foto aperte: come scriverla nel riquadro ---');
{
    const r = await due();
    const m = conMcp(r);
    const risposta = await m.chiama('add_trigger_words', { words: ['ohwx'] });
    const aMano = await due();
    aMano.render().handleGlobalTagsChange(['ohwx']); await aMano.attendi();
    dice('stesse foto, stesso riquadro, stessi passi della trigger scritta a mano', tutto(aMano), tutto(r));
    dice('la trigger va in testa a tutte le foto aperte', ['a:ohwx+cat', 'b:ohwx+dog'], schermo(r));
    dice('risposta: le trigger dopo la modifica, 2 foto cambiate, la nota di «Save Changes»',
        [['ohwx'], ['ohwx'], 2, 2, true], [risposta.risultato.trigger_words, risposta.risultato.added, risposta.risultato.photos_changed, risposta.cambiate, /Save Changes/.test(risposta.risultato.note)]);
    dice('niente sul disco: originalTags non cambia e le foto sono «da salvare»', [[['cat'], ['dog']], [true, true]],
        [r.stato.images.map(f => f.originalTags), r.stato.images.map(f => G.fotoDaSalvare(f, r.stato.globalTriggers))]);
    dice('semaforo e fine lavoro come add_tags: la fine conta un cambio, l\'avviso dice 2 foto', [[true], t.mcpEditedNotice.replace('{n}', '2')],
        [m.fine, m.toast && m.toast.message]);
    const dinuovo = await m.chiama('add_trigger_words', { words: ['OHWX'] });
    dice('la stessa trigger con altre maiuscole: nessun cambio, nessun passo, fine senza cambi', [['ohwx'], 0, [true, false], 3],
        [dinuovo.risultato.already_present, dinuovo.risultato.photos_changed, m.fine, r.stato.history.length]);

    console.log('\n--- Ctrl+Z e Ctrl+Shift+Z ---');
    await undo(r);
    dice('Ctrl+Z: un passo solo toglie la trigger dal riquadro e dalle foto', [[], ['a:cat', 'b:dog']], [r.stato.globalTriggers, schermo(r)]);
    await redo(r);
    dice('Ctrl+Shift+Z: la rimette', [['ohwx'], ['a:ohwx+cat', 'b:ohwx+dog']], [r.stato.globalTriggers, schermo(r)]);
}

// ITALIANO: la parola c'e' gia' ma non davanti: cambia solo l'ordine dei tag. L'avviso guardava i tag messi e tolti,
//           e quelle foto, da salvare, non le contava.
// ENGLISH: the word is there already but not first: only the tags' order changes. The notice looked at the tags put
//          in and taken out, and did not count those photos, though unsaved.
console.log('\n--- l\'avviso quando la trigger c\'e\' gia\' ma non davanti ---');
{
    const avvisoDi = (n) => (n === 1 ? t.mcpEditedNoticeOne : t.mcpEditedNotice.replace('{n}', String(n)));
    const con = async (...tag) => { const r = creaApp(tag.map((x, i) => foto('ab'[i], x))); r.importa(); await r.attendi(); return [r, conMcp(r)]; };
    const salva = async (r) => { r.modifica(prev => prev.map(f => ({ ...f, originalTags: [...f.tags] }))); await r.attendi(); };
    const ritocca = async (r, id, f) => { r.modifica(prev => prev.map(x => (x.id === id ? { ...x, tags: f(x.tags) } : x))); await r.attendi(); };

    const [r, m] = await con(['cat', 'ohwx'], ['dog', 'ohwx']);
    const risposta = await m.chiama('add_trigger_words', { words: ['ohwx'] });
    dice('tutte ce l\'hanno in fondo: 2 cambiate, l\'avviso dice 2', [2, ['a:ohwx+cat', 'b:ohwx+dog'], avvisoDi(2)], [risposta.risultato.photos_changed, schermo(r), m.toast && m.toast.message]);
    dice('...e anche a fine lavoro', avvisoDi(2), m.fineLavoro());
    await undo(r);
    dice('...dopo Ctrl+Z nessun avviso', null, m.fineLavoro());
    await redo(r);
    dice('...dopo Ctrl+Shift+Z di nuovo 2', avvisoDi(2), m.fineLavoro());
    await undo(r);
    await ritocca(r, 'a', x => [...x, 'forest']);
    dice('...Ctrl+Z e un tag a mano: l\'AI non c\'entra, nessun avviso', null, m.fineLavoro());

    const [r2, m2] = await con(['cat', 'ohwx'], ['dog']);
    await m2.chiama('add_trigger_words', { words: ['ohwx'] });
    dice('una ce l\'ha e una no: 2, non 1', avvisoDi(2), m2.fineLavoro());
    await ritocca(r2, 'a', x => [...x, 'forest']);
    dice('...un ritocco a mano non toglie la foto dal conto', avvisoDi(2), m2.fineLavoro());
    await salva(r2);
    await ritocca(r2, 'a', x => [...x, 'tree']);
    dice('...dopo Salva e un ritocco a mano nessun avviso', null, m2.fineLavoro());

    const [r3, m3] = await con(['cat'], ['dog']);
    await m3.chiama('add_tags', { ids: ['a', 'b'], tags: ['ohwx'] });
    await salva(r3);
    dice('add_tags e Salva: niente da dire', null, m3.fineLavoro());
    await m3.chiama('add_trigger_words', { words: ['ohwx'] });
    dice('...poi add_trigger_words con la stessa parola: 2', avvisoDi(2), m3.fineLavoro());

    const [r4, m4] = await con(['sks', 'cat', 'ohwx'], ['sks', 'dog', 'ohwx']);
    r4.render().handleGlobalTagsChange(['sks']); await r4.attendi();
    await m4.chiama('add_trigger_words', { words: ['ohwx'] });
    dice('una trigger gia\' davanti, si sposta solo la seconda: 2', [['a:sks+ohwx+cat', 'b:sks+ohwx+dog'], avvisoDi(2)], [schermo(r4), m4.fineLavoro()]);
    r4.render().handleGlobalTagsChange(['ohwx']); await r4.attendi();
    await ritocca(r4, 'a', x => x.filter(y => y !== 'cat'));
    dice('...tolta la prima a mano: la b si conta ancora, la a (rimasta con la sola trigger) no', [['a:ohwx', 'b:ohwx+dog'], avvisoDi(1)], [schermo(r4), m4.fineLavoro()]);
}

console.log('\n--- remove_trigger_words con le foto aperte: come toglierla dal riquadro ---');
{
    const prepara = async () => {
        const r = await due();
        r.modifica(prev => prev.map(f => (f.id === 'a' ? { ...f, tags: [...f.tags, 'sks'] } : f))); await r.attendi();
        r.render().handleGlobalTagsChange(['ohwx', 'sks']); await r.attendi();
        return r;
    };
    const r = await prepara();
    const m = conMcp(r);
    const risposta = await m.chiama('remove_trigger_words', { words: ['SKS'] });
    const aMano = await prepara();
    aMano.render().handleGlobalTagsChange(['ohwx']); await aMano.attendi();
    dice('stesse foto, stesso riquadro, stessi passi della X sulla trigger', tutto(aMano), tutto(r));
    dice('come il riquadro, con le foto aperte il tag esce da tutte, anche da «a» dove era scritto a mano', ['a:ohwx+cat', 'b:ohwx+dog'], schermo(r));
    dice('risposta: trigger rimaste, tolta con la grafia del riquadro, 2 foto cambiate', [['ohwx'], ['sks'], 2], [risposta.risultato.trigger_words, risposta.risultato.removed, risposta.risultato.photos_changed]);
    await undo(r);
    dice('Ctrl+Z la rimette nel riquadro e sulle foto, anche il tag scritto a mano', [['ohwx', 'sks'], ['a:ohwx+sks+cat', 'b:ohwx+sks+dog']], [r.stato.globalTriggers, schermo(r)]);
}

console.log('\n--- origine dei tag: trigger tolta via MCP a galleria vuota ---');
{
    // ITALIANO: «ohwx» scritto a mano su «a», poi la trigger «ohwx» messa dall'AI (arriva anche su «b»), poi la
    //           galleria si svuota e l'AI toglie la trigger: resta su «a» (a mano), esce da «b» (messa dalla trigger).
    // ENGLISH: "ohwx" typed by hand on "a", then the trigger "ohwx" set by the AI (it reaches "b" too), then the
    //          gallery is emptied and the AI removes the trigger: it stays on "a" (by hand), leaves "b" (put by the trigger).
    const prepara = async (conAI) => {
        const r = await due();
        r.modifica(prev => prev.map(f => (f.id === 'a' ? { ...f, tags: [...f.tags, 'ohwx'] } : f))); await r.attendi();
        if (conAI) await conMcp(r).chiama('add_trigger_words', { words: ['ohwx'] });
        else { r.render().handleGlobalTagsChange(['ohwx']); await r.attendi(); }
        r.modifica(() => []); await r.attendi();
        return r;
    };
    const r = await prepara(true);
    const m = conMcp(r);
    const risposta = await m.chiama('remove_trigger_words', { words: ['ohwx'] });
    const aMano = await prepara(false);
    aMano.render().handleGlobalTagsChange([]); await aMano.attendi();
    dice('stessi passi e stesso riquadro della trigger tolta a mano', tutto(aMano), tutto(r));
    dice('nei passi «ohwx» resta su «a» (scritto a mano) ed esce da «b» (messo dalla trigger)',
        [[], ['a:cat', 'b:dog'], ['a:cat+ohwx', 'b:dog'], ['a:ohwx+cat', 'b:dog'], []], passiDi(r));
    dice('risposta: riquadro vuoto, nessuna foto aperta cambiata, la nota lo dice', [[], 0, true, [false]],
        [risposta.risultato.trigger_words, risposta.risultato.photos_changed, /^No photo is loaded:/.test(risposta.risultato.note), m.fine]);
    await undo(r);
    dice('Ctrl+Z verso le foto: «a» ha ancora il suo «ohwx», «b» no, il riquadro resta vuoto', [['a:ohwx+cat', 'b:dog'], []], [schermo(r), r.stato.globalTriggers]);
}

console.log('\n--- galleria vuota e progetto senza foto ---');
{
    const r = creaApp([]);
    await r.attendi();
    const passi = r.stato.history.length;
    const m = conMcp(r);
    const risposta = await m.chiama('add_trigger_words', { words: ['ohwx'] });
    dice('nessuna foto caricata: la trigger entra nel riquadro (per le foto aperte dopo), nessun passo vuoto', [['ohwx'], ['ohwx'], 0, passi, true],
        [r.stato.globalTriggers, r.refs.globalTriggersRef.current, risposta.risultato.photos_changed, r.stato.history.length, /^No photo is loaded:/.test(risposta.risultato.note)]);
    const tolta = await m.chiama('remove_trigger_words', { words: ['ohwx'] });
    dice('...e se ne va', [[], ['ohwx'], 0], [r.stato.globalTriggers, tolta.risultato.removed, tolta.risultato.photos_changed]);

    const c = await due();
    c.modifica(prev => prev.map(f => ({ ...f, isTrashed: true }))); await c.attendi();
    const mc = conMcp(c);
    const nelCestino = await mc.chiama('add_trigger_words', { words: ['ohwx'] });
    dice('tutte le foto nel cestino: il riquadro cambia, 0 foto aperte cambiate, la nota lo dice', [['ohwx'], 0, true, [false]],
        [c.stato.globalTriggers, nelCestino.risultato.photos_changed, /No photo is open/.test(nelCestino.risultato.note), mc.fine]);
}

console.log('\n--- piu\' chiamate nello stesso turno non perdono modifiche ---');
{
    const r = await due();
    const m = conMcp(r);
    const risposte = await m.inFila([
        ['add_trigger_words', { words: ['t1'] }],
        ['add_tags', { ids: ['a'], tags: ['x'] }],
        ['add_trigger_words', { words: ['t2'] }],
        ['remove_trigger_words', { words: ['t1'] }],
        ['add_tags', { ids: ['b'], tags: ['y'] }],
        ['add_trigger_words', { words: ['t3'] }],
    ]);
    dice('il riquadro finale ha t2 e t3, non t1', ['t2', 't3'], r.stato.globalTriggers);
    dice('le foto hanno tutte le modifiche: trigger in testa, t1 sparita, i tag dell\'AI ci sono', ['a:t2+t3+cat+x', 'b:t2+t3+dog+y'], schermo(r));
    dice('ogni risposta ha cambiato qualcosa', [true, true, true, true, true, true], risposte.map(x => (x.cambiate || 0) > 0));
    dice('le risposte dicono il riquadro di quel momento', [['t1'], ['t1', 't2'], ['t2'], ['t2', 't3']],
        risposte.filter(x => x.risultato.trigger_words && !('changed' in x.risultato)).map(x => x.risultato.trigger_words));
    const elenco = await m.chiama('list_photos', {});
    dice('list_photos subito dopo dice i tag veri e le trigger', [['t2', 't3'], ['t2', 't3', 'cat', 'x'], ['t2', 't3', 'dog', 'y']],
        [elenco.risultato.trigger_words, ...elenco.risultato.photos.map(p => p.tags)]);

    // ITALIANO: le stesse chiamate una alla volta (un disegno fra l'una e l'altra): stesso risultato, sei passi.
    //           R1: ogni cambio delle trigger via MCP e' un passo suo anche nello stesso turno, quindi i passi
    //           sono gli stessi (prima le sei chiamate nello stesso turno erano un passo solo).
    // ENGLISH: the same calls one at a time (a redraw between them): same result, six steps.
    //          R1: every trigger change through MCP is a step of its own even in the same turn, so the steps
    //          are the same (the six calls in the same turn used to be a single step).
    const s = await due();
    const ms = conMcp(s);
    for (const [strumento, argomenti] of [['add_trigger_words', { words: ['t1'] }], ['add_tags', { ids: ['a'], tags: ['x'] }], ['add_trigger_words', { words: ['t2'] }],
        ['remove_trigger_words', { words: ['t1'] }], ['add_tags', { ids: ['b'], tags: ['y'] }], ['add_trigger_words', { words: ['t3'] }]]) await ms.chiama(strumento, argomenti);
    dice('una alla volta: stesso risultato', [['t2', 't3'], ['a:t2+t3+cat+x', 'b:t2+t3+dog+y']], [s.stato.globalTriggers, schermo(s)]);
    dice('R1: nello stesso turno stessi passi, stessi riquadri dei passi e stesso indice di una alla volta', tutto(s), tutto(r));
    await undo(r);
    await undo(s);
    dice('una alla volta: Ctrl+Z toglie solo l\'ultima (t3)', [['t2'], ['a:t2+cat+x', 'b:t2+dog+y']], [s.stato.globalTriggers, schermo(s)]);
    dice('R1: nello stesso turno Ctrl+Z toglie anche lui solo l\'ultima (t3)', [['t2'], ['a:t2+cat+x', 'b:t2+dog+y']], [r.stato.globalTriggers, schermo(r)]);
}

console.log('\n--- R1: add_tags e add_trigger_words della stessa parola nello stesso turno ---');
{
    // ITALIANO: «a» non ha «ohwx». L'AI manda insieme add_tags(a, ohwx) e add_trigger_words(ohwx); poi la galleria
    //           si svuota e la trigger viene tolta. Prima le due chiamate diventavano un passo solo, «ohwx» su «a»
    //           sembrava messo dalla trigger e spariva da tutti i passi; ora e' come farle una alla volta.
    // ENGLISH: "a" has no "ohwx". The AI sends add_tags(a, ohwx) and add_trigger_words(ohwx) together; then the
    //          gallery is emptied and the trigger removed. The two calls used to become one step, "ohwx" on "a"
    //          looked put there by the trigger and left every step; now it is like making them one at a time.
    const prova = async (insieme) => {
        const r = await due();
        const m = conMcp(r);
        if (insieme) await m.inFila([['add_tags', { ids: ['a'], tags: ['ohwx'] }], ['add_trigger_words', { words: ['ohwx'] }]]);
        else { await m.chiama('add_tags', { ids: ['a'], tags: ['ohwx'] }); await m.chiama('add_trigger_words', { words: ['ohwx'] }); }
        const prima = tutto(r);
        r.modifica(() => []); await r.attendi();
        await m.chiama('remove_trigger_words', { words: ['ohwx'] });
        const dopo = tutto(r);
        await undo(r);
        return { prima, dopo, ctrlZ: [schermo(r), r.stato.globalTriggers] };
    };
    const insieme = await prova(true);
    const unaAllaVolta = await prova(false);
    dice('nello stesso turno: stessi passi di una alla volta, prima e dopo aver tolto la trigger', [unaAllaVolta.prima, unaAllaVolta.dopo], [insieme.prima, insieme.dopo]);
    dice('Ctrl+Z verso le foto: «a» tiene il «ohwx» messo da add_tags, «b» lo perde (era della trigger)', [['a:ohwx+cat', 'b:dog'], []], insieme.ctrlZ);
    // ITALIANO: l'ordine di arrivo resta: una chiamata arrivata dopo una trigger nello stesso turno la vede gia' sulle foto.
    // ENGLISH: the arrival order holds: a call that came after a trigger in the same turn already sees it on the photos.
    const r = await due();
    const m = conMcp(r);
    const [, , elenco] = await m.inFila([['add_trigger_words', { words: ['ohwx'] }], ['add_tags', { ids: ['b'], tags: ['z'] }], ['list_photos', {}]]);
    dice('ordine di arrivo rispettato: list_photos vede la trigger e il tag dopo di lei', [['ohwx'], ['ohwx', 'cat'], ['ohwx', 'dog', 'z']],
        [elenco.risultato.trigger_words, ...elenco.risultato.photos.map(p => p.tags)]);
    dice('...e la trigger e il tag sono due passi', 4, r.stato.history.length);

    // ITALIANO: mentre la trigger aspetta il disegno la galleria si svuota: il gestore e' del render di prima (con
    //           le foto), ma la trigger va per la strada della galleria vuota, come scritta a mano dopo.
    // ENGLISH: while the trigger waits for the redraw the gallery is emptied: the handler belongs to the render
    //          before (with photos), but the trigger takes the empty-gallery way, as if typed by hand afterwards.
    const svuota = async (conAI) => {
        const v = await due();
        const g = conMcp(v).aggancia();
        const chiamate = [g({ id: 1, strumento: 'add_tags', argomenti: { ids: ['a'], tags: ['x'] } })];
        if (conAI) chiamate.push(g({ id: 2, strumento: 'add_trigger_words', argomenti: { words: ['ohwx'] } }));
        v.modifica(() => []);
        await Promise.all(chiamate); await v.attendi();
        if (!conAI) { v.render().handleGlobalTagsChange(['ohwx']); await v.attendi(); }
        return v;
    };
    const svuotata = await svuota(true);
    const svuotataAMano = await svuota(false);
    dice('galleria svuotata mentre la trigger aspettava: come scriverla a mano a galleria vuota', tutto(svuotataAMano), tutto(svuotata));
    // ITALIANO: revisione 9, S1. Il banco fa girare gli effetti passivi dopo chi aspettava (come React 19 per
    //           le chiamate MCP): l'attesa deve chiudersi dopo l'effetto della cronologia, o il passo vuoto
    //           restava col riquadro di prima e Ctrl+Z seguito da Ctrl+Shift+Z toglieva la trigger dal riquadro.
    // ENGLISH: review 9, S1. The bench runs the passive effects after whoever waited (as React 19 does for the
    //          MCP calls): the wait must end after the history effect, or the empty step kept the box of before
    //          and Ctrl+Z followed by Ctrl+Shift+Z took the trigger out of the box.
    const giro = async (v) => { await undo(v); const z = [schermo(v), v.stato.globalTriggers]; await redo(v); return [z, [schermo(v), v.stato.globalTriggers]]; };
    const giroAMano = await giro(svuotataAMano);
    dice('S1: dopo Ctrl+Z e Ctrl+Shift+Z la trigger dell\'AI resta nel riquadro, come scritta a mano', [giroAMano, [[['a:ohwx+cat', 'b:ohwx+dog'], ['ohwx']], [[], ['ohwx']]]],
        [await giro(svuotata), giroAMano]);
}

console.log('\n--- R2: il riquadro usato prima del ridisegno non cancella la trigger dell\'AI ---');
{
    // ITALIANO: il riquadro (TagInput) e la X dell'elenco passano la lista intera presa dal loro render. Se nel
    //           frattempo l'AI ha cambiato il riquadro, conta solo quello che ha cambiato l'utente.
    // ENGLISH: the box (TagInput) and the list's X pass the whole list taken from their render. If the AI changed
    //          the box meanwhile, only what the user changed counts.
    const r = await due();
    const vecchio = r.render();
    const risposta = await conMcp(r).chiama('add_trigger_words', { words: ['ohwx'] });
    // ITALIANO: TagInput fa setTags([...tags, nuovo]) con i tag del suo render: qui [].
    // ENGLISH: TagInput does setTags([...tags, new]) with its render's tags: here [].
    vecchio.handleGlobalTagsChange(['sks']); await r.attendi();
    const aMano = await due();
    aMano.render().handleGlobalTagsChange(['ohwx']); await aMano.attendi();
    aMano.render().handleGlobalTagsChange(['ohwx', 'sks']); await aMano.attendi();
    dice('«sks» scritto nel riquadro disegnato prima: «ohwx» dell\'AI resta, come scrivere le due a mano', tutto(aMano), tutto(r));
    dice('la risposta all\'AI resta vera', [['ohwx'], ['ohwx', 'sks']], [risposta.risultato.trigger_words, r.stato.globalTriggers]);

    const x = await due();
    x.render().handleGlobalTagsChange(['ohwx']); await x.attendi();
    const vecchioX = x.render();
    await conMcp(x).chiama('add_trigger_words', { words: ['sks'] });
    vecchioX.handleDeleteTagFromProject('ohwx'); await x.attendi();
    dice('X su «ohwx» nell\'elenco disegnato prima: esce solo «ohwx», «sks» dell\'AI resta', [['sks'], ['a:sks+cat', 'b:sks+dog']], [x.stato.globalTriggers, schermo(x)]);

    const y = await due();
    y.render().handleGlobalTagsChange(['ohwx']); await y.attendi();
    const vecchioY = y.render();
    await conMcp(y).chiama('remove_trigger_words', { words: ['ohwx'] });
    vecchioY.handleGlobalTagsChange(['ohwx', 'sks']); await y.attendi();
    dice('«sks» scritto dopo che l\'AI ha tolto «ohwx»: «ohwx» non torna', [['sks'], ['a:sks+cat', 'b:sks+dog']], [y.stato.globalTriggers, schermo(y)]);

    const z = await due();
    const vecchioZ = z.render();
    await conMcp(z).chiama('add_trigger_words', { words: ['OHWX'] });
    vecchioZ.handleGlobalTagsChange(['ohwx']); await z.attendi();
    dice('la stessa parola con altre maiuscole scritta nel riquadro disegnato prima: una copia sola, con la grafia dell\'AI', [['OHWX'], ['a:OHWX+cat', 'b:OHWX+dog']],
        [z.stato.globalTriggers, schermo(z)]);
}

console.log('\n--- R3: Ctrl+Z a galleria vuota ---');
{
    // ITALIANO: a galleria vuota il cambio non e' un passo: Ctrl+Z non lo annulla, e la risposta lo dice.
    // ENGLISH: with an empty gallery the change is no step: Ctrl+Z does not undo it, and the answer says so.
    const r = await due();
    r.modifica(() => []); await r.attendi();
    const risposta = await conMcp(r).chiama('add_trigger_words', { words: ['ohwx'] });
    await undo(r);
    dice('dopo Ctrl+Z la trigger e\' ancora nel riquadro e sulle foto tornate', [['ohwx'], ['a:ohwx+cat', 'b:ohwx+dog']], [r.stato.globalTriggers, schermo(r)]);
    dice('la nota della risposta dice proprio questo', true, /Ctrl\+Z does not/.test(risposta.risultato.note));
}

console.log('\n--- R4: solo foto nel cestino ---');
{
    // ITALIANO: «a» ha «ohwx» nel suo .txt; la trigger «ohwx» e' nel riquadro; tutte le foto nel cestino. Come col
    //           riquadro a mano la trigger tolta esce anche dalle foto nel cestino (e Ctrl+Z la rimette): la
    //           risposta lo deve dire, non «cambia solo il riquadro».
    // ENGLISH: "a" has "ohwx" in its .txt; the trigger "ohwx" is in the box; every photo in the trash. As with the
    //          box by hand the removed trigger leaves the trashed photos too (and Ctrl+Z puts it back): the answer
    //          must say so, not "only the box changes".
    const prepara = async () => {
        const r = creaApp([foto('a', ['cat', 'ohwx']), foto('b', ['dog'])]);
        r.importa(); await r.attendi();
        r.render().handleGlobalTagsChange(['ohwx']); await r.attendi();
        r.modifica(prev => prev.map(f => ({ ...f, isTrashed: true }))); await r.attendi();
        return r;
    };
    const r = await prepara();
    const m = conMcp(r);
    const risposta = await m.chiama('remove_trigger_words', { words: ['ohwx'] });
    const aMano = await prepara();
    aMano.render().handleGlobalTagsChange([]); await aMano.attendi();
    dice('come il riquadro a mano', tutto(aMano), tutto(r));
    dice('risposta: 0 foto aperte, 2 nel cestino cambiate, la nota dice cestino e Ctrl+Z, non «solo il riquadro»', [0, 2, true, true, false, [false]],
        [risposta.risultato.photos_changed, risposta.risultato.trashed_photos_changed, /trash/.test(risposta.risultato.note), /Ctrl\+Z/.test(risposta.risultato.note),
            /only the box|removed from the box\.$/.test(risposta.risultato.note), m.fine]);
    await undo(r);
    dice('Ctrl+Z la rimette, anche su «a» (il tag del suo .txt)', [['ohwx'], ['a:ohwx+cat', 'b:ohwx+dog']], [r.stato.globalTriggers, schermo(r)]);
    const aggiunta = await m.chiama('add_trigger_words', { words: ['sks'] });
    dice('add_trigger_words con solo foto nel cestino: anche lei le conta', [0, 2], [aggiunta.risultato.photos_changed, aggiunta.risultato.trashed_photos_changed]);
    const server = fs.readFileSync(path.join(radice, 'electron/mcp-server.src.mjs'), 'utf8');
    dice('la descrizione di remove_trigger_words non dice piu\' che senza foto aperte cambia solo il riquadro, e nomina il cestino', [false, true],
        [/With no photo open only the box changes/.test(server), /in the trash/.test(server)]);
}

console.log('\n--- revisione 9, S2: la nota dice il vero in ogni combinazione ---');
{
    // ITALIANO: prima, con solo foto nel cestino, una chiamata che non cambiava niente (already_present, not_found)
    //           rispondeva che il cambio c'era e che Ctrl+Z lo annullava (Ctrl+Z annullava invece l'azione di
    //           prima dell'utente), e se cambiava solo il riquadro la nota citava trashed_photos_changed, che nella
    //           risposta non c'era. Ogni combinazione si prova sul banco vero: nota attesa, nota coerente con la
    //           risposta e con i passi, e Ctrl+Z che fa quello che la nota promette.
    // ENGLISH: before, with only photos in the trash, a call that changed nothing (already_present, not_found)
    //          answered that the change was there and that Ctrl+Z undid it (Ctrl+Z undid the user's action before
    //          instead), and if only the box changed the note named trashed_photos_changed, which was not in the
    //          answer. Every combination is tried on the real bench: expected note, note consistent with the answer
    //          and the steps, and Ctrl+Z doing what the note promises.
    const conCestino = (r) => r.stato.images.map(f => f.id + ':' + f.tags.join('+') + (f.isTrashed ? '(cestino)' : ''));
    const prepara = async (fotoIniziali, trigger, dopo) => {
        const r = creaApp(fotoIniziali);
        if (fotoIniziali.length) { r.importa(); await r.attendi(); } else await r.attendi();
        if (trigger.length) { r.render().handleGlobalTagsChange(trigger); await r.attendi(); }
        if (dopo) { r.modifica(dopo); await r.attendi(); }
        return r;
    };
    const ab = () => [foto('a', ['cat']), foto('b', ['dog'])];
    const tuttiNelCestino = prev => prev.map(f => ({ ...f, isTrashed: true }));
    // ITALIANO: `tag` tolto a mano dalle foto scelte, e le foto scelte messe nel cestino.
    // ENGLISH: `tag` removed by hand from the chosen photos, and the chosen photos moved to the trash.
    const cambia = (tag, togliDa, cestino) => prev => prev.map(f => ({
        ...f, tags: togliDa.includes(f.id) ? f.tags.filter(x => x !== tag) : f.tags, isTrashed: cestino.includes(f.id),
    }));
    const casi = [
        ['nessun cambio, solo foto nel cestino, parola gia\' presente', ab(), ['ohwx'], tuttiNelCestino, 'add_trigger_words', ['OHWX'], /^Nothing changed: the box already had/],
        ['nessun cambio, solo foto nel cestino, parola che non c\'e\'', ab(), ['ohwx'], tuttiNelCestino, 'remove_trigger_words', ['zzz'], /^Nothing changed: none of these words/],
        ['nessun cambio, foto aperte', ab(), ['ohwx'], null, 'add_trigger_words', ['OHWX'], /^Nothing changed: the box already had/],
        ['nessun cambio, galleria del tutto vuota', [], ['ohwx'], null, 'remove_trigger_words', ['zzz'], /^Nothing changed: none of these words/],
        ['solo il riquadro, solo foto nel cestino', ab(), ['ohwx', 'sks'], cambia('sks', ['a', 'b'], ['a', 'b']), 'remove_trigger_words', ['sks'], /^Only the box changed/],
        ['solo il riquadro, foto aperte', ab(), ['ohwx', 'sks'], cambia('sks', ['a', 'b'], []), 'remove_trigger_words', ['sks'], /^Only the box changed/],
        ['foto del cestino cambiate, solo foto nel cestino', ab(), ['ohwx'], tuttiNelCestino, 'remove_trigger_words', ['ohwx'], /^No photo is open, only photos in the trash/],
        ['foto del cestino cambiate, le aperte no', ab(), ['ohwx', 'sks'], cambia('sks', ['a'], ['b']), 'remove_trigger_words', ['sks'], /^No open photo had to change, only photos in the trash/],
        ['foto aperte e foto nel cestino', ab(), ['ohwx'], cambia('', [], ['b']), 'add_trigger_words', ['sks'], /^Changed in the program only[^]*photos in the trash changed too/],
        ['galleria del tutto vuota', [], [], null, 'add_trigger_words', ['ohwx'], /^No photo is loaded: [^]*no photo loaded at all[^.]*Ctrl\+Z does not/],
        ['galleria del tutto vuota, trigger tolta', [], ['ohwx'], null, 'remove_trigger_words', ['ohwx'], /^No photo is loaded: [^]*no photo loaded at all[^.]*Ctrl\+Z does not/],
    ];
    for (const [nome, fotoIniziali, trigger, dopo, strumento, parole, notaAttesa] of casi) {
        const r = await prepara(fotoIniziali, trigger, dopo);
        const prima = { riquadro: r.stato.globalTriggers, foto: conCestino(r), passi: r.stato.history.length };
        const risposta = await conMcp(r).chiama(strumento, { words: parole });
        const { note, ...campi } = risposta.risultato;
        const cambioRiquadro = r.stato.globalTriggers.length !== prima.riquadro.length;
        const passoNuovo = r.stato.history.length > prima.passi;
        const coerenza = {
            'nota attesa': notaAttesa.test(note),
            '«Nothing changed» solo se il riquadro non cambia': /Nothing changed/.test(note) === !cambioRiquadro,
            'trashed_photos_changed nominato solo se c\'e\'': /trashed_photos_changed/.test(note) === ('trashed_photos_changed' in campi),
            '«Ctrl+Z lo annulla» solo se c\'e\' un passo': !/can undo it with Ctrl\+Z/.test(note) || passoNuovo,
            '«Ctrl+Z non lo annulla» solo senza nessuna foto e con un cambio': /Ctrl\+Z does not/.test(note) === (cambioRiquadro && prima.foto.length === 0),
            'un passo solo se il riquadro cambia con delle foto': passoNuovo === (cambioRiquadro && prima.foto.length > 0),
            // ITALIANO: revisione 10, T3: senza cambio la nota dice che non c'e' un passo, ma non cosa farebbe Ctrl+Z.
            // ENGLISH: review 10, T3: with no change the note says there is no step, but not what Ctrl+Z would do.
            '«Nothing changed» non dice cosa farebbe Ctrl+Z': !/Nothing changed/.test(note)
                || (/not an undo step/.test(note) && !/Ctrl\+Z (would|will|undoes|takes|brings)|earlier action/.test(note)),
        };
        let ctrlZ = 'nessun passo';
        if (passoNuovo) { await undo(r); ctrlZ = [r.stato.globalTriggers, conCestino(r)]; }
        dice(`S2, ${nome}: la nota dice il vero, e Ctrl+Z (se promesso) torna a prima della chiamata`,
            [Object.fromEntries(Object.keys(coerenza).map(k => [k, true])), passoNuovo ? [prima.riquadro, prima.foto] : 'nessun passo'],
            [coerenza, ctrlZ]);
    }
}

console.log('\n--- revisione 10, T3: «Nothing changed» non dice cosa farebbe Ctrl+Z ---');
{
    // ITALIANO: la nota diceva «Ctrl+Z would undo an earlier action of the user instead», falso in due casi: senza
    //           cronologia Ctrl+Z non fa niente; dopo un add_tags dell'AI Ctrl+Z annulla quello. Qui i due casi sul banco:
    //           Ctrl+Z fa davvero quello che si dice, e la nota non dice niente di Ctrl+Z se non che la chiamata non e' un passo.
    // ENGLISH: the note said "Ctrl+Z would undo an earlier action of the user instead", false in two cases: with no history
    //          Ctrl+Z does nothing; after an add_tags of the AI Ctrl+Z undoes that. Here the two cases on the bench: Ctrl+Z
    //          really does what is said, and the note says nothing of Ctrl+Z but that the call is not an undo step.
    const vistaN = (r) => [r.stato.globalTriggers, schermo(r)];
    const notaGiusta = (nota) => /^Nothing changed/.test(nota) && /not an undo step/.test(nota)
        && !/Ctrl\+Z (would|will|undoes|takes|brings)|earlier action|of the user/.test(nota);
    // ITALIANO: programma appena aperto, nessuna foto e nessuna cronologia.  ENGLISH: program just opened, no photo and no history.
    const n1 = creaApp([], { trigger: ['ohwx'] });
    await n1.attendi();
    const r1 = await conMcp(n1).chiama('remove_trigger_words', { words: ['zzz'] });
    const prima1 = vistaN(n1);
    await undo(n1);
    dice('T3, nessuna cronologia: Ctrl+Z non fa niente, e la nota non gli fa annullare niente', [prima1, true], [vistaN(n1), notaGiusta(r1.risultato.note)]);
    // ITALIANO: l'AI fa add_tags e poi add_trigger_words di una parola gia' nel riquadro.
    // ENGLISH: the AI does add_tags and then add_trigger_words of a word already in the box.
    const n2 = creaApp([foto('a', ['cat'])]);
    n2.importa(); await n2.attendi();
    n2.render().handleGlobalTagsChange(['ohwx']); await n2.attendi();
    const m2 = conMcp(n2);
    await m2.chiama('add_tags', { ids: ['a'], tags: ['red'] });
    const r2 = await m2.chiama('add_trigger_words', { words: ['OHWX'] });
    await undo(n2);
    dice('T3, dopo un add_tags dell\'AI: Ctrl+Z annulla l\'add_tags, e la nota non parla di un\'azione dell\'utente', [[['ohwx'], ['a:ohwx+cat']], true],
        [vistaN(n2), notaGiusta(r2.risultato.note)]);
}

console.log('\n--- R5: foto col .txt non letto ---');
{
    // ITALIANO: come add_tags, la risposta elenca le foto cambiate il cui .txt non si e' letto (Salva non lo scrive).
    // ENGLISH: like add_tags, the answer lists the changed photos whose .txt was not read (Save does not write it).
    const base = [];
    const r = creaApp([{ ...foto('a', []), originalTags: base, baseTxtNonLetto: base, tags: [] }, foto('b', ['dog'])]);
    r.importa(); await r.attendi();
    const m = conMcp(r);
    const risposta = await m.chiama('add_trigger_words', { words: ['ohwx'] });
    dice('txt_unreadable con «a» e la sua nota, come add_tags', [['a'], true, 2], [risposta.risultato.txt_unreadable, /txt_unreadable/.test(risposta.risultato.note), risposta.risultato.photos_changed]);
    dice('l\'avviso conta 1 foto da salvare: la differenza con photos_changed e\' «a», spiegata da txt_unreadable', [t.mcpEditedNoticeOne, [false, true]],
        [m.toast && m.toast.message, r.stato.images.map(f => G.fotoDaSalvare(f, r.stato.globalTriggers))]);
    const server = fs.readFileSync(path.join(radice, 'electron/mcp-server.src.mjs'), 'utf8');
    dice('la descrizione non promette il .txt a chi non si e\' potuto leggere', [false, true],
        [/and is written first in their \.txt files\./.test(server), /goes first in their \.txt files when the user saves \(not in a \.txt that could not be read/.test(server)]);
}

console.log('\n--- revisione 10, T1: l\'elenco dei tag del progetto cambia nello stesso disegno in cui la trigger aspetta ---');
{
    // ITALIANO: l'elenco dei tag del progetto cambia da solo (l'import di un file di tag, dopo un `await`) nello stesso
    //           disegno in cui una chiamata sulle trigger aspetta. L'effetto dell'elenco chiede il suo passo con un
    //           setImages che si disegna solo al giro dopo: prima chi aspettava ripartiva subito, la trigger entrava in
    //           quel giro, e un passo solo teneva l'elenco nuovo e la trigger (Ctrl+Z toglieva tutte e due le cose).
    //           Deve andare come a mano: l'elenco in un passo, la trigger in un altro.
    // ENGLISH: the project tag list changes alone (importing a tag file, after an `await`) in the same redraw in which a
    //          trigger call waits. The list effect asks for its step with a setImages drawn only in the next round:
    //          whoever waited used to resume at once, the trigger went into that round, and a single step held the new
    //          list and the trigger (Ctrl+Z took both away). It must go as by hand: the list in one step, the trigger
    //          in another.
    const elencoPassi = (r) => r.refs.customTagsHistoryRef.current.map(e => e.join(','));
    const prepara = async (trigger = []) => {
        const r = creaApp([foto('a', ['cat'])], { elenco: ['x'] });
        r.importa(); await r.attendi();
        if (trigger.length) { r.render().handleGlobalTagsChange(trigger); await r.attendi(); }
        return r;
    };
    for (const [strumento, triggerPrima, dopo] of [['add_trigger_words', [], ['ohwx']], ['remove_trigger_words', ['ohwx'], []]]) {
        const r = await prepara(triggerPrima);
        const m = conMcp(r);
        const gestore = m.aggancia();
        const inizio = Date.now();
        r.aggiungiAlProgetto('nuovo');
        await gestore({ id: 1, strumento, argomenti: { words: ['ohwx'] } });
        const durata = Date.now() - inizio;
        await r.attendi();
        const aMano = await prepara(triggerPrima);
        aMano.aggiungiAlProgetto('nuovo'); await aMano.attendi();
        aMano.render().handleGlobalTagsChange(dopo); await aMano.attendi();
        dice(`T1, ${strumento}: elenco e trigger in due passi, come a mano`, [tutto(aMano), elencoPassi(aMano)], [tutto(r), elencoPassi(r)]);
        dice(`T1, ${strumento}: la risposta arriva senza aspettare il tetto di 2 secondi`, true, durata < 1500);
        await undo(r);
        dice(`T1, ${strumento}: Ctrl+Z annulla solo la trigger, i tag importati restano`, [triggerPrima, 'x,nuovo'], [r.stato.globalTriggers, r.stato.customProjectTags.join(',')]);
        await undo(r);
        dice(`T1, ${strumento}: il secondo Ctrl+Z toglie i tag importati`, [triggerPrima, 'x'], [r.stato.globalTriggers, r.stato.customProjectTags.join(',')]);
    }
    // ITALIANO: il tetto resta di 2 secondi in tutto, anche se l'attesa si ripete: con un passo chiesto che non arriva
    //           mai (un caso che il programma non ha, qui forzato) l'attesa finisce lo stesso dopo circa 2 secondi.
    // ENGLISH: the cap stays 2 seconds in all, even if the wait repeats: with an asked step that never comes (a case the
    //          program does not have, forced here) the wait ends anyway after about 2 seconds.
    {
        const r = await prepara();
        const funzioni = r.render();
        r.refs.passoElencoChiestoRef.current = true;
        const inizio = Date.now();
        await funzioni.aspettaDisegno();
        const durata = Date.now() - inizio;
        r.refs.passoElencoChiestoRef.current = false;
        await r.attendi();
        dice('T1: con un passo chiesto che non arriva, l\'attesa finisce dopo circa 2 secondi in tutto', true, durata >= 1900 && durata < 2600);
    }
}

console.log('\n--- descrizioni e guida pubblica ---');
{
    const server = fs.readFileSync(path.join(radice, 'electron/mcp-server.src.mjs'), 'utf8');
    dice('il server registra add_trigger_words e remove_trigger_words', [true, true],
        [/registerTool\('add_trigger_words'/.test(server), /registerTool\('remove_trigger_words'/.test(server)]);
    dice('remove_tags rimanda a remove_trigger_words', true, /cannot be removed this way: use remove_trigger_words/.test(server));
    const guida = fs.readFileSync(path.join(radice, 'skills/lora-dataset-tagging/SKILL.md'), 'utf8');
    dice('la guida pubblica spiega i due strumenti e non dice piu\' che le trigger le mette solo l\'utente', [true, true, false],
        [/add_trigger_words/.test(guida), /remove_trigger_words/.test(guida), /not through MCP/.test(guida)]);
    const ponte = fs.readFileSync(path.join(radice, 'electron/claude-bridge.cjs'), 'utf8');
    dice('il ponte dell\'estensione per Claude elenca anche i due strumenti nuovi', true, /remove_tags, add_trigger_words, remove_trigger_words/.test(ponte));
    // ITALIANO: R3, «si annulla con Ctrl+Z» solo con delle foto caricate, ovunque lo si dica.
    // ENGLISH: R3, "Ctrl+Z undoes it" only with photos loaded, wherever it is said.
    const readme = fs.readFileSync(path.join(radice, 'README.md'), 'utf8');
    dice('R3: descrizioni, guida e README non promettono Ctrl+Z a galleria vuota', [false, false, false, true, true, true],
        [/The user can undo it with Ctrl\+Z\./.test(server), /the user can undo it with Ctrl\+Z,/.test(guida), /\*\*Ctrl\+Z\*\* takes it back\./.test(readme),
            /no photo[^.]*Ctrl\+Z does not/i.test(server), /no photo[^.]*Ctrl\+Z does not/i.test(guida), /no photo[^.]*Ctrl\+Z does not/i.test(readme)]);
    // ITALIANO: revisione 9, S3. «Aperta» nel programma vuol dire fuori dal cestino: con solo foto nel cestino Ctrl+Z
    //           annulla il cambio. Il README diceva «with photos open» e «with no photo open only the box changes»,
    //           falso con solo foto nel cestino: ora tutti e tre dicono «loaded», nominano il cestino e «no photo
    //           loaded at all», e nessuno lega Ctrl+Z alle foto «open».
    // ENGLISH: review 9, S3. "Open" in the program means out of the trash: with only photos in the trash Ctrl+Z undoes
    //          the change. The README said "with photos open" and "with no photo open only the box changes", false
    //          with only trashed photos: now all three say "loaded", name the trash and "no photo loaded at all", and
    //          none ties Ctrl+Z to "open" photos.
    const testi = { server, guida, readme };
    dice('S3: descrizioni, guida e README dicono «loaded», nominano il cestino e non legano Ctrl+Z alle foto «open»',
        Object.fromEntries(Object.keys(testi).map(k => [k, [true, true, true, false, false]])),
        Object.fromEntries(Object.entries(testi).map(([k, testo]) => [k, [
            /with photos loaded[^.]*Ctrl\+Z/i.test(testo.replace(/\*\*/g, '')),
            /photos loaded[,(]? ?\(?even only in the trash/i.test(testo),
            /no photo loaded at all[^.]*Ctrl\+Z does not/i.test(testo),
            /photos open[^.]*Ctrl\+Z/i.test(testo.replace(/\*\*/g, '')),
            /no photo open[^.]*(only the box|Ctrl\+Z)/i.test(testo),
        ]])));
    // ITALIANO: revisione 10, T4. Anche le note della risposta (le costanti NOTA_* di mcpBridge.ts), che l'AI legge a ogni
    //           chiamata: dicevano ancora «With no photo open this is not an undo step», la regola tolta dai testi qui
    //           sopra, falsa con solo foto nel cestino e in contrasto con la nota del solo cestino. Nessuna nota lega
    //           «nessuna foto aperta» a «niente Ctrl+Z / solo il riquadro», e le due note a galleria vuota dicono «no photo
    //           loaded at all».
    // ENGLISH: review 10, T4. The answer notes too (the NOTA_* constants of mcpBridge.ts), which the AI reads at every call:
    //          they still said "With no photo open this is not an undo step", the rule removed from the texts above, false
    //          with only trashed photos and at odds with the only-trash note. No note ties "no photo open" to "no Ctrl+Z /
    //          only the box", and the two empty-gallery notes say "no photo loaded at all".
    const ponteMcp = fs.readFileSync(path.join(radice, 'src/utils/mcpBridge.ts'), 'utf8');
    const note = Object.fromEntries([...ponteMcp.matchAll(/^const (NOTA_\w+) = '((?:[^'\\]|\\.)*)';/gm)].map(([, nome, testo]) => [nome, testo]));
    const senzaFoto = ['NOTA_TRIGGER_SENZA_FOTO', 'NOTA_TRIGGER_TOLTE_SENZA_FOTO'];
    dice('T4: le note di mcpBridge.ts si leggono tutte, comprese le due a galleria vuota', [true, true], [Object.keys(note).length >= 10, senzaFoto.every(n => n in note)]);
    dice('T4: nessuna nota lega «no photo open» a «niente Ctrl+Z» o a «solo il riquadro», e nessuna lega Ctrl+Z alle foto «open»',
        Object.fromEntries(Object.keys(note).map(n => [n, [false, false]])),
        Object.fromEntries(Object.entries(note).map(([n, testo]) => [n, [
            /no photo (is )?open[^.]*(not an undo step|Ctrl\+Z does not|only the box)/i.test(testo),
            /photos open[^.]*Ctrl\+Z/i.test(testo),
        ]])));
    dice('T4: le note a galleria vuota dicono «No photo is loaded» e «no photo loaded at all»',
        Object.fromEntries(senzaFoto.map(n => [n, [true, true]])),
        Object.fromEntries(senzaFoto.map(n => [n, [/^No photo is loaded:/.test(note[n] || ''), /no photo loaded at all[^.]*Ctrl\+Z does not/i.test(note[n] || '')]])));
}

// ITALIANO: una foto nel cestino quando l'AI cambia le trigger cambia anche lei: ripristinata e' da salvare, ma l'avviso
//           non la contava. Finche' e' nel cestino non si conta, e la risposta all'AI resta la stessa.
// ENGLISH: a photo in the trash when the AI changes the triggers changes too: once restored it is to be saved, but the
//          notice did not count it. While in the trash it is not counted, and the answer to the AI stays the same.
console.log('\n--- foto nel cestino mentre l\'AI cambia le trigger, poi ripristinata ---');
for (const strumento of ['add_trigger_words', 'remove_trigger_words']) {
    const r = await due(), m = conMcp(r), togli = strumento === 'remove_trigger_words';
    const cestina = async (id, si) => { r.modifica(p => p.map(f => (f.id === id ? { ...f, isTrashed: si } : f))); await r.attendi(); };
    if (togli) {
        r.render().handleGlobalTagsChange(['ohwx'], []); await r.attendi();
        r.modifica(p => p.map(f => ({ ...f, originalTags: [...f.tags] }))); await r.attendi();
    }
    await cestina('b', true);
    const { risultato } = await m.chiama(strumento, { words: ['ohwx'] });
    dice(`${strumento}: una foto aperta e una nel cestino`, [1, 1], [risultato.photos_changed, risultato.trashed_photos_changed]);
    dice('...con b nel cestino l\'avviso ne conta una', t.mcpEditedNoticeOne, m.fineLavoro());
    await cestina('b', false);
    dice('...ripristinata b, l\'avviso ne conta due', t.mcpEditedNotice.replace('{n}', '2'), m.fineLavoro());
    await cestina('a', true);
    dice('...con a nel cestino resta b, da sola', t.mcpEditedNoticeOne, m.fineLavoro());
}

process.exit(esito());

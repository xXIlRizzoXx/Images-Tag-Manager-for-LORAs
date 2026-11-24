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
    'window', 'showNotification', 't', 'setToast', 'fotoDaSalvare', 'mcpCambiateRef', 'mcpFineRef', 'mcpAvvisoRef', 'handleGlobalTagsChange'];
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

console.log('\n--- eseguiStrumentoMcp da solo: le regole del riquadro ---');
{
    const ctx = (trigger, fotoAperte = [{ id: 'a', tags: [] }]) => {
        const c = { chiamate: [], trigger };
        c.foto = () => fotoAperte;
        c.trigger = () => c.trigger_;
        c.trigger_ = trigger;
        c.applica = () => { throw new Error('applica non va usata per le trigger'); };
        c.applicaTrigger = (nuove) => { c.chiamate.push(nuove); c.trigger_ = nuove; return 1; };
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
    dice('nessuna foto aperta: il riquadro cambia lo stesso e la nota lo dice', [[['ohwx']], true], [c.chiamate, /No photo is open/.test(r.risultato.note)]);
    c = ctx([], [{ id: 'a', tags: [], isTrashed: true }]);
    r = await B.eseguiStrumentoMcp('remove_trigger_words', { words: ['x'] }, c);
    dice('solo foto nel cestino: conta come nessuna foto aperta', true, /No photo is open/.test(r.risultato.note));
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
        [risposta.risultato.trigger_words, risposta.risultato.photos_changed, /No photo is open/.test(risposta.risultato.note), m.fine]);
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
        [r.stato.globalTriggers, r.refs.globalTriggersRef.current, risposta.risultato.photos_changed, r.stato.history.length, /No photo is open/.test(risposta.risultato.note)]);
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
    await undo(r);
    dice('Ctrl+Z torna a prima delle sei chiamate (fatte prima di un disegno, sono un passo solo)', [[], ['a:cat', 'b:dog']], [r.stato.globalTriggers, schermo(r)]);

    // ITALIANO: le stesse chiamate una alla volta (un disegno fra l'una e l'altra): stesso risultato, sei passi.
    // ENGLISH: the same calls one at a time (a redraw between them): same result, six steps.
    const s = await due();
    const ms = conMcp(s);
    for (const [strumento, argomenti] of [['add_trigger_words', { words: ['t1'] }], ['add_tags', { ids: ['a'], tags: ['x'] }], ['add_trigger_words', { words: ['t2'] }],
        ['remove_trigger_words', { words: ['t1'] }], ['add_tags', { ids: ['b'], tags: ['y'] }], ['add_trigger_words', { words: ['t3'] }]]) await ms.chiama(strumento, argomenti);
    dice('una alla volta: stesso risultato', [['t2', 't3'], ['a:t2+t3+cat+x', 'b:t2+t3+dog+y']], [s.stato.globalTriggers, schermo(s)]);
    await undo(s);
    dice('una alla volta: Ctrl+Z toglie solo l\'ultima (t3)', [['t2'], ['a:t2+cat+x', 'b:t2+dog+y']], [s.stato.globalTriggers, schermo(s)]);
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
}

process.exit(esito());

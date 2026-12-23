/* ITALIANO: PROVA DI UNA FOTO CHIUSA MENTRE "TAGGA TUTTE CON AI" LA STA TAGGANDO
   Chiudendo una foto con la X della sua card mentre la sua richiesta era in volo, la risposta di
   Google veniva scartata (la foto non c'e' piu'), ma la foto si contava fra le "Foto taggate" del
   riepilogo, anche se non aveva ricevuto nessun tag. Una foto tolta PRIMA della sua richiesta si
   contava invece fra le saltate. La regola: una foto tolta durante la sua richiesta e' saltata,
   come quella tolta prima; mai taggata, mai non riuscita.
   Si eseguono i testi VERI presi da src/App.tsx (vedi ai-batch-harness.mjs).
   Uso:  node scripts/test-ai-batch-closed-photo.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF A PHOTO CLOSED WHILE "AUTO-TAG ALL WITH AI" IS TAGGING IT
   Closing a photo with the X on its card while its request was in flight, Google's answer was
   discarded (the photo is gone), but the photo counted among the summary's "Photos tagged", although
   it got no tag. A photo removed BEFORE its request counted as skipped instead. The rule: a photo
   removed during its request is skipped, like one removed before; never tagged, never failed.
   The REAL code taken from src/App.tsx is run (see ai-batch-harness.mjs).
   Usage:  node scripts/test-ai-batch-closed-photo.mjs      (exits with code 1 if anything is off) */

import { nuovaApp, BUONA, t } from './ai-batch-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const TRE = ['f1', 'f2', 'f3'].map(id => ({ id }));
const riepilogo = (n) => t.aiBatchDone.replace('{ok}', String(n.ok)).replace('{err}', String(n.err)).replace('{skip}', String(n.skip)).replace('{n}', String(n.tag));

console.log('\n--- 3 foto: la seconda si chiude mentre la sua richiesta e\' in volo ---');
{
    let app;
    app = nuovaApp(TRE, (n) => {
        // ITALIANO: la X della card: la foto esce dall'elenco vivo (handleCloseImage), non va nel cestino.
        // ENGLISH: the card's X: the photo leaves the live list (handleCloseImage), it is not trashed.
        if (n === 2) app.imagesRef.current = app.imagesRef.current.filter(f => f.id !== 'f2');
        return BUONA;
    });
    await app.tutte();
    dice('tre richieste partite', 3, app.chiamate());
    dice('il riepilogo conta la foto chiusa fra le saltate, non fra le taggate',
        [[riepilogo({ ok: 2, err: 0, skip: 1, tag: 4 }), 'success']], app.notifiche);
}

// ITALIANO: fra un tentativo e l'altro il lotto aspetta 15 e 45 secondi. Una foto tolta in quel momento (chiusa
//           con la X o nel cestino) ripartiva verso Google fino a due volte, e se Google rifiutava ancora
//           contava fra le «Non riuscite», con il consiglio di riprovare.
//           Due foto: f1 fallisce le prime `guasti` volte, f2 va bene. `togli` si fa nell'attesa dopo la
//           richiesta numero `quando`, o con `inVolo` durante quella richiesta. `diF1` = le richieste di f1.
// ENGLISH: between one attempt and the next the batch waits 15 and 45 seconds. A photo removed at that moment
//          (closed with the X or trashed) left again towards Google up to twice, and when Google still refused
//          it counted as "Failed", with the advice to try again.
//          Two photos: f1 fails the first `guasti` times, f2 is fine. `togli` happens in the wait after request
//          number `quando`, or with `inVolo` during that request. `diF1` = f1's requests.
const errore = (stato, message = 'The model is overloaded.') => Object.assign(new Error(JSON.stringify({ error: { code: stato, message } })), { status: stato });
const chiudi = (app) => { app.imagesRef.current = app.imagesRef.current.filter(f => f.id !== 'f1'); };
const cestina = (app) => { app.imagesRef.current = app.imagesRef.current.map(f => { if (f.id === 'f1') f.isTrashed = true; return f; }); };
const conAttese = async (togli, { guasti = 9, quando = 1, inVolo = false, guasto = () => errore(503) } = {}) => {
    let app, diF1 = 0;
    app = nuovaApp([{ id: 'f1' }, { id: 'f2' }], (n) => {
        const ultimo = app.progressi[app.progressi.length - 1];
        if (ultimo && ultimo.done >= 1) return BUONA;
        diF1++;
        if (togli && n === quando) {
            const partita = app.tempo();
            const nellAttesa = (giri) => { if (app.tempo() > partita + 5000) togli(app); else if (giri > 0) queueMicrotask(() => nellAttesa(giri - 1)); };
            if (inVolo) togli(app); else nellAttesa(5000);
        }
        if (diF1 <= guasti) throw guasto();
        return BUONA;
    });
    await app.tutte();
    return { diF1, avvisi: app.notifiche, tagF1: app.foto[0].tags };
};
const SALTATA = [[riepilogo({ ok: 1, err: 0, skip: 1, tag: 2 }), 'success']];

console.log('\n--- la foto si toglie mentre si aspetta di riprovare ---');
dice('chiusa dopo il primo 503: non riparte ed e\' saltata', { diF1: 1, avvisi: SALTATA, tagF1: [] }, await conAttese(chiudi));
dice('nel cestino dopo il primo 503, poi Google risponderebbe: lo stesso, senza tag', { diF1: 1, avvisi: SALTATA, tagF1: [] }, await conAttese(cestina, { guasti: 1 }));
dice('chiusa nella seconda attesa', { diF1: 2, avvisi: SALTATA, tagF1: [] }, await conAttese(chiudi, { quando: 2 }));
dice('con un 429 al minuto: lo stesso', { diF1: 1, avvisi: SALTATA, tagF1: [] }, await conAttese(chiudi, { guasto: () => errore(429, 'RESOURCE_EXHAUSTED') }));

console.log('\n--- la foto si toglie durante una richiesta che poi fallisce ---');
dice('durante la terza: saltata, non «non riuscita»', { diF1: 3, avvisi: SALTATA, tagF1: [] }, await conAttese(chiudi, { quando: 3, inVolo: true }));
dice('durante la prima: non si riprova', { diF1: 1, avvisi: SALTATA, tagF1: [] }, await conAttese(chiudi, { inVolo: true }));
dice('rifiutata dal filtro di Google: saltata, e il riepilogo non parla di foto rifiutate', { diF1: 1, avvisi: SALTATA, tagF1: [] },
    await conAttese(chiudi, { inVolo: true, guasto: () => Object.assign(new Error('blocked'), { geminiKind: 'blocked' }) }));
dice('quota del giorno finita: il lotto si ferma lo stesso e lo dice', { diF1: 1, avvisi: [[`${t.aiError}: ${t.aiDailyQuota}`, 'error']], tagF1: [] },
    await conAttese(chiudi, { inVolo: true, guasto: () => errore(429, 'GenerateRequestsPerDayPerProjectPerModel') }));

// ITALIANO: tolta mentre Google non risponde, la foto non dice niente su di lui: il conto delle tre foto di fila non
//           riparte da zero. Prima ripartiva, e chi intanto toglieva una foto ogni tanto non arrivava mai al
//           fermo. Otto foto, ogni richiesta finisce con `guasto` (tranne le `buone`); si toglie f3, o le `via`.
// ENGLISH: removed while Google does not answer, the photo says nothing about it: the count of three photos in a
//          row does not restart from zero. It used to, and whoever kept removing a photo now and then never
//          reached the stop. Eight photos, every request ends with `guasto` (except the `buone`); f3 is removed, or the `via`.
const conFermo = async ({ guasto = () => errore(503), inVolo = true, nelCestino = false, via = ['f3'], buone = [] } = {}) => {
    const app = nuovaApp(['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8'].map(id => ({ id })), () => {
        const ultimo = app.progressi[app.progressi.length - 1];
        const id = 'f' + ((ultimo ? ultimo.done : 0) + 1);
        const togli = () => { app.imagesRef.current = nelCestino
            ? app.imagesRef.current.map(f => { if (f.id === id) f.isTrashed = true; return f; }) : app.imagesRef.current.filter(f => f.id !== id); };
        if (via.includes(id)) {
            const partita = app.tempo();
            const nellAttesa = (giri) => { if (app.tempo() > partita + 5000) togli(); else if (giri > 0) queueMicrotask(() => nellAttesa(giri - 1)); };
            if (inVolo) togli(); else nellAttesa(5000);
        }
        if (buone.includes(id)) return BUONA;
        throw guasto();
    });
    await app.tutte();
    return [app.chiamate(), app.notifiche[0] && app.notifiche[0][0]];
};
const senzaRete = () => new Error('fetch failed');
const OCCUPATO = `${t.aiError}: ${t.aiBusyStopped}`, RETE = `${t.aiError}: ${t.aiNetworkStopped}`;
console.log('\n--- Google non risponde e intanto la terza foto si toglie: il lotto si ferma lo stesso ---');
dice('premessa, nessuna tolta: 503, tre foto e si ferma', [9, OCCUPATO], await conFermo({ via: [] }));
dice('503, chiusa durante la sua richiesta: si ferma alla quarta', [10, OCCUPATO], await conFermo());
dice('503, nel cestino durante la richiesta: lo stesso', [10, OCCUPATO], await conFermo({ nelCestino: true }));
dice('503, chiusa nell\'attesa fra due tentativi: lo stesso', [10, OCCUPATO], await conFermo({ inVolo: false }));
dice('429 al minuto, nel cestino nell\'attesa: lo stesso', [10, OCCUPATO], await conFermo({ inVolo: false, nelCestino: true, guasto: () => errore(429, 'RESOURCE_EXHAUSTED') }));
dice('senza rete, chiusa durante la richiesta: si ferma alla quarta', [4, RETE], await conFermo({ guasto: senzaRete }));
dice('senza rete, una tolta ogni tre: si ferma lo stesso', [4, RETE], await conFermo({ guasto: senzaRete, via: ['f3', 'f6'] }));
console.log('\n--- ma una vera risposta di Google fa ripartire il conto, anche per una foto tolta ---');
dice('senza rete, poi f3 riceve una risposta buona mentre si chiude: servono altre tre foto', [6, RETE], await conFermo({ guasto: senzaRete, buone: ['f3'] }));
{
    let n = 0;
    dice('senza rete, poi f3 rifiutata dal filtro mentre si chiude: lo stesso', [6, RETE],
        await conFermo({ guasto: () => (++n === 3 ? Object.assign(new Error('blocked'), { geminiKind: 'blocked' }) : senzaRete()) }));
    n = 0;
    dice('senza rete, poi un errore 400 per f3 mentre si chiude: lo stesso', [6, RETE], await conFermo({ guasto: () => (++n === 3 ? errore(400, 'INVALID_ARGUMENT') : senzaRete()) }));
}

console.log('\n--- quello che NON deve cambiare ---');
dice('foto rimasta: dopo un 503 si riprova e si tagga', { diF1: 2, avvisi: [[riepilogo({ ok: 2, err: 0, skip: 0, tag: 4 }), 'success']], tagF1: ['cat', 'sofa'] }, await conAttese(null, { guasti: 1 }));
dice('foto rimasta e Google sempre sovraccarico: tre tentativi e non riuscita', { diF1: 3, avvisi: [[riepilogo({ ok: 1, err: 1, skip: 0, tag: 2 }) + ' ' + t.aiBatchGoogle.replace('{n}', '1'), 'info']], tagF1: [] }, await conAttese(null));
dice('nel cestino mentre arriva una risposta buona: i tag restano sulla foto', { diF1: 1, avvisi: [[riepilogo({ ok: 2, err: 0, skip: 0, tag: 4 }), 'success']], tagF1: ['cat', 'sofa'] }, await conAttese(cestina, { inVolo: true, guasti: 0 }));
{
    let app;
    app = nuovaApp(TRE, (n) => {
        // ITALIANO: la terza si chiude durante la PRIMA richiesta: non parte nemmeno, ed e' saltata.
        // ENGLISH: the third is closed during the FIRST request: it is not even sent, and it is skipped.
        if (n === 1) app.imagesRef.current = app.imagesRef.current.filter(f => f.id !== 'f3');
        return BUONA;
    });
    await app.tutte();
    dice('foto chiusa prima della sua richiesta: saltata, due richieste', [2, [[riepilogo({ ok: 2, err: 0, skip: 1, tag: 4 }), 'success']]],
        [app.chiamate(), app.notifiche]);
}
{
    const app = nuovaApp(TRE, () => BUONA);
    await app.tutte();
    dice('nessuna foto chiusa: tre taggate', [[riepilogo({ ok: 3, err: 0, skip: 0, tag: 6 }), 'success']], app.notifiche);
}

process.exit(esito());

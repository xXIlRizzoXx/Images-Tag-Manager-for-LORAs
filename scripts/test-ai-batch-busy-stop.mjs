/* ITALIANO: PROVA DI "TAGGA TUTTE CON AI" CON GOOGLE SOVRACCARICO PER UN BEL PEZZO
   Google risponde 503 "The model is overloaded" (o 429 per il limite al minuto) a ogni richiesta.
   Per ogni foto si riprovava dopo 15 e 45 secondi, poi si passava alla successiva: 300 foto
   erano circa 5 ore e 900 richieste, e alla fine solo "Non riuscite: 300", senza dire perche'.
   Il blocco per la rete assente contava solo gli errori senza risposta di Google. Ora tre foto
   di fila che, anche dopo i tentativi, trovano Google sovraccarico (o oltre il limite al minuto)
   fermano il lavoro con una frase che dice perche' e cosa fare.
   Si esegue il testo VERO preso da src/App.tsx (vedi ai-batch-harness.mjs), con l'orologio finto.
   Uso:  node scripts/test-ai-batch-busy-stop.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF "AUTO-TAG ALL WITH AI" WITH GOOGLE OVERLOADED FOR A LONG STRETCH
   Google answers 503 "The model is overloaded" (or 429 for the per-minute limit) to every request.
   Each photo was retried after 15 and 45 seconds, then the run moved on: 300 photos meant about
   5 hours and 900 requests, ending with just "Failed: 300", without saying why. The no-network
   stop only counted errors with no answer from Google. Now three photos in a row that, even after
   the retries, find Google overloaded (or past the per-minute limit) stop the run with a sentence
   saying why and what to do.
   The REAL code taken from src/App.tsx is run (see ai-batch-harness.mjs), with the fake clock.
   Usage:  node scripts/test-ai-batch-busy-stop.mjs      (exits with code 1 if anything is off) */

import { nuovaApp, BUONA, t, lingue } from './ai-batch-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const DIECI = Array.from({ length: 10 }, (_, i) => ({ id: 'f' + i }));
class ApiError extends Error {
    constructor(messaggio, stato) { super(messaggio); this.name = 'ApiError'; this.status = stato; }
}
const apiErrore = (stato, corpo) => new ApiError(JSON.stringify({ error: corpo }), stato);
const sovraccarico = () => apiErrore(503, { code: 503, status: 'UNAVAILABLE', message: 'The model is overloaded. Please try again later.' });
const quota429 = (quotaId) => apiErrore(429, { code: 429, status: 'RESOURCE_EXHAUSTED',
    message: 'You exceeded your current quota, please check your plan and billing details.',
    details: [{ '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{ quotaMetric: 'generativelanguage.googleapis.com/generate_content_free_tier_requests', quotaId, quotaValue: '10' }] }] });
const minuto = () => quota429('GenerateRequestsPerMinutePerProjectPerModel-FreeTier');
const giorno = () => quota429('GenerateRequestsPerDayPerProjectPerModel-FreeTier');
const fermata = [`${t.aiError}: ${t.aiBusyStopped}`, 'error'];
const riepilogo = (n) => t.aiBatchDone.replace('{ok}', String(n.ok)).replace('{err}', String(n.err)).replace('{skip}', '0').replace('{n}', String(n.tag))
    + (n.google ? ' ' + String(t.aiBatchGoogle).replace('{n}', String(n.google)) : '');
// ITALIANO: l'attesa scaduta: nessuno stato HTTP e nessuna risposta di Google.
// ENGLISH: the wait ran out: no HTTP status and no answer from Google.
const scaduta = () => Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });

console.log('\n--- il testo esiste nelle nove lingue ---');
dice('aiBusyStopped e\' una frase in it/en/fr/es/de/zh/ja/pt/ru', [],
    ['it', 'en', 'fr', 'es', 'de', 'zh', 'ja', 'pt', 'ru'].filter(l => !lingue[l] || typeof lingue[l].aiBusyStopped !== 'string' || lingue[l].aiBusyStopped.length < 20));
dice('aiBatchGoogle (il motivo nel riepilogo) e\' una frase con {n} nelle nove lingue', [],
    ['it', 'en', 'fr', 'es', 'de', 'zh', 'ja', 'pt', 'ru'].filter(l => !lingue[l] || String(lingue[l].aiBatchGoogle || '').split('{n}').length !== 2 || lingue[l].aiBatchGoogle.length < 20));

console.log('\n--- errori misti: sovraccarico e attesa scaduta si alternano ---');
{
    // ITALIANO: visto dal vivo il 20/12/2026: tre foto di fila non riuscite, ma ogni tipo di errore azzerava il conto
    //           dell'altro e il riepilogo diceva solo «Non riuscite: 3».
    // ENGLISH: seen live on 20/12/2026: three photos in a row failed, but each kind of error reset the other's
    //          count and the summary only said "Failed: 3".
    const app = nuovaApp(DIECI, (n) => { if (n === 4) throw scaduta(); throw sovraccarico(); });
    await app.tutte();
    dice('sovraccarica, scaduta, sovraccarica: si ferma alla terza foto e dice il perche\'', [7, [fermata]], [app.chiamate(), app.notifiche]);
}
{
    // ITALIANO: la rete cade dopo una foto sovraccarica: la causa che si dice e' quella dell'ultimo errore.
    // ENGLISH: the network drops after an overloaded photo: the cause given is the last error's.
    const app = nuovaApp(DIECI, (n) => { if (n <= 3) throw sovraccarico(); throw scaduta(); });
    await app.tutte();
    dice('sovraccarica, poi due senza rete: si ferma alla terza e dice che Google non si raggiunge',
        [5, [[`${t.aiError}: ${t.aiNetworkStopped}`, 'error']]], [app.chiamate(), app.notifiche]);
}
{
    const app = nuovaApp(DIECI.slice(0, 3), (n) => { if (n === 1) throw scaduta(); if (n === 2) return BUONA; throw sovraccarico(); });
    await app.tutte();
    dice('scaduta, riuscita, sovraccarica: il riepilogo dice che due non sono riuscite per Google',
        [[riepilogo({ ok: 1, err: 2, tag: 2, google: 2 }), 'info']], app.notifiche);
}

console.log('\n--- 10 foto, Google risponde 503 sovraccarico a tutto ---');
{
    const app = nuovaApp(DIECI, () => { throw sovraccarico(); });
    await app.tutte();
    dice('si ferma dopo tre foto di fila: 9 richieste (3 tentativi per foto), non 30', 9, app.chiamate());
    dice('...e dice il perche\', senza il riepilogo "Non riuscite: 10"', [fermata], app.notifiche);
}

console.log('\n--- 10 foto, ogni richiesta oltre il limite al minuto (429) ---');
{
    const app = nuovaApp(DIECI, () => { throw minuto(); });
    await app.tutte();
    dice('si ferma dopo tre foto di fila, con la stessa frase', [9, [fermata]], [app.chiamate(), app.notifiche]);
}

// ITALIANO: una foto ogni tre non si puo' mandare (un TIFF): l'errore nasce prima di chiamare Google e non dice
//           niente su di lui, ma azzerava il conto. Con due errori di Google e un TIFF alternati la fermata non
//           scattava mai: il lotto percorreva tutta la cartella, un minuto di attese per foto.
// ENGLISH: one photo in three cannot be sent (a TIFF): the error is born before calling Google and says nothing
//          about it, but it reset the count. With two Google errors and a TIFF alternating the stop never came:
//          the batch went through the whole folder, a minute of waits per photo.
console.log('\n--- foto che non si possono mandare in mezzo agli errori di Google ---');
const conTiff = (app, quali) => { app.foto.forEach((f, i) => { if (quali(i)) f.file = new File([new Uint8Array([73, 73, 42, 0])], f.id + '.tif', { type: 'image/tiff' }); }); return app; };
const unaOgniTre = (i) => i % 3 === 2;
{
    const app = conTiff(nuovaApp(DIECI, () => { throw sovraccarico(); }), unaOgniTre);
    await app.tutte();
    dice('503 a tutto, un TIFF ogni tre: si ferma alla quarta foto (9 richieste) e dice il perche\'', [9, [fermata]], [app.chiamate(), app.notifiche]);
}
{
    const app = conTiff(nuovaApp(DIECI, () => { throw scaduta(); }), unaOgniTre);
    await app.tutte();
    dice('rete assente, un TIFF ogni tre: 3 richieste, poi la fermata per la rete', [3, [[`${t.aiError}: ${t.aiNetworkStopped}`, 'error']]], [app.chiamate(), app.notifiche]);
}
{
    const app = conTiff(nuovaApp(DIECI, () => BUONA), unaOgniTre);
    await app.tutte();
    dice('Google risponde, un TIFF ogni tre: si arriva in fondo', [7, [[riepilogo({ ok: 7, err: 3, tag: 14 }) + ' ' + t.aiBatchNotSupported.replace('{n}', '3'), 'info']]], [app.chiamate(), app.notifiche]);
}
{
    const app = conTiff(nuovaApp(DIECI, () => { throw sovraccarico(); }), () => true);
    await app.tutte();
    dice('solo TIFF: nessuna richiesta e nessuna colpa a Google', [0, [[riepilogo({ ok: 0, err: 10, tag: 0 }) + ' ' + t.aiBatchNotSupported.replace('{n}', '10'), 'error']]], [app.chiamate(), app.notifiche]);
}
{
    const app = conTiff(nuovaApp(DIECI.slice(0, 6), (n) => { if (n === 7) return BUONA; throw sovraccarico(); }), (i) => i === 2);
    await app.tutte();
    dice('due sovraccariche, un TIFF, una riuscita: la riuscita azzera ancora il conto',
        [13, [[riepilogo({ ok: 1, err: 5, tag: 2, google: 4 }) + ' ' + t.aiBatchNotSupported.replace('{n}', '1'), 'info']]], [app.chiamate(), app.notifiche]);
}

console.log('\n--- Google va e viene: una foto riuscita azzera il conto ---');
{
    // ITALIANO: per foto: 3 tentativi falliti, 3 falliti, poi riesce al primo; e cosi' via.
    // ENGLISH: per photo: 3 failed attempts, 3 failed, then success at the first; and so on.
    const app = nuovaApp(DIECI.slice(0, 6), (n) => { if (n % 7 === 0) return BUONA; throw sovraccarico(); });
    await app.tutte();
    dice('tutte e sei le foto vengono provate, e alla fine c\'e\' il riepilogo, non la fermata',
        [14, [[riepilogo({ ok: 2, err: 4, tag: 4, google: 4 }), 'info']]], [app.chiamate(), app.notifiche]);
}
{
    // ITALIANO: una foto che riesce al secondo tentativo non conta come sovraccarico.
    // ENGLISH: a photo that succeeds on the second attempt does not count as overloaded.
    const app = nuovaApp(DIECI.slice(0, 4), (n) => { if (n % 2 === 0) return BUONA; throw sovraccarico(); });
    await app.tutte();
    dice('503 e poi riuscita, per quattro foto: tutte taggate, riepilogo verde',
        [8, [[riepilogo({ ok: 4, err: 0, tag: 8 }), 'success']]], [app.chiamate(), app.notifiche]);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const app = nuovaApp(DIECI, () => { throw giorno(); });
    await app.tutte();
    dice('quota del GIORNO finita: ci si ferma subito con la sua frase', [1, [[`${t.aiError}: ${t.aiDailyQuota}`, 'error']]], [app.chiamate(), app.notifiche]);
}
{
    // ITALIANO: due foto sovraccariche, poi una riuscita: niente fermata.
    // ENGLISH: two overloaded photos, then one success: no stop.
    const app = nuovaApp(DIECI.slice(0, 3), (n) => { if (n === 7) return BUONA; throw sovraccarico(); });
    await app.tutte();
    dice('due sovraccariche e una riuscita: riepilogo "Taggate 1, Non riuscite 2"',
        [7, [[riepilogo({ ok: 1, err: 2, tag: 2, google: 2 }), 'info']]], [app.chiamate(), app.notifiche]);
}
{
    const app = nuovaApp(DIECI.slice(0, 3), () => BUONA);
    await app.tutte();
    dice('Google risponde: tre foto taggate, riepilogo verde', [3, [[riepilogo({ ok: 3, err: 0, tag: 6 }), 'success']]], [app.chiamate(), app.notifiche]);
}

process.exit(esito());

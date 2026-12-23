/* ITALIANO: PROVA DI «TAGGA TUTTE CON AI» CON FOTO CHE NON SI POSSONO MANDARE A GOOGLE
   Con una chiavetta staccata a meta' lotto, o con foto TIFF, vuote o oltre i 20 MB, il riepilogo diceva
   solo «Non riuscite: N», senza il perche' (con una foto sola invece si dice). E dopo ogni foto mai
   mandata il lotto aspettava lo stesso l'intervallo fra due richieste: con 295 foto, oltre 20 minuti a
   vuoto. Ora il riepilogo dice quante foto non si leggono piu' dal disco e quante sono vuote, troppo grandi
   o in un formato che non si legge, e dopo una foto non mandata non si aspetta. Dice anche quante ne ha
   rifiutate Google con un errore 400 (un modello che non legge le immagini, una foto che non sa elaborare).
   Casi vicini: fra due foto mandate davvero l'intervallo resta; una foto rifiutata da Google (400) e' stata
   mandata, quindi si aspetta; Annulla ferma il lotto; i dati nascosti tengono la loro frase.
   Si esegue il handleAITagAll VERO di src/App.tsx con il servizio vero e un Google finto.
   Uso:  node scripts/test-ai-batch-unsendable.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF "AUTO-TAG ALL WITH AI" WITH PHOTOS THAT CANNOT BE SENT TO GOOGLE
   With a USB stick unplugged halfway, or with TIFF, empty or over 20 MB photos, the summary only said
   "Failed: N", without the reason (with a single photo it is given). And after every photo never sent the
   batch still waited the interval between two requests: with 295 photos, over 20 minutes for nothing. Now
   the summary says how many photos can no longer be read from the disk and how many are empty, too large or
   in an unreadable format, and after a photo not sent there is no wait. It also says how many Google refused
   with an error 400 (a model that does not read images, a photo it cannot process).
   Neighbouring cases: between two photos really sent the interval stays; a photo refused by Google (400)
   was sent, so the wait stays; Cancel stops the batch; the hidden details keep their own sentence.
   The REAL handleAITagAll of src/App.tsx runs with the real service and a fake Google.
   Usage:  node scripts/test-ai-batch-unsendable.mjs      (exits with code 1 if anything is off) */

import { creaControlli } from './main-harness.mjs';
import { nuovaApp, BUONA, t, lingue } from './ai-batch-harness.mjs';

const { dice, esito } = creaControlli();
const INTERVALLO = Math.floor(60000 / 14);
const TIFF = new Uint8Array([73, 73, 42, 0, 8, 0, 0, 0, 0, 0]);
// ITALIANO: come rendere una foto non mandabile.  ENGLISH: how to make a photo unsendable.
const GUASTI = {
    staccata: (f) => { Object.defineProperty(f.file, 'arrayBuffer', { value: async () => { throw new DOMException('gone', 'NotReadableError'); } }); },
    tiff: (f) => { f.file = new File([TIFF], f.id + '.tif', { type: 'image/tiff' }); },
    vuota: (f) => { f.file = new File([], f.id + '.png', { type: 'image/png' }); },
    enorme: (f) => { Object.defineProperty(f.file, 'size', { value: 21 * 1024 * 1024 }); },
};
/* ITALIANO: un lotto: `tipi` = per ogni foto 'buona' o un guasto. Torna avvisi, richieste, quando sono partite
   e quanto e' durato in tutto (orologio finto, le risposte sono immediate).
   ENGLISH: a batch: `tipi` = for each photo 'buona' or a fault. Returns the notices, the requests, when they
   left and how long it all took (fake clock, answers are immediate). */
const lotto = async (tipi, risposta = () => BUONA, durante) => {
    const partite = [];
    const app = nuovaApp(tipi.map((_, i) => ({ id: 'f' + i })), async (k) => { partite.push(app.tempo()); if (durante) durante(app, k); return risposta(k); });
    app.foto.forEach((f, i) => { if (GUASTI[tipi[i]]) GUASTI[tipi[i]](f); });
    const inizio = app.tempo();
    await app.tutte();
    return { avvisi: app.notifiche, chiamate: app.chiamate(), partite: partite.map(x => x - inizio), durata: app.tempo() - inizio };
};
const riepilogo = (modello, ok, err, tag, { illeggibili = 0, nonValide = 0, rifiutate = 0, google = 0 } = {}) => modello.replace('{ok}', ok).replace('{err}', err).replace('{skip}', 0).replace('{n}', tag)
    + (google ? ' ' + String(t.aiBatchGoogle).replace('{n}', google) : '') + (rifiutate ? ' ' + String(t.aiBatchRefused).replace('{n}', rifiutate) : '')
    + (illeggibili ? ' ' + String(t.aiBatchUnreadable).replace('{n}', illeggibili) : '') + (nonValide ? ' ' + String(t.aiBatchNotSupported).replace('{n}', nonValide) : '');

console.log('\n--- foto che non si leggono piu\' dal disco ---');
{
    const r = await lotto(['buona', 'buona', ...Array(20).fill('staccata')]);
    dice('chiavetta staccata dopo due foto: il riepilogo dice il motivo', [[riepilogo(t.aiBatchDone, 2, 20, 4, { illeggibili: 20 }), 'info']], r.avvisi);
    dice('...e dopo una foto non mandata non si aspetta', [2, 2 * INTERVALLO], [r.chiamate, r.durata]);
    dice('una sola', [[riepilogo(t.aiBatchDone, 1, 1, 2, { illeggibili: 1 }), 'info']], (await lotto(['staccata', 'buona'])).avvisi);
}

console.log('\n--- foto vuote, troppo grandi o in un formato che non si legge ---');
{
    const r = await lotto(['tiff', 'vuota', 'enorme']);
    dice('il riepilogo le conta insieme, senza richieste ne\' attese', { avvisi: [[riepilogo(t.aiBatchDone, 0, 3, 0, { nonValide: 3 }), 'error']], chiamate: 0, partite: [], durata: 0 }, r);
    const m = await lotto(['buona', 'tiff', 'staccata', 'buona']);
    dice('i due motivi insieme, ognuno con il suo numero', [[riepilogo(t.aiBatchDone, 2, 2, 4, { illeggibili: 1, nonValide: 1 }), 'info']], m.avvisi);
    dice('...e fra le due foto mandate c\'e\' l\'intervallo intero', [0, INTERVALLO], m.partite);
}

console.log('\n--- richieste che Google non accetta (400) ---');
const errore = (stato) => Object.assign(new Error(JSON.stringify({ error: { code: stato, message: 'Request contains an invalid argument.', status: 'INVALID_ARGUMENT' } })), { status: stato });
{
    const r = await lotto(Array(30).fill('buona'), () => { throw errore(400); });
    dice('trenta foto su trenta: il riepilogo dice il motivo, e si provano tutte', [30, [[riepilogo(t.aiBatchDone, 0, 30, 0, { rifiutate: 30 }), 'error']]], [r.chiamate, r.avvisi]);
    const m = await lotto(['buona', 'buona', 'staccata', 'tiff', 'buona'], (k) => { if (k === 1) throw errore(400); if (k === 2) throw new TypeError('fetch failed'); return BUONA; });
    dice('insieme ad altri motivi: ognuno con il suo numero', [[riepilogo(t.aiBatchDone, 1, 4, 2, { google: 1, rifiutate: 1, illeggibili: 1, nonValide: 1 }), 'info']], m.avvisi);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const o = await lotto(['buona', 'buona'], (k) => { if (k < 4) throw errore(503); return BUONA; });
    dice('Google sovraccarico (503): la frase di sempre, non quella del 400', [[riepilogo(t.aiBatchDone, 1, 1, 2, { google: 1 }), 'info']], o.avvisi);
    const r = await lotto(['buona', 'buona', 'buona']);
    dice('foto buone: nessuna frase in piu\' e l\'intervallo fra una richiesta e l\'altra', [[[riepilogo(t.aiBatchDone, 3, 0, 6), 'success']], [0, INTERVALLO, 2 * INTERVALLO]], [r.avvisi, r.partite]);
    const e = await lotto(['buona', 'buona'], (k) => { if (k === 2) return BUONA; throw Object.assign(new Error('{"error":{"code":400,"status":"INVALID_ARGUMENT"}}'), { status: 400 }); });
    dice('un 400 di Google: la richiesta era partita, quindi si aspetta', [[0, INTERVALLO], [[riepilogo(t.aiBatchDone, 1, 1, 2, { rifiutate: 1 }), 'info']]], [e.partite, e.avvisi]);
    const a = await lotto(['staccata', 'buona', 'buona'], () => BUONA, (app, k) => { if (k === 1) app.annulla(); });
    dice('annullato: il motivo delle foto gia\' viste resta', 1, a.avvisi.filter(([m]) => m.startsWith(t.aiBatchCancelled.slice(0, 15)) && m.includes(String(t.aiBatchUnreadable).replace('{n}', '1'))).length);
    // ITALIANO: la prima richiesta e' partita (429), poi al nuovo tentativo la foto non si legge piu'.
    // ENGLISH: the first request left (429), then at the retry the photo can no longer be read.
    let app; const partite = [];
    app = nuovaApp([{ id: 'f0' }, { id: 'f1' }], async (k) => { partite.push(app.tempo()); if (k > 1) return BUONA; GUASTI.staccata(app.foto[0]); throw Object.assign(new Error('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED"}}'), { status: 429 }); }, { rpm: 2 });
    await app.tutte();
    dice('foto sparita al secondo tentativo, con 2 richieste al minuto: l\'intervallo dalla richiesta partita resta', [2, true], [partite.length, partite[1] - partite[0] >= 30000]);
}
dice('le frasi esistono nelle nove lingue, con il numero', [], ['it', 'en', 'fr', 'es', 'de', 'zh', 'ja', 'pt', 'ru']
    .flatMap(l => ['aiBatchUnreadable', 'aiBatchNotSupported', 'aiBatchRefused'].filter(k => !String(lingue[l][k]).includes('{n}')).map(k => l + '.' + k)));

process.exit(esito());

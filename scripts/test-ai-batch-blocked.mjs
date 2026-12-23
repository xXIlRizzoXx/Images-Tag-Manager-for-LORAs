/* ITALIANO: PROVA DEL RIEPILOGO DI «TAGGA TUTTE CON AI» CON FOTO RIFIUTATE DAL FILTRO DI GOOGLE
   Con delle foto che il filtro di Google rifiuta il riepilogo diceva solo «Non riuscite: N», senza il
   perche'; con una foto sola invece la spiegazione c'era. Chi rilanciava il lotto rimandava proprio le
   stesse foto. Ora il riepilogo dice quante foto non hanno avuto tag per il filtro o per una risposta
   illeggibile. Il lotto non si ferma: le altre foto possono riuscire.
   Si esegue il handleAITagAll VERO di src/App.tsx con il servizio vero e un Google finto.
   Uso:  node scripts/test-ai-batch-blocked.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE "AUTO-TAG ALL WITH AI" SUMMARY WITH PHOTOS REFUSED BY GOOGLE'S FILTER
   With photos that Google's filter refuses the summary only said "Failed: N", without the reason; with a
   single photo the explanation was there. Whoever ran the batch again sent those very photos again. Now
   the summary says how many photos got no tags because of the filter or of an unreadable answer. The batch
   does not stop: the other photos can succeed.
   The REAL handleAITagAll of src/App.tsx runs with the real service and a fake Google.
   Usage:  node scripts/test-ai-batch-blocked.mjs      (exits with code 1 if anything is off) */

import { creaControlli } from './main-harness.mjs';
import { nuovaApp, BUONA, t } from './ai-batch-harness.mjs';

const { dice, esito } = creaControlli();
const RIFIUTATA = { promptFeedback: { blockReason: 'PROHIBITED_CONTENT' } };
const lotto = async (n, risposta, durante) => {
    const app = nuovaApp(Array.from({ length: n }, (_, i) => ({ id: 'f' + i })), async (k) => { if (durante) durante(app, k); return risposta(k); });
    await app.tutte();
    return { avvisi: app.notifiche, chiamate: app.chiamate() };
};
const riepilogo = (modello, ok, err, tag, bloccate) => modello.replace('{ok}', ok).replace('{err}', err).replace('{skip}', 0).replace('{n}', tag)
    + (bloccate ? ' ' + String(t.aiBatchBlocked).replace('{n}', bloccate) : '');

console.log('\n--- foto rifiutate dal filtro di Google ---');
dice('tutte: il riepilogo dice il motivo, e ogni foto costa una richiesta sola', { avvisi: [[riepilogo(t.aiBatchDone, 0, 6, 0, 6), 'error']], chiamate: 6 }, await lotto(6, () => RIFIUTATA));
dice('tre su sei: si contano solo quelle', { avvisi: [[riepilogo(t.aiBatchDone, 3, 3, 6, 3), 'info']], chiamate: 6 }, await lotto(6, (k) => (k % 2 ? BUONA : RIFIUTATA)));
dice('una sola', [[riepilogo(t.aiBatchDone, 1, 1, 2, 1), 'info']], (await lotto(2, (k) => (k === 1 ? BUONA : RIFIUTATA))).avvisi);
dice('la risposta fermata a meta\' (SAFETY): lo stesso', [[riepilogo(t.aiBatchDone, 0, 1, 0, 1), 'error']], (await lotto(1, () => ({ candidates: [{ finishReason: 'SAFETY' }] }))).avvisi);
dice('annullato alla terza foto: il motivo delle prime due resta', [[riepilogo(t.aiBatchCancelled, 0, 2, 0, 2), 'info']], (await lotto(4, () => RIFIUTATA, (app, k) => { if (k === 3) app.annulla(); })).avvisi);

console.log('\n--- quello che NON deve cambiare ---');
dice('nessuna rifiutata: la frase non compare', [[riepilogo(t.aiBatchDone, 2, 0, 4, 0), 'success']], (await lotto(2, () => BUONA)).avvisi);
dice('un 400 di Google su una foto non passa per il filtro', [[riepilogo(t.aiBatchDone, 1, 1, 2, 0) + ' ' + String(t.aiBatchRefused).replace('{n}', '1'), 'info']],
    (await lotto(2, (k) => { if (k === 1) return BUONA; const e = new Error('{"error":{"code":400,"status":"INVALID_ARGUMENT"}}'); e.status = 400; throw e; })).avvisi);

process.exit(esito());

/* ITALIANO: PROVA DEL MESSAGGIO FINALE DI "TAGGA TUTTE CON AI"
   Premendo "Annulla" a meta' del tagging in blocco, il messaggio finale diceva
   "Annullato · Completato! · ✓ 2 · ✗ 0 · Tag generati: 8": annullato E completato insieme, in
   tutte e nove le lingue, fatto di pezzi incollati con dei simboli. E quando il tagging si fermava
   per un errore grave (chiave sbagliata, modello non disponibile) lo stesso riepilogo, in verde,
   prendeva il posto del messaggio d'errore appena mostrato. La regola: una frase intera tradotta,
   "finito" oppure "annullato", con i numeri nella forma "etichetta: {n}" che si legge giusta anche
   con 1; dopo un errore grave resta a schermo l'errore.
   Si esegue il testo VERO del riepilogo preso da src/App.tsx, con i testi veri di src/constants.ts.
   Uso:  node scripts/test-ai-batch-summary.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE FINAL MESSAGE OF "AUTO-TAG ALL WITH AI"
   Pressing "Cancel" halfway through bulk tagging, the final message said
   "Cancelled · Completed! · ✓ 2 · ✗ 0 · Tags generated: 8": cancelled AND completed together, in
   all nine languages, made of pieces glued with symbols. And when tagging stopped on a fatal error
   (wrong key, model unavailable) the same summary, in green, replaced the error message just
   shown. The rule: one whole translated sentence, "finished" or "cancelled", with the numbers in
   the "label: {n}" form that reads right with 1 too; after a fatal error the error stays on screen.
   The REAL summary text taken from src/App.tsx is run, with the real strings of src/constants.ts.
   Usage:  node scripts/test-ai-batch-summary.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const uscita = await esbuild.build({
    entryPoints: [path.join(radice, 'src/constants.ts')],
    bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
});
const lingue = (await import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'))).translations;

// ITALIANO: il pezzo vero di handleAITagAll: dal tipo del messaggio fino alla riga che lo mostra.
// ENGLISH: the real piece of handleAITagAll: from the message type down to the line showing it.
const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
const inizio = sorgente.indexOf("const successType: 'success' | 'info' | 'error' = cancelled");
const mostra = sorgente.indexOf('showNotification(summary, successType);', inizio);
if (inizio < 0 || mostra < 0) { console.log('NO  riepilogo di handleAITagAll non trovato in src/App.tsx'); process.exit(1); }
const fineRiga = sorgente.indexOf('\n', mostra);
const codice = (await esbuild.transform(sorgente.slice(inizio, fineRiga), { loader: 'ts' })).code;
// ITALIANO: chiaveCambiata dice "no": il caso della chiave cambiata ha la sua prova (test-ai-batch-key-changed).
// ENGLISH: chiaveCambiata says "no": the changed-key case has its own test (test-ai-batch-key-changed).
const riepilogo = new Function('t', 'cancelled', 'fatalAbort', 'okCount', 'errorCount', 'skippedCount', 'totalTagsAdded', 'showNotification', 'nonPulibiliCount', 'chiaveCambiata', 'googleCount', 'bloccateCount',
    'illeggibiliCount', 'nonValideCount', 'rifiutateCount', codice);
const prova = (t, cancelled, n, fatalAbort = false) => {
    const notifiche = [];
    riepilogo(t, cancelled, fatalAbort, n.ok, n.err, n.skip, n.tag, (m, tipo) => notifiche.push([m, tipo]), n.nonPulibili || 0, () => false, n.google || 0, n.bloccate || 0,
        n.illeggibili || 0, n.nonValide || 0, n.rifiutate || 0);
    return notifiche;
};
const riempi = (s, n) => String(s || '').replace('{ok}', String(n.ok)).replace('{err}', String(n.err)).replace('{skip}', String(n.skip)).replace('{n}', String(n.tag));

const DUE = { ok: 2, err: 0, skip: 0, tag: 8 };
for (const l of Object.keys(lingue)) {
    const t = lingue[l];
    console.log(`\n--- ${l} ---`);
    const annullato = prova(t, true, DUE);
    dice('annullato: non dice anche "completato"', false, annullato.some(([m]) => m.includes(t.completed)));
    dice('annullato: una frase intera, senza simboli incollati', [[riempi(t.aiBatchCancelled, DUE), 'info']], annullato);
    const finito = prova(t, false, DUE);
    dice('finito: non dice "annullato"', false, finito.some(([m]) => m.includes(t.aiCancelled)));
    dice('finito: una frase intera', [[riempi(t.aiBatchDone, DUE), 'success']], finito);
    // ITALIANO: ogni numero viene dopo i due punti ("Foto taggate: 1"), mai prima di un nome che
    //           dovrebbe accordarsi ("1 foto taggate"): cosi' con 1 si legge giusto in ogni lingua.
    // ENGLISH: every number comes after the colon ("Photos tagged: 1"), never before a noun that
    //          would have to agree ("1 photos tagged"): so it reads right with 1 in every language.
    for (const chiave of ['aiBatchDone', 'aiBatchCancelled']) {
        const s = String(t[chiave] || '');
        const segni = ['{ok}', '{err}', '{skip}', '{n}'];
        dice(`${chiave}: i quattro numeri, una volta ciascuno, dopo i due punti`, true,
            segni.every(x => s.split(x).length === 2 && /[:：]\s*$/.test(s.slice(0, s.indexOf(x)))));
    }
}

console.log('\n--- dopo un errore grave resta a schermo l\'errore ---');
dice('fermato da una chiave sbagliata: nessun riepilogo sopra l\'errore', [], prova(lingue.en, false, { ok: 0, err: 0, skip: 0, tag: 0 }, true));

// ITALIANO: la frase delle foto con dati nascosti si aggiunge in coda: dopo un punto a larghezza
//           piena (cinese, giapponese) senza spazio, altrove con uno spazio.
// ENGLISH: the hidden-data sentence is appended: after a full-width full stop (Chinese, Japanese)
//          with no space, elsewhere with one space.
console.log('\n--- il motivo delle foto non riuscite per colpa di Google ---');
for (const l of ['en', 'ja']) {
    const t = lingue[l];
    const [[m, tipo]] = await prova(t, false, { ...DUE, err: 3, google: 3, nonPulibili: 1 });
    const sp = l === 'en' ? ' ' : '';
    dice(`${l}: prima il riepilogo, poi Google, poi i dati nascosti`, [riempi(t.aiBatchDone, { ...DUE, err: 3 }) + sp + t.aiBatchGoogle.replace('{n}', '3') + sp + t.aiBatchHiddenDataOne, 'info'], [m, tipo]);
}

// ITALIANO: le foto rifiutate dal filtro di Google (o con una risposta illeggibile) hanno la loro frase, fra le altre due.
// ENGLISH: the photos refused by Google's filter (or with an unreadable answer) have their own sentence, between the other two.
console.log('\n--- il motivo delle foto rifiutate dal filtro di Google ---');
for (const l of Object.keys(lingue)) {
    const t = lingue[l];
    const frase = String(t.aiBatchBlocked || '');
    dice(`${l}: aiBatchBlocked ha {n} una volta, dopo i due punti`, true, frase.split('{n}').length === 2 && /[:：]\s*$/.test(frase.split('{n}')[0]));
    const [[m]] = prova(t, false, { ...DUE, err: 5, google: 3, bloccate: 1, nonPulibili: 1 });
    const sp = /[。！？]$/.test(t.aiBatchDone) ? '' : ' ';
    dice(`${l}: dopo Google e prima dei dati nascosti`, riempi(t.aiBatchDone, { ...DUE, err: 5 }) + sp + t.aiBatchGoogle.replace('{n}', '3') + sp + frase.replace('{n}', '1') + sp + t.aiBatchHiddenDataOne, m);
}

// ITALIANO: le foto la cui richiesta Google non ha accettato (400) hanno la loro frase, dopo quella del filtro.
// ENGLISH: the photos whose request Google did not accept (400) have their own sentence, after the filter's one.
console.log('\n--- il motivo delle richieste che Google non accetta ---');
for (const l of Object.keys(lingue)) {
    const t = lingue[l];
    const frase = String(t.aiBatchRefused || '');
    dice(`${l}: aiBatchRefused ha {n} una volta, dopo i due punti`, true, frase.split('{n}').length === 2 && /[:：]\s*$/.test(frase.split('{n}')[0]));
    const [[m]] = prova(t, false, { ...DUE, err: 3, bloccate: 1, rifiutate: 1, illeggibili: 1 });
    const sp = /[。！？]$/.test(t.aiBatchDone) ? '' : ' ';
    dice(`${l}: fra il filtro e le foto illeggibili`, riempi(t.aiBatchDone, { ...DUE, err: 3 }) + sp + t.aiBatchBlocked.replace('{n}', '1') + sp + frase.replace('{n}', '1') + sp + t.aiBatchUnreadable.replace('{n}', '1'), m);
}

// ITALIANO: le foto che non si leggono piu' dal disco e quelle vuote, enormi o illeggibili: una frase per ciascun gruppo.
// ENGLISH: the photos that can no longer be read from the disk and the empty, huge or unreadable ones: one sentence per group.
console.log('\n--- il motivo delle foto che non si possono mandare ---');
for (const l of Object.keys(lingue)) {
    const t = lingue[l];
    const frasi = [String(t.aiBatchUnreadable || ''), String(t.aiBatchNotSupported || '')];
    dice(`${l}: aiBatchUnreadable e aiBatchNotSupported hanno {n} una volta, dopo i due punti`, [true, true], frasi.map(f => f.split('{n}').length === 2 && /[:：]\s*$/.test(f.split('{n}')[0])));
    const [[m]] = prova(t, false, { ...DUE, err: 5, bloccate: 1, illeggibili: 2, nonValide: 1, nonPulibili: 1 });
    const sp = /[。！？]$/.test(t.aiBatchDone) ? '' : ' ';
    dice(`${l}: dopo il filtro e prima dei dati nascosti`, [riempi(t.aiBatchDone, { ...DUE, err: 5 }), t.aiBatchBlocked.replace('{n}', '1'), frasi[0].replace('{n}', '2'), frasi[1].replace('{n}', '1'), t.aiBatchHiddenDataOne].join(sp), m);
}

console.log('\n--- foto non mandate per i dati nascosti, in coda al riepilogo ---');
for (const l of ['zh', 'ja', 'en']) {
    const t = lingue[l];
    const [[m]] = prova(t, false, { ...DUE, nonPulibili: 1 });
    const atteso = riempi(t.aiBatchDone, DUE) + (l === 'en' ? ' ' : '') + t.aiBatchHiddenDataOne;
    dice(`${l}: la frase segue il riepilogo ${l === 'en' ? 'con uno spazio' : 'senza spazio'}`, atteso, m);
}

process.exit(esito());

/* ITALIANO: PROVA DEL CREDITO GOOGLE FINITO E DEL TETTO DI SPESA RAGGIUNTO
   Chi paga l'API Gemini puo' finire il credito prepagato o superare il tetto di spesa del progetto:
   Google risponde 429 come per il limite al minuto, ma aspettare non serve. Prima la foto singola
   diceva "Limite di velocita' superato", e "Tagga tutte con AI" faceva nove richieste con minuti di
   attese per poi dire "Riprova tra qualche minuto". Ora il lotto si ferma alla prima risposta e tutti
   e due dicono di controllare il credito e il tetto di spesa.
   I due testi di Google sono citati a memoria (le prove non vanno in rete).
   Si eseguono i testi VERI presi da src/App.tsx (vedi ai-batch-harness.mjs) e il servizio vero.
   Uso:  node scripts/test-ai-credit-exhausted.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF GOOGLE CREDIT USED UP AND SPENDING CAP REACHED
   Whoever pays for the Gemini API can run out of prepaid credit or exceed the project's spending cap:
   Google answers 429 as for the per-minute limit, but waiting is pointless. The single photo used to
   say "Rate limit exceeded", and "Auto-tag all with AI" made nine requests with minutes of waits only
   to say "Try again in a few minutes". Now the batch stops at the first answer and both say to check
   the credit and the spending cap.
   The two Google texts are quoted from memory (tests never go online).
   The REAL code taken from src/App.tsx (see ai-batch-harness.mjs) and the real service are run.
   Usage:  node scripts/test-ai-credit-exhausted.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import { nuovaApp, BUONA, t, lingue, sorgenteApp, servizio as S } from './ai-batch-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const CINQUE = Array.from({ length: 5 }, (_, i) => ({ id: 'f' + i }));
class ApiError extends Error {
    constructor(messaggio, stato) { super(messaggio); this.name = 'ApiError'; this.status = stato; }
}
const errore429 = (message, details) => new ApiError(JSON.stringify({ error: { code: 429, status: 'RESOURCE_EXHAUSTED', message, details } }), 429);
const quota429 = (quotaId, limite) => errore429(
    `You exceeded your current quota, please check your plan and billing details. For more information on this error, head to: https://ai.google.dev/gemini-api/docs/rate-limits.\n* Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: ${limite}`,
    [{ '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{ quotaId, quotaValue: String(limite) }] }]);
const FINITI = {
    'credito prepagato finito': () => errore429('Your prepayment credits are depleted. Please go to AI Studio to manage your project and billing.'),
    'tetto di spesa raggiunto': () => errore429('Your project has exceeded its monthly spending cap. Please go to AI Studio to manage your project spend cap.'),
};
const minuto = () => quota429('GenerateRequestsPerMinutePerProjectPerModel-FreeTier', 10);
const giorno = () => quota429('GenerateRequestsPerDayPerProjectPerModel-FreeTier', 20);
const senzaGratuito = () => quota429('GenerateRequestsPerDayPerProjectPerModel-FreeTier', 0);
const frase = [`${t.aiError}: ${t.aiCreditExhausted}`, 'error'];

console.log('\n--- il testo esiste nelle nove lingue e manda in Google AI Studio ---');
dice('aiCreditExhausted in it/en/fr/es/de/zh/ja/pt/ru', [],
    ['it', 'en', 'fr', 'es', 'de', 'zh', 'ja', 'pt', 'ru'].filter(l => !String(lingue[l]?.aiCreditExhausted || '').includes('Google AI Studio')));

// ITALIANO: la foto singola: il testo vero di handleAITagSingle.
// ENGLISH: the single photo: the real text of handleAITagSingle.
const m = /    const handleAITagSingle = useCallback\([\s\S]*?\r?\n    \}, \[[^\]]*\]\);\r?\n/.exec(sorgenteApp);
if (!m) { console.log('NO  handleAITagSingle non trovato in src/App.tsx'); process.exit(1); }
const codiceUna = (await esbuild.transform(m[0], { loader: 'ts' })).code;
const unaFoto = async (err) => {
    const notifiche = [];
    const foto = [{ id: 'f0', tags: [] }];
    const app = { riparazioni: 0, finestraChiave: false };
    const dip = {
        aiEnabled: true, geminiApiKey: 'chiave', aiModel: 'gemini-3.8-flash', aiMaxTags: 30, aiCustomPrompt: '', images: foto,
        imagesRef: { current: foto }, t, updateImageTags: () => { }, getGeminiTags: async () => { throw err; },
        classifyGeminiError: S.classifyGeminiError, showNotification: (testo, tipo) => notifiche.push([testo, tipo]),
        soundManager: { chime() { } }, setRiparaModello: () => { app.riparazioni++; }, setIsApiKeyDialogOpen: (v) => { app.finestraChiave = v; },
        setIsAIBusy: () => { }, countNewTagsIgnoringCase: () => 0, useCallback: (f) => f, console: { log() { }, warn() { }, error() { } },
        geminiApiKeyRef: { current: 'chiave' }, aiEnabledRef: { current: true }, aiSingolaControllerRef: { current: null },
    };
    await new Function(...Object.keys(dip), codiceUna + '\nreturn handleAITagSingle;')(...Object.values(dip))('f0');
    return [notifiche, app.riparazioni, app.finestraChiave];
};

for (const [nome, crea] of Object.entries(FINITI)) {
    console.log(`\n--- ${nome} ---`);
    const c = S.classifyGeminiError(crea());
    dice('resta un limite di Google, con il segno del credito', ['rate_limit', true], [c.kind, c.creditoFinito === true]);
    dice('la prova dei modelli dice "occupato": nessun modello segnato "a pagamento"', { stato: 'occupato' }, S.statoDaErrore(crea()));
    dice('una foto: dice il credito, non "limite di velocita\'"; niente riparazione ne\' finestra della chiave', [[frase], 0, false], await unaFoto(crea()));
    {
        const app = nuovaApp(CINQUE, () => { throw crea(); });
        await app.tutte();
        dice('cinque foto: una sola richiesta, e la stessa frase', [1, [frase]], [app.chiamate(), app.notifiche]);
    }
    {
        const app = nuovaApp(CINQUE, (n) => { if (n <= 2) return BUONA; throw crea(); });
        await app.tutte();
        dice('finisce a meta\': ci si ferma li\', le foto gia\' taggate tengono i loro tag', [3, [frase], [2, 2, 0, 0, 0]],
            [app.chiamate(), app.notifiche, app.foto.map(f => f.tags.length)]);
    }
}

console.log('\n--- quello che NON deve cambiare (anche questi testi dicono "billing details") ---');
for (const [nome, crea] of Object.entries({ minuto, giorno, senzaGratuito })) {
    dice(`${nome}: nessun segno del credito`, false, S.classifyGeminiError(crea()).creditoFinito === true);
}
dice('limite 0: ancora "a pagamento"', { stato: 'aPagamento' }, S.statoDaErrore(senzaGratuito()));
dice('una foto, limite al minuto: la frase di prima', [[[`${t.aiError}: ${t.aiRateLimit}`, 'error']], 0, false], await unaFoto(minuto()));
dice('una foto, quota del giorno: la frase di prima', [[[`${t.aiError}: ${t.aiDailyQuota}`, 'error']], 0, false], await unaFoto(giorno()));
{
    const app = nuovaApp(CINQUE, () => { throw minuto(); });
    await app.tutte();
    dice('in blocco, limite al minuto: tre foto da tre tentativi, poi "riprova tra qualche minuto"',
        [9, [[`${t.aiError}: ${t.aiBusyStopped}`, 'error']]], [app.chiamate(), app.notifiche]);
}
{
    const app = nuovaApp(CINQUE, () => { throw giorno(); });
    await app.tutte();
    dice('in blocco, quota del giorno: ferma subito con la sua frase', [1, [[`${t.aiError}: ${t.aiDailyQuota}`, 'error']]], [app.chiamate(), app.notifiche]);
}

process.exit(esito());

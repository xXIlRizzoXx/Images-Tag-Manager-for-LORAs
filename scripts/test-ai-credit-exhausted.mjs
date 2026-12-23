/* ITALIANO: PROVA DEL CREDITO GOOGLE FINITO E DEL TETTO DI SPESA RAGGIUNTO
   Chi paga l'API Gemini puo' finire il credito prepagato o superare il tetto di spesa del progetto:
   Google risponde 429 come per il limite al minuto, ma aspettare non serve. Prima la foto singola
   diceva "Limite di velocita' superato", e "Tagga tutte con AI" faceva nove richieste con minuti di
   attese per poi dire "Riprova tra qualche minuto". Ora il lotto si ferma alla prima risposta e tutti
   e due dicono di controllare il credito e il tetto di spesa.
   Lo stesso vale per "Controlla ora" (diceva "Google e' sovraccarico: verra' ripetuto piu' avanti") e
   per la prova dei modelli recenti (li interrogava tutti e li metteva fra quelli da riprovare).
   I due testi di Google sono citati a memoria (le prove non vanno in rete).
   Si eseguono i testi VERI presi da src/App.tsx (vedi ai-batch-harness.mjs) e il servizio vero.
   Uso:  node scripts/test-ai-credit-exhausted.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF GOOGLE CREDIT USED UP AND SPENDING CAP REACHED
   Whoever pays for the Gemini API can run out of prepaid credit or exceed the project's spending cap:
   Google answers 429 as for the per-minute limit, but waiting is pointless. The single photo used to
   say "Rate limit exceeded", and "Auto-tag all with AI" made nine requests with minutes of waits only
   to say "Try again in a few minutes". Now the batch stops at the first answer and both say to check
   the credit and the spending cap.
   The same goes for "Check now" (it said "Google is overloaded: it will be repeated later") and for the
   test of the recent models (it asked them all and listed them all as to be tried again).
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

// ITALIANO: "Controlla ora" e "Prova i modelli recenti": i testi veri di controllaModello e di
//           provaModelliChiave, con il servizio vero davanti al Google finto.
// ENGLISH: "Check now" and "Test recent models": the real texts of controllaModello and
//          provaModelliChiave, with the real service in front of the fake Google.
const ritaglia = (inizio) => {
    const i = sorgenteApp.indexOf(inizio);
    const chiusura = /\r?\n    \};\r?\n/g;
    chiusura.lastIndex = Math.max(i, 0);
    const f = i < 0 ? null : chiusura.exec(sorgenteApp);
    if (!f) { console.log(`NO  non trovato in src/App.tsx: ${inizio.trim()}`); process.exit(1); }
    return sorgenteApp.slice(i, f.index + f[0].length);
};
const codiceModelli = (await esbuild.transform(ritaglia('    const controllaModello = async (') + ritaglia('    const provaModelliChiave = async () => {'), { loader: 'ts' })).code;
const CHIAVE = 'AIza' + 'x'.repeat(35);
const ELENCO = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.6-flash-lite'];
const elenco = async () => ({ async *[Symbol.asyncIterator]() { for (const n of ELENCO) yield { name: 'models/' + n, displayName: n, supportedActions: ['generateContent'] }; } });
const google = (generate, list = elenco) => { globalThis.__GOOGLE__ = { chiamate: 0, generate, list }; };
const chiamate = () => globalThis.__GOOGLE__.chiamate;
// ITALIANO: `gia` = l'esito gia' salvato di una prova precedente.  ENGLISH: `gia` = the outcome already saved by an earlier test.
const pulsanti = async (azione, { fissato = false, aiModel = 'gemini-3.6-flash', gia = null, tempoMs = undefined } = {}) => {
    const app = { notifiche: [], modello: aiModel, fissato, scritti: [], salvata: gia };
    const dip = {
        t, geminiApiKey: CHIAVE, geminiApiKeyRef: { current: CHIAVE }, aiEnabledRef: { current: true }, improntaChiave: 'impronta', modelliProvati: null, modelliChiave: gia,
        aiModel, aiModelloFissato: fissato, aiModelloFissatoRef: { current: fissato }, sceltaManualeRef: { current: 0 }, ultimaSceltaRef: { current: '' },
        controlloModelloRef: { current: false }, provaModelliRef: { current: null }, setControlloModelloInCorso: () => { }, setModelloControllatoIl: () => { },
        setModelliDisponibili: () => { }, setProvaModelliStato: () => { }, setModelliChiave: (v) => { app.salvata = v; },
        setAiModel: (v) => { app.modello = v; }, setAiModelloFissato: (v) => { app.fissato = v; },
        showNotification: (testo, tipo) => app.notifiche.push([testo, tipo]),
        elencaModelliRemoti: S.elencaModelliRemoti, aggiornaModelloAutomatico: S.aggiornaModelloAutomatico, classifyGeminiError: S.classifyGeminiError,
        confrontaVersioni: S.confrontaVersioni, versioneDi: S.versioneDi,
        provaTuttiIModelli: (chiave, avanzamento, segnale) => S.provaTuttiIModelli(chiave, avanzamento, segnale, 0, tempoMs),
        localStorage: { getItem: () => null, setItem: (k) => app.scritti.push(k) }, console: { log() { }, warn() { }, error() { } },
    };
    app.ferma = () => dip.provaModelliRef.current?.abort();
    globalThis.__PROVA__ = app;
    await azione(new Function(...Object.keys(dip), codiceModelli + '\nreturn { controllaModello, provaModelliChiave };')(...Object.values(dip)));
    return { ...app, controllato: app.scritti.includes('aiModelloControllatoIl') };
};
const controllaOra = (rotto, dillo, opzioni) => pulsanti(p => p.controllaModello(rotto, dillo), opzioni);
const provaRecenti = (gia, opzioni) => pulsanti(p => p.provaModelliChiave(), { gia, ...opzioni });
const fraseModelli = [t.aiCreditExhausted, 'error'];
console.warn = () => { };

for (const [nome, crea] of Object.entries(FINITI)) {
    console.log(`\n--- ${nome} ---`);
    const c = S.classifyGeminiError(crea());
    dice('resta un limite di Google, con il segno del credito', ['rate_limit', true], [c.kind, c.creditoFinito === true]);
    dice('la prova di un modello ferma tutto: nessun modello segnato "a pagamento" o da riprovare', { ferma: 'creditoFinito' }, S.statoDaErrore(crea()));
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
    const rifiuta = () => { throw crea(); };
    for (const rotto of [false, true]) {
        const come = rotto ? 'riparazione' : 'controllo normale';
        google(rifiuta);
        const e = await S.aggiornaModelloAutomatico(CHIAVE, 'gemini-3.6-flash', rotto);
        dice(`${come}: esito "creditoFinito", modello fermo, una sola richiesta`, ['creditoFinito', 'gemini-3.6-flash', false, 1],
            [e.esito, e.modello, e.cambiato, chiamate()]);
        google((n) => { if (n === 1) throw new ApiError(JSON.stringify({ error: { code: 404, status: 'NOT_FOUND', message: 'model not found' } }), 404); throw crea(); });
        dice(`${come}: finisce al secondo modello, ci si ferma li'`, ['creditoFinito', 2],
            [(await S.aggiornaModelloAutomatico(CHIAVE, 'gemini-3.6-flash', rotto)).esito, chiamate()]);
        google(rifiuta);
        const r = await controllaOra(rotto, true);
        dice(`${come}, l'avviso dice il credito; modello e "ultimo controllo" restano com'erano`, [[fraseModelli], 'gemini-3.6-flash', false],
            [r.notifiche, r.modello, r.controllato]);
        // ITALIANO: il rifiuto arriva gia' dall'elenco. ENGLISH: the refusal already comes from the list.
        google(rifiuta, async () => { throw crea(); });
        dice(`${come}, elenco rifiutato: esito "creditoFinito"`, ['creditoFinito', 0],
            [(await S.aggiornaModelloAutomatico(CHIAVE, 'gemini-3.6-flash', rotto)).esito, chiamate()]);
        for (const fissato of [false, true]) {
            const x = await controllaOra(rotto, true, { fissato });
            dice(`${come}, elenco rifiutato, ${fissato ? 'modello bloccato' : 'Automatico'}: l'avviso dice il credito`,
                [[fraseModelli], fissato, false], [x.notifiche, x.fissato, x.controllato]);
        }
    }
    for (const list of [elenco, async () => { throw crea(); }]) {
        google(rifiuta, list);
        const r = await controllaOra(false, false);
        dice('controllo silenzioso all\'avvio: nessun avviso, "ultimo controllo" non segnato', [[], false], [r.notifiche, r.controllato]);
    }
    {
        google(rifiuta);
        const r = await S.provaTuttiIModelli(CHIAVE, undefined, undefined, 0);
        dice('prova dei modelli: ferma alla prima richiesta, nessun modello con uno stato', ['creditoFinito', 1, [undefined, undefined, undefined, undefined]],
            [r.esito, chiamate(), r.modelli.map(m => m.stato)]);
        google(rifiuta);
        const p = await provaRecenti();
        dice('"Prova i modelli recenti": l\'avviso dice il credito, niente salvato fra quelli da riprovare', [[fraseModelli], 0],
            [p.notifiche, p.salvata.modelli.filter(m => m.stato).length]);
        google((n) => { if (n <= 2) return BUONA; throw crea(); });
        const q = await provaRecenti();
        dice('"Prova i modelli recenti", finisce a meta\': i modelli gia\' provati restano utilizzabili', [[fraseModelli], ['utilizzabile', 'utilizzabile', undefined, undefined]],
            [q.notifiche, q.salvata.modelli.map(m => m.stato)]);
        google(rifiuta, async () => { throw crea(); });
        dice('"Prova i modelli recenti", elenco rifiutato: l\'avviso dice il credito', [fraseModelli], (await provaRecenti()).notifiche);
    }
}

console.log('\n--- una seconda «Prova i modelli recenti» che si ferma subito non butta l\'esito di quella prima ---');
{
    const PRIMA = { impronta: 'impronta', il: 1000, modelli: ELENCO.map((id, i) => ({ id, label: id, versione: S.versioneDi(id), stato: i === 1 ? 'senzaAccesso' : 'utilizzabile' })) };
    const rete = () => { throw new TypeError('fetch failed'); };
    const buona = async () => { google(() => BUONA); return provaRecenti(PRIMA); };
    for (const [nome, generate, avviso] of [['credito finito', () => { throw FINITI['credito prepagato finito'](); }, t.aiCreditExhausted], ['rete caduta dopo l\'elenco', rete, t.aiModelCheckFailed]]) {
        google(generate);
        const p = await provaRecenti(PRIMA);
        dice(`${nome}: restano esito e data di prima, a schermo e nel localStorage`, [PRIMA, []], [p.salvata, p.scritti]);
        dice(`${nome}: l'avviso resta lo stesso`, [[avviso, 'error']], p.notifiche);
        google(generate);
        const altra = await provaRecenti({ ...PRIMA, impronta: 'altra-chiave' });
        dice(`${nome}: l'esito di un'ALTRA chiave non resta, si salva l'elenco nuovo`, ['impronta', 0], [altra.salvata.impronta, altra.salvata.modelli.filter(m => m.stato).length]);
    }
    const q = await buona();
    dice('una seconda prova completa sostituisce l\'esito e la data', [true, ['utilizzabile', 'utilizzabile', 'utilizzabile', 'utilizzabile']], [q.salvata.il > PRIMA.il, q.salvata.modelli.map(m => m.stato)]);
    // ITALIANO: fermata dopo il primo modello: gli altri tengono l'esito di prima. Tornavano «Non ancora provati», e
    //           quello «Senza accesso» si poteva di nuovo scegliere.
    // ENGLISH: stopped after the first model: the others keep their earlier outcome. They went back to "Not tested
    //          yet", and the "No access" one could be picked again.
    const stati = (p) => p.salvata.modelli.map(m => m.stato);
    const senzaGratis = () => { throw senzaGratuito(); };
    const FERMATE = {
        'credito finito': [() => { throw FINITI['credito prepagato finito'](); }, [t.aiCreditExhausted, 'error']],
        'rete caduta': [rete, [t.aiModelCheckFailed, 'error']],
        'Ferma la prova': [() => { globalThis.__PROVA__.ferma(); return BUONA; }, [t.aiProbeStopped.replace('{n}', '1').replace('{tot}', '4'), 'info']],
    };
    for (const [nome, [poi, avviso]] of Object.entries(FERMATE)) {
        const primoAPagamento = () => google((n, r) => (n === 1 ? senzaGratis() : poi(n, r)));
        primoAPagamento();
        const p = await provaRecenti(PRIMA);
        dice(`${nome} al secondo modello: il primo ha l'esito nuovo, gli altri quello di prima`, [['aPagamento', 'senzaAccesso', 'utilizzabile', 'utilizzabile'], [avviso]], [stati(p), p.notifiche]);
        primoAPagamento();
        dice(`${nome} al secondo modello, esito di un'ALTRA chiave: non passa niente di vecchio`, ['aPagamento', undefined, undefined, undefined], stati(await provaRecenti({ ...PRIMA, impronta: 'altra-chiave' })));
    }
    // ITALIANO: connessione appesa: tre tempi scaduti di fila non dicono niente dei modelli.
    // ENGLISH: hung connection: three timeouts in a row say nothing about the models.
    const muta = (n, richiesta) => new Promise((_, no) => richiesta.config.abortSignal.addEventListener('abort', () => no(new Error('aborted')), { once: true }));
    const vivo = setInterval(() => { }, 1000);
    google(muta);
    const appesa = await provaRecenti(PRIMA, { tempoMs: 20 });
    dice('connessione appesa: restano gli esiti di prima, l\'avviso e\' quello di prima', [PRIMA.modelli.map(m => m.stato), [[t.aiModelCheckFailed, 'error']]], [stati(appesa), appesa.notifiche]);
    google((n, r) => { if (n === 1) throw minuto(); return muta(n, r); });
    dice('...un "occupato" detto da Google resta da riprovare', ['occupato', 'senzaAccesso', 'utilizzabile', 'utilizzabile'], stati(await provaRecenti(PRIMA, { tempoMs: 20 })));
    google(muta);
    dice('...senza un esito di prima restano da riprovare', ['occupato', 'occupato', 'occupato', undefined], stati(await provaRecenti(null, { tempoMs: 20 })));
    google((n, r) => (n === 2 ? muta(n, r) : BUONA));
    dice('un solo modello lento in una prova completa: "da riprovare", come prima', ['utilizzabile', 'occupato', 'utilizzabile', 'utilizzabile'], stati(await provaRecenti(PRIMA, { tempoMs: 20 })));
    clearInterval(vivo);
}

console.log('\n--- quello che NON deve cambiare (anche questi testi dicono "billing details") ---');
for (const [nome, crea] of Object.entries({ minuto, giorno, senzaGratuito })) {
    dice(`${nome}: nessun segno del credito`, false, S.classifyGeminiError(crea()).creditoFinito === true);
}
dice('limite 0: ancora "a pagamento"', { stato: 'aPagamento' }, S.statoDaErrore(senzaGratuito()));
dice('una foto, limite al minuto: la frase di prima', [[[`${t.aiError}: ${t.aiRateLimit}`, 'error']], 0, false], await unaFoto(minuto()));
dice('una foto, quota del giorno: la frase di prima', [[[`${t.aiError}: ${t.aiDailyQuota}`, 'error']], 0, false], await unaFoto(giorno()));
for (const [nome, crea] of Object.entries({ minuto, giorno })) {
    dice(`${nome}: la prova di un modello lo lascia da riprovare`, { stato: 'occupato' }, S.statoDaErrore(crea()));
    google(() => { throw crea(); });
    dice(`${nome}: "Controlla ora" dice ancora "occupato, si ripete piu' avanti"`, [[t.aiModelCheckBusy, 'info']], (await controllaOra(false, true)).notifiche);
    google(() => { throw crea(); }, async () => { throw crea(); });
    dice(`${nome}: ...anche con il modello bloccato e l'elenco rifiutato`, [[t.aiModelCheckBusy, 'info']], (await controllaOra(false, true, { fissato: true })).notifiche);
    google(() => { throw crea(); });
    const r = await S.provaTuttiIModelli(CHIAVE, undefined, undefined, 0);
    dice(`${nome}: la prova dei modelli li interroga ancora tutti`, ['fatto', 4, 4], [r.esito, chiamate(), r.modelli.filter(m => m.stato === 'occupato').length]);
}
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

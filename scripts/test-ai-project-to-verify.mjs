/* ITALIANO: PROVA DEL PROGETTO GOOGLE DA VERIFICARE (403 FREE_TIER_VERIFICATION_REQUIRED)
   Google chiede di verificare con il telefono i progetti gratuiti aggiuntivi o creati fuori da AI Studio.
   L'elenco dei modelli risponde lo stesso, ogni foto invece riceve un 403 che nomina la verifica e, come
   alternativa, la fatturazione ("... or set up billing"). La parola "billing" lo faceva diventare "Questo
   modello richiede billing abilitato", "Prova i modelli recenti" segnava tutti i modelli a pagamento e
   "Controlla ora" diceva che nessuno passa la prova. Ora tutti dicono di verificare il progetto.
   Lo stesso per un progetto rifiutato ("denied access") o una chiave trapelata quando l'elenco risponde
   bene: "Controlla ora" faceva tre prove, diceva che nessun modello passa la prova e segnava il controllo.
   Il testo di Google e' ricostruito dalla sua guida (le prove non vanno in rete).
   Si eseguono i testi VERI presi da src/App.tsx (vedi ai-batch-harness.mjs) e il servizio vero.
   Uso:  node scripts/test-ai-project-to-verify.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE GOOGLE PROJECT TO BE VERIFIED (403 FREE_TIER_VERIFICATION_REQUIRED)
   Google asks to verify with a phone the free projects that are additional or created outside AI Studio.
   The model list still answers, while every photo gets a 403 naming the verification and, as an
   alternative, billing ("... or set up billing"). The word "billing" turned it into "This model requires
   billing enabled", "Test recent models" marked every model as paid and "Check now" said none passes the
   test. Now they all say to verify the project.
   The same for a refused project ("denied access") or a leaked key when the list answers fine: "Check
   now" made three probes, said no model passes the test and marked the check as done.
   Google's text is rebuilt from its guide (tests never go online).
   The REAL code taken from src/App.tsx (see ai-batch-harness.mjs) and the real service are run.
   Usage:  node scripts/test-ai-project-to-verify.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import { nuovaApp, BUONA, t, lingue, sorgenteApp, servizio as S } from './ai-batch-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
console.warn = () => { };
class ApiError extends Error {
    constructor(messaggio, stato) { super(messaggio); this.name = 'ApiError'; this.status = stato; }
}
const errore403 = (message, reason) => new ApiError(JSON.stringify({ error: { code: 403, message, status: 'PERMISSION_DENIED',
    ...(reason ? { details: [{ '@type': 'type.googleapis.com/google.rpc.ErrorInfo', reason, domain: 'googleapis.com' }] } : {}) } }), 403);
const TESTO = 'Project 840412942901 must be verified before it can use the Gemini API Free tier. Verify the project at https://aistudio.google.com/verify?project=840412942901, or set up billing at https://aistudio.google.com/billing to use the paid tier instead.';
const DA_VERIFICARE = {
    'testo e motivo': () => errore403(TESTO, 'FREE_TIER_VERIFICATION_REQUIRED'),
    'solo il testo': () => errore403(TESTO),
    'solo il motivo': () => errore403('Permission denied. Set up billing.', 'FREE_TIER_VERIFICATION_REQUIRED'),
};
// ITALIANO: casi vicini: la vera fatturazione, e il progetto rifiutato per altri motivi.
// ENGLISH: neighbouring cases: real billing, and the project refused for other reasons.
const fatturazione = () => errore403('This API method requires billing to be enabled. Please enable billing on project #842942901234 then retry.', 'BILLING_DISABLED');
const gratuitoAssente = () => errore403('The free tier is not available for this project. Please set up billing.');
const negato = () => errore403('Your project has been denied access. Please contact support.');
const frase = [t.aiProjectToVerify, 'error'];
const fraseTag = [`${t.aiError}: ${t.aiProjectToVerify}`, 'error'];

console.log('\n--- la frase esiste nelle nove lingue, nomina Google AI Studio ed e\' solo sua ---');
dice('aiProjectToVerify in it/en/fr/es/de/zh/ja/pt/ru', [], ['it', 'en', 'fr', 'es', 'de', 'zh', 'ja', 'pt', 'ru'].filter(l =>
    !String(lingue[l]?.aiProjectToVerify || '').includes('Google AI Studio') || [lingue[l].aiProjectRefused, lingue[l].aiBillingRequired].includes(lingue[l].aiProjectToVerify)));

const taglia = async (regex, nome) => {
    const m = regex.exec(sorgenteApp);
    if (!m) { console.log(`NO  ${nome} non trovato in src/App.tsx`); process.exit(1); }
    return (await esbuild.transform(m[0], { loader: 'ts' })).code;
};
const codiceUna = await taglia(/    const handleAITagSingle = useCallback\([\s\S]*?\r?\n    \}, \[[^\]]*\]\);\r?\n/, 'handleAITagSingle');
const codiceChiave = await taglia(/    const handleVerifyApiKey = useCallback\([\s\S]*?\r?\n    \}, \[[^\]]*\]\);\r?\n/, 'handleVerifyApiKey');
const codiceModelli = await taglia(/    const controllaModello = async \([\s\S]*?\r?\n    \};\r?\n/, 'controllaModello')
    + await taglia(/    const provaModelliChiave = async \(\) => \{[\s\S]*?\r?\n    \};\r?\n/, 'provaModelliChiave');
const muto = { log() { }, warn() { }, error() { } };

const unaFoto = async (err) => {
    const app = { notifiche: [], riparazioni: 0, finestraChiave: false };
    const foto = [{ id: 'f0', tags: [] }];
    const dip = {
        aiEnabled: true, geminiApiKey: 'chiave', aiModel: 'gemini-3.8-flash', aiMaxTags: 30, aiCustomPrompt: '', images: foto,
        imagesRef: { current: foto }, t, updateImageTags: () => { }, getGeminiTags: async () => { throw err; },
        classifyGeminiError: S.classifyGeminiError, showNotification: (testo, tipo) => app.notifiche.push([testo, tipo]),
        soundManager: { chime() { } }, setRiparaModello: () => { app.riparazioni++; }, setIsApiKeyDialogOpen: (v) => { app.finestraChiave = v; },
        setIsAIBusy: () => { }, countNewTagsIgnoringCase: () => 0, useCallback: (f) => f, console: muto,
        geminiApiKeyRef: { current: 'chiave' }, aiEnabledRef: { current: true }, aiSingolaControllerRef: { current: null },
    };
    await new Function(...Object.keys(dip), codiceUna + '\nreturn handleAITagSingle;')(...Object.values(dip))('f0');
    return [app.notifiche, app.riparazioni, app.finestraChiave];
};

const CHIAVE = 'AIza' + 'x'.repeat(35);
const ELENCO = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash'];
const elenco = async () => ({ async *[Symbol.asyncIterator]() { for (const n of ELENCO) yield { name: 'models/' + n, displayName: n, supportedActions: ['generateContent'] }; } });
const google = (generate, list = elenco) => { globalThis.__GOOGLE__ = { chiamate: 0, generate, list }; };
const chiamate = () => globalThis.__GOOGLE__.chiamate;

// ITALIANO: la finestra della chiave: l'ultimo errore mostrato.  ENGLISH: the key dialog: the last error shown.
const finestraChiave = async (list) => {
    google(async () => BUONA, list);
    const errori = [];
    const dip = { tempApiKey: CHIAVE, t, verifyGeminiApiKey: S.verifyGeminiApiKey, setApiKeyError: (m) => errori.push(m), setIsVerifyingApiKey: () => { }, setGeminiApiKey: () => { },
        setIsApiKeyDialogOpen: () => { }, soundManager: { chime() { } }, showNotification: () => { }, useCallback: (f) => f, geminiApiKeyRef: { current: '' }, setSecret: async () => true, console: muto };
    await new Function(...Object.keys(dip), codiceChiave + '\nreturn handleVerifyApiKey;')(...Object.values(dip))();
    return errori.filter(Boolean).pop();
};
// ITALIANO: "Controlla ora" e "Prova i modelli recenti".  ENGLISH: "Check now" and "Test recent models".
const pulsanti = async (azione, { fissato = false } = {}) => {
    const app = { notifiche: [], modello: 'gemini-3.6-flash', fissato, scritti: [], salvata: null };
    const dip = {
        t, geminiApiKey: CHIAVE, geminiApiKeyRef: { current: CHIAVE }, aiEnabledRef: { current: true }, improntaChiave: 'impronta', modelliProvati: null, modelliChiave: null,
        aiModel: app.modello, aiModelloFissato: fissato, aiModelloFissatoRef: { current: fissato }, sceltaManualeRef: { current: 0 }, ultimaSceltaRef: { current: '' },
        controlloModelloRef: { current: false }, provaModelliRef: { current: null }, setControlloModelloInCorso: () => { }, setModelloControllatoIl: () => { },
        setModelliDisponibili: () => { }, setProvaModelliStato: () => { }, setModelliChiave: (v) => { app.salvata = v; },
        setAiModel: (v) => { app.modello = v; }, setAiModelloFissato: (v) => { app.fissato = v; },
        showNotification: (testo, tipo) => app.notifiche.push([testo, tipo]),
        elencaModelliRemoti: S.elencaModelliRemoti, aggiornaModelloAutomatico: S.aggiornaModelloAutomatico, classifyGeminiError: S.classifyGeminiError,
        confrontaVersioni: S.confrontaVersioni, versioneDi: S.versioneDi,
        provaTuttiIModelli: (chiave, avanzamento, segnale) => S.provaTuttiIModelli(chiave, avanzamento, segnale, 0),
        localStorage: { getItem: () => null, setItem: (k) => app.scritti.push(k) }, console: muto,
    };
    await azione(new Function(...Object.keys(dip), codiceModelli + '\nreturn { controllaModello, provaModelliChiave };')(...Object.values(dip)));
    return { ...app, controllato: app.scritti.includes('aiModelloControllatoIl') };
};
const controllaOra = (rotto, dillo, opzioni) => pulsanti(p => p.controllaModello(rotto, dillo), opzioni);
const provaRecenti = () => pulsanti(p => p.provaModelliChiave());

for (const [nome, crea] of Object.entries(DA_VERIFICARE)) {
    console.log(`\n--- ${nome} ---`);
    const rifiuta = () => { throw crea(); };
    const c = S.classifyGeminiError(crea());
    dice('il servizio: problema del progetto, da verificare', ['billing_required', true, true], [c.kind, c.progetto === true, c.daVerificare === true]);
    dice('una foto: dice di verificare il progetto; niente riparazione ne\' finestra della chiave', [[fraseTag], 0, false], await unaFoto(crea()));
    const app = nuovaApp(Array.from({ length: 3 }, (_, i) => ({ id: 'f' + i })), rifiuta);
    await app.tutte();
    dice('in blocco: si ferma alla prima foto con la stessa frase', [1, [fraseTag]], [app.chiamate(), app.notifiche]);
    dice('finestra della chiave, se anche l\'elenco lo rifiuta: la stessa frase', t.aiProjectToVerify, await finestraChiave(async () => rifiuta()));

    for (const rotto of [false, true]) {
        const come = rotto ? 'riparazione' : 'controllo normale';
        google(rifiuta);
        const e = await S.aggiornaModelloAutomatico(CHIAVE, 'gemini-3.6-flash', rotto);
        dice(`${come}: si ferma alla prima prova, modello fermo`, ['progettoDaVerificare', 'gemini-3.6-flash', false, 1], [e.esito, e.modello, e.cambiato, chiamate()]);
        google(rifiuta);
        const r = await controllaOra(rotto, true);
        dice(`${come}: l'avviso dice di verificare; "ultimo controllo" non segnato`, [[frase], 'gemini-3.6-flash', false], [r.notifiche, r.modello, r.controllato]);
        for (const fissato of [false, true]) {
            google(rifiuta, async () => rifiuta());
            const x = await controllaOra(rotto, true, { fissato });
            dice(`${come}, elenco rifiutato, ${fissato ? 'modello bloccato' : 'Automatico'}: lo stesso avviso`, [[frase], fissato, false], [x.notifiche, x.fissato, x.controllato]);
        }
    }
    google(rifiuta);
    const zitto = await controllaOra(false, false);
    dice('controllo silenzioso all\'avvio: nessun avviso, "ultimo controllo" non segnato', [[], false], [zitto.notifiche, zitto.controllato]);

    google(rifiuta);
    const p = await provaRecenti();
    dice('"Prova i modelli recenti": una sola richiesta, nessun modello "a pagamento", l\'avviso giusto', [1, [undefined, undefined, undefined], [frase]],
        [chiamate(), p.salvata.modelli.map(m => m.stato), p.notifiche]);
    google(rifiuta, async () => rifiuta());
    dice('"Prova i modelli recenti", elenco rifiutato: lo stesso avviso', [frase], (await provaRecenti()).notifiche);
}

console.log('\n--- quello che NON deve cambiare ---');
for (const [nome, crea] of Object.entries({ fatturazione, gratuitoAssente })) {
    const c = S.classifyGeminiError(crea());
    dice(`${nome}: resta la fatturazione, senza segni del progetto`, ['billing_required', undefined, undefined], [c.kind, c.progetto, c.daVerificare]);
    dice(`${nome}: la prova di un modello resta "a pagamento"`, { stato: 'aPagamento' }, S.statoDaErrore(crea()));
    dice(`${nome}: una foto dice ancora "serve la fatturazione"`, [[[`${t.aiError}: ${t.aiBillingRequired}`, 'error']], 0, false], await unaFoto(crea()));
    google(() => { throw crea(); });
    dice(`${nome}: "Controlla ora" dice ancora che nessuno passa la prova`, [[t.aiModelNoneWorking, 'error']], (await controllaOra(false, true)).notifiche);
}
{
    const c = S.classifyGeminiError(negato());
    dice('accesso negato: progetto rifiutato, NON da verificare', [true, undefined, { ferma: 'progettoRifiutato' }], [c.progetto, c.daVerificare, S.statoDaErrore(negato())]);
    dice('accesso negato: una foto dice ancora "progetto rifiutato"', [[[`${t.aiError}: ${t.aiProjectRefused}`, 'error']], 0, false], await unaFoto(negato()));
    dice('accesso negato: anche la finestra della chiave', t.aiProjectRefused, await finestraChiave(async () => { throw negato(); }));
    google(() => { throw negato(); });
    dice('accesso negato: "Prova i modelli recenti" dice ancora "progetto rifiutato"', [[t.aiModelCheckProjectRefused, 'error']], (await provaRecenti()).notifiche);
    const trapelata = () => new ApiError(JSON.stringify({ error: { code: 403, status: 'PERMISSION_DENIED', message: 'Your API key was reported as leaked. Please use another API key.' } }), 403);
    dice('chiave trapelata: resta la chiave', 'invalid_key', S.classifyGeminiError(trapelata()).kind);

    console.log('\n--- "Controlla ora": l\'elenco risponde, ogni prova riceve il rifiuto del progetto o della chiave ---');
    const permesso = () => errore403('Permission denied on the service.', 'ACCESS_DENIED');
    for (const [nome, crea, atteso, avviso] of [
        ['accesso negato', negato, 'progettoRifiutato', t.aiModelCheckProjectRefused],
        ['permesso negato', permesso, 'progettoRifiutato', t.aiModelCheckProjectRefused],
        ['chiave trapelata', trapelata, 'chiaveNonValida', t.aiModelCheckKeyInvalid],
    ]) for (const rotto of [false, true]) {
        const come = `${nome}, ${rotto ? 'riparazione' : 'controllo normale'}`;
        const rifiuta = () => { throw crea(); };
        google(rifiuta);
        const e = await S.aggiornaModelloAutomatico(CHIAVE, 'gemini-3.6-flash', rotto);
        dice(`${come}: si ferma alla prima prova, modello fermo`, [atteso, 'gemini-3.6-flash', false, 1, 3], [e.esito, e.modello, e.cambiato, chiamate(), e.disponibili.length]);
        google(rifiuta);
        const r = await controllaOra(rotto, true);
        dice(`${come}: l'avviso giusto; "ultimo controllo" non segnato`, [[[avviso, 'error']], 'gemini-3.6-flash', false], [r.notifiche, r.modello, r.controllato]);
        google(rifiuta);
        const zitto = await controllaOra(rotto, false);
        dice(`${come}, silenzioso: nessun avviso, "ultimo controllo" non segnato`, [[], false], [zitto.notifiche, zitto.controllato]);
    }
    // ITALIANO: un problema del solo modello (a pagamento, spento) fa ancora provare il candidato dopo.
    // ENGLISH: a problem of the model alone (paid, turned off) still makes the next candidate be probed.
    const spento = () => new ApiError(JSON.stringify({ error: { code: 404, status: 'NOT_FOUND', message: 'models/gemini-3.8-flash is not found.' } }), 404);
    for (const [nome, crea] of Object.entries({ fatturazione, gratuitoAssente, spento })) {
        google(async (_n, { model }) => { if (model === 'gemini-3.8-flash') throw crea(); return BUONA; });
        const e = await S.aggiornaModelloAutomatico(CHIAVE, 'gemini-3.6-flash');
        dice(`${nome} sul primo modello: si passa al secondo`, ['aggiornato', 'gemini-3.7-flash', 2], [e.esito, e.modello, chiamate()]);
    }
}

process.exit(esito());

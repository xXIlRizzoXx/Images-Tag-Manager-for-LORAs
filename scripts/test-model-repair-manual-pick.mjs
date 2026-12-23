/* ITALIANO: PROVA DELLA RIPARAZIONE DEL MODELLO QUANDO L'UTENTE NE HA GIA' SCELTO UN ALTRO
   Una richiesta AI (una foto, o «Tagga tutte») parte con il modello A, che Google ha tolto. Prima che
   arrivi la risposta l'utente sceglie a mano il modello B, che funziona. Arriva il «non esiste» di A e
   partiva la riparazione, ma sul modello in uso adesso: B veniva sostituito dal piu' recente, il blocco
   cadeva e l'avviso diceva «Il modello che usavi non e' piu' disponibile». La regola: la riparazione
   vale solo se il modello che ha fallito e' ancora quello in uso.
   Si eseguono i testi VERI di src/App.tsx: lo stato riparaModello, il suo effetto, controllaModello,
   handleAITagSingle e handleAITagAll, con il servizio vero e un Google finto (nessuna rete, nessuna chiave).
   Uso:  node scripts/test-model-repair-manual-pick.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE MODEL REPAIR WHEN THE USER HAS ALREADY PICKED ANOTHER ONE
   An AI request (one photo, or "Auto-tag all") starts with model A, which Google has removed. Before the
   answer comes the user picks model B by hand, which works. A's "does not exist" arrives and the repair
   started, but on the model in use now: B was replaced by the most recent one, the lock dropped and the
   notice said "The model you were using is no longer available". The rule: the repair applies only when
   the model that failed is still the one in use.
   The REAL text of src/App.tsx runs: the riparaModello state, its effect, controllaModello,
   handleAITagSingle and handleAITagAll, with the real service and a fake Google (no network, no key).
   Usage:  node scripts/test-model-repair-manual-pick.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import { creaControlli } from './main-harness.mjs';
import { nuovaApp, servizio as S, sorgenteApp, t, tagCase } from './ai-batch-harness.mjs';

const { dice, esito } = creaControlli();
console.warn = console.error = () => { };
console.log = ((vero) => (...a) => { if (!String(a[0]).startsWith('[AI]')) vero(...a); })(console.log);

const sorgente = sorgenteApp.replace(/\r\n/g, '\n');
const tra = (inizio, fine) => {
    const i = sorgente.indexOf(inizio), j = i < 0 ? -1 : sorgente.indexOf(fine, i);
    if (i < 0 || j < 0) { console.log('NO  non trovato in src/App.tsx: ' + inizio.trim()); process.exit(1); }
    return sorgente.slice(i, j + fine.length);
};
const js = async (testo) => (await esbuild.transform(testo, { loader: 'ts' })).code;
const iFine = sorgente.indexOf('    }, [riparaModello]);');
const iEffetto = sorgente.lastIndexOf('    useEffect(() => {', iFine);
if (iFine < 0 || iEffetto < 0) { console.log('NO  effetto di riparaModello non trovato in src/App.tsx'); process.exit(1); }
const disegno = new Function('env', 'useState', 'useEffect', `with (env) {\n${await js(tra('    const [riparaModello, setRiparaModello] = useState', ';\n')
    + tra('    const controllaModello = async (', '\n    };\n') + sorgente.slice(iEffetto, iFine) + '    }, [riparaModello]);\n')}\nreturn setRiparaModello;\n}`);
const taggaUna = new Function('env', `with (env) {\n${await js(tra('    const handleAITagSingle = useCallback(', '\n    }, [aiEnabled, geminiApiKey,').replace(/, \[aiEnabled, geminiApiKey,$/, ', []);'))}\nreturn handleAITagSingle;\n}`);

const CHIAVE = 'AIza' + 'x'.repeat(35);
const M = (nome) => ({ name: 'models/' + nome, displayName: nome, supportedActions: ['generateContent'] });
const VECCHIO = 'gemini-3.4-flash', SCELTO = 'gemini-3.5-flash', RECENTE = 'gemini-3.7-flash';
const nonEsiste = () => { const e = new Error('{"error":{"code":404,"status":"NOT_FOUND","message":"model not found"}}'); e.status = 404; return e; };
const attendi = async () => { for (let i = 0; i < 20; i++) await new Promise(ok => setTimeout(ok, 0)); };

/* ITALIANO: il pezzo di App che ripara il modello. `ripara` e' il setRiparaModello vero: dopo ogni cambio si
   ridisegna e l'effetto gira con il modello di quel momento. `scegli(m)` = la tendina del modello.
   ENGLISH: the piece of App that repairs the model. `ripara` is the real setRiparaModello: after every change
   it redraws and the effect runs with the model of that moment. `scegli(m)` = the model dropdown. */
const programma = (fissato) => {
    const p = { modello: VECCHIO, fissato, avvisi: [], controlli: 0 };
    let stato, iniziato = false, dipendenze, cambi = [];
    const env = {
        t, geminiApiKey: CHIAVE, geminiApiKeyRef: { current: CHIAVE }, controlloModelloRef: { current: false }, sceltaManualeRef: { current: 0 }, ultimaSceltaRef: { current: '' }, modelliProvati: null,
        aiModelloFissatoRef: { get current() { return p.fissato; } }, aiEnabledRef: { current: true }, get aiModel() { return p.modello; }, get aiModelloFissato() { return p.fissato; },
        setControlloModelloInCorso: (v) => { if (v) p.controlli++; }, setModelloControllatoIl() { }, setModelliDisponibili() { }, showNotification: (m) => p.avvisi.push(m),
        setAiModel: (v) => { p.modello = v; }, setAiModelloFissato: (v) => { p.fissato = v; }, localStorage: { getItem: () => null, setItem() { } },
        elencaModelliRemoti: S.elencaModelliRemoti, aggiornaModelloAutomatico: S.aggiornaModelloAutomatico, classifyGeminiError: S.classifyGeminiError,
        confrontaVersioni: S.confrontaVersioni, versioneDi: S.versioneDi,
    };
    const useState = (v) => { if (!iniziato) { iniziato = true; stato = v; } return [stato, (x) => { const n = typeof x === 'function' ? x(stato) : x; if (n !== stato) { stato = n; cambi.push(1); queueMicrotask(disegna); } }]; };
    const useEffect = (f, d) => { if (!dipendenze || d.some((x, i) => x !== dipendenze[i])) { dipendenze = d; f(); } };
    function disegna() { return disegno(env, useState, useEffect); }
    p.ripara = disegna();
    p.scegli = (m) => { env.sceltaManualeRef.current++; env.ultimaSceltaRef.current = m; p.modello = m; p.fissato = true; };
    return p;
};
// ITALIANO: Google: il modello vecchio non esiste, gli altri rispondono; `durante` gira prima della risposta.
// ENGLISH: Google: the old model does not exist, the others answer; `durante` runs before the answer.
const google = (durante) => {
    let fatto = false;
    globalThis.__GOOGLE__.list = async () => ({ async *[Symbol.asyncIterator]() { for (const m of [RECENTE, 'gemini-3.6-flash', SCELTO]) yield M(m); } });
    return async (n, richiesta) => {
        if (!String(richiesta.model).includes(VECCHIO)) return { text: '["ok"]' };
        if (!fatto) { fatto = true; durante(); }
        throw nonEsiste();
    };
};
const unaFoto = async (p, durante) => {
    const app = nuovaApp([{ id: 'f0' }], () => { });
    globalThis.__GOOGLE__.generate = google(durante);
    await taggaUna({
        aiEnabled: true, geminiApiKey: CHIAVE, aiModel: VECCHIO, aiMaxTags: 30, aiCustomPrompt: '', images: app.foto, imagesRef: { current: app.foto }, t, updateImageTags() { },
        getGeminiTags: S.getGeminiTags, classifyGeminiError: S.classifyGeminiError, showNotification: (m) => p.avvisi.push(m), soundManager: { chime() { } },
        setRiparaModello: p.ripara, setIsApiKeyDialogOpen() { }, setIsAIBusy() { }, countNewTagsIgnoringCase: tagCase.countNewTagsIgnoringCase, useCallback: (f) => f,
        aiEnabledRef: { current: true }, geminiApiKeyRef: { current: CHIAVE }, aiSingolaControllerRef: { current: null },
    })('f0');
    await attendi();
};
const tutte = async (p, durante) => {
    const app = nuovaApp([{ id: 'f0' }, { id: 'f1' }], () => { }, { modello: VECCHIO, ripara: p.ripara });
    globalThis.__GOOGLE__.generate = google(durante);
    await app.tutte();
    p.avvisi.unshift(...app.notifiche.map(([m]) => m));
    await attendi();
};
const NON_C_E = `${t.aiError}: ${t.aiModelUnavailable}`;

for (const [nome, tagga] of [['una foto', unaFoto], ['«Tagga tutte con AI»', tutte]]) {
    console.log(`\n--- ${nome} ---`);
    {
        const p = programma(false);
        await tagga(p, () => p.scegli(SCELTO));
        dice('modello scelto a mano prima della risposta: resta, col suo blocco', [SCELTO, true], [p.modello, p.fissato]);
        dice('...nessuna riparazione, e l\'unico avviso e\' quello della richiesta', [0, [NON_C_E]], [p.controlli, p.avvisi]);
    }
    for (const fissato of [false, true]) {
        const p = programma(fissato);
        await tagga(p, () => { });
        dice(`modello ancora in uso${fissato ? ' e bloccato' : ''}: si ripara come prima`, [RECENTE, false, 1], [p.modello, p.fissato, p.controlli]);
    }
    {
        const p = programma(false);
        await tagga(p, () => { });
        p.modello = VECCHIO;
        await tagga(p, () => { });
        dice('due errori di fila sullo stesso modello: la riparazione riparte', [RECENTE, 2], [p.modello, p.controlli]);
    }
}

process.exit(esito());

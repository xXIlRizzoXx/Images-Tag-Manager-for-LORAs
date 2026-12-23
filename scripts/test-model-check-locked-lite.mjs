/* ITALIANO: PROVA DI "CONTROLLA ORA" CON UN MODELLO LITE BLOCCATO
   Bloccando a mano gemini-3.6-flash-lite e premendo "Controlla ora", l'avviso diceva "E' disponibile
   un modello piu' recente della linea gratuita: gemini-3.6-flash". Non e' piu' recente: e' la stessa
   versione 3.6, solo che nell'elenco il flash pieno viene prima del lite. La regola: "piu' recente"
   si dice solo quando la versione del primo dell'elenco e' davvero piu' alta di quella bloccata;
   altrimenti si dice che il modello in uso e' aggiornato.
   Si esegue il testo VERO di controllaModello preso da src/App.tsx, con il servizio vero di
   src/services/geminiService.ts e un Google finto (nessuna rete, nessuna chiave).
   Uso:  node scripts/test-model-check-locked-lite.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF "CHECK NOW" WITH A LOCKED LITE MODEL
   Locking gemini-3.6-flash-lite by hand and pressing "Check now", the notice said "A newer model of
   the free line is available: gemini-3.6-flash". It is not newer: it is the same version 3.6, only
   the full flash comes before the lite in the list. The rule: "newer" is said only when the version
   of the first in the list is really higher than the locked one; otherwise the model in use is said
   to be up to date.
   The REAL text of controllaModello taken from src/App.tsx is run, with the real service of
   src/services/geminiService.ts and a fake Google (no network, no key).
   Usage:  node scripts/test-model-check-locked-lite.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
console.warn = () => { };

const finto = {
    name: 'google-finto',
    setup(b) {
        b.onResolve({ filter: /^@google\/genai$/ }, () => ({ path: 'finto', namespace: 'finto' }));
        b.onLoad({ filter: /.*/, namespace: 'finto' }, () => ({
            contents: `
                export const Type = { ARRAY: 'ARRAY', STRING: 'STRING' };
                export class GoogleGenAI {
                    constructor() {}
                    get models() {
                        const g = globalThis.__GOOGLE__;
                        return {
                            list: async () => { g.chiamate++; return g.list(); },
                            generateContent: async (r) => { g.chiamate++; if (g.scarta.includes(r.model)) throw Object.assign(new Error('not found'), { status: 404 }); return { text: '["ok"]' }; },
                        };
                    }
                }`,
            loader: 'js',
        }));
    },
};
const carica = async (rel, plugins = []) => {
    const u = await esbuild.build({ entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, plugins, logLevel: 'silent' });
    return import('data:text/javascript;base64,' + Buffer.from(u.outputFiles[0].text).toString('base64'));
};
const S = await carica('src/services/geminiService.ts', [finto]);
const t = (await carica('src/constants.ts')).translations.en;

const app = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
const i0 = app.indexOf('    const controllaModello = async (');
const fineControlla = /\r?\n    \};\r?\n/g;
fineControlla.lastIndex = Math.max(i0, 0);
const f0 = i0 < 0 ? null : fineControlla.exec(app);
if (!f0) { console.log('NO  non trovato in src/App.tsx: controllaModello'); process.exit(1); }
const modulo = `
export const render = (env: any, snap: { aiModel: string; aiModelloFissato: boolean }) => {
    const { t, geminiApiKey, geminiApiKeyRef, controlloModelloRef, sceltaManualeRef, ultimaSceltaRef, aiModelloFissatoRef, aiEnabledRef, setControlloModelloInCorso,
            setModelloControllatoIl, setModelliDisponibili, showNotification, setAiModel, setAiModelloFissato,
            elencaModelliRemoti, aggiornaModelloAutomatico, classifyGeminiError, confrontaVersioni, versioneDi, localStorage, modelliProvati } = env;
    const aiModel = snap.aiModel;
    const aiModelloFissato = snap.aiModelloFissato;
${app.slice(i0, f0.index + f0[0].length)}
    return { controllaModello };
};`;
const js = (await esbuild.transform(modulo, { loader: 'ts' })).code;
const { render } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));

const M = (nome) => ({ name: 'models/' + nome, displayName: nome, supportedActions: ['generateContent'] });
const pagine = (voci) => ({ async *[Symbol.asyncIterator]() { for (const v of voci) yield v; } });

// ITALIANO: "Controlla ora" con il modello `bloccato` fisso e Google che elenca `elenco`; `provati` = gli
//           esiti di "Prova i modelli recenti" ({ id: stato }), null se non e' mai stata fatta. `durante` =
//           quello che l'utente fa mentre Google risponde. `auto` = scelta su Automatico; `scarta` = i
//           modelli che adesso non passano la prova.
// ENGLISH: "Check now" with the `bloccato` model locked and Google listing `elenco`; `provati` = the
//          results of "Test recent models" ({ id: state }), null if it was never run. `durante` = what
//          the user does while Google is answering. `auto` = set to Automatic; `scarta` = the models that
//          do not pass the test now.
const controllaOra = async (bloccato, elenco, provati = null, durante = () => { }, { auto = false, scarta = [], rotto = false } = {}) => {
    globalThis.__GOOGLE__ = { chiamate: 0, scarta, list: async () => { durante(env); return pagine(elenco.map(M)); } };
    const stato = { aiModel: bloccato, aiModelloFissato: !auto };
    const notifiche = [];
    const env = {
        t, geminiApiKey: 'AIza' + 'x'.repeat(35), geminiApiKeyRef: { current: 'AIza' + 'x'.repeat(35) },
        controlloModelloRef: { current: false }, sceltaManualeRef: { current: 0 }, ultimaSceltaRef: { current: '' }, modelliProvati: provati && Object.entries(provati).map(([id, s]) => ({ id, stato: s })),
        aiModelloFissatoRef: { current: !auto }, aiEnabledRef: { current: true },
        setControlloModelloInCorso: () => { }, setModelloControllatoIl: () => { }, setModelliDisponibili: () => { },
        showNotification: (m, tipo) => notifiche.push([m, tipo]),
        setAiModel: (v) => { stato.aiModel = v; }, setAiModelloFissato: (v) => { stato.aiModelloFissato = v; },
        elencaModelliRemoti: S.elencaModelliRemoti, aggiornaModelloAutomatico: S.aggiornaModelloAutomatico,
        classifyGeminiError: S.classifyGeminiError, confrontaVersioni: S.confrontaVersioni, versioneDi: S.versioneDi,
        localStorage: { getItem: () => null, setItem: () => { } },
    };
    await render(env, { aiModel: bloccato, aiModelloFissato: !auto }).controllaModello(rotto, true);
    return { notifiche, stato, chiamate: globalThis.__GOOGLE__.chiamate };
};
const aggiornato = (m) => [[t.aiModelUpToDate.replace('{a}', m), 'success']];
const nuovo = (m) => [[t.aiModelNewerAvailable.replace('{a}', m), 'info']];

console.log('\n--- modello lite bloccato, il flash pieno della STESSA versione e\' primo nell\'elenco ---');
{
    const r = await controllaOra('gemini-3.6-flash-lite', ['gemini-3.6-flash-lite', 'gemini-3.6-flash']);
    dice('3.6-flash-lite bloccato, elenco 3.6: "aggiornato", non "piu\' recente: gemini-3.6-flash"', aggiornato('gemini-3.6-flash-lite'), r.notifiche);
    dice('...e il modello resta bloccato sul suo', ['gemini-3.6-flash-lite', true], [r.stato.aiModel, r.stato.aiModelloFissato]);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const r = await controllaOra('gemini-3.5-flash', ['gemini-3.5-flash', 'gemini-3.6-flash', 'gemini-3.7-flash']);
    dice('3.5-flash bloccato, elenco guidato da 3.7: "piu\' recente: gemini-3.7-flash"', nuovo('gemini-3.7-flash'), r.notifiche);
    dice('...senza cambiare il modello bloccato', ['gemini-3.5-flash', true], [r.stato.aiModel, r.stato.aiModelloFissato]);
}
{
    const r = await controllaOra('gemini-3.6-flash-lite', ['gemini-3.6-flash-lite', 'gemini-3.7-flash']);
    dice('3.6-flash-lite bloccato, elenco con 3.7: "piu\' recente: gemini-3.7-flash"', nuovo('gemini-3.7-flash'), r.notifiche);
}
{
    const r = await controllaOra('gemini-3.7-flash', ['gemini-3.6-flash', 'gemini-3.7-flash']);
    dice('bloccato proprio sul piu\' recente: "aggiornato"', aggiornato('gemini-3.7-flash'), r.notifiche);
}

/* ITALIANO: un modello bloccato FUORI dalla linea flash confrontata (un pro scelto dopo "Prova i
   modelli recenti"): l'elenco ha solo i flash, e a parita' di versione si diceva "sei gia' sul
   modello piu' recente della linea gratuita: gemini-3.7-pro", falso. Ora una frase che lo dice
   fuori dal confronto; se il flash e' di versione piu' alta resta "c'e' un modello piu' recente".
   ENGLISH: a model locked OUTSIDE the compared flash line (a pro picked after "Test recent
   models"): the list holds only flash models, and at equal version it said "you are already on
   the newest model of the free line: gemini-3.7-pro", false. Now a sentence saying it is outside
   the comparison; if the flash has a higher version "a newer model is available" stays. */
const fuori = (m) => [[String(t.aiModelOutsideFreeLine || '(manca aiModelOutsideFreeLine)').replace('{a}', m), 'info']];
console.log('\n--- modello bloccato fuori dalla linea flash (pro) ---');
{
    const r = await controllaOra('gemini-3.7-pro', ['gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash']);
    dice('3.7-pro bloccato, elenco guidato da 3.7-flash: NON "piu\' recente della linea gratuita: gemini-3.7-pro"', fuori('gemini-3.7-pro'), r.notifiche);
    dice('...e il modello resta bloccato sul suo', ['gemini-3.7-pro', true], [r.stato.aiModel, r.stato.aiModelloFissato]);
}
{
    const r = await controllaOra('gemini-3.8-pro', ['gemini-3.7-flash']);
    dice('3.8-pro bloccato, elenco 3.7-flash: la stessa frase', fuori('gemini-3.8-pro'), r.notifiche);
}
{
    const r = await controllaOra('gemini-3.6-pro', ['gemini-3.7-flash', 'gemini-3.6-flash']);
    dice('3.6-pro bloccato, elenco guidato da 3.7-flash: "piu\' recente: gemini-3.7-flash" come prima', nuovo('gemini-3.7-flash'), r.notifiche);
}

/* ITALIANO: gemini-helium, scelto dopo la prova, non ha un numero di versione: non si puo' dire che un flash sia
   piu' recente (helium e' uscito dopo gemini-3.8-flash). Vale la frase "fuori dal confronto".
   ENGLISH: gemini-helium, picked after the test, has no version number: a flash cannot be called newer (helium
   came out after gemini-3.8-flash). The "outside the comparison" sentence applies. */
{
    const r = await controllaOra('gemini-helium', ['gemini-3.8-flash', 'gemini-3.6-flash']);
    dice('gemini-helium bloccato: NON "piu\' recente: gemini-3.8-flash"', fuori('gemini-helium'), r.notifiche);
    dice('...e il modello resta bloccato sul suo', ['gemini-helium', true], [r.stato.aiModel, r.stato.aiModelloFissato]);
    dice('gemini-4-hydrogen bloccato: la stessa frase', fuori('gemini-4-hydrogen'), (await controllaOra('gemini-4-hydrogen', ['gemini-3.8-flash'])).notifiche);
}

/* ITALIANO: il modello IN USO gia' scartato da "Prova i modelli recenti" (a pagamento, senza accesso, non
   adatto): la scheda lo dice, ma "Controlla ora" rispondeva in verde "sei gia' sul piu' recente della
   linea gratuita". Ora dice la stessa cosa della scheda.
   ENGLISH: the model IN USE already ruled out by "Test recent models" (paid, no access, not suitable): the
   card says so, but "Check now" answered in green "you are already on the newest of the free line". Now
   it says the same thing as the card. */
console.log('\n--- modello in uso gia\' scartato dalla prova dei modelli ---');
{
    const USO = 'gemini-3.6-flash';
    const ELENCO = ['gemini-3.6-flash', 'gemini-3.5-flash'];
    for (const [s, chiave] of [['aPagamento', 'aiModelPaidWarning'], ['senzaAccesso', 'aiModelNotWorkingWarning'], ['nonAdatto', 'aiModelNotWorkingWarning']]) {
        const r = await controllaOra(USO, ELENCO, { [USO]: s, 'gemini-3.5-flash': 'utilizzabile' });
        dice(`${s}: ${chiave}, non "sei gia' sul piu' recente"`, [[t[chiave], 'info']], r.notifiche);
        dice('...e il modello resta bloccato sul suo', [USO, true], [r.stato.aiModel, r.stato.aiModelloFissato]);
        const n = await controllaOra(USO, ['gemini-3.7-flash', ...ELENCO], { [USO]: s, 'gemini-3.7-flash': 'utilizzabile' });
        dice(`${s}, ma c'e' un 3.7 utilizzabile: si annuncia quello, come prima`, nuovo('gemini-3.7-flash'), n.notifiche);
    }
    for (const s of ['utilizzabile', 'occupato']) {
        const r = await controllaOra(USO, ELENCO, { [USO]: s });
        dice(`${s}: "aggiornato", come prima`, aggiornato(USO), r.notifiche);
    }
    const mai = await controllaOra(USO, ELENCO, { 'gemini-3.5-flash': 'senzaAccesso' });
    dice('modello in uso mai provato: "aggiornato", come prima', aggiornato(USO), mai.notifiche);
    // ITALIANO: conta il modello in uso ADESSO, scelto mentre Google rispondeva, non quello di partenza.
    // ENGLISH: what counts is the model in use NOW, picked while Google was answering, not the starting one.
    const scegli = (id) => (env) => { env.sceltaManualeRef.current++; env.ultimaSceltaRef.current = id; };
    const verso = await controllaOra('gemini-3.6-flash-lite', ['gemini-3.6-flash-lite', USO], { [USO]: 'aPagamento', 'gemini-3.6-flash-lite': 'utilizzabile' }, scegli(USO));
    dice('scelto durante il controllo un modello a pagamento: lo si dice', [[t.aiModelPaidWarning, 'info']], verso.notifiche);
    const via = await controllaOra(USO, ['gemini-3.6-flash-lite', USO], { [USO]: 'aPagamento', 'gemini-3.6-flash-lite': 'utilizzabile' }, scegli('gemini-3.6-flash-lite'));
    dice('lasciato durante il controllo per uno utilizzabile: "aggiornato"', aggiornato('gemini-3.6-flash-lite'), via.notifiche);
}

/* ITALIANO: lo stesso in AUTOMATICO, l'impostazione di serie: con il modello in uso gia' primo dell'elenco non si
   prova niente, e usciva la frase verde contro quello che dice la scheda. Se invece il modello in uso ha
   superato una prova ADESSO, vale quella e resta "aggiornato".
   ENGLISH: the same on AUTOMATIC, the default setting: with the model in use already first in the list nothing is
   tested, and the green sentence came out against what the card says. If instead the model in use passed a
   test NOW, that one counts and "up to date" stays. */
console.log('\n--- Automatico: modello in uso primo dell\'elenco, gia\' scartato dalla prova dei modelli ---');
{
    const USO = 'gemini-3.6-flash';
    const ELENCO = [USO, 'gemini-3.5-flash'];
    const auto = { auto: true };
    const nulla = () => { };
    const SCARTI = [['aPagamento', 'aiModelPaidWarning'], ['senzaAccesso', 'aiModelNotWorkingWarning'], ['nonAdatto', 'aiModelNotWorkingWarning']];
    for (const [s, chiave] of SCARTI) {
        const r = await controllaOra(USO, ELENCO, { [USO]: s, 'gemini-3.5-flash': 'utilizzabile' }, nulla, auto);
        dice(`${s}: ${chiave}, non "sei gia' sul piu' recente"`, [[t[chiave], 'info']], r.notifiche);
        dice('...senza cambiare modello e con la sola chiamata dell\'elenco', [USO, false, 1], [r.stato.aiModel, r.stato.aiModelloFissato, r.chiamate]);
    }
    for (const s of ['utilizzabile', 'occupato']) {
        const r = await controllaOra(USO, ELENCO, { [USO]: s }, nulla, auto);
        dice(`${s}: "aggiornato"`, aggiornato(USO), r.notifiche);
    }
    dice('prova mai fatta: "aggiornato"', aggiornato(USO), (await controllaOra(USO, ELENCO, null, nulla, auto)).notifiche);

    const dopo = await controllaOra(USO, ['gemini-3.7-flash', ...ELENCO], { [USO]: 'aPagamento' }, nulla, { auto: true, scarta: ['gemini-3.7-flash'] });
    dice('3.7 scartato adesso, quello in uso risponde bene adesso: "aggiornato"', [aggiornato(USO), 3], [dopo.notifiche, dopo.chiamate]);
    const riparato = await controllaOra(USO, ELENCO, { [USO]: 'senzaAccesso' }, nulla, { auto: true, rotto: true });
    dice('riparazione: il modello in uso ha appena risposto bene: "aggiornato"', [aggiornato(USO), 2], [riparato.notifiche, riparato.chiamate]);

    // ITALIANO: durante il controllo l'utente sceglie il modello a mano e torna su Automatico.
    // ENGLISH: during the check the user picks the model by hand and goes back to Automatic.
    const andataERitorno = (env) => { env.sceltaManualeRef.current++; env.ultimaSceltaRef.current = USO; };
    for (const [s, chiave] of SCARTI) {
        const r = await controllaOra(USO, ELENCO, { [USO]: s }, andataERitorno, auto);
        dice(`scelto a mano e tornato su Automatico, ${s}: ${chiave}`, [[t[chiave], 'info']], r.notifiche);
    }
    dice('...utilizzabile: "aggiornato"', aggiornato(USO), (await controllaOra(USO, ELENCO, { [USO]: 'utilizzabile' }, andataERitorno, auto)).notifiche);
}

process.exit(esito());

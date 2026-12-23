/* ITALIANO: PROVA DELLA TENDINA DEI MODELLI AI CON UN MODELLO USCITO DOPO «PROVA I MODELLI RECENTI»
   Dopo quella prova la tendina mostra i modelli dell'esito salvato. Se poi Google pubblica un modello nuovo,
   «Controlla ora» lo annunciava («C'e' un modello piu' recente della linea gratuita: gemini-3.8-flash») ma
   nella tendina non c'era e non si poteva scegliere, finche' non si rifaceva tutta la prova. La regola: i
   modelli trovati da un controllo fatto dopo la prova entrano fra i «Non ancora provati»; l'esito della prova
   e il suo riepilogo non cambiano.
   E «Controlla ora» non annuncia un modello che la prova, con questa chiave, ha gia' dato a pagamento, senza
   accesso o non adatto: la tendina lo mostra a pagamento o spento, e sceglierlo faceva fallire la prima foto.
   Si eseguono i testi VERI di controllaModello e della tendina di src/App.tsx, con un Google finto (niente rete).
   Uso:  node scripts/test-ai-model-dropdown-new.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE AI MODEL DROPDOWN WITH A MODEL RELEASED AFTER "TEST RECENT MODELS"
   After that test the dropdown shows the models of the saved outcome. If Google then publishes a new model,
   "Check now" announced it ("A newer model of the free line is available: gemini-3.8-flash") but it was not in
   the dropdown and could not be picked until the whole test was run again. The rule: the models found by a
   check made after the test go among the "Not tested yet" ones; the test's outcome and its summary do not
   change.
   And "Check now" does not announce a model the test, with this key, already found paid, without access or
   unsuitable: the dropdown shows it as paid or turned off, and picking it made the first photo fail.
   The REAL code of controllaModello and of the dropdown of src/App.tsx is run, with a fake Google (no network).
   Usage:  node scripts/test-ai-model-dropdown-new.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const finto = { name: 'genai-finto', setup(b) {
    b.onResolve({ filter: /^@google\/genai$/ }, () => ({ path: 'finto', namespace: 'finto' }));
    b.onLoad({ filter: /.*/, namespace: 'finto' }, () => ({ loader: 'js', contents: 'export const Type = { ARRAY: "A", STRING: "S" }; export class GoogleGenAI { get models() { return globalThis.__GOOGLE__; } }' }));
} };
const carica = async (rel, plugins = []) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, plugins, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const G = await carica('src/services/geminiService.ts', [finto]);
const t = (await carica('src/constants.ts')).translations.it;

const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8').replace(/\r\n/g, '\n');
const taglia = (da, a) => {
    const i = sorgente.indexOf(da), j = i < 0 ? -1 : sorgente.indexOf(a, i);
    if (j < 0) { console.log('NO  non trovato in src/App.tsx: ' + da); process.exit(1); }
    return sorgente.slice(i, j + a.length);
};
const inizioOpzioni = sorgente.indexOf('<option value="__auto__">');
// ITALIANO: dal calcolo di modelliProvati fino a statoModelloInUso: ci sta anche l'elenco dei modelli usciti dopo.
// ENGLISH: from the computation of modelliProvati down to statoModelloInUso: the list of the models released later is in there too.
const modulo = `type ModelloChiave = any; type StatoModello = any;
${taglia('const GRUPPI_MODELLI', '\n];')}
export const disegna = (env: any, s: any) => {
    const { t, ultimeGenerazioni, getModelTier, GEMINI_MODELS, geminiApiKey, geminiApiKeyRef, controlloModelloRef, sceltaManualeRef, ultimaSceltaRef, aiModelloFissatoRef, aiEnabledRef, setControlloModelloInCorso,
        setModelloControllatoIl, setModelliDisponibili, showNotification, setAiModel, setAiModelloFissato, elencaModelliRemoti, aggiornaModelloAutomatico, classifyGeminiError, confrontaVersioni, versioneDi, localStorage } = env;
    const { aiModel, aiModelloFissato, modelliDisponibili, modelloControllatoIl, modelliChiave, improntaChiave } = s;
    const useMemo = (f: any, _d: any) => f();
    const h = (tipo: any, p: any, ...c: any[]) => ({ tipo, p: p || {}, c: c.flat(9) });
${taglia('    const modelliProvati:', '?.stato;')}
${taglia('    const elencoModelli = useMemo(', '[modelliDisponibili, aiModel]);')}
${taglia('    const controllaModello = async (', '\n    };\n')}
    const tendina = <select>${sorgente.slice(inizioOpzioni, sorgente.indexOf('</select>', inizioOpzioni))}</select>;
    return { controllaModello, tendina, modelliProvati, statoModelloInUso };
};`;
const { disegna } = await import('data:text/javascript;base64,' + Buffer.from((await esbuild.transform(modulo, { loader: 'tsx', jsxFactory: 'h' })).code).toString('base64'));
// ITALIANO: le voci della tendina: `gruppo:id`, con «(spento)» se non si puo' scegliere.
// ENGLISH: the dropdown's entries: `group:id`, with "(spento)" when it cannot be picked.
const voci = (n, gruppo = '') => !n || typeof n !== 'object' ? [] : n.tipo === 'option'
    ? [(gruppo ? gruppo + ':' : '') + n.p.value + (n.p.disabled ? ' (spento)' : '')]
    : (n.c || []).flatMap(x => voci(x, n.tipo === 'optgroup' ? n.p.label : gruppo));

const CHIAVE = 'AIza' + 'x'.repeat(35);
const PROVA_IL = Date.now() - 60000;
const provato = (id, stato) => ({ id, label: id, versione: G.versioneDi(id), ...(stato ? { stato } : {}) });
const TRE = [provato('gemini-3.6-flash', 'utilizzabile'), provato('gemini-3.5-flash', 'utilizzabile'), provato('gemini-3.5-pro', 'senzaAccesso')];
const nuova = ({ esito: modelli = TRE, google = [], modello = 'gemini-3.6-flash', disponibili = [], controllatoIl = 0 } = {}) => {
    globalThis.__GOOGLE__ = { list: async () => ({ async *[Symbol.asyncIterator]() { for (const id of google) yield { name: 'models/' + id, displayName: id, supportedActions: ['generateContent'] }; } }) };
    const s = { aiModel: modello, aiModelloFissato: true, modelliDisponibili: disponibili, modelloControllatoIl: controllatoIl, improntaChiave: 'imp',
        modelliChiave: modelli ? { impronta: 'imp', il: PROVA_IL, modelli } : null };
    const avvisi = [];
    const env = { ...G, t, geminiApiKey: CHIAVE, geminiApiKeyRef: { current: CHIAVE }, controlloModelloRef: { current: false }, sceltaManualeRef: { current: 0 }, ultimaSceltaRef: { current: '' },
        aiModelloFissatoRef: { current: true }, aiEnabledRef: { current: true }, setControlloModelloInCorso() { }, setModelloControllatoIl: v => { s.modelloControllatoIl = v; },
        setModelliDisponibili: v => { s.modelliDisponibili = v; }, showNotification: m => avvisi.push(m), setAiModel: v => { s.aiModel = v; }, setAiModelloFissato() { }, localStorage: { setItem() { } } };
    return { s, avvisi, adesso: () => disegna(env, s), tendina: () => voci(disegna(env, s).tendina).slice(1) };
};
const OK = t.aiGroupUsable, NP = t.aiGroupUntested, NO = t.aiGroupNoAccess;
const BASE = [`${OK}:gemini-3.6-flash`, `${OK}:gemini-3.5-flash`, `${NO}:gemini-3.5-pro (spento)`];
const solo = (lista, id) => lista.filter(v => v.replace(' (spento)', '').split(':').pop() === id);

console.log('\n--- dopo «Prova i modelli recenti» esce gemini-3.8-flash e si preme «Controlla ora» ---');
{
    const a = nuova({ google: ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.5-pro', 'gemini-3.1-flash'] });
    dice('premessa: prima del controllo la tendina mostra l\'esito della prova', [...BASE].sort(), a.tendina().sort());
    await a.adesso().controllaModello(false, true);
    dice('l\'avviso nomina gemini-3.8-flash', [t.aiModelNewerAvailable.replace('{a}', 'gemini-3.8-flash')], a.avvisi);
    dice('...che ora si puo\' scegliere, fra i «Non ancora provati»', [`${NP}:gemini-3.8-flash`], solo(a.tendina(), 'gemini-3.8-flash'));
    dice('le altre voci restano quelle della prova, e un modello piu\' vecchio di quelle versioni non torna', [...BASE, `${NP}:gemini-3.8-flash`].sort(), a.tendina().sort());
    dice('l\'esito della prova non cambia (riepilogo «Ultima prova»)', TRE.map(m => m.id), a.adesso().modelliProvati.map(m => m.id));
    a.s.aiModel = 'gemini-3.8-flash';
    dice('scelto, compare una volta sola', [`${NP}:gemini-3.8-flash`], solo(a.tendina(), 'gemini-3.8-flash'));
}
{
    // ITALIANO: nella prova c'era gia' un pro piu' nuovo: la versione di flash appena uscita e' in mezzo, ma l'avviso la nomina.
    // ENGLISH: the test already held a newer pro: the flash version just released sits in between, yet the notice names it.
    const a = nuova({ esito: [provato('gemini-3.8-pro', 'aPagamento'), ...TRE], google: ['gemini-3.8-flash', 'gemini-3.6-flash'] });
    await a.adesso().controllaModello(false, true);
    dice('con gemini-3.8-pro gia\' provato, gemini-3.8-flash si puo\' scegliere lo stesso', [`${NP}:gemini-3.8-flash`], solo(a.tendina(), 'gemini-3.8-flash'));
}

console.log('\n--- «Controlla ora» e i modelli che la prova ha gia\' scartato ---');
{
    const annuncia = async (stati, google = Object.keys(stati), opzioni = {}) => {
        const a = nuova({ esito: Object.entries(stati).map(([id, stato]) => provato(id, stato)), google, ...opzioni });
        if (opzioni.altraChiave) a.s.modelliChiave.impronta = 'altra';
        await a.adesso().controllaModello(false, true);
        return a.avvisi;
    };
    const nuovo = (id) => [t.aiModelNewerAvailable.replace('{a}', id)], gia = [t.aiModelUpToDate.replace('{a}', 'gemini-3.6-flash')];
    const con = (stato) => ({ 'gemini-3.8-flash': stato, 'gemini-3.6-flash': 'utilizzabile' });
    for (const stato of ['aPagamento', 'senzaAccesso', 'nonAdatto']) dice(`gemini-3.8-flash «${stato}»: non si annuncia`, gia, await annuncia(con(stato)));
    for (const stato of ['occupato', 'utilizzabile', undefined]) dice(`gemini-3.8-flash «${stato || 'non provato'}»: si annuncia come prima`, nuovo('gemini-3.8-flash'), await annuncia(con(stato)));
    dice('3.8 a pagamento ma 3.7 utilizzabile: si annuncia 3.7', nuovo('gemini-3.7-flash'), await annuncia({ ...con('aPagamento'), 'gemini-3.7-flash': 'utilizzabile' }));
    dice('l\'esito di un\'altra chiave non conta', nuovo('gemini-3.8-flash'), await annuncia(con('aPagamento'), undefined, { altraChiave: true }));
    dice('tutti scartati: nessun errore, il modello in uso e\' fuori dal confronto', [t.aiModelOutsideFreeLine.replace('{a}', 'gemini-3.6-flash')],
        await annuncia(con('aPagamento'), ['gemini-3.8-flash']));
}

console.log('\n--- quello che NON deve cambiare ---');
const elenco = (...ids) => ids.map(id => ({ id, label: id, versione: G.versioneDi(id), lite: false }));
{
    const a = nuova({ disponibili: elenco('gemini-3.7-flash', 'gemini-3.6-flash'), controllatoIl: PROVA_IL - 1000 });
    dice('un elenco piu\' vecchio della prova non aggiunge niente (modelli intanto ritirati)', [...BASE].sort(), a.tendina().sort());
}
{
    const a = nuova({ disponibili: elenco('gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.5-pro'), controllatoIl: PROVA_IL + 1000 });
    dice('un modello senza accesso resta spento e non compare due volte', [...BASE].sort(), a.tendina().sort());
}
{
    // ITALIANO: gemini-3.1-flash provato ma tolto da ultimeGenerazioni: non rientra come «non ancora provato».
    // ENGLISH: gemini-3.1-flash tested but dropped by ultimeGenerazioni: it does not come back as "not tested yet".
    const esitoLungo = [provato('gemini-3.8-flash', 'utilizzabile'), ...TRE, provato('gemini-3.1-flash', 'utilizzabile')];
    const a = nuova({ esito: esitoLungo, disponibili: elenco('gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3.1-flash'), controllatoIl: PROVA_IL + 1000 });
    dice('una generazione vecchia, tolta apposta, non torna', [], solo(a.tendina(), 'gemini-3.1-flash'));
}
{
    const a = nuova({ esito: null, google: ['gemini-3.8-flash', 'gemini-3.6-flash'] });
    await a.adesso().controllaModello(false, true);
    dice('senza una prova salvata la tendina e\' l\'elenco di Google', ['gemini-3.8-flash', 'gemini-3.6-flash'], a.tendina());
}
{
    const a = nuova({ modello: 'gemini-9.9-flash' });
    dice('il modello in uso fuori dall\'esito resta sceglibile, una volta', ['gemini-9.9-flash'], solo(a.tendina(), 'gemini-9.9-flash'));
}

process.exit(esito());

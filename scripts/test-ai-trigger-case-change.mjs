/* ITALIANO: PROVA DELLA TRIGGER RISCRITTA CON ALTRE MAIUSCOLE MENTRE L'AI TAGGA
   «Tagga tutte con AI» tiene per tutto il lotto la updateImageTags del momento del clic, che usava le trigger
   di allora come grafia che vince: se intanto nel riquadro (a mano o via MCP) «ohwx» diventava «OHWX», le foto
   taggate dopo tornavano a «ohwx» e nel .txt la trigger finiva in mezzo agli altri tag, senza un avviso. Lo
   stesso per «Genera tag con AI» di una foto, se il cambio arriva mentre Google risponde. Ora updateImageTags
   legge il riquadro di adesso.
   Si eseguono i testi VERI di handleAITagAll, handleAITagSingle, updateImageTags, handleGlobalTagsChange e
   getOrderedTagString di src/App.tsx, con un Google finto (ai-batch-harness.mjs, nessuna rete).
   Uso:  node scripts/test-ai-trigger-case-change.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF A TRIGGER REWRITTEN WITH ANOTHER CASE WHILE THE AI IS TAGGING
   "Auto-tag all with AI" keeps for the whole batch the updateImageTags of the click, which used that time's
   triggers as the winning spelling: if meanwhile "ohwx" became "OHWX" in the box (by hand or through MCP), the
   photos tagged afterwards went back to "ohwx" and in the .txt the trigger ended up among the other tags, with
   no notice. The same for a single photo's "Generate tags with AI" when the change comes while Google answers.
   Now updateImageTags reads the current box.
   The REAL texts of handleAITagAll, handleAITagSingle, updateImageTags, handleGlobalTagsChange and
   getOrderedTagString from src/App.tsx run, with a fake Google (ai-batch-harness.mjs, no network).
   Usage:  node scripts/test-ai-trigger-case-change.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import { creaControlli } from './main-harness.mjs';
import { nuovaApp, sorgenteApp, tagCase, t } from './ai-batch-harness.mjs';

const { dice, esito } = creaControlli();
const ritaglia = async (intestazione) => {
    const inizio = sorgenteApp.indexOf(intestazione);
    const chiusura = /\r?\n    \}(, \[[^\]]*\]\))?;\r?\n/g;
    chiusura.lastIndex = Math.max(inizio, 0);
    const fine = inizio < 0 ? null : chiusura.exec(sorgenteApp);
    if (!fine) { console.log('NO  non trovato in src/App.tsx: ' + intestazione.trim()); process.exit(1); }
    return (await esbuild.transform(sorgenteApp.slice(inizio, fine.index + fine[0].length), { loader: 'ts' })).code;
};
const codiceTag = await ritaglia('    const updateImageTags = useCallback(');
const codiceRiquadro = await ritaglia('    const handleGlobalTagsChange = ');
const codiceTesto = await ritaglia('    const getOrderedTagString = ');
const codiceUna = await ritaglia('    const handleAITagSingle = useCallback(');
const DIP_UNA = ['aiEnabled', 'geminiApiKey', 'aiModel', 'aiMaxTags', 'aiCustomPrompt', 'images', 'imagesRef', 't', 'updateImageTags',
    'getGeminiTags', 'classifyGeminiError', 'showNotification', 'soundManager', 'setRiparaModello', 'setIsApiKeyDialogOpen', 'setIsAIBusy',
    'countNewTagsIgnoringCase', 'useCallback', 'console', 'aiEnabledRef', 'geminiApiKeyRef', 'aiSingolaControllerRef'];

// ITALIANO: il riquadro e le foto vive. `delClic` = la updateImageTags nata con le trigger del clic; `cambia` =
//           il riquadro cambiato mentre l'AI lavora; i tag si scrivono con `scrivi`.
// ENGLISH: the box and the live photos. `delClic` = the updateImageTags born with the click's triggers; `cambia`
//          = the box changed while the AI works; tags are written with `scrivi`.
const riquadroDi = (trigger, leggi, scrivi) => {
    const globalTriggersRef = { current: trigger };
    const imagesRef = { get current() { return leggi(); }, set current(v) { for (const f of v) scrivi(f.id, f.tags); } };
    const delClic = new Function('useCallback', 'globalTriggers', 'globalTriggersRef', 'uniqueTagsIgnoringCase', 'setImages', 'imagesRef',
        codiceTag + '\nreturn updateImageTags;')((f) => f, trigger, globalTriggersRef, tagCase.uniqueTagsIgnoringCase, () => { }, imagesRef);
    const cambia = (nuove) => new Function('globalTriggers', 'globalTriggersRef', 'setGlobalTriggers', 'uniqueTagsIgnoringCase', 'hasTagIgnoringCase', 'imagesRef', 'setImages',
        codiceRiquadro + '\nreturn handleGlobalTagsChange;')(globalTriggersRef.current, globalTriggersRef, () => { }, tagCase.uniqueTagsIgnoringCase, tagCase.hasTagIgnoringCase, imagesRef, () => { })(nuove);
    const txt = (tags) => new Function('globalTriggers', codiceTesto + '\nreturn getOrderedTagString;')(globalTriggersRef.current)(tags);
    return { globalTriggersRef, delClic, cambia, txt };
};

// ITALIANO: un lotto di quattro foto; `cambio` gira durante la seconda richiesta. Torna i quattro .txt.
// ENGLISH: a batch of four photos; `cambio` runs during the second request. Returns the four .txt texts.
const lotto = async (trigger, cambio) => {
    const vivi = new Map();
    let app = null;
    const r = riquadroDi(trigger, () => app.foto, (id, tags) => vivi.set(id, tags));
    app = nuovaApp([1, 2, 3, 4].map(n => ({ id: 'foto' + n, tags: trigger })), async (n) => { if (n === 2) cambio(r.cambia); return { text: '["1girl", "black hair"]' }; }, { trigger });
    for (const f of app.foto) { vivi.set(f.id, f.tags); Object.defineProperty(f, 'tags', { get: () => vivi.get(f.id), set: (v) => r.delClic(f.id, v), enumerable: true }); }
    await app.tutte();
    return app.foto.map(f => r.txt(f.tags));
};
const quattro = (x) => [x, x, x, x];

console.log('\n--- «Tagga tutte con AI» ---');
dice('«ohwx» tolta e riscritta «OHWX» durante la seconda richiesta: tutti i .txt cominciano con «OHWX»',
    quattro('OHWX, 1girl, black hair,'), await lotto(['ohwx'], (c) => { c([]); c(['OHWX']); }));
dice('senza cambio: come prima', quattro('ohwx, 1girl, black hair,'), await lotto(['ohwx'], () => { }));
dice('una trigger aggiunta durante il lotto: davanti in tutti', quattro('ohwx, sks, 1girl, black hair,'), await lotto(['ohwx'], (c) => c(['ohwx', 'sks'])));
dice('la trigger tolta durante il lotto: non torna', quattro('1girl, black hair,'), await lotto(['ohwx'], (c) => c([])));

console.log('\n--- «Genera tag con AI» di una foto ---');
{
    let foto = [{ id: 'f0', tags: ['ohwx', 'smile'], file: { name: 'f0.png' } }];
    const r = riquadroDi(['ohwx'], () => foto, (id, tags) => { foto = foto.map(f => f.id === id ? { ...f, tags } : f); });
    const dip = {
        aiEnabled: true, geminiApiKey: 'chiave-finta', aiModel: 'gemini-flash', aiMaxTags: 30, aiCustomPrompt: '', images: foto,
        imagesRef: { get current() { return foto; } }, t, updateImageTags: r.delClic,
        getGeminiTags: async () => { r.cambia([]); r.cambia(['OHWX']); return ['red hair']; },
        classifyGeminiError: () => ({ kind: 'unknown' }), showNotification: () => { }, soundManager: { chime() { } }, setRiparaModello: () => { },
        setIsApiKeyDialogOpen: () => { }, setIsAIBusy: () => { }, countNewTagsIgnoringCase: tagCase.countNewTagsIgnoringCase, useCallback: (f) => f,
        console: { log() { }, warn() { }, error() { } }, aiEnabledRef: { current: true }, geminiApiKeyRef: { current: 'chiave-finta' }, aiSingolaControllerRef: { current: null },
    };
    await new Function(...DIP_UNA, codiceUna + '\nreturn handleAITagSingle;')(...DIP_UNA.map(n => dip[n]))('f0');
    dice('trigger riscritta mentre Google risponde: il .txt comincia con «OHWX»', 'OHWX, red hair, smile,', r.txt(foto[0].tags));
}

process.exit(esito());

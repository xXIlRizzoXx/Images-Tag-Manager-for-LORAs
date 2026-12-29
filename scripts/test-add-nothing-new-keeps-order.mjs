/* ITALIANO: PROVA: AGGIUNGERE TAG CHE LA FOTO HA GIA' NON LA MODIFICA
   Il .txt della foto e' "solo, 1girl, smile" e il progetto non ha altri tag. "Aggiungi tutti" nel
   visualizzatore non aggiungeva niente ma passava lo stesso da updateImageTags, che mette i tag in ordine
   alfabetico: suono di conferma, foto "modificata", un Ctrl+Z a vuoto e il .txt riscritto in un altro
   ordine da "Salva Modifiche". Lo stesso con l'AI, su una foto e su tutte, quando proponeva solo tag gia'
   presenti. Ora la foto non cambia; "Aggiungi tutti" lo dice. Con almeno un tag nuovo e' tutto come prima.
   Si eseguono i testi VERI di src/components/Lightbox.tsx e src/App.tsx.
   Uso:  node scripts/test-add-nothing-new-keeps-order.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST: ADDING TAGS THE PHOTO ALREADY HAS DOES NOT CHANGE IT
   The photo's .txt is "solo, 1girl, smile" and the project has no other tags. "Add all" in the viewer added
   nothing but went through updateImageTags all the same, which sorts the tags alphabetically: confirmation
   chime, a "modified" photo, an empty Ctrl+Z and the .txt rewritten in another order by "Save Changes". The
   same with the AI, on one photo and on all, when it only proposed tags already there. Now the photo does
   not change; "Add all" says so. With at least one new tag everything is as before.
   The REAL code of src/components/Lightbox.tsx and src/App.tsx is run.
   Usage:  node scripts/test-add-nothing-new-keeps-order.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';
import { nuovaApp, lingue, t } from './ai-batch-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const C = await carica('src/utils/tagCase.ts');
const S = await carica('src/utils/sidecarTags.ts');
const app = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
const lightbox = fs.readFileSync(path.join(radice, 'src/components/Lightbox.tsx'), 'utf8');
// ITALIANO: dall'intestazione alla chiusura allo stesso rientro (o alla fine della riga, se sta su una riga sola).
// ENGLISH: from the header to the closing at the same indent (or the end of the line, when it is a one-liner).
const ritaglia = async (sorgente, intestazione) => {
    const i = sorgente.indexOf(intestazione);
    if (i < 0) { console.log('NO  non trovato: ' + intestazione.trim()); process.exit(1); }
    const riga = sorgente.slice(i, sorgente.indexOf('\n', i));
    let testo = riga;
    if (!/;\s*$/.test(riga)) {
        const chiusura = /\r?\n    \}(, \[[^\]]*\]\))?;\r?\n/g;
        chiusura.lastIndex = i;
        const fine = chiusura.exec(sorgente);
        testo = sorgente.slice(i, fine.index + fine[0].length);
    }
    return (await esbuild.transform(testo, { loader: 'ts' })).code;
};
const testoTutti = await ritaglia(lightbox, '    const handleAddAll = ');
const testoAggiorna = await ritaglia(app, '    const updateImageTags = useCallback(');
const testoSingola = await ritaglia(app, '    const handleAITagSingle = useCallback(');

// ITALIANO: una foto letta da un .txt con questi tag, e l'updateImageTags vero collegato a lei.
// ENGLISH: a photo read from a .txt with these tags, and the real updateImageTags wired to it.
const conFoto = (txt, trigger = []) => {
    const letta = S.tagDiImport([], txt);
    const p = { images: [{ id: 'f0', isTrashed: false, file: { name: 'f0.png' }, ...letta }], scritture: 0, notifiche: [], suoni: 0 };
    p.imagesRef = { current: p.images };
    p.aggiorna = new Function('useCallback', 'globalTriggers', 'globalTriggersRef', 'imagesRef', 'setImages', 'uniqueTagsIgnoringCase', testoAggiorna + '\nreturn updateImageTags;')(
        (f) => f, trigger, { current: trigger }, p.imagesRef, (f) => { p.scritture++; p.images = f(p.images); }, C.uniqueTagsIgnoringCase);
    p.avvisa = (m, tipo) => p.notifiche.push([m, tipo]);
    p.suono = { chime() { p.suoni++; }, pop() { }, click() { } };
    p.tags = () => p.images[0].tags;
    p.daSalvare = () => S.fotoDaSalvare(p.images[0], trigger);
    return p;
};
const aggiungiTutti = (txt, progetto, { trigger = [], senzaAvvisi = false } = {}) => {
    const p = conFoto(txt, trigger);
    new Function('updateTags', 'image', 'currentTags', 'allTags', 'soundManager', 'countNewTagsIgnoringCase', 'showNotification', 't', testoTutti + '\nreturn handleAddAll;')(
        p.aggiorna, p.images[0], p.tags(), progetto, p.suono, C.countNewTagsIgnoringCase, senzaAvvisi ? undefined : p.avvisa, t)();
    return p;
};
const TXT = ['solo', '1girl', 'smile'];

console.log('\n--- "Aggiungi tutti" su una foto che ha gia\' tutti i tag ---');
{
    const p = aggiungiTutti(TXT, ['1girl', 'smile', 'solo']);
    dice('i tag restano nell\'ordine del .txt e la foto non e\' da salvare', [TXT, false, 0], [p.tags(), p.daSalvare(), p.scritture]);
    dice('...nessun suono di conferma, e lo si dice', [0, [[t.addAllNothingNew, 'info']]], [p.suoni, p.notifiche]);
    const m = aggiungiTutti(['Solo', '1girl'], ['1girl', 'Solo', 'solo']);
    dice('anche se nel progetto cambiano solo le maiuscole', [['Solo', '1girl'], 0], [m.tags(), m.scritture]);
    const g = aggiungiTutti(['ohwx', 'solo', '1girl'], ['1girl', 'ohwx', 'solo'], { trigger: ['ohwx'] });
    dice('con una trigger attiva', [['ohwx', 'solo', '1girl'], false], [g.tags(), g.daSalvare()]);
    const s = aggiungiTutti(TXT, TXT, { senzaAvvisi: true });
    dice('senza showNotification non si rompe', TXT, s.tags());
    dice('la frase esiste nelle nove lingue', [], ['it', 'en', 'fr', 'es', 'de', 'zh', 'ja', 'pt', 'ru'].filter(l => typeof lingue[l].addAllNothingNew !== 'string' || lingue[l].addAllNothingNew.length < 10));
}
{
    const p = aggiungiTutti(TXT, [...TXT, 'red hair']);
    dice('con un tag nuovo: si aggiunge, in ordine alfabetico, con il suono e senza avvisi', [['1girl', 'red hair', 'smile', 'solo'], true, 1, []],
        [p.tags(), p.daSalvare(), p.suoni, p.notifiche]);
}

console.log('\n--- l\'AI propone solo tag gia\' presenti: una foto ---');
const DIP = ['aiEnabled', 'geminiApiKey', 'aiModel', 'aiMaxTags', 'aiCustomPrompt', 'images', 'imagesRef', 't', 'updateImageTags',
    'getGeminiTags', 'classifyGeminiError', 'showNotification', 'soundManager', 'setRiparaModello', 'setIsApiKeyDialogOpen', 'setIsAIBusy',
    'countNewTagsIgnoringCase', 'useCallback', 'console', 'aiEnabledRef', 'geminiApiKeyRef', 'aiSingolaControllerRef'];
const singola = async (proposti) => {
    const p = conFoto(TXT);
    const dip = { aiEnabled: true, geminiApiKey: 'chiave-finta', aiModel: 'm', aiMaxTags: 30, aiCustomPrompt: '', images: p.images, imagesRef: p.imagesRef, t,
        updateImageTags: p.aggiorna, getGeminiTags: async () => proposti, classifyGeminiError: () => ({ kind: 'unknown' }), showNotification: p.avvisa, soundManager: p.suono,
        setRiparaModello() { }, setIsApiKeyDialogOpen() { }, setIsAIBusy() { }, countNewTagsIgnoringCase: C.countNewTagsIgnoringCase, useCallback: (f) => f,
        console: { log() { }, warn() { }, error() { } }, aiEnabledRef: { current: true }, geminiApiKeyRef: { current: 'chiave-finta' }, aiSingolaControllerRef: { current: null } };
    p.messi = await new Function(...DIP, testoSingola + '\nreturn handleAITagSingle;')(...DIP.map(n => dip[n]))('f0');
    return p;
};
{
    const p = await singola(['1girl', 'Smile']);
    dice('la foto non cambia e non e\' da salvare', [TXT, false, 0], [p.tags(), p.daSalvare(), p.scritture]);
    dice('...l\'avviso dice sempre zero tag, come prima', [0, [[t.aiTagsGenerated.replace('{n}', '0'), 'success']]], [p.messi, p.notifiche]);
    const n = await singola(['1girl', 'red hair']);
    dice('con un tag nuovo si aggiunge', [['1girl', 'red hair', 'smile', 'solo'], 1], [n.tags(), n.messi]);
}

console.log('\n--- l\'AI propone solo tag gia\' presenti: "Tagga tutte" ---');
{
    // ITALIANO: BUONA del banco propone "cat" e "sofa". L'elenco della prima foto deve restare lo STESSO oggetto.
    // ENGLISH: the bench's BUONA proposes "cat" and "sofa". The first photo's list must stay the SAME object.
    const lotto = nuovaApp([{ id: 'a', tags: ['sofa', 'cat'] }, { id: 'b', tags: ['dog'] }], () => ({ text: '["cat", "sofa"]' }));
    const prima = lotto.foto[0].tags;
    await lotto.tutte();
    dice('la foto che li ha gia\' non si riscrive; l\'altra li riceve', [true, ['dog', 'cat', 'sofa']], [lotto.foto[0].tags === prima, lotto.foto[1].tags]);
    dice('...e il riepilogo conta tutte e due le foto', [[t.aiBatchDone.replace('{ok}', '2').replace('{err}', '0').replace('{skip}', '0').replace('{n}', '2'), 'success']], lotto.notifiche);
}

process.exit(esito());

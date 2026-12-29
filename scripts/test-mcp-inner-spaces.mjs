/* ITALIANO: PROVA DEGLI STRUMENTI MCP CON GLI SPAZI DENTRO UN TAG
   Un .txt puo' avere «long  hair» con due spazi, o con lo spazio unificatore copiato dal web: il programma lo tiene
   cosi' e list_photos lo manda uguale all'AI. Quello che manda l'AI invece ha gli spazi ridotti a uno, e le due forme
   non combaciavano: remove_tags e il filtro di list_photos non trovavano il tag appena letto, add_tags ne metteva un
   quasi doppione nel .txt, e una trigger con due spazi non si toglieva. Ora gli spazi non contano nel confronto; la
   grafia di quello che c'e' gia' non cambia, e set_tags resta il modo per uniformarla.
   Chi chiede proprio la grafia con gli spazi strani parla solo di quella: prima, togliendo il quasi doppione
   «long  hair» letto in list_project_tags, spariva anche «long hair», pure dalle foto che avevano solo quello.
   Lo stesso per una trigger del riquadro con remove_trigger_words.
   Si eseguono i testi VERI: parseSidecarText (sidecarTags.ts) ed eseguiStrumentoMcp (mcpBridge.ts).
   Uso:  node scripts/test-mcp-inner-spaces.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE MCP TOOLS WITH SPACES INSIDE A TAG
   A .txt can hold "long  hair" with two spaces, or with the no-break space copied from the web: the program keeps it
   as it is and list_photos sends it unchanged to the AI. What the AI sends has its spaces reduced to one, and the two
   forms never matched: remove_tags and the list_photos filter did not find the tag just read, add_tags put a near
   duplicate in the .txt, and a trigger with two spaces could not be removed. Now spaces do not count in the
   comparison; the spelling of what is there does not change, and set_tags is still the way to even it out.
   Whoever asks for the very spelling with odd spaces means only that one: removing the near duplicate "long  hair"
   read in list_project_tags also removed "long hair", even from the photos that had only that one.
   The same for a trigger of the box with remove_trigger_words.
   The REAL code runs: parseSidecarText (sidecarTags.ts) and eseguiStrumentoMcp (mcpBridge.ts).
   Usage:  node scripts/test-mcp-inner-spaces.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const B = await carica('src/utils/mcpBridge.ts');
const S = await carica('src/utils/sidecarTags.ts');

const crea = (testo, trigger = []) => {
    const c = { foto_: [{ id: 'a', file: { name: 'a.png' }, tags: S.parseSidecarText(testo).tags }], trigger_: trigger };
    c.foto = () => c.foto_;
    c.trigger = () => c.trigger_;
    c.applica = (nuovi) => { c.foto_ = c.foto_.map(f => (nuovi.has(f.id) ? { ...f, tags: nuovi.get(f.id) } : f)); };
    c.applicaTrigger = (nuove) => { c.trigger_ = nuove; return { cambiate: ['a'], cestino: 0 }; };
    c.immagine = async () => null;
    c.tag = () => c.foto_[0].tags;
    c.usa = async (strumento, args) => (await B.eseguiStrumentoMcp(strumento, args, c)).risultato;
    return c;
};

const NBSP = '\u00a0';
for (const [nome, sp] of [['due spazi', '  '], ['spazio unificatore', NBSP]]) {
    console.log(`\n--- ${nome} ---`);
    const letto = `long${sp}hair`, testo = `1girl, ${letto}, smile`;
    let c = crea(testo);
    dice('premessa: il tag si legge com\'e\' scritto', ['1girl', letto, 'smile'], c.tag());
    for (const chiesto of [letto, 'long hair', 'LONG hair']) {
        dice(`list_photos lo trova chiedendo ${JSON.stringify(chiesto)}`, 1, (await c.usa('list_photos', { tags: [chiesto] })).total);
        c = crea(testo);
        dice('...e remove_tags lo toglie', [1, ['1girl', 'smile']], [(await c.usa('remove_tags', { ids: ['a'], tags: [chiesto] })).changed, c.tag()]);
        c = crea(testo);
    }
    dice('add_tags con lo stesso tag: niente da cambiare', [0, ['1girl', letto, 'smile']], [(await c.usa('add_tags', { ids: ['a'], tags: [letto, 'long hair'] })).changed, c.tag()]);
    await c.usa('add_tags', { ids: ['a'], tags: ['hat', letto] });
    dice('add_tags insieme a uno nuovo: entra solo quello', ['1girl', 'hat', letto, 'smile'], c.tag());
    await c.usa('set_tags', { id: 'a', tags: ['1girl', 'long hair', 'smile'] });
    dice('set_tags uniforma ancora gli spazi', ['1girl', 'long hair', 'smile'], c.tag());

    const trigger = `my${sp}trigger`;
    c = crea(`${trigger}, cat`, [trigger]);
    dice('add_trigger_words: c\'e\' gia\'', [[], [trigger], [trigger]], Object.values((({ added, already_present }) => ({ added, already_present }))(await c.usa('add_trigger_words', { words: ['my trigger'] }))).concat([c.trigger_]));
    await c.usa('set_tags', { id: 'a', tags: ['my trigger', 'dog'] });
    dice('set_tags non raddoppia la trigger', [trigger, 'dog'], c.tag());
    dice('remove_tags non la toglie dalla foto e lo dice', [0, [trigger]], Object.values((({ changed, trigger_words_kept }) => ({ changed, trigger_words_kept }))(await c.usa('remove_tags', { ids: ['a'], tags: ['my trigger'] }))));
    const r = await c.usa('remove_trigger_words', { words: [trigger, 'nope'] });
    dice('remove_trigger_words la toglie dal riquadro', [[trigger], ['nope'], []], [r.removed, r.not_found, c.trigger_]);
    c = crea('cat', [trigger]);
    await c.usa('add_tags', { ids: ['a'], tags: ['my trigger'] });
    dice('add_tags su una foto senza la trigger: entra con la grafia del riquadro', [trigger, 'cat'], c.tag());
}

console.log('\n--- la foto ha tutte e due le grafie, o solo quella giusta ---');
for (const [nome, sp] of [['due spazi', '  '], ['spazio unificatore', NBSP]]) {
    const strano = `long${sp}hair`, tutte = `long hair, ${strano}, smile`;
    const c = crea(tutte);
    for (const volta of ['tolta', 'richiesta un\'altra volta']) {
        const r = await c.usa('remove_tags', { ids: ['a'], tags: [`Long${sp}Hair`] });
        dice(`${nome}: la sola grafia strana, ${volta}: quella giusta resta`, [volta === 'tolta' ? 1 : 0, ['long hair', 'smile']], [r.changed, c.tag()]);
    }
    dice('...e list_photos con la grafia strana non trova la foto che ha solo quella giusta', 0, (await crea('long hair, smile').usa('list_photos', { tags: [strano] })).total);
    const d = crea(tutte);
    dice('...ma trova quella che le ha tutte e due, anche in un elenco con la virgola', 1, (await d.usa('list_photos', { tags: [`smile, ${strano}`] })).total);
    await d.usa('remove_tags', { ids: ['a'], tags: ['long hair'] });
    dice('...e chiedendo «long hair» si tolgono tutte e due', ['smile'], d.tag());
    const e = crea(`my trigger, my${sp}trigger, cat`, ['my trigger']);
    const r = await e.usa('remove_tags', { ids: ['a'], tags: [`my${sp}trigger`] });
    dice('...un quasi doppione della trigger si toglie, la trigger resta e la risposta lo dice', [['my trigger', 'cat'], ['my trigger']], [e.tag(), r.trigger_words_kept]);
}

// ITALIANO: con remove_trigger_words la sola grafia strana svuotava il riquadro, e la trigger giusta spariva da ogni foto.
// ENGLISH: with remove_trigger_words the odd spelling alone emptied the box, and the right trigger left every photo.
console.log('\n--- togliere dal riquadro la sola trigger con la grafia strana ---');
for (const [nome, sp] of [['due spazi', '  '], ['spazio unificatore', NBSP]]) {
    const strana = `my${sp}trigger`, chiesta = `My${sp}Trigger`;
    const togli = async (riquadro, words) => {
        const c = crea('cat', riquadro), r = await c.usa('remove_trigger_words', { words });
        return [r.removed, r.not_found, c.trigger_, r.photos_changed];
    };
    dice(`${nome}: ci sono tutte e due, esce solo quella chiesta`, [[strana], undefined, ['my trigger'], 1], await togli(['my trigger', strana], [chiesta]));
    dice('...c\'e\' solo quella giusta (o la chiamata e\' ripetuta): non trovata, niente cambia', [[], [chiesta], ['my trigger'], 0], await togli(['my trigger'], [chiesta]));
    dice('...anche in un elenco con la virgola', [['sks'], [strana], ['my trigger'], 1], await togli(['my trigger', 'sks'], [`${strana}, sks`]));
    for (const words of [['my trigger', strana], [strana, 'my trigger']])
        dice(`...chieste tutte e due (${JSON.stringify(words)}): ognuna una volta sola`, [['my trigger', strana].sort(), undefined, [], 1], (await togli(['my trigger', strana], words)).map((x, i) => (i === 0 ? [...x].sort() : x)));
    dice('...la stessa parola mancante chiesta due volte si dice una volta', [[], [chiesta], ['sks'], 0], await togli(['sks'], [chiesta, strana]));
    const c = crea('cat', ['my trigger']), r = await c.usa('add_trigger_words', { words: [strana] });
    dice('...add_trigger_words invece la riconosce ancora come gia\' presente', [[], ['my trigger'], ['my trigger']], [r.added, r.already_present, c.trigger_]);
}
{
    const c = crea('cat', ['a', 'b', 'c']), r = await c.usa('remove_trigger_words', { words: ['C', 'a', 'zz'] });
    dice('l\'ordine di removed resta quello della richiesta', [['c', 'a'], ['zz'], ['b']], [r.removed, r.not_found, c.trigger_]);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    // ITALIANO: nel riquadro ci sono tutte e due le grafie: si tolgono tutte e due, e niente finisce in not_found.
    // ENGLISH: both spellings are in the box: both are removed, and nothing ends in not_found.
    const c = crea('cat', ['my  trigger', 'sks', 'my trigger']);
    const r = await c.usa('remove_trigger_words', { words: ['my trigger'] });
    dice('due grafie nel riquadro: tolte tutte e due', [['my  trigger', 'my trigger'], undefined, ['sks']], [r.removed, r.not_found, c.trigger_]);
}
{
    const c = crea('cat', ['my  trigger', 'my trigger']);
    await c.usa('set_tags', { id: 'a', tags: ['my trigger', 'dog'] });
    dice('...e un tag uguale a una delle due prende quella', ['my trigger', 'dog'], c.tag());
}
{
    const c = crea('Smile, longhair');
    dice('le maiuscole continuano a non contare', [0, ['Smile', 'longhair']], [(await c.usa('add_tags', { ids: ['a'], tags: ['smile'] })).changed, c.tag()]);
    dice('«long hair» e «longhair» restano due tag diversi', [0, 1, ['Smile', 'long hair', 'longhair']].flat(),
        [(await c.usa('remove_tags', { ids: ['a'], tags: ['long hair'] })).changed, (await c.usa('add_tags', { ids: ['a'], tags: ['long hair'] })).changed, [...c.tag()].sort()].flat());
}
{
    // ITALIANO: la foto ha la trigger con altre maiuscole: add_tags la porta ancora alla grafia del riquadro.
    // ENGLISH: the photo has the trigger with other case: add_tags still brings it to the box's spelling.
    const c = crea('cat, OHWX', ['ohwx']);
    dice('trigger con altre maiuscole sulla foto: grafia del riquadro, davanti', [1, ['ohwx', 'cat']], [(await c.usa('add_tags', { ids: ['a'], tags: ['ohwx'] })).changed, c.tag()]);
}

process.exit(esito());

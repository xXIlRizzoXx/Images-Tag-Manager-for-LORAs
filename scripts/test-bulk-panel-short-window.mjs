/* ITALIANO: PROVA DEL PANNELLO IN BLOCCO SULLE FINESTRE BASSE
   Su un portatile (1366x768, oppure 1920x1080 con lo zoom di Windows al 150%) o con la finestra ridotta,
   scelta la prima foto il pannello «Aggiungi tag alle foto selezionate» copriva tutta la zona delle foto:
   la seconda non si vedeva piu'. Ora li' parte ridotto alla riga del titolo, e un pulsante lo apre e lo
   riduce quando si vuole, senza toccare la scelta, i tag preparati e il testo gia' scritto.
   Si esegue l'effetto VERO e si disegna il pannello VERO di src/App.tsx; dalle sue classi di Tailwind
   (un'unita' = 4 px) si ricava la fascia di foto che resta libera. Non c'e' un motore di disegno: le
   altezze delle barre sopra le foto sono misurate su docs/img/02-bulk-tagging.png (1600x1000), dove la
   galleria comincia a 396 px; una classe che cambia fa fallire la prova, che va riletta.
   Uso:  node scripts/test-bulk-panel-short-window.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE BULK PANEL IN SHORT WINDOWS
   On a laptop (1366x768, or 1920x1080 with Windows zoom at 150%) or with the window made smaller, once the
   first photo was picked the "Add tags to the selected photos" panel covered the whole photo area: the
   second photo could no longer be seen. There it now starts reduced to its title row, and a button opens
   and reduces it at will, without touching the selection, the staged tags or the text already typed.
   The REAL effect is run and the REAL panel of src/App.tsx is drawn; its Tailwind classes (one unit =
   4 px) give the band of photos left free. There is no layout engine: the heights of the bars above the
   photos are measured on docs/img/02-bulk-tagging.png (1600x1000), where the gallery starts at 396 px; a
   class that changes fails the test, which must then be read again.
   Usage:  node scripts/test-bulk-panel-short-window.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const app = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8').replace(/\r\n/g, '\n');
const importa = async (contents) => {
    const u = await esbuild.build({ stdin: { contents, resolveDir: radice, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent' });
    return import('data:text/javascript;base64,' + Buffer.from(u.outputFiles[0].text).toString('base64'));
};
const { translations } = await importa("export { translations } from './src/constants';");
const tagCase = await importa("export * from './src/utils/tagCase';");
const bulkPanelDaRidurre = fs.existsSync(path.join(radice, 'src/utils/bulkPanel.ts'))
    ? (await importa("export { bulkPanelDaRidurre } from './src/utils/bulkPanel';")).bulkPanelDaRidurre : null;

// ITALIANO: il pannello vero, eseguito con uno stato finto. Gli elementi restano oggetti da percorrere.
// ENGLISH: the real panel, run with a fake state. The elements stay objects to walk through.
const inizio = app.indexOf('{selectedForBulk.length > 0 && (\n');
const fine = app.indexOf('\n                    )}\n', inizio);
dice('il pannello in blocco c\'e\' in App.tsx', true, inizio > 0 && fine > inizio);
const jsx = app.slice(inizio + 1, fine) + '\n)';
const codice = (await esbuild.transform(`__esci(${jsx});`, { loader: 'tsx', jsx: 'transform', jsxFactory: '__el', jsxFragment: '"frammento"' })).code;
const iEffetto = app.indexOf('useLayoutEffect(() => {\n        if (sceltaInBlocco');
const effetto = iEffetto < 0 ? '' : (await esbuild.transform(app.slice(iEffetto, app.indexOf(']);', iEffetto) + 3), { loader: 'ts' })).code;

const creaStato = (W, H, inizioFoto) => {
    const s = {
        selectedForBulk: ['a', 'b'], stagedBulkTags: ['nuovo'], bulkSearch: '', bulkPanelRidotto: false,
        images: [{ id: 'a', tags: ['red'] }, { id: 'b', tags: [] }], allUniqueTags: ['red', 'blue'], hiddenSelectedCount: 1,
        isDarkMode: true, t: translations.it, bulkPanelBtn: 'btn', chiamate: [],
    };
    const segna = (nome) => (v) => { s.chiamate.push(nome); if (nome in SCRIVE) s[SCRIVE[nome]] = typeof v === 'function' ? v(s[SCRIVE[nome]]) : v; };
    const SCRIVE = { setSelectedForBulk: 'selectedForBulk', setStagedBulkTags: 'stagedBulkTags', setBulkSearch: 'bulkSearch', setBulkPanelRidotto: 'bulkPanelRidotto' };
    const aiuti = {
        ...tagCase, window: { innerHeight: H, innerWidth: W }, zonaFotoRef: { current: { clientHeight: H - 25 - inizioFoto } }, bulkPanelDaRidurre,
        useLayoutEffect: (f) => f(), bulkAddInputRef: { current: null }, soundManager: { pop() {} }, fermaClicDiSeguito() { },
        getTagCategory: () => 'generale', getCategoryColor: () => 'text-blue-400', getActiveCategoryColor: () => '',
        applyBulkTags: segna('applyBulkTags'), handleMoveSelectedToTrash: segna('handleMoveSelectedToTrash'),
        __el: (type, props, ...figli) => ({ type, props: props || {}, figli: figli.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false && x !== '') }),
    };
    for (const n of Object.keys(SCRIVE)) aiuti[n] = segna(n);
    for (const n of ['X', 'Check', 'Search', 'Trash', 'Grid3X3', 'AlertTriangle', 'ChevronUp', 'ChevronDown']) aiuti[n] = n;
    // ITALIANO: come in App.tsx, la scelta si considera aperta con almeno una foto.
    // ENGLISH: as in App.tsx, the selection counts as open with at least one photo.
    const ambiente = new Proxy({}, {
        has: (_, k) => k !== '__esci' && typeof k === 'string' && (k in s || k in aiuti || k === 'sceltaInBlocco'),
        get: (_, k) => k === 'sceltaInBlocco' ? s.selectedForBulk.length > 0 : k in s ? s[k] : aiuti[k],
    });
    s.apri = () => { if (effetto) new Function('__a', `with (__a) { ${effetto} }`)(ambiente); };
    s.disegna = () => { let r; new Function('__a', '__esci', `with (__a) { ${codice} }`)(ambiente, (x) => { r = x; }); return r; };
    return s;
};
const classi = (e) => String(e.props.className || '').split(/\s+/);
// ITALIANO: tutti gli elementi, con la strada per arrivarci e se un antenato li nasconde.
// ENGLISH: every element, with the path to it and whether an ancestor hides it.
const tutti = (e, strada = '0', nascosto = false) => {
    if (!e || typeof e !== 'object') return [];
    const n = nascosto || classi(e).includes('hidden');
    return [{ e, strada, nascosto: n }, ...e.figli.flatMap((f, i) => tutti(f, strada + '.' + (f.type || '') + (f.props?.key ?? i), n))];
};
const testo = (e) => typeof e === 'object' ? e.figli.map(testo).join('') : String(e);
const px = (c, nome) => { const x = c.find(v => new RegExp('^' + nome + '-\\d+(\\.\\d+)?$').test(v)); return x ? Number(x.slice(nome.length + 1)) * 4 : null; };
const LARGO = { 'max-w-6xl': 1152, 'max-w-lg': 512 };
const pulsante = (s) => tutti(s.disegna()).find(x => x.e.type === 'button' && [translations.it.bulkPanelOpen, translations.it.bulkPanelReduce].includes(x.e.props.title) && x.e.props.title);

// ITALIANO: barre sopra le foto: cornice 25, intestazione 88, comandi 225 (321 su due righe sotto i 1536),
//           riga della ricerca 58 (92 sotto i 1280).
// ENGLISH: bars above the photos: frame 25, header 88, commands 225 (321 on two rows below 1536), search
//          row 58 (92 below 1280).
dice('premessa: comandi su due righe sotto i 1536 px, riga della ricerca a capo sotto i 1280', [true, true],
    [app.includes('lg:grid lg:grid-cols-2 2xl:flex 2xl:flex-row'), app.includes('basis-full xl:basis-auto')]);
const inizioFoto = (W) => 25 + 88 + (W >= 1536 ? 225 : 321) + (W >= 1280 ? 58 : 92);
const fascia = (s, W, H) => {
    const c = classi(s.disegna());
    const p = px(c, 'p'), massimo = Number((/^max-h-\[(\d+)vh\]$/.exec(c.find(x => x.startsWith('max-h-')) || '') || [])[1]) / 100 * H;
    // ITALIANO: aperto, col suo massimo (progetto con tanti tag); ridotto, col titolo su due righe.
    // ENGLISH: open, at its maximum (project with many tags); reduced, with the title on two rows.
    const alto = s.bulkPanelRidotto ? 2 + 2 * p + 35 : massimo;
    const largo = Math.min(0.95 * (W - 50), LARGO[c.find(x => x in LARGO)]);
    return { sopra: Math.max(0, Math.round(H - 25 - px(c, 'bottom') - alto - inizioFoto(W))), lato: Math.round((W - largo) / 2 - 49), sotto: px(c, 'bottom') + alto };
};

console.log('\n--- appena scelta la prima foto, finestre basse ---');
for (const [nome, W, H] of [['1920x1080 al 150%', 1280, 641], ['1366x768', 1366, 689], ['finestra di partenza 1280x800', 1264, 761], ['1920x1080 al 125%', 1536, 785]]) {
    const s = creaStato(W, H, inizioFoto(W));
    s.apri();
    const f = fascia(s, W, H);
    console.log(`    ${nome}, pagina ${W}x${H}: ${f.sopra} px di foto liberi sopra il pannello, ${f.lato} per lato`);
    dice(`${nome}: almeno 60 px di foto liberi sopra il pannello`, true, f.sopra >= 60);
    dice(`${nome}: almeno 300 px di foto liberi da ogni lato`, true, f.lato >= 300);
}

console.log('\n--- finestre alte: aperto come sempre ---');
for (const [W, H] of [[1920, 1001], [1600, 1000], [2560, 1361]]) {
    const s = creaStato(W, H, inizioFoto(W));
    s.apri();
    const c = classi(s.disegna());
    dice(`pagina ${W}x${H}: pannello intero, stesse misure di prima`, [false, true], [tutti(s.disegna()).some(x => x.nascosto), ['bottom-6', 'max-w-6xl', 'p-4', 'max-h-[46vh]'].every(x => c.includes(x))]);
    dice(`pagina ${W}x${H}: il pulsante per ridurlo c'e'`, translations.it.bulkPanelReduce || 'manca il testo', pulsante(s)?.e.props.title);
}

console.log('\n--- ridurre e riaprire ---');
{
    const s = creaStato(1280, 641, inizioFoto(1280));
    s.apri();
    const caselle = () => tutti(s.disegna()).filter(x => x.e.type === 'input');
    const ridotto = caselle();
    dice('ridotto: le caselle restano nella pagina, nascoste', [2, true], [ridotto.length, ridotto.every(x => x.nascosto)]);
    const visibili = tutti(s.disegna()).filter(x => x.e.type === 'button' && !x.nascosto);
    dice('ridotto: si vedono solo «Apri» e la X; Conferma ed Elimina no (l\'avviso delle foto nascoste torna con loro)', 2, visibili.length);
    dice('ridotto: il titolo col numero di foto si vede', true, tutti(s.disegna()).some(x => x.e.type === 'h3' && !x.nascosto && testo(x.e).includes('2')));
    dice('ridotto: il pulsante dice anche a parole cosa fa, e quanti tag sono pronti', [true, true],
        [Boolean(translations.it.bulkPanelOpen) && testo(pulsante(s)?.e || '').includes(translations.it.bulkPanelOpen), testo(pulsante(s)?.e || '').includes('1')]);
    s.chiamate.length = 0;
    pulsante(s)?.e.props.onClick();
    dice('riaperto: tutto visibile', [false, 2], [tutti(s.disegna()).some(x => x.nascosto), caselle().length]);
    dice('riaperto: le caselle sono le stesse di prima (React non le rifa\', il testo scritto resta)', ridotto.map(x => x.strada), caselle().map(x => x.strada));
    pulsante(s)?.e.props.onClick();
    dice('ridotto di nuovo', true, s.bulkPanelRidotto);
    dice('scelta e tag preparati intatti, nient\'altro toccato', [['a', 'b'], ['nuovo'], ['setBulkPanelRidotto', 'setBulkPanelRidotto']], [s.selectedForBulk, s.stagedBulkTags, s.chiamate]);
}

console.log('\n--- le ultime schede si scorrono sopra il pannello ---');
{
    // ITALIANO: spazio sotto le schede = quello della griglia piu' i 24 px del riquadro che scorre.
    // ENGLISH: space below the cards = the grid's own plus the 24 px of the scrolling box.
    const m = /className=\{`grid gap-4 [^`]*\$\{([^}]*pb-[^}]*)\}`\}/.exec(app);
    dice('premessa: la classe dello spazio sotto le schede c\'e\'', true, Boolean(m));
    const spazio = (scelte, ridotto) => new Function('selectedForBulk', 'bulkPanelRidotto', 'return ' + m[1])(scelte, ridotto);
    dice('nessuna scelta / pannello aperto: come prima', ['pb-2', 'pb-[52vh]'], [spazio([], false), spazio(['a'], false)]);
    dice('nessuna scelta, l\'ultima volta era ridotto', 'pb-2', spazio([], true));
    const s = creaStato(1280, 641, inizioFoto(1280)); s.bulkPanelRidotto = true;
    dice('ridotto: lo spazio basta', true, (px([spazio(['a'], true)], 'pb') ?? 0) + 24 > fascia(s, 1280, 641).sotto);
}

console.log('\n--- la scelta e\' agganciata bene ---');
dice('il riquadro misurato e\' quello delle foto', true, /<div ref=\{zonaFotoRef\} className="flex-1 flex flex-row overflow-hidden relative">/.test(app));
dice('si decide quando comincia una scelta, non a ogni foto aggiunta', true, /\}, \[sceltaInBlocco\]\);/.test(app) && app.includes('const sceltaInBlocco = selectedForBulk.length > 0;'));

console.log('\n--- nove lingue ---');
for (const c of ['it', 'en', 'fr', 'es', 'de', 'zh', 'ja', 'pt', 'ru']) {
    const L = translations[c];
    dice(`[${c}] i due testi ci sono e sono diversi`, true, Boolean(L.bulkPanelOpen && L.bulkPanelReduce) && L.bulkPanelOpen !== L.bulkPanelReduce);
}
process.exit(esito());

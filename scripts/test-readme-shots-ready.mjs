/*
 * ITALIANO: prima di cinque scatti (06 statistiche, 12 tag del progetto, 13 foto intere, 15 trigger, 20 Claude)
 *   scripts/make-readme-shots.mjs deve controllare che la schermata promessa ci sia davvero, e fermarsi
 *   con un errore se non c'e'. Prima il risultato dei clic si ignorava: nel README erano finiti le
 *   statistiche con i grafici vuoti, i "tag del progetto" senza il pannello, "Original" con acceso
 *   "Square" e la terza trigger non confermata. Qui si esegue il codice vero (i controlli della pagina
 *   con un documento finto, e shot() con una finestra finta): non si avvia niente. Il contenuto delle
 *   immagini non lo giudica nessuna prova: vanno guardate.
 * ENGLISH: before five shots (06 statistics, 12 project tags, 13 whole photos, 15 trigger words, 20 Claude)
 *   scripts/make-readme-shots.mjs must check that the promised screen is really there, and stop with an
 *   error when it is not. The result of the clicks used to be ignored: the README ended up with empty
 *   charts in the statistics, "project tags" without the panel, "Original" with "Square" lit and the
 *   third trigger word not confirmed. The real code runs here (the page checks on a fake document, and
 *   shot() on a fake window): nothing is started. No test judges what the images show: look at them.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(ROOT, 'scripts', 'make-readme-shots.mjs'), 'utf8').replace(/\r\n/g, '\n');
const app = fs.readFileSync(path.join(ROOT, 'src', 'App.tsx'), 'utf8');
const testi = fs.readFileSync(path.join(ROOT, 'src', 'constants.ts'), 'utf8');

let falliti = 0;
const dice = (nome, ok) => { console.log((ok ? 'OK  ' : 'NO  ') + nome); if (!ok) falliti++; };

// ---------------------------------------------------------------- shot() vero, finestra finta / real shot(), fake window
const pezzo = (da, a) => { const i = src.indexOf(da); const j = src.indexOf(a, i); return i < 0 || j < 0 ? '' : src.slice(i, j + a.length); };
const codiceShot = pezzo('const shot = async (name) => {', '\n    };');
dice('trovo shot() nello script', codiceShot !== '');
// rispostePagina: cosa manca, a ogni lettura (l'ultima si ripete) / what is missing, at each reading (the last repeats)
async function scatta(name, rispostePagina, only = []) {
    const diario = [];
    let letture = 0;
    const wc = {
        invalidate: () => diario.push('ridisegno'),
        capturePage: async () => { diario.push('foto'); return { toPNG: () => 'png' + diario.length, getSize: () => ({ width: 1, height: 1 }) }; },
    };
    const run = async (js) => {
        diario.push('controllo');
        return new Function('window', 'return ' + js)({ __shot: { manca: new Proxy({}, {
            get: (_, k) => k === name ? () => rispostePagina[Math.min(letture++, rispostePagina.length - 1)] : undefined,
        }) } });
    };
    const f = new Function('ONLY', 'sleep', 'censuraIndirizzo', 'wc', 'run', 'path', 'fs', 'OUT_DIR', 'ROOT', 'console', codiceShot + '\nreturn shot;')(
        only, async () => { }, async () => 0, wc, run, path, { writeFileSync: () => diario.push('scritto') }, ROOT, ROOT, { log() { } });
    let errore = '';
    try { await f(name); } catch (e) { errore = e.message; }
    return { diario, errore };
}
for (const nome of ['06-statistics', '12-project-tags', '13-original-view', '15-trigger-words', '20-claude-desktop']) {
    dice(`lo script fa lo scatto ${nome}`, src.includes(`await shot('${nome}')`));
    const rotta = await scatta(nome, ['manca il pannello']);
    dice(`${nome}: se la schermata non e' pronta si ferma con un errore che dice cosa manca`,
        rotta.errore.includes(nome) && rotta.errore.includes('manca il pannello'));
    dice(`${nome}: in quel caso l'immagine non viene scritta`, !rotta.diario.includes('scritto'));
    const lenta = await scatta(nome, ['non ancora', 'non ancora', '']);
    dice(`${nome}: una schermata lenta viene aspettata`, lenta.errore === '' && lenta.diario.includes('scritto'));
    // contro il fotogramma vecchio: dopo l'ultimo controllo ridisegno, una foto scartata, poi quella buona
    // against the stale frame: after the last check a redraw, one capture thrown away, then the good one
    dice(`${nome}: dopo il controllo ridisegna e scarta la prima foto`,
        lenta.diario.slice(lenta.diario.lastIndexOf('controllo') + 1).join() === 'ridisegno,foto,foto,scritto');
}
const altro = await scatta('01-gallery', ['']);
dice('uno scatto senza controlli si fa come prima', altro.errore === '' && altro.diario.slice(-4).join() === 'ridisegno,foto,foto,scritto');
const saltato = await scatta('06-statistics', ['manca'], ['01']);
dice('con --only 01 lo scatto 06 non viene controllato (e non ferma lo script)', saltato.errore === '' && saltato.diario.length === 0);

// ---------------------------------------------------------------- controlli veri, documento finto / real checks, fake document
const iH = src.indexOf('const HELPERS = `');
const jH = src.indexOf('\ntrue`;', iH);
const parole = pezzo('const PAROLE_TRIGGER = [', '];');
dice('trovo gli aiuti della pagina', iH > 0 && jH > iH);
const helpers = new Function(parole + '\nreturn ' + src.slice(iH + 'const HELPERS = '.length, jH + '\ntrue`'.length) + ';')();

const PIENO = 'oklch(0.373 0.034 259.733)', VUOTO = 'rgba(0, 0, 0, 0)';
// un elemento finto: riquadro, opacita', sfondo, testo e figli per selettore
// a fake element: box, opacity, background, text and children by selector
const el = ({ testo = '', w = 100, h = 20, x = 0, scala = 1, opacita = 1, sfondo = VUOTO, padre = null, trova = {}, valore, vicino = {} } = {}) => ({
    innerText: testo, textContent: testo, value: valore, offsetWidth: w, parentElement: padre, opacita, sfondo,
    getAttribute: () => null,
    getBoundingClientRect: () => ({ left: x, right: x + w * scala, top: 0, bottom: h * scala, width: w * scala, height: h * scala }),
    querySelectorAll: (s) => trova[s] || [], querySelector: (s) => (trova[s] || [])[0] || null,
    closest: (s) => vicino[s] || null, contains(e) { return e === this; }, elementFromPoint: () => (trova.inCima || [])[0] || null,
    get firstElementChild() { return (trova.primo || [])[0] || null; },
});
const manca = (scatto, pagina) => {
    const w = {};
    new Function('window', 'document', 'getComputedStyle', 'innerWidth', 'innerHeight', helpers)(
        w, el({ trova: pagina }), (e) => ({ opacity: String(e.opacita), backgroundColor: e.sfondo, position: 'static' }), 1600, 1000);
    const f = w.__shot.manca && w.__shot.manca[scatto];
    return f ? f() : null;
};
const buona = (nome, scatto, pagina) => dice(`${scatto}: ${nome} va bene`, manca(scatto, pagina) === '');
const rotta = (nome, scatto, pagina) => { const m = manca(scatto, pagina); dice(`${scatto}: ${nome} viene fermata`, typeof m === 'string' && m !== ''); };
const n = (quanti, dati) => Array.from({ length: quanti }, () => el(dati));

// 06. torta e barre disegnate, animazioni finite; sui grafici veri di Recharts: test-readme-shots-charts.mjs
// pie and bars drawn, animations finished; on the real Recharts charts: test-readme-shots-charts.mjs
const grafici = (spicchi, scritte, barre, vere) => ({
    '.recharts-pie-sector path': spicchi, '.recharts-wrapper:has(.recharts-pie) text': scritte,
    '.recharts-bar-rectangle': barre, '.recharts-bar-rectangle path': vere,
});
buona('torta e barre disegnate', '06-statistics', grafici(n(5), n(5), n(10), n(10)));
rotta('la finestra non aperta', '06-statistics', {});
rotta('i grafici vuoti (animazione ferma all\'inizio, come nel README)', '06-statistics', grafici([], [], n(10), []));
rotta('la torta a meta\' animazione (le scritte arrivano alla fine)', '06-statistics', grafici(n(5), [], n(10), n(10)));
rotta('le barre di larghezza zero', '06-statistics', grafici(n(5), n(5), n(10), n(10, { w: 0 })));
rotta('la torta vuota con le barre a posto', '06-statistics', grafici([], n(5), n(10), n(10)));
rotta('la finestra ancora trasparente', '06-statistics', grafici(n(5, { padre: el({ opacita: 0 }) }), n(5), n(10), n(10)));

// 12. il pannello aperto, visibile e con i tag / the panel open, visible and with tags
const pannello = ({ opacita = 1, x = 1216, tag = 12, titolo = 'Generic Project Tags' } = {}) => {
    const velo = el({ w: 1600, h: 1000, opacita });
    const foglio = el({ w: 384, h: 1000, x, padre: velo, trova: { 'span.rounded-full': n(tag) } });
    const fuori = el({ w: 1600, h: 1000, opacita, trova: { primo: [foglio], 'span.rounded-full': n(tag) } });
    return { h2: [el({ testo: titolo, vicino: { '.fixed': fuori } })] };
};
buona('il pannello aperto con i tag', '12-project-tags', pannello());
rotta('la sola galleria (come nel README)', '12-project-tags', { h2: [] });
rotta('un altro pannello', '12-project-tags', pannello({ titolo: 'Project statistics' }));
rotta('il pannello ancora trasparente', '12-project-tags', pannello({ opacita: 0 }));
rotta('il pannello che sta ancora entrando da destra', '12-project-tags', pannello({ x: 1232 }));
rotta('il pannello senza tag', '12-project-tags', pannello({ tag: 0 }));

// 13. "Original" acceso e "Square" spento / "Original" lit and "Square" off
const viste = (originale, quadrata) => ({ button: [el({ testo: ' Square', sfondo: quadrata }), el({ testo: ' Original', sfondo: originale })] });
buona('"Original" acceso', '13-original-view', viste(PIENO, VUOTO));
rotta('"Square" ancora acceso (come nel README)', '13-original-view', viste(VUOTO, PIENO));
rotta('il cambio di colore a meta\'', '13-original-view', viste('oklab(0.4 0 0 / 0.5)', 'oklab(0.4 0 0 / 0.5)'));
rotta('la barra senza pulsanti', '13-original-view', { button: [] });

// 15. tre trigger confermate nel riquadro e su ogni foto / three trigger words confirmed in the box and on every photo
const TRE = ['sisu_ratld', 'masterpiece', 'best quality'];
const pillole = (nomi, dati) => ({ 'span[title]': nomi.map((testo) => el({ testo, ...dati })) });
const trigger = ({ scritto = '', nel = TRE, su = TRE, dati = {} } = {}) => ({
    'input[placeholder*="Trigger"]': [el({ valore: scritto, padre: el({ trova: pillole(nel, dati) }) })],
    'div.grid > div': [
        el({ trova: { ...pillole([...TRE, 'dragon']), 'input[data-tag-input]': [el()] } }),
        el({ trova: { ...pillole([...su, 'smile']), 'input[data-tag-input]': [el()] } }),
        el(), // un riquadro di un'altra griglia, senza casella dei tag / a box of another grid, with no tag field
    ],
});
buona('tre trigger nel riquadro e sulle foto', '15-trigger-words', trigger());
rotta('la terza ancora testo nel riquadro (come nel README)', '15-trigger-words', trigger({ scritto: 'best quality', nel: TRE.slice(0, 2), su: TRE.slice(0, 2) }));
rotta('la terza persa', '15-trigger-words', trigger({ nel: TRE.slice(0, 2) }));
rotta('una foto senza la terza', '15-trigger-words', trigger({ su: TRE.slice(0, 2) }));
rotta('la pillola a meta\' dell\'ingrandimento', '15-trigger-words', trigger({ dati: { scala: 0.3 } }));
rotta('la galleria vuota', '15-trigger-words', { ...trigger(), 'div.grid > div': [] });

// 20. la guida aperta e niente davanti, e una finestra nuova dopo lo scatto 19 (che lascia tag non salvati)
// the guide open with nothing in front, and a new window after shot 19 (which leaves unsaved tags)
const salva = el(), guida = (inCima) => ({ '[data-mcp-salva-estensione]': [salva], inCima: [inCima] });
buona('la guida aperta', '20-claude-desktop', guida(salva));
rotta('la guida non aperta', '20-claude-desktop', {});
rotta('la guida coperta da "Close the program?"', '20-claude-desktop', guida(el()));
dice('20-claude-desktop: parte da una finestra nuova', /if \(vuole\('20'\)\) \{\n(\s*\/\/.*\n)*\s*await apriFinestra\(true\);\n\s*await daCapo\(\);/.test(src));
dice('il pulsante cercato esiste nel programma', /data-mcp-salva-estensione/.test(app));

// ---------------------------------------------------------------- i nomi cercati sono quelli del programma / the names looked for are the program's own
const en = testi.slice(testi.search(/^ {4}en: \{/m), testi.search(/^ {4}fr: \{/m));
dice('in inglese il pannello si chiama "Generic Project Tags"', /projectTagManager: "Generic Project Tags"/.test(en) && /<h2[^\n]*\{t\.projectTagManager\}<\/h2>/.test(app));
dice('in inglese i pulsanti si chiamano "Square" e "Original"', /\bsquare: "Square"/.test(en) && /\boriginal: "Original"/.test(en));
dice('in inglese il riquadro delle trigger contiene "Trigger"', /globalTriggersPlaceholder: "[^"]*Trigger/.test(en));
const recharts = (f) => fs.readFileSync(path.join(ROOT, 'node_modules', 'recharts', 'es6', ...f.split('/')), 'utf8');
dice('Recharts usa ancora le classi cercate', /"recharts-pie-sector"/.test(recharts('polar/Pie.js')) && /'recharts-pie'/.test(recharts('polar/Pie.js')) && /'recharts-wrapper'/.test(recharts('chart/RechartsWrapper.js')) && /"recharts-bar-rectangle"/.test(recharts('cartesian/Bar.js')));

if (falliti) { console.log(`\nFALLITO: ${falliti} controlli`); process.exit(1); }
console.log('\nTUTTO OK');

/* ITALIANO: PROVA DEL RISCONTRO SUI PULSANTI DI COPIA MCP (2.0.4)
   Chi usava il programma non si accorgeva che la copia era riuscita: l'avviso «Copiato negli appunti.»
   esce in basso a destra, lontano dal pulsante. Prima di tutto si controlla che quell'avviso NON resti
   coperto: e' a z 9999, fuori dal contenitore della finestra (z 10, dove stanno Impostazioni e
   finestrella MCP) e sopra la finestra «Collega Claude Desktop» (z 450). Poi il riscontro sul pulsante
   premuto: per 2 secondi verde con la spunta e «Copiato!», rosso con il motivo se la copia fallisce
   (niente da copiare, appunti bloccati, altro).
   Il riscontro si prova DAVVERO, non leggendo il sorgente: il codice vero di src/utils/riscontroCopia.ts
   (copia, tempo, stato del pulsante) con appunti finti, e le funzioni vere di App.tsx che disegnano i
   pulsanti (copiaMcp, coloreCopia, testoCopia, motivoCopiaFallita), compilate ed eseguite con React
   vero (react-dom/server) e degli hook finti. Se il riscontro viene spento o rotto, qui o in App.tsx,
   la prova fallisce. Del sorgente si legge solo che ogni pulsante usi quelle funzioni con la sua chiave.
   Uso:  node scripts/test-mcp-copy-feedback.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE FEEDBACK ON THE MCP COPY BUTTONS (2.0.4)
   Whoever used the program did not notice that the copy had worked: the "Copied to the clipboard."
   notice shows at the bottom right, far from the button. First it is checked that the notice is NOT
   covered: it is at z 9999, outside the window's container (z 10, where Settings and the MCP window
   live) and above the "Connect Claude Desktop" window (z 450). Then the feedback on the pressed button:
   for 2 seconds green with the tick and "Copied!", red with the reason if the copy fails (nothing to
   copy, clipboard blocked, other).
   The feedback is tested FOR REAL, not by reading the source: the real code of
   src/utils/riscontroCopia.ts (copy, time, button state) with a fake clipboard, and App.tsx's real
   functions drawing the buttons (copiaMcp, coloreCopia, testoCopia, motivoCopiaFallita), compiled and
   run with real React (react-dom/server) and fake hooks. If the feedback is switched off or broken,
   here or in App.tsx, the test fails. From the source it only reads that every button uses those
   functions with its own key.
   Usage:  node scripts/test-mcp-copy-feedback.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const leggi = (f) => fs.readFileSync(path.join(radice, f), 'utf8').replace(/\r\n/g, '\n');
const aspetta = (ms) => new Promise((ok) => setTimeout(ok, ms));
const caricaTs = async (file) => {
    const uscita = await esbuild.build({ entryPoints: [path.join(radice, file)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent' });
    return import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));
};
let codiceUscita = 1;

try {
    console.log('\n--- l\'avviso «Copiato negli appunti.» non resta coperto ---');
    const app = leggi('src/App.tsx');
    const ui = leggi('src/components/ui.tsx');
    const zToast = Number((ui.match(/export const Toast[\s\S]*?className=\{`fixed [^`]*bottom-8 right-8[^`]*z-\[(\d+)\]/) || [])[1]);
    const zAiuto = Number((app.match(/ref=\{aiutoRef\}[\s\S]{0,400}?fixed inset-0 z-\[(\d+)\]/) || [])[1]);
    const posToast = app.indexOf('{toast.show && <Toast');
    const posContenitore = app.indexOf('<div className="relative z-10 w-full p-4 md:p-6 mx-auto h-full">');
    dice('l\'avviso e\' sopra la finestra «Collega Claude Desktop» (z dell\'avviso > z della finestra)', true, zToast > zAiuto && zAiuto > 0);
    dice('l\'avviso sta fuori dal contenitore a z 10 di Impostazioni e finestrella MCP', true, posToast > 0 && posContenitore > posToast);

    console.log('\n--- la copia: riuscita, niente da copiare, appunti bloccati ---');
    const R = await caricaTs('src/utils/riscontroCopia.ts');
    const scritti = [];
    const buoni = { writeText: async (t) => { scritti.push(t); } };
    dice('riuscita: ok e il testo negli appunti', [{ ok: true }, ['abc']], [await R.copiaNegliAppunti('abc', buoni), scritti]);
    dice('niente da copiare (codice non ancora pronto): motivo "vuoto", appunti non toccati', [{ ok: false, motivo: 'vuoto' }, 1], [await R.copiaNegliAppunti('', buoni), scritti.length]);
    const bloccati = { writeText: async () => { throw Object.assign(new Error('Document is not focused.'), { name: 'NotAllowedError' }); } };
    dice('appunti bloccati (finestra non attiva, permesso negato): motivo "bloccato"', { ok: false, motivo: 'bloccato' }, await R.copiaNegliAppunti('abc', bloccati));
    const rotti = { writeText: async () => { throw new Error('boh'); } };
    dice('altro guasto: motivo "altro"', { ok: false, motivo: 'altro' }, await R.copiaNegliAppunti('abc', rotti));
    dice('appunti che non esistono: motivo "altro", senza eccezioni', { ok: false, motivo: 'altro' }, await R.copiaNegliAppunti('abc', undefined));

    console.log('\n--- il riscontro dura 2 secondi, e una nuova copia lo rinnova ---');
    dice('la durata di serie e\' 2 secondi', 2000, R.DURATA_RISCONTRO_MS);
    const visti = [];
    const riscontro = R.creaRiscontroCopia((r) => visti.push(r && { chiave: r.chiave, ok: r.esito.ok }), 120);
    riscontro.segna('codice', { ok: true });
    dice('subito: il pulsante premuto mostra la riuscita', [{ chiave: 'codice', ok: true }], visti);
    await aspetta(70);
    riscontro.segna('cursor', { ok: false, motivo: 'bloccato' });
    await aspetta(80);
    dice('un\'altra copia prima della fine: passa al nuovo pulsante e il tempo riparte (nessuno spegnimento a meta\')', [{ chiave: 'codice', ok: true }, { chiave: 'cursor', ok: false }], visti);
    await aspetta(120);
    dice('finito il tempo il pulsante torna normale', [{ chiave: 'codice', ok: true }, { chiave: 'cursor', ok: false }, null], visti);
    riscontro.segna('voce', { ok: true });
    riscontro.ferma();
    await aspetta(160);
    dice('ferma (pagina chiusa): nessun aggiornamento dopo', 4, visti.length);

    console.log('\n--- lo stato del pulsante (statoPulsanteCopia) ---');
    const stato = R.statoPulsanteCopia || (() => ({ aspetto: 'manca', classi: 'manca', esito: null }));
    dice('nessun riscontro: pulsante normale, nessun colore', { aspetto: 'normale', classi: '', esito: null }, stato(null, 'cursor'));
    dice('riscontro di un altro pulsante: questo resta normale', { aspetto: 'normale', classi: '', esito: null }, stato({ chiave: 'codice', esito: { ok: true }, id: 1 }, 'cursor'));
    const riuscito = stato({ chiave: 'cursor', esito: { ok: true }, id: 2 }, 'cursor');
    dice('riuscita sul pulsante premuto: verde', ['riuscita', true, { ok: true }], [riuscito.aspetto, /!bg-emerald-600/.test(riuscito.classi), riuscito.esito]);
    const fallito = stato({ chiave: 'cursor', esito: { ok: false, motivo: 'bloccato' }, id: 3 }, 'cursor');
    dice('fallita sul pulsante premuto: rosso, con l\'esito per il motivo', ['fallita', true, { ok: false, motivo: 'bloccato' }], [fallito.aspetto, /!bg-red-600/.test(fallito.classi), fallito.esito]);
    dice('i colori vincono su quelli del pulsante (!) e si attaccano con uno spazio', true,
        Object.values(R.CLASSI_RISCONTRO || {}).filter(Boolean).every((c) => c.startsWith(' ') && c.trim().split(/\s+/).every((k) => k.startsWith('!'))));

    console.log('\n--- i testi in nove lingue, e il motivo nella lingua giusta ---');
    const { translations } = await caricaTs('src/constants.ts');
    const CHIAVI = ['mcpCopiedShort', 'mcpNotCopiedShort', 'mcpCopyEmpty', 'mcpCopyDenied', 'mcpCopyFailed', 'mcpCopied'];
    const motivo = R.testoMotivoCopia || (() => 'manca');
    for (const l of ['it', 'en', 'fr', 'es', 'de', 'zh', 'ja', 'pt', 'ru']) {
        const tr = translations[l] || {};
        dice(`[${l}] tutti i testi del riscontro ci sono, senza formattazione`, [], CHIAVI.filter((k) => !String(tr[k] || '').trim() || /\*\*|`|\]\(/.test(tr[k])));
        dice(`[${l}] «Copiato!» e' breve (sta nel pulsante)`, true, String(tr.mcpCopiedShort || 'x'.repeat(99)).length <= 16 && String(tr.mcpNotCopiedShort || 'x'.repeat(99)).length <= 18);
        if (l === 'zh' || l === 'ja') dice(`[${l}] nessuno spazio dopo il punto fermo`, [], CHIAVI.filter((k) => /。 /.test(tr[k] || '')));
        dice(`[${l}] il motivo si sceglie dal tipo di guasto`, ['', tr.mcpCopyEmpty, tr.mcpCopyDenied, tr.mcpCopyFailed],
            [motivo({ ok: true }, tr), motivo({ ok: false, motivo: 'vuoto' }, tr), motivo({ ok: false, motivo: 'bloccato' }, tr), motivo({ ok: false, motivo: 'altro' }, tr)]);
    }

    console.log('\n--- App.tsx: le funzioni vere che disegnano i pulsanti, eseguite ---');
    // ITALIANO: il pezzo di App.tsx dei pulsanti di copia, compilato com'e' e fatto girare come un
    //           componente: gli hook finti tengono lo stato fra un «disegno» e l'altro, React e
    //           react-dom/server sono veri, il tempo del riscontro e' accorciato a 150 ms.
    // ENGLISH: App.tsx's piece for the copy buttons, compiled as it is and run like a component: the
    //          fake hooks keep the state between one "draw" and the next, React and react-dom/server
    //          are real, the feedback time is shortened to 150 ms.
    const inizio = app.indexOf('    type ChiaveCopiaMcp = ');
    const fine = app.indexOf('    const indirizzoMcp = ');
    dice('il pezzo dei pulsanti di copia si trova in App.tsx', true, inizio > 0 && fine > inizio);
    const { code: pezzo } = await esbuild.transform(app.slice(inizio, fine), { loader: 'tsx', jsx: 'transform', jsxFactory: 'React.createElement', jsxFragment: 'React.Fragment' });
    const tr = translations.it;
    const avvisi = [];
    let appunti = buoni;
    const icona = (nome) => (props) => React.createElement('i', { 'data-icona': nome, 'data-misura': props.size });
    const stati = [];
    const rif = [];
    let nStato = 0;
    let nRif = 0;
    const useState = (iniziale) => {
        const k = nStato++;
        if (!(k in stati)) stati[k] = iniziale;
        return [stati[k], (v) => { stati[k] = typeof v === 'function' ? v(stati[k]) : v; }];
    };
    const useRef = (iniziale) => {
        const k = nRif++;
        if (!(k in rif)) rif[k] = { current: iniziale };
        return rif[k];
    };
    const componente = new Function('React', 'useState', 'useRef', 'useEffect', 'copiaNegliAppunti', 'creaRiscontroCopia', 'statoPulsanteCopia', 'testoMotivoCopia', 't', 'showNotification', 'Check', 'AlertTriangle',
        pezzo + '\nreturn { copiaMcp, coloreCopia, testoCopia, motivoCopiaFallita: typeof motivoCopiaFallita === "function" ? motivoCopiaFallita : () => "manca" };');
    const disegna = () => {
        nStato = 0;
        nRif = 0;
        return componente(React, useState, useRef, () => {}, (testo) => R.copiaNegliAppunti(testo, appunti), (aggiorna) => R.creaRiscontroCopia(aggiorna, 150),
            R.statoPulsanteCopia, R.testoMotivoCopia, tr, (testo, tipo) => avvisi.push([tipo, testo]), icona('spunta'), icona('attenzione'));
    };
    const html = (nodo) => renderToStaticMarkup(React.createElement(React.Fragment, null, nodo));
    // ITALIANO: i testi nel disegno sono con le entita' HTML (l'apostrofo diventa &#x27;).
    // ENGLISH: the texts in the markup carry HTML entities (the apostrophe becomes &#x27;).
    const inHtml = (testo) => renderToStaticMarkup(React.createElement(React.Fragment, null, testo));
    const ICONA_COPIA = React.createElement('i', { 'data-icona': 'copia' });
    let f = disegna();
    dice('prima della copia: nessun colore, il testo e l\'icona di sempre', ['', true, true],
        [f.coloreCopia('cursor'), html(f.testoCopia('cursor', ICONA_COPIA, 'Copia per Cursor')).includes('Copia per Cursor'), html(f.testoCopia('cursor', ICONA_COPIA, 'x')).includes('data-icona="copia"')]);
    await f.copiaMcp('configurazione', 'cursor');
    f = disegna();
    const dopo = html(f.testoCopia('cursor', ICONA_COPIA, 'Copia per Cursor'));
    dice('copia riuscita: il pulsante premuto diventa verde', true, /!bg-emerald-600/.test(f.coloreCopia('cursor')));
    dice('...con la spunta e «Copiato!» al posto del testo', [true, true, false], [dopo.includes('data-icona="spunta"'), dopo.includes(inHtml(tr.mcpCopiedShort)), dopo.includes('Copia per Cursor')]);
    dice('...chi legge lo schermo lo sente (aria-live)', true, /aria-live="polite"/.test(dopo));
    dice('...gli altri pulsanti restano come sono', ['', ''], [f.coloreCopia('desktop'), f.coloreCopia('codice')]);
    dice('...il testo e\' negli appunti e l\'avviso in basso a destra c\'e\' ancora', [true, ['success', tr.mcpCopied]], [scritti.includes('configurazione'), avvisi.at(-1)]);
    appunti = bloccati;
    await f.copiaMcp('codice-segreto', 'codice');
    f = disegna();
    const codiceFallito = html(f.testoCopia('codice', React.createElement('i', { 'data-icona': 'copia' }), '', true));
    dice('copia del codice bloccata: il pulsantino diventa rosso', true, /!bg-red-600/.test(f.coloreCopia('codice')));
    dice('...con il segno di attenzione e la parola breve', [true, true], [codiceFallito.includes('data-icona="attenzione"'), codiceFallito.includes(inHtml(tr.mcpNotCopiedShort))]);
    dice('...e il motivo sotto la riga (appunti bloccati)', tr.mcpCopyDenied, f.motivoCopiaFallita('codice'));
    dice('...l\'avviso in basso a destra dice il motivo', ['error', tr.mcpCopyDenied], avvisi.at(-1));
    dice('...il pulsante di prima torna normale (il riscontro e\' passato al codice)', '', f.coloreCopia('cursor'));
    dice('...e nessun motivo sotto la riga per un pulsante non fallito', '', f.motivoCopiaFallita('cursor'));
    appunti = buoni;
    await f.copiaMcp('', 'voce');
    f = disegna();
    dice('niente da copiare: il pulsante dice il motivo per esteso', [true, true], [/!bg-red-600/.test(f.coloreCopia('voce')), html(f.testoCopia('voce', ICONA_COPIA, 'Copia la voce')).includes(inHtml(tr.mcpCopyEmpty))]);
    await aspetta(220);
    f = disegna();
    dice('finito il tempo il pulsante torna normale', ['', true], [f.coloreCopia('voce'), html(f.testoCopia('voce', ICONA_COPIA, 'Copia la voce')).includes('Copia la voce')]);

    console.log('\n--- i pulsanti di copia MCP usano quelle funzioni, ognuno con la sua chiave ---');
    const chiamate = [...app.matchAll(/copiaMcp\(([^\n]*?)\)\}/g)].map((m) => m[1]);
    dice('ci sono i pulsanti di copia MCP', true, chiamate.length >= 4);
    dice('ogni pulsante di copia MCP dice quale e\' (per il suo riscontro)', [], chiamate.filter((c) => !/, '(codice|codiceGuida|voce|claudeCode|desktop|cursor)'\)?$|, tipo\)?$/.test(c)));
    const guida = app.slice(app.indexOf('    const guidaClaude = () => ('), app.indexOf('    const datiMcp = () => ('));
    const dati = app.slice(app.indexOf('    const datiMcp = () => ('), app.indexOf('    // ITALIANO: la finestrella del semaforo MCP'));
    dice('guida: copia del codice con il suo riscontro', true, /onClick=\{\(\) => copiaMcp\(mcpStato\?\.codice \|\| '', 'codiceGuida'\)\} className=\{`\$\{pulsanteSchedaAi\} self-start\$\{coloreCopia\('codiceGuida'\)\}`\}>\s*\{testoCopia\('codiceGuida', <Copy size=\{11\} className="shrink-0"\/>, t\.mcpCopyToken\)\}/.test(guida));
    dice('guida: copia della voce per Claude Desktop con il suo riscontro', true, /data-mcp-copia-voce onClick=\{\(\) => copiaMcp\(voceMcpDesktop\(\), 'voce'\)\} className=\{`\$\{pulsanteSchedaAi\} self-start\$\{coloreCopia\('voce'\)\}`\}>\s*\{testoCopia\('voce', <Copy size=\{11\} className="shrink-0"\/>, t\.mcpClaudeManCopy\)\}/.test(guida));
    dice('Impostazioni e finestrella: Claude Code, Claude Desktop, Cursor con il loro riscontro', true, /onClick=\{\(\) => copiaMcp\(configMcp\(tipo\), tipo\)\}\s*className=\{`\$\{pulsanteSchedaAi\} !justify-start text-left\$\{coloreCopia\(tipo\)\}`\}>\s*\{testoCopia\(tipo, <Copy size=\{11\} className="shrink-0"\/>,/.test(dati));
    dice('Impostazioni e finestrella: il pulsantino del codice con il suo riscontro (forma breve)', true,
        /onClick=\{\(\) => copiaMcp\(mcpStato\.codice, 'codice'\)\}[^\n]*\n[^\n]*\$\{coloreCopia\('codice'\)\}`\}>\s*\{testoCopia\('codice', <Copy size=\{12\}\/>, '', true\)\}\s*<\/button>/.test(dati));
    dice('...e se la copia del codice fallisce il motivo si legge sotto la riga', true,
        /\{motivoCopiaFallita\('codice'\) && \(\s*<p data-mcp-copia-fallita[^>]*>\{motivoCopiaFallita\('codice'\)\}<\/p>/.test(dati));
    const funzioni = app.slice(inizio, fine);
    dice('niente piu\' navigator.clipboard diretto nei pulsanti MCP', false, /navigator\.clipboard/.test(funzioni));
    codiceUscita = esito();
} catch (e) {
    console.error(e);
    codiceUscita = 1;
}
process.exit(codiceUscita);

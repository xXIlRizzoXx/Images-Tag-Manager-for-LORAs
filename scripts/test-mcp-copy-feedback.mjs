/* ITALIANO: PROVA DEL RISCONTRO SUI PULSANTI DI COPIA MCP (2.0.4)
   Chi usa il programma non si accorgeva che la copia era riuscita: l'avviso «Copiato negli appunti.» esce in basso a
   destra, lontano dal pulsante. Prima di tutto si controlla che quell'avviso NON resti coperto: e' a
   z 9999, fuori dal contenitore della finestra (z 10, dove stanno Impostazioni e finestrella MCP) e
   sopra la finestra «Collega Claude Desktop» (z 450). Poi il riscontro sul pulsante premuto: per
   2 secondi verde con la spunta e «Copiato!», rosso con il motivo se la copia fallisce (niente da
   copiare, appunti bloccati, altro). Il codice vero (src/utils/riscontroCopia.ts) con appunti finti;
   App.tsx letto come testo per i pulsanti: codice, voce per Claude Desktop, Claude Code, Claude
   Desktop, Cursor, nelle Impostazioni, nella finestrella e nella guida.
   Uso:  node scripts/test-mcp-copy-feedback.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE FEEDBACK ON THE MCP COPY BUTTONS (2.0.4)
   The user did not notice that the copy had worked: the "Copied to the clipboard." notice shows at the
   bottom right, far from the button. First it is checked that the notice is NOT covered: it is at
   z 9999, outside the window's container (z 10, where Settings and the MCP window live) and above the
   "Connect Claude Desktop" window (z 450). Then the feedback on the pressed button: for 2 seconds
   green with the tick and "Copied!", red with the reason if the copy fails (nothing to copy,
   clipboard blocked, other). The real code (src/utils/riscontroCopia.ts) with a fake clipboard;
   App.tsx read as text for the buttons: token, Claude Desktop entry, Claude Code, Claude Desktop,
   Cursor, in Settings, in the small window and in the guide.
   Usage:  node scripts/test-mcp-copy-feedback.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const leggi = (f) => fs.readFileSync(path.join(radice, f), 'utf8').replace(/\r\n/g, '\n');
const aspetta = (ms) => new Promise((ok) => setTimeout(ok, ms));
let codiceUscita = 1;

try {
    console.log('\n--- l\'avviso «Copiato negli appunti.» non resta coperto ---');
    const app = leggi('src/App.tsx');
    const ui = leggi('src/components/ui.tsx');
    const zToast = Number((ui.match(/export const Toast[\s\S]*?className=\{`fixed bottom-8 right-8[^`]*z-\[(\d+)\]/) || [])[1]);
    const zAiuto = Number((app.match(/ref=\{aiutoRef\}[\s\S]{0,400}?fixed inset-0 z-\[(\d+)\]/) || [])[1]);
    const posToast = app.indexOf('{toast.show && <Toast');
    const posContenitore = app.indexOf('<div className="relative z-10 w-full p-4 md:p-6 mx-auto h-full">');
    dice('l\'avviso e\' sopra la finestra «Collega Claude Desktop» (z dell\'avviso > z della finestra)', true, zToast > zAiuto && zAiuto > 0);
    dice('l\'avviso sta fuori dal contenitore a z 10 di Impostazioni e finestrella MCP', true, posToast > 0 && posContenitore > posToast);
    dice('l\'avviso c\'e\' ancora dopo la copia (riuscita o no)', true,
        /const copiaMcp = async[\s\S]{0,600}showNotification\(t\.mcpCopied, 'success'\)[\s\S]{0,200}showNotification\(motivoCopia\(esito\), 'error'\)/.test(app));

    console.log('\n--- la copia: riuscita, niente da copiare, appunti bloccati ---');
    const uscita = await esbuild.build({ entryPoints: [path.join(radice, 'src/utils/riscontroCopia.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent' });
    const R = await import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));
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

    console.log('\n--- i pulsanti di copia MCP ---');
    const chiamate = [...app.matchAll(/copiaMcp\(([^\n]*?)\)\}/g)].map((m) => m[1]);
    dice('ogni pulsante di copia MCP dice quale e\' (per il suo riscontro)', [], chiamate.filter((c) => !/, '(codice|codiceGuida|voce|claudeCode|desktop|cursor)'\)?$|, tipo\)?$/.test(c)));
    const guida = app.slice(app.indexOf('    const guidaClaude = () => ('), app.indexOf('    const datiMcp = () => ('));
    const dati = app.slice(app.indexOf('    const datiMcp = () => ('), app.indexOf('    // ITALIANO: la finestrella del semaforo MCP'));
    dice('guida: copia del codice con il suo riscontro', true, /onClick=\{\(\) => copiaMcp\(mcpStato\?\.codice \|\| '', 'codiceGuida'\)\} className=\{`\$\{pulsanteSchedaAi\} self-start\$\{coloreCopia\('codiceGuida'\)\}`\}>\s*\{testoCopia\('codiceGuida', <Copy size=\{11\} className="shrink-0"\/>, t\.mcpCopyToken\)\}/.test(guida));
    dice('guida: copia della voce per Claude Desktop con il suo riscontro', true, /data-mcp-copia-voce onClick=\{\(\) => copiaMcp\(voceMcpDesktop\(\), 'voce'\)\} className=\{`\$\{pulsanteSchedaAi\} self-start\$\{coloreCopia\('voce'\)\}`\}>\s*\{testoCopia\('voce', <Copy size=\{11\} className="shrink-0"\/>, t\.mcpClaudeManCopy\)\}/.test(guida));
    dice('Impostazioni e finestrella: Claude Code, Claude Desktop, Cursor con il loro riscontro', true, /onClick=\{\(\) => copiaMcp\(configMcp\(tipo\), tipo\)\}\s*className=\{`\$\{pulsanteSchedaAi\} !justify-start text-left\$\{coloreCopia\(tipo\)\}`\}>\s*\{testoCopia\(tipo, <Copy size=\{11\} className="shrink-0"\/>,/.test(dati));
    dice('Impostazioni e finestrella: il pulsantino del codice diventa verde o rosso, con «Copiato!»', true,
        /onClick=\{\(\) => copiaMcp\(mcpStato\.codice, 'codice'\)\}[\s\S]{0,400}coloreCopia\('codice'\)[\s\S]{0,400}t\.mcpCopiedShort/.test(dati));
    dice('...e se la copia del codice fallisce il motivo si legge sotto la riga', true, /data-mcp-copia-fallita[^>]*>\{motivoCopia\(riscontroCopia\.esito\)\}/.test(dati));
    const funzioni = app.slice(app.indexOf('    type ChiaveCopiaMcp = '), app.indexOf('    const indirizzoMcp = '));
    dice('riuscita: verde con la spunta e «Copiato!»', true, /bg-emerald-600/.test(funzioni) && /<Check size=\{11\} className="shrink-0"\/>\{t\.mcpCopiedShort\}/.test(funzioni));
    dice('fallita: rosso con il motivo', true, /bg-red-600/.test(funzioni) && /<AlertTriangle size=\{11\} className="shrink-0"\/>\{motivoCopia\(r\.esito\)\}/.test(funzioni));
    dice('il motivo si sceglie dal tipo di guasto', true, /'vuoto' \? t\.mcpCopyEmpty : esito\.motivo === 'bloccato' \? t\.mcpCopyDenied : t\.mcpCopyFailed/.test(funzioni));
    dice('chi legge lo schermo sente il riscontro (aria-live)', true, /aria-live="polite"/.test(funzioni));
    dice('niente piu\' navigator.clipboard diretto nei pulsanti MCP', false, /navigator\.clipboard/.test(funzioni));

    console.log('\n--- i testi in nove lingue ---');
    const usc = await esbuild.build({ entryPoints: [path.join(radice, 'src/constants.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent' });
    const { translations } = await import('data:text/javascript;base64,' + Buffer.from(usc.outputFiles[0].text).toString('base64'));
    const CHIAVI = ['mcpCopiedShort', 'mcpNotCopiedShort', 'mcpCopyEmpty', 'mcpCopyDenied', 'mcpCopied', 'mcpCopyFailed'];
    for (const l of ['it', 'en', 'fr', 'es', 'de', 'zh', 'ja', 'pt', 'ru']) {
        const tr = translations[l] || {};
        dice(`[${l}] tutti i testi del riscontro ci sono, senza formattazione`, [], CHIAVI.filter((k) => !String(tr[k] || '').trim() || /\*\*|`|\]\(/.test(tr[k])));
        dice(`[${l}] «Copiato!» e' breve (sta nel pulsante)`, true, String(tr.mcpCopiedShort || 'x'.repeat(99)).length <= 16 && String(tr.mcpNotCopiedShort || 'x'.repeat(99)).length <= 18);
        if (l === 'zh' || l === 'ja') dice(`[${l}] nessuno spazio dopo il punto fermo`, [], CHIAVI.filter((k) => /。 /.test(tr[k] || '')));
    }
    codiceUscita = esito();
} catch (e) {
    console.error(e);
    codiceUscita = 1;
}
process.exit(codiceUscita);

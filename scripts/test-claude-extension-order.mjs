/* ITALIANO: PROVA DELL'ORDINE DELLE MODIFICHE NEL PONTE DELL'ESTENSIONE PER CLAUDE DESKTOP
   Un'AI puo' mandare piu' chiamate nello stesso turno senza aspettare la prima risposta: set_tags su una
   foto e subito dopo add_tags sulla stessa. Il ponte (electron/claude-bridge.cjs) apriva una richiesta
   HTTP per ognuna, tutte insieme: circa una volta su due arrivavano al programma al contrario, set_tags
   riscriveva sopra e il tag aggiunto si perdeva, mentre l'AI riceveva «changed: 1».
   Si controlla, con un programma finto che trattiene le risposte finche' lo dice la prova: una modifica
   parte solo quando la precedente ha avuto risposta, anche se e' andata male; una lettura aspetta le
   modifiche arrivate prima di lei, ma le letture vanno insieme e non fermano le modifiche; presentazione,
   ping, elenco e strumento di stato non aspettano nessuno; una chiamata annullata mentre e' in fila non
   parte piu'. Poi, col server vero e lo strumento vero, 40 coppie set_tags + add_tags.
   Uso:  node scripts/test-claude-extension-order.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE ORDER OF THE CHANGES IN THE CLAUDE DESKTOP EXTENSION'S BRIDGE
   An AI can send several calls in the same turn without waiting for the first answer: set_tags on a photo
   and right after add_tags on the same one. The bridge (electron/claude-bridge.cjs) opened one HTTP request
   for each, all at once: about one time in two they reached the program the other way round, set_tags wrote
   over and the added tag was lost, while the AI was told "changed: 1".
   Checked, with a fake program holding its answers until the test says so: a change leaves only when the
   previous one was answered, even if it failed; a read waits for the changes that came before it, but reads
   go together and do not hold the changes; introduction, ping, list and status tool wait for nobody; a call
   cancelled while in the queue never leaves. Then, with the real server and the real tool, 40 pairs of
   set_tags + add_tags.
   Usage:  node scripts/test-claude-extension-order.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';

const require = createRequire(import.meta.url);
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const CODICE = 'k'.repeat(32);
const cartella = fs.mkdtempSync(path.join(os.tmpdir(), 'itm-ordine-'));
const ponti = [];
const daChiudere = [];
let codiceUscita = 1;

const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
// ITALIANO: aspetta che una condizione diventi vera, o si arrende dopo 4 secondi.
// ENGLISH: waits for a condition to become true, or gives up after 4 seconds.
const finche = async (vale) => {
    for (let i = 0; i < 400 && !vale(); i++) await pausa(10);
    return vale();
};

const avviaPonte = (porta) => {
    const figlio = spawn(process.execPath, [path.join(radice, 'electron/claude-bridge.cjs')], {
        env: { ...process.env, ITM_URL: `http://127.0.0.1:${porta}/images-tag-manager`, ITM_TOKEN: CODICE, ITM_CHECK_MS: '100000' },
        stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true,
    });
    ponti.push(figlio);
    const risposte = new Map();
    let resto = '';
    figlio.stdout.on('data', (pezzo) => {
        resto += pezzo.toString('utf8');
        let a;
        while ((a = resto.indexOf('\n')) >= 0) {
            const messaggio = JSON.parse(resto.slice(0, a));
            resto = resto.slice(a + 1);
            risposte.set(messaggio.id, messaggio);
        }
    });
    // ITALIANO: tutte le righe in una scrittura sola, come le chiamate di uno stesso turno.
    // ENGLISH: all the lines in one write, like the calls of one turn.
    const manda = (...messaggi) => figlio.stdin.write(messaggi.map((m) => JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n').join(''));
    return { figlio, risposte, manda };
};
const strumento = (id, name, args = {}) => ({ id, method: 'tools/call', params: { name, arguments: args } });

// ITALIANO: il programma finto: annota chi arriva (l'id, o il metodo per notifiche e controlli) e risponde
//           quando la prova chiama rispondi(id) o rompi(id). Alle chiamate che non sono strumenti risponde subito.
// ENGLISH: the fake program: it notes who arrives (the id, or the method for notifications and checks) and
//          answers when the test calls rispondi(id) or rompi(id). It answers at once what is not a tool call.
// ITALIANO: ogni messaggio viaggia su una linea sua, quindi l'ordine di arrivo non e' garantito: la chiamata
//           LENTA arriva sempre in ritardo, dopo quelle mandate insieme a lei, come puo' succedere su un PC carico.
// ENGLISH: every message travels on its own connection, so the order of arrival is not guaranteed: the LENTA
//          call always arrives late, after those sent with it, as can happen on a busy PC.
const LENTA = 30;
const avviaFinto = async () => {
    const arrivati = [];
    const ferme = new Map();
    const finto = http.createServer((req, res) => {
        let testo = '';
        req.on('data', (d) => { testo += d; });
        req.on('end', async () => {
            const m = JSON.parse(testo);
            if (m.id === LENTA) await pausa(200);
            arrivati.push(m.method === 'tools/call' ? m.id : m.method);
            const rispondi = () => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ jsonrpc: '2.0', id: m.id, result: { tools: [], content: [] } })); };
            if (m.method === 'tools/call') ferme.set(m.id, { rispondi, errore: () => { res.writeHead(500); res.end(); }, taglia: () => req.socket.destroy() });
            else rispondi();
        });
    });
    await new Promise((r) => finto.listen(0, '127.0.0.1', r));
    daChiudere.push(() => { finto.closeAllConnections(); finto.close(); });
    return { porta: finto.address().port, arrivati, ferme };
};

try {
    const { porta, arrivati, ferme } = await avviaFinto();
    const { figlio, risposte, manda } = avviaPonte(porta);
    // ITALIANO: il ponte e' acceso e parla col programma prima di misurare chi arriva e chi no.
    // ENGLISH: the bridge is up and talking to the program before measuring who arrives and who does not.
    manda({ id: 'avvio', method: 'ping' });
    await finche(() => risposte.has('avvio'));
    const dalVia = () => { arrivati.length = 0; };

    console.log('\n--- una modifica aspetta la precedente ---');
    dalVia();
    manda(strumento(1, 'set_tags'), strumento(2, 'add_tags'), strumento(3, 'remove_tags'));
    await finche(() => arrivati.length > 0);
    await pausa(300);
    dice('tre modifiche insieme: al programma arriva solo la prima', [1], [...arrivati]);
    ferme.get(1)?.rispondi();
    await finche(() => arrivati.includes(2));
    await pausa(100);
    dice('risposta la prima, arriva la seconda e non ancora la terza', [1, 2], [...arrivati]);
    ferme.get(2)?.rispondi();
    await finche(() => arrivati.includes(3));
    ferme.get(3)?.rispondi();
    await finche(() => risposte.has(3));
    dice('ognuna ha la sua risposta', [true, true, true], [1, 2, 3].map((id) => !!risposte.get(id)?.result));

    dalVia();
    manda(strumento(4, 'remove_trigger_words'), strumento(5, 'add_trigger_words'), strumento(6, 'strumento_nuovo'));
    await finche(() => arrivati.length > 0);
    await pausa(300);
    dice('anche le trigger words sono in fila, e uno strumento che il ponte non conosce', [4], [...arrivati]);
    for (const id of [4, 5, 6]) { await finche(() => ferme.has(id)); ferme.get(id)?.rispondi(); }
    await finche(() => risposte.has(6));
    dice('e arrivano nell\'ordine in cui l\'AI le ha mandate', [4, 5, 6], [...arrivati]);

    console.log('\n--- una modifica andata male non blocca la fila ---');
    dalVia();
    manda(strumento(10, 'set_tags'), strumento(11, 'add_tags'), strumento(12, 'add_tags'));
    await finche(() => ferme.has(10));
    ferme.get(10)?.errore();
    await finche(() => ferme.has(11));
    ferme.get(11)?.taglia();
    await finche(() => ferme.has(12));
    ferme.get(12)?.rispondi();
    await finche(() => risposte.has(12));
    dice('dopo un errore e dopo una linea caduta la successiva parte lo stesso', [10, 11, 12], [...arrivati]);
    dice('le due andate male lo dicono, l\'ultima e\' riuscita', [true, true, undefined], [10, 11, 12].map((id) => risposte.get(id)?.result?.isError));

    console.log('\n--- letture ---');
    dalVia();
    manda(strumento(20, 'set_tags'), strumento(21, 'list_photos'), strumento(22, 'get_photo'), strumento(23, 'add_tags'));
    await finche(() => arrivati.length > 0);
    await pausa(300);
    dice('una lettura mandata dopo una modifica la aspetta', [20], [...arrivati]);
    ferme.get(20)?.rispondi();
    await finche(() => arrivati.length === 4);
    dice('poi le letture vanno insieme e non fermano la modifica dopo', [20, 21, 22, 23], [...arrivati].sort());
    for (const id of [21, 22, 23]) ferme.get(id)?.rispondi();
    await finche(() => [21, 22, 23].every((id) => risposte.has(id)));

    console.log('\n--- chi non aspetta ---');
    dalVia();
    manda(strumento(30, 'set_tags'), strumento(31, 'add_tags'), { id: 32, method: 'ping' }, { id: 33, method: 'tools/list' },
        { id: 34, method: 'initialize', params: {} }, strumento(35, 'images_tag_manager_status'));
    await finche(() => [32, 33, 34, 35].every((id) => risposte.has(id)));
    dice('ping, elenco, presentazione e stato rispondono con una modifica in corso', [true, true, true, true, false, false],
        [32, 33, 34, 35, 30, 31].map((id) => !!risposte.get(id)?.result));

    console.log('\n--- chiamata annullata mentre e\' in fila ---');
    manda(strumento(36, 'add_tags'), { method: 'notifications/cancelled', params: { requestId: 31 } });
    await finche(() => arrivati.includes('notifications/cancelled'));
    await finche(() => ferme.has(30));
    ferme.get(30)?.rispondi();
    await finche(() => ferme.has(36) || ferme.has(31));
    ferme.get(31)?.rispondi();
    await finche(() => ferme.has(36));
    ferme.get(36)?.rispondi();
    await finche(() => risposte.has(36));
    dice('non parte piu\' e non riceve risposta; quella dopo parte', [[30, 36], false, true],
        [arrivati.filter((a) => typeof a === 'number'), risposte.has(31), !!risposte.get(36)?.result]);
    figlio.stdin.write('null\n');
    manda({ id: 'vivo', method: 'ping' });
    await finche(() => risposte.has('vivo'));
    dice('una riga "null" non fa cadere il ponte', [true, null], [risposte.has('vivo'), figlio.exitCode]);

    console.log('\n--- col server vero e lo strumento vero ---');
    const srv = path.join(cartella, 'srv.cjs');
    const br = path.join(cartella, 'br.mjs');
    await esbuild.build({ entryPoints: [path.join(radice, 'electron/mcp-server.src.mjs')], outfile: srv, bundle: true, platform: 'node', format: 'cjs', logLevel: 'silent' });
    await esbuild.build({ entryPoints: [path.join(radice, 'src/utils/mcpBridge.ts')], outfile: br, bundle: true, platform: 'node', format: 'esm', logLevel: 'silent' });
    const { avviaServerMcp } = require(srv);
    const { eseguiStrumentoMcp } = await import(pathToFileURL(br).href);
    let foto = [];
    let ordine = [];
    const contesto = {
        foto: () => foto, trigger: () => [], immagine: async () => null,
        applica: (nuovi) => { foto = foto.map((f) => (nuovi.has(f.id) ? { ...f, tags: nuovi.get(f.id) } : f)); },
    };
    const vero = await avviaServerMcp({ porta: 0, codice: CODICE, versione: '0', chiedi: (nome, argomenti) => { ordine.push(nome); return eseguiStrumentoMcp(nome, argomenti, contesto); } });
    daChiudere.push(() => vero.chiudi());
    const ponteVero = avviaPonte(vero.porta);
    let invertite = 0;
    let perse = 0;
    let riuscite = 0;
    for (let g = 0; g < 40; g++) {
        foto = [{ id: 'a', tags: ['vecchio'], originalTags: ['vecchio'] }];
        ordine = [];
        ponteVero.manda(strumento(`s${g}`, 'set_tags', { id: 'a', tags: ['1girl', 'smile'] }), strumento(`a${g}`, 'add_tags', { ids: ['a'], tags: ['ohwx_scar'] }));
        await finche(() => ponteVero.risposte.has(`s${g}`) && ponteVero.risposte.has(`a${g}`));
        if (ordine[0] !== 'set_tags') invertite++;
        if (!foto[0].tags.includes('ohwx_scar')) perse++;
        if (/"changed":\s*1/.test(ponteVero.risposte.get(`a${g}`)?.result?.content?.[0]?.text || '')) riuscite++;
    }
    dice('40 coppie set_tags + add_tags: nessuna invertita, nessun tag perso, 40 «changed: 1»', [0, 0, 40], [invertite, perse, riuscite]);
    codiceUscita = esito();
} catch (e) {
    console.error(e);
    codiceUscita = 1;
} finally {
    for (const p of ponti) { try { p.kill(); } catch (_) { } }
    for (const chiudi of daChiudere) { try { await chiudi(); } catch (_) { } }
    fs.rmSync(cartella, { recursive: true, force: true });
}
process.exit(codiceUscita);

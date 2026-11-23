/* ITALIANO: PROVA DELL'AVVISO «ESTENSIONE DI CLAUDE DESKTOP VECCHIA» (2.0.4)
   L'estensione per Claude Desktop non si aggiorna con il programma: il ponte installato
   (electron/claude-bridge.cjs dentro il file .mcpb) resta quello del giorno in cui e' stato trascinato
   in Claude, e niente lo diceva (visto il 23/11/2026: con la 2.0.3 Claude usava il ponte del 7/11).
   La regola: il ponte manda a ogni richiesta, anche al suo controllo con X-ITM-Check, l'impronta del
   proprio file (X-ITM-Bridge: i primi 16 caratteri esadecimali dello SHA-256); il server la registra
   (anche quella dei ponti di prima, che non la mandano); la pagina la confronta con l'impronta del
   ponte che salverebbe oggi e, se e' diversa, il semaforino e le Impostazioni MCP dicono di salvare di
   nuovo l'estensione e ritrascinarla. mcp-remote, Claude Code, Cursor e gli altri client non sono il
   ponte e non devono far comparire l'avviso; il controllo del ponte non accende il verde.
   Server vero su una porta libera di 127.0.0.1, ponte vero, client MCP ufficiale (quello che usano
   mcp-remote e Claude Code); main.cjs vero con un Electron finto. Niente finestre, niente rete.
   Uso:  node scripts/test-claude-extension-version.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE "OLD CLAUDE DESKTOP EXTENSION" NOTICE (2.0.4)
   The Claude Desktop extension does not update with the program: the installed bridge
   (electron/claude-bridge.cjs inside the .mcpb file) stays the one of the day it was dragged into
   Claude, and nothing said so (seen on 23/11/2026: with 2.0.3 Claude used the bridge of 7/11).
   The rule: on every request, its X-ITM-Check check included, the bridge sends the fingerprint of its
   own file (X-ITM-Bridge: the first 16 hex characters of the SHA-256); the server records it (also for
   the earlier bridges, which do not send it); the page compares it with the fingerprint of the bridge
   it would save today and, if different, the MCP light and the MCP Settings say to save the extension
   again and drag it in again. mcp-remote, Claude Code, Cursor and the other clients are not the bridge
   and must not bring up the notice; the bridge's check does not turn the light green.
   Real server on a free 127.0.0.1 port, real bridge, official MCP client (the one mcp-remote and
   Claude Code use); real main.cjs with a fake Electron. No windows, no network.
   Usage:  node scripts/test-claude-extension-version.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { creaControlli } from './main-harness.mjs';

const require = createRequire(import.meta.url);
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const leggi = (f) => fs.readFileSync(path.join(radice, f), 'utf8');
const PONTE = path.join(radice, 'electron/claude-bridge.cjs');
const CODICE = 'v'.repeat(32);
const vietato = (cosa) => () => { throw new Error(`test: ${cosa} is not allowed in tests`); };
const presentati = { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'claude-ai', version: '0.1.0' } };

const cartella = fs.mkdtempSync(path.join(os.tmpdir(), 'itm-ponte-versione-'));
const ponti = [];
const serverAccesi = [];
let codiceUscita = 1;
const caricaOriginale = Module._load;
const erroriOriginali = console.error;

// ITALIANO: un ponte acceso che risponde riga per riga (come in test-claude-extension.mjs).
// ENGLISH: a running bridge answering line by line (as in test-claude-extension.mjs).
const avviaPonte = (indirizzo, codice) => {
    const figlio = spawn(process.execPath, [PONTE], {
        env: { ...process.env, ITM_URL: indirizzo, ITM_TOKEN: codice, ITM_CHECK_MS: '150' },
        stdio: ['pipe', 'pipe', 'pipe'],
    });
    ponti.push(figlio);
    const arrivati = [];
    let resto = '';
    figlio.stdout.on('data', (pezzo) => {
        resto += pezzo.toString('utf8');
        let a;
        while ((a = resto.indexOf('\n')) >= 0) { arrivati.push(JSON.parse(resto.slice(0, a))); resto = resto.slice(a + 1); }
    });
    let prossimo = 1;
    const chiedi = async (method, params) => {
        const id = prossimo++;
        figlio.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
        for (let i = 0; i < 80; i++) {
            const r = arrivati.find((m) => m.id === id);
            if (r) return r;
            await new Promise((ok) => setTimeout(ok, 50));
        }
        return null;
    };
    return { figlio, chiedi };
};

// ITALIANO: una richiesta fatta come la faceva il ponte di prima (2.0.0-2.0.3): http di Node, queste
//           intestazioni e nient'altro (niente User-Agent, niente X-ITM-Bridge).
// ENGLISH: a request made the way the earlier bridge (2.0.0-2.0.3) made it: Node's http, these
//          headers and nothing else (no User-Agent, no X-ITM-Bridge).
//           `altre`: intestazioni in piu', per i client che NON sono il ponte.
// ENGLISH: `altre`: extra headers, for the clients that are NOT the bridge.
const comeIlPonteVecchio = (porta, messaggio, controllo = false, codice = CODICE, altre = {}) => new Promise((risolvi) => {
    const corpo = Buffer.from(JSON.stringify(messaggio));
    const req = http.request({
        hostname: '127.0.0.1', port: porta, path: '/images-tag-manager', method: 'POST',
        headers: {
            'Content-Type': 'application/json', Accept: 'application/json, text/event-stream',
            Authorization: `Bearer ${codice}`, 'Content-Length': corpo.length,
            ...(controllo ? { 'X-ITM-Check': '1' } : {}),
            ...altre,
        },
    }, (res) => { res.resume(); res.on('end', () => risolvi(res.statusCode)); });
    req.on('error', () => risolvi('errore'));
    req.end(corpo);
});

// ITALIANO: una richiesta scritta a mano sulla connessione, con le intestazioni esatte (nomi, maiuscole,
//           ordine) di un client che non usa http di Node: http.request aggiunge sempre Connection, che
//           HttpClient di .NET 5+ e reqwest di Rust (SDK C# e rmcp vecchi) non mandano. `{porta}` e
//           `{lunghezza}` nei valori si riempiono qui. Risponde con il codice HTTP.
// ENGLISH: a request written by hand on the connection, with the exact headers (names, case, order)
//          of a client that does not use Node's http: http.request always adds Connection, which
//          .NET 5+ HttpClient and Rust's reqwest (older C# SDK and rmcp) do not send. `{porta}` and
//          `{lunghezza}` in the values are filled in here. Answers with the HTTP status.
const aMano = (porta, intestazioni, messaggio) => new Promise((risolvi) => {
    const corpo = Buffer.from(JSON.stringify(messaggio));
    const righe = intestazioni.map(([nome, valore]) => `${nome}: ${String(valore).replace('{porta}', porta).replace('{lunghezza}', corpo.length)}`);
    let arrivato = '';
    const presa = net.connect(porta, '127.0.0.1', () => {
        presa.write(`POST /images-tag-manager HTTP/1.1\r\n${righe.join('\r\n')}\r\n\r\n`);
        presa.write(corpo);
    });
    const fine = (valore) => { clearTimeout(limite); presa.destroy(); risolvi(valore); };
    const limite = setTimeout(() => fine('tempo scaduto'), 5000);
    presa.on('data', (pezzo) => {
        arrivato += pezzo.toString('latin1');
        if (arrivato.endsWith('\r\n0\r\n\r\n')) fine(Number((/^HTTP\/1\.1 (\d{3})/.exec(arrivato) || [])[1]) || 'risposta strana');
    });
    presa.on('error', () => fine('errore'));
});
// ITALIANO: le intestazioni dei client senza User-Agent che NON sono il ponte, ricostruite dal loro
//           codice: HttpClient di .NET 5+ con StringContent (charset nel Content-Type, niente
//           Connection), lo stesso con il Content-Type messo a mano o con ConnectionClose, reqwest di
//           Rust (nomi minuscoli, niente Connection) con l'Accept di rmcp o con quello del ponte.
// ENGLISH: the headers of the User-Agent-less clients that are NOT the bridge, rebuilt from their
//          code: .NET 5+ HttpClient with StringContent (charset in the Content-Type, no Connection),
//          the same with the Content-Type set by hand or with ConnectionClose, Rust's reqwest
//          (lower-case names, no Connection) with rmcp's Accept or with the bridge's.
const CLIENT_SENZA_USER_AGENT = [
    ['HttpClient di .NET 5+ (SDK C#)', [['Host', '127.0.0.1:{porta}'], ['Accept', 'application/json, text/event-stream'], ['Authorization', `Bearer ${CODICE}`],
        ['Content-Type', 'application/json; charset=utf-8'], ['Content-Length', '{lunghezza}']]],
    ['HttpClient di .NET 5+ con il Content-Type messo a mano', [['Host', '127.0.0.1:{porta}'], ['Accept', 'application/json, text/event-stream'], ['Authorization', `Bearer ${CODICE}`],
        ['Content-Type', 'application/json'], ['Content-Length', '{lunghezza}']]],
    ['HttpClient di .NET 5+ con ConnectionClose', [['Host', '127.0.0.1:{porta}'], ['Accept', 'application/json, text/event-stream'], ['Authorization', `Bearer ${CODICE}`],
        ['Connection', 'close'], ['Content-Type', 'application/json; charset=utf-8'], ['Content-Length', '{lunghezza}']]],
    ['reqwest di Rust (rmcp)', [['accept', 'text/event-stream, application/json'], ['content-type', 'application/json'], ['authorization', `Bearer ${CODICE}`],
        ['host', '127.0.0.1:{porta}'], ['content-length', '{lunghezza}']]],
    ['reqwest di Rust con l\'Accept del ponte', [['accept', 'application/json, text/event-stream'], ['content-type', 'application/json'], ['authorization', `Bearer ${CODICE}`],
        ['host', '127.0.0.1:{porta}'], ['content-length', '{lunghezza}']]],
];

try {
    console.log('\n--- l\'impronta del ponte: la stessa nel ponte, nel file .mcpb e nel programma ---');
    const improntaFile = crypto.createHash('sha256').update(fs.readFileSync(PONTE)).digest('hex').slice(0, 16);
    // ITALIANO: il programma e il .mcpb usano il ponte con LF qualunque sia la cartella (test-claude-extension-eol.mjs).
    // ENGLISH: the program and the .mcpb use the LF bridge whatever the folder (test-claude-extension-eol.mjs).
    const improntaLF = crypto.createHash('sha256').update(fs.readFileSync(PONTE, 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 16);
    const pacchettoUtil = path.join(cartella, 'claudeExtension.mjs');
    await esbuild.build({
        entryPoints: [path.join(radice, 'src/utils/claudeExtension.ts')],
        outfile: pacchettoUtil, bundle: true, platform: 'node', format: 'esm', logLevel: 'silent',
        plugins: [{ name: 'raw', setup(b) {
            b.onResolve({ filter: /\?raw$/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path.replace(/\?raw$/, '')), namespace: 'raw' }));
            b.onLoad({ filter: /.*/, namespace: 'raw' }, (a) => ({ contents: fs.readFileSync(a.path, 'utf8'), loader: 'text' }));
        } }],
    });
    const U = await import('file://' + pacchettoUtil.replace(/\\/g, '/'));
    dice('claudeExtension.ts sa calcolare l\'impronta del ponte che salva', 'function', typeof U.improntaPonte);
    const improntaProgramma = typeof U.improntaPonte === 'function' ? await U.improntaPonte() : null;
    dice('l\'impronta del programma e\' quella del file del ponte (16 caratteri esadecimali)', improntaLF, improntaProgramma);
    const JSZip = require('jszip');
    const zip = await JSZip.loadAsync(await U.creaEstensioneClaude('2.0.3', 'http://127.0.0.1:37620/images-tag-manager'));
    const ponteNelFile = Buffer.from(await zip.file('server/index.js').async('uint8array'));
    dice('...e quella del ponte dentro il file .mcpb salvato', improntaLF, crypto.createHash('sha256').update(ponteNelFile).digest('hex').slice(0, 16));
    const giudica = U.ponteDaAggiornare || (() => 'manca');
    dice('ponteDaAggiornare: nessun ponte visto (mcp-remote, Claude Code, Cursor) -> nessun avviso', [false, false], [giudica(null, improntaFile), giudica(undefined, improntaFile)]);
    dice('ponteDaAggiornare: il ponte di oggi -> nessun avviso', false, giudica({ impronta: improntaFile }, improntaFile));
    dice('ponteDaAggiornare: un ponte con un\'altra impronta -> avviso', true, giudica({ impronta: '0123456789abcdef' }, improntaFile));
    dice('ponteDaAggiornare: un ponte di prima, senza impronta -> avviso, anche prima che il programma abbia calcolato la sua', [true, true], [giudica({ impronta: '' }, improntaFile), giudica({ impronta: '' }, null)]);
    dice('ponteDaAggiornare: impronta del programma non ancora pronta -> nessun avviso per un ponte che la manda', false, giudica({ impronta: '0123456789abcdef' }, null));

    console.log('\n--- il ponte manda la sua impronta a ogni richiesta, anche al controllo ---');
    const viste = [];
    const registra = http.createServer((req, res) => {
        viste.push({ ponte: req.headers['x-itm-bridge'], controllo: req.headers['x-itm-check'] });
        req.resume();
        req.on('end', () => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ jsonrpc: '2.0', id: 'itm-check', result: {} })); });
    });
    await new Promise((r) => registra.listen(0, '127.0.0.1', r));
    const verso = avviaPonte(`http://127.0.0.1:${registra.address().port}/images-tag-manager`, CODICE);
    await verso.chiedi('ping', {});
    await verso.chiedi('tools/call', { name: 'images_tag_manager_status', arguments: {} });
    registra.close();
    dice('una richiesta normale porta X-ITM-Bridge con l\'impronta del file', improntaFile, viste.find((v) => !v.controllo)?.ponte);
    dice('anche il controllo (X-ITM-Check) porta X-ITM-Bridge', improntaFile, viste.find((v) => v.controllo === '1')?.ponte);

    console.log('\n--- il server riconosce il ponte, e solo il ponte ---');
    const pacchettoServer = path.join(cartella, 'mcp-server.cjs');
    await esbuild.build({
        entryPoints: [path.join(radice, 'electron/mcp-server.src.mjs')],
        outfile: pacchettoServer, bundle: true, platform: 'node', format: 'cjs', target: 'node20', logLevel: 'silent',
    });
    const { avviaServerMcp } = require(pacchettoServer);
    const ponteVisto = [];
    let contatti = 0;
    const acceso = await avviaServerMcp({
        porta: 0, codice: CODICE, chiedi: async () => ({ risultato: [] }), versione: '2.0.3',
        contatto: () => { contatti++; }, ponte: (p) => { ponteVisto.push(p); },
    });
    serverAccesi.push(acceso);
    const indirizzo = `http://127.0.0.1:${acceso.porta}/images-tag-manager`;
    const azzera = () => { ponteVisto.length = 0; contatti = 0; };

    const client = new Client({ name: 'claude-code', version: '2.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(indirizzo), { requestInit: { headers: { Authorization: `Bearer ${CODICE}` } } }));
    await client.listTools();
    await client.close();
    dice('client MCP ufficiale (Claude Code, Cursor, il cuore di mcp-remote): contatto si\', ponte no', [true, []], [contatti > 0, ponteVisto]);
    azzera();
    const remoto = new Client({ name: 'claude-ai', version: '0.1.0' });
    await remoto.connect(new StreamableHTTPClientTransport(new URL(indirizzo), { requestInit: { headers: { Authorization: `Bearer ${CODICE}` } } }));
    await remoto.close();
    dice('mcp-remote che si presenta col nome di Claude Desktop (claude-ai): non e\' il ponte', [], ponteVisto);
    azzera();

    const nuovo = avviaPonte(indirizzo, CODICE);
    await nuovo.chiedi('initialize', presentati);
    await nuovo.chiedi('tools/list', {});
    dice('il ponte di oggi: registrato con la sua impronta, e conta come contatto', [true, true],
        [ponteVisto.length > 0 && ponteVisto.every((p) => p && p.impronta === improntaFile), contatti > 0]);
    azzera();
    await nuovo.chiedi('tools/call', { name: 'images_tag_manager_status', arguments: {} });
    dice('il controllo del ponte di oggi: registrato, ma NON accende il semaforino', [true, 0],
        [ponteVisto.some((p) => p && p.impronta === improntaFile), contatti]);
    azzera();

    dice('il ponte di prima, presentazione di Claude Desktop: risposta 200', 200,
        await comeIlPonteVecchio(acceso.porta, { jsonrpc: '2.0', id: 0, method: 'initialize', params: presentati }));
    dice('...registrato come ponte senza impronta (quindi vecchio)', [{ impronta: '' }], ponteVisto.map((p) => ({ impronta: p.impronta })));
    azzera();
    await comeIlPonteVecchio(acceso.porta, { jsonrpc: '2.0', id: 'itm-check', method: 'ping' }, true);
    dice('il controllo del ponte di prima (X-ITM-Check): registrato come vecchio, semaforino spento', [[{ impronta: '' }], 0],
        [ponteVisto.map((p) => ({ impronta: p.impronta })), contatti]);
    azzera();
    await comeIlPonteVecchio(acceso.porta, { jsonrpc: '2.0', id: 0, method: 'initialize', params: presentati }, false, 'x'.repeat(32));
    dice('il ponte di prima con un codice sbagliato: niente registrato', [], ponteVisto);
    azzera();
    // ITALIANO: Claude Desktop rimasto aperto mentre il programma si aggiorna o si riavvia: il ponte
    //           di prima non si ripresenta (niente initialize) e, se nel frattempo Claude non l'ha
    //           usato, nemmeno il suo controllo parte. Arrivano solo le richieste normali.
    // ENGLISH: Claude Desktop left open while the program updates or restarts: the earlier bridge does
    //          not introduce itself again (no initialize) and, if Claude did not use it meanwhile, its
    //          check does not start either. Only the normal requests arrive.
    const richiesteNormali = [
        ['tools/list', { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }],
        ['tools/call', { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'list_photos', arguments: {} } }],
        ['notifications/initialized', { jsonrpc: '2.0', method: 'notifications/initialized' }],
        ['ping', { jsonrpc: '2.0', id: 3, method: 'ping' }],
    ];
    for (const [metodo, messaggio] of richiesteNormali) {
        const risposta = await comeIlPonteVecchio(acceso.porta, messaggio);
        dice(`il ponte di prima, Claude rimasto aperto, solo ${metodo}: risposta riuscita e registrato come vecchio`, [true, [{ impronta: '' }]],
            [risposta === 200 || risposta === 202, ponteVisto.map((p) => ({ impronta: p.impronta }))]);
        azzera();
    }
    await comeIlPonteVecchio(acceso.porta, richiesteNormali[1][1], false, 'x'.repeat(32));
    dice('...ma non con un codice sbagliato', [], ponteVisto);
    azzera();
    await comeIlPonteVecchio(acceso.porta, richiesteNormali[0][1], false, CODICE, { 'MCP-Protocol-Version': '2025-06-18' });
    dice('un client senza User-Agent che segue le regole MCP (MCP-Protocol-Version dopo la presentazione): non e\' il ponte', [], ponteVisto);
    azzera();
    await comeIlPonteVecchio(acceso.porta, richiesteNormali[0][1], false, CODICE, { 'Accept-Encoding': 'gzip' });
    dice('un client senza User-Agent con un\'intestazione che il ponte di prima non manda: non e\' il ponte', [], ponteVisto);
    azzera();
    await comeIlPonteVecchio(acceso.porta, richiesteNormali[0][1], false, CODICE, { 'User-Agent': 'node' });
    dice('le stesse intestazioni del ponte di prima piu\' un User-Agent (fetch di Node, mcp-remote): non e\' il ponte', [], ponteVisto);
    azzera();
    await comeIlPonteVecchio(acceso.porta, { jsonrpc: '2.0', id: 0, method: 'initialize', params: { ...presentati, clientInfo: { name: 'un-client-rust', version: '1' } } });
    dice('un client qualsiasi senza User-Agent che non e\' Claude Desktop: non e\' il ponte', [], ponteVisto);
    azzera();
    const conCurl = await new Promise((risolvi) => {
        const corpo = JSON.stringify({ jsonrpc: '2.0', id: 0, method: 'initialize', params: presentati });
        const req = http.request({ hostname: '127.0.0.1', port: acceso.porta, path: '/images-tag-manager', method: 'POST', headers: {
            'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${CODICE}`, 'User-Agent': 'curl/8.9.1' } },
        (res) => { res.resume(); res.on('end', () => risolvi(res.statusCode)); });
        req.end(corpo);
    });
    dice('una richiesta a mano con un User-Agent (curl): non e\' il ponte', [200, []], [conCurl, ponteVisto]);
    azzera();
    const strano = await new Promise((risolvi) => {
        const req = http.request({ hostname: '127.0.0.1', port: acceso.porta, path: '/images-tag-manager', method: 'POST', headers: {
            'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${CODICE}`, 'X-ITM-Bridge': '<script>' + 'x'.repeat(500) } },
        (res) => { res.resume(); res.on('end', () => risolvi(res.statusCode)); });
        req.end(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }));
    });
    dice('un\'impronta che non e\' un\'impronta non passa com\'e\': registrata vuota (vecchia)', [200, [{ impronta: '' }]], [strano, ponteVisto.map((p) => ({ impronta: p.impronta }))]);
    azzera();

    console.log('\n--- programma riavviato con Claude rimasto aperto: solo richieste normali, nessun segno sicuro prima ---');
    // ITALIANO: server appena acceso, che non ha ancora visto ne' il controllo del ponte ne' una
    //           presentazione: e' il caso di 7bbd8c1, e il ponte di prima va riconosciuto lo stesso.
    //           I client senza User-Agent con intestazioni diverse da quelle esatte del ponte no.
    // ENGLISH: server just started, which has seen neither the bridge's check nor an introduction: it
    //          is the case of 7bbd8c1, and the earlier bridge must be recognised all the same. The
    //          User-Agent-less clients with headers other than the bridge's exact ones must not.
    const ponteRiavviato = [];
    let contattiRiavviato = 0;
    const riavviato = await avviaServerMcp({
        porta: 0, codice: CODICE, chiedi: async () => ({ risultato: [] }), versione: '2.0.4',
        contatto: () => { contattiRiavviato++; }, ponte: (p) => { ponteRiavviato.push(p); },
    });
    serverAccesi.push(riavviato);
    const listaStrumenti = { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} };
    for (const [chi, intestazioni] of CLIENT_SENZA_USER_AGENT) {
        const risposta = await aMano(riavviato.porta, intestazioni, listaStrumenti);
        dice(`${chi}, tools/list: risposta 200, contatto si', ponte no (nessun avviso «estensione vecchia»)`, [200, true, []], [risposta, contattiRiavviato > 0, ponteRiavviato]);
        ponteRiavviato.length = 0; contattiRiavviato = 0;
    }
    await aMano(riavviato.porta, CLIENT_SENZA_USER_AGENT[1][1], { jsonrpc: '2.0', id: 0, method: 'initialize', params: presentati });
    dice('un initialize «claude-ai» con le intestazioni di .NET: non e\' il ponte', [], ponteRiavviato);
    ponteRiavviato.length = 0;
    for (const [metodo, messaggio] of richiesteNormali) {
        const risposta = await comeIlPonteVecchio(riavviato.porta, messaggio);
        dice(`il ponte di prima dopo il riavvio, solo ${metodo}: registrato come vecchio`, [true, [{ impronta: '' }]],
            [risposta === 200 || risposta === 202, ponteRiavviato.map((p) => ({ impronta: p.impronta }))]);
        ponteRiavviato.length = 0;
    }
    await comeIlPonteVecchio(riavviato.porta, listaStrumenti, false, CODICE, { Accept: 'application/json' });
    dice('le intestazioni del ponte di prima con un Accept diverso: non e\' il ponte', [], ponteRiavviato);
    ponteRiavviato.length = 0;
    await comeIlPonteVecchio(riavviato.porta, listaStrumenti, false, CODICE, { 'Content-Type': 'application/json; charset=utf-8' });
    dice('le intestazioni del ponte di prima con un Content-Type diverso: non e\' il ponte', [], ponteRiavviato);
    ponteRiavviato.length = 0;

    console.log('\n--- ponte di oggi acceso insieme a un client senza User-Agent: l\'avviso non lampeggia ---');
    // ITALIANO: dopo che il ponte di oggi si e' fatto vedere (con la sua impronta), le richieste che
    //           somigliano soltanto al ponte di prima non lo sostituiscono piu': lo fanno solo i segni
    //           sicuri (il suo controllo, la sua presentazione). Cosi' l'avviso non si accende e spegne.
    // ENGLISH: once today's bridge has shown up (with its fingerprint), the requests that only look
    //          like the earlier bridge no longer replace it: only the sure signs (its check, its
    //          introduction) do. So the notice does not flash on and off.
    await nuovo.chiedi('tools/list', {});
    dice('il ponte di oggi si fa vedere', [improntaFile], [...new Set(ponteVisto.map((p) => p.impronta))]);
    azzera();
    await comeIlPonteVecchio(acceso.porta, listaStrumenti);
    for (const [, intestazioni] of CLIENT_SENZA_USER_AGENT) await aMano(acceso.porta, intestazioni, listaStrumenti);
    await nuovo.chiedi('tools/list', {});
    await comeIlPonteVecchio(acceso.porta, listaStrumenti);
    dice('...poi richieste che somigliano al ponte di prima e client senza User-Agent: resta solo quello di oggi', [improntaFile],
        [...new Set(ponteVisto.map((p) => p.impronta))]);
    azzera();
    await comeIlPonteVecchio(acceso.porta, { jsonrpc: '2.0', id: 'itm-check', method: 'ping' }, true);
    await comeIlPonteVecchio(acceso.porta, listaStrumenti);
    dice('...un segno sicuro del ponte di prima (il suo controllo) invece conta, e le richieste dopo di nuovo', [{ impronta: '' }, { impronta: '' }],
        ponteVisto.map((p) => ({ impronta: p.impronta })));
    dice('il server passa a main.cjs solo l\'impronta', [['impronta']], [...new Set(ponteVisto.map((p) => Object.keys(p).join(',')))].map((k) => k.split(',')));

    console.log('\n--- main.cjs: ricorda il ponte visto e avvisa la finestra quando cambia ---');
    const handlers = new Map();
    const avvii = [];
    const serverFinto = { avviaServerMcp: async (opzioni) => { avvii.push(opzioni); return { porta: 37620, chiudi: async () => {} }; } };
    const electronFinto = {
        app: { isPackaged: true, getLocale: () => 'en-US', getVersion: () => '0.0.0', getPath: () => cartella,
            requestSingleInstanceLock: () => true, quit() {}, on() {}, whenReady: () => new Promise(() => {}) },
        BrowserWindow: class { constructor() { throw new Error('test: no window in tests'); } static getAllWindows() { return []; } },
        ipcMain: { handle: (canale, fn) => handlers.set(canale, fn), on() {} },
        net: { request: vietato('the network') },
        safeStorage: { isEncryptionAvailable: () => false, encryptString: vietato('safeStorage'), decryptString: vietato('safeStorage') },
        session: { defaultSession: {} },
        Menu: { setApplicationMenu() {} },
        shell: { trashItem: vietato('the Recycle Bin'), openExternal: vietato('opening addresses') },
    };
    const cpFinto = { ...require('node:child_process'), spawn: vietato('starting programs'), exec: vietato('starting programs'), execFile: vietato('starting programs') };
    Module._load = function (richiesta, ...resto) {
        if (richiesta === 'electron') return electronFinto;
        if (richiesta === 'child_process' || richiesta === 'node:child_process') return cpFinto;
        if (richiesta === './mcp-server.cjs') return serverFinto;
        return caricaOriginale.call(this, richiesta, ...resto);
    };
    console.error = () => {};
    require(path.join(radice, 'electron', 'main.cjs'));
    const stato = () => handlers.get('mcp:get-status')();
    const primo = await handlers.get('mcp:set-enabled')({}, true);
    dice('appena acceso: nessun ponte visto', null, primo.ponte ?? null);
    dice('main.cjs passa al server la funzione del ponte', 'function', typeof avvii.at(-1).ponte);
    const ponteServer1 = avvii.at(-1).ponte || (() => {});
    ponteServer1({ impronta: '' });
    dice('ponte di prima visto: lo stato lo dice (impronta vuota)', '', (await stato()).ponte?.impronta);
    dice('...e nessun contatto per questo (il semaforino resta com\'era)', 0, (await stato()).ultimoContatto);
    ponteServer1({ impronta: improntaFile });
    dice('il ponte nuovo prende il posto di quello vecchio', improntaFile, (await stato()).ponte?.impronta);
    ponteServer1({ impronta: '' });
    await handlers.get('mcp:new-token')();
    dice('codice nuovo: il ponte installato non cambia per questo, resta ricordato', '', (await stato()).ponte?.impronta);
    ponteServer1({ impronta: improntaFile });
    dice('un ponte segnalato dal server vecchio (fermato) non conta', '', (await stato()).ponte?.impronta);
    (avvii.at(-1).ponte || (() => {}))({ impronta: improntaFile });
    dice('il server nuovo invece conta', improntaFile, (await stato()).ponte?.impronta);
    Module._load = caricaOriginale;
    console.error = erroriOriginali;
    const main = leggi('electron/main.cjs');
    const pezzo = main.slice(main.indexOf('let mcpUltimoContatto = 0;'), main.indexOf('const chiediAllaFinestra'));
    const avvisi = [];
    const finto = new Function('Date', 'mainWindow', 'statoMcp', pezzo + '\nreturn { segna: typeof segnaPonteMcp === "function" ? segnaPonteMcp : null, giro: () => mcpGiro };')(
        { now: () => 1 }, { isDestroyed: () => false, webContents: { send: (c) => avvisi.push(c) } }, () => ({}));
    if (finto.segna) {
        finto.segna(finto.giro(), { impronta: '' });
        finto.segna(finto.giro(), { impronta: '' });
        finto.segna(finto.giro(), { impronta: '' });
    }
    dice('la finestra viene avvisata una volta, non a ogni richiesta dello stesso ponte', ['mcp:status'], avvisi);
    if (finto.segna) finto.segna(finto.giro(), { impronta: improntaFile });
    dice('...e di nuovo quando il ponte cambia', ['mcp:status', 'mcp:status'], avvisi);

    console.log('\n--- la pagina: avviso nelle Impostazioni MCP e nel semaforino, mai il verde ---');
    const app = leggi('src/App.tsx');
    dice('la pagina calcola l\'impronta del ponte che salverebbe e la confronta con quella vista', true,
        /improntaPonte\(\)\.then\(setImprontaPonteAttuale\)/.test(app) && /const ponteVecchio = ponteDaAggiornare\(mcpStato\?\.ponte, improntaPonteAttuale\)/.test(app));
    const dati = app.slice(app.indexOf('    const datiMcp = () => ('), app.indexOf('    // ITALIANO: la finestrella del semaforo MCP'));
    dice('i dati MCP (Impostazioni e finestrella) dicono di salvare di nuovo l\'estensione, col nome vero del pulsante', true,
        /\{ponteVecchio && <p data-mcp-ponte-vecchio[^>]*>\{t\.mcpBridgeOld\.replace\('\{pulsante\}', t\.mcpClaudeGuide\)\}<\/p>\}/.test(dati));
    dice('...e il pulsante della guida, che salva il file, sta li\' sotto', true, dati.indexOf('data-mcp-ponte-vecchio') > 0 && dati.indexOf('data-mcp-ponte-vecchio') < dati.indexOf('data-mcp-guida-claude'));
    dice('il semaforino porta un segno e lo dice nel titolo', true, /\{ponteVecchio && <AlertTriangle data-mcp-luce-ponte /.test(app)
        && /const testo = \{ errore: t\.mcpLightError[^\n]*\}\[stato\] \+ \(ponteVecchio \? ` · \$\{t\.mcpBridgeOldShort\}` : ''\);/.test(app) && /title=\{testo\}/.test(app));
    dice('il colore del semaforino non dipende dal ponte (il verde resta legato al contatto di un\'AI)', true,
        /const stato = mcpStato\.errore === 'porta' \|\| mcpStato\.errore === 'avvio' \? 'errore' : !mcpStato\.attivo \? 'partenza' : mcpAlLavoro \? 'lavoro' : !mcpStato\.ultimoContatto \? 'attesa' : 'ascolto';/.test(app));
    const tipi = leggi('src/electron.d.ts');
    dice('McpStatus porta il ponte visto', true, /ponte\?: \{ impronta: string; visto: number \} \| null;/.test(tipi));

    console.log('\n--- i testi in nove lingue ---');
    const uscita = await esbuild.build({ entryPoints: [path.join(radice, 'src/constants.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent' });
    const { translations } = await import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));
    const PAGINA = { it: 'Estensioni', en: 'Extensions', fr: 'Extensions', es: 'Extensiones', de: 'Erweiterungen', zh: 'Extensions', ja: '拡張機能', pt: 'Extensões', ru: 'Extensions' };
    for (const [l, pagina] of Object.entries(PAGINA)) {
        const tr = translations[l] || {};
        dice(`[${l}] avviso lungo e breve ci sono, senza formattazione`, [true, true, false],
            [!!String(tr.mcpBridgeOld || '').trim(), !!String(tr.mcpBridgeOldShort || '').trim(), /\*\*|`|\]\(/.test((tr.mcpBridgeOld || '') + (tr.mcpBridgeOldShort || ''))]);
        dice(`[${l}] l'avviso nomina il pulsante ({pulsante}) e la pagina ${pagina} di Claude`, [true, true], [/\{pulsante\}/.test(tr.mcpBridgeOld || ''), (tr.mcpBridgeOld || '').includes(pagina)]);
        if (l === 'zh' || l === 'ja') dice(`[${l}] nessuno spazio dopo il punto fermo`, false, /。 /.test(tr.mcpBridgeOld || ''));
    }
    codiceUscita = esito();
} catch (e) {
    console.error(e);
    codiceUscita = 1;
} finally {
    Module._load = caricaOriginale;
    console.error = erroriOriginali;
    for (const p of ponti) { try { p.kill(); } catch (_) { } }
    for (const s of serverAccesi) { try { await s.chiudi(); } catch (_) { } }
    fs.rmSync(cartella, { recursive: true, force: true });
}
process.exit(codiceUscita);

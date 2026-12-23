/******************************************************************************
**  ITALIANO: SERVER MCP DEL PROGRAMMA                                        **
**  Permette a un'AI esterna (Claude Code, Claude Desktop, Cursor...) di      **
**  vedere le foto aperte e di cambiarne i tag, come al posto di Gemini.      **
**  Regole, decise dal proprietario il 15/10/2026:                                   **
**   - spento di serie: parte solo se lo si accende nelle Impostazioni;       **
**   - ascolta SOLO su 127.0.0.1 (mai sulla rete) e chiede un codice segreto; **
**   - l'AI cambia i tag solo NEL PROGRAMMA: sul disco si scrive solo quando  **
**     l'utente preme "Salva Modifiche". Non esiste uno strumento per salvare.**
**  Questo file si impacchetta con esbuild in electron/mcp-server.cjs         **
**  (npm run build:mcp): il processo principale non porta node_modules.       **
**                                                                            **
**  ENGLISH: THE PROGRAM'S MCP SERVER                                         **
**  Lets an external AI (Claude Code, Claude Desktop, Cursor...) see the open **
**  photos and change their tags, as an alternative to Gemini. Rules (owner,  **
**  15/10/2026): off by default; listens ONLY on 127.0.0.1 with a secret      **
**  token; the AI changes tags only IN THE PROGRAM, the disk is written only  **
**  when the user presses "Save Changes" - there is no save tool. Bundled by  **
**  esbuild into electron/mcp-server.cjs (npm run build:mcp).                 **
******************************************************************************/
import http from 'node:http';
import crypto from 'node:crypto';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { z } from 'zod';
import { ICONA_MCP_LATO, ICONA_MCP_PNG_BASE64 } from '../src/utils/mcpIcon.ts';

const CORPO_MAX = 1024 * 1024;
export const PERCORSO_MCP = '/images-tag-manager';
// ITALIANO: un tag puo' essere una didascalia in frase (Flux/SDXL): stesso tetto dei .txt, cioe'
//           TXT_TAG_MAX_CHARS di src/utils/sidecarTags.ts (4000). Gli input enormi li ferma CORPO_MAX.
// ENGLISH: a tag may be a sentence caption (Flux/SDXL): same cap as the .txt files, i.e.
//          TXT_TAG_MAX_CHARS in src/utils/sidecarTags.ts (4000). Huge inputs are stopped by CORPO_MAX.
const TAG = z.string().min(1).max(4000);

// ITALIANO: il confronto del codice non dipende da quante lettere sono giuste (niente indizi dai tempi).
// ENGLISH: the token comparison does not depend on how many characters match (no timing hints).
const stessoCodice = (a, b) => {
    const x = Buffer.from(String(a || ''));
    const y = Buffer.from(String(b || ''));
    return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// ITALIANO: una pagina web aperta nel browser non deve poter parlare col server (attacco "DNS
//           rebinding"): si accettano solo Host 127.0.0.1/localhost sulla porta giusta, e un
//           Origin solo se e' locale anche lui.
// ENGLISH: a web page open in the browser must not be able to talk to the server ("DNS
//          rebinding"): only Host 127.0.0.1/localhost on the right port is accepted, and an
//          Origin only if it is local as well.
export const richiestaLocale = (headers, porta) => {
    const host = String(headers.host || '').toLowerCase();
    if (host !== `127.0.0.1:${porta}` && host !== `localhost:${porta}`) return false;
    const origin = headers.origin;
    if (origin === undefined || origin === 'null') return true;
    return /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(String(origin));
};

const testo = (dati) => ({ content: [{ type: 'text', text: typeof dati === 'string' ? dati : JSON.stringify(dati, null, 2) }] });
const errore = (messaggio) => ({ content: [{ type: 'text', text: String(messaggio) }], isError: true });

// ITALIANO: gli strumenti. `chiedi(strumento, argomenti)` gira la domanda al programma (la
//           finestra), che ha le foto e i tag in memoria, e ne restituisce la risposta.
// ENGLISH: the tools. `chiedi(tool, args)` forwards the question to the program (the window),
//          which holds photos and tags in memory, and returns its answer.
export const creaServerMcp = (chiedi, versione) => {
    // ITALIANO: il nome per le persone e l'icona: ogni AI decide da se' se mostrarli.
    // ENGLISH: the name for people and the icon: each AI decides for itself whether to show them.
    const server = new McpServer({
        name: 'images-tag-manager',
        title: 'Images Tag Manager for LORAs',
        version: String(versione || '0.0.0'),
        icons: [{ src: 'data:image/png;base64,' + ICONA_MCP_PNG_BASE64, mimeType: 'image/png', sizes: [`${ICONA_MCP_LATO}x${ICONA_MCP_LATO}`] }],
    });
    const passa = (strumento) => async (argomenti) => {
        try {
            const r = await chiedi(strumento, argomenti || {});
            if (r && r.errore) return errore(r.errore);
            if (r && r.immagine) {
                return { content: [
                    { type: 'image', data: r.immagine.data, mimeType: r.immagine.mimeType },
                    { type: 'text', text: JSON.stringify(r.info || {}, null, 2) },
                ] };
            }
            return testo(r && r.risultato !== undefined ? r.risultato : r);
        } catch (e) {
            return errore(e && e.message ? e.message : e);
        }
    };
    const NOTA = ' Changes stay in the program only: nothing is written to disk until the user presses "Save Changes".';
    // ITALIANO: nel .txt la virgola separa i tag, quindi il programma divide un tag a ogni virgola
    //           (src/utils/mcpBridge.ts): un'AI che scriveva una didascalia in frase credeva di aver
    //           aggiunto un tag e se ne ritrovava nove. Ora la descrizione lo dice prima.
    // ENGLISH: in the .txt the comma separates tags, so the program splits a tag at every comma
    //          (src/utils/mcpBridge.ts): an AI writing a sentence caption thought it had added one
    //          tag and ended up with nine. Now the description says so beforehand.
    const VIRGOLA = ' A comma inside a tag splits it into separate tags (in the .txt files the comma separates tags), so write a sentence caption without commas.';

    server.registerTool('list_photos', {
        title: 'List photos',
        description: 'Lists the photos open in Images Tag Manager (trashed ones excluded) with their id, file name, folder, current tags and whether they have unsaved changes. A photo marked txt_unreadable has a .txt that could not be read when it was opened: "Save Changes" does not write it. Optional filters: tags that must all be present, or only photos without tags. With tags or untagged_only the list is computed again at every call from the current tags: a photo whose tags you change leaves it only if it no longer matches the filter, so changing tags while you page through it makes you skip or repeat photos. To work through a long list, first read all its pages without changing anything (advance offset by the number of photos returned, and stop when a page comes back empty or offset reaches total), note the ids, and only then change the tags of those ids.',
        inputSchema: {
            tags: z.array(TAG).max(20).optional().describe('Only photos that have ALL these tags (case-insensitive).'),
            untagged_only: z.boolean().optional().describe('Only photos with no tags. Photos you tag leave this list, photos you leave untagged stay in it: read all its pages and note the ids before you start tagging.'),
            offset: z.number().int().min(0).optional().describe('Skip this many photos of the list. To read the next page, advance it by the number of photos returned; stop when a page comes back empty. With tags or untagged_only read all the pages before you change any tags, because the list is computed again at every call.'),
            limit: z.number().int().min(1).max(500).optional().describe('Default 100.'),
        },
        annotations: { readOnlyHint: true },
    }, passa('list_photos'));

    server.registerTool('get_photo', {
        title: 'Get photo',
        description: 'Returns one photo as an image (resized to at most 1024 px, JPEG, with its hidden metadata such as GPS removed) together with its current tags.',
        inputSchema: { id: z.string().min(1).max(500) },
        annotations: { readOnlyHint: true },
    }, passa('get_photo'));

    server.registerTool('list_project_tags', {
        title: 'List project tags',
        description: 'Lists every tag used by the open photos with how many photos use it, plus the trigger words that the program always keeps first (change them with add_trigger_words and remove_trigger_words).',
        inputSchema: {},
        annotations: { readOnlyHint: true },
    }, passa('list_project_tags'));

    server.registerTool('set_tags', {
        title: 'Set tags',
        description: 'Replaces all the tags of one photo. Trigger words are kept and put first automatically; duplicates differing only in case are merged.' + VIRGOLA + NOTA,
        inputSchema: { id: z.string().min(1).max(500), tags: z.array(TAG).max(300) },
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    }, passa('set_tags'));

    server.registerTool('add_tags', {
        title: 'Add tags',
        description: 'Adds tags to one or more photos, keeping the tags they already have.' + VIRGOLA + NOTA,
        inputSchema: { ids: z.array(z.string().min(1).max(500)).min(1).max(5000), tags: z.array(TAG).min(1).max(100) },
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    }, passa('add_tags'));

    server.registerTool('remove_tags', {
        title: 'Remove tags',
        description: 'Removes tags (case-insensitive) from one or more photos. Trigger words cannot be removed this way: use remove_trigger_words. A comma inside a tag splits it here too: each piece is removed on its own.' + NOTA,
        inputSchema: { ids: z.array(z.string().min(1).max(500)).min(1).max(5000), tags: z.array(TAG).min(1).max(100) },
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    }, passa('remove_tags'));

    // ITALIANO: le trigger word del riquadro «Trigger Words Globali», cambiate come le cambia l'utente.
    //           Due strumenti (aggiungi, togli) e non uno che le sostituisce tutte: cosi' un'AI non toglie
    //           per sbaglio le trigger scritte dall'utente che non ha ripetuto, come add_tags e remove_tags.
    // ENGLISH: the trigger words of the "Global Trigger Words" box, changed as the user changes them. Two
    //          tools (add, remove) rather than one replacing them all: this way an AI does not remove by
    //          mistake the user's triggers it did not repeat, like add_tags and remove_tags.
    const VIRGOLA_TRIGGER = ' A comma inside a word splits it into separate trigger words, as when the user pastes them.';
    // ITALIANO: Ctrl+Z annulla il cambio solo se ci sono foto caricate (anche solo nel cestino): a galleria
    //           vuota il cambio non e' un passo, come col riquadro a mano.
    // ENGLISH: Ctrl+Z undoes the change only when photos are loaded (even only in the trash): with an empty
    //          gallery the change is no step, as with the box by hand.
    const TRIGGER_RISPOSTA = ' Answers with the trigger words after the change, how many open photos changed (txt_unreadable lists those whose .txt could not be read) and, if any, how many photos in the trash changed. With photos loaded (even only in the trash) the user can undo it with Ctrl+Z; with no photo loaded at all only the box changes, it is not an undo step and Ctrl+Z does not take it back.';

    server.registerTool('add_trigger_words', {
        title: 'Add trigger words',
        description: 'Adds trigger words to the "Global Trigger Words" box of the program, exactly as if the user typed them there: each one is put first in the tags of every loaded photo (the ones in the trash too) and of the photos opened later, and goes first in their .txt files when the user saves (not in a .txt that could not be read when the photo was opened). A photo that already has the word, in any case, keeps a single copy spelled as in the box. Words already in the box (case-insensitive) are skipped.' + TRIGGER_RISPOSTA + VIRGOLA_TRIGGER + NOTA,
        inputSchema: { words: z.array(TAG).min(1).max(100).describe('The trigger words to add, for example ["ohwx"].') },
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    }, passa('add_trigger_words'));

    server.registerTool('remove_trigger_words', {
        title: 'Remove trigger words',
        description: 'Removes trigger words (case-insensitive) from the "Global Trigger Words" box of the program, exactly as if the user removed them there. With photos loaded, the word also leaves the tags of every photo that has it, the ones in the trash too, even where the user had typed it by hand. With no photo loaded at all only the box changes.' + TRIGGER_RISPOSTA + VIRGOLA_TRIGGER + NOTA,
        inputSchema: { words: z.array(TAG).min(1).max(100).describe('The trigger words to remove.') },
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    }, passa('remove_trigger_words'));

    return server;
};

// ITALIANO: oltre 1 MB il resto si legge senza tenerlo, e poi si risponde 413: chiudere la
//           connessione a meta' lasciava il client senza nessuna risposta.
// ENGLISH: past 1 MB the rest is read without keeping it, then 413 is answered: closing the
//          connection halfway left the client with no answer at all.
const leggiCorpo = (req) => new Promise((risolvi, rifiuta) => {
    let dimensione = 0;
    const pezzi = [];
    req.on('data', (p) => {
        dimensione += p.length;
        if (dimensione <= CORPO_MAX) pezzi.push(p);
    });
    req.on('end', () => {
        if (dimensione > CORPO_MAX) { rifiuta(Object.assign(new Error('Payload too large'), { codice: 413 })); return; }
        try { risolvi(pezzi.length ? JSON.parse(Buffer.concat(pezzi).toString('utf8')) : undefined); }
        catch (_) { rifiuta(Object.assign(new Error('JSON non valido'), { codice: 400 })); }
    });
    req.on('error', rifiuta);
});

// ITALIANO: la richiesta viene dal ponte dell'estensione per Claude Desktop (electron/claude-bridge.cjs)?
//           Risponde { impronta, sicuro } oppure null. Il ponte di oggi manda X-ITM-Bridge (l'impronta
//           del suo file); un valore che non e' un'impronta vale come impronta vuota, cioe' "ponte
//           vecchio". I ponti di prima della 2.0.4 non la mandano. Il loro controllo porta X-ITM-Check,
//           che manda solo il ponte: segno sicuro. Le altre richieste si riconoscono dalle intestazioni,
//           che il ponte manda sempre UGUALI con http di Node: ESATTAMENTE Content-Type
//           "application/json", Accept "application/json, text/event-stream", Authorization e
//           Content-Length, piu' Host e Connection (keep-alive o close) che aggiunge Node; tutte, e
//           nessun'altra. mcp-remote, Claude Code, Cursor, il client MCP ufficiale e curl mandano sempre
//           un User-Agent (mcp-remote 0.15: "undici"/"node", piu' Accept-Language, Sec-Fetch-Mode,
//           Accept-Encoding, MCP-Method), e un client che segue le regole MCP manda MCP-Protocol-Version
//           dopo la presentazione. I client senza User-Agent con poche intestazioni non mandano
//           Connection (HttpClient di .NET 5+ dell'SDK C#, reqwest di Rust di rmcp) e mettono un altro
//           Content-Type ("; charset=utf-8" di .NET) o un altro Accept (rmcp: "text/event-stream,
//           application/json"): bastava un sottoinsieme delle intestazioni del ponte e venivano presi
//           per lui. Cosi' il ponte vecchio si riconosce anche quando Claude Desktop resta aperto mentre
//           il programma si aggiorna o si riavvia, e arrivano solo tools/list, tools/call... Questo
//           riconoscimento dalle sole intestazioni NON e' sicuro (sicuro: false): avviaServerMcp lo
//           ignora se in quell'avvio l'ultimo segno sicuro era il ponte di oggi. Una presentazione
//           (initialize) con quelle intestazioni e' sicura solo se viene da Claude Desktop (clientInfo
//           "claude-ai"), altrimenti non e' il ponte. Il controllo del ponte non conta come contatto.
// ENGLISH: does the request come from the Claude Desktop extension's bridge (electron/claude-bridge.cjs)?
//          Answers { impronta, sicuro } or null. Today's bridge sends X-ITM-Bridge (its file's
//          fingerprint); a value that is not a fingerprint counts as an empty fingerprint, i.e. "old
//          bridge". Bridges older than 2.0.4 do not send it. Their check carries X-ITM-Check, which only
//          the bridge sends: a sure sign. Their other requests are recognised by the headers, which the
//          bridge always sends THE SAME with Node's http: EXACTLY Content-Type "application/json",
//          Accept "application/json, text/event-stream", Authorization and Content-Length, plus Host and
//          Connection (keep-alive or close) added by Node; all of them, and no other. mcp-remote, Claude
//          Code, Cursor, the official MCP client and curl always send a User-Agent (mcp-remote 0.15:
//          "undici"/"node", plus Accept-Language, Sec-Fetch-Mode, Accept-Encoding, MCP-Method), and a
//          client following the MCP rules sends MCP-Protocol-Version after the introduction. The
//          User-Agent-less clients with few headers send no Connection (.NET 5+ HttpClient of the C#
//          SDK, Rust's reqwest of rmcp) and put another Content-Type (.NET's "; charset=utf-8") or
//          another Accept (rmcp: "text/event-stream, application/json"): a subset of the bridge's
//          headers was enough and they were taken for it. So the old bridge is recognised also when
//          Claude Desktop stays open while the program updates or restarts, and only tools/list,
//          tools/call... arrive. This recognition from the headers alone is NOT sure (sicuro: false):
//          avviaServerMcp ignores it if, in that start, the last sure sign was today's bridge. An
//          introduction (initialize) with those headers is sure only if it comes from Claude Desktop
//          (clientInfo "claude-ai"), otherwise it is not the bridge. The bridge's check is no contact.
const IMPRONTA_PONTE = /^[0-9a-f]{16}$/;
const INTESTAZIONI_PONTE_VECCHIO = ['host', 'connection', 'content-type', 'accept', 'authorization', 'content-length'];
const intestazioniDelPonteVecchio = (h) => {
    const nomi = Object.keys(h);
    return nomi.length === INTESTAZIONI_PONTE_VECCHIO.length
        && INTESTAZIONI_PONTE_VECCHIO.every((nome) => typeof h[nome] === 'string')
        && h['content-type'] === 'application/json'
        && h.accept === 'application/json, text/event-stream';
};
export const riconosciPonte = (intestazioni, corpo) => {
    const h = intestazioni || {};
    const dichiarata = h['x-itm-bridge'];
    if (dichiarata !== undefined) return { impronta: typeof dichiarata === 'string' && IMPRONTA_PONTE.test(dichiarata) ? dichiarata : '', sicuro: true };
    if (h['x-itm-check'] === '1') return { impronta: '', sicuro: true };
    if (!intestazioniDelPonteVecchio(h)) return null;
    if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo) || typeof corpo.method !== 'string') return null;
    if (corpo.method === 'initialize') {
        const presentazione = corpo.params && corpo.params.clientInfo;
        return presentazione && presentazione.name === 'claude-ai' ? { impronta: '', sicuro: true } : null;
    }
    return { impronta: '', sicuro: false };
};

const rispondi = (res, codice, messaggio) => {
    if (res.headersSent) return;
    res.writeHead(codice, { 'Content-Type': 'application/json' });
    res.write(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message: messaggio }, id: null }));
    res.end();
};

// ITALIANO: nel protocollo "arguments" di una chiamata a uno strumento e' facoltativo, ma la libreria
//           rifiuta la chiamata se manca, anche per gli strumenti senza campi obbligatori
//           (list_project_tags, list_photos). Chi lo lascia fuori vale come chi manda {}; un valore
//           sbagliato (null, un testo) resta com'e' e viene rifiutato.
// ENGLISH: in the protocol the "arguments" of a tool call is optional, but the library rejects the call
//          when it is missing, even for the tools with no required fields (list_project_tags,
//          list_photos). Leaving it out counts as sending {}; a wrong value (null, a text) stays as it
//          is and is rejected.
const completaArgomenti = (corpo) => {
    for (const m of Array.isArray(corpo) ? corpo : [corpo]) {
        const parametri = m && m.method === 'tools/call' ? m.params : null;
        if (parametri && typeof parametri === 'object' && !Array.isArray(parametri) && parametri.arguments === undefined) parametri.arguments = {};
    }
};

// ITALIANO: avvia il server. Risponde con { porta, chiudi } oppure rifiuta (es. porta occupata).
//           Modalita' "senza sessione": ogni richiesta ha il suo server e il suo trasporto, quindi
//           nessuna linea resta aperta e "un'AI e' collegata" si puo' sapere solo dalle richieste:
//           `contatto` (facoltativo) si chiama a ogni richiesta col codice giusto.
// ENGLISH: starts the server. Resolves with { porta, chiudi } or rejects (e.g. port in use).
//          "Stateless" mode: every request gets its own server and transport, so no line stays
//          open and "an AI is connected" can only be told from the requests: `contatto`
//          (optional) is called on every request with the right token.
// ITALIANO: `ponte` (facoltativo) si chiama con { impronta } per ogni richiesta col codice giusto che
//           viene dal ponte dell'estensione per Claude Desktop (vedi riconosciPonte), anche per il suo
//           controllo, che invece non conta come contatto; tranne le richieste riconosciute solo dalle
//           intestazioni dopo un segno sicuro del ponte di oggi (vedi ultimoPonteSicuro).
// ENGLISH: `ponte` (optional) is called with { impronta } for every request with the right token that
//          comes from the Claude Desktop extension's bridge (see riconosciPonte), its check included,
//          which instead does not count as a contact; except the requests recognised only by the
//          headers after a sure sign of today's bridge (see ultimoPonteSicuro).
// ITALIANO: `ultimoPonteSicuro`: l'impronta dell'ultimo segno sicuro del ponte in questo avvio (null =
//           nessuno). Se e' il ponte di oggi (impronta piena), una richiesta che somiglia soltanto al
//           ponte di prima non lo sostituisce: un client sconosciuto con le stesse intestazioni non fa
//           accendere e spegnere l'avviso. Se e' un ponte di prima, o non c'e' (programma riavviato con
//           Claude Desktop rimasto aperto), le richieste con le intestazioni del ponte di prima contano.
// ENGLISH: `ultimoPonteSicuro`: the fingerprint of the bridge's last sure sign in this start (null =
//          none). If it is today's bridge (full fingerprint), a request that only looks like the
//          earlier bridge does not replace it: an unknown client with the same headers does not make
//          the notice flash on and off. If it is an earlier bridge, or there is none (program restarted
//          with Claude Desktop left open), the requests with the earlier bridge's headers count.
export const avviaServerMcp = ({ porta, codice, chiedi, versione, contatto, ponte }) => new Promise((risolvi, rifiuta) => {
    let ultimoPonteSicuro = null;
    const httpServer = http.createServer(async (req, res) => {
        try {
            const percorso = String(req.url || '').split('?')[0];
            // ITALIANO: l'indirizzo NON contiene "mcp": l'antivirus Avast intercetta il traffico locale
            //           sugli indirizzi con "mcp" e lo riscrive male (dichiara "chunked" senza dividere il
            //           corpo), e i client rifiutano la risposta. Visto il 15/10/2026 sul PC del proprietario.
            // ENGLISH: the path does NOT contain "mcp": the Avast antivirus intercepts local traffic on
            //          paths with "mcp" and rewrites it wrongly (declares "chunked" without chunking the
            //          body), and clients reject the response. Seen on 15/10/2026 on the owner's PC.
            if (percorso !== PERCORSO_MCP) return rispondi(res, 404, 'Not found');
            const portaVera = httpServer.address() && httpServer.address().port;
            if (!richiestaLocale(req.headers, portaVera)) return rispondi(res, 403, 'Forbidden');
            const autorizzazione = String(req.headers.authorization || '');
            if (!autorizzazione.startsWith('Bearer ') || !stessoCodice(autorizzazione.slice(7), codice)) {
                res.setHeader('WWW-Authenticate', 'Bearer');
                return rispondi(res, 401, 'Unauthorized');
            }
            if (req.method !== 'POST') return rispondi(res, 405, 'Method not allowed');
            // ITALIANO: il controllo del ponte dell'estensione per Claude non e' un'AI che si fa viva.
            // ENGLISH: the Claude extension bridge's check is not an AI showing up.
            if (typeof contatto === 'function' && req.headers['x-itm-check'] !== '1') { try { contatto(); } catch (_) { } }
            const corpo = await leggiCorpo(req);
            completaArgomenti(corpo);
            if (typeof ponte === 'function') {
                const visto = riconosciPonte(req.headers, corpo);
                if (visto && visto.sicuro) ultimoPonteSicuro = visto.impronta;
                if (visto && (visto.sicuro || !ultimoPonteSicuro)) { try { ponte({ impronta: visto.impronta }); } catch (_) { } }
            }
            // ITALIANO: il trasporto "web standard" della libreria, con la risposta scritta qui. Il
            //           convertitore Node incluso nella libreria, una volta impacchettato, dichiarava
            //           "chunked" senza dividere il corpo, e i client rifiutavano la risposta.
            // ENGLISH: the library's "web standard" transport, with the response written here. The
            //          library's bundled Node adapter declared "chunked" without chunking the body,
            //          and clients rejected the response.
            const server = creaServerMcp(chiedi, versione);
            const trasporto = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
            try {
                await server.connect(trasporto);
                const intestazioni = new Headers();
                for (const [nome, valore] of Object.entries(req.headers)) {
                    if (valore === undefined || ['host', 'content-length', 'connection', 'transfer-encoding'].includes(nome)) continue;
                    intestazioni.set(nome, Array.isArray(valore) ? valore.join(', ') : String(valore));
                }
                const richiesta = new Request(`http://127.0.0.1:${portaVera}${PERCORSO_MCP}`, { method: 'POST', headers: intestazioni, body: JSON.stringify(corpo ?? null) });
                const risposta = await trasporto.handleRequest(richiesta, { parsedBody: corpo });
                const contenuto = Buffer.from(await risposta.arrayBuffer());
                const uscita = {};
                risposta.headers.forEach((valore, nome) => {
                    if (!['content-length', 'transfer-encoding', 'connection'].includes(nome)) uscita[nome] = valore;
                });
                // ITALIANO: risposta a blocchi ("chunked"), SENZA lunghezza dichiarata: Avast riscrive le
                //           risposte MCP con la lunghezza e le rompe (vedi sopra); quelle a blocchi le
                //           lascia passare intatte. Provato il 15/10/2026 sul PC del proprietario.
                // ENGLISH: chunked response, WITHOUT a declared length: Avast rewrites MCP responses that
                //          carry a length and breaks them (see above); chunked ones pass untouched.
                res.writeHead(risposta.status, uscita);
                if (contenuto.length > 0) res.write(contenuto);
                res.end();
            } finally {
                trasporto.close().catch(() => {});
                server.close().catch(() => {});
            }
        } catch (e) {
            rispondi(res, e && e.codice ? e.codice : 500, e && e.codice ? e.message : 'Internal error');
        }
    });
    httpServer.on('error', rifiuta);
    httpServer.listen(porta, '127.0.0.1', () => {
        httpServer.off('error', rifiuta);
        httpServer.on('error', (e) => console.error('[MCP] server error', e));
        risolvi({
            porta: httpServer.address().port,
            chiudi: () => new Promise((fatto) => { httpServer.closeAllConnections?.(); httpServer.close(() => fatto()); }),
        });
    });
});

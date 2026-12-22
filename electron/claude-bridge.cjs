/* ITALIANO: IL PONTE DELL'ESTENSIONE PER CLAUDE DESKTOP
   Questo file non gira dentro il programma: finisce come server/index.js nel file .mcpb che il
   programma salva (src/utils/claudeExtension.ts) e lo avvia Claude Desktop col suo Node.js.
   Claude parla con le estensioni su stdin/stdout, il server MCP del programma parla HTTP: il ponte
   porta ogni messaggio di qua e di la'. Niente dipendenze: deve stare in un solo file.
   Se il programma e' chiuso non esce, come fa mcp-remote: resta vivo e offre gli stessi strumenti del
   programma, che chiamati spiegano cosa manca. Cosi' l'elenco che Claude legge all'avvio e' sempre
   quello giusto, per tutte le chat, e appena il programma si apre funzionano senza aprirne di nuove.

   ENGLISH: THE BRIDGE OF THE CLAUDE DESKTOP EXTENSION
   This file does not run inside the program: it ends up as server/index.js in the .mcpb file the
   program saves (src/utils/claudeExtension.ts), and Claude Desktop starts it with its own Node.js.
   Claude talks to extensions over stdin/stdout, the program's MCP server talks HTTP: the bridge
   carries each message across. No dependencies: it has to fit in one file.
   If the program is closed it does not exit, as mcp-remote does: it stays alive and offers the program's
   own tools, which explain what is missing when called. So the list Claude reads at start-up is always
   the right one, for every chat, and once the program opens they work with no need for a new chat. */
'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');

const INDIRIZZO = new URL(process.env.ITM_URL || 'http://127.0.0.1:37620/images-tag-manager');
// ITALIANO: chi incolla il codice puo' portarsi dietro "Bearer " dalla configurazione a mano.
// ENGLISH: whoever pastes the token may bring "Bearer " along from the manual configuration.
const CODICE = String(process.env.ITM_TOKEN || '').trim().replace(/^Bearer\s+/i, '');
const ATTESA_RISPOSTA_MS = 120000;
const GIRO_CONTROLLO_MS = Number(process.env.ITM_CHECK_MS) || 5000;
// ITALIANO: lo strumento che i ponti fino alla 2.0.4 offrivano da solo a programma chiuso. Non si offre piu' (le
//           chat che tengono l'elenco preso all'avvio di Claude restavano con quello e basta), ma una chat
//           vecchia puo' ancora chiamarlo: vedi gestisci.
// ENGLISH: the tool that bridges up to 2.0.4 offered alone with the program closed. It is no longer offered
//          (the chats keeping the list read when Claude started were left with only that one), but an old
//          chat may still call it: see gestisci.
const STRUMENTO_STATO = 'images_tag_manager_status';
// ITALIANO: gli strumenti del programma, offerti quando non risponde. Non si scrivono a mano: li mette
//           node scripts/update-bridge-tools.mjs, e scripts/test-claude-extension.mjs controlla che siano uguali.
// ENGLISH: the program's tools, offered when it does not answer. Not written by hand: they are put here by
//          node scripts/update-bridge-tools.mjs, and scripts/test-claude-extension.mjs checks that they match.
// <tools>
const STRUMENTI = [
    {"name":"list_photos","title":"List photos","description":"Lists the photos open in Images Tag Manager (trashed ones excluded) with their id, file name, folder, current tags and whether they have unsaved changes. A photo marked txt_unreadable has a .txt that could not be read when it was opened: \"Save Changes\" does not write it. Optional filters: tags that must all be present, or only photos without tags. With tags or untagged_only the list is computed again at every call from the current tags: a photo whose tags you change leaves it only if it no longer matches the filter, so changing tags while you page through it makes you skip or repeat photos. To work through a long list, first read all its pages without changing anything (advance offset by the number of photos returned, and stop when a page comes back empty or offset reaches total), note the ids, and only then change the tags of those ids.","inputSchema":{"type":"object","properties":{"tags":{"type":"array","items":{"type":"string","minLength":1,"maxLength":4000},"maxItems":20,"description":"Only photos that have ALL these tags (case-insensitive)."},"untagged_only":{"type":"boolean","description":"Only photos with no tags. Photos you tag leave this list, photos you leave untagged stay in it: read all its pages and note the ids before you start tagging."},"offset":{"type":"integer","minimum":0,"description":"Skip this many photos of the list. To read the next page, advance it by the number of photos returned; stop when a page comes back empty. With tags or untagged_only read all the pages before you change any tags, because the list is computed again at every call."},"limit":{"type":"integer","minimum":1,"maximum":500,"description":"Default 100."}},"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"},"annotations":{"readOnlyHint":true},"execution":{"taskSupport":"forbidden"}},
    {"name":"get_photo","title":"Get photo","description":"Returns one photo as an image (resized to at most 1024 px, JPEG, with its hidden metadata such as GPS removed) together with its current tags.","inputSchema":{"type":"object","properties":{"id":{"type":"string","minLength":1,"maxLength":500}},"required":["id"],"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"},"annotations":{"readOnlyHint":true},"execution":{"taskSupport":"forbidden"}},
    {"name":"list_project_tags","title":"List project tags","description":"Lists every tag used by the open photos with how many photos use it, plus the trigger words that the program always keeps first (change them with add_trigger_words and remove_trigger_words).","inputSchema":{"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{}},"annotations":{"readOnlyHint":true},"execution":{"taskSupport":"forbidden"}},
    {"name":"set_tags","title":"Set tags","description":"Replaces all the tags of one photo. Trigger words are kept and put first automatically; duplicates differing only in case are merged. A comma inside a tag splits it into separate tags (in the .txt files the comma separates tags), so write a sentence caption without commas. Changes stay in the program only: nothing is written to disk until the user presses \"Save Changes\".","inputSchema":{"type":"object","properties":{"id":{"type":"string","minLength":1,"maxLength":500},"tags":{"type":"array","items":{"type":"string","minLength":1,"maxLength":4000},"maxItems":300}},"required":["id","tags"],"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"},"annotations":{"readOnlyHint":false,"destructiveHint":false,"idempotentHint":true},"execution":{"taskSupport":"forbidden"}},
    {"name":"add_tags","title":"Add tags","description":"Adds tags to one or more photos, keeping the tags they already have. A comma inside a tag splits it into separate tags (in the .txt files the comma separates tags), so write a sentence caption without commas. Changes stay in the program only: nothing is written to disk until the user presses \"Save Changes\".","inputSchema":{"type":"object","properties":{"ids":{"type":"array","items":{"type":"string","minLength":1,"maxLength":500},"minItems":1,"maxItems":5000},"tags":{"type":"array","items":{"type":"string","minLength":1,"maxLength":4000},"minItems":1,"maxItems":100}},"required":["ids","tags"],"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"},"annotations":{"readOnlyHint":false,"destructiveHint":false,"idempotentHint":true},"execution":{"taskSupport":"forbidden"}},
    {"name":"remove_tags","title":"Remove tags","description":"Removes tags (case-insensitive) from one or more photos. Trigger words cannot be removed this way: use remove_trigger_words. A comma inside a tag splits it here too: each piece is removed on its own. Changes stay in the program only: nothing is written to disk until the user presses \"Save Changes\".","inputSchema":{"type":"object","properties":{"ids":{"type":"array","items":{"type":"string","minLength":1,"maxLength":500},"minItems":1,"maxItems":5000},"tags":{"type":"array","items":{"type":"string","minLength":1,"maxLength":4000},"minItems":1,"maxItems":100}},"required":["ids","tags"],"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"},"annotations":{"readOnlyHint":false,"destructiveHint":false,"idempotentHint":true},"execution":{"taskSupport":"forbidden"}},
    {"name":"add_trigger_words","title":"Add trigger words","description":"Adds trigger words to the \"Global Trigger Words\" box of the program, exactly as if the user typed them there: each one is put first in the tags of every loaded photo (the ones in the trash too) and of the photos opened later, and goes first in their .txt files when the user saves (not in a .txt that could not be read when the photo was opened). A photo that already has the word, in any case, keeps a single copy spelled as in the box. Words already in the box (case-insensitive) are skipped. Answers with the trigger words after the change, how many open photos changed (txt_unreadable lists those whose .txt could not be read) and, if any, how many photos in the trash changed. With photos loaded (even only in the trash) the user can undo it with Ctrl+Z; with no photo loaded at all only the box changes, it is not an undo step and Ctrl+Z does not take it back. A comma inside a word splits it into separate trigger words, as when the user pastes them. Changes stay in the program only: nothing is written to disk until the user presses \"Save Changes\".","inputSchema":{"type":"object","properties":{"words":{"type":"array","items":{"type":"string","minLength":1,"maxLength":4000},"minItems":1,"maxItems":100,"description":"The trigger words to add, for example [\"ohwx\"]."}},"required":["words"],"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"},"annotations":{"readOnlyHint":false,"destructiveHint":false,"idempotentHint":true},"execution":{"taskSupport":"forbidden"}},
    {"name":"remove_trigger_words","title":"Remove trigger words","description":"Removes trigger words (case-insensitive) from the \"Global Trigger Words\" box of the program, exactly as if the user removed them there. With photos loaded, the word also leaves the tags of every photo that has it, the ones in the trash too, even where the user had typed it by hand. With no photo loaded at all only the box changes. Answers with the trigger words after the change, how many open photos changed (txt_unreadable lists those whose .txt could not be read) and, if any, how many photos in the trash changed. With photos loaded (even only in the trash) the user can undo it with Ctrl+Z; with no photo loaded at all only the box changes, it is not an undo step and Ctrl+Z does not take it back. A comma inside a word splits it into separate trigger words, as when the user pastes them. Changes stay in the program only: nothing is written to disk until the user presses \"Save Changes\".","inputSchema":{"type":"object","properties":{"words":{"type":"array","items":{"type":"string","minLength":1,"maxLength":4000},"minItems":1,"maxItems":100,"description":"The trigger words to remove."}},"required":["words"],"additionalProperties":false,"$schema":"http://json-schema.org/draft-07/schema#"},"annotations":{"readOnlyHint":false,"destructiveHint":false,"idempotentHint":true},"execution":{"taskSupport":"forbidden"}},
];
// </tools>
// ITALIANO: l'impronta di questo file (i primi 16 caratteri dello SHA-256), mandata a ogni richiesta
//           in X-ITM-Bridge. L'estensione non si aggiorna con il programma: il programma confronta
//           l'impronta con quella del ponte che salverebbe oggi (src/utils/claudeExtension.ts) e, se
//           e' diversa, dice di salvare di nuovo l'estensione. Si calcola dal file e non si scrive a
//           mano, cosi' nessuno deve ricordarsi di cambiarla quando il ponte cambia.
// ENGLISH: the fingerprint of this file (the first 16 characters of its SHA-256), sent on every
//          request in X-ITM-Bridge. The extension does not update with the program: the program
//          compares the fingerprint with the one of the bridge it would save today
//          (src/utils/claudeExtension.ts) and, if different, says to save the extension again. It is
//          computed from the file, not written by hand, so nobody has to remember to change it.
const IMPRONTA = (() => {
    try { return crypto.createHash('sha256').update(fs.readFileSync(__filename)).digest('hex').slice(0, 16); } catch (_) { return 'unknown'; }
})();

const scrivi = (messaggio) => process.stdout.write(JSON.stringify(messaggio) + '\n');

// ITALIANO: una richiesta al programma: risolve sempre, con { stato, corpo } o con { guasto }.
//           `controllo`: la prova del ponte stesso, che il programma non conta come contatto di
//           un'AI (altrimenti il semaforino diventerebbe verde da solo).
// ENGLISH: one request to the program: it always resolves, with { stato, corpo } or { guasto }.
//          `controllo`: the bridge's own check, which the program does not count as an AI's
//          contact (otherwise the light would turn green by itself).
const chiama = (messaggio, controllo = false) => new Promise((risolvi) => {
    const corpo = Buffer.from(JSON.stringify(messaggio));
    let richiesta;
    // ITALIANO: un codice incollato con caratteri che un'intestazione non accetta fa lanciare
    //           http.request subito: senza questa presa Claude non avrebbe nessuna risposta.
    // ENGLISH: a token pasted with characters a header does not accept makes http.request throw at
    //          once: without this catch Claude would get no answer at all.
    try {
        richiesta = http.request({
            hostname: INDIRIZZO.hostname, port: INDIRIZZO.port, path: INDIRIZZO.pathname, method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json, text/event-stream',
                Authorization: `Bearer ${CODICE}`,
                'Content-Length': corpo.length,
                'X-ITM-Bridge': IMPRONTA,
                ...(controllo ? { 'X-ITM-Check': '1' } : {}),
            },
        }, (risposta) => {
            const pezzi = [];
            risposta.on('data', (pezzo) => pezzi.push(pezzo));
            risposta.on('end', () => risolvi({ stato: risposta.statusCode, corpo: Buffer.concat(pezzi).toString('utf8') }));
            risposta.on('error', (e) => risolvi({ guasto: e.message }));
        });
    } catch (e) {
        risolvi({ guasto: e.message, codiceRotto: e.code === 'ERR_INVALID_CHAR' });
        return;
    }
    richiesta.setTimeout(ATTESA_RISPOSTA_MS, () => richiesta.destroy(new Error('timeout')));
    richiesta.on('error', (e) => risolvi({ guasto: e.message }));
    richiesta.end(corpo);
});

// ITALIANO: il testo e' in inglese perche' lo legge l'AI, che poi lo dice nella lingua di chi usa Claude.
// ENGLISH: the text is in English because the AI reads it, then says it in the language of the Claude user.
const spiegazione = (esito) => {
    if (esito.codiceRotto) return 'The secret token pasted in Claude contains characters a token cannot have. Ask the user to copy it again from Images Tag Manager for LORAs (Settings, MCP server) and paste it in Claude: Settings, Extensions, Images Tag Manager for LORAs, Configure.';
    if (esito.stato === 401) return 'The secret token is wrong or old. Ask the user to copy it from Images Tag Manager for LORAs (Settings, MCP server) and paste it in Claude: Settings, Extensions, Images Tag Manager for LORAs, Configure.';
    if (esito.guasto !== undefined) return `Images Tag Manager for LORAs does not answer at ${INDIRIZZO.href}. Ask the user to open the program and switch on the MCP server in its Settings.`;
    return `Images Tag Manager for LORAs answered with error ${esito.stato}. Ask the user to close and reopen the program.`;
};

const riuscita = (esito) => esito.guasto === undefined && esito.stato >= 200 && esito.stato < 300;
// ITALIANO: "il programma non c'e'": non risponde, il codice e' sbagliato o lui stesso si e' guastato.
//           Gli altri errori (400, 403, 404...) sono risposte vere e passano a Claude come sono.
// ENGLISH: "the program is not there": it does not answer, the token is wrong or it broke itself.
//          The other errors (400, 403, 404...) are real answers and reach Claude as they are.
const assente = (esito) => esito.guasto !== undefined || esito.stato === 401 || esito.stato >= 500;

// ITALIANO: dopo un guasto si riprova ogni pochi secondi; quando il programma risponde, Claude rilegge gli
//           strumenti. Serve se il programma e' piu' nuovo dell'estensione e ne ha di piu': gli altri
//           funzionano gia', anche nelle chat che non rileggono l'elenco.
// ENGLISH: after a failure it tries again every few seconds; when the program answers, Claude reads the tools
//          again. It matters when the program is newer than the extension and has more of them: the others
//          already work, also in the chats that do not read the list again.
let controllo = null;
const tieniDOcchio = () => {
    if (controllo) return;
    controllo = setInterval(async () => {
        if (!riuscita(await chiama({ jsonrpc: '2.0', id: 'itm-check', method: 'ping' }, true)) || !controllo) return;
        clearInterval(controllo);
        controllo = null;
        scrivi({ jsonrpc: '2.0', method: 'notifications/tools/list_changed' });
    }, GIRO_CONTROLLO_MS);
    controllo.unref();
};

// ITALIANO: la risposta quando il programma non c'e', per i metodi che Claude non deve veder fallire.
// ENGLISH: the answer when the program is not there, for the methods Claude must not see failing.
const rispostaSenzaProgramma = (messaggio, esito) => {
    const { id, method, params } = messaggio;
    if (method === 'initialize') {
        return { jsonrpc: '2.0', id, result: {
            protocolVersion: params && params.protocolVersion,
            capabilities: { tools: { listChanged: true } },
            serverInfo: { name: 'images-tag-manager', version: '0' },
        } };
    }
    if (method === 'ping') return { jsonrpc: '2.0', id, result: {} };
    if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: STRUMENTI } };
    if (method === 'tools/call') {
        return { jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: spiegazione(esito) }] } };
    }
    return { jsonrpc: '2.0', id, error: { code: -32000, message: spiegazione(esito) } };
};

const gestisci = async (messaggio) => {
    const attesaRisposta = messaggio.id !== undefined && messaggio.id !== null;
    // ITALIANO: lo strumento di stato esiste solo qui nel ponte: una chat rimasta con l'elenco vecchio
    //           lo richiama anche a programma aperto, e il server risponderebbe "Tool not found". Il
    //           ponte prova il programma (senza contarlo come contatto) e risponde da solo.
    // ENGLISH: the status tool exists only here in the bridge: a chat left with the old list calls it
    //          even with the program open, and the server would answer "Tool not found". The bridge
    //          checks the program (without counting it as a contact) and answers by itself.
    if (messaggio.method === 'tools/call' && messaggio.params && messaggio.params.name === STRUMENTO_STATO && attesaRisposta) {
        const prova = await chiama({ jsonrpc: '2.0', id: 'itm-check', method: 'ping' }, true);
        if (riuscita(prova)) {
            scrivi({ jsonrpc: '2.0', id: messaggio.id, result: { content: [{ type: 'text', text: 'Images Tag Manager for LORAs is connected now. Use its tools: list_photos, get_photo, list_project_tags, set_tags, add_tags, remove_tags, add_trigger_words, remove_trigger_words. If they are not in your tool list, ask the user to open a new chat in Claude.' }] } });
            return;
        }
        if (assente(prova)) {
            if (!prova.codiceRotto) tieniDOcchio();
            scrivi(rispostaSenzaProgramma(messaggio, prova));
            return;
        }
    }
    const esito = await chiama(messaggio);
    if (assente(esito)) {
        // ITALIANO: un codice illeggibile non si aggiusta da solo: inutile riprovare.
        // ENGLISH: an unreadable token does not fix itself: no point trying again.
        if (!esito.codiceRotto) tieniDOcchio();
        if (attesaRisposta) scrivi(rispostaSenzaProgramma(messaggio, esito));
        return;
    }
    if (!attesaRisposta) return;
    let risposta = null;
    try { risposta = esito.corpo ? JSON.parse(esito.corpo) : null; } catch (_) { }
    // ITALIANO: un errore vero del programma (400, 403, 404...): Claude lo riceve sempre, con l'id
    //           della sua domanda (il server lo manda con "id": null) e con cosa fare. Anche senza
    //           corpo: altrimenti Claude aspetterebbe fino al suo limite.
    // ENGLISH: a real error from the program (400, 403, 404...): Claude always gets it, with its
    //          question's id (the server sends it with "id": null) and what to do. Even without a
    //          body: otherwise Claude would wait until its own limit.
    if (!riuscita(esito)) {
        const motivo = (risposta && risposta.error && risposta.error.message) || `HTTP ${esito.stato}`;
        scrivi({ jsonrpc: '2.0', id: messaggio.id, error: { code: (risposta && risposta.error && risposta.error.code) || -32603,
            message: `Images Tag Manager for LORAs refused the request (${motivo}). Ask the user to save the Claude extension again from the program's MCP settings and install it again.` } });
        return;
    }
    if (!risposta) {
        scrivi({ jsonrpc: '2.0', id: messaggio.id, error: { code: -32603, message: 'The program sent an answer that cannot be read.' } });
        return;
    }
    // ITALIANO: senza questa promessa Claude ignorerebbe l'avviso degli strumenti cambiati.
    // ENGLISH: without this promise Claude would ignore the changed tools notice.
    if (messaggio.method === 'initialize' && risposta.result && risposta.result.capabilities) {
        risposta.result.capabilities.tools = { ...risposta.result.capabilities.tools, listChanged: true };
    }
    scrivi(risposta);
};

// ITALIANO: l'AI puo' mandare piu' chiamate insieme, e ognuna viaggia su una linea sua: set_tags e add_tags
//           sulla stessa foto arrivavano al programma anche al contrario, e il tag aggiunto si perdeva. Una
//           modifica parte quindi quando la precedente e' finita, bene o male; una lettura aspetta le modifiche
//           arrivate prima di lei, ma non ne ferma altre. Uno strumento che questo elenco non conosce (programma
//           piu' nuovo) vale come modifica. Il resto (presentazione, ping, elenco, stato) non aspetta.
//           Una chiamata annullata mentre e' in fila non parte piu'.
// ENGLISH: the AI can send several calls at once, and each travels on a line of its own: set_tags and add_tags
//          on the same photo also reached the program the other way round, and the added tag was lost. So a
//          change leaves when the previous one is over, well or badly; a read waits for the changes that came
//          before it, but holds no other. A tool this list does not know (newer program) counts as a change.
//          The rest (introduction, ping, list, status) does not wait.
//          A call cancelled while in the queue never leaves.
const LETTURE = new Set(STRUMENTI.filter((s) => s.annotations && s.annotations.readOnlyHint).map((s) => s.name));
const inFila = new Set();
let ultimaModifica = Promise.resolve();
const smista = async (messaggio) => {
    const { method, params } = messaggio;
    if (method === 'notifications/cancelled' && params) {
        for (const m of inFila) if (m.id === params.requestId) inFila.delete(m);
    }
    const nome = params && params.name;
    if (method !== 'tools/call' || nome === STRUMENTO_STATO) return gestisci(messaggio);
    inFila.add(messaggio);
    // ITALIANO: il posto in fila si prende qui, prima di ogni attesa: e' l'ordine delle righe lette.
    // ENGLISH: the place in the queue is taken here, before any wait: it is the order of the lines read.
    const turno = ultimaModifica.then(() => (inFila.delete(messaggio) ? gestisci(messaggio) : undefined));
    if (!LETTURE.has(nome)) ultimaModifica = turno.catch(() => { });
    return turno;
};

const leggiRiga = (riga) => {
    if (!riga.trim()) return;
    let messaggio;
    try { messaggio = JSON.parse(riga); } catch (_) {
        scrivi({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
        return;
    }
    smista(messaggio).catch((e) => console.error('[bridge]', e));
};
// ITALIANO: un messaggio finisce solo con \n. Non usare node:readline: va a capo anche su U+2028 e U+2029,
//           che JSON.stringify lascia nei testi (una didascalia copiata dal web), e la richiesta spezzata non
//           riceveva risposta. setEncoding tiene interi i caratteri tagliati fra due pezzi.
// ENGLISH: a message ends with \n only. Do not use node:readline: it also breaks on U+2028 and U+2029, which
//          JSON.stringify leaves in texts (a caption copied from the web), and the split request got no
//          answer. setEncoding keeps whole the characters cut between two chunks.
let resto = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (pezzo) => {
    const righe = (resto + pezzo).split('\n');
    resto = righe.pop();
    righe.forEach(leggiRiga);
});
for (const fine of ['end', 'close']) process.stdin.on(fine, () => process.exit(0));

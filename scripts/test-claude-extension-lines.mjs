/* ITALIANO: PROVA DELLE RIGHE LETTE DAL PONTE DELL'ESTENSIONE PER CLAUDE DESKTOP
   Su stdin i messaggi MCP sono uno per riga, e la riga finisce solo con \n. Il ponte
   (electron/claude-bridge.cjs) usava node:readline, che va a capo anche su U+2028 e U+2029: due
   caratteri invisibili che arrivano copiando una didascalia da una pagina web, e che JSON.stringify
   lascia come sono. Una add_tags che ne conteneva uno veniva spezzata in due «Parse error» senza id, non
   arrivava al programma, e Claude aspettava una risposta che non c'era.
   Si avvia il ponte vero contro un programma finto e si controlla che ogni richiesta arrivi intera e
   riceva la risposta col suo id; poi i casi vicini: un carattere accentato spezzato fra due scritture,
   piu' righe in una scrittura, \r\n, righe vuote, una riga davvero rotta, e l'uscita quando Claude chiude.
   Uso:  node scripts/test-claude-extension-lines.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE LINES READ BY THE CLAUDE DESKTOP EXTENSION'S BRIDGE
   On stdin MCP messages come one per line, and the line ends with \n only. The bridge
   (electron/claude-bridge.cjs) used node:readline, which also breaks on U+2028 and U+2029: two invisible
   characters that come along when a caption is copied from a web page, and that JSON.stringify leaves as
   they are. An add_tags holding one was split into two "Parse error" answers with no id, never reached
   the program, and Claude waited for an answer that was not there.
   The real bridge runs against a fake program, checking that each request arrives whole and gets the
   answer with its id; then the neighbouring cases: an accented character split between two writes,
   several lines in one write, \r\n, empty lines, a really broken line, and the exit when Claude closes.
   Usage:  node scripts/test-claude-extension-lines.mjs      (exits with code 1 if anything is off) */

import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
// ITALIANO: aspetta che una condizione diventi vera, o si arrende dopo 3 secondi.
// ENGLISH: waits for a condition to become true, or gives up after 3 seconds.
const finche = async (vale) => {
    for (let i = 0; i < 300 && !vale(); i++) await pausa(10);
    return vale();
};

// ITALIANO: il programma finto: tiene i tag arrivati per ogni id e risponde subito.
// ENGLISH: the fake program: it keeps the tags received for each id and answers at once.
const arrivati = new Map();
const finto = http.createServer((req, res) => {
    const pezzi = [];
    req.on('data', (d) => pezzi.push(d));
    req.on('end', () => {
        const m = JSON.parse(Buffer.concat(pezzi).toString('utf8'));
        arrivati.set(m.id, m.params && m.params.arguments && m.params.arguments.tags);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ jsonrpc: '2.0', id: m.id, result: { content: [] } }));
    });
});
await new Promise((r) => finto.listen(0, '127.0.0.1', r));

const figlio = spawn(process.execPath, [path.join(radice, 'electron/claude-bridge.cjs')], {
    env: { ...process.env, ITM_URL: `http://127.0.0.1:${finto.address().port}/images-tag-manager`, ITM_TOKEN: 'k'.repeat(32), ITM_CHECK_MS: '100000' },
    stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true,
});
let codice = 1;
try {
    const risposte = [];
    let resto = '';
    figlio.stdout.setEncoding('utf8');
    figlio.stdout.on('data', (pezzo) => {
        const righe = (resto + pezzo).split('\n');
        resto = righe.pop();
        for (const r of righe) risposte.push(JSON.parse(r));
    });
    const uscita = new Promise((r) => figlio.on('exit', (c) => r(c)));
    const riga = (id, tag) => JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'add_tags', arguments: { ids: ['a'], tags: [tag] } } });
    const risposta = (id) => risposte.some((r) => r.id === id && r.result);
    const errori = () => risposte.filter((r) => r.error).length;

    console.log('\n--- separatori di riga Unicode dentro un tag ---');
    const TAG = { 1: 'prima', 2: 'riga uno\u2028riga due', 3: 'riga uno\u2029riga due', 4: 'ultima' };
    for (const id of [1, 2, 3, 4]) figlio.stdin.write(riga(id, TAG[id]) + '\n');
    await finche(() => [1, 2, 3, 4].every(risposta));
    dice('ogni richiesta riceve la risposta col suo id', [true, true, true, true], [1, 2, 3, 4].map(risposta));
    dice('nessun «Parse error»', 0, errori());
    dice('al programma il testo arriva intero', [[TAG[2]], [TAG[3]]], [arrivati.get(2), arrivati.get(3)]);

    console.log('\n--- i casi vicini ---');
    // ITALIANO: la scrittura si taglia a meta' della "è" (due byte) e poi a meta' di un ideogramma (tre).
    // ENGLISH: the write is cut in the middle of the "è" (two bytes), then inside an ideogram (three).
    const byte = Buffer.from(riga(5, 'caffè 猫') + '\n', 'utf8');
    const e = byte.indexOf(Buffer.from('è', 'utf8')) + 1;
    const g = byte.indexOf(Buffer.from('猫', 'utf8')) + 2;
    for (const pezzo of [byte.subarray(0, e), byte.subarray(e, g), byte.subarray(g)]) { figlio.stdin.write(pezzo); await pausa(60); }
    await finche(() => risposta(5));
    dice('una riga arrivata in tre pezzi, tagliata dentro due caratteri', [true, ['caffè 猫']], [risposta(5), arrivati.get(5)]);
    figlio.stdin.write(riga(6, 'a') + '\n' + riga(7, 'b') + '\r\n\r\n  \n' + riga(8, 'c') + '\n');
    await finche(() => [6, 7, 8].every(risposta));
    dice('tre righe in una scrittura, con \\r\\n e righe vuote in mezzo', [true, true, true, 0], [...[6, 7, 8].map(risposta), errori()]);
    figlio.stdin.write('{"rotta\n' + riga(9, 'd') + '\n');
    await finche(() => risposta(9) && errori() > 0);
    dice('una riga davvero rotta: un solo «Parse error», e quella dopo risponde', [[-32700], true],
        [risposte.filter((r) => r.error).map((r) => r.error.code), risposta(9)]);

    console.log('\n--- quando Claude chiude ---');
    dice('il ponte e\' ancora acceso', null, figlio.exitCode);
    figlio.stdin.end();
    dice('chiuso stdin il ponte esce con codice 0', 0, await Promise.race([uscita, pausa(3000).then(() => 'ancora acceso')]));
    codice = esito();
} catch (e) {
    console.error(e);
    codice = 1;
} finally {
    try { figlio.kill(); } catch (_) { }
    finto.closeAllConnections();
    finto.close();
}
process.exit(codice);

/* ITALIANO: rimette nel ponte dell'estensione per Claude Desktop (electron/claude-bridge.cjs) l'elenco degli
   strumenti del server MCP. Il ponte lo offre quando il programma e' chiuso, quindi deve essere uguale a
   quello vero: lo si chiede al server (electron/mcp-server.src.mjs) acceso su una porta libera di 127.0.0.1.
   Va rilanciato quando si cambia uno strumento o una descrizione; scripts/test-claude-extension.mjs fallisce
   se l'elenco e' rimasto indietro. Con --check non scrive: esce con codice 1 se i due elenchi sono diversi.
   Uso:  node scripts/update-bridge-tools.mjs [--check]

   ENGLISH: puts the MCP server's tool list back into the Claude Desktop extension's bridge
   (electron/claude-bridge.cjs). The bridge offers it when the program is closed, so it must match the real
   one: it is asked of the server (electron/mcp-server.src.mjs), started on a free 127.0.0.1 port. Run it
   again when a tool or a description changes; scripts/test-claude-extension.mjs fails if the list was left
   behind. With --check it does not write: it exits with code 1 when the two lists differ.
   Usage:  node scripts/update-bridge-tools.mjs [--check] */

import * as esbuild from 'esbuild';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PONTE = path.join(radice, 'electron/claude-bridge.cjs');
const cartella = fs.mkdtempSync(path.join(os.tmpdir(), 'itm-strumenti-'));
const CODICE = 'u'.repeat(32);
try {
    const pacchetto = path.join(cartella, 'mcp-server.cjs');
    await esbuild.build({
        entryPoints: [path.join(radice, 'electron/mcp-server.src.mjs')],
        outfile: pacchetto, bundle: true, platform: 'node', format: 'cjs', target: 'node20', logLevel: 'silent',
    });
    const { avviaServerMcp } = createRequire(import.meta.url)(pacchetto);
    const server = await avviaServerMcp({ porta: 0, codice: CODICE, chiedi: async () => ({ risultato: [] }), versione: '0.0.0', contatto: () => { } });
    const risposta = await fetch(`http://127.0.0.1:${server.porta}/images-tag-manager`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${CODICE}` },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    const strumenti = (await risposta.json()).result.tools;
    await server.chiudi();
    if (!Array.isArray(strumenti) || strumenti.length === 0) throw new Error('the server listed no tools');

    const testo = fs.readFileSync(PONTE, 'utf8');
    const aCapo = testo.includes('\r\n') ? '\r\n' : '\n';
    const blocco = /(\/\/ <tools>\r?\n)[^]*?(\/\/ <\/tools>)/;
    if (!blocco.test(testo)) throw new Error('markers <tools> not found in electron/claude-bridge.cjs');
    const righe = ['const STRUMENTI = [', ...strumenti.map((s) => '    ' + JSON.stringify(s) + ','), '];'].join(aCapo);
    const nuovo = testo.replace(blocco, (_, apre, chiude) => apre + righe + aCapo + chiude);
    if (process.argv.includes('--check')) {
        if (nuovo !== testo) { console.log('The tool list in the bridge is out of date: run node scripts/update-bridge-tools.mjs'); process.exitCode = 1; }
        else console.log('Bridge tool list up to date: ' + strumenti.length);
    } else {
        if (nuovo !== testo) fs.writeFileSync(PONTE, nuovo);
        console.log((nuovo !== testo ? 'Bridge tool list updated: ' : 'Bridge tool list already up to date: ') + strumenti.map((s) => s.name).join(', '));
    }
} finally {
    fs.rmSync(cartella, { recursive: true, force: true });
}

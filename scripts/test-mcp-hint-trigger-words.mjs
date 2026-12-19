/* ITALIANO: PROVA CHE LA SPIEGAZIONE DEL SERVER MCP NOMINI ANCHE LE TRIGGER WORDS GLOBALI
   Il «?» della sezione MCP e' il testo che si legge per decidere se accendere il server: diceva solo
   che l'AI vede le foto e ne cambia i tag. Con add_trigger_words e remove_trigger_words l'AI cambia
   anche il riquadro delle trigger, che vale per tutte le foto caricate e per quelle aperte dopo.
   In ogni lingua il testo deve citare il riquadro con il nome che ha davvero.
   Uso:  node scripts/test-mcp-hint-trigger-words.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST THAT THE MCP SERVER EXPLANATION ALSO NAMES THE GLOBAL TRIGGER WORDS
   The "?" of the MCP section is what the user reads to decide whether to switch the server on: it only
   said that the AI sees the photos and changes their tags. With add_trigger_words and
   remove_trigger_words the AI also changes the trigger words box, which applies to every loaded photo
   and to the ones opened later. In every language the text must quote the box by its real name. */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const lingue = (await import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, 'src/constants.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'))).translations;
const codici = Object.keys(lingue);
const nomeRiquadro = (l) => lingue[l].globalTriggersPlaceholder.replace(/\.+$/, '');

console.log('\n--- premesse ---');
const server = fs.readFileSync(path.join(radice, 'electron/mcp-server.src.mjs'), 'utf8');
dice('il server offre i due strumenti delle trigger', [true, true], [/['"]add_trigger_words['"]/.test(server), /['"]remove_trigger_words['"]/.test(server)]);
dice('le lingue sono nove', 9, codici.length);
dice('il nome del riquadro non e\' vuoto in nessuna lingua', [], codici.filter(l => !nomeRiquadro(l).trim()));

console.log('\n--- la spiegazione del server MCP ---');
dice('cita il riquadro delle trigger con il suo nome, in tutte e nove le lingue', [], codici.filter(l => !lingue[l].mcpHint.includes(nomeRiquadro(l))));
dice('e dice ancora che sul disco serve «Salva Modifiche»', [], codici.filter(l => !lingue[l].mcpHint.includes(lingue[l].saveChanges)));
// ITALIANO: a galleria vuota Ctrl+Z non rimette le trigger: il testo non deve prometterlo.
// ENGLISH: with an empty gallery Ctrl+Z does not bring the triggers back: the text must not promise it.
dice('e non promette Ctrl+Z', [], codici.filter(l => /ctrl|strg/i.test(lingue[l].mcpHint)));

process.exit(esito());

/* ITALIANO: PROVA CHE LE SCHEDE ILLUSTRATE DEL README DICANO IL VERO SU MODIFICA IN BLOCCO, ORDINAMENTO E MODELLO AUTOMATICO
   Tre schede di scripts/make-feature-cards.mjs (le immagini docs/img/features del README) promettevano
   cose che il programma non fa. "Bulk tagging" diceva che un clic su un tag lo mette su tutte le foto
   e un secondo clic lo toglie da tutte: in realta' il clic segna soltanto il tag, i tag arrivano sulle
   foto con il pulsante Conferma (applyBulkTags, che aggiunge e basta) e un secondo clic toglie solo il
   segno. "Two views" diceva "Sort by name or by date added": l'ordinamento per data usa la data di
   modifica del file sul disco (file.lastModified), non la data in cui la foto e' entrata nel progetto.
   "Optional AI" diceva "Automatic picks the newest free model": Automatico sceglie solo fra i Flash.
   Si controllano prima le premesse sul codice VERO (src/App.tsx e src/services/geminiService.ts), poi
   il testo delle tre schede, e che la scheda nomini il pulsante con la sua etichetta inglese vera.
   Uso:  node scripts/test-feature-cards-claims.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST THAT THE README FEATURE CARDS TELL THE TRUTH ABOUT BULK TAGGING, SORTING AND THE AUTOMATIC MODEL
   Three cards of scripts/make-feature-cards.mjs (the docs/img/features images of the README) promised
   things the program does not do. "Bulk tagging" said one click on a tag puts it on every photo and a
   second click removes it from all of them: in fact the click only marks the tag, the tags reach the
   photos with the Confirm button (applyBulkTags, which only adds) and a second click only removes the
   mark. "Two views" said "Sort by name or by date added": sorting by date uses the file's modification
   date on disk (file.lastModified), not the date the photo joined the project.
   "Optional AI" said "Automatic picks the newest free model": Automatic only picks among Flash models.
   The premises are checked on the REAL code first (src/App.tsx and src/services/geminiService.ts), then
   the text of the three cards, and that the card names the button by its real English label.
   Usage:  node scripts/test-feature-cards-claims.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const leggi = (f) => fs.readFileSync(path.join(radice, f), 'utf8').replace(/\r\n/g, '\n');

const uscita = await esbuild.build({
    entryPoints: [path.join(radice, 'src/constants.ts')],
    bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
});
const { translations } = await import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));
// ITALIANO: il servizio vero, senza la libreria di Google (qui serve solo la scelta dall'elenco).
// ENGLISH: the real service, without Google's library (only the choice from the list is needed here).
const servizio = await esbuild.build({
    entryPoints: [path.join(radice, 'src/services/geminiService.ts')],
    bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
    plugins: [{
        name: 'genai-finto', setup(b) {
            b.onResolve({ filter: /^@google\/genai$/ }, () => ({ path: 'genai', namespace: 'finto' }));
            b.onLoad({ filter: /.*/, namespace: 'finto' }, () => ({ contents: 'export class GoogleGenAI {} export const Type = {}; export const HarmCategory = {}; export const HarmBlockThreshold = {};', loader: 'js' }));
        },
    }],
});
const { scegliCandidati } = await import('data:text/javascript;base64,' + Buffer.from(servizio.outputFiles[0].text).toString('base64'));
const app = leggi('src/App.tsx');
const schede = leggi('scripts/make-feature-cards.mjs');

// ITALIANO: la scheda con quel nome, dal suo "nome:" alla chiusura del suo oggetto.
// ENGLISH: the card with that name, from its "nome:" to the end of its object.
const scheda = (nome) => {
    const i = schede.indexOf(`nome: '${nome}'`);
    return i < 0 ? '' : schede.slice(i, schede.indexOf('\n    },', i));
};

// ITALIANO: premesse sul codice: come funziona davvero il pannello in blocco e come si ordina per data.
// ENGLISH: premises on the code: how the bulk panel really works and how sorting by date works.
dice('premessa: il clic su un tag del pannello in blocco segna o toglie il segno e basta', true,
    app.includes('onClick={() => setStagedBulkTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag])}'));
dice('premessa: i tag arrivano sulle foto con il pulsante Conferma (applyBulkTags)', true,
    /<button onClick=\{\(\) => \{ fermaClicDiSeguito\(\); applyBulkTags\(\); \}\}[^\n]*\n[^\n]*\n\s*<span>\{t\.confirm\}<\/span>/.test(app));
const i = app.indexOf('const applyBulkTags = () => {');
const corpo = i < 0 ? '' : app.slice(i, app.indexOf('\n    };', i));
dice('premessa: applyBulkTags aggiunge e non toglie (unisce i tag della foto con quelli segnati)', true,
    corpo.includes('uniqueTagsIgnoringCase([...img.tags, ...daAggiungere], globalTriggers)')
    && corpo.includes('const daAggiungere = [...stagedBulkTags, ') && !/tags\.filter\(/.test(corpo));
dice('premessa: l\'ordinamento per data usa la data di modifica del file', true,
    /order === 'date-asc'\) list\.sort\(\(a, b\) => a\.file\.lastModified - b\.file\.lastModified\)/.test(app));

// ITALIANO: la scheda della modifica in blocco.
// ENGLISH: the bulk tagging card.
const blocco = scheda('03-bulk-tagging');
dice('premessa: la scheda 03-bulk-tagging esiste', true, blocco.length > 0);
dice('la scheda in blocco non promette che un secondo clic toglie il tag da tutte', false, /click again|gone from all|removed from all/i.test(blocco));
dice('la scheda in blocco non dice che il clic basta a mettere il tag', false, /click a tag: it lands/i.test(blocco));
dice(`la scheda in blocco nomina il pulsante con la sua etichetta vera ("${translations.en.confirm}")`, true, blocco.includes(translations.en.confirm));

// ITALIANO: la scheda delle due viste.
// ENGLISH: the two views card.
const viste = scheda('11-views');
dice('premessa: la scheda 11-views esiste', true, viste.length > 0);
dice('la scheda delle viste non parla di "date added"', false, /date added|added date/i.test(viste));
dice('la scheda delle viste dice che si ordina per data del file', true, /by file date/.test(viste));

// ITALIANO: la scheda dell'AI: Automatico guarda solo i Flash, e la scheda lo dice come il programma.
// ENGLISH: the AI card: Automatic only looks at Flash models, and the card says so like the program.
const M = (id) => ({ name: 'models/' + id, displayName: id, supportedActions: ['generateContent'] });
dice('premessa: Automatico scarta i modelli senza "flash" nel nome, anche se piu\' recenti', ['gemini-3.8-flash'],
    scegliCandidati(['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.8-flash'].map(M)).map(m => m.id));
const FRASE = 'newest free Flash model';
dice(`premessa: il programma in inglese dice "${FRASE}"`, true, translations.en.aiModelAutoHint.includes(FRASE));
const ai = scheda('12-ai');
dice('premessa: la scheda 12-ai esiste', true, ai.length > 0);
dice(`la scheda dell'AI dice "${FRASE}" come il programma`, true, ai.includes(FRASE));
dice('la scheda dell\'AI non promette il modello gratuito piu\' recente in assoluto', false, /newest free model/i.test(ai));

process.exit(esito());

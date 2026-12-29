/* ITALIANO: PROVA DEI TAG CHE ARRIVANO DALL'AI
   Un tag e' quello che sta tra due virgole nel file .txt. Se l'AI restituisce un elemento come
   "red hair, blue eyes", l'app mostrava UNA pillola ma scriveva DUE tag nel .txt, e la
   deduplica non vedeva il doppione "blue eyes". Qui si controlla che i tag dell'AI vengano
   spezzati su virgola e a capo come fanno incolla, importazione ed editor.
   Gira SENZA rete e SENZA chiave: si prova il codice VERO di src/services/geminiService.ts,
   compilato con esbuild; la libreria di Google e' sostituita da un finto che restituisce
   la risposta decisa da ogni prova.
   Uso:  node scripts/test-ai-tags.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE TAGS COMING FROM THE AI
   A tag is what sits between two commas in the .txt file. If the AI returned an element such
   as "red hair, blue eyes", the app showed ONE pill but wrote TWO tags into the .txt, and the
   dedupe could not see the duplicate "blue eyes". This checks that AI tags are split on comma
   and newline like paste, import and the editor do.
   Runs WITHOUT network and WITHOUT a key: the REAL code of src/services/geminiService.ts is
   tested, compiled with esbuild; Google's library is replaced by a fake that returns the
   answer each test decides.
   Usage:  node scripts/test-ai-tags.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ITALIANO: la risposta non-JSON e' ATTESA in una prova: il suo avviso si mette da parte.
// ENGLISH: the non-JSON answer is EXPECTED in one test: its message is set aside.
console.error = () => {};

const finto = {
    name: 'google-finto',
    setup(b) {
        b.onResolve({ filter: /^@google\/genai$/ }, () => ({ path: 'finto', namespace: 'finto' }));
        b.onLoad({ filter: /.*/, namespace: 'finto' }, () => ({
            contents: `
                export const Type = { ARRAY: 'ARRAY', STRING: 'STRING' };
                export class GoogleGenAI {
                    constructor() {}
                    get models() {
                        return { generateContent: async () => (globalThis.__INTERA__ || { text: globalThis.__RISPOSTA__ }) };
                    }
                }`,
            loader: 'js',
        }));
    },
};

const uscita = await esbuild.build({
    entryPoints: [path.join(radice, 'src/services/geminiService.ts')],
    bundle: true, format: 'esm', platform: 'node', write: false, plugins: [finto], logLevel: 'silent',
});
const S = await import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));

// ITALIANO: Node ha File ma non FileReader: basta un finto che dia un data URL qualunque.
// ENGLISH: Node has File but no FileReader: a fake returning any data URL is enough.
globalThis.FileReader = class {
    readAsDataURL() {
        this.result = 'data:image/png;base64,AAAA';
        queueMicrotask(() => this.onloadend && this.onloadend());
    }
};

let guai = 0, fatti = 0;
const dice = (cosa, atteso, avuto) => {
    fatti++;
    const ok = JSON.stringify(atteso) === JSON.stringify(avuto);
    if (!ok) guai++;
    console.log('  ' + (ok ? 'OK  ' : 'NO  ') + cosa + (ok ? '' : `\n        atteso: ${JSON.stringify(atteso)}\n        avuto:  ${JSON.stringify(avuto)}`));
};

// ITALIANO: il PNG piu' piccolo (firma + IEND): il servizio legge i byte per togliere i dati nascosti
//           e rifiuta un file che non e' un'immagine vera.
// ENGLISH: the smallest PNG (signature + IEND): the service reads the bytes to remove the hidden data
//          and refuses a file that is not a real image.
const PNG_MINIMO = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0, 73, 69, 78, 68, 0xAE, 0x42, 0x60, 0x82]);
const foto = new File([PNG_MINIMO], 'foto.png', { type: 'image/png' });
const tagDa = async (risposta, maxTags = 30) => {
    globalThis.__RISPOSTA__ = risposta;
    return S.getGeminiTags(foto, { apiKey: 'AIza' + 'x'.repeat(35), modelName: 'gemini-3.6-flash', maxTags });
};
const A_CAPO = String.fromCharCode(10);
const RITORNO = String.fromCharCode(13);

// =============================================================================
console.log('\n--- un elemento con dentro piu tag si spezza come nel .txt ---');
dice('virgola dentro un elemento, e il doppione nascosto si vede',
    ['red hair', 'blue eyes', 'close-up', 'portrait'],
    await tagDa('["red hair, blue eyes", "blue eyes", "close-up, portrait"]'));
dice('a capo dentro un elemento (anche \\r\\n)',
    ['smile', 'teeth', 'blue sky', 'white clouds'],
    await tagDa(JSON.stringify(['smile' + A_CAPO + 'teeth', 'blue sky' + RITORNO + A_CAPO + 'white clouds'])));
dice('il limite di tag conta i tag veri, non gli elementi', ['a', 'b'], await tagDa('["a, b, c"]', 2));
dice('i pezzi vuoti spariscono', ['ok'], await tagDa('[", ,", "ok", ","]'));

console.log('\n--- quello che funzionava resta uguale ---');
dice('minuscole, spazi tolti, doppioni tolti', ['red hair'], await tagDa('["Red Hair", " red hair "]'));
dice('elementi che non sono testo vengono ignorati', ['cat'], await tagDa('[42, null, "cat"]'));
dice('un elenco vero ma vuoto resta zero tag, senza errore', [], await tagDa('[]'));

// =============================================================================
// ITALIANO: un tag lungo (una frase, con un prompt personalizzato) si tagliava in silenzio a 60
//           caratteri: una parola monca nel .txt, oppure uno spazio in coda che dopo la riapertura
//           faceva contare lo stesso tag come nuovo. Vale il tetto dei .txt, senza spazi in coda.
// ENGLISH: a long tag (a sentence, with a custom prompt) was silently cut at 60 characters: a broken
//          word in the .txt, or a trailing space that after reopening made the same tag count as
//          new. The .txt cap applies, with no trailing space.
console.log('\n--- un tag lungo arriva intero, come nei .txt ---');
const sidecar = await esbuild.build({
    entryPoints: [path.join(radice, 'src/utils/sidecarTags.ts')],
    bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
});
const T = await import('data:text/javascript;base64,' + Buffer.from(sidecar.outputFiles[0].text).toString('base64'));
const TETTO = T.TXT_TAG_MAX_CHARS;
const FRASE = 'a young woman with long red hair standing in front of a big window at dusk';
dice('una frase con uno spazio al carattere 60 arriva intera', [FRASE], await tagDa(JSON.stringify([FRASE])));
dice('una frase con una parola a cavallo del carattere 60 arriva intera',
    [FRASE.replace('big', 'bright')], await tagDa(JSON.stringify([FRASE.replace('big', 'bright')])));
dice('due frasi con i primi 60 caratteri uguali restano due tag',
    [FRASE, FRASE + ' alone'], await tagDa(JSON.stringify([FRASE, FRASE + ' alone'])));
dice('un tag oltre il tetto dei .txt si ferma al tetto', [TETTO], (await tagDa(JSON.stringify(['x'.repeat(TETTO + 1000)]))).map(x => x.length));
dice('se il tetto cade su uno spazio, il tag non finisce con uno spazio',
    [TETTO - 1, false], await tagDa(JSON.stringify(['x'.repeat(TETTO - 1) + ' yyyy'])).then(r => [r[0].length, /\s$/.test(r[0])]));

// ITALIANO: il giro intero con il lotto vero: AI, .txt, riapertura, di nuovo AI sulla stessa foto.
// ENGLISH: the whole round with the real batch: AI, .txt, reopening, AI again on the same photo.
const { nuovaApp } = await import('./ai-batch-harness.mjs');
const risponde = async () => ({ text: JSON.stringify([FRASE, 'red hair']) });
const primo = nuovaApp([{ id: 'f0' }], risponde);
await primo.tutte();
const riaperti = T.parseSidecarText(primo.foto[0].tags.join(', ')).tags;
const secondo = nuovaApp([{ id: 'f0', tags: riaperti }], risponde);
await secondo.tutte();
dice('dopo salvataggio e riapertura un secondo passaggio non aggiunge doppioni', [FRASE, 'red hair'], secondo.foto[0].tags);
dice('e il riepilogo dice zero tag aggiunti', true, /Tags added: 0\b/.test(secondo.notifiche.map(n => n[0]).join(' ')));

// =============================================================================
// ITALIANO: una foto che Google rifiuta (filtro dei contenuti) arriva come risposta normale,
//           senza testo: prima diventava [] e l'app la contava fra le "taggate", con il suono e il
//           messaggio verde. Adesso e' un errore riconoscibile ('blocked'), e cosi' pure una
//           risposta vuota, illeggibile o che non e' un elenco. Nessun pezzo diventa un tag.
// ENGLISH: a photo Google refuses (content filter) arrives as a normal answer with no text: it
//          used to become [] and the app counted it as "tagged", with the chime and the green
//          message. Now it is a recognisable error ('blocked'), and so is an empty, unreadable or
//          non-list answer. No piece of it becomes a tag.
console.log('\n--- una risposta rifiutata, vuota o illeggibile NON e un successo ---');
const rifiuto = async (cosa, risposta) => {
    globalThis.__INTERA__ = risposta;
    let esito;
    try {
        esito = { risolta: await S.getGeminiTags(foto, { apiKey: 'AIza' + 'x'.repeat(35), modelName: 'gemini-3.6-flash', maxTags: 30 }) };
    } catch (err) {
        esito = { tipo: S.classifyGeminiError(err).kind };
    } finally {
        globalThis.__INTERA__ = null;
    }
    dice(cosa, { tipo: 'blocked' }, esito);
};
await rifiuto('foto bloccata dal filtro (promptFeedback.blockReason)', { text: undefined, promptFeedback: { blockReason: 'PROHIBITED_CONTENT' } });
await rifiuto('risposta fermata per sicurezza (finishReason SAFETY, nessun testo)', { text: undefined, candidates: [{ finishReason: 'SAFETY', content: { parts: [] } }] });
await rifiuto('risposta troncata (JSON a meta)', { text: '["red hair", "blue ey' });
await rifiuto('una risposta che non e JSON', { text: 'cat, dog' });
await rifiuto('una risposta che non e un elenco', { text: '{"tags": "cat"}' });

console.log(`\n${guai === 0 ? 'TUTTO A POSTO' : 'PROBLEMI: ' + guai} (${fatti} controlli)`);
process.exit(guai === 0 ? 0 : 1);

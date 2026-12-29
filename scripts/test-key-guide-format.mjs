/* ITALIANO: PROVA DEL PASSO 4 DELLA GUIDA "COME OTTENERE UNA API KEY"
   La guida diceva che la chiave giusta comincia con "AIza..." ed e' lunga 39 caratteri. Dal
   28/05/2026 Google AI Studio crea chiavi di un altro tipo, con un altro inizio: chi ne riceveva una
   credeva di aver copiato la cosa sbagliata, mentre il programma la accetta. La regola: la guida non
   descrive ne' l'inizio ne' la lunghezza della chiave, che decide Google e che possono cambiare.
   Si leggono i testi veri delle nove lingue e quello di riserva in src/App.tsx; in piu' il servizio
   vero, con un Google finto (nessuna rete, chiavi inventate), deve accettare le due forme.
   Uso:  node scripts/test-key-guide-format.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF STEP 4 OF THE "HOW TO GET AN API KEY" GUIDE
   The guide said the right key starts with "AIza..." and is 39 characters long. Since 28/05/2026
   Google AI Studio creates another kind of key, with another beginning: whoever got one thought they
   had copied the wrong thing, while the program accepts it. The rule: the guide describes neither the
   beginning nor the length of the key, which are up to Google and may change.
   The real texts of the nine languages and the fallback in src/App.tsx are read; also the real
   service, with a fake Google (no network, made-up keys), must accept both shapes.
   Usage:  node scripts/test-key-guide-format.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();

const finto = {
    name: 'google-finto',
    setup(b) {
        b.onResolve({ filter: /^@google\/genai$/ }, () => ({ path: 'finto', namespace: 'finto' }));
        b.onLoad({ filter: /.*/, namespace: 'finto' }, () => ({
            contents: `
                export const Type = { ARRAY: 'ARRAY', STRING: 'STRING' };
                export class GoogleGenAI {
                    constructor(opts) { this.models = { list: async () => { globalThis.__CHIAVI__.push(opts.apiKey); return {}; } }; }
                }`,
            loader: 'js',
        }));
    },
};
const carica = async (rel, plugins = []) => {
    const uscita = await esbuild.build({
        entryPoints: [path.join(radice, rel)],
        bundle: true, format: 'esm', platform: 'node', write: false, plugins, logLevel: 'silent',
    });
    return import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));
};
const lingue = (await carica('src/constants.ts')).translations;
const S = await carica('src/services/geminiService.ts', [finto]);

// ITALIANO: un inizio di chiave o una cifra qualsiasi (la lunghezza) nella frase.
// ENGLISH: the beginning of a key, or any digit (the length), in the sentence.
const descriveLaChiave = (testo) => /AIza|AQ\.|\p{Nd}/u.test(testo);
const passo4 = (testo) => typeof testo === 'string' && testo.trim() !== '' && !descriveLaChiave(testo);

dice('le lingue sono nove', 9, Object.keys(lingue).length);
for (const [l, t] of Object.entries(lingue)) {
    dice(`${l}: il passo 4 c'e' e non dice ne' inizio ne' lunghezza della chiave`, true, passo4(t.aiKeyGuideStep4Desc));
}

const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
const riserva = /\{t\.aiKeyGuideStep4Desc \|\| '((?:[^'\\]|\\.)*)'\}/.exec(sorgente);
dice('App.tsx: il testo di riserva si trova', true, !!riserva);
dice('App.tsx: neanche il testo di riserva dice inizio o lunghezza', true, passo4(riserva?.[1]));

console.log('\n--- quello che NON deve cambiare ---');
for (const chiave of ['AIzaSy' + 'x'.repeat(33), 'AQ.Ab8RN6' + 'x-_'.repeat(15)]) {
    globalThis.__CHIAVI__ = [];
    const r = await S.verifyGeminiApiKey(chiave);
    dice(`la chiave ${chiave.slice(0, 5)}... arriva intera a Google ed e' accettata`, [true, [chiave]], [r.ok, globalThis.__CHIAVI__]);
}

process.exit(esito());

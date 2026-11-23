/* ITALIANO: PROVA DELLE IMPOSTAZIONI SALVATE CON IL LOCALSTORAGE PIENO
   Quando il backup anti-crash non entra piu' nel localStorage, nel localStorage resta il backup di
   prima e lo spazio libero e' piccolissimo. Le sei impostazioni AI (aiEnabled, aiModel, aiMaxTags,
   aiCustomPrompt, aiRpm, aiSkipTagged) si salvavano dentro un effetto SENZA try/catch: scrivere un
   carattere in piu' nel «Prompt personalizzato» faceva lanciare QuotaExceededError dentro l'effetto,
   React smontava l'app (schermata d'errore) e tutte le modifiche non salvate andavano perse.
   Qui si prendono dal testo VERO di src/App.tsx tutti gli effetti di una riga che scrivono nel
   localStorage e si eseguono con un localStorage finto che rifiuta ogni scrittura: nessuno deve
   lanciare. In piu' ogni riga deve avere il suo try.
   Uso:  node scripts/test-ai-settings-quota.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE SETTINGS SAVED WITH A FULL LOCALSTORAGE
   When the crash backup no longer fits, the old backup stays and the free space is tiny. The six AI
   settings were saved inside an effect WITHOUT try/catch: typing one more character in the custom
   prompt threw QuotaExceededError inside the effect, React unmounted the app (error screen) and every
   unsaved change was lost. This takes from the REAL text of src/App.tsx every one-line effect that
   writes to localStorage and runs it with a fake localStorage that refuses every write: none may
   throw, and every line must have its try. */

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let guai = 0, fatti = 0;
const dice = (cosa, ok, dettaglio = '') => {
    fatti++;
    if (!ok) guai++;
    console.log('  ' + (ok ? 'OK  ' : 'NO  ') + cosa + (ok || !dettaglio ? '' : '\n        ' + dettaglio));
};

const app = fs.readFileSync(path.join(radice, 'src', 'App.tsx'), 'utf8');
const righe = app.split(/\r?\n/);
const effetto = /^\s*useEffect\(\(\) => \{ (.*localStorage\.setItem\(.*) \}, \[([^\]]*)\]\);\s*$/;

const trovate = [];
righe.forEach((r, i) => {
    const m = effetto.exec(r);
    if (m) trovate.push({ riga: i + 1, corpo: m[1], dip: m[2].split(',').map(s => s.trim()).filter(Boolean) });
});

// ITALIANO: le sei impostazioni AI devono esserci tutte (se una riga cambia forma la prova lo dice).
// ENGLISH: all six AI settings must be found (if a line changes shape the test says so).
const chiavi = ['aiEnabled', 'aiModel', 'aiMaxTags', 'aiCustomPrompt', 'aiRpm', 'aiSkipTagged', 'isDarkMode', 'soundEnabled'];
for (const k of chiavi) {
    dice(`effetto di una riga trovato per '${k}'`, trovate.some(t => t.corpo.includes(`'${k}'`)));
}

const pieno = {
    setItem(k) { const e = new Error(`quota piena scrivendo ${k}`); e.name = 'QuotaExceededError'; throw e; },
    getItem() { return null; },
    removeItem() { },
};

for (const t of trovate) {
    const chiave = (/setItem\('([^']+)'/.exec(t.corpo) || [])[1] || '?';
    const prima = t.corpo.indexOf('try {'), scrive = t.corpo.indexOf('localStorage.setItem(');
    dice(`riga ${t.riga} ('${chiave}'): la scrittura sta dentro un try`, prima >= 0 && prima < scrive, t.corpo);
    let errore = null;
    try {
        const fn = new Function('localStorage', ...t.dip, t.corpo);
        fn(pieno, ...t.dip.map(d => d + ' con un valore piu\' lungo'));
    } catch (e) { errore = e; }
    dice(`riga ${t.riga} ('${chiave}'): con il localStorage pieno non lancia`, !errore, errore ? `${errore.name}: ${errore.message}` : '');
}

// ITALIANO: caso vicino: con il localStorage che funziona il valore viene scritto davvero.
// ENGLISH: neighbouring case: with a working localStorage the value is really written.
for (const t of trovate) {
    const scritto = {};
    const buono = { setItem(k, v) { scritto[k] = v; }, getItem() { return null; } };
    const chiave = (/setItem\('([^']+)'/.exec(t.corpo) || [])[1] || '?';
    try {
        new Function('localStorage', ...t.dip, t.corpo)(buono, ...t.dip.map(() => 'valore'));
    } catch (_) { /* gia' contato sopra */ }
    dice(`riga ${t.riga} ('${chiave}'): con il localStorage libero il valore viene scritto`, chiave in scritto);
}

console.log(`\n${fatti - guai}/${fatti} controlli passati`);
process.exit(guai ? 1 : 0);

/* ITALIANO: PROVA DELLE PROMESSE DEL README (E DI CONTRIBUTING) CONTRO IL CODICE
   Il README pubblico prometteva cose che il programma non fa piu' cosi':
   - "non chiama mai casa" e "Google e' l'unico indirizzo raggiungibile", ma chi risponde si' alla
     domanda sugli aggiornamenti fa collegare il programma a GitHub a ogni avvio;
   - "si usa un solo modello (Gemini 3.6 Flash)", ma il programma sceglie e cambia da solo il
     modello piu' recente della linea gratuita;
   - "il ritmo resta nel piano gratuito", ma il cursore della velocita' arriva oltre quel limite;
   - "cancellare manda nel Cestino di Windows, mai direttamente nel nulla", ma per le cartelle di
     rete (che il Cestino non ce l'hanno) la seconda conferma cancella per sempre.
   - "scegli un modello e resta fisso", ma se Google lo ritira o lo toglie dal piano gratuito il
     programma lo sostituisce e torna su Automatico.
   - "con l'AI spenta nessuna foto o tag esce dal computer", ma il server MCP si accende anche con
     l'AI spenta e un assistente nel cloud riceve nomi, tag e foto.
   La regola: finche' il codice fa una di queste cose, la frase vecchia non deve tornare e quella
   nuova deve nominare l'eccezione. Si legge il codice VERO, non una copia.
   Uso:  node scripts/test-readme-claims.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE README (AND CONTRIBUTING) PROMISES AGAINST THE CODE
   The public README promised things the app no longer does that way:
   - "never phones home" and "Google is the only address it can reach", but whoever says yes to
     the update question makes the app connect to GitHub at every start;
   - "one model is used (Gemini 3.6 Flash)", but the app picks and switches to the newest model of
     the free line by itself;
   - "the pace stays inside Google's free tier", but the speed slider goes past that limit;
   - "deleting sends them to the Windows Recycle Bin, never straight to nothing", but for network
     folders (which have no Recycle Bin) the second confirmation deletes for good.
   - "choose a model and it stays fixed", but if Google retires it or takes it off the free tier
     the app replaces it and goes back to Automatic.
   - "with the AI off none of your images or tags leave your computer", but the MCP server can be
     switched on with the AI off and a cloud assistant receives names, tags and photos.
   The rule: while the code does one of these things, the old sentence must not come back and the
   new one must name the exception. The REAL code is read, not a copy.
   Usage:  node scripts/test-readme-claims.mjs      (exits with code 1 if anything is off) */

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const leggi = (f) => fs.readFileSync(path.join(radice, f), 'utf8');

const readme = leggi('README.md');
const contributing = leggi('CONTRIBUTING.md');
const main = leggi('electron/main.cjs');
const gemini = leggi('src/services/geminiService.ts');
const app = leggi('src/App.tsx');

// ITALIANO: la sezione Privacy del README, dal suo titolo al separatore successivo.
// ENGLISH: the README Privacy section, from its heading to the next separator.
const privacy = (readme.match(/## 🔒 Privacy[\s\S]*?\n---/) || [''])[0];
dice('il README ha la sezione Privacy', true, privacy.length > 0);

// ITALIANO: una premessa dichiarata, non un `if` che salta: il README promette «Only two addresses»
//           (Google e GitHub). Se il controllo aggiornamenti andasse a un altro indirizzo, la prova
//           saltava in silenzio i suoi controlli e restava verde.
// ENGLISH: a stated premise, not an `if` that skips: the README promises "Only two addresses" (Google
//          and GitHub). Had the update check gone to another address, the test silently skipped its
//          checks and stayed green.
dice('premessa: main.cjs controlla gli aggiornamenti su api.github.com', true, main.includes('https://api.github.com/repos/'));
if (main.includes('api.github.com')) {
    console.log('Il programma puo\' collegarsi a GitHub (controllo aggiornamenti).');
    dice('niente piu\' "never phones home"', false, readme.includes('never phones home'));
    dice('niente piu\' "Google is the only address"', false, readme.includes('Google is the only address'));
    dice('la sezione Privacy nomina GitHub', true, privacy.includes('GitHub'));
}

if (/export\s+(const|let|(async\s+)?function)\s+aggiornaModelloAutomatico\b/.test(gemini)) {
    console.log('Il programma sceglie il modello da solo.');
    dice('niente piu\' "one model is used"', false, readme.includes('one model is used'));
    dice('niente piu\' un modello fisso "Gemini 3.6 Flash"', false, readme.includes('Gemini 3.6 Flash'));
}

// ITALIANO: "scegli un modello nelle Impostazioni e resta fisso": ma se Google lo ritira o lo toglie
//           dal piano gratuito, il programma lo sostituisce, toglie il blocco e lo dice. Finche' il
//           codice lo fa, la promessa del README e quella delle Impostazioni (aiModelAutoHint, nelle
//           nove lingue) devono nominare l'eccezione.
// ENGLISH: "choose a model in Settings and it stays fixed": but if Google retires it or takes it off
//          the free tier, the app replaces it, drops the lock and says so. While the code does that,
//          the README promise and the Settings one (aiModelAutoHint, in the nine languages) must
//          name the exception.
if (/if \(fissato && !rotto\)/.test(app) && /setAiModelloFissato\(false\);\s*const testo = esito\.esito === 'riparato'/.test(app)) {
    console.log('Un modello bloccato che Google ritira viene sostituito.');
    const frase = (readme.match(/[^.]*stays fixed[^.]*\./) || [''])[0];
    dice('premessa: il README dice che il modello scelto "stays fixed"', true, frase.length > 0);
    dice('il README nomina l\'eccezione (unless Google retires it)', true, /unless Google retires it/.test(frase));
    const costanti = leggi('src/constants.ts');
    const ECCEZIONE = { it: 'a meno che Google', en: 'unless Google', fr: 'sauf si Google', es: 'salvo que Google', de: 'es sei denn, Google', zh: '除非 Google', ja: 'Google が', pt: 'a menos que o Google', ru: 'если только Google' };
    for (const [codice, parole] of Object.entries(ECCEZIONE)) {
        const blocco = (costanti.match(new RegExp(`\\n    ${codice}: \\{[\\s\\S]*?\\n    \\}`)) || [''])[0];
        const suggerimento = (blocco.match(/\n\s+aiModelAutoHint: "([^"]+)"/) || [])[1] || '';
        dice(`[${codice}] il suggerimento delle Impostazioni nomina l'eccezione ("${parole}")`, true, suggerimento.includes(parole));
    }
}

const cursore = app.match(/value=\{aiRpm\}/) && app.match(/min=\{\d+\} max=\{(\d+)\}[^\n]*\n[^\n]*value=\{aiRpm\}/);
if (cursore && Number(cursore[1]) > 15) {
    console.log(`Il cursore della velocita' arriva a ${cursore[1]} richieste al minuto.`);
    dice('niente piu\' "the pace stays inside Google\'s free tier" senza riserve', false, readme.includes("the pace stays inside Google's free tier"));
}

if (/chiediEliminazioneDefinitiva/.test(app)) {
    console.log('Il programma puo\' cancellare per sempre dove il Cestino di Windows non c\'e\'.');
    for (const [nome, testo] of [['README', readme], ['CONTRIBUTING', contributing]]) {
        dice(`${nome}: niente piu' "never straight to nothing"`, false, testo.includes('never straight to nothing'));
        dice(`${nome}: nomina le cartelle di rete`, true, /network folders/i.test(testo));
    }
}

// ITALIANO: il cestino ha due passi: "Sposta nel Cestino" mette solo un segno sulla foto (i file
//           restano nella cartella), il Cestino di Windows arriva con "Svuota Cestino" o con
//           "Elimina dal disco", e lo svuotamento si puo' annullare. Il README diceva "cancellare
//           li manda nel Cestino di Windows": chi lo legge cerca nel Cestino file ancora nella
//           cartella. Le etichette si leggono dal blocco inglese di constants.ts.
// ENGLISH: the trash has two steps: "Move to Trash" only flags the photo (the files stay in the
//          folder), the Windows Recycle Bin comes with "Empty Trash" or "Delete from Disk", and
//          the emptying can be undone. The README said "deleting sends them to the Windows Recycle
//          Bin": a reader looks in the Recycle Bin for files still in the folder. The labels are
//          read from the English block of constants.ts.
// ITALIANO: il corpo di una funzione di App: dalla sua dichiarazione alla dichiarazione successiva.
// ENGLISH: the body of an App function: from its declaration to the next declaration.
const corpo = (nome) => {
    const i = app.indexOf(`const ${nome} =`);
    if (i < 0) return '';
    const fine = app.indexOf('\n    const ', i + 1);
    return app.slice(i, fine < 0 ? undefined : fine);
};
const spostaNelCestino = corpo('handleMoveToTrash');
dice('premessa: App.tsx ha handleMoveToTrash', true, spostaNelCestino.length > 0);
if (spostaNelCestino && !/trashFiles|deleteImageFiles/.test(spostaNelCestino) && /const handleEmptyTrash\b/.test(app)) {
    console.log('Il cestino del programma non tocca i file finche\' non si svuota.');
    const costanti = leggi('src/constants.ts');
    const inglese = (costanti.match(/\n    en: \{[\s\S]*?\n    fr: \{/) || [''])[0];
    const etichetta = (k) => (inglese.match(new RegExp(`\\n\\s+${k}: "([^"]+)"`)) || [])[1] || '';
    dice('niente piu\' "Deleting sends them to the Windows Recycle Bin"', false, /Deleting sends them to the Windows Recycle Bin/i.test(readme));
    for (const k of ['moveToTrash', 'emptyTrash', 'deletePermanently', 'undoEmptyTrash']) {
        const testo = etichetta(k);
        dice(`premessa: etichetta inglese ${k} trovata`, true, testo.length > 0);
        if (testo) dice(`la sezione Privacy nomina "${testo}"`, true, privacy.includes(testo));
    }
}

// ITALIANO: "con l'AI spenta nessuna foto o tag esce dal computer": ma il server MCP si accende da
//           solo, anche con l'AI (Gemini) spenta, e un assistente nel cloud riceve nomi, tag e foto.
//           Finche' il server c'e' e il suo interruttore non dipende da aiEnabled, ogni paragrafo del
//           README che dice cosa "esce dal computer" deve nominare MCP, e la frase vecchia non torna.
// ENGLISH: "with the AI off none of your images or tags leave your computer": but the MCP server is
//          switched on by itself, even with the AI (Gemini) off, and a cloud assistant receives
//          names, tags and photos. While the server exists and its switch does not depend on
//          aiEnabled, every README paragraph that says what "leaves your computer" must name MCP,
//          and the old sentence does not come back.
const interruttoreMcp = corpo('cambiaMcp');
if (fs.existsSync(path.join(radice, 'electron/mcp-server.src.mjs')) && /setEnabled/.test(interruttoreMcp) && !/aiEnabled/.test(interruttoreMcp)) {
    console.log('Il server MCP si accende anche con l\'AI spenta.');
    dice('niente piu\' "none of your images or tags ever leave your computer"', false, readme.includes('none of your images or tags ever leave your computer'));
    const paragrafi = readme.split(/\r?\n[ \t]*\r?\n/).filter(p => /leave your computer/i.test(p));
    dice('premessa: il README dice ancora cosa esce dal computer', true, paragrafi.length > 0);
    for (const p of paragrafi) dice(`il paragrafo "${p.slice(0, 60)}..." nomina il server MCP`, true, /\bMCP\b/.test(p));
}

process.exit(esito());

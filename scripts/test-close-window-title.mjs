/* ITALIANO: PROVA DI DUE RITOCCHI VISTI DAL VIVO IL 15/10/2026
   1. Alla X della finestra, con modifiche non salvate, la finestra a tre scelte diceva "Chiudere il
      progetto attuale?": si sta chiudendo il PROGRAMMA. Ora titolo e testo lo dicono, e dal tasto
      "Chiudi progetto" resta la frase del progetto.
   2. La scritta "Versione" in fondo alle Impostazioni aveva pochissimo contrasto (grigio 500 su
      fondo scuro, grigio 400 su bianco): ora grigio 400 sul fondo scuro e 600 sul chiaro.
   Si legge src/App.tsx e si caricano i testi veri delle 9 lingue.
   Uso:  node scripts/test-close-window-title.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF TWO TOUCHES SEEN LIVE ON 15/10/2026
   1. At the window's X, with unsaved changes, the three-choice dialog said "Close the current
      project?": the PROGRAM is closing. Title and text now say so, and from the "Close project"
      button the project sentence stays.
   2. The "Version" line at the bottom of Settings had very little contrast: now gray 400 on the
      dark background and 600 on the light one. */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
const lingue = (await import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, 'src/constants.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'))).translations;

console.log('\n--- la finestra a tre scelte ---');
const i = sorgente.indexOf('<SaveBeforeCloseDialog');
const blocco = i < 0 ? '' : sorgente.slice(i, sorgente.indexOf('/>', i));
dice('dalla X della finestra il titolo parla del programma', true, /title=\{chiusuraFinestraRef\.current \? t\.closeAppTitle : t\.closeAllTitle\}/.test(blocco));
dice('e anche il testo', true, /message=\{chiusuraFinestraRef\.current \? t\.closeAppUnsavedMsg : t\.closeAllUnsavedMsg\}/.test(blocco));
dice('la X della finestra accende chiusuraFinestraRef prima di aprire la finestra', true,
    /chiusuraFinestraRef\.current = true;[\s\S]{0,700}setSaveCloseDialog\(\{ isOpen: true, isSaving: false \}\)/.test(sorgente));
dice('le due frasi nuove esistono in tutte e 9 le lingue', [], Object.keys(lingue).filter(l => !lingue[l].closeAppTitle || !lingue[l].closeAppUnsavedMsg));
dice('in italiano e in inglese nominano il programma', [true, true],
    [/programma/.test(lingue.it.closeAppTitle + lingue.it.closeAppUnsavedMsg), /program/.test(lingue.en.closeAppTitle + lingue.en.closeAppUnsavedMsg)]);

// ITALIANO: il testo chiede «Vuoi salvarle?» e il primo pulsante riscrive i .txt: dire, senza condizioni,
//           che i file su disco non vengono toccati era falso. E' vero solo per «Chiudi senza salvare»,
//           quindi chi parla dei file deve nominare quel pulsante. closeAllMsg (niente da salvare) resta.
// ENGLISH: the text asks "Do you want to save them?" and the first button rewrites the .txt files: saying,
//          with no condition, that the files on disk are not touched was false. It is true only for
//          "Close without saving", so a text about the files must name that button. closeAllMsg (nothing
//          to save) stays as it is.
const FRASE_ASSOLUTA = {
    it: 'I file su disco non vengono toccati', en: 'Files on disk are not touched',
    fr: 'Les fichiers sur le disque ne sont pas modifiés', es: 'Los archivos del disco no se modifican',
    de: 'Dateien auf der Festplatte bleiben unberührt', zh: '磁盘上的文件不会被改动',
    ja: 'ディスク上のファイルは変更されません', pt: 'Os arquivos no disco não são alterados',
    ru: 'Файлы на диске не изменяются',
};
const DUE_TESTI = ['closeAllUnsavedMsg', 'closeAppUnsavedMsg'];
const doveNo = (regola) => Object.keys(lingue).flatMap(l => DUE_TESTI.filter(k => !regola(lingue[l][k], l)).map(k => l + '.' + k));
dice('le lingue controllate sono tutte e nove', Object.keys(lingue).sort(), Object.keys(FRASE_ASSOLUTA).sort());
dice('nessuno dei due testi dice che i file non vengono toccati, qualunque pulsante si prema', [], doveNo((testo, l) => !testo.includes(FRASE_ASSOLUTA[l])));
dice('la promessa sui file e\' legata al pulsante che chiude senza salvare', [], doveNo((testo, l) => testo.includes(lingue[l].closeWithoutSaving)));
dice('la domanda se salvare c\'e\' ancora', [], doveNo(testo => /[?？]/.test(testo)));
dice('la conferma semplice, quando non c\'e\' niente da salvare, dice ancora il vero', [true, true],
    [lingue.it.closeAllMsg.includes(FRASE_ASSOLUTA.it), lingue.en.closeAllMsg.includes(FRASE_ASSOLUTA.en)]);

console.log('\n--- la scritta della versione ---');
const v = /<span className=\{`text-\[10px\] \$\{isDarkMode \? '([a-z0-9-]+)' : '([a-z0-9-]+)'\}[^`]*`\}>\{t\.versionLabel\} \{appVersion\}<\/span>/.exec(sorgente);
dice('grigio 400 sul fondo scuro, 600 sul chiaro', ['text-gray-400', 'text-gray-600'], v ? [v[1], v[2]] : null);

process.exit(esito());

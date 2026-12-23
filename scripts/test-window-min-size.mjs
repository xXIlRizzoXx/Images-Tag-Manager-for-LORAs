/* ITALIANO: PROVA DELLA MISURA DELLA FINESTRA (MINIMA E DI PARTENZA)
   Senza un minimo la finestra si poteva stringere quanto si voleva: sotto i 1024 px di larghezza i
   tre riquadri in alto vanno uno sotto l'altro e la grafica interna si scompone (il pannello delle
   Impostazioni finiva anche sotto il bordo). Ora c'e' un minimo di 1024x600, ma mai piu' grande
   dell'area utile dello schermo, altrimenti su un portatile piccolo la finestra uscirebbe dai bordi.
   Lo stesso vale per la misura di partenza (1280x800), quella a cui si torna con "Ripristina giu'":
   con lo zoom di Windows al 150% su un 1920x1080 (area utile 1280x672) 800 px sono troppi e il
   fondo, con gli avvisi e la barra delle modifiche in blocco, puo' finire sotto la barra di Windows.
   Si estrae il calcolo VERO da electron/main.cjs e lo si prova con schermi finti.
   Uso:  node scripts/test-window-min-size.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE WINDOW SIZE (MINIMUM AND STARTING)
   With no minimum the window could be shrunk at will: below 1024 px wide the three top panels stack
   and the inner layout falls apart (the Settings panel also ran under the edge). Now there is a
   1024x600 minimum, but never larger than the screen work area, or on a small laptop the window
   would go off the screen. The same goes for the starting size (1280x800), the one "Restore Down"
   goes back to: with Windows scaling at 150% on a 1920x1080 (1280x672 work area) 800 px are too many
   and the bottom, with the notices and the bulk edit bar, can end up under the taskbar.
   The REAL calculation is extracted from electron/main.cjs and tried with
   fake screens.
   Usage:  node scripts/test-window-min-size.mjs      (exits with code 1 if anything is off) */

import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let guai = 0;
let fatti = 0;
const dice = (cosa, atteso, avuto) => {
    fatti++;
    const ok = JSON.stringify(atteso) === JSON.stringify(avuto);
    if (!ok) guai++;
    console.log(`${ok ? 'OK  ' : 'NO  '} ${cosa}${ok ? '' : `  (atteso ${JSON.stringify(atteso)}, avuto ${JSON.stringify(avuto)})`}`);
};

// ITALIANO: il file si legge con le fine riga rese LF: nella cartella principale, dopo l'unione, git
//           con core.autocrlf=true lo scrive in CRLF e la ricerca qui sotto non lo trovava piu'.
// ENGLISH: the file is read with line endings turned into LF: in the main checkout, after the merge,
//          git with core.autocrlf=true writes it as CRLF and the search below no longer found it.
const estraiMisura = (testo) => /const FINESTRA_MIN_LARGHEZZA[\s\S]*?\n};\n/.exec(testo.replace(/\r\n/g, '\n'))?.[0] || '';
const main = fs.readFileSync(path.join(radice, 'electron/main.cjs'), 'utf8').replace(/\r\n/g, '\n');
const pezzo = estraiMisura(main);
dice('il calcolo della misura minima si trova in main.cjs', true, pezzo.length > 0);
dice('lo trova anche in una copia con fine riga CRLF', pezzo, estraiMisura(main.replace(/\n/g, '\r\n')).replace(/\r\n/g, '\n'));
// ITALIANO: le misure si leggono dalle opzioni VERE date alla finestra principale, non da una funzione
//           chiamata per nome: conta quello che la finestra riceve.
// ENGLISH: the sizes are read from the REAL options given to the main window, not from a function
//          called by name: what counts is what the window receives.
const opzioni = /mainWindow = new BrowserWindow\(\{([\s\S]*?)\n\s*title:/.exec(main)?.[1] || '';
dice('le misure date alla finestra principale si trovano in main.cjs', true, opzioni.length > 0);
const misure = (screen) => new Function('screen', `${pezzo}\nreturn ({${opzioni}});`)(screen);
const minima = (screen) => { const { minWidth, minHeight } = misure(screen); return { minWidth, minHeight }; };
const partenza = (screen) => { const { width, height } = misure(screen); return { width, height }; };
const schermo = (width, height) => ({ getPrimaryDisplay: () => ({ workAreaSize: { width, height } }) });

const illeggibile = { getPrimaryDisplay: () => { throw new Error('non pronto'); } };

if (pezzo && opzioni) {
    dice('schermo grande (1920x1032): minimo 1040x600', { minWidth: 1040, minHeight: 600 }, minima(schermo(1920, 1032)));
    dice('portatile 1366x768 al 125% (~1093x566): l\'altezza minima scende a 566', { minWidth: 1040, minHeight: 566 }, minima(schermo(1093, 566)));
    dice('schermo piu\' stretto di 1024 (853x672): la larghezza minima scende a 853', { minWidth: 853, minHeight: 600 }, minima(schermo(853, 672)));
    dice('se lo schermo non si legge, resta 1040x600 senza errori', { minWidth: 1040, minHeight: 600 }, minima(illeggibile));

    dice('schermo grande (1920x1032): si parte da 1280x800', { width: 1280, height: 800 }, partenza(schermo(1920, 1032)));
    dice('1920x1080 al 150% (1280x672): la finestra ridotta e\' alta 672', { width: 1280, height: 672 }, partenza(schermo(1280, 672)));
    dice('1366x768 al 100% (1366x720): la finestra ridotta e\' alta 720', { width: 1280, height: 720 }, partenza(schermo(1366, 720)));
    dice('1366x768 al 125% (1093x566): la finestra ridotta sta dentro anche a destra', { width: 1093, height: 566 }, partenza(schermo(1093, 566)));
    dice('schermo in verticale (1080x1872): si stringe solo la larghezza', { width: 1080, height: 800 }, partenza(schermo(1080, 1872)));
    dice('se lo schermo non si legge, si parte da 1280x800 e non dal minimo', { width: 1280, height: 800 }, partenza(illeggibile));
    dice('la misura di partenza non e\' mai sotto il minimo', [],
        [[1920, 1032], [1280, 672], [1366, 720], [1093, 566], [853, 672], [1040, 600], [1080, 1872]].filter(([w, h]) => {
            const m = misure(schermo(w, h));
            return m.width < m.minWidth || m.height < m.minHeight;
        }));
}
dice('screen viene importato da electron', true, /const \{[^}]*\bscreen\b[^}]*\} = require\('electron'\);/.test(main));
dice('il minimo lascia alla pagina almeno 1024 px dentro i bordi (soglia lg)', true, /const FINESTRA_MIN_LARGHEZZA = (\d+);/.test(main) && Number(/const FINESTRA_MIN_LARGHEZZA = (\d+);/.exec(main)[1]) >= 1024 + 16);
const pronto = main.indexOf('app.whenReady()');
const chiamate = [...main.matchAll(/\n\s+createMainWindow\(\);/g)].map(m => m.index);
dice('la finestra si crea solo dopo app.whenReady (serve a screen)', true, pronto > 0 && chiamate.length > 0 && chiamate.every(i => i > pronto));

console.log(`\n${guai === 0 ? 'TUTTO A POSTO' : 'PROBLEMI: ' + guai} (${fatti} controlli)`);
process.exit(guai === 0 ? 0 : 1);

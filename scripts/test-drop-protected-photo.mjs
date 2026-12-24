/* ITALIANO: PROVA DI UNA FOTO TRASCINATA DA UNA CARTELLA PROTETTA
   Alla foto trascinata la pagina chiede la maniglia solo per capire se e' una cartella. Se il file sta
   in una cartella protetta (Windows, Programmi, ProgramData) e la maniglia viene rifiutata, il processo
   principale manda 'folder:restricted': compariva il messaggio rosso «Questa cartella non si può
   aprire» mentre la foto si importava lo stesso. Ora l'avviso dice se riguarda una cartella: quello di
   un FILE durante il rilascio di una foto si ignora. Tutti gli altri avvisi restano.
   Si eseguono i testi VERI di src/App.tsx: l'ascolto di onFolderRestricted, handleDroppedFiles e
   l'effetto del trascinamento (onDrop), con un evento di rilascio finto.
   Uso:  node scripts/test-drop-protected-photo.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF A PHOTO DROPPED FROM A PROTECTED FOLDER
   For a dropped photo the page asks for the handle only to tell whether it is a folder. If the file is
   in a protected folder (Windows, Program Files, ProgramData) and the handle is refused, the main
   process sends 'folder:restricted': the red "This folder cannot be opened" message showed while the
   photo was imported anyway. Now the notice says whether it is about a folder: one about a FILE during
   the drop of a photo is ignored. Every other notice stays.
   The REAL text of src/App.tsx is run: the onFolderRestricted listener, handleDroppedFiles and the
   drag & drop effect (onDrop), with a fake drop event.
   Usage:  node scripts/test-drop-protected-photo.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => {
    const uscita = await esbuild.build({
        entryPoints: [path.join(radice, rel)],
        bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
    });
    return import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));
};
const t = (await carica('src/constants.ts')).translations.en;
const { fileDiMac } = await carica('src/utils/folderScan.ts');
const { eFileImmagine } = await carica('src/utils/imageFile.ts');
const { dice, esito } = creaControlli();

const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8').replace(/\r\n/g, '\n');
const ritaglia = (da, a) => {
    const i = sorgente.indexOf(da);
    const j = i < 0 ? -1 : sorgente.indexOf(a, i);
    if (i < 0 || j < 0) { console.log('NO  non trovato in src/App.tsx: ' + da.trim()); process.exit(1); }
    return sorgente.slice(i, j + a.length);
};
const ascolto = ritaglia('    const cartellaProtettaOraRef = useRef(0);\n', '\n    }, [t]);\n');
const rilascio = ritaglia('    const handleDroppedFiles = useCallback(async (', "window.addEventListener('drop', onDrop);")
    + ritaglia("\n        window.addEventListener('mousemove', onMouseDopo);", '\n    }, []);\n');
const js = (await esbuild.transform(ascolto + rilascio, { loader: 'ts' })).code;
const fabbrica = new Function('window', 't', 'showNotification', 'calculateImportSummary', 'apriCartellaTrascinata', 'loadSidecarTxtFiles',
    'fileDiMac', 'eFileImmagine', 'useRef', 'useEffect', 'useCallback', 'setIsDragging', 'svuotamentiRef', 'svuotamentoInCorsoRef', 'ripristinoInCorsoRef',
    'isTagEditorOpen', 'isApiKeyDialogOpen', 'aiuto', 'saveCloseDialog', 'confirmDialogRef', 'importSummaryRef', 'aperturaCartellaRef', 'Date', 'const salvaTxtRef = { current: { attivo: false, finiti: 0 } };\n' + js);

const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
// ITALIANO: l'orologio della pagina e' finto e lo sposta solo la prova: con quello vero, su un PC occupato i
//           300 ms in cui l'avviso si ignora finivano prima o dopo il previsto e la prova cadeva per caso.
// ENGLISH: the page's clock is fake and only the test moves it: with the real one, on a busy PC the 300 ms
//          during which the notice is ignored ended earlier or later than expected and the test failed at random.
let ora = 1000000;
const foto = { name: 'img0.jpg', type: 'image/jpeg' };
const testo = { name: 'note.txt', type: 'text/plain' };
const cartella = { name: 'Windows', type: '' };

// ITALIANO: la pagina finta. `rilascia` manda un evento drop; ogni voce ha il file e la sua maniglia (una
//           funzione, chiamata da onDrop come farebbe il browser). `avviso` e' il messaggio di main.cjs.
// ENGLISH: the fake page. `rilascia` sends a drop event; each entry has the file and its handle (a
//          function, called by onDrop as the browser would). `avviso` is the message from main.cjs.
const pagina = ({ editorAperto = false } = {}) => {
    const r = { notifiche: [], riepiloghi: 0, avviso: null };
    const eventi = {};
    const window = {
        electronAPI: { onFolderRestricted: (cb) => { r.avviso = cb; return () => { }; } },
        addEventListener: (nome, fn) => { eventi[nome] = fn; }, removeEventListener() { },
    };
    fabbrica(window, t, (m, tipo) => r.notifiche.push([m, tipo]), () => { r.riepiloghi++; }, async () => { },
        async () => ({ txtFiles: [], folderOf: null }), fileDiMac, eFileImmagine, (v) => ({ current: v }), (f) => { f(); }, (f) => f,
        () => { }, { current: 0 }, { current: false }, { current: false }, editorAperto, false, null, { isOpen: false }, { current: { isOpen: false } }, { current: { isOpen: false } }, { current: false }, { now: () => ora });
    r.rilascia = (voci) => eventi.drop({
        preventDefault() { },
        dataTransfer: { files: voci.map((v) => v.file), items: voci.map((v) => ({ kind: 'file', getAsFileSystemHandle: v.maniglia })) },
    });
    return r;
};
const rosso = [t.folderProtected, 'error'];
const negata = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));
const concessa = (file) => async () => ({ kind: 'file', name: file.name });
// ITALIANO: maniglia rifiutata con l'avviso prima (subito) o dopo (`ritardo` ms) il rifiuto. L'orologio finto avanza dello
//           stesso ritardo: fermo, la prova non si accorgeva se la tolleranza di 300 ms spariva.
// ENGLISH: refused handle with the notice before (at once) or after (`ritardo` ms) the refusal. The fake clock moves by the
//          same delay: standing still, the test did not notice if the 300 ms tolerance disappeared.
const protetta = (r, eCartella, ritardo) => () => {
    if (ritardo === undefined) r.avviso(eCartella); else setTimeout(() => { ora += ritardo; r.avviso(eCartella); }, ritardo);
    return negata();
};

console.log('\n--- una foto da una cartella protetta: si importa, nessun messaggio rosso ---');
{
    const r = pagina();
    r.rilascia([{ file: foto, maniglia: protetta(r, false) }]);
    await pausa(60);
    dice('avviso prima del rifiuto: un riepilogo, nessun messaggio', [1, []], [r.riepiloghi, r.notifiche]);
}
{
    const r = pagina();
    r.rilascia([{ file: foto, maniglia: protetta(r, false, 60) }]);
    await pausa(120);
    dice('avviso un attimo dopo il rifiuto: un riepilogo, nessun messaggio', [1, []], [r.riepiloghi, r.notifiche]);
}
{
    const r = pagina();
    r.rilascia([{ file: foto, maniglia: async () => { await pausa(80); r.avviso(false); return negata(); } }, { file: testo, maniglia: protetta(r, false) }]);
    await pausa(160);
    dice('maniglia lenta, foto con il suo .txt: un riepilogo, nessun messaggio', [1, []], [r.riepiloghi, r.notifiche]);
}
{
    const r = pagina({ editorAperto: true });
    r.rilascia([{ file: foto, maniglia: protetta(r, false, 20) }]);
    await pausa(80);
    dice('con l\'editor dei tag aperto resta solo «chiudi prima quella finestra»', [0, [[t.dropCloseWindowFirst, 'info']]], [r.riepiloghi, r.notifiche]);
}

console.log('\n--- quello che NON deve cambiare: gli avvisi veri restano ---');
{
    const r = pagina();
    r.rilascia([{ file: cartella, maniglia: protetta(r, true) }]);
    await pausa(60);
    dice('una cartella protetta trascinata: messaggio rosso, nessun riepilogo', [0, [rosso]], [r.riepiloghi, r.notifiche]);
}
{
    const r = pagina();
    r.rilascia([{ file: foto, maniglia: concessa(foto) }, { file: cartella, maniglia: protetta(r, true) }]);
    await pausa(60);
    dice('una foto insieme a una cartella protetta: messaggio rosso', [rosso], r.notifiche);
}
{
    const r = pagina();
    r.rilascia([{ file: testo, maniglia: protetta(r, false) }]);
    await pausa(400);
    dice('nessuna foto nel rilascio: il messaggio rosso resta, una volta', [0, [rosso]], [r.riepiloghi, r.notifiche]);
}
{
    const r = pagina();
    r.avviso(false);
    dice('un file rifiutato in una finestra Apri o Salva, senza trascinamento: messaggio rosso', [rosso], r.notifiche);
}
{
    const r = pagina();
    r.rilascia([{ file: foto, maniglia: concessa(foto) }]);
    // ITALIANO: prima rispondono le maniglie, e i 300 ms partono; poi passano.
    // ENGLISH: first the handles answer, and the 300 ms start; then they go by.
    await pausa(0);
    ora += 301;
    r.avviso(false);
    dice('...anche dopo il rilascio di una foto ormai finito', [rosso], r.notifiche);
}
{
    const r = pagina();
    r.avviso();
    dice('avviso senza il dato: vale come cartella, messaggio rosso', [rosso], r.notifiche);
}

process.exit(esito());

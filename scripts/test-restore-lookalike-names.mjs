/* ITALIANO: PROVA DELL'ANNULLAMENTO DELLO SVUOTAMENTO CON NOMI QUASI UGUALI
   Per Windows strasse_01.png e straße_01.png sono due file diversi, e cosi' la "è" in un pezzo solo e
   quella fatta di "e" + accento, "æ" e "ae", un cuore con o senza il suo carattere invisibile. Le
   tabelle dello script PowerShell confrontavano pero' le chiavi secondo la lingua, e li scambiavano
   per lo stesso nome: sul disco tornava una foto sola, ma la risposta era "ok" per tutte e due e
   l'altra restava nel Cestino senza che nessuno lo dicesse. Per questo qui si guardano i file tornati
   davvero e il loro contenuto, non solo la risposta.
   Si prova il canale VERO di electron/main.cjs con un Cestino finto fatto di file in una cartella
   temporanea (vedi main-harness.mjs). Nessuna finestra: PowerShell parte nascosto.
   Uso:  node scripts/test-restore-lookalike-names.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE UNDO OF THE EMPTYING WITH LOOKALIKE NAMES
   To Windows strasse_01.png and straße_01.png are two different files, and so are the one-piece "è"
   and the "e" + accent one, "æ" and "ae", a heart with or without its invisible character. The tables
   of the PowerShell script compared their keys by language rules though, and took them for the same
   name: only one photo came back to the disk, yet the answer was "ok" for both and the other one
   stayed in the Recycle Bin with nobody saying so. That is why this looks at the files really back and
   at their content, not only at the answer.
   The REAL channel of electron/main.cjs is exercised with a fake bin made of files in a temporary
   folder (see main-harness.mjs). No window: PowerShell starts hidden.
   Usage:  node scripts/test-restore-lookalike-names.mjs      (exits with code 1 if anything is off) */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { caricaMain, creaControlli } from './main-harness.mjs';

if (process.platform !== 'win32') {
    console.log('SALTATA: il ripristino dal Cestino esiste solo su Windows');
    process.exit(0);
}

const { handlers, impostaCestino } = caricaMain();
const { dice, esito } = creaControlli();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'itm-lookalike-'));
let codice = 1;
try {
    const cartella = path.join(tmp, 'dataset');
    const cestino = path.join(tmp, 'cestino-finto');
    fs.mkdirSync(cartella);
    fs.mkdirSync(cestino);

    // ITALIANO: mette nel Cestino finto i `nomi` (contenuto = il nome stesso) e chiede indietro i
    //           `chiesti`; restituisce gli esiti nell'ordine chiesto.
    // ENGLISH: puts `nomi` in the fake bin (content = the name itself) and asks `chiesti` back;
    //          returns the outcomes in the order asked.
    const annulla = async (nomi, chiesti = nomi) => {
        for (const c of [cartella, cestino]) for (const f of fs.readdirSync(c)) fs.rmSync(path.join(c, f), { force: true });
        impostaCestino(nomi.map((nome, i) => {
            const interno = path.join(cestino, `$RITM0${i}${path.extname(nome)}`);
            fs.writeFileSync(interno, nome);
            return { nome, interno, cartella, origine: path.join(cartella, nome), giorni: 0 };
        }));
        const res = await handlers.get('shell:restore-trashed')(null, chiesti.map((n) => path.join(cartella, n)));
        return { esiti: res.results.map((r) => r.esito), restored: res.restored, ok: res.ok };
    };
    // ITALIANO: ogni file tornato con dentro il proprio nome, e quante voci restano nel Cestino.
    // ENGLISH: every file back with its own name inside, and how many entries stay in the bin.
    const tornati = () => fs.readdirSync(cartella).sort().map((f) => [f, fs.readFileSync(path.join(cartella, f), 'utf8')]);
    const attesi = (nomi) => [...nomi].sort().map((n) => [n, n]);
    const rimasti = () => fs.readdirSync(cestino).length;

    const coppie = [
        ['ss e \u00df', 'strasse_01.png', 'stra\u00dfe_01.png'],
        ['i loro file .txt', 'strasse_01.txt', 'stra\u00dfe_01.txt'],
        ['\u00e8 in un pezzo e in due', 'caff\u00e8.png', 'caffe\u0300.png'],
        ['ae e \u00e6', 'aeon.png', '\u00e6on.png'],
        ['cuore con e senza U+FE0F', 'love\u2764.png', 'love\u2764\ufe0f.png'],
    ];
    console.log('\n--- due nomi quasi uguali svuotati insieme: tornano tutti e due ---');
    for (const [titolo, a, b] of coppie) {
        const r = await annulla([a, b]);
        dice(`${titolo}: tutti e due sul disco, ognuno col suo contenuto`, attesi([a, b]), tornati());
        dice('...il Cestino e\' vuoto e la risposta e\' ok per tutti e due', [0, ['ok', 'ok'], 2, true], [rimasti(), r.esiti, r.restored, r.ok]);
    }

    console.log('\n--- uno solo dei due e\' nel Cestino: l\'altro non passa per tornato ---');
    let r = await annulla(['strasse_01.png'], ['strasse_01.png', 'stra\u00dfe_01.png']);
    dice('quello che manca e\' "nonTrovato", non "ok"', [['ok', 'nonTrovato'], 1, false], [r.esiti, r.restored, r.ok]);
    dice('...e sul disco c\'e\' solo l\'altro', attesi(['strasse_01.png']), tornati());

    console.log('\n--- ne chiedo uno solo: il quasi omonimo (di un altro) resta nel Cestino ---');
    r = await annulla(['strasse_01.png', 'stra\u00dfe_01.png'], ['strasse_01.png']);
    dice('torna solo quello chiesto', [['ok'], attesi(['strasse_01.png']), 1], [r.esiti, tornati(), rimasti()]);

    console.log('\n--- maiuscole e minuscole diverse restano lo stesso file ---');
    r = await annulla(['CAFF\u00c8_01.PNG', 'Due.png'], ['caff\u00e8_01.png', 'DUE.PNG']);
    dice('tornano tutti e due', [['ok', 'ok'], attesi(['CAFF\u00c8_01.PNG', 'Due.png']), 0], [r.esiti, tornati(), rimasti()]);

    codice = esito();
} finally {
    fs.rmSync(tmp, { recursive: true, force: true });
}
process.exit(codice);

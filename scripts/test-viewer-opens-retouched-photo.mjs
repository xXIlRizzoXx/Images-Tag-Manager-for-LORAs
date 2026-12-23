/* ITALIANO: PROVA DELLA FOTO RITOCCATA FUORI E APERTA DOPO
   Il File preso all'importazione non si legge piu' se il file cambia sul disco. Il visualizzatore
   rileggeva la foto solo al ritorno sulla finestra e solo se era gia' aperta: una foto ritoccata a
   visualizzatore chiuso (o aperto su un'altra), aperta dopo, mostrava «formato non supportato... oppure
   file danneggiato» su un file buono. Ora il controllo parte anche all'apertura e con le frecce.
   Si esegue l'effetto VERO di src/App.tsx (ricontrolla) su un disco finto, dove un File vale solo finche'
   il file non cambia, come in Chromium.
   Uso:  node scripts/test-viewer-opens-retouched-photo.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE PHOTO RETOUCHED OUTSIDE AND OPENED LATER
   The File taken at import can no longer be read once the file changes on disk. The viewer re-read the
   photo only when returning to the window and only if it was already open: a photo retouched with the
   viewer closed (or open on another one), opened later, showed "format not supported... or damaged file"
   on a good file. Now the check also runs on opening and with the arrows.
   The REAL effect of src/App.tsx (ricontrolla) runs on a fake disk, where a File is good only until the
   file changes, as in Chromium.
   Usage:  node scripts/test-viewer-opens-retouched-photo.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8').replace(/\r/g, '');
const inizio = sorgente.indexOf('    useEffect(() => {\n        const ricontrolla = async () => {');
const coda = '\n    }, [selectedImageId, t]);\n';
const fine = inizio < 0 ? -1 : sorgente.indexOf(coda, inizio);
if (fine < 0) { console.log('NO  effetto ricontrolla non trovato in src/App.tsx'); process.exit(1); }
const codice = (await esbuild.transform(sorgente.slice(inizio, fine + coda.length), { loader: 'ts' })).code;
const NOMI = ['useEffect', 'selectedImageId', 'reloadingRef', 'imagesRef', 'generateThumbnail', 'anteprimeProgettoRef', 'portaSegno', 'tagDelleTriggerRef',
    'isUndoRedoAction', 'setImages', 'setHistory', 'showNotification', 't', 'window'];
const effetto = new Function(...NOMI, codice);
const riferimento = /const reloadingRef = useRef(?:<[^\n]*?>)?\((.*)\);/.exec(sorgente);
const t = { imageReloaded: 'ricaricata' };
const giri = async (n = 10) => { for (let i = 0; i < n; i++) await new Promise(ok => setImmediate(ok)); };

// ITALIANO: l'app finta. `ritocca` cambia un file sul disco; `apri` cambia la foto del visualizzatore (null =
//           chiuso) e ridisegna; `fuoco` = si torna sul programma. `attesa[nome]` tiene ferma la lettura.
// ENGLISH: the fake app. `ritocca` changes a file on disk; `apri` changes the viewer's photo (null = closed)
//          and redraws; `fuoco` = back to the program. `attesa[nome]` holds the read.
const creaApp = (nomi) => {
    const disco = Object.fromEntries(nomi.map(n => [n, 100])), attesa = {}, ascolti = new Set();
    const leggi = (nome) => ({ name: nome, lastModified: disco[nome] });
    const a = { avvisi: 0, miniature: 0, letture: 0, attesa, aperta: null };
    const dirHandle = { getFileHandle: async (nome) => ({ getFile: async () => { a.letture++; await attesa[nome]; return leggi(nome); } }) };
    const imagesRef = { current: nomi.map(n => ({ id: n, file: leggi(n), thumb: 'blob:' + n, tags: [], width: 1, height: 1, dirHandle })) };
    let cronologia = [imagesRef.current], pulisci = null;
    const reloadingRef = { current: new Function('return ' + riferimento[1])() };
    const disegna = () => {
        pulisci?.();
        const dip = {
            useEffect: (fn) => { pulisci = fn(); }, selectedImageId: a.aperta, reloadingRef, imagesRef,
            generateThumbnail: async () => { a.miniature++; return { url: 'blob:nuova', width: 2, height: 2 }; },
            anteprimeProgettoRef: { current: new Set() }, portaSegno: (_, copia) => copia, tagDelleTriggerRef: { current: new WeakMap() },
            isUndoRedoAction: { current: false }, setImages: (f) => { imagesRef.current = f(imagesRef.current); }, setHistory: (f) => { cronologia = f(cronologia); },
            showNotification: () => { a.avvisi++; }, t,
            window: { addEventListener: (_, g) => ascolti.add(g), removeEventListener: (_, g) => ascolti.delete(g) },
        };
        effetto(...NOMI.map(n => dip[n]));
    };
    a.ritocca = (nome, data = disco[nome] + 50) => { disco[nome] = data; };
    a.apri = (nome) => { a.aperta = nome; disegna(); };
    a.fuoco = () => { for (const g of [...ascolti]) g(); };
    // ITALIANO: il File in galleria, e quello nell'ultimo passo della cronologia, si leggono ancora?
    // ENGLISH: can the gallery's File, and the one in the last history step, still be read?
    a.siLegge = (nome) => [imagesRef.current, cronologia.at(-1)].map(l => l.find(i => i.id === nome).file.lastModified === disco[nome]);
    disegna();
    return a;
};
const SI = [true, true];

console.log('\n--- foto ritoccata a visualizzatore chiuso, poi aperta ---');
{
    const a = creaApp(['a.png', 'b.png']);
    a.ritocca('a.png');
    a.fuoco();
    await giri();
    a.apri('a.png');
    await giri();
    dice('il visualizzatore riceve la foto nuova, con un solo avviso e una miniatura', [SI, 1, 1], [a.siLegge('a.png'), a.avvisi, a.miniature]);
    a.apri(null);
    a.apri('a.png');
    await giri();
    dice('riaperta senza altri ritocchi: nessun altro avviso', [1, 1], [a.avvisi, a.miniature]);
    a.ritocca('b.png');
    a.fuoco();
    await giri();
    a.apri('b.png');
    await giri();
    dice('visualizzatore aperto su un\'altra foto, poi le frecce: anche quella si rilegge', [SI, 2], [a.siLegge('b.png'), a.avvisi]);
}

console.log('\n--- due foto ritoccate, frecce veloci ---');
{
    const a = creaApp(['a.png', 'b.png']);
    a.ritocca('a.png');
    a.ritocca('b.png');
    let libera = () => { };
    a.attesa['a.png'] = new Promise(ok => { libera = ok; });
    a.apri('a.png');
    await giri();
    a.apri('b.png');
    await giri();
    dice('la seconda si rilegge mentre la prima e\' ancora in lettura', [SI, 1], [a.siLegge('b.png'), a.avvisi]);
    a.apri('a.png');
    a.fuoco();
    libera();
    await giri();
    dice('tornati sulla prima durante la sua lettura: una rilettura sola', [SI, 2, 2], [a.siLegge('a.png'), a.avvisi, a.miniature]);
}

console.log('\n--- file rimesso con una data piu\' vecchia ---');
{
    const a = creaApp(['a.png']);
    a.ritocca('a.png', 40);
    a.apri('a.png');
    await giri();
    dice('anche quello si rilegge', [SI, 1], [a.siLegge('a.png'), a.avvisi]);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const a = creaApp(['a.png']);
    a.apri('a.png');
    a.fuoco();
    await giri();
    dice('foto non cambiata: nessun avviso, nessuna miniatura rifatta', [0, 0], [a.avvisi, a.miniature]);
    a.ritocca('a.png');
    a.fuoco();
    a.fuoco();
    await giri();
    dice('ritoccata a visualizzatore aperto, due ritorni ravvicinati: un solo ricarico', [SI, 1, 1], [a.siLegge('a.png'), a.avvisi, a.miniature]);
    const letture = a.letture;
    a.apri(null);
    a.fuoco();
    await giri();
    dice('a visualizzatore chiuso non si legge niente', letture, a.letture);
}

process.exit(esito());

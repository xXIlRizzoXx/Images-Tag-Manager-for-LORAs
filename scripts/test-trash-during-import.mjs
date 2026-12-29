/* ITALIANO: PROVA DI "SVUOTA CESTINO" MENTRE UN'IMPORTAZIONE E' IN CORSO
   La cartella ha a.png, a.jpg e un solo a.txt. a.png e' gia' aperta e sta nel cestino dell'app; si
   preme "Carica Cartella" per prendere a.jpg e, mentre si creano le anteprime, si svuota il cestino.
   Il .txt condiviso si cercava solo fra le foto in galleria e quelle chiuse: a.jpg, ancora in arrivo,
   non contava, a.txt andava nel Cestino di Windows (o per sempre, su chiavette e schede SD) e a.jpg
   entrava "salvata" ma senza il suo .txt sul disco, senza nessun avviso.
   Girano insieme i testi VERI di src/App.tsx: import (import-harness.mjs) e cestino (trash-harness.mjs).
   Uso:  node scripts/test-trash-during-import.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF "EMPTY TRASH" WHILE AN IMPORT IS RUNNING
   The folder has a.png, a.jpg and a single a.txt. a.png is already open and sits in the app's trash;
   "Load Folder" is pressed to take a.jpg in and, while the thumbnails are made, the trash is emptied.
   The shared .txt was looked for only among the gallery and closed photos: a.jpg, still on its way in,
   did not count, a.txt went to the Windows Recycle Bin (or for good, on USB sticks and SD cards) and
   a.jpg came in "saved" but with no .txt on disk, with no notice at all.
   The REAL code of src/App.tsx runs together: import (import-harness.mjs) and trash (trash-harness.mjs).
   Usage:  node scripts/test-trash-during-import.mjs      (exits with code 1 if anything is off) */

import * as I from './import-harness.mjs';
import * as T from './trash-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const DIR = 'E:\\dataset\\';
const TXT = DIR + 'a.txt';
const foto = (id, nome, dirHandle, extra = {}) => ({
    ...T.foto(id), file: { name: nome, percorso: DIR + nome, size: 10, lastModified: 1000 },
    tags: ['cat', 'red dress'], originalTags: ['cat', 'red dress'], dirHandle, lottoImport: 'L1', cartellaImport: 'dataset', ...extra,
});

// ITALIANO: l'import vero di a.png (gia' aperta) e a.jpg; mentre legge a.txt si svuota il cestino.
// ENGLISH: the real import of a.png (already open) and a.jpg; while it reads a.txt the trash is emptied.
const giro = async ({ perSempre = false } = {}) => {
    const h = I.cartella('X', 'dataset');
    const png = foto('PNG', 'a.png', h);
    const api = T.apiFinta(perSempre ? { esitoDi: () => 'rifiutato' } : {});
    const app = I.creaApp({ iniziali: [png] });
    const cestino = T.creaApp([png], { api, importInCorsoRef: app.refs.importInCorsoRef });
    const d = I.riepilogo(h, ['a.png', 'a.jpg']);
    let inLettura, continua;
    const letto = new Promise(ok => { inLettura = ok; });
    const attesa = new Promise(ok => { continua = ok; });
    const txt = { name: 'a.txt', size: 14, lastModified: 1000, percorso: TXT,
        arrayBuffer: async () => { inLettura(); await attesa; return new TextEncoder().encode('cat, red dress').buffer; } };
    d.txtFiles = [txt];
    d.folderOf.set(txt, h);
    const importa = app.conferma(d);
    await letto;
    await cestino.render().handleEmptyTrash();
    await cestino.attendi(10);
    if (perSempre) { await cestino.stato.confirmDialog.onConfirm(); await cestino.attendi(10); }
    continua();
    await importa;
    return { h, api, app, cestino };
};

console.log('\n--- Svuota cestino mentre a.jpg sta arrivando ---');
{
    const { api, app, cestino } = await giro();
    dice('nel Cestino di Windows va solo a.png', [DIR + 'a.png'], api.chiamate.flat());
    dice('a.png esce dal progetto', [], cestino.vista());
    const jpg = app.images.find(i => i.file.name === 'a.jpg');
    dice('a.jpg entra con i tag del suo .txt', ['cat', 'red dress'], jpg && jpg.tags);
    // ITALIANO: il .txt era rimasto per a.jpg: l'annullamento non lo chiede indietro.
    // ENGLISH: the .txt had stayed for a.jpg: the undo does not ask it back.
    await cestino.render().annullaSvuotamento();
    await cestino.attendi(10);
    dice('l\'annullamento chiede indietro solo a.png', [[DIR + 'a.png']], api.ripristini);
}

console.log('\n--- Elimina per sempre (chiavetta / scheda SD) mentre a.jpg sta arrivando ---');
{
    const { h, cestino } = await giro({ perSempre: true });
    dice('dalla cartella si cancella solo a.png', ['a.png'], h.rimossi);
    dice('a.png esce dal progetto', [], cestino.vista());
}

// ITALIANO: gli altri casi con l'elenco "in arrivo" scritto a mano, come lo scrive confermaImport.
// ENGLISH: the other cases with the "on their way in" list written by hand, as confermaImport writes it.
const inArrivo = (nome, { dove = DIR, cartella = null, progetto = 0, percorso = true } = {}) => ({ progetto, foto: [{
    percorso: percorso ? dove + nome : '', nome, cartella, dimensione: 10, modificata: 1000, lotto: '', cartellaImport: 'dataset',
    file: { name: nome, percorso: percorso ? dove + nome : '', size: 10, lastModified: 1000 },
}] });
const svuota = async (fotoAperte, voci, api = T.apiFinta()) => {
    const cestino = T.creaApp(fotoAperte, { api, importInCorsoRef: { current: voci } });
    await cestino.render().handleEmptyTrash();
    await cestino.attendi(10);
    if (cestino.stato.confirmDialog.isOpen) { await cestino.stato.confirmDialog.onConfirm(); await cestino.attendi(10); }
    return { api, cestino };
};

console.log('\n--- la X su a.png, e una cartella senza percorsi (rete) ---');
{
    const api = T.apiFinta();
    const cestino = T.creaApp([foto('PNG', 'a.png', null)], { api, importInCorsoRef: { current: [inArrivo('a.jpg')] } });
    await cestino.render().handleDeletePermanently('PNG');
    await cestino.attendi(10);
    dice('la X: nel Cestino di Windows va solo a.png', [DIR + 'a.png'], api.chiamate.flat());
    const h = I.cartella('X', 'dataset'), h2 = I.cartella('X', 'dataset');
    const png = foto('PNG', 'a.png', h);
    png.file.percorso = '';
    await svuota([png], [inArrivo('a.jpg', { cartella: h2, percorso: false })]);
    dice('senza percorsi, stessa cartella: si cancella solo a.png', ['a.png'], h.rimossi);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    let r = await svuota([foto('PNG', 'a.png', null)], [inArrivo('a.jpg', { dove: 'E:\\altra\\' })]);
    dice('a.jpg in arrivo da un\'altra cartella: a.txt se ne va con a.png', [DIR + 'a.png', TXT], r.api.chiamate.flat());
    r = await svuota([foto('PNG', 'a.png', null)], [inArrivo('a.jpg', { progetto: 7 })]);
    dice('a.jpg in arrivo in un progetto gia\' chiuso: a.txt se ne va', [DIR + 'a.png', TXT], r.api.chiamate.flat());
    r = await svuota([foto('PNG', 'a.png', null)], [inArrivo('a.png')]);
    dice('in arrivo c\'e\' la stessa a.png: a.txt se ne va, niente orfani', [DIR + 'a.png', TXT], r.api.chiamate.flat());
    r = await svuota([foto('PNG', 'a.png', null)], [inArrivo('b.jpg')]);
    dice('in arrivo c\'e\' un\'altra foto: a.txt se ne va', [DIR + 'a.png', TXT], r.api.chiamate.flat());
    // ITALIANO: durante la prima attesa di confermaImport l'elenco ha TUTTE le foto della cartella, anche le aperte.
    // ENGLISH: during confermaImport's first wait the list holds ALL the folder's photos, the open ones too.
    r = await svuota([foto('PNG', 'a.png', null), foto('JPG', 'a.jpg', null)], [inArrivo('a.png'), inArrivo('a.jpg')]);
    dice('tutte e due svuotate insieme: a.txt va via una volta sola', 1, r.api.chiamate.flat().filter(p => p === TXT).length);
}

process.exit(esito());

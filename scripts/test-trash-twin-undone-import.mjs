/* ITALIANO: PROVA DI "SVUOTA CESTINO" CON LA FOTO GEMELLA TOLTA DA Ctrl+Z
   a.png e a.jpg stanno nella stessa cartella e usano lo stesso a.txt. a.png e' nel cestino del programma,
   a.jpg si importa dopo e un Ctrl+Z annulla l'importazione: la foto esce dalla galleria ma resta sul disco, e
   Ctrl+Shift+Z la riporta. Svuotando il cestino in quel momento, a.txt se ne andava con a.png (per sempre su
   chiavette e schede SD), e a.jpg tornava "salvata" ma senza il suo .txt. La regola: conta anche una foto che
   sta solo nei passi della cronologia, come gia' una chiusa con la X.
   Si eseguono i testi VERI di src/App.tsx (trash-harness.mjs).
   Uso:  node scripts/test-trash-twin-undone-import.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF "EMPTY TRASH" WITH THE TWIN PHOTO REMOVED BY Ctrl+Z
   a.png and a.jpg sit in the same folder and use the same a.txt. a.png is in the app's trash, a.jpg is
   imported afterwards and a Ctrl+Z undoes the import: the photo leaves the gallery but stays on disk, and
   Ctrl+Shift+Z brings it back. Emptying the trash at that moment, a.txt left with a.png (for good on USB
   sticks and SD cards), and a.jpg came back "saved" but with no .txt. The rule: a photo that is only in the
   history steps counts too, as one closed with the X already does.
   The REAL code of src/App.tsx is run (trash-harness.mjs).
   Usage:  node scripts/test-trash-twin-undone-import.mjs      (exits with code 1 if anything is off) */

import { creaApp, apiFinta, cartellaFinta } from './trash-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const foto = (id, nome, cartella, dove) => ({
    id, file: { name: nome, percorso: dove + nome }, thumb: 'blob:' + id, tags: ['cat', 'dog'], originalTags: ['cat', 'dog'],
    isTrashed: false, dirHandle: cartella, width: 1, height: 1,
});
// ITALIANO: a.png nel cestino, poi l'import di `altra`; `poi` fa il resto prima dello svuotamento.
// ENGLISH: a.png in the trash, then the import of `altra`; `poi` does the rest before the emptying.
const giro = async ({ usb = false, altra = 'a.jpg', dove = 'E:\\d\\', poi = async () => { } } = {}) => {
    const cartella = usb ? cartellaFinta() : null;
    if (cartella) cartella.values = () => ({ next: async () => ({}) });
    const api = apiFinta({ txtSulDisco: () => true, esitoDi: () => (usb ? 'rifiutato' : 'ok') });
    const app = creaApp([], { api });
    await app.attendi();
    app.modifica(p => [...p, foto('png', 'a.png', cartella, 'E:\\d\\')]); await app.attendi();
    app.cestina('png'); await app.attendi();
    app.modifica(p => [...p, foto('jpg', altra, cartella, dove)]); await app.attendi();
    const passi = {
        annulla: async () => { app.render().handleUndo(); await app.attendi(); },
        rifai: async () => { app.render().handleRedo(); await app.attendi(); },
        svuota: async () => {
            await app.render().handleEmptyTrash(); await app.attendi();
            if (usb) { await app.stato.confirmDialog.onConfirm(); await app.attendi(); }
        },
    };
    await poi(app, passi);
    await passi.svuota();
    return { app, passi, tolti: () => (usb ? cartella.rimossi : api.chiamate.flat().map(p => p.split('\\').pop())) };
};
const ctrlZ = async (_app, p) => { await p.annulla(); };

for (const usb of [false, true]) {
    console.log(usb ? '\n--- chiavetta o scheda SD, «Elimina per sempre» ---' : '\n--- Cestino di Windows ---');
    const r = await giro({ usb, poi: ctrlZ });
    dice('importazione di a.jpg annullata: va via solo a.png, a.txt resta', ['a.png'], r.tolti());
    await r.passi.rifai();
    dice('Ctrl+Shift+Z riporta a.jpg con i suoi tag', ['jpg', ['cat', 'dog']], [r.app.vista().join(), r.app.stato.images[0] && r.app.stato.images[0].tags]);
    // ITALIANO: ora si svuota anche lei: con l'ultima foto che lo usa a.txt se ne va.
    // ENGLISH: now it is emptied too: a.txt leaves with the last photo that uses it.
    r.app.cestina('jpg'); await r.app.attendi();
    await r.passi.svuota();
    dice('svuotata anche a.jpg, a.txt se ne va con lei', ['a.jpg', 'a.png', 'a.txt'], [...r.tolti()].sort());
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const r = await giro();
    dice('a.jpg in galleria: va via solo a.png, come sempre', ['a.png'], r.tolti());
}
{
    const r = await giro({ poi: async (app) => { app.cestina('jpg'); await app.attendi(); } });
    dice('tutte e due nel cestino: a.txt se ne va', ['a.jpg', 'a.png', 'a.txt'], [...r.tolti()].sort());
}
{
    const r = await giro({ dove: 'E:\\altra\\', poi: ctrlZ });
    dice('importazione annullata di a.jpg di un\'ALTRA cartella: non trattiene a.txt', ['a.png', 'a.txt'], [...r.tolti()].sort());
}
{
    const r = await giro({ altra: 'b.jpg', poi: ctrlZ });
    dice('importazione annullata di b.jpg: non trattiene a.txt', ['a.png', 'a.txt'], [...r.tolti()].sort());
}

process.exit(esito());

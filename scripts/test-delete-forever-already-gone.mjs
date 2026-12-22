/* ITALIANO: PROVA: "ELIMINA PER SEMPRE" SU UNA FOTO IL CUI FILE NON C'E' PIU'
   Una cartella di rete aperta con "Carica Cartella" non da' il percorso delle foto: il cestino passa dalla
   seconda conferma e cancella dalla cartella (removeEntry). Se a.png era gia' stata cancellata (Esplora
   file, un altro PC), removeEntry risponde NotFoundError e la foto restava nel cestino dell'app per
   sempre: "Foto eliminate per sempre: 0. Non eliminate: 1" a ogni tentativo. Ora, se la cartella
   risponde ancora, la foto esce e il messaggio dice che il suo file non c'era piu', come per le foto con
   il percorso. Casi vicini: la rete scollegata da' lo stesso errore, e li' la foto resta; un file
   bloccato resta; il .txt in comune con un'altra foto resta; i conti del messaggio sono separati.
   Si eseguono i testi VERI di src/App.tsx (vedi trash-harness.mjs).
   Uso:  node scripts/test-delete-forever-already-gone.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST: "DELETE FOREVER" ON A PHOTO WHOSE FILE IS NO LONGER THERE
   A network folder opened with "Load Folder" does not give the photos' path: the trash goes through the
   second confirmation and deletes from the folder (removeEntry). If a.png had already been deleted (File
   Explorer, another PC), removeEntry answers NotFoundError and the photo stayed in the app's trash for
   ever: "Photos deleted for good: 0. Not deleted: 1" on every try. Now, if the folder still answers, the
   photo leaves and the message says its file was no longer there, as for the photos with a path.
   Neighbouring cases: a disconnected network gives the same error, and there the photo stays; a locked
   file stays; a .txt shared with another photo stays; the message's counts are separate.
   The REAL code of src/App.tsx is run (see trash-harness.mjs).
   Usage:  node scripts/test-delete-forever-already-gone.mjs      (exits with code 1 if anything is off) */

import { creaApp, apiFinta, foto, t } from './trash-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const errore = (nome) => new DOMException('finto', nome);
// ITALIANO: la cartella come quella vera: removeEntry di un nome che non c'e' da' NotFoundError; `scollegata`
//           = la rete non risponde (NotFoundError su tutto); `senzaElenco` = un handle che non si puo' leggere.
// ENGLISH: the folder like the real one: removeEntry of a missing name gives NotFoundError; `scollegata` =
//          the network does not answer (NotFoundError on everything); `senzaElenco` = a handle that cannot be read.
const cartella = (nomi, { scollegata = false, bloccati = [], senzaElenco = false } = {}) => {
    const c = { name: 'dataset', disco: new Set(nomi), scollegata };
    c.removeEntry = async (nome) => {
        await new Promise(ok => setTimeout(ok, 0));
        if (c.scollegata || !c.disco.has(nome)) throw errore('NotFoundError');
        if (bloccati.includes(nome)) throw errore('NoModificationAllowedError');
        c.disco.delete(nome);
    };
    if (!senzaElenco) c.values = () => {
        const voci = [...c.disco]; let i = 0;
        return { [Symbol.asyncIterator]() { return this; }, async next() {
            if (c.scollegata) throw errore('NotFoundError');
            return i < voci.length ? { value: { kind: 'file', name: voci[i++] }, done: false } : { value: undefined, done: true };
        } };
    };
    return c;
};
const senzaPercorso = () => { const api = apiFinta(); api.getPathForFile = () => ''; return api; };
const conferma = async (app) => { await app.stato.confirmDialog.onConfirm(); await app.attendi(10); };
const svuota = async (app) => { await app.render().handleEmptyTrash(); await app.attendi(10); await conferma(app); };
const una = t.deleteAlreadyGoneOne;
const eliminate = (n) => t.deleteForGoodDone.replace('{done}', String(n));
const parziale = (n, k) => t.deleteForGoodPartial.replace('{done}', String(n)).replace('{failed}', String(k));

console.log('\n--- il file non c\'e\' piu\', la cartella risponde ---');
{
    const c = cartella(['a.txt', 'z.png']);
    const app = creaApp([foto('a', { cartella: c })], { api: senzaPercorso() });
    await svuota(app);
    dice('"Svuota Cestino": la foto esce dal cestino dell\'app', [], app.vista());
    dice('...il messaggio dice solo che il file non c\'era piu\'', [[una, 'success']], app.notifiche);
    dice('...il suo .txt rimasto si toglie, gli altri file no', ['z.png'], [...c.disco]);
    dice('...e la finestra del cestino si chiude', false, app.stato.isTrashOpen);
}
{
    const c = cartella([]);
    const app = creaApp([foto('a', { cartella: c })], { api: senzaPercorso() });
    await app.render().handleDeletePermanently('a'); await app.attendi(10);
    await conferma(app);
    dice('la X su una foto, cartella rimasta vuota: esce lo stesso', [[], [[una, 'success']]], [app.vista(), app.notifiche]);
}
{
    const c = cartella(['b.png', 'b.txt']);
    const app = creaApp([foto('a', { cartella: c }), foto('b', { cartella: c })], { api: senzaPercorso() });
    await svuota(app);
    dice('una sparita e una cancellata: conti separati', [[], [[una + ' · ' + eliminate(1), 'success']]], [app.vista(), app.notifiche]);
}
{
    const c = cartella([]);
    const app = creaApp([foto('a', { cartella: c }), foto('b', { cartella: c })], { api: senzaPercorso() });
    await svuota(app);
    dice('due sparite: la frase al plurale', [[t.deleteAlreadyGone.replace('{n}', '2'), 'success']], app.notifiche);
}
{
    const c = cartella(['b.png', 'b.txt', 'c.png'], { bloccati: ['c.png'] });
    const app = creaApp([foto('a', { cartella: c }), foto('b', { cartella: c }), foto('c', { cartella: c })], { api: senzaPercorso() });
    await svuota(app);
    dice('una sparita, una cancellata, una bloccata: resta solo quella bloccata', [['c(cestino)'], [[una + ' · ' + parziale(1, 1), 'error']]], [app.vista(), app.notifiche]);
}
{
    // ITALIANO: la prima parte (Cestino di Windows) ne ha gia' trovata una sparita: una frase sola.
    // ENGLISH: the first part (Windows Recycle Bin) already found one gone: a single sentence.
    const c = cartella([]);
    const api = apiFinta();
    api.getPathForFile = (f) => (f.name === 'a.png' ? f.percorso : '');
    const vera = api.trashFiles;
    api.trashFiles = async (p) => { await vera(p); return { ok: true, trashed: 0, failed: 0, results: p.map(() => 'ok') }; };
    const app = creaApp([foto('a'), foto('b', { cartella: c })], { api });
    await svuota(app);
    dice('sparite in tutte e due le parti: si sommano', [[], [[t.deleteAlreadyGone.replace('{n}', '2'), 'success']]], [app.vista(), app.notifiche]);
}
{
    const c = cartella(['a.txt', 'a.jpg']);
    const gemella = { ...foto('g', { cestinata: false, cartella: c }), file: { name: 'a.jpg', percorso: '' } };
    const app = creaApp([foto('a', { cartella: c }), gemella], { api: senzaPercorso() });
    await svuota(app);
    dice('.txt in comune con una foto in galleria: resta sul disco', [['g'], ['a.txt', 'a.jpg']], [app.vista(), [...c.disco]]);
}

console.log('\n--- quello che NON deve cambiare ---');
for (const [nome, opz] of [['rete scollegata', { scollegata: true }], ['cartella che non si puo\' leggere', { senzaElenco: true }]]) {
    const c = cartella([], opz);
    const app = creaApp([foto('a', { cartella: c })], { api: senzaPercorso() });
    await svuota(app);
    dice(nome + ': la foto resta nel cestino, con l\'errore di prima', [['a(cestino)'], [[parziale(0, 1), 'error']]], [app.vista(), app.notifiche]);
}
{
    const c = cartella(['a.png', 'a.txt'], { bloccati: ['a.png'] });
    const app = creaApp([foto('a', { cartella: c })], { api: senzaPercorso() });
    await svuota(app);
    dice('file bloccato: la foto e il suo .txt restano', [['a(cestino)'], ['a.png', 'a.txt'], [[parziale(0, 1), 'error']]], [app.vista(), [...c.disco], app.notifiche]);
}
{
    const c = cartella(['a.png', 'a.txt']);
    const app = creaApp([foto('a', { cartella: c })], { api: senzaPercorso() });
    await svuota(app);
    dice('file presente: cancellato con il suo .txt', [[], [], [[eliminate(1), 'success']]], [app.vista(), [...c.disco], app.notifiche]);
}

process.exit(esito());

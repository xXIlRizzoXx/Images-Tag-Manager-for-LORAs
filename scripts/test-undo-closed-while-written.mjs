/* ITALIANO: PROVA DI UNA FOTO FUORI DALLA GALLERIA MENTRE IL SUO .txt VIENE SCRITTO
   Il programma aggiornava il ricordo di cosa c'e' sul disco solo per le foto in galleria. Una foto chiusa con
   la X (o tolta da Ctrl+Z oltre l'importazione) mentre «Salva Modifiche» scriveva tornava quindi con il ricordo
   vecchio: tolto il tag appena salvato, «Salva» diceva «Nessuna modifica da salvare» e quel tag restava nel
   .txt; senza toccare niente chiedeva «Sovrascrivere?», dando la colpa a un altro programma. Lo stesso, senza
   nessuna lentezza, se il .txt di una foto chiusa lo riscriveva l'editor dei file di tag o il Salva della sua
   gemella (a.png e a.jpg usano lo stesso a.txt): li' la foto tornava anche con i tag vecchi.
   Le regole: chi torna da Ctrl+Z o Ctrl+Shift+Z ricorda il disco di adesso; se il .txt l'ha riscritto qualcun
   altro ne ha anche i tag, con sopra le modifiche sue. Un Salva dopo non deve togliere quei tag dal .txt.
   Si eseguono i testi VERI di src/App.tsx (undo-harness.mjs) con un disco finto.
   Uso:  node scripts/test-undo-closed-while-written.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF A PHOTO OUT OF THE GALLERY WHILE ITS .txt IS BEING WRITTEN
   The program updated its record of what is on disk only for the photos in the gallery. A photo closed with the
   X (or removed by Ctrl+Z past the import) while "Save Changes" was writing therefore came back with the old
   record: with the tag just saved removed, "Save" said "No changes to save" and that tag stayed in the .txt;
   with nothing touched it asked "Overwrite?", blaming another program. The same, with no slowness at all, when
   the .txt of a closed photo was rewritten by the tag file editor or by its twin's Save (a.png and a.jpg use
   the same a.txt): there the photo came back with the old tags too.
   The rules: whoever comes back with Ctrl+Z or Ctrl+Shift+Z remembers the disk as it is now; if someone else
   rewrote the .txt it has those tags too, with its own edits on top. A Save afterwards must not take those tags
   out of the .txt.
   The REAL code of src/App.tsx is run (undo-harness.mjs) with a fake disk.
   Usage:  node scripts/test-undo-closed-while-written.mjs      (exits with code 1 if anything is off) */

import { creaApp, t } from './undo-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();

// ITALIANO: una cartella finta con i suoi .txt; `blocca(nome)` ferma la scrittura di quel file fino a `sblocca()`.
// ENGLISH: a fake folder with its .txt files; `blocca(nome)` holds that file's write until `sblocca()`.
const cartella = (iniziali) => {
    const disco = new Map(Object.entries(iniziali));
    let ferma = '', sblocca = () => { };
    const ds = { name: 'ds', disco, blocca: (n) => { ferma = n; }, sblocca: () => sblocca() };
    ds.isSameEntry = async (a) => a === ds;
    ds.getFileHandle = async (f, opz) => {
        const n = f.toLowerCase();
        if (n.endsWith('.txt') && !disco.has(n) && !(opz && opz.create)) throw new DOMException('not found', 'NotFoundError');
        return { name: n, dove: ds, isSameEntry: async (o) => !!o && o.name === n && o.dove === ds, getFile: async () => new File([disco.get(n) || ''], n),
            createWritable: async () => { let s = ''; return { write: async (x) => { s += x; }, abort: async () => { },
                close: async () => { if (ferma === n) { ferma = ''; await new Promise(ok => { sblocca = ok; }); } disco.set(n, s); } }; } };
    };
    return ds;
};
const foto = (id, nome, ds, tags = ['cat']) => ({ id, file: { name: nome }, thumb: 'blob:' + id, tags: [...tags], originalTags: [...tags], isTrashed: false, dirHandle: ds, width: 1, height: 1 });
const prepara = async (elenco, opzioni) => {
    const app = creaApp(elenco, opzioni);
    app.importa(); await app.attendi();
    const p = {
        app, domande: 0,
        metti: async (id, tags) => { app.modifica(x => x.map(i => (i.id === id ? { ...i, tags: [...tags] } : i))); await app.attendi(); },
        aggiungi: async (f) => { app.modifica(x => [...x, f]); await app.attendi(); },
        // ITALIANO: la X della card (lo stesso setImages di handleCloseImage).  ENGLISH: the card's X (the same setImages as handleCloseImage).
        chiudi: async (id) => { app.modifica(x => x.filter(i => i.id !== id)); await app.attendi(); },
        annulla: async (volte = 1) => { for (let i = 0; i < volte; i++) { app.render().handleUndo(); await app.attendi(); } },
        rifai: async (volte = 1) => { for (let i = 0; i < volte; i++) { app.render().handleRedo(); await app.attendi(); } },
        // ITALIANO: un Salva intero: l'ultimo avviso; una domanda «Sovrascrivere?» si conta e si risponde «Sovrascrivi».
        // ENGLISH: a whole Save: the last notice; an "Overwrite?" question is counted and answered "Overwrite".
        salva: async () => {
            const lavoro = app.render().handleSaveChanges();
            for (let i = 0; i < 10; i++) { await app.attendi(); const d = app.stato.confirmDialog; if (d && d.isOpen) { p.domande++; d.onConfirm(); } }
            await lavoro; await app.attendi();
            return app.notifiche[app.notifiche.length - 1][0];
        },
        // ITALIANO: «Salva Modifiche» fermo sulla scrittura di `nome`; torna chi lo lascia finire.
        // ENGLISH: "Save Changes" held on the write of `nome`; returns whoever lets it finish.
        salvaFermo: async (ds, nome) => {
            ds.blocca(nome);
            const lavoro = app.render().handleSaveChanges();
            for (let i = 0; i < 40; i++) await new Promise(ok => setTimeout(ok, 1));
            return async () => { ds.sblocca(); await lavoro; await app.attendi(); };
        },
        editor: async (ds, nome, tags) => {
            ds.disco.set(nome, tags.join(', ') + ',');
            await app.render().handleTagEditorSaved(nome, tags, await ds.getFileHandle(nome)); await app.attendi();
        },
        // ITALIANO: [i tag a schermo, il ricordo del disco].  ENGLISH: [the tags on screen, the record of the disk].
        vedi: (id) => { const f = app.fotoCon(id); return f ? [f.tags, f.originalTags] : null; },
    };
    return p;
};
const uguali = (...tags) => [tags, tags];

console.log('\n--- a.png chiusa con la X mentre «Salva Modifiche» scrive b.txt ---');
const due = async () => {
    const ds = cartella({ 'a.txt': 'cat,', 'b.txt': 'cat,' });
    const p = await prepara([foto('A', 'a.png', ds), foto('B', 'b.png', ds)]);
    await p.metti('A', ['cat', 'dog']); await p.metti('B', ['cat', 'dog']);
    return { ds, p };
};
{
    const { ds, p } = await due();
    const finisci = await p.salvaFermo(ds, 'b.txt');
    dice('premessa: a.txt e\' gia\' scritto, b.txt no', ['cat, dog,', 'cat,'], [ds.disco.get('a.txt'), ds.disco.get('b.txt')]);
    await p.chiudi('A'); await finisci(); await p.annulla();
    dice('Ctrl+Z riporta a.png, che ricorda il .txt appena scritto', uguali('cat', 'dog'), p.vedi('A'));
    await p.metti('A', ['cat']);
    await p.salva();
    dice('tolto «dog», Salva lo toglie anche dal .txt', ['cat,', 0], [ds.disco.get('a.txt'), p.domande]);
}
{
    const { ds, p } = await due();
    const finisci = await p.salvaFermo(ds, 'b.txt');
    await p.chiudi('A'); await finisci(); await p.annulla();
    dice('senza toccare niente: niente da salvare e nessuna domanda «Sovrascrivere?»', [t.noChanges, 0], [await p.salva(), p.domande]);
}

console.log('\n--- Ctrl+Z oltre l\'importazione durante «Salva Modifiche», poi Ctrl+Shift+Z ---');
{
    const { ds, p } = await due();
    const finisci = await p.salvaFermo(ds, 'b.txt');
    await p.annulla(3);
    dice('premessa: galleria vuota', 0, p.app.stato.images.length);
    await finisci(); await p.rifai(3);
    dice('le foto tornano con il ricordo dei .txt scritti', [uguali('cat', 'dog'), uguali('cat', 'dog')], [p.vedi('A'), p.vedi('B')]);
    await p.metti('A', ['cat']); await p.salva();
    dice('tolto «dog», Salva lo toglie anche dal .txt', ['cat,', 0], [ds.disco.get('a.txt'), p.domande]);
}

console.log('\n--- l\'editor dei file di tag salva a.txt mentre a.png e\' chiusa ---');
{
    const ds = cartella({ 'a.txt': 'cat,', 'b.txt': 'cat,' });
    const p = await prepara([foto('A', 'a.png', ds), foto('B', 'b.png', ds)]);
    await p.metti('B', ['cat', 'x']); await p.chiudi('A');
    const passi = p.app.stato.history.length;
    await p.editor(ds, 'a.txt', ['cat', 'red']);
    dice('nessun passo in piu\' nella cronologia', passi, p.app.stato.history.length);
    await p.annulla();
    dice('Ctrl+Z riporta a.png con i tag del file salvato', uguali('cat', 'red'), p.vedi('A'));
    await p.annulla();
    dice('e un altro Ctrl+Z, che toglie «x» da b.png, non tocca a.png', [uguali('cat', 'red'), uguali('cat')], [p.vedi('A'), p.vedi('B')]);
    await p.metti('A', ['cat', 'red', 'hat']); await p.salva();
    dice('un Salva dopo non toglie «red» dal .txt', ['cat, hat, red,', 0], [ds.disco.get('a.txt'), p.domande]);
}
{
    const ds = cartella({ 'a.txt': 'cat,' });
    const p = await prepara([foto('A', 'a.png', ds)]);
    await p.metti('A', ['cat', 'hat']); await p.chiudi('A');
    await p.editor(ds, 'a.txt', ['cat', 'red']);
    await p.annulla();
    dice('una modifica sua non salvata resta sopra il file dell\'editor', [['cat', 'red', 'hat'], ['cat', 'red']], p.vedi('A'));
    await p.annulla();
    dice('e Ctrl+Z toglie solo quella', uguali('cat', 'red'), p.vedi('A'));
}
{
    // ITALIANO: dopo l'editor, con la sola foto chiusa toccata, la modifica successiva resta un passo della cronologia.
    // ENGLISH: after the editor, with only the closed photo touched, the next edit is still a history step.
    const ds = cartella({ 'a.txt': 'cat,', 'b.txt': 'cat,' });
    const p = await prepara([foto('A', 'a.png', ds), foto('B', 'b.png', ds)]);
    await p.chiudi('A'); await p.editor(ds, 'a.txt', ['cat', 'red']);
    await p.metti('B', ['cat', 'y']); await p.annulla();
    dice('una modifica fatta subito dopo si annulla da sola', [['cat'], null], [p.app.fotoCon('B').tags, p.vedi('A')]);
}
{
    // ITALIANO: foto senza cartella («Carica immagini»): il .txt si rilegge dal suo percorso.
    // ENGLISH: photos with no folder ("Load images"): the .txt is read again from its path.
    const testi = new Map([['E:\\d\\a.png', 'cat, red,'], ['E:\\altra\\a.png', 'cat,']]);
    const api = { getPathForFile: (f) => f.percorso, readSidecarTags: async ([p]) => [{ name: 'a.txt', content: testi.get(p) }] };
    const sciolta = (id, percorso) => ({ ...foto(id, 'a.png', null), file: { name: 'a.png', percorso } });
    const p = await prepara([sciolta('A', 'E:\\d\\a.png'), sciolta('C', 'E:\\altra\\a.png')], { finestra: { electronAPI: api } });
    await p.chiudi('A'); await p.chiudi('C');
    await p.app.render().handleTagEditorSaved('a.txt', ['cat', 'red'], { isSameEntry: async () => false }); await p.app.attendi();
    await p.annulla(2);
    dice('senza cartella: a.png prende il file salvato, quella di un\'altra cartella no', [uguali('cat', 'red'), uguali('cat')], [p.vedi('A'), p.vedi('C')]);
}

console.log('\n--- la gemella: a.jpg chiusa, si salva a.png (stesso a.txt) ---');
const gemelle = async () => {
    const ds = cartella({ 'a.txt': 'cat,', 'b.txt': 'cat,' });
    const altra = cartella({ 'a.txt': 'cat,' });
    const p = await prepara([foto('A', 'a.png', ds), foto('J', 'a.jpg', ds), foto('X', 'a.jpg', altra)]);
    return { ds, p };
};
{
    const { ds, p } = await gemelle();
    await p.metti('A', ['cat', 'dog']); await p.chiudi('X'); await p.chiudi('J'); await p.salva();
    await p.annulla();
    dice('Ctrl+Z riporta a.jpg con i tag scritti', [uguali('cat', 'dog'), uguali('cat', 'dog')], [p.vedi('A'), p.vedi('J')]);
    await p.annulla();
    dice('a.jpg di un\'altra cartella non cambia', uguali('cat'), p.vedi('X'));
    await p.metti('J', ['cat', 'dog', 'hat']); await p.salva();
    dice('un Salva dopo, fatto su a.jpg, non toglie «dog» dal .txt', ['cat, dog, hat,', 0], [ds.disco.get('a.txt'), p.domande]);
}
{
    // ITALIANO: annullata anche la modifica di a.png, le due gemelle restano d'accordo in ogni passo.
    // ENGLISH: with a.png's edit undone too, the twins agree at every step.
    const { ds, p } = await gemelle();
    await p.metti('A', ['cat', 'dog']); await p.metti('A', ['cat', 'dog', 'red']); await p.chiudi('J'); await p.salva();
    await p.annulla();
    const visti = [p.app.fotoCon('A').tags, p.app.fotoCon('J').tags];
    await p.annulla(); visti.push(p.app.fotoCon('A').tags, p.app.fotoCon('J').tags);
    dice('a.jpg segue a.png passo per passo', [['cat', 'dog', 'red'], ['cat', 'dog', 'red'], ['cat', 'dog'], ['cat', 'dog']], visti);
    dice('e Salva scrive il .txt di quel passo, senza domande', ['cat, dog,', 0], [(await p.salva(), ds.disco.get('a.txt')), p.domande]);
}
{
    // ITALIANO: con una trigger non ancora nei .txt: la scrive a.png, e a.jpg torna salvata, con la trigger davanti.
    // ENGLISH: with a trigger not in the .txt files yet: a.png writes it, and a.jpg comes back saved, trigger first.
    const ds = cartella({ 'a.txt': 'cat,' });
    const conTrigger = (id, nome) => ({ ...foto(id, nome, ds), tags: ['ohwx', 'cat'] });
    const p = await prepara([conTrigger('A', 'a.png'), conTrigger('J', 'a.jpg')], { trigger: ['ohwx'] });
    await p.metti('A', ['ohwx', 'cat', 'dog']); await p.chiudi('J'); await p.salva(); await p.annulla();
    dice('con una trigger da salvare: a.jpg torna uguale al .txt', ['ohwx, cat, dog,', uguali('ohwx', 'cat', 'dog')], [ds.disco.get('a.txt'), p.vedi('J')]);
}
{
    // ITALIANO: «Salva file .txt» del visualizzatore (updateOriginalTags).  ENGLISH: the viewer's "Save .txt file" (updateOriginalTags).
    const { ds, p } = await gemelle();
    await p.metti('A', ['cat', 'dog']); await p.chiudi('J');
    ds.disco.set('a.txt', 'cat, dog,');
    await p.app.render().updateOriginalTags('A', ['cat', 'dog']); await p.app.attendi(); await p.annulla();
    dice('lo stesso dal visualizzatore', uguali('cat', 'dog'), p.vedi('J'));
}
{
    // ITALIANO: e il contrario: a.png chiusa mentre si scrive, a.jpg ancora aperta.
    // ENGLISH: and the other way round: a.png closed while it is being written, a.jpg still open.
    const ds = cartella({ 'a.txt': 'cat,', 'b.txt': 'cat,' });
    const p = await prepara([foto('A', 'a.png', ds), foto('J', 'a.jpg', ds), foto('B', 'b.png', ds)]);
    await p.metti('A', ['cat', 'dog']); await p.metti('B', ['cat', 'dog']);
    const finisci = await p.salvaFermo(ds, 'b.txt');
    await p.chiudi('A'); await finisci();
    dice('a.jpg ancora aperta prende i tag scritti', uguali('cat', 'dog'), p.vedi('J'));
    await p.annulla();
    dice('Ctrl+Z: a.png e a.jpg d\'accordo col disco', [uguali('cat', 'dog'), uguali('cat', 'dog')], [p.vedi('A'), p.vedi('J')]);
    await p.rifai();
    dice('Ctrl+Shift+Z: a.jpg pure', uguali('cat', 'dog'), p.vedi('J'));
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const { ds, p } = await due();
    await p.salva(); await p.chiudi('A'); await p.annulla(); await p.metti('A', ['cat']); await p.salva();
    dice('X dopo la fine del Salva: come sempre', ['cat,', 0], [ds.disco.get('a.txt'), p.domande]);
}
{
    // ITALIANO: un .txt cambiato DAVVERO da un altro programma si chiede ancora.
    // ENGLISH: a .txt REALLY changed by another program is still asked about.
    const { ds, p } = await due();
    const finisci = await p.salvaFermo(ds, 'b.txt');
    await p.chiudi('A'); await finisci(); ds.disco.set('a.txt', 'cat, wd14,'); await p.annulla(); await p.metti('A', ['cat']); await p.salva();
    dice('.txt riscritto da un altro programma: la domanda resta', 1, p.domande);
}

process.exit(esito());

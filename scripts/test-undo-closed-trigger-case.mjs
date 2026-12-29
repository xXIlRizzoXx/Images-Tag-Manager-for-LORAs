/* ITALIANO: PROVA DI Ctrl+Z SU UNA FOTO CHIUSA, CON LA TRIGGER CORRETTA DI SOLE MAIUSCOLE
   Trigger «OHWX» corretta in «ohwx», b.png chiusa con la X, il suo .txt riscritto da qualcun altro (l'editor dei
   file di tag, o «Salva Modifiche» sulla gemella). Con Ctrl+Z fino a prima della correzione il riquadro e le altre
   foto tornavano «OHWX» e b.png restava «ohwx»: Salva non la riconosceva come trigger e riscriveva b.txt da
   «OHWX, cat, dog, sun,» a «cat, dog, ohwx, sun,», con l'avviso di riuscita.
   La regola: in ogni passo della cronologia la foto ha la trigger con la grafia del riquadro di QUEL passo.
   Si esegue il codice VERO di src/App.tsx (vedi undo-harness.mjs) con un disco finto.
   Uso:  node scripts/test-undo-closed-trigger-case.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF Ctrl+Z ON A CLOSED PHOTO, WITH THE TRIGGER CORRECTED IN CASE ONLY
   Trigger "OHWX" corrected into "ohwx", b.png closed with the X, its .txt rewritten by someone else (the tag file
   editor, or "Save Changes" on the twin). Going back with Ctrl+Z to before the correction, the box and the other
   photos returned to "OHWX" while b.png stayed "ohwx": Save did not recognise it as a trigger and rewrote b.txt from
   "OHWX, cat, dog, sun," to "cat, dog, ohwx, sun,", with the success notice.
   The rule: in every history step the photo has the trigger with the spelling of THAT step's box.
   The REAL code of src/App.tsx is run (see undo-harness.mjs) with a fake disk.
   Usage:  node scripts/test-undo-closed-trigger-case.mjs      (exits with code 1 if anything is off) */

import { creaApp, t } from './undo-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const DI_PRIMA = ['OHWX', 'cat', 'dog'];
const txt = (n) => n.replace(/\.\w+$/, '.txt');
const nonTrovato = () => new DOMException('x', 'NotFoundError');

const apri = async (nomi) => {
    const disco = new Map(nomi.map(n => [txt(n), 'OHWX, cat, dog,']));
    const cartella = { name: 'ds' };
    cartella.isSameEntry = async (altra) => altra === cartella;
    cartella.getFileHandle = async (n, opz) => {
        if (n.endsWith('.txt') && !disco.has(n) && !(opz && opz.create)) throw nonTrovato();
        return {
            name: n, isSameEntry: async (altro) => altro.name === n,
            getFile: async () => { if (!disco.has(n)) throw nonTrovato(); return new File([disco.get(n)], n); },
            createWritable: async () => { let c = ''; return { write: async (x) => { c += x; }, abort: async () => { }, close: async () => { disco.set(n, c); } }; },
        };
    };
    const app = creaApp(nomi.map(n => ({ id: n, file: { name: n }, thumb: 'x', tags: [...DI_PRIMA], originalTags: [...DI_PRIMA], isTrashed: false, dirHandle: cartella, width: 1, height: 1 })),
        { trigger: ['OHWX'], finestra: { electronAPI: {} } });
    app.importa(); await app.attendi(3);
    const p = { app, disco };
    // ITALIANO: ogni gesto e poi il disegno; [riquadro, tag di ogni foto].  ENGLISH: every action then the redraw; [box, every photo's tags].
    p.vedi = () => [app.stato.globalTriggers, Object.fromEntries(app.stato.images.map(i => [i.id, i.tags]))];
    p.trigger = async (...tt) => { app.render().handleGlobalTagsChange(tt); await app.attendi(3); };
    p.chiudi = async (id) => { app.modifica(prev => prev.filter(i => i.id !== id)); await app.attendi(3); };
    p.annulla = async () => { app.render().handleUndo(); await app.attendi(3); };
    p.rifai = async () => { app.render().handleRedo(); await app.attendi(3); };
    p.editor = async (n, ...tags) => { disco.set(n, tags.join(', ') + ','); await app.render().handleTagEditorSaved(n, tags, await cartella.getFileHandle(n)); await app.attendi(3); };
    p.salva = async () => { await app.render().handleSaveChanges(); await app.attendi(3); return app.notifiche.at(-1)[0]; };
    return p;
};

console.log('\n--- il .txt della foto chiusa riscritto dall\'editor dei file di tag ---');
{
    const p = await apri(['b.png', 'c.png']);
    await p.trigger('ohwx'); await p.chiudi('b.png');
    await p.editor('b.txt', 'OHWX', 'cat', 'dog', 'sun');
    await p.annulla();
    dice('un Ctrl+Z: riquadro e foto «ohwx»', [['ohwx'], { 'b.png': ['ohwx', 'cat', 'dog', 'sun'], 'c.png': ['ohwx', 'cat', 'dog'] }], p.vedi());
    await p.annulla();
    dice('due Ctrl+Z: riquadro e foto «OHWX»', [['OHWX'], { 'b.png': ['OHWX', 'cat', 'dog', 'sun'], 'c.png': DI_PRIMA }], p.vedi());
    dice('Salva non ha niente da scrivere e b.txt resta com\'era', [t.noChanges, 'OHWX, cat, dog, sun,'], [await p.salva(), p.disco.get('b.txt')]);
    await p.rifai();
    dice('Ctrl+Shift+Z: di nuovo «ohwx» dappertutto', [['ohwx'], { 'b.png': ['ohwx', 'cat', 'dog', 'sun'], 'c.png': ['ohwx', 'cat', 'dog'] }], p.vedi());
}

console.log('\n--- il .txt condiviso riscritto da «Salva Modifiche» sulla gemella ---');
{
    const p = await apri(['a.png', 'a.jpg']);
    await p.trigger('ohwx'); await p.chiudi('a.jpg');
    await p.salva();
    dice('premessa: a.txt ha la grafia nuova', 'ohwx, cat, dog,', p.disco.get('a.txt'));
    await p.annulla();
    dice('un Ctrl+Z: le due foto «ohwx»', [['ohwx'], { 'a.png': ['ohwx', 'cat', 'dog'], 'a.jpg': ['ohwx', 'cat', 'dog'] }], p.vedi());
    await p.annulla();
    dice('due Ctrl+Z: le due foto «OHWX» come il riquadro', [['OHWX'], { 'a.png': DI_PRIMA, 'a.jpg': DI_PRIMA }], p.vedi());
}

console.log('\n--- quello che non deve cambiare: una trigger scritta dopo, non solo un\'altra grafia ---');
{
    const p = await apri(['b.png', 'c.png']);
    await p.trigger('OHWX', 'sks'); await p.chiudi('b.png');
    await p.editor('b.txt', 'OHWX', 'cat', 'sun');
    await p.annulla();
    dice('un Ctrl+Z: sks resta sulla foto, con il file dell\'editor', [['OHWX', 'sks'], ['OHWX', 'sks', 'cat', 'sun']], [p.vedi()[0], p.vedi()[1]['b.png']]);
    await p.annulla();
    dice('due Ctrl+Z: senza sks', [['OHWX'], ['OHWX', 'cat', 'sun']], [p.vedi()[0], p.vedi()[1]['b.png']]);
}

process.exit(esito());

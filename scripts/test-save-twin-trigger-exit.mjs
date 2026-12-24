/* ITALIANO: PROVA DEL «SALVA MODIFICHE» SU DUE FOTO CON LO STESSO .txt, CON UNA PAROLA USCITA INSIEME ALLA TRIGGER
   a.png (nel cestino del programma) e a.jpg usano lo stesso a.txt. La parola sks se ne va da tutte e due togliendo la
   trigger uguale; poi si riscrive a mano su a.jpg e si salva. a.png la contava come tolta a mano: restava senza, da
   salvare, e dopo «Ripristina» il Salva la cancellava dal .txt e anche da a.jpg, con l'avviso verde. Ora la riprende.
   Una parola tolta davvero a mano da a.png resta tolta. Vale anche con Ctrl+Z di mezzo.
   Si eseguono i testi VERI di src/App.tsx (undo-harness.mjs) con il Salva vero e una cartella finta.
   Uso:  node scripts/test-save-twin-trigger-exit.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF "SAVE CHANGES" ON TWO PHOTOS WITH THE SAME .txt, WITH A WORD THAT LEFT TOGETHER WITH THE TRIGGER
   a.png (in the program's trash) and a.jpg use the same a.txt. The word sks leaves both when the equal trigger is
   removed; then it is typed again by hand on a.jpg and saved. a.png counted it as removed by hand: it stayed without
   it, unsaved, and after "Restore" Save deleted it from the .txt and from a.jpg too, with the green notice. Now it
   takes it back. A word really removed by hand from a.png stays removed. It holds with a Ctrl+Z in between too.
   The REAL code of src/App.tsx runs (undo-harness.mjs) with the real Save and a fake folder.
   Usage:  node scripts/test-save-twin-trigger-exit.mjs      (exits with code 1 if anything is off) */

import { creaControlli } from './main-harness.mjs';
import { creaApp } from './undo-harness.mjs';

const { dice, esito } = creaControlli();
const nuova = async (txt) => {
    const scritti = [], dir = { isSameEntry: async (a) => a === dir };
    dir.getFileHandle = async () => ({ createWritable: async () => ({ write: async (s) => { scritti.push(String(s)); }, close: async () => { } }) });
    const f = (id, isTrashed) => ({ id, file: { name: 'a.' + id }, thumb: 'x', tags: [...txt], originalTags: [...txt], isTrashed, dirHandle: dir, width: 1, height: 1 });
    const app = creaApp([f('png', true), f('jpg', false)]);
    app.importa(); await app.attendi();
    const cambia = async (id, fai) => { app.modifica(p => p.map(i => (i.id === id ? { ...i, ...fai(i) } : i))); await app.attendi(); };
    return {
        riquadro: async (l) => { app.render().handleGlobalTagsChange(l); await app.attendi(); },
        salva: async () => { await app.render().handleSaveChanges(); await app.attendi(); },
        tag: (id, g) => cambia(id, i => ({ tags: g(i.tags) })),
        ripristina: () => cambia('png', () => ({ isTrashed: false })),
        indietro: async () => { app.render().handleUndo(); await app.attendi(); },
        avanti: async () => { app.render().handleRedo(); await app.attendi(); },
        stato: () => ['png', 'jpg'].map(id => app.fotoCon(id).tags), disco: () => app.fotoCon('png').originalTags, ultimo: () => scritti[scritti.length - 1],
    };
};
const CON = l => [...l, 'sks'], SENZA = l => l.filter(x => x !== 'sks');

for (const [nome, txt, salvaPrima] of [['sks gia\' nel .txt', ['cat', 'sks', 'dog'], false], ['sks messa nel .txt dalla trigger', ['cat', 'dog'], true]]) {
    console.log(`\n--- ${nome}: trigger scritta e tolta, poi sks a mano su a.jpg ---`);
    for (const giro of [false, true]) {
        const a = await nuova(txt);
        await a.riquadro(['sks']); if (salvaPrima) await a.salva(); await a.riquadro([]);
        if (giro) { await a.indietro(); await a.avanti(); }
        await a.tag('jpg', CON); await a.salva();
        const insieme = ['cat', 'dog', 'sks'];
        dice(`${giro ? 'con Ctrl+Z e Ctrl+Shift+Z di mezzo: ' : ''}dopo il Salva a.png come a.jpg, salvata`, [[insieme, insieme], insieme], [a.stato(), a.disco()]);
        await a.ripristina(); await a.salva();
        dice('«Ripristina» e Salva: sks resta sulle due foto e nel .txt', [[insieme, insieme], true], [a.stato(), a.ultimo().includes('sks')]);
    }
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const a = await nuova(['cat', 'sks', 'dog']);
    await a.tag('png', SENZA); await a.tag('jpg', l => [...l, 'red']); await a.salva();
    dice('sks tolta a mano da a.png, senza trigger: resta tolta, da salvare', [['cat', 'dog', 'red'], ['cat', 'red', 'dog', 'sks'].sort()], [a.stato()[0], [...a.disco()].sort()]);
}
{
    const a = await nuova(['cat', 'sks', 'dog']);
    await a.riquadro(['sks']); await a.tag('png', SENZA); await a.riquadro([]); await a.tag('jpg', CON); await a.salva();
    dice('tolta a mano da a.png mentre era la trigger, poi via dal riquadro: resta tolta', ['cat', 'dog'], a.stato()[0]);
}
{
    const a = await nuova(['cat', 'sks', 'dog']);
    await a.riquadro(['sks']); await a.riquadro([]); await a.tag('png', CON); await a.tag('png', SENZA); await a.tag('jpg', CON); await a.salva();
    dice('uscita con la trigger, riscritta su a.png e tolta a mano: vale l\'ultima, resta tolta', ['cat', 'dog'], a.stato()[0]);
}

process.exit(esito());

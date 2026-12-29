/* ITALIANO: PROVA DELL'EDITOR DEI FILE DI TAG: «SALVA COME» LENTO, UN TAG E «SALVA»
   Si apre a.txt, «Salva come...» su b.txt in una cartella lenta (rete, OneDrive). Prima che la scrittura finisse, un
   tag aggiunto e «Salva» finivano in a.txt, il file che si voleva lasciare com'era; poi l'editor passava a b.txt con
   l'elenco vecchio e il tag spariva. Il controllo «si sta gia' scrivendo» guardava solo il nome del file aperto. Ora
   finche' «Salva come» scrive questo foglio, un altro salvataggio dello stesso foglio aspetta e lo si dice.
   Si esegue il TagFileEditor VERO (tag-editor-harness.mjs); la fine della scrittura la decide la prova.
   Uso:  node scripts/test-tag-editor-slow-save-as.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE TAG FILE EDITOR: A SLOW "SAVE AS", A TAG AND "SAVE"
   a.txt is open, "Save as..." goes to b.txt in a slow folder (network, OneDrive). Before the write ended, a tag added
   and "Save" landed in a.txt, the file meant to stay as it was; then the editor moved to b.txt with the old list and
   the tag vanished. The "already writing" check only looked at the open file's name. Now, while "Save as" writes this
   sheet, another save of the same sheet waits, and the user is told.
   The REAL TagFileEditor runs (tag-editor-harness.mjs); the test decides when the write ends.
   Usage:  node scripts/test-tag-editor-slow-save-as.mjs      (exits with code 1 if anything is off) */

import { editor, file } from './tag-editor-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
// ITALIANO: il guasto dell'ultimo caso finisce in console: e' ATTESO.  ENGLISH: the last case's failure reaches the console: EXPECTED.
console.error = () => { };
// ITALIANO: i file in scrittura, segnati per nome come fa App.tsx (scrittureSingoleRef).
// ENGLISH: the files being written, marked by name as App.tsx does (scrittureSingoleRef).
const conSegni = () => {
    const l = [];
    return editor({
        scritturaInCorso: (n = '') => n !== '' && l.includes(n.toLowerCase()),
        iniziaScrittura: (n) => { l.push(n.toLowerCase()); let finita = false; return () => { if (!finita) { finita = true; l.splice(l.indexOf(n.toLowerCase()), 1); } }; },
    });
};
const ASPETTA = ['saveWaitForWrite', 'info'];

console.log('\n--- «Salva come» lento, poi un tag e «Salva» ---');
for (const come of ['tagEditorSave', 'salva e chiudi', 'tagEditorSaveAs']) {
    const e = conSegni(), a = file('a.txt', 'cat, dog,'), b = file('b.txt', '', true), c = file('c.txt', '');
    await e.apri(a); await e.salvaCome(b);
    e.aggiungi('solo'); e.digita('hat');
    if (come === 'tagEditorSave') await e.premi(come); else if (come === 'tagEditorSaveAs') await e.salvaCome(c); else await e.salvaEChiudi();
    dice(`${come}: a.txt resta com'era e lo si dice`, ['cat, dog,', 0, 0, [ASPETTA]], [a.testo, a.scritture, c.scritture, e.avvisi]);
    dice('...il tag e il testo nella casella restano', ['cat|dog|solo', 'hat'], [e.tag(), e.casella()]);
    e.digita('');
    await e.finisci(b);
    dice('...finita la scrittura il foglio e\' b.txt, con il tag da salvare', ['cat, dog,', 'b.txt •', 'cat|dog|solo'], [b.testo, e.titolo(), e.tag()]);
    b.lento = false; await e.premi('tagEditorSave');
    dice('...e un nuovo Salva lo scrive in b.txt', ['cat, dog, solo,', 'cat, dog,', 'b.txt'], [b.testo, a.testo, e.titolo()]);
}
{
    // ITALIANO: da un foglio nuovo il secondo «Salva» apriva un'altra finestra, e il tag finiva in un terzo file.
    // ENGLISH: from a new sheet the second "Save" opened another dialog, and the tag landed in a third file.
    const e = conSegni(), b = file('b.txt', '', true), c = file('c.txt', '');
    e.aggiungi('cat'); await e.salvaCome(b);
    e.aggiungi('solo'); globalThis.showSaveFilePicker = async () => c; await e.premi('tagEditorSave');
    dice('foglio nuovo: il secondo Salva non apre un\'altra finestra', [0, [ASPETTA]], [c.scritture, e.avvisi]);
    await e.finisci(b);
    dice('...e il tag resta su b.txt, da salvare', ['b.txt •', 'cat|solo'], [e.titolo(), e.tag()]);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const e = conSegni(), a = file('a.txt', 'cat, dog,'), b = file('b.txt', '');
    await e.apri(a); await e.salvaCome(b); e.aggiungi('solo'); await e.premi('tagEditorSave');
    dice('scrittura veloce: il tag va in b.txt', ['cat, dog,', 'cat, dog, solo,', 'b.txt'], [a.testo, b.testo, e.titolo()]);
}
{
    // ITALIANO: un altro foglio non aspetta, nemmeno quando finisce il «Salva come» del primo.
    // ENGLISH: another sheet does not wait, not even when the first one's "Save as" ends.
    const e = conSegni(), a = file('a.txt', 'cat, dog,'), b = file('b.txt', '', true), c = file('c.txt', 'one,'), d = file('d.txt', '', true);
    await e.apri(a); await e.salvaCome(b); await e.apri(c);
    e.aggiungi('two'); await e.premi('tagEditorSave');
    dice('un altro file aperto durante la scrittura si salva', ['one, two,', 'c.txt'], [c.testo, e.titolo()]);
    await e.salvaCome(d); await e.finisci(b);
    e.aggiungi('three'); await e.premi('tagEditorSave');
    dice('...e il suo «Salva come» resta segnato quando finisce quello di prima', ['one, two,', ASPETTA], [c.testo, e.avvisi.at(-1)]);
    await e.finisci(d);
    dice('...d.txt diventa il suo file', ['d.txt •', 'one|two|three', 'cat, dog,'], [e.titolo(), e.tag(), b.testo]);
}
{
    const e = conSegni(), a = file('a.txt', 'cat, dog,'), b = file('b.txt', '');
    b.createWritable = async () => { throw new Error('disco pieno'); };
    await e.apri(a); await e.salvaCome(b); e.aggiungi('solo'); await e.premi('tagEditorSave');
    dice('«Salva come» fallito: «Salva» riparte su a.txt', 'cat, dog, solo,', a.testo);
    globalThis.showSaveFilePicker = async () => { throw Object.assign(new Error('annullata'), { name: 'AbortError' }); };
    await e.premi('tagEditorSaveAs'); e.aggiungi('hat'); await e.premi('tagEditorSave');
    dice('...e anche dopo la finestra annullata', 'cat, dog, solo, hat,', a.testo);
}

process.exit(esito());

/* ITALIANO: PROVA DELL'EDITOR DEI FILE DI TAG: LA DOMANDA «SOVRASCRIVERE?» ARRIVATA TARDI
   «Salva» rilegge il file per vedere se un altro programma l'ha cambiato; in una cartella lenta (rete) ci vuole un
   momento. Chiudendo intanto l'editor con «Chiudi senza salvare», la domanda nasceva a finestra chiusa e si vedeva
   alla riapertura, sopra l'elenco giusto: con «si'» il file riprendeva i tag scartati e perdeva quelli nuovi. Lo stesso
   riaprendo l'editor prima della fine della lettura, o aprendo intanto un altro file (la domanda nominava quello).
   Ora un salvataggio il cui foglio non c'e' piu', o con la finestra chiusa intanto, vale "no" senza chiedere.
   Si esegue il TagFileEditor VERO (tag-editor-harness.mjs); la fine della lettura la decide la prova.
   Uso:  node scripts/test-tag-editor-late-question.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE TAG FILE EDITOR: THE "OVERWRITE?" QUESTION COMING LATE
   "Save" re-reads the file to see whether another program changed it; in a slow folder (network) that takes a moment.
   Closing the editor meanwhile with "Close without saving", the question was born with the window closed and showed on
   reopening, over the right list: with "yes" the file took the discarded tags back and lost the new ones. The same when
   reopening the editor before the read ended, or opening another file meanwhile (the question named that one).
   Now a save whose sheet is gone, or whose window was closed meanwhile, counts as "no" without asking.
   The REAL TagFileEditor runs (tag-editor-harness.mjs); the test decides when the read ends.
   Usage:  node scripts/test-tag-editor-late-question.mjs      (exits with code 1 if anything is off) */

import { editor, file, attendi } from './tag-editor-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const FUORI = 'cat, red hair,';
const chiede = (e) => e.chiede('saveTxtChangedTitle');

// ITALIANO: a.txt aperto, «hat» aggiunto, il file cambia da fuori (o no), «Salva»: la rilettura resta ferma. Torna anche
//           come farla finire (la riapertura della finestra ne comincia un'altra, che sostituisce f.leggi).
// ENGLISH: a.txt open, "hat" added, the file changes from outside (or not), "Save": the re-read is held. Also returns
//          how to end it (reopening the window starts another one, which replaces f.leggi).
const salvaLento = async (fuori = FUORI) => {
    const e = editor(), f = file('a.txt', 'cat, dog,');
    await e.apri(f); e.aggiungi('hat');
    if (fuori) f.testo = fuori;
    f.letturaLenta = true;
    await e.premi('tagEditorSave');
    const leggi = f.leggi;
    return { e, f, finisci: async () => { f.letturaLenta = false; leggi(); await attendi(); } };
};

console.log('\n--- la lettura finisce quando non c\'e\' piu\' niente da chiedere ---');
{
    const { e, f, finisci } = await salvaLento();
    dice('premessa: la X chiede di scartare', true, await e.scarta());
    await finisci(); await e.riapri();
    dice('X, fine della lettura, riapertura: nessuna domanda e l\'elenco del disco', [false, 'cat|red hair', 'a.txt'], [chiede(e), e.tag(), e.titolo()]);
    dice('...a.txt non si tocca', [FUORI, 0], [f.testo, f.scritture]);
    e.aggiungi('smile'); await e.premi('tagEditorSave');
    dice('...e un nuovo Salva funziona', ['cat, red hair, smile,', false], [f.testo, chiede(e)]);
}
{
    const { e, f, finisci } = await salvaLento();
    await e.scarta(); await e.riapri();
    const rilettura = f.leggi;
    await finisci(); rilettura(); await attendi();
    dice('X, riapertura, fine della lettura: nessuna domanda', [false, 'cat|red hair', FUORI, 0], [chiede(e), e.tag(), f.testo, f.scritture]);
}
{
    const { e, f, finisci } = await salvaLento();
    const b = file('b.txt', 'one,');
    await e.apri(b); await finisci();
    dice('un altro file aperto intanto: nessuna domanda sopra il suo elenco', [false, 'b.txt', 'one', FUORI, 0], [chiede(e), e.titolo(), e.tag(), f.testo, f.scritture]);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const { e, f, finisci } = await salvaLento();
    await finisci();
    dice('con la finestra aperta la domanda compare', [true, FUORI], [chiede(e), f.testo]);
    e.chiudiFinestra(); await attendi(); await e.riapri();
    dice('...e chiudendola con la domanda aperta vale "no"', [false, FUORI], [chiede(e), f.testo]);
}
{
    // ITALIANO: una chiusura PRIMA del Salva non conta.  ENGLISH: a closing BEFORE the Save does not count.
    const e = editor(), f = file('a.txt', 'cat, dog,');
    await e.apri(f); await e.scarta(); await e.riapri();
    e.aggiungi('hat'); f.testo = FUORI; await e.premi('tagEditorSave');
    dice('editor chiuso e riaperto prima di Salva: la domanda compare', true, chiede(e));
}
{
    const { e, f, finisci } = await salvaLento(null);
    await e.scarta(); await finisci(); await e.riapri();
    dice('file non cambiato da fuori: il salvataggio gia\' chiesto va avanti come prima', ['cat, dog, hat,', 1, false], [f.testo, f.scritture, chiede(e)]);
}

process.exit(esito());

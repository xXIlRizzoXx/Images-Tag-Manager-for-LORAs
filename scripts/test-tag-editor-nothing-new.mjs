/* ITALIANO: PROVA DELL'EDITOR DEI FILE DI TAG QUANDO NON C'E' NIENTE DA AGGIUNGERE
   Con un .txt che ha gia' tutti i tag del progetto, «Aggiungi tag del progetto» non cambiava l'elenco e non
   diceva niente, ma il file risultava modificato («•»): la X dell'editor chiedeva di scartare modifiche mai
   fatte, e la X della finestra si fermava. Lo stesso scrivendo nella casella un tag gia' presente.
   Si esegue il TagFileEditor VERO (tag-editor-harness.mjs), con le chiavi dei testi al posto dei testi.
   Uso:  node scripts/test-tag-editor-nothing-new.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE TAG FILE EDITOR WHEN THERE IS NOTHING TO ADD
   With a .txt that already has all the project's tags, "Add project tags" left the list as it was and said
   nothing, but the file looked modified ("•"): the editor's X asked to discard edits never made, and the
   window's X stopped. The same when typing in the box a tag already there.
   The REAL TagFileEditor runs (tag-editor-harness.mjs), with the texts' keys in place of the texts.
   Usage:  node scripts/test-tag-editor-nothing-new.mjs      (exits with code 1 if anything is off) */

import { editor, file } from './tag-editor-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
// ITALIANO: a.txt aperto, con `sporco` = l'ultimo segnale mandato ad App (lo guarda la X della finestra).
// ENGLISH: a.txt open, with `sporco` = the last signal sent to App (the window's X looks at it).
const conA = async (projectTags = []) => {
    const e = editor({ projectTags, onDirtyChange: (v) => { e.sporco = v; } });
    await e.apri(file('a.txt', 'cat, dog,'));
    return e;
};

console.log('\n--- niente da aggiungere ---');
{
    const e = await conA(['Cat', 'dog']);
    await e.premi('tagEditorAddProjectTags');
    dice('«Aggiungi tag del progetto»: elenco e file come prima, e lo si dice', ['cat|dog', 'a.txt', false, [['tagEditorNothingNew', 'info']]], [e.tag(), e.titolo(), e.sporco, e.avvisi]);
    dice('la X non chiede niente', false, e.x());
}
{
    const e = await conA();
    e.aggiungi('Dog, cat');
    dice('tag gia\' presenti nella casella: si svuota e il file resta non modificato', ['cat|dog', '', 'a.txt', false], [e.tag(), e.casella(), e.titolo(), e.sporco]);
    dice('la X non chiede niente', false, e.x());
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const e = await conA(['cat', 'car']);
    await e.premi('tagEditorAddProjectTags');
    dice('almeno un tag nuovo: si aggiunge e il file e\' modificato', ['cat|dog|car', 'a.txt •', true, []], [e.tag(), e.titolo(), e.sporco, e.avvisi]);
    await e.premi('tagEditorAddProjectTags'); e.aggiungi('cat');
    dice('un\'aggiunta a vuoto su un file gia\' modificato: resta modificato', ['cat|dog|car', 'a.txt •', true], [e.tag(), e.titolo(), e.sporco]);
    dice('...e la X chiede', true, e.x());
}
{
    const e = await conA([]);
    await e.premi('tagEditorAddProjectTags');
    dice('progetto senza tag: l\'avviso di sempre', [['noTagsInProject', 'info']], e.avvisi);
}

process.exit(esito());

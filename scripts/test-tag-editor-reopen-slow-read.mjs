/* ITALIANO: PROVA DELL'EDITOR DEI FILE DI TAG TOCCATO MENTRE IL FILE SI RILEGGE ALLA RIAPERTURA
   Chiudendo la finestra dell'editor il file resta aperto, e alla riapertura si rilegge dal disco: su una
   cartella lenta (rete, OneDrive) ci vuole un momento, e intanto la casella e le pillole funzionano. Se
   intanto il .txt era cambiato («cat, dog» -> «cat, dog, red hair, smile») e si scriveva «hat», l'editor
   teneva i tag vecchi piu' «hat» ma si ricordava gia' quelli nuovi del disco: Salva non chiedeva niente e
   scriveva «cat, dog, hat,». Ora le modifiche dell'utente si riportano sui tag appena letti.
   Si esegue il TagFileEditor VERO (tag-editor-harness.mjs); la fine della lettura la decide la prova.
   Uso:  node scripts/test-tag-editor-reopen-slow-read.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE TAG FILE EDITOR TOUCHED WHILE THE FILE IS RE-READ ON REOPENING
   Closing the editor window keeps the file open, and on reopening it is re-read from disk: in a slow folder
   (network, OneDrive) that takes a moment, and meanwhile the box and the pills work. If meanwhile the .txt
   had changed ("cat, dog" -> "cat, dog, red hair, smile") and "hat" was typed, the editor kept the old tags
   plus "hat" but already remembered the disk's new ones: Save asked nothing and wrote "cat, dog, hat,". Now
   the user's edits are carried over onto the tags just read.
   The REAL TagFileEditor runs (tag-editor-harness.mjs); the test decides when the read ends.
   Usage:  node scripts/test-tag-editor-reopen-slow-read.mjs      (exits with code 1 if anything is off) */

import { editor, file, attendi } from './tag-editor-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();

// ITALIANO: apre a.txt, chiude la finestra, cambia il file sul disco e riapre: la rilettura resta ferma, si fa
//           `intanto`, poi la lettura finisce.
// ENGLISH: opens a.txt, closes the window, changes the file on disk and reopens: the re-read is held, `intanto`
//          is done, then the read ends.
const riapri = async (prima, dopo, intanto, altre = {}) => {
    const e = editor(altre), f = file('a.txt', prima);
    await e.apri(f);
    e.x();
    f.testo = dopo;
    f.letturaLenta = true;
    await e.riapri();
    await intanto(e);
    f.letturaLenta = false; f.leggi(); await attendi();
    return { e, f };
};
const PRIMA = 'cat, dog,', DOPO = 'cat, dog, red hair, smile,';

console.log('\n--- il .txt e\' cambiato e si tocca l\'elenco durante la rilettura ---');
{
    const { e, f } = await riapri(PRIMA, DOPO, (e) => e.aggiungi('hat'));
    dice('un tag aggiunto: ci sono i tag nuovi del disco e il suo, da salvare', ['cat|dog|red hair|smile|hat', 'a.txt •'], [e.tag(), e.titolo()]);
    await e.premi('tagEditorSave');
    dice('Salva li scrive tutti, senza domande', ['cat, dog, red hair, smile, hat,', false], [f.testo, e.chiede('saveTxtChangedTitle')]);
    dice('e al progetto arrivano tutti', [['a.txt', 'cat|dog|red hair|smile|hat']], e.alProgetto);
}
{
    const { e, f } = await riapri(PRIMA, DOPO, (e) => e.togli('dog'));
    dice('un tag tolto: resta tolto, quelli nuovi ci sono', ['cat|red hair|smile', 'a.txt •'], [e.tag(), e.titolo()]);
    await e.premi('tagEditorSave');
    dice('...e Salva scrive cosi\'', 'cat, red hair, smile,', f.testo);
}
{
    const { e } = await riapri(PRIMA, DOPO, (e) => { e.aggiungi('hat'); e.togli('cat'); });
    dice('uno aggiunto e uno tolto', 'dog|red hair|smile|hat', e.tag());
}
{
    const { e } = await riapri(PRIMA, DOPO, (e) => e.aggiungi('Smile'));
    dice('il tag aggiunto c\'era gia\' nel file nuovo con un\'altra grafia: uno solo, quella del file', 'cat|dog|red hair|smile', e.tag());
}
{
    const { e } = await riapri(PRIMA, 'cat, Dog, smile,', (e) => e.togli('dog'));
    dice('il tag tolto e\' tornato nel file con un\'altra grafia: resta tolto', 'cat|smile', e.tag());
    const due = await riapri('smile, Smile, cat,', 'smile, Smile, cat, hat,', (e) => e.togli('Smile'));
    dice('tolta una sola delle due grafie del file: l\'altra resta', 'smile|cat|hat', due.e.tag());
}
{
    const { e } = await riapri(PRIMA, DOPO, (e) => e.premi('tagEditorAddProjectTags'), { projectTags: ['cat', 'car'] });
    dice('«Aggiungi tag del progetto» durante la rilettura: lo stesso', 'cat|dog|red hair|smile|car', e.tag());
}
{
    const { e, f } = await riapri(PRIMA, DOPO, (e) => e.aggiungi('hat'));
    await e.scarta(); await e.riapri();
    dice('lo scarto torna al contenuto del disco', ['cat|dog|red hair|smile', 'a.txt', DOPO], [e.tag(), e.titolo(), f.testo]);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const { e } = await riapri(PRIMA, DOPO, () => { });
    dice('senza toccare niente: i tag del disco, non modificato', ['cat|dog|red hair|smile', 'a.txt'], [e.tag(), e.titolo()]);
}
{
    const { e, f } = await riapri(PRIMA, PRIMA, (e) => e.aggiungi('hat'));
    dice('il file non e\' cambiato: i suoi tag e quello aggiunto', ['cat|dog|hat', 'a.txt •'], [e.tag(), e.titolo()]);
    f.testo = DOPO;
    await e.premi('tagEditorSave');
    dice('cambiato DOPO la rilettura: Salva chiede e intanto non scrive', [true, DOPO], [e.chiede('saveTxtChangedTitle'), f.testo]);
}
{
    const { e } = await riapri(PRIMA, DOPO, (e) => e.digita('a meta'));
    dice('testo nella casella senza Invio: i tag del disco, e il testo resta', ['cat|dog|red hair|smile', 'a meta'], [e.tag(), e.casella()]);
}

process.exit(esito());

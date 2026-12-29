/* ITALIANO: PROVA DELL'EDITOR DEI FILE DI TAG: LO STESSO FILE RIPRESO MENTRE LO SI STA SALVANDO
   Con una scrittura lenta (rete, OneDrive, antivirus) il file si legge ancora vecchio finche' non e' finita. Riaprendo
   allora lo stesso a.txt, a salvataggio finito l'avviso diceva «salvato» ma a schermo restava il testo di prima; il
   Salva dopo chiedeva «Sovrascrivere?» e, con il si', toglieva dal disco i tag appena salvati. Succedeva con «Apri»
   (lettura lenta o veloce), riaprendo la finestra e con «Salva come» sullo stesso file. Ora un testo letto vale solo
   se intanto l'editor non stava scrivendo quel file: se no si aspetta la fine e si rilegge.
   Il componente VERO con file finti (tag-editor-harness.mjs): due handle diversi sullo stesso file, come li da' il
   selettore, riconosciuti con isSameEntry.
   Uso:  node scripts/test-tag-editor-stale-read.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE TAG FILE EDITOR: THE SAME FILE TAKEN AGAIN WHILE IT IS BEING SAVED
   With a slow write (network, OneDrive, antivirus) the file still reads old until it is over. Opening the same a.txt
   again then, once saved the notice said "saved" but the earlier text stayed on screen; the next Save asked
   "Overwrite?" and, with a yes, removed from disk the tags just saved. It happened with "Open" (slow or fast read),
   reopening the window and with "Save as" on the same file. Now a text read holds only if the editor was not writing
   that file meanwhile: otherwise it waits for the end and reads again.
   The REAL component with fake files (tag-editor-harness.mjs): two different handles on the same file, as the picker
   gives them, recognized with isSameEntry.
   Usage:  node scripts/test-tag-editor-stale-read.mjs      (exits with code 1 if anything is off) */

import { creaControlli } from './main-harness.mjs';
import { editor, file, attendi } from './tag-editor-harness.mjs';

const { dice, esito } = creaControlli();
// ITALIANO: `a` (scrittura lenta) e un secondo handle sullo stesso file.  ENGLISH: `a` (slow write) and a second handle on the same file.
const due = (testo = 'cat,') => {
    const a = file('a.txt', testo, true), h = file('a.txt', testo);
    Object.defineProperty(h, 'testo', { get: () => a.testo, set: v => { a.testo = v; } });
    a.isSameEntry = h.isSameEntry = async (x) => x === a || x === h;
    return [a, h];
};
// ITALIANO: l'editor, con `sporco()` = ha detto al programma che ci sono modifiche da salvare.
// ENGLISH: the editor, with `sporco()` = it told the program there are changes to save.
const nuovo = () => { let da = false; const e = editor({ onDirtyChange: (v) => { da = v; } }); e.sporco = () => da; return e; };
// ITALIANO: a scrittura finita: a schermo e sul disco la stessa cosa, e un altro Salva non chiede niente e non toglie niente.
// ENGLISH: once written: the same on screen and on disk, and another Save asks nothing and removes nothing.
const controlla = async (nome, e, a) => {
    dice(`${nome}: a schermo i tag salvati, senza modifiche in sospeso`, ['cat|hat', 'cat, hat,', false], [e.tag(), a.testo, e.sporco()]);
    a.lento = false;
    e.aggiungi('sun'); await e.premi('tagEditorSave');
    dice('...un altro Salva non chiede «Sovrascrivere?» e tiene tutto', [false, 'cat, hat, sun,'], [e.chiede('saveTxtChangedTitle'), a.testo]);
};

console.log('\n--- lo stesso file ripreso durante il Salva ---');
{
    const [a, h] = due(), e = nuovo(); await e.apri(a);
    h.letturaLenta = true; await e.scegli(h); e.aggiungi('hat'); await e.premi('tagEditorSave');
    h.letturaLenta = false; h.leggi(); await attendi(); e.tag(); await e.finisci(a);
    await controlla('«Apri» con lettura lenta, arrivata mentre si scrive', e, a);
}
{
    const [a, h] = due(), e = nuovo(); await e.apri(a);
    h.letturaLenta = true; await e.scegli(h); e.aggiungi('hat'); h.letturaLenta = false; h.leggi(); await attendi();
    dice('premessa: il file letto aspetta la risposta', true, e.chiede('tagEditorDiscardConfirm'));
    await e.premi('cancel'); await e.scegli(a); // ITALIANO: la domanda si annulla, il foglio resta.  ENGLISH: the question is cancelled, the sheet stays.
    if (e.chiede('tagEditorDiscardConfirm')) await e.premi('cancel');
    await e.premi('tagEditorSave'); await e.finisci(a);
    await controlla('«Apri» annullato e poi Salva', e, a);
}
{
    const [a, h] = due(), e = nuovo(); await e.apri(a); e.aggiungi('hat'); await e.premi('tagEditorSave');
    await e.apri(h); await e.finisci(a);
    await controlla('«Apri» con lettura veloce e «Chiudi senza salvare»', e, a);
}
{
    const [a] = due(), e = nuovo(); await e.apri(a); e.aggiungi('hat'); await e.premi('tagEditorSave'); await e.scarta();
    const vera = a.getFile; let via = () => { };
    a.getFile = async () => { const f = await vera(); await new Promise(ok => { via = ok; }); return f; };
    await e.riapri(); a.getFile = vera; await e.finisci(a); via(); await attendi();
    await controlla('X, finestra riaperta e rilettura a cavallo della fine', e, a);
}
{
    const [a, h] = due(), e = nuovo(); await e.apri(a);
    h.letturaLenta = true; await e.scegli(h); e.aggiungi('hat'); await e.salvaCome(a);
    h.letturaLenta = false; h.leggi(); await attendi(); e.tag(); await e.finisci(a);
    await controlla('«Salva come» sullo stesso file', e, a);
}
{
    const [a, h] = due(), e = nuovo(); await e.apri(a); e.aggiungi('hat'); await e.premi('tagEditorSave');
    e.aggiungi('moon'); await e.apri(h); await e.finisci(a);
    await controlla('un\'altra modifica durante la scrittura, scartata aprendo', e, a);
}
{
    // ITALIANO: il Salva sta ancora rileggendo il file («cambiato da un altro programma?») quando lo si riapre.
    // ENGLISH: the Save is still re-reading the file ("changed by another program?") when it is reopened.
    const [a, h] = due(), e = nuovo(); a.lento = false; await e.apri(a); e.aggiungi('hat');
    a.letturaLenta = true; await e.premi('tagEditorSave'); await e.apri(h);
    a.letturaLenta = false; a.leggi(); await attendi(); await attendi(); await attendi();
    await controlla('riaperto mentre il Salva ricontrolla il disco', e, a);
}
{
    // ITALIANO: lo stesso, ma il file e' cambiato davvero e si risponde «no»: niente resta in attesa.
    // ENGLISH: the same, but the file did change and the answer is "no": nothing is left waiting.
    const [a, h] = due(), e = nuovo(); a.lento = false; await e.apri(a); e.aggiungi('hat'); a.testo = 'cat, fuori,';
    await e.premi('tagEditorSave'); dice('premessa: «Sovrascrivere?»', true, e.chiede('saveTxtChangedTitle'));
    await e.premi('cancel'); await e.apri(h); await attendi();
    if (e.chiede('tagEditorDiscardConfirm')) await e.scarta();
    await attendi(); await attendi();
    dice('con «no» il file si riapre com\'e\' sul disco', ['cat|fuori', 'cat, fuori,'], [e.tag(), a.testo]);
}
{
    // ITALIANO: cambiato da fuori, e riaperto (scartando) mentre il Salva lo sta ancora rileggendo: vale "no", senza domande.
    // ENGLISH: changed from outside, and reopened (discarding) while the Save is still re-reading it: it counts as "no", nothing asked.
    const [a, h] = due(), e = nuovo(); a.lento = false; await e.apri(a); e.aggiungi('hat'); a.testo = 'cat, fuori,';
    a.letturaLenta = true; await e.premi('tagEditorSave'); await e.apri(h);
    a.letturaLenta = false; a.leggi(); await attendi(); await attendi(); await attendi();
    dice('riaperto mentre il Salva scopre che e\' cambiato: nessuna domanda, si vede quello che c\'e\' sul disco',
        [false, 'cat|fuori', 'cat, fuori,', false], [e.chiede('saveTxtChangedTitle'), e.tag(), a.testo, e.sporco()]);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const [a, h] = due(), e = nuovo(); await e.apri(a); e.aggiungi('hat');
    const vera = a.createWritable; let ferma = () => { };
    a.createWritable = async () => { const w = await vera(); return { ...w, close: () => new Promise((_, no) => { ferma = () => no(new Error('disco')); }) }; };
    await e.premi('tagEditorSave'); await e.apri(h); ferma(); await attendi();
    dice('scrittura fallita: si apre quello che c\'e\' sul disco', ['cat', 'cat,'], [e.tag(), a.testo]);
    a.createWritable = vera; a.lento = false; e.aggiungi('sun'); await e.premi('tagEditorSave');
    dice('...e Salva funziona ancora', 'cat, sun,', a.testo);
}
{
    const [a] = due(), b = file('a.txt', 'dog,'), e = nuovo();
    b.isSameEntry = async (x) => x === b;
    await e.apri(a); e.aggiungi('hat'); await e.premi('tagEditorSave'); await e.apri(b);
    dice('un altro file con lo stesso nome si apre subito, senza aspettare la scrittura', ['dog', 'cat,'], [e.tag(), a.testo]);
    await e.finisci(a);
    dice('...e la scrittura finisce senza toccarlo', ['dog', 'cat, hat,', 'dog,'], [e.tag(), a.testo, b.testo]);
}
{
    const [a, h] = due(), e = nuovo(); a.lento = false; await e.apri(a); e.aggiungi('hat'); await e.premi('tagEditorSave');
    a.testo = 'cat, hat, fuori,'; e.aggiungi('sun'); await e.premi('tagEditorSave');
    dice('file cambiato davvero da un altro programma: «Sovrascrivere?» esce ancora', [true, 'cat, hat, fuori,'], [e.chiede('saveTxtChangedTitle'), h.testo]);
}
{
    const [a, h] = due(), e = nuovo(); await e.apri(a); e.aggiungi('hat'); await e.premi('tagEditorSave');
    await e.apri(h); await e.nuovo(); await e.finisci(a);
    dice('«Nuovo» mentre «Apri» aspetta la scrittura: il foglio resta bianco', '', e.tag());
}

process.exit(esito());

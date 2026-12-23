/* ITALIANO: PROVA DI «APRI» SU UN FILE LENTO NELL'EDITOR DEI FILE DI TAG
   Il file scelto con «Apri» puo' metterci un po' ad arrivare (cartella di rete, OneDrive): intanto l'editor
   mostra ancora il foglio di prima e lo si puo' modificare. La domanda «Vuoi scartarle?» si faceva solo al
   clic: i tag aggiunti e il testo scritto durante la lettura sparivano senza domande, e un file arrivato
   tardi prendeva il posto di quello aperto dopo di lui.
   Si esegue il componente TagFileEditor VERO (tag-editor-harness.mjs).
   Uso:  node scripts/test-tag-editor-slow-open.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF "OPEN" ON A SLOW FILE IN THE TAG FILE EDITOR
   The file picked with "Open" can take a while to arrive (network folder, OneDrive): meanwhile the editor
   still shows the earlier sheet and it can be edited. The "Discard them?" question was asked only at the
   click: the tags added and the text typed during the read vanished without asking, and a file arriving
   late took the place of the one opened after it.
   The REAL TagFileEditor component is run (tag-editor-harness.mjs).
   Usage:  node scripts/test-tag-editor-slow-open.mjs      (exits with code 1 if anything is off) */

import { creaControlli } from './main-harness.mjs';
import { editor, file, attendi } from './tag-editor-harness.mjs';

const { dice, esito } = creaControlli();
console.error = () => { };
const SCARTO = 'tagEditorDiscardConfirm';
const stato = (e) => [e.titolo(), e.tag(), e.casella(), e.chiede(SCARTO)];
const arriva = async (e, f) => { f.letturaLenta = false; f.leggi(); await attendi(); e.titolo(); };
const lento = (nome, testo) => { const f = file(nome, testo); f.letturaLenta = true; return f; };
const errori = (e) => e.avvisi.filter(a => a[1] === 'error').map(a => a[0]);
const conA = async () => { const e = editor(); const a = file('a.txt', 'cat, dog,'); await e.apri(a); return { e, a }; };

console.log('\n--- tag e testo scritti mentre b.txt si legge ---');
for (const risposta of ['cancel', 'closeWithoutSaving']) {
    const { e, a } = await conA();
    const b = lento('b.txt', 'car, bus,');
    await e.scegli(b);
    e.aggiungi('hat'); e.digita('red ha');
    await arriva(e, b);
    dice('finita la lettura si chiede, e a.txt resta com\'e\' con tag e testo', ['a.txt •', 'cat|dog|hat', 'red ha', true], stato(e));
    await e.premi(risposta);
    if (risposta === 'cancel') {
        dice('«Annulla»: resta tutto, la domanda si chiude', ['a.txt •', 'cat|dog|hat', 'red ha', false], stato(e));
        await e.premi('tagEditorSave');
        dice('...e Salva scrive in a.txt, non in b.txt', ['cat, dog, hat, red ha,', 'car, bus,'], [a.testo, b.testo]);
    } else {
        dice('«Chiudi senza salvare»: si apre b.txt', ['b.txt', 'car|bus', '', false], stato(e));
        e.aggiungi('van'); await e.premi('tagEditorSave');
        dice('...e Salva scrive in b.txt, non in a.txt', ['cat, dog,', 'car, bus, van,'], [a.testo, b.testo]);
    }
}
{
    const { e } = await conA();
    const b = lento('b.txt', 'car,');
    await e.scegli(b); e.digita('red'); await arriva(e, b);
    dice('basta il testo nella casella', ['a.txt', 'cat|dog', 'red', true], stato(e));
    const e2 = editor(); const c = lento('c.txt', 'car,');
    await e2.scegli(c); e2.aggiungi('sun'); await arriva(e2, c);
    dice('anche da un foglio nuovo', ['tagEditorNoFile •', 'sun', '', true], stato(e2));
}

console.log('\n--- vince l\'ultimo file scelto ---');
{
    const e = editor(); const b = lento('b.txt', 'car, bus,'), c = file('c.txt', 'sky,');
    await e.scegli(b); await e.scegli(c); e.aggiungi('sun'); await arriva(e, b);
    dice('b.txt lento, poi c.txt con «sun»: b.txt in ritardo non lo sostituisce', ['c.txt •', 'sky|sun', '', false], stato(e));
    await e.premi('tagEditorSave');
    dice('...e Salva scrive in c.txt', ['sky, sun,', 'car, bus,'], [c.testo, b.testo]);
}
{
    const e = editor(); const b = lento('b.txt', 'car, bus,'), c = lento('c.txt', 'sky,');
    await e.scegli(b); await e.scegli(c); await arriva(e, b); await arriva(e, c);
    dice('tutti e due lenti, b.txt arriva prima: alla fine c\'e\' c.txt', ['c.txt', 'sky', '', false], stato(e));
    const e2 = editor(); const b2 = lento('b.txt', 'car,'), c2 = lento('c.txt', 'sky,');
    await e2.scegli(b2); await e2.scegli(c2); await arriva(e2, c2); await arriva(e2, b2);
    dice('...e anche se arriva prima c.txt', ['c.txt', 'sky', '', false], stato(e2));
}
{
    const { e } = await conA(); const rotto = lento('b.json', '{rotto'), c = file('c.txt', 'sky,');
    await e.scegli(rotto); await e.scegli(c); await arriva(e, rotto);
    dice('un file superato che non si legge non da\' errori', ['c.txt', []], [e.titolo(), errori(e)]);
}
{
    const { e } = await conA(); const b = lento('b.txt', 'car,');
    await e.scegli(b); await e.nuovo(); await arriva(e, b);
    dice('«Nuovo» durante la lettura: il foglio resta bianco', ['tagEditorNoFile', '', '', false], stato(e));
    const d = await conA(); const b2 = lento('b.txt', 'car,');
    await d.e.scegli(b2); await d.e.premi('tagEditorCloseFile'); await arriva(d.e, b2);
    dice('...e cosi\' «Chiudi file»', ['tagEditorNoFile', '', '', false], stato(d.e));
}

console.log('\n--- una domanda sola alla volta ---');
{
    const { e } = await conA(); const b = lento('b.txt', 'car,');
    await e.scegli(b); e.aggiungi('hat'); await e.premi('tagEditorCloseFile'); await arriva(e, b);
    dice('«Chiudi file» aspetta gia\' una risposta: quella di b.txt non le si mette sopra', [true, false], [e.chiede('tagEditorCloseConfirm'), e.chiede(SCARTO)]);
    await e.premi('saveAndClose');
    dice('...salvato e chiuso a.txt, b.txt non torna fuori', ['tagEditorNoFile', '', '', false], stato(e));
}
{
    const { e } = await conA(); const b = lento('b.txt', 'car,');
    await e.scegli(b); e.aggiungi('hat'); await e.premi('tagEditorNew'); await arriva(e, b);
    dice('«Nuovo» aspetta gia\' una risposta: la domanda resta la sua', ['a.txt •', 'cat|dog|hat', '', true], stato(e));
    await e.premi('cancel');
    dice('...un solo «Annulla» la chiude', ['a.txt •', 'cat|dog|hat', '', false], stato(e));
    const d = await conA(); const b2 = lento('b.txt', 'car,');
    await d.e.scegli(b2); d.e.aggiungi('hat'); await d.e.premi('tagEditorNew'); await arriva(d.e, b2); await d.e.premi('closeWithoutSaving');
    dice('...con «Chiudi senza salvare» il foglio e\' bianco', ['tagEditorNoFile', '', '', false], stato(d.e));
}
{
    const { e } = await conA(); const b = lento('b.txt', 'car,');
    await e.scegli(b); e.aggiungi('hat'); e.chiudiFinestra(); await arriva(e, b).catch(() => { }); await e.riapri();
    dice('finestra chiusa durante la lettura: riaprendola nessuna domanda, le modifiche ci sono', ['a.txt •', 'cat|dog|hat', '', false], stato(e));
}

// ITALIANO: a.txt si salva mentre b.txt sta arrivando: quando b.txt arrivava con la scrittura in corso, o con la
//           domanda «Sovrascrivere?» aperta, «Vuoi scartarle?» restava (o compariva) anche a modifiche gia' salvate.
// ENGLISH: a.txt is saved while b.txt is on its way: when b.txt arrived with the write still running, or with the
//          "Overwrite?" question open, "Discard them?" stayed (or came up) even with the edits already saved.
console.log('\n--- a.txt si salva mentre b.txt sta arrivando ---');
const conSalvaLento = async (altre) => { const e = editor(altre); const a = file('a.txt', 'cat,', true); await e.apri(a); const b = lento('b.txt', 'car,'); await e.scegli(b); e.aggiungi('hat'); return { e, a, b }; };
{
    const { e, a, b } = await conSalvaLento();
    await e.premi('tagEditorSave'); await arriva(e, b); await e.finisci(a);
    dice('b.txt arriva durante la scrittura: salvato a.txt si apre, senza domande', ['b.txt', 'car', '', false, 'cat, hat,'], [...stato(e), a.testo]);
    e.aggiungi('van'); await e.premi('tagEditorSave');
    dice('...e Salva scrive in b.txt, non in a.txt', ['cat, hat,', 'car, van,'], [a.testo, b.testo]);
}
for (const risposta of ['saveTxtChangedTitle', 'cancel']) {
    const { e, a } = await conA(); const b = lento('b.txt', 'car,');
    await e.scegli(b); e.aggiungi('hat'); a.testo = 'cat, dog, sun,';
    await e.premi('tagEditorSave'); await arriva(e, b);
    dice('b.txt arriva con «Sovrascrivere?» aperta: resta solo quella', [true, false], [e.chiede('tagEditorFileChangedAsk'), e.chiede(SCARTO)]);
    await e.premi(risposta);
    if (risposta === 'cancel') dice('...con «no» le modifiche sono ancora da salvare: si chiede', ['a.txt •', 'cat|dog|hat', '', true, 'cat, dog, sun,'], [...stato(e), a.testo]);
    else dice('...con «si\'» a.txt e\' scritto e b.txt si apre, senza domande', ['b.txt', 'car', '', false, 'cat, dog, hat,', 1], [...stato(e), a.testo, a.scritture]);
}
{
    const { e, a, b } = await conSalvaLento();
    await e.premi('tagEditorSave'); await arriva(e, b); e.aggiungi('sun'); await e.finisci(a);
    dice('un tag aggiunto durante la scrittura e\' da salvare: si chiede', ['a.txt •', 'cat|hat|sun', '', true, 'cat, hat,'], [...stato(e), a.testo]);
    const d = await conSalvaLento();
    await d.e.premi('tagEditorSave'); await arriva(d.e, d.b); d.e.digita('su'); await d.e.finisci(d.a);
    dice('...e cosi\' il testo scritto nella casella', ['a.txt', 'cat|hat', 'su', true], stato(d.e));
    const g = await conA(); const b2 = lento('b.txt', 'car,'); g.a.createWritable = async () => { throw new Error('disco pieno'); };
    await g.e.scegli(b2); g.e.aggiungi('hat'); await arriva(g.e, b2); await g.e.premi('tagEditorSave');
    dice('salvataggio non riuscito: si chiede', ['a.txt •', 'cat|dog|hat', '', true, ['tagEditorSaveError']], [...stato(g.e), errori(g.e)]);
}
{
    const e = editor(); const b = lento('b.txt', 'car,'), n = file('n.txt', '', true);
    await e.scegli(b); e.aggiungi('sun'); await e.salvaCome(n); await arriva(e, b); await e.finisci(n);
    dice('lo stesso con «Salva come» da un foglio nuovo', ['b.txt', 'car', '', false, 'sun,'], [...stato(e), n.testo]);
    e.aggiungi('van'); await e.premi('tagEditorSave');
    dice('...e Salva scrive in b.txt, non nel file di «Salva come»', ['sun,', 'car, van,'], [n.testo, b.testo]);
}
{
    // ITALIANO: «Salva e chiudi» deve finire sul foglio bianco, anche se si ridisegna fra la scrittura e la chiusura.
    // ENGLISH: "Save and close" must end on the blank sheet, even with a redraw between the write and the closing.
    let allineato = () => { };
    const { e, a, b } = await conSalvaLento({ onFileSaved: () => new Promise(ok => { allineato = ok; }) });
    await e.salvaEChiudi(); await arriva(e, b);
    dice('«Salva e chiudi» in corso: nessuna domanda di scarto', ['a.txt •', 'cat|hat', '', false], stato(e));
    await e.finisci(a);
    dice('...a.txt e\' scritto ma le foto no: b.txt non si mette in mezzo', ['a.txt', 'cat|hat', '', false], stato(e));
    allineato(); await attendi();
    dice('...e alla fine il foglio e\' bianco', ['tagEditorNoFile', '', '', false, 'cat, hat,'], [...stato(e), a.testo]);
    const g = await conA(); const b2 = lento('b.txt', 'car,'); g.a.createWritable = async () => { throw new Error('disco pieno'); };
    await g.e.scegli(b2); g.e.aggiungi('hat'); await g.e.premi('tagEditorCloseFile'); await arriva(g.e, b2); await g.e.premi('saveAndClose');
    dice('«Salva e chiudi» non riuscito: a.txt resta e per b.txt si chiede', ['a.txt •', 'cat|dog|hat', '', true], stato(g.e));
    await g.e.premi('closeWithoutSaving');
    dice('...con «Chiudi senza salvare» si apre b.txt', ['b.txt', 'car', '', false], stato(g.e));
}

console.log('\n--- la via di riserva (campo file, senza handle) ---');
{
    const { e } = await conA(); let via;
    const lenta = { name: 'b.txt', size: 4, arrayBuffer: () => new Promise(ok => { via = () => ok(new TextEncoder().encode('car,').buffer); }) };
    await e.scegliRiserva(lenta); e.aggiungi('hat'); via(); await attendi();
    dice('anche li\' si chiede', ['a.txt •', 'cat|dog|hat', '', true], stato(e));
    await e.premi('closeWithoutSaving');
    dice('...e poi si apre', ['b.txt', 'car', '', false], stato(e));
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const { e } = await conA(); const b = lento('b.txt', 'car, bus,');
    await e.scegli(b); await arriva(e, b);
    dice('nessuna modifica durante la lettura: b.txt si apre senza domande', ['b.txt', 'car|bus', '', false], stato(e));
    const d = await conA(); const b2 = lento('b.txt', 'car, bus,');
    d.e.aggiungi('hat'); d.e.digita('red'); await d.e.scegli(b2);
    dice('modifiche di prima: si chiede al clic', true, d.e.chiede(SCARTO));
    await d.e.premi('closeWithoutSaving'); await arriva(d.e, b2);
    dice('...e gia\' scartate: non si chiede una seconda volta', ['b.txt', 'car|bus', '', false], stato(d.e));
    const s = await conA(); const b3 = lento('b.txt', 'car,');
    await s.e.scegli(b3); s.e.aggiungi('hat'); await s.e.premi('tagEditorSave'); await arriva(s.e, b3);
    dice('modifiche salvate prima che arrivi: b.txt si apre senza domande', ['b.txt', 'car', '', false, 'cat, dog, hat,'], [...stato(s.e), s.a.testo]);
}
{
    const { e, a } = await conA(); const rotto = lento('b.json', '{rotto');
    await e.scegli(rotto); e.aggiungi('hat'); await arriva(e, rotto);
    dice('file rotto: l\'errore si dice subito, senza domanda, e il foglio resta', ['a.txt •', 'cat|dog|hat', '', false, ['tagEditorOpenError']], [...stato(e), errori(e)]);
    await e.premi('tagEditorSave');
    dice('...e Salva scrive ancora in a.txt', 'cat, dog, hat,', a.testo);
    const g = await conA(); await g.e.scegli({ name: 'x.txt', getFile: async () => ({ name: 'x.txt', size: 2e6 }) });
    dice('oltre 1 MB: errore', [['tagEditorOpenError'], 'a.txt'], [errori(g.e), g.e.titolo()]);
    globalThis.showOpenFilePicker = async () => { throw new DOMException('x', 'AbortError'); };
    const b = lento('b.txt', 'car,'); const h = await conA(); await h.e.scegli(b);
    globalThis.showOpenFilePicker = async () => { throw new DOMException('x', 'AbortError'); };
    await h.e.premi('tagEditorOpen'); await arriva(h.e, b);
    dice('annullare la seconda scelta non ferma la prima lettura, e non da\' errori', ['b.txt', []], [h.e.titolo(), errori(h.e)]);
}

process.exit(esito());

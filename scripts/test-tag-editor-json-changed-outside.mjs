/* ITALIANO: PROVA: UN .json CAMBIATO DA FUORI SENZA TOCCARE I TAG SI CHIEDE LO STESSO PRIMA DI SOSTITUIRLO
   L'editor dei file di tag chiede «Sovrascrivere?» se il file aperto e' cambiato sul disco, ma guardava solo l'insieme
   dei tag, dove le trigger e i tag normali stanno insieme. Una trigger spostata nel Blocco note, o un'altra voce del
   .json (una nota), non si vedeva: «Salva» rimetteva quella vecchia con l'avviso verde. Ora si confronta anche il resto
   del .json, com'era all'ultima lettura o scrittura, senza badare a spazi e ordine.
   Si esegue il componente TagFileEditor VERO (tag-editor-harness.mjs).
   Uso:  node scripts/test-tag-editor-json-changed-outside.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST: A .json CHANGED FROM OUTSIDE WITHOUT TOUCHING THE TAGS IS ASKED ABOUT BEFORE BEING REPLACED TOO
   The tag file editor asks "Overwrite?" when the open file changed on disk, but it only looked at the set of tags, where
   triggers and plain tags are together. A trigger moved in Notepad, or another field of the .json (a note), did not
   show: "Save" put the old one back with the green notice. Now the rest of the .json is compared too, as it was at the
   last read or write, regardless of spaces and order.
   The REAL TagFileEditor component is run (tag-editor-harness.mjs).
   Usage:  node scripts/test-tag-editor-json-changed-outside.mjs      (exits with code 1 if anything is off) */

import { creaControlli } from './main-harness.mjs';
import { editor, file } from './tag-editor-harness.mjs';

const { dice, esito } = creaControlli();
const chiede = (e) => e.chiede('saveTxtChangedTitle');
const scritto = (f) => JSON.parse(f.testo);

/* ITALIANO: `prima` aperto, il file diventa `fuori`, si aggiunge «new» e si preme Salva. Un testo si usa com'e'.
   ENGLISH: `prima` opened, the file becomes `fuori`, "new" is added and Save pressed. A text is used as it is. */
const json = (x) => typeof x === 'string' ? x : JSON.stringify(x);
const salvaDopo = async (prima, fuori, nome = 'tags.json') => {
    const e = editor(), f = file(nome, json(prima));
    await e.apri(f);
    f.testo = json(fuori);
    e.aggiungi('new'); await e.premi('tagEditorSave');
    return { e, f };
};

console.log('\n--- cambiato da fuori, con gli stessi tag: si chiede ---');
for (const [cosa, prima, fuori] of [
    ['una trigger in piu\', presa dai tag', { globalTriggers: ['ohwx'], tags: ['red hair', 'smile'] }, { globalTriggers: ['ohwx', 'red hair'], tags: ['smile'] }],
    ['una trigger diventata tag', { globalTriggers: ['ohwx'], tags: ['smile'] }, { globalTriggers: [], tags: ['ohwx', 'smile'] }],
    ['un altro campo cambiato', { note: 'v1', tags: ['a'] }, { note: 'v2', tags: ['a'] }],
    ['un altro campo aggiunto', { tags: ['a'] }, { note: 'v1', tags: ['a'] }],
    ['un campo dentro un altro', { info: { by: 'x', n: [1, 2] }, tags: ['a'] }, { info: { by: 'x', n: [2, 1] }, tags: ['a'] }],
    ['un globalTriggers che non e\' un elenco', { globalTriggers: 'ohwx', tags: ['a'] }, { globalTriggers: 'other', tags: ['a'] }],
    ['le ultime cifre di un numero molto lungo', '{"seed": 14627853902736451829, "tags": ["a"]}', '{"seed": 14627853902736451700, "tags": ["a"]}'],
    ['...anche dentro un altro campo', '{"info": {"seed": [14627853902736451829]}, "tags": ["a"]}', '{"info": {"seed": [14627853902736451700]}, "tags": ["a"]}'],
    ['un elenco semplice diventato un oggetto', ['a', 'b'], { note: 'v1', tags: ['a', 'b'] }],
]) {
    const { e, f } = await salvaDopo(prima, fuori);
    dice(`${cosa}: chiede`, true, chiede(e));
    if (chiede(e)) await e.premi('cancel');
    dice('...con "Annulla" il file resta com\'e\'', [json(fuori), 0], [f.testo, f.scritture]);
}
{
    const { e, f } = await salvaDopo({ note: 'v1', tags: ['a'] }, { note: 'v2', tags: ['a'] });
    if (chiede(e)) await e.premi('saveTxtChangedTitle');
    dice('con "Sovrascrivere" si scrive quello dell\'editor', { note: 'v1', tags: ['a', 'new'] }, scritto(f));
    e.aggiungi('more'); await e.premi('tagEditorSave');
    dice('...e il Salva dopo non chiede piu\'', [false, 2], [chiede(e), f.scritture]);
}
{
    // ITALIANO: riaprendo la finestra il file si rilegge: vale quello.  ENGLISH: reopening the window re-reads the file: that one counts.
    const e = editor(), f = file('tags.json', json({ note: 'v1', tags: ['a'] }));
    await e.apri(f); e.chiudiFinestra();
    f.testo = json({ note: 'v2', tags: ['a'] });
    await e.riapri(); e.aggiungi('new'); await e.premi('tagEditorSave');
    dice('cambiato a finestra chiusa: riletto, nessuna domanda e la nota nuova resta', [false, { note: 'v2', tags: ['a', 'new'] }], [chiede(e), scritto(f)]);
    f.testo = json({ note: 'v3', tags: ['a', 'new'] });
    e.aggiungi('more'); await e.premi('tagEditorSave');
    dice('...e un cambio dopo si chiede', [true, 'v3'], [chiede(e), scritto(f).note]);
}

console.log('\n--- quello che NON deve chiedere ---');
for (const [cosa, prima, fuori, nome] of [
    ['file non toccato', { globalTriggers: ['ohwx'], note: 'v1', tags: ['a'] }, { globalTriggers: ['ohwx'], note: 'v1', tags: ['a'] }],
    ['spazi e a capo diversi', { note: 'v1', tags: ['a'] }, '{\n  "note": "v1",\r\n  "tags": [ "a" ]\n}\n'],
    ['ordine dei campi, dei tag e delle trigger', { globalTriggers: ['x', 'y'], info: { p: 1, q: 2 }, tags: ['a', 'b'] }, { tags: ['b', 'a'], info: { q: 2, p: 1 }, globalTriggers: ['y', 'x'] }],
    ['elenco semplice', ['a', 'b'], '[ "b", "a" ]'],
    ['un numero molto lungo, spazi e ordine diversi', '{"seed": 14627853902736451829, "note": "v1", "tags": ["a"]}', '{ "note": "v1",\n "seed":14627853902736451829, "tags": ["a"] }'],
    ['un .txt', 'a, b,', 'b\na', 'a.txt'],
]) {
    const { e, f } = await salvaDopo(prima, fuori, nome);
    dice(cosa, [false, 1], [chiede(e), f.scritture]);
}
{
    const e = editor(), f = file('tags.json', '{"seed": 14627853902736451829, "tags": ["a"]}');
    await e.apri(f);
    e.aggiungi('b'); await e.premi('tagEditorSave');
    e.aggiungi('c'); await e.premi('tagEditorSave');
    dice('un numero molto lungo: il secondo Salva non chiede, e il numero e\' ancora quello', [false, 2, true], [chiede(e), f.scritture, f.testo.includes('"seed": 14627853902736451829,')]);
}
{
    const e = editor(), f = file('tags.json', json({ globalTriggers: ['ohwx', 'zwx'], note: 'v1', tags: ['a'] }));
    await e.apri(f);
    e.togli('zwx'); await e.premi('tagEditorSave');
    dice('una trigger tolta: si salva', { globalTriggers: ['ohwx'], note: 'v1', tags: ['a'] }, scritto(f));
    e.aggiungi('b'); await e.premi('tagEditorSave');
    dice('...il Salva dopo non chiede', [false, 2], [chiede(e), f.scritture]);
    e.aggiungi('zwx'); await e.premi('tagEditorSave');
    dice('...e la trigger rimessa torna fra le trigger', [false, ['ohwx', 'zwx'], ['a', 'b']], [chiede(e), scritto(f).globalTriggers, scritto(f).tags]);
}
{
    // ITALIANO: «Salva come» in un .json: il resto del file e' quello appena scritto, con il nome nuovo.
    // ENGLISH: "Save as" into a .json: the rest of the file is the one just written, under the new name.
    const e = editor(), f = file('a.txt', 'a,'), g = file('b.json', '');
    await e.apri(f); await e.salvaCome(g);
    e.aggiungi('b'); await e.premi('tagEditorSave');
    dice('«Salva come» in .json e poi Salva', [false, 2, 'a|b'], [chiede(e), g.scritture, scritto(g).tags.join('|')]);
    g.testo = json({ ...scritto(g), note: 'v1' });
    e.aggiungi('c'); await e.premi('tagEditorSave');
    dice('...e un cambio da fuori su quel file si chiede', [true, 'v1'], [chiede(e), scritto(g).note]);
}
{
    const e = editor(), f = file('tags.json', json({ note: 'v1', tags: ['a'] })), g = file('b.json', json(['a']));
    await e.apri(f); await e.apri(g);
    e.aggiungi('b'); await e.premi('tagEditorSave');
    dice('un altro .json aperto dopo: vale il suo', [false, ['a', 'b']], [chiede(e), scritto(g)]);
    await e.nuovo(); e.aggiungi('z');
    const h = file('c.json', ''); await e.salvaCome(h);
    e.aggiungi('y'); await e.premi('tagEditorSave');
    dice('foglio nuovo salvato in .json, poi Salva', [false, 2], [chiede(e), h.scritture]);
}

process.exit(esito());

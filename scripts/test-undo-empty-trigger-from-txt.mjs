/* ITALIANO: PROVA DI «ANNULLA LO SVUOTAMENTO» IN UN DATASET CON LA TRIGGER GIA' NEI .TXT
   Cartella riaperta con «ohwx, cat» nei .txt. Scritta «ohwx» nel riquadro delle trigger e poi tolta (o cambiata
   in «sks»), esce da tutte le foto. Cestinata a, svuotato il cestino e annullato lo svuotamento, con Ctrl+Z fino
   a prima della trigger d tornava con «ohwx, cat» e a restava con «cat», da salvare: il Salva dopo il ripristino
   avrebbe tolto «ohwx» da a.txt.
   La regola: a (cestinata, svuotata, ripresa) e d (mai toccata), partite uguali e cambiate solo dalle trigger,
   dopo ogni Ctrl+Z e Ctrl+Shift+Z hanno gli stessi tag. Quello che l'utente ha tolto a mano non torna.
   Si esegue il codice VERO di src/App.tsx (vedi trash-harness.mjs) con un disco finto.
   Uso:  node scripts/test-undo-empty-trigger-from-txt.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF "UNDO THE EMPTYING" IN A DATASET WITH THE TRIGGER ALREADY IN THE .TXT FILES
   Folder reopened with "ohwx, cat" in the .txt files. "ohwx" typed in the trigger box and then removed (or
   changed into "sks") leaves every photo. With a trashed, the trash emptied and the emptying undone, going back
   with Ctrl+Z to before the trigger d came back with "ohwx, cat" while a stayed with "cat", to be saved: the Save
   after restoring it would have taken "ohwx" out of a.txt.
   The rule: a (trashed, emptied, taken back) and d (never touched), equal at the start and changed only by the
   triggers, have the same tags after every Ctrl+Z and Ctrl+Shift+Z. What the user removed by hand does not return.
   The REAL code of src/App.tsx is run (see trash-harness.mjs) with a fake disk.
   Usage:  node scripts/test-undo-empty-trigger-from-txt.mjs      (exits with code 1 if anything is off) */

import { creaApp } from './trash-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const TUTTE = ['a', 'd'];
const OC = ['ohwx', 'cat'], C = ['cat'];

// ITALIANO: si eseguono `prima`, lo svuotamento, `inMezzo`, l'annullamento; poi i passi con Ctrl+Z fino in fondo e
//           con Ctrl+Shift+Z fino in cima. Ogni passo: [riquadro, tag di a, tag di d, a da salvare?].
// ENGLISH: `prima`, the emptying, `inMezzo` and the undo are run; then the steps with Ctrl+Z to the bottom and
//          with Ctrl+Shift+Z to the top. Every step: [box, a's tags, d's tags, a to be saved?].
const prova = async ({ nelTxt = OC, prima, inMezzo = [], soloA = false }) => {
    const disco = new Map(), cestino = new Map();
    for (const n of TUTTE) { disco.set(`E:\\d\\${n}.png`, 'img'); disco.set(`E:\\d\\${n}.txt`, nelTxt.join(', ')); }
    const txt = (p) => p.replace(/\.[^.\\]+$/, '.txt');
    const api = {
        getPathForFile: f => f.percorso,
        trashFiles: async (ps) => {
            let n = 0;
            ps.forEach(p => { if (disco.has(p)) { cestino.set(p, disco.get(p)); disco.delete(p); n++; } });
            return { ok: true, trashed: n, failed: 0, results: ps.map(() => 'ok') };
        },
        readSidecarTags: async (ps) => ps.map(txt).filter(p => disco.has(p)).map(p => ({ name: p.slice(5), dir: 'E:\\d', content: disco.get(p) })),
        restoreTrashed: async (ps) => ({
            results: ps.map(p => {
                if (!cestino.has(p)) return { percorso: p, esito: 'nonTrovato' };
                disco.set(p, cestino.get(p)); cestino.delete(p);
                return { percorso: p, esito: 'ok' };
            }),
        }),
    };
    const app = creaApp([], { api });
    await app.attendi(2);
    app.modifica(() => TUTTE.map(n => ({
        id: n, file: { name: n + '.png', percorso: `E:\\d\\${n}.png`, size: 1, lastModified: 1 }, thumb: 'x',
        tags: [...nelTxt], originalTags: [...nelTxt], isTrashed: false, dirHandle: null, width: 1, height: 1,
    })));
    await app.attendi(4);
    const fai = async (passi) => { for (const p of passi) { p(app); await app.attendi(4); } };
    await fai(prima);
    await app.render().handleEmptyTrash(); await app.attendi(4);
    dice('  premessa: a e\' uscita dal progetto', ['d'], app.stato.images.map(i => i.id));
    await fai(inMezzo);
    await app.render().annullaSvuotamento(); await app.attendi(4);
    const uno = (n) => app.stato.images.find(i => i.id === n);
    const vedi = () => { const a = uno('a'); return [[...app.refs.globalTriggersRef.current], a.tags, uno('d')?.tags, JSON.stringify(a.tags) !== JSON.stringify(a.originalTags)]; };
    const giro = async (gesto) => {
        const visti = [];
        for (let k = 0; k < 12; k++) {
            const prima = app.stato.historyIndex;
            app.render()[gesto](); await app.attendi(4);
            if (app.stato.historyIndex === prima || app.stato.images.length === 0) break;
            visti.push(vedi());
        }
        return visti;
    };
    const tornata = vedi();
    if (soloA) return { tornata };
    const indietro = await giro('handleUndo');
    const avanti = await giro('handleRedo');
    return { tornata, indietro, avanti };
};
const trigger = (...tt) => (app) => app.render().handleGlobalTagsChange(tt);
const annulla = (app) => app.render().handleUndo();
const rifai = (app) => app.render().handleRedo();
const conTag = (id, tags) => (app) => app.modifica(prev => prev.map(i => (i.id === id ? { ...i, tags } : i)));
const cestina = (app) => app.cestina('a');
const diversi = (r) => [r.tornata, ...r.indietro, ...r.avanti].filter(([, a, d]) => JSON.stringify(a) !== JSON.stringify(d));
const PRIMA_DELLA_TRIGGER = [[], OC, OC, false];

for (const [nome, passi, attesa] of [
    ['ohwx scritta e poi tolta', [trigger('ohwx'), trigger()], [[], C, C, true]],
    ['ohwx scritta e cambiata in sks', [trigger('ohwx'), trigger('sks')], [['sks'], ['sks', 'cat'], ['sks', 'cat'], true]],
    ['ohwx, poi tolta, poi sks', [trigger('ohwx'), trigger(), trigger('sks')], [['sks'], ['sks', 'cat'], ['sks', 'cat'], true]],
    ['sks, poi anche ohwx, poi solo sks', [trigger('sks'), trigger('sks', 'ohwx'), trigger('sks')], [['sks'], ['sks', 'cat'], ['sks', 'cat'], true]],
    ['ohwx tolta, rimessa e ritolta', [trigger('ohwx'), trigger(), trigger('ohwx'), trigger()], [[], C, C, true]],
]) {
    console.log(`\n--- ${nome} ---`);
    const r = await prova({ prima: [...passi, cestina] });
    dice('tornata: come d', attesa, r.tornata);
    dice('a e d uguali dopo ogni Ctrl+Z e Ctrl+Shift+Z', [], diversi(r));
    dice('prima della trigger a ha «ohwx, cat», come il suo .txt, e non e\' da salvare', true, r.indietro.some(p => JSON.stringify(p) === JSON.stringify(PRIMA_DELLA_TRIGGER)));
}

console.log('\n--- la grafia e il posto sono quelli del .txt ---');
{
    const r = await prova({ nelTxt: ['cat', 'OHWX', 'dog'], prima: [trigger('ohwx'), trigger(), cestina] });
    dice('«cat, OHWX, dog» torna identica, non da salvare', [[], ['cat', 'OHWX', 'dog'], ['cat', 'OHWX', 'dog'], false], r.indietro.find(([q, , d]) => q.length === 0 && d.includes('OHWX')));
}

console.log('\n--- «ohwx» scritta a mano su tutte e due prima della trigger ---');
{
    const scrivi = (app) => app.modifica(prev => prev.map(i => ({ ...i, tags: ['cat', 'ohwx'] })));
    const r = await prova({ nelTxt: C, prima: [scrivi, trigger('ohwx'), trigger(), cestina] });
    dice('all\'import, prima di scriverla, a non ce l\'ha', C, r.indietro[r.indietro.length - 1][1]);
}

console.log('\n--- Ctrl+Z fino a prima della trigger, e POI annulla lo svuotamento ---');
{
    const r = await prova({ prima: [cestina, trigger('ohwx'), trigger()], inMezzo: [annulla, annulla] });
    dice('tornata: «ohwx, cat» come d, non da salvare', PRIMA_DELLA_TRIGGER, r.tornata);
    dice('a e d uguali dopo ogni Ctrl+Z e Ctrl+Shift+Z', [], diversi(r));
}

console.log('\n--- Ctrl+Z fino a prima della trigger, UNA MODIFICA, e poi annulla lo svuotamento ---');
{
    // ITALIANO: la modifica cancella i passi da rifare, e con loro quelli che avevano «ohwx» nel riquadro: a tornava con
    //           «cat», da salvare, mentre il suo .txt e d avevano ancora «ohwx, cat».
    // ENGLISH: the edit cuts the steps to redo, and with them those that had "ohwx" in the box: a came back with "cat", to
    //          be saved, while its .txt and d still had "ohwx, cat".
    const prima = [cestina, trigger('ohwx'), trigger()], indietro = [annulla, annulla];
    const cane = (app) => app.modifica(prev => prev.map(i => (i.id === 'd' ? { ...i, tags: [...i.tags, 'dog'] } : i)));
    const r = await prova({ prima, inMezzo: [...indietro, cane] });
    dice('un tag aggiunto a d: a torna con «ohwx, cat», non da salvare', [[], OC, [...OC, 'dog'], false], r.tornata);
    dice('...e ce l\'ha dopo ogni Ctrl+Z e Ctrl+Shift+Z', [], [...r.indietro, ...r.avanti].filter(([, a]) => JSON.stringify(a) !== JSON.stringify(OC)));
    const s = await prova({ prima, inMezzo: [...indietro, trigger('sks')] });
    dice('scritta sks: a torna con «sks, ohwx, cat» come d', [['sks'], ['sks', ...OC], ['sks', ...OC], true], s.tornata);
    dice('...e prima di sks e\' «ohwx, cat», non da salvare', PRIMA_DELLA_TRIGGER, s.indietro[0]);
    dice('a e d uguali dopo ogni Ctrl+Z e Ctrl+Shift+Z', [], diversi(s));
    const u = await prova({ prima, inMezzo: [...indietro, trigger('sks'), annulla] });
    dice('sks scritta e annullata: «ohwx, cat» come d, non da salvare', PRIMA_DELLA_TRIGGER, u.tornata);
    dice('a e d uguali dopo ogni Ctrl+Z e Ctrl+Shift+Z', [], diversi(u));

    // ITALIANO: qui invece «ohwx» non deve tornare: la toglie un passo rimasto nella cronologia.
    // ENGLISH: here instead "ohwx" must not return: a step still in the history removes it.
    const v = await prova({ prima, inMezzo: [...indietro, cane, trigger('ohwx'), trigger()] });
    dice('riscritta e tolta dopo il taglio: a resta senza, come d', [[], C, ['cat', 'dog'], true], v.tornata);
    dice('...e «ohwx» c\'e\' in a sempre e solo quando c\'e\' in d', [], [...v.indietro, ...v.avanti].filter(([, a, d]) => a.includes('ohwx') !== d.includes('ohwx')));
    const w = await prova({ prima, inMezzo: [annulla, cane, trigger()] });
    dice('taglio con la trigger ancora nel riquadro, poi tolta: a resta senza, come d', [[], C, ['cat', 'dog'], true], w.tornata);

    // ITALIANO: oltre 50 modifiche dopo il taglio: i passi scorrono, la regola resta.
    // ENGLISH: over 50 edits after the cut: the steps slide, the rule stays.
    const tante = Array.from({ length: 55 }, (_, k) => conTag('d', [...OC, 'n' + k]));
    const x = await prova({ prima, inMezzo: [...indietro, ...tante] });
    dice('55 modifiche dopo il taglio: a torna con «ohwx, cat»', [OC, false], [x.tornata[1], x.tornata[3]]);
    const y = await prova({ prima, inMezzo: tante.map((_, k) => conTag('d', ['cat', 'n' + k])) });
    dice('55 modifiche senza Ctrl+Z (la trigger e\' uscita dal fondo): a resta senza «ohwx»', [C, []], [y.tornata[1], y.indietro.filter(([, a]) => a.includes('ohwx'))]);

    // ITALIANO: la trigger tolta a galleria vuota esce dai riquadri di tutti i passi: un tag tolto a mano da a non torna.
    // ENGLISH: the trigger removed with an empty gallery leaves every step's box: a tag removed from a by hand does not return.
    const chiudiD = (app) => app.modifica(prev => prev.filter(i => i.id !== 'd'));
    const g = await prova({ prima: [trigger('ohwx'), conTag('a', C), cestina], inMezzo: [chiudiD, trigger()], soloA: true });
    dice('trigger tolta a galleria vuota: il tag tolto a mano non torna', C, g.tornata[1]);
    const h = await prova({ prima, inMezzo: [chiudiD, trigger('ohwx'), trigger()], soloA: true });
    dice('trigger messa e tolta a galleria vuota dopo la toglitura: il tag non torna', C, h.tornata[1]);
}

console.log('\n--- quello che non deve cambiare ---');
{
    const r = await prova({ prima: [trigger('sks'), cestina] });
    dice('solo «sks»: a e d sempre uguali', [], diversi(r));
    const s = await prova({ nelTxt: C, prima: [trigger('ohwx'), trigger(), cestina] });
    dice('trigger mai stata nel .txt: a e d sempre uguali, e prima della trigger non compare', [[], [[], C, C, false]], [diversi(s), s.indietro[s.indietro.length - 1]]);
    // ITALIANO: «ohwx» tolta a mano da a, e la trigger scritta solo dopo lo svuotamento: nel passo della mano non torna.
    // ENGLISH: "ohwx" removed from a by hand, and the trigger typed only after the emptying: it does not return in the step of the hand.
    const m = await prova({ prima: [conTag('a', C), cestina], inMezzo: [trigger('ohwx'), trigger()] });
    dice('tolta a mano da a: nei passi col riquadro vuoto resta tolta', true, m.indietro.filter(([q]) => q.length === 0).every(([, a]) => !a.includes('ohwx')));
    const n = await prova({ prima: [conTag('a', C), trigger('ohwx'), trigger(), cestina] });
    dice('...anche se la trigger e\' passata prima dello svuotamento', C, n.indietro[n.indietro.findIndex(([q]) => q.length > 0) + 1][1]);
}

console.log('\n--- una grafia corretta a mano prima della trigger resta quella dell\'utente ---');
{
    const correggi = (app) => app.modifica(prev => prev.map(i => ({ ...i, tags: ['ohwx', 'Cat'] })));
    const r = await prova({ prima: [correggi, cestina, trigger('ohwx'), trigger()], inMezzo: [annulla, annulla] });
    dice('tornata a prima della trigger: «ohwx, Cat» come d', [[], ['ohwx', 'Cat'], ['ohwx', 'Cat'], true], r.tornata);
}

console.log('\n--- la trigger scritta DOPO lo svuotamento, e poi cambiata o tolta ---');
{
    // ITALIANO: a tornava con «sks, ohwx, cat» (o con «ohwx, cat»), e d no: due trigger nel suo .txt al Salva.
    // ENGLISH: a came back with "sks, ohwx, cat" (or with "ohwx, cat") and d did not: two triggers in its .txt on Save.
    for (const [nome, prima, inMezzo, attesa] of [
        ['cambiata in sks', [cestina], [trigger('ohwx'), trigger('sks')], [['sks'], ['sks', 'cat'], ['sks', 'cat'], true]],
        ['tolta', [cestina], [trigger('ohwx'), trigger()], [[], C, C, true]],
        ['con zzz gia\' nel riquadro, aggiunta e tolta', [trigger('zzz'), cestina], [trigger('zzz', 'ohwx'), trigger('zzz')], [['zzz'], ['zzz', 'cat'], ['zzz', 'cat'], true]],
        ['scritta OHWX e tolta', [cestina], [trigger('OHWX'), trigger()], [[], C, C, true]],
        ['cambiata in sks, poi Ctrl+Z', [cestina], [trigger('ohwx'), trigger('sks'), annulla], [['ohwx'], OC, OC, false]],
        ['cambiata in sks, poi Ctrl+Z fino a prima', [cestina], [trigger('ohwx'), trigger('sks'), annulla, annulla], PRIMA_DELLA_TRIGGER],
        ['scritta e tolta prima dello svuotamento, Ctrl+Z, e rifatta dopo', [cestina, trigger('ohwx'), trigger(), annulla, annulla], [rifai, rifai], [[], C, C, true]],
        ['scritta e tenuta', [cestina], [trigger('ohwx')], [['ohwx'], OC, OC, false]],
        ['mai scritta', [cestina], [trigger('sks'), trigger()], PRIMA_DELLA_TRIGGER],
    ]) {
        const r = await prova({ prima, inMezzo });
        dice(`${nome}: tornata come d`, attesa, r.tornata);
        dice('...e a e d uguali dopo ogni Ctrl+Z e Ctrl+Shift+Z', [], diversi(r));
    }

    // ITALIANO: una trigger tolta PRIMA dello svuotamento e riscritta a mano sulle foto e' un tag come gli altri: resta.
    //           Esce solo se dopo lo svuotamento la trigger torna nel riquadro e ne riesce, come succede a d.
    // ENGLISH: a trigger removed BEFORE the emptying and typed again on the photos by hand is an ordinary tag: it stays.
    //          It leaves only if after the emptying the trigger enters the box again and leaves it, as happens to d.
    const aMano = (app) => app.modifica(prev => prev.map(i => ({ ...i, tags: ['cat', 'ohwx'] })));
    const mano = [trigger('ohwx'), trigger(), aMano, cestina];
    const altra = conTag('d', ['cat', 'ohwx', 'dog']);
    const m = await prova({ prima: mano });
    dice('tolta prima e riscritta a mano: resta', ['cat', 'ohwx'], m.tornata[1]);
    const n = await prova({ prima: mano, inMezzo: [annulla, altra] });
    dice('...anche con Ctrl+Z e una modifica prima di annullare lo svuotamento', ['cat', 'ohwx'], n.tornata[1]);
    const o = await prova({ prima: mano, inMezzo: Array.from({ length: 55 }, (_, k) => conTag('d', ['cat', 'n' + k])), soloA: true });
    dice('...e con 55 modifiche', ['cat', 'ohwx'], o.tornata[1]);
    const q = await prova({ prima: mano, inMezzo: [trigger('ohwx'), trigger()] });
    dice('rimessa nel riquadro e tolta dopo lo svuotamento: esce come da d', [[], C, C, true], q.tornata);
    const s = await prova({ prima: mano, inMezzo: [...Array.from({ length: 55 }, (_, k) => conTag('d', ['cat', 'ohwx', 'n' + k])), trigger('ohwx'), trigger('sks')] });
    dice('...anche dopo 55 modifiche', ['sks', 'cat'], s.tornata[1]);
}

console.log('\n--- la trigger ancora nel riquadro allo svuotamento, poi Ctrl+Z oltre: grafia e posto di prima ---');
{
    // ITALIANO: il tag c'e' ancora, ma scritto e messo come la trigger: a restava «OHWX, cat», da salvare.
    // ENGLISH: the tag is still there, but spelled and placed like the trigger: a stayed "OHWX, cat", to be saved.
    for (const [nelTxt, tt] of [[OC, ['OHWX']], [['cat', 'ohwx'], ['ohwx']], [['cat', 'Ohwx', 'dog'], ['OHWX']], [['cat', 'ohwx', 'sks'], ['SKS', 'OHWX']]]) {
        const r = await prova({ nelTxt, prima: [trigger(...tt), cestina] });
        const nome = `.txt «${nelTxt.join(', ')}», trigger «${tt.join(', ')}»`;
        dice(`${nome}: tornata con la trigger davanti`, r.tornata[2], r.tornata[1]);
        dice('...prima della trigger e\' come il .txt, non da salvare', [[], nelTxt, nelTxt, false], r.indietro[r.indietro.length - 1]);
        dice('...e a e d uguali dopo ogni Ctrl+Z e Ctrl+Shift+Z', [], diversi(r));
    }
    // ITALIANO: si sposta solo quel tag: gli altri tengono l'ordine che l'utente ha dato loro a mano.
    // ENGLISH: only that tag moves: the others keep the order the user gave them by hand.
    const ordina = (app) => app.modifica(prev => prev.map(i => ({ ...i, tags: ['ohwx', 'dog', 'cat'] })));
    for (const tt of ['ohwx', 'OHWX']) {
        const r = await prova({ nelTxt: ['ohwx', 'cat', 'dog'], prima: [ordina, trigger(tt), cestina] });
        dice(`ordine cambiato a mano, trigger «${tt}»: Ctrl+Z ridà «ohwx, dog, cat» come a d`, [[], ['ohwx', 'dog', 'cat'], ['ohwx', 'dog', 'cat'], true], r.indietro.find(([g]) => g.length === 0));
    }
}

process.exit(esito());

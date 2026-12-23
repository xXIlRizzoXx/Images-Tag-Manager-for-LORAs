/* ITALIANO: PROVA DELLE TRIGGER CAMBIATE A META' DI «SVUOTA CESTINO», POI «ANNULLA LO SVUOTAMENTO»
   Durante lo svuotamento Ctrl+Z e Ctrl+Shift+Z restano attivi, e un'AI esterna puo' cambiare le trigger. Ogni
   foto si annota quando tocca a lei, ma il ricordo ha un riquadro solo, quello dell'inizio: quelle annotate
   dopo il cambio portavano le trigger di un altro riquadro, e dopo l'annullamento il tasto contrario le
   lasciava com'erano (il riquadro diceva "ohwx", c restava "cat" e risultava salvata, o il contrario).
   La regola: finito tutto, ogni foto ha le trigger del riquadro; una tolta a mano resta tolta e un tag
   scritto a mano resta.
   Si esegue il codice VERO di src/App.tsx (vedi trash-harness.mjs) con un disco finto.
   Uso:  node scripts/test-undo-empty-trigger-changed-midway.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF TRIGGERS CHANGED HALFWAY THROUGH "EMPTY TRASH", THEN "UNDO THE EMPTYING"
   During the emptying Ctrl+Z and Ctrl+Shift+Z stay active, and an external AI can change the triggers. Every
   photo is recorded when its turn comes, but the record has a single box, the one of the start: those recorded
   after the change carried the triggers of another box, and after the undo the opposite key left them as they
   were (the box said "ohwx", c stayed "cat" and counted as saved, or the other way round).
   The rule: when all is done, every photo has the box's triggers; one removed by hand stays removed and a tag
   typed by hand stays.
   The REAL code of src/App.tsx is run (see trash-harness.mjs) with a fake disk.
   Usage:  node scripts/test-undo-empty-trigger-changed-midway.mjs      (exits with code 1 if anything is off) */

import { creaApp } from './trash-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const TUTTE = ['a', 'b', 'c', 'd'];

// ITALIANO: a, b, c nel cestino e d in galleria; lo spostamento di b si ferma, si esegue `aMeta`, poi si finisce,
//           si annulla lo svuotamento e si esegue `dopo`.
// ENGLISH: a, b, c in the trash and d in the gallery; the move of b stops, `aMeta` runs, then it ends, the
//          emptying is undone and `dopo` runs.
const prova = async ({ nelTxt = ['cat'], prima, aMeta, dopo }) => {
    const disco = new Map(), cestino = new Map();
    for (const n of TUTTE) { disco.set(`E:\\d\\${n}.png`, 'img'); disco.set(`E:\\d\\${n}.txt`, nelTxt.join(', ') + ','); }
    let sblocca = null, spostate = 0;
    const txt = (p) => p.replace(/\.[^.\\]+$/, '.txt');
    const api = {
        getPathForFile: f => f.percorso,
        trashFiles: async (ps) => {
            if (ps[0].endsWith('.png') && ++spostate === 2) await new Promise(r => { sblocca = r; });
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
    const fine = app.render().handleEmptyTrash();
    for (let i = 0; i < 40 && !sblocca; i++) await app.attendi(1);
    if (!sblocca) throw new Error('lo svuotamento non e\' arrivato alla seconda foto');
    await fai(aMeta);
    sblocca();
    await fine;
    await app.attendi(4);
    dice('  lo svuotamento ha tolto a, b, c', ['d'], app.stato.images.map(i => i.id));
    await app.render().annullaSvuotamento();
    await app.attendi(4);
    const stato = () => [[...app.refs.globalTriggersRef.current], ...TUTTE.map(n => app.stato.images.find(i => i.id === n)?.tags)];
    const tornate = stato();
    await fai(dopo);
    return { app, tornate, alla: stato(), daSalvare: TUTTE.filter(n => { const i = app.stato.images.find(x => x.id === n); return JSON.stringify(i.tags) !== JSON.stringify(i.originalTags); }) };
};
const trigger = (...tt) => (app) => app.render().handleGlobalTagsChange(tt);
const annulla = (app) => app.render().handleUndo();
const rifai = (app) => app.render().handleRedo();
const conTag = (id, tags) => (app) => app.modifica(prev => prev.map(i => (i.id === id ? { ...i, tags } : i)));
const cestina = ['a', 'b', 'c'].map(n => (app) => app.cestina(n));
const C = ['cat'], OC = ['ohwx', 'cat'];

console.log('\n--- Ctrl+Z a meta\', annulla lo svuotamento, Ctrl+Shift+Z ---');
{
    const r = await prova({ prima: [...cestina, trigger('ohwx')], aMeta: [annulla], dopo: [rifai] });
    dice('tornate: riquadro vuoto e nessuna foto con la trigger', [[], C, C, C, C], r.tornate);
    dice('dopo il tasto: "ohwx" nel riquadro e su tutte', [['ohwx'], OC, OC, OC, OC], r.alla);
    dice('...e tutte risultano da salvare', TUTTE, r.daSalvare);
}

console.log('\n--- Ctrl+Shift+Z a meta\', annulla lo svuotamento, Ctrl+Z ---');
{
    const r = await prova({ prima: [...cestina, trigger('ohwx'), annulla], aMeta: [rifai], dopo: [annulla] });
    dice('tornate: "ohwx" nel riquadro e su tutte', [['ohwx'], OC, OC, OC, OC], r.tornate);
    dice('dopo il tasto: riquadro vuoto e nessuna foto con la trigger', [[], C, C, C, C], r.alla);
}

console.log('\n--- trigger cambiata a meta\' (come fa un\'AI esterna), annulla lo svuotamento, Ctrl+Z ---');
{
    const r = await prova({ prima: [...cestina, trigger('ohwx')], aMeta: [trigger('altra')], dopo: [annulla] });
    dice('tornate: "altra" al posto di "ohwx" su tutte', [['altra'], ['altra', 'cat'], ['altra', 'cat'], ['altra', 'cat'], ['altra', 'cat']], r.tornate);
    dice('dopo il tasto: "ohwx" su tutte', [['ohwx'], OC, OC, OC, OC], r.alla);
}

console.log('\n--- dataset riaperto: "ohwx" gia\' nei .txt, tolta dal riquadro prima di svuotare ---');
{
    const r = await prova({ nelTxt: OC, prima: [trigger('ohwx'), ...cestina, trigger()], aMeta: [annulla], dopo: [rifai] });
    dice('tornate: "ohwx" su tutte', [['ohwx'], OC, OC, OC, OC], r.tornate);
    dice('dopo il tasto: riquadro vuoto e nessuna foto con la trigger', [[], C, C, C, C], r.alla);
}

console.log('\n--- scelte fatte a mano sulla foto c ---');
{
    const r = await prova({ prima: [trigger('ohwx'), conTag('c', C), ...cestina, trigger('ohwx', 'sks')], aMeta: [annulla], dopo: [rifai] });
    const OSC = ['ohwx', 'sks', 'cat'];
    dice('"ohwx" tolta a mano da c resta tolta, "sks" arriva su tutte', [['ohwx', 'sks'], OSC, OSC, ['sks', 'cat'], OSC], r.alla);
    const q = await prova({ prima: [conTag('c', ['cat', 'ohwx']), ...cestina, trigger('ohwx'), annulla], aMeta: [rifai], dopo: [annulla] });
    dice('"ohwx" scritta a mano su c prima della trigger resta su c', [[], C, C, ['cat', 'ohwx'], C], [q.alla[0], q.alla[1], q.alla[2], [...q.alla[3]].sort(), q.alla[4]]);
}

console.log('\n--- controllo: niente a meta\' ---');
{
    const r = await prova({ prima: [...cestina, trigger('ohwx')], aMeta: [], dopo: [annulla, rifai] });
    dice('Ctrl+Z e Ctrl+Shift+Z dopo l\'annullamento: "ohwx" su tutte', [['ohwx'], OC, OC, OC, OC], r.alla);
}

process.exit(esito());

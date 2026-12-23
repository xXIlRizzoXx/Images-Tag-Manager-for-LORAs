/* ITALIANO: PROVA DEL SALVATAGGIO DI UNA FOTO SOLA MENTRE «SALVA MODIFICHE» STA SCRIVENDO
   Con molte foto o una cartella lenta «Salva Modifiche» dura, e il visualizzatore e l'editor dei file di
   tag restano usabili. Prima, con «Salva file .txt» dal visualizzatore in quel momento:
   - su una foto non ancora raggiunta: avviso verde, e poco dopo il programma riscriveva il suo .txt con i
     tag del momento del clic;
   - su una foto gia' scritta: compariva «Sovrascrivere?» (dava la colpa a un altro programma) e alla fine
     il programma ricordava come contenuto del disco i tag del clic: tolto il tag aggiunto, «Salva» diceva
     «Nessuna modifica da salvare» e quel tag restava nel .txt.
   Lo stesso con l'editor dei file di tag. Ora i due salvataggi non partono: l'avviso dice di riprovare fra
   poco, e le modifiche restano da salvare. Non nomina la barra di avanzamento: il visualizzatore e l'editor
   la coprono, e chi non la vedeva riprovava a vuoto.
   E il contrario: un salvataggio singolo lento gia' partito (disco lento) e un secondo clic, o «Salva Modifiche». Il
   secondo rileggeva il .txt gia' nuovo e lo confrontava col ricordo di prima: «Sovrascrivere?» dava la colpa a un altro
   programma, e con un no l'avviso diceva «Foto non salvata» con il file giusto. Ora aspettano con lo stesso avviso.
   Si eseguono i testi VERI di src/App.tsx (undo-harness.mjs), di handleSaveSingleTxt (Lightbox.tsx) e il
   TagFileEditor vero (tag-editor-harness.mjs), con una cartella finta di cui la prova ferma la scrittura.
   Uso:  node scripts/test-save-single-during-save.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF SAVING A SINGLE PHOTO WHILE "SAVE CHANGES" IS WRITING
   With many photos or a slow folder "Save Changes" takes time, and the viewer and the tag file editor stay
   usable. With the viewer's "Save .txt file" at that moment it used to go like this:
   - on a photo not reached yet: green notice, and shortly after the program rewrote its .txt with the tags
     of the moment of the click;
   - on a photo already written: "Overwrite?" came up (blaming another program) and at the end the program
     remembered the click's tags as the disk content: with the added tag removed, "Save" said "No changes to
     save" and that tag stayed in the .txt.
   The same with the tag file editor. Now the two saves do not start: the notice says to try again shortly,
   and the edits stay unsaved. It does not name the progress bar: the viewer and the editor cover it, and
   whoever could not see it kept trying in vain.
   And the other way round: a slow single save already started (slow disk) and a second click, or "Save Changes". The
   second one read back the .txt already new and compared it with the earlier record: "Overwrite?" blamed another
   program, and with a no the notice said "Photo not saved" while the file was right. Now they wait, with the same notice.
   The REAL code of src/App.tsx (undo-harness.mjs), of handleSaveSingleTxt (Lightbox.tsx) and the real
   TagFileEditor (tag-editor-harness.mjs) run, with a fake folder whose write the test holds still.
   Usage:  node scripts/test-save-single-during-save.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaApp, lingue, sorgenteApp, t } from './undo-harness.mjs';
import * as E from './tag-editor-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sorgente = fs.readFileSync(path.join(radice, 'src/components/Lightbox.tsx'), 'utf8');
const inizio = sorgente.indexOf('    const handleSaveSingleTxt = async () => {');
const chiusura = /\r?\n    \};\r?\n/g;
chiusura.lastIndex = Math.max(inizio, 0);
const fine = inizio < 0 ? null : chiusura.exec(sorgente);
if (!fine) { console.log('NO  handleSaveSingleTxt non trovato in Lightbox.tsx'); process.exit(1); }
const js = (await esbuild.transform(sorgente.slice(inizio, fine.index + fine[0].length), { loader: 'tsx' })).code;
const singola = new Function('orderTags', 'currentTags', 'image', 'dirHandle', 'updateOriginalTags', 'soundManager', 'showNotification', 't', 'window', 'console',
    'buildTagFileName', 'sidecarTagFileName', 'confermaSovrascrittura', 'scritturaInCorso', 'iniziaScrittura', js + '\nreturn handleSaveSingleTxt;');

const nomeTxt = (n) => n.replace(/\.[^.]+$/, '.txt');
// ITALIANO: la cartella vera (a, b, z) e un «Salva Modifiche» fermo sulla scrittura di b.txt: a.txt e' gia' scritto, z.txt no.
// ENGLISH: the real folder (a, b, z) and a "Save Changes" held on the write of b.txt: a.txt is already written, z.txt is not.
const nuovaApp = async () => {
    const disco = new Map([['a.txt', 'cat,'], ['b.txt', 'cat,'], ['z.txt', 'cat,']]);
    let sblocca = () => { }, ferma = '';
    const ds = { name: 'ds', isSameEntry: async (a) => a === ds };
    ds.getFileHandle = async (f, opz) => {
        const n = f.toLowerCase();
        if (n.endsWith('.txt') && !disco.has(n) && !(opz && opz.create)) throw new DOMException('not found', 'NotFoundError');
        return { getFile: async () => new File([disco.get(n) || ''], n), createWritable: async () => { let s = ''; return {
            write: async (x) => { s += x; },
            close: async () => { if (ferma === n) { ferma = ''; await new Promise(ok => { sblocca = ok; }); } disco.set(n, s); },
            abort: async () => { },
        }; } };
    };
    const foto = (id, n) => ({ id, file: { name: n }, thumb: 'blob:' + id, tags: ['cat'], originalTags: ['cat'], isTrashed: false, dirHandle: ds, width: 1024, height: 1024 });
    const app = creaApp([foto('A', 'a.png'), foto('B', 'b.png'), foto('Z', 'z.png')]);
    app.importa(); await app.attendi();
    app.disco = disco;
    app.metti = async (id, tags) => { app.modifica(p => p.map(i => i.id === id ? { ...i, tags: [...tags] } : i)); await app.attendi(); };
    // ITALIANO: isSaving come lo vede App.tsx.  ENGLISH: isSaving as App.tsx sees it.
    app.salvando = () => { const v = app.eventi.filter(e => e[0] === 'salvando').pop(); return !!(v && v[1]); };
    // ITALIANO: le funzioni vere che App.tsx passa al visualizzatore e all'editor (il codice di prima non le aveva).
    // ENGLISH: the real functions App.tsx hands to the viewer and the editor (the previous code did not have them).
    app.scrive = (...a) => { app.refs.isSavingRef.current = app.salvando(); const f = app.render().scritturaInCorso; return f ? f(...a) : app.salvando(); };
    app.inizia = (...a) => { const f = app.render().iniziaScritturaSingola; return f ? f(...a) : () => { }; };
    // ITALIANO: «Salva file .txt» del visualizzatore; un'eventuale domanda si annota e si risponde «Sovrascrivi».
    // ENGLISH: the viewer's "Save .txt file"; a question, if any, is recorded and answered "Overwrite".
    app.domande = 0;
    app.salvaSingola = async (id) => {
        const f = app.fotoCon(id);
        const fn = singola((x) => [...x].sort(), f.tags, f, ds, (...a) => app.render().updateOriginalTags(...a), { chime() { } }, (m, tipo) => app.notifiche.push([m, tipo]), t, {},
            { error() { } }, nomeTxt, nomeTxt, (l) => app.render().confermaSovrascrittura(l), app.scrive, app.inizia);
        const p = fn();
        for (let i = 0; i < 10; i++) { await app.attendi(); const d = app.stato.confirmDialog; if (d && d.isOpen) { app.domande++; d.onConfirm(); } }
        await p; await app.attendi();
    };
    for (const id of ['A', 'B', 'Z']) await app.metti(id, ['cat', 'dog']);
    app.avvia = async () => { ferma = 'b.txt'; app.lavoro = app.render().handleSaveChanges(); for (let i = 0; i < 40; i++) await new Promise(ok => setTimeout(ok, 1)); };
    app.finisci = async () => { sblocca(); await app.lavoro; await app.attendi(); };
    // ITALIANO: un «Salva Modifiche» intero; una domanda si annota e si risponde «Sovrascrivi».
    // ENGLISH: a whole "Save Changes"; a question is recorded and answered "Overwrite".
    app.salva = async () => {
        const p = app.render().handleSaveChanges();
        for (let i = 0; i < 10; i++) { await app.attendi(); const d = app.stato.confirmDialog; if (d && d.isOpen) { app.domande++; d.onConfirm(); } }
        await p; await app.attendi();
    };
    app.aRiposo = async () => { for (let i = 0; i < 200 && app.scrive(); i++) await new Promise(ok => setTimeout(ok, 10)); };
    app.handle = (n) => ds.getFileHandle(n);
    app.daSalvare = (id) => { const f = app.fotoCon(id); return JSON.stringify(f.tags) !== JSON.stringify(f.originalTags); };
    // ITALIANO: il ricordo del programma e il .txt sul disco dicono la stessa cosa?  ENGLISH: do the program's record and the .txt on disk say the same thing?
    app.dAccordo = (id) => { const f = app.fotoCon(id); return [...f.originalTags].sort().join(', ') + ',' === disco.get(nomeTxt(f.file.name)); };
    return app;
};

console.log('\n--- «Salva file .txt» del visualizzatore mentre «Salva Modifiche» scrive ---');
{
    const app = await nuovaApp();
    await app.avvia();
    dice('premessa: a.txt scritto, z.txt non ancora', ['cat, dog,', 'cat,', true], [app.disco.get('a.txt'), app.disco.get('z.txt'), app.scrive()]);
    app.notifiche.length = 0;
    await app.metti('A', ['cat', 'dog', 'red']); await app.salvaSingola('A');
    await app.metti('Z', ['cat', 'dog', 'red']); await app.salvaSingola('Z');
    dice('nessuna domanda «Sovrascrivere?»', 0, app.domande);
    dice('l\'avviso dice di riprovare, niente «salvato»', [[t.saveWaitForWrite, 'info'], [t.saveWaitForWrite, 'info']], app.notifiche);
    await app.finisci();
    dice('a.png: ricordo e disco d\'accordo, «red» da salvare', [true, true], [app.dAccordo('A'), app.daSalvare('A')]);
    dice('z.png: ricordo e disco d\'accordo, «red» da salvare', [true, true], [app.dAccordo('Z'), app.daSalvare('Z')]);
    await app.aRiposo();
    await app.salvaSingola('Z');
    dice('sparita la barra, «Salva file .txt» scrive', ['cat, dog, red,', false, [t.successSaveSingle, 'success']], [app.disco.get('z.txt'), app.daSalvare('Z'), app.notifiche[app.notifiche.length - 1]]);
    await app.salva();
    dice('e «Salva Modifiche» porta «red» in a.txt', ['cat, dog, red,', true], [app.disco.get('a.txt'), app.dAccordo('A')]);
}
{
    // ITALIANO: il ripensamento: «red» messo e tolto mentre si scriveva non deve restare nel .txt.
    // ENGLISH: the second thought: "red" added and removed while writing must not stay in the .txt.
    const app = await nuovaApp();
    await app.avvia();
    await app.metti('A', ['cat', 'dog', 'red']); await app.salvaSingola('A');
    await app.finisci(); await app.aRiposo();
    await app.metti('A', ['cat', 'dog']);
    await app.salva();
    dice('«red» tolto e Salva: in a.txt non c\'e\'', 'cat, dog,', app.disco.get('a.txt'));
}

console.log('\n--- l\'editor dei file di tag mentre «Salva Modifiche» scrive ---');
{
    const app = await nuovaApp();
    const e = E.editor({ scritturaInCorso: app.scrive, onFileSaved: (n, tags, h) => app.render().handleTagEditorSaved(n, tags, h) });
    const z = await app.handle('z.txt');
    z.name = 'z.txt'; z.isSameEntry = async () => true;
    await e.apri(z);
    await app.avvia();
    e.aggiungi('red');
    await e.premi('tagEditorSave'); await app.attendi();
    dice('Salva dell\'editor: non scrive e dice di riprovare', ['cat,', ['saveWaitForWrite', 'info'], 'z.txt •'], [app.disco.get('z.txt'), e.avvisi[e.avvisi.length - 1], e.titolo()]);
    e.digita('blue'); await e.salvaEChiudi();
    dice('«Salva e chiudi»: il file resta aperto e il testo nella casella resta', ['z.txt •', 'cat|red', 'blue'], [e.titolo(), e.tag(), e.casella()]);
    await app.finisci();
    dice('z.png: ricordo e disco d\'accordo', ['cat, dog,', true], [app.disco.get('z.txt'), app.dAccordo('Z')]);
}

console.log('\n--- la frase nelle nove lingue: la barra, da li\', non si vede ---');
{
    const BARRA = { it: 'barra', en: 'progress', fr: 'barre', es: 'barra', de: 'balken', zh: '进度条', ja: 'バー', pt: 'barra', ru: 'индикатор' };
    for (const [l, parola] of Object.entries(BARRA)) {
        const frase = lingue[l].saveWaitForWrite;
        dice(l + ': presente, e non nomina la barra di avanzamento', [true, false], [typeof frase === 'string' && frase.trim().length > 0, String(frase).toLowerCase().includes(parola)]);
    }
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const app = await nuovaApp();
    await app.metti('A', ['cat', 'dog', 'red']); await app.salvaSingola('A');
    dice('senza una scrittura in corso il visualizzatore salva subito', ['cat, dog, red,', false, 0], [app.disco.get('a.txt'), app.daSalvare('A'), app.domande]);
    const e = E.editor({ scritturaInCorso: () => false }), f = E.file('x.txt', 'cat,');
    await e.apri(f); e.aggiungi('red'); await e.premi('tagEditorSave');
    dice('...e l\'editor pure', ['cat, red,', 'x.txt'], [f.testo, e.titolo()]);
}
{
    const app = await nuovaApp();
    await app.avvia(); await app.metti('A', ['cat', 'dog', 'red']); await app.finisci();
    dice('un tag aggiunto durante la scrittura, senza salvarlo da solo, resta da salvare', [true, true], [app.dAccordo('A'), app.daSalvare('A')]);
}
dice('App.tsx passa la scrittura in corso al visualizzatore e all\'editor', [2, 2], ['scritturaInCorso={scritturaInCorso}', 'iniziaScrittura={iniziaScritturaSingola}'].map(x => sorgenteApp.split(x).length - 1));

// ITALIANO: una foto sola, a.png con «dog» da salvare, sciolta (percorso vero e coda unica, come in main.cjs) o di una
//           cartella. La scrittura e le riletture si fermano dove dice la prova; niente tempi veri.
// ENGLISH: one photo, a.png with "dog" to save, loose (real path and a single queue, as in main.cjs) or of a folder. The
//          write and the re-reads stop where the test says; no real times.
const lenta = async (sciolta) => {
    const disco = new Map([['a.txt', 'cat,'], ['b.txt', 'cat,']]), fermi = [];
    const p = { disco, ferma: '', guasto: false, domande: 0, risposta: false };
    // ITALIANO: `ferma` = 'scrive' o 'letto' (la rilettura ha gia' in mano il testo): si aspetta sblocca().
    // ENGLISH: `ferma` = 'scrive' or 'letto' (the re-read already holds the text): it waits for sblocca().
    const passo = (cosa) => (p.ferma === cosa ? new Promise(ok => fermi.push(ok)) : null);
    p.sblocca = () => { p.ferma = ''; fermi.splice(0).forEach(ok => ok()); };
    let coda = Promise.resolve();
    const inCoda = (f) => { const r = coda.then(f, f); coda = r.then(() => { }, () => { }); return r; };
    const scrivi = async (n, testo) => { await passo('scrive'); if (p.guasto) throw new Error('disco'); disco.set(n, testo); };
    const api = {
        getPathForFile: (f) => 'C:\\foto\\' + f.name,
        readSidecarTags: (ps) => inCoda(async () => { const r = ps.map(x => nomeTxt(x.split('\\').pop())).map(n => ({ name: n, dir: 'C:\\foto', content: disco.get(n) })); await passo('letto'); return r; }),
        writeSidecarTags: (voci) => inCoda(async () => { for (const v of voci) await scrivi(nomeTxt(v.imagePath.split('\\').pop()), v.content); return { ok: true, written: voci.length, failed: 0, results: voci.map(() => true) }; }),
    };
    const ds = { name: 'ds', isSameEntry: async (a) => a === ds };
    ds.getFileHandle = async (n) => {
        if (n.endsWith('.txt') && !disco.has(n)) throw new DOMException('not found', 'NotFoundError');
        return { name: n, isSameEntry: async (o) => o.name === n, getFile: async () => { const f = new File([disco.get(n) || ''], n); await passo('letto'); return f; },
            createWritable: async () => { let s = ''; return { write: async (x) => { s += x; }, close: () => scrivi(n, s), abort: async () => { } }; } };
    };
    const finestra = sciolta ? { electronAPI: api } : {};
    const app = creaApp(['a.png', 'b.png'].map(n => ({ id: n, file: { name: n }, thumb: 'x', tags: ['cat'], originalTags: ['cat'], isTrashed: false, dirHandle: sciolta ? null : ds, width: 1, height: 1 })), { finestra });
    app.importa(); await app.attendi();
    app.modifica(x => x.map(i => ({ ...i, tags: ['cat', 'dog'] }))); await app.attendi();
    app.notifiche.length = 0;
    p.app = app; p.ds = ds;
    p.scrive = (...a) => { const v = app.eventi.filter(e => e[0] === 'salvando').pop(); app.refs.isSavingRef.current = !!(v && v[1]); const f = app.render().scritturaInCorso; return f ? f(...a) : app.refs.isSavingRef.current; };
    p.inizia = (...a) => { const f = app.render().iniziaScritturaSingola; return f ? f(...a) : () => { }; };
    p.clic = (id = 'a.png') => { const f = app.fotoCon(id); return singola((x) => [...x].sort(), f.tags, f, f.dirHandle, (...a) => app.render().updateOriginalTags(...a), { chime() { } }, (m, tipo) => app.notifiche.push([m, tipo]), t, finestra,
        { error() { } }, nomeTxt, nomeTxt, (l) => app.render().confermaSovrascrittura(l), p.scrive, p.inizia)(); };
    p.salva = () => app.render().handleSaveChanges();
    // ITALIANO: lascia girare tutto; una domanda si conta e riceve `risposta`.  ENGLISH: lets everything run; a question is counted and gets `risposta`.
    p.gira = async () => { for (let i = 0; i < 12; i++) { await app.attendi(); const d = app.stato.confirmDialog; if (d && d.isOpen) { p.domande++; p.risposta ? d.onConfirm() : d.onCancel(); } } };
    p.avvisi = () => app.notifiche.map(([m]) => m);
    // ITALIANO: finito tutto non deve restare nessun .txt segnato, o «Salva Modifiche» aspetterebbe per sempre.
    // ENGLISH: once all is done no .txt may stay marked, or "Save Changes" would wait forever.
    p.segnati = () => app.refs.scrittureSingoleRef.current;
    p.stato = () => [app.fotoCon('a.png').tags.join(), app.fotoCon('a.png').originalTags.join(), disco.get('a.txt')];
    return p;
};
const SALVATA = ['cat,dog', 'cat,dog', 'cat, dog,'];

for (const sciolta of [true, false]) {
    const chi = sciolta ? 'foto sciolta' : 'foto di una cartella';
    // ITALIANO: `secondo` parte mentre il primo scrive, o mentre rilegge; la sua rilettura (se c'e') finisce dopo.
    // ENGLISH: `secondo` starts while the first one writes, or while it re-reads; its own re-read (if any) ends later.
    for (const [come, secondo] of [['un secondo clic', (p) => p.clic()], ['«Salva Modifiche»', (p) => p.salva()]]) {
        for (const quando of ['scrive', 'letto']) {
            console.log(`\n--- ${chi}: ${come} mentre «Salva file .txt» ${quando === 'scrive' ? 'scrive' : 'rilegge'} ---`);
            const p = await lenta(sciolta);
            p.ferma = quando;
            const primo = p.clic(); await p.gira();
            const altro = secondo(p); await p.gira();
            dice('compare subito l\'avviso di riprovare', [t.saveWaitForWrite], p.avvisi());
            p.sblocca(); await p.gira();
            const esitoAltro = await altro; await primo; await p.gira();
            dice('nessuna domanda, un solo «salvato», file e ricordo giusti', [0, [t.saveWaitForWrite, t.successSaveSingle], SALVATA], [p.domande, p.avvisi(), p.stato()]);
            if (come !== 'un secondo clic') dice('...«Salva Modifiche» torna falso: «Salva e chiudi» non chiude', false, esitoAltro);
            p.app.notifiche.length = 0;
            dice('...e finita la scrittura «Salva Modifiche» salva il resto senza domande', [true, 'cat, dog,', 0], [(await Promise.all([p.salva(), p.gira()]))[0], p.disco.get('b.txt'), p.domande]);
        }
    }
    {
        console.log(`\n--- ${chi}: gli altri casi ---`);
        const p = await lenta(sciolta);
        p.ferma = 'scrive';
        const primo = p.clic(); await p.gira();
        const altra = p.clic('b.png'); await p.gira();
        dice('un\'altra foto si puo\' salvare intanto: nessun avviso', [], p.avvisi());
        p.sblocca(); await p.gira(); await primo; await altra; await p.gira();
        dice('...e si salvano tutte e due', [0, 'cat, dog,', 'cat, dog,', 'cat,dog'], [p.domande, p.disco.get('a.txt'), p.disco.get('b.txt'), p.app.fotoCon('b.png').originalTags.join()]);
    }
    {
        const p = await lenta(sciolta);
        p.guasto = true; await Promise.all([p.clic(), p.gira()]);
        dice('scrittura fallita: errore, la foto resta da salvare', [[t.errorSaveGen], 'cat,'], [p.avvisi(), p.disco.get('a.txt')]);
        p.guasto = false; await p.gira(); await Promise.all([p.clic(), p.gira()]);
        dice('...e un nuovo clic salva', [SALVATA, []], [p.stato(), p.segnati()]);
    }
    {
        const p = await lenta(sciolta);
        p.disco.set('a.txt', 'altro,');
        await Promise.all([p.clic(), p.gira()]);
        dice('.txt cambiato davvero da fuori: la domanda esce, con un no il file resta', [1, 'altro,', [t.saveTxtChangedOne.replace('{names}', 'a.png')]], [p.domande, p.disco.get('a.txt'), p.avvisi()]);
        p.risposta = true; await Promise.all([p.clic(), p.gira()]);
        dice('...e riprovando con un si\' si scrive', [2, SALVATA, []], [p.domande, p.stato(), p.segnati()]);
    }
}
{
    console.log('\n--- l\'editor dei file di tag: due Salva, e Salva seguito da «Salva Modifiche» ---');
    const p = await lenta(false);
    const e = E.editor({ scritturaInCorso: p.scrive, iniziaScrittura: p.inizia, onFileSaved: (n, tags, h) => p.app.render().handleTagEditorSaved(n, tags, h) });
    await e.apri(await p.ds.getFileHandle('a.txt'));
    e.aggiungi('red');
    p.ferma = 'scrive'; await e.premi('tagEditorSave'); await p.gira();
    p.ferma = 'scrive'; await e.premi('tagEditorSave'); await p.gira();
    dice('il secondo Salva dice di riprovare', [['saveWaitForWrite', 'info']], e.avvisi);
    const salva = p.salva(); await p.gira();
    dice('...e «Salva Modifiche» pure', [[t.saveWaitForWrite], false], [p.avvisi(), await Promise.race([salva, Promise.resolve(null).then(() => p.gira()).then(() => 'ferma')])]);
    p.sblocca(); await p.gira();
    dice('finita la scrittura: nessuna domanda, file giusto, la foto lo segue con «dog» da salvare', [false, 0, 'cat, red,', 'cat,red', 'a.txt'],
        [e.chiede('saveOverwriteMsg'), p.domande, p.disco.get('a.txt'), p.app.fotoCon('a.png').originalTags.join(), e.titolo()]);
    e.aggiungi('blue'); await e.premi('tagEditorSave'); await p.gira();
    dice('...e il Salva dopo scrive', ['cat, red, blue,', 'a.txt'], [p.disco.get('a.txt'), e.titolo()]);
}
{
    const p = await lenta(false);
    const e = E.editor({ scritturaInCorso: p.scrive, iniziaScrittura: p.inizia });
    await e.apri(await p.ds.getFileHandle('a.txt'));
    p.ferma = 'letto'; e.aggiungi('red'); await e.premi('tagEditorSave'); await e.premi('tagEditorSave'); await p.gira();
    p.sblocca(); await p.gira();
    dice('due Salva mentre il primo rilegge: un avviso, un salvataggio, nessuna domanda', [['saveWaitForWrite', 'tagEditorSaved: a.txt'], 'cat, red,', 'a.txt'], [e.avvisi.map(([m]) => m), p.disco.get('a.txt'), e.titolo()]);
    // ITALIANO: a.txt cambiato da fuori: la domanda dell'editor esce ancora, e mentre aspetta non c'e' niente di segnato.
    // ENGLISH: a.txt changed from outside: the editor's question still comes up, and nothing is marked while it waits.
    p.disco.set('a.txt', 'altro,'); e.aggiungi('hat'); await e.premi('tagEditorSave'); await p.gira();
    const DOMANDA = 'saveTxtChangedTitle';
    dice('.txt cambiato davvero da fuori: l\'editor lo chiede', [true, [], 'altro,'], [e.chiede(DOMANDA), p.segnati(), p.disco.get('a.txt')]);
    await e.premi('cancel'); await p.gira();
    dice('...con un no il file resta', ['altro,', [], 'a.txt •'], [p.disco.get('a.txt'), p.segnati(), e.titolo()]);
    await e.premi('tagEditorSave'); await p.gira(); await e.premi(DOMANDA); await p.gira();
    dice('...e con un si\' si scrive', ['cat, red, hat,', [], 'a.txt'], [p.disco.get('a.txt'), p.segnati(), e.titolo()]);
    // ITALIANO: «Salva come» segna il file scelto finche' non e' scritto.  ENGLISH: "Save as" marks the picked file until it is written.
    p.ferma = 'scrive'; await e.salvaCome(await p.ds.getFileHandle('b.txt')); await p.gira();
    dice('«Salva come» su b.txt: finche\' scrive «Salva Modifiche» aspetta', [['b.txt'], false], [p.segnati(), await p.salva()]);
    p.sblocca(); await p.gira();
    dice('...poi non resta niente di segnato', [[], 'cat, hat, red,'], [p.segnati(), p.disco.get('b.txt').split(',').map(x => x.trim()).filter(Boolean).sort().join(', ') + ',']);
}

process.exit(esito());

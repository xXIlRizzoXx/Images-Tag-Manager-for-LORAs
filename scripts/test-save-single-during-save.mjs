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
    'buildTagFileName', 'sidecarTagFileName', 'confermaSovrascrittura', 'scritturaInCorso', js + '\nreturn handleSaveSingleTxt;');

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
    app.scrive = () => { const v = app.eventi.filter(e => e[0] === 'salvando').pop(); return !!(v && v[1]); };
    // ITALIANO: «Salva file .txt» del visualizzatore; un'eventuale domanda si annota e si risponde «Sovrascrivi».
    // ENGLISH: the viewer's "Save .txt file"; a question, if any, is recorded and answered "Overwrite".
    app.domande = 0;
    app.salvaSingola = async (id) => {
        const f = app.fotoCon(id);
        const fn = singola((x) => [...x].sort(), f.tags, f, ds, (...a) => app.render().updateOriginalTags(...a), { chime() { } }, (m, tipo) => app.notifiche.push([m, tipo]), t, {},
            { error() { } }, nomeTxt, nomeTxt, (l) => app.render().confermaSovrascrittura(l), app.scrive);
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
dice('App.tsx passa la scrittura in corso al visualizzatore e all\'editor', 2, sorgenteApp.split('scritturaInCorso={() => isSavingRef.current}').length - 1);

process.exit(esito());

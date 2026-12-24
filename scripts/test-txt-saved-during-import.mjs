/* ITALIANO: PROVA DI UN .txt SALVATO DAL PROGRAMMA MENTRE UNA CARTELLA SI STA IMPORTANDO
   L'import legge subito tutti i .txt, poi fa le miniature (con tante foto dura) e solo alla fine mette le
   foto in galleria. Un .txt scritto nel frattempo dal programma stesso (l'editor dei file di tag, «Salva
   Modifiche» su a.png con a.jpg in arrivo, il Salva del visualizzatore) non arrivava alla foto: entrava con
   i tag vecchi, «salvata», senza nessun avviso. Ora l'import rilegge quei .txt prima di creare le foto.
   Si eseguono i testi VERI di src/App.tsx (import-harness.mjs per l'import), con una cartella finta.
   Uso:  node scripts/test-txt-saved-during-import.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF A .txt SAVED BY THE PROGRAM WHILE A FOLDER IS BEING IMPORTED
   The import reads every .txt at once, then makes the thumbnails (long with many photos) and only at the
   end puts the photos in the gallery. A .txt written meanwhile by the program itself (the tag file editor,
   "Save Changes" on a.png with a.jpg on its way in, the viewer's Save) did not reach the photo: it came in
   with the old tags, "saved", with no notice. Now the import reads those .txt files again before making the
   photos. The REAL text of src/App.tsx is run (import-harness.mjs for the import), with a fake folder.
   Usage:  node scripts/test-txt-saved-during-import.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';
import { creaApp, t } from './import-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const S = await carica('src/utils/sidecarTags.ts'), P = await carica('src/utils/pathUtils.ts'), H = await carica('src/utils/historyUtils.ts');
const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
const ritaglia = (nome, chiusura = /\r?\n    \};\r?\n/g) => {
    const i = sorgente.indexOf(`    const ${nome} = `); chiusura.lastIndex = i;
    const fine = i < 0 ? null : chiusura.exec(sorgente);
    if (!fine) { console.log(`NO  ${nome} non trovato in src/App.tsx`); process.exit(1); }
    return sorgente.slice(i, fine.index + fine[0].length);
};
const codice = (await esbuild.transform([...['getOrderedTagString', 'fuoriGalleria', 'seguiFuoriGalleria', 'handleTagEditorSaved', 'gemelliDelTxt', 'confermaSovrascrittura', 'performSave', 'handleSaveChanges'].map(n => ritaglia(n)),
    ritaglia('updateOriginalTags', /\r?\n/g)].join('\n'), { loader: 'ts' })).code;
const nulla = () => { }, attendi = (ms = 5) => new Promise(ok => setTimeout(ok, ms));
const byte = (x) => (typeof x === 'string' ? new TextEncoder().encode(x) : x);

/* ITALIANO: cartelle finte: `disco` va da percorso a testo (o byte); `foto` = quelle da importare, `aperte` = quelle gia'
   in galleria, tutte come [percorso, tag, ricordo]. `sciolte` = senza cartella («Carica immagini»). L'import si
   ferma alle miniature finche' non si chiama `via()`.
   ENGLISH: fake folders: `disco` goes from path to text (or bytes); `foto` = those to import, `aperte` = those already in
   the gallery, all as [path, tags, record]. `sciolte` = no folder ("Load images"). The import stops at the
   thumbnails until `via()` is called. */
const scena = async ({ disco, foto, aperte = [], sciolte = false, trigger = [] }) => {
    const m = new Map(Object.entries(disco)), dirs = new Map(), k = (p) => p.toLowerCase();
    const dirDi = (p) => p.slice(0, p.lastIndexOf('\\')), nomeDi = (p) => p.slice(p.lastIndexOf('\\') + 1);
    const s = { m, letture: [], allaLettura: nulla };
    const vero = (p) => [...m.keys()].find(x => k(x) === k(p));
    const maniglia = (p) => ({
        p, name: nomeDi(p), isSameEntry: async (o) => Boolean(o) && k(o.p) === k(p),
        getFile: async () => { if (!vero(p)) throw new DOMException('x', 'NotFoundError'); s.letture.push(p); const c = m.get(vero(p)); await s.allaLettura(p); return { name: nomeDi(p), size: 3, arrayBuffer: async () => { if (c === false) throw new Error('bloccato'); return byte(c).slice().buffer; } }; },
        createWritable: async () => { let x = ''; return { write: async (y) => { x += y; }, close: async () => { m.set(vero(p) || p, x); }, abort: nulla }; },
    });
    const cartella = (d) => {
        if (!dirs.has(d)) { const c = { name: nomeDi(d), kind: 'directory', isSameEntry: async (o) => o === c, getFileHandle: async (n, o) => { if (/\.txt$/i.test(n) && !vero(d + '\\' + n) && !(o && o.create)) throw new DOMException('x', 'NotFoundError'); return maniglia(d + '\\' + n); } }; dirs.set(d, c); }
        return dirs.get(d);
    };
    let apri; const cancello = new Promise(ok => { apri = ok; }); let ferme = 0;
    const file = (p) => ({ name: nomeDi(p), size: 3, lastModified: 1, percorso: p });
    const app = creaApp({ trigger, miniatura: async () => { ferme++; await cancello; },
        iniziali: aperte.map(([p, tags, ricordo]) => ({ id: 'v-' + p, file: file(p), filePath: p, thumb: '', tags, originalTags: ricordo, isTrashed: false, dirHandle: sciolte ? null : cartella(dirDi(p)), lottoImport: 'L0', cartellaImport: '' })) });
    const api = app.finestra.electronAPI;
    api.readSidecarTags = async (percorsi) => percorsi.map(p => p.replace(/\.[^.]+$/, '') + '.txt').filter(vero).map(p => { s.letture.push(p); return { name: nomeDi(p), dir: dirDi(p), content: m.get(vero(p)) }; });
    api.writeSidecarTags = async (voci) => ({ ok: true, results: voci.map(v => { const p = v.imagePath.replace(/\.[^.]+$/, '') + '.txt'; m.set(vero(p) || p, v.content); return true; }) });
    // ITALIANO: come il programma: i .txt accanto alle foto, letti all'inizio.  ENGLISH: as the program does: the .txt files next to the photos, read at the start.
    const imgFiles = foto.map(file), folderOf = new Map(imgFiles.map(f => [f, sciolte ? dirDi(f.percorso) : cartella(dirDi(f.percorso))]));
    const txtFiles = [...new Set(foto.map(p => p.replace(/\.[^.]+$/, '') + '.txt').map(vero).filter(Boolean))].map(p => ({ name: nomeDi(p), size: 3, lastModified: 1, percorso: p, arrayBuffer: async () => byte(m.get(p)).slice().buffer }));
    txtFiles.forEach(f => folderOf.set(f, sciolte ? dirDi(f.percorso) : cartella(dirDi(f.percorso))));
    s.avvisi = [];
    const render = () => {
        const r = app.refs, amb = { images: app.images, imagesRef: r.imagesRef, importInCorsoRef: r.importInCorsoRef, globalTriggers: trigger, globalTriggersRef: { current: trigger }, t, window: app.finestra, document: {}, URL, Blob, console: { log: nulla, warn: nulla, error: nulla },
            cronologiaRef: { current: { passi: [app.images], indice: 0 } }, triggerHistoryRef: { current: [trigger] }, discoNotoRef: { current: new Map() }, tagDelleTriggerRef: r.tagDelleTriggerRef, isUndoRedoAction: r.isUndoRedoAction,
            ...H, ...S, ...P, TXT_MAX_BYTES: 1 << 20, setHistory: nulla, salvaTxtRef: { current: { attivo: false, finiti: 0 } }, salvataggioSingoloInCorso: () => false,
            setImages: (f) => { r.isUndoRedoAction.current = false; app.images = f(app.images); r.imagesRef.current = app.images; }, setIsSaving: nulla, setImportProgress: nulla, showNotification: (x) => s.avvisi.push(x), soundManager: { chime: nulla }, avvisoSalvataggioRef: { current: '' },
            salvataggioInCartellaRef: { current: { attivo: false, chiudi: null } }, chiusuraInScritturaRef: { current: false }, domandaSovrascritturaRef: { current: null }, confirmDialogRef: { current: { isOpen: false } }, setConfirmDialog: (x) => { s.avvisi.push('DOMANDA ' + x.message); } };
        return new Function(...Object.keys(amb), codice + '\nreturn { handleTagEditorSaved, handleSaveChanges, updateOriginalTags };')(...Object.values(amb));
    };
    const lavoro = app.conferma({ imgFiles, txtFiles, handle: sciolte ? null : cartella(dirDi(foto[0])), folderOf, relPathOf: null, pathOf: new Map(imgFiles.map(f => [f, f.percorso])), cartellaRelOf: null });
    while (!ferme) await attendi();
    s.letture.length = 0;
    return Object.assign(s, { app, render, maniglia, finisci: async () => { apri(); await lavoro; },
        // ITALIANO: l'editor dei file di tag: scrive il file, poi avvisa App.  ENGLISH: the tag file editor: it writes the file, then tells App.
        editor: async (p, testo, r = render()) => { m.set(vero(p) || p, testo); await r.handleTagEditorSaved(nomeDi(p), testo.split(',').map(x => x.trim()).filter(Boolean), maniglia(p)); },
        foto: (p) => { const i = app.images.find(x => x.file.percorso === p); return i && [i.tags.join('+'), i.originalTags.join('+'), S.fotoDaSalvare(i, trigger)]; } });
};
const D = 'E:\\ds\\', ALTRA = 'E:\\altra\\';

for (const sciolte of [false, true]) {
    const come = sciolte ? 'foto senza cartella' : 'cartella';
    console.log(`\n--- ${come}: il .txt scritto durante le miniature ---`);
    {
        const s = await scena({ sciolte, disco: { [D + 'a.txt']: 'cat,', [D + 'b.txt']: 'cat,' }, foto: [D + 'a.png', D + 'b.png'] });
        await s.editor(D + 'a.txt', 'cat, dog,'); await s.finisci();
        dice('l\'editor dei file di tag salva a.txt: a.png entra con i tag scritti, salvata', ['cat+dog', 'cat+dog', false], s.foto(D + 'a.png'));
        dice('...b.png resta com\'era, e solo a.txt si rilegge', [['cat', 'cat', false], [D + 'a.txt']], [s.foto(D + 'b.png'), [...new Set(s.letture)]]);
    }
    {
        const s = await scena({ sciolte, disco: { [D + 'a.txt']: 'cat,' }, foto: [D + 'a.jpg'], aperte: [[D + 'a.png', ['cat', 'dog'], ['cat']]] });
        await s.render().handleSaveChanges(); await s.finisci();
        dice('«Salva Modifiche» su a.png: a.jpg in arrivo entra con «dog»', ['cat, dog,', ['cat+dog', 'cat+dog', false]], [s.m.get(D + 'a.txt'), s.foto(D + 'a.jpg')]);
    }
}
{
    const s = await scena({ disco: { [D + 'a.txt']: 'cat,' }, foto: [D + 'a.jpg'], aperte: [[D + 'a.png', ['cat', 'dog'], ['cat']]] });
    s.m.set(D + 'a.txt', 'cat, dog,'); await s.render().updateOriginalTags('v-' + D + 'a.png', ['cat', 'dog']); await s.finisci();
    dice('il Salva del visualizzatore su a.png: lo stesso', ['cat+dog', 'cat+dog', false], s.foto(D + 'a.jpg'));
    const c = await scena({ disco: {}, foto: [D + 'a.jpg'], aperte: [[D + 'a.png', ['dog'], []]] });
    await c.render().handleSaveChanges(); await c.finisci();
    dice('a.txt CREATO durante l\'import: a.jpg lo prende', ['dog', 'dog', false], c.foto(D + 'a.jpg'));
    const g = await scena({ trigger: ['ohwx'], disco: { [D + 'a.txt']: 'cat,' }, foto: [D + 'a.png'] });
    await g.editor(D + 'a.txt', 'cat, dog,'); await g.finisci();
    dice('con una trigger attiva: resta davanti, e la foto e\' da salvare', ['ohwx+cat+dog', 'cat+dog', true], g.foto(D + 'a.png'));
    const x = await scena({ disco: { [D + 'img.txt']: 'cat,' }, foto: [D + 'IMG.PNG'] });
    await x.editor(D + 'img.txt', 'cat, dog,'); await x.finisci();
    dice('maiuscole diverse (IMG.PNG e img.txt)', ['cat+dog', 'cat+dog', false], x.foto(D + 'IMG.PNG'));
    const n = await scena({ disco: { [D + 'a.txt']: new Uint8Array([0x63, 0xE8, 0x2C]) }, foto: [D + 'a.png'] });
    await n.editor(D + 'a.txt', 'cat, dog,'); await n.finisci();
    dice('un .txt illeggibile all\'inizio e riscritto dal programma: letto, e l\'avviso non lo da\' piu\' per saltato', ['cat+dog', 'cat+dog', false, t.successImport.replace('{n}', '1')], [...n.foto(D + 'a.png'), n.app.ultimo()[0]]);
}

console.log('\n--- le due attese che si incrociano ---');
{
    const s = await scena({ disco: { [D + 'a.txt']: 'cat,' }, foto: [D + 'a.png'] });
    await s.editor(D + 'a.txt', 'cat, dog,');
    // ITALIANO: un secondo Salva arriva mentre l'import sta rileggendo a.txt.  ENGLISH: a second Save comes while the import is reading a.txt again.
    s.allaLettura = async () => { s.allaLettura = nulla; await s.editor(D + 'a.txt', 'cat, dog, hat,'); };
    await s.finisci();
    dice('scritto di nuovo durante la rilettura: vale l\'ultimo', ['cat+dog+hat', 'cat+dog+hat', false], s.foto(D + 'a.png'));
    const f = await scena({ disco: { [D + 'a.txt']: 'cat,' }, foto: [D + 'a.png'] });
    // ITALIANO: Salva premuto durante l'import (le funzioni di quel disegno), scrittura lenta finita dopo.
    // ENGLISH: Save pressed during the import (that render's functions), slow write ended afterwards.
    const alClic = f.render(); await f.finisci(); await f.editor(D + 'a.txt', 'cat, dog,', alClic);
    dice('l\'import finisce mentre l\'editor scrive: la foto appena entrata si allinea', ['cat+dog', 'cat+dog', false], f.foto(D + 'a.png'));
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const s = await scena({ disco: { [D + 'a.txt']: 'cat,', [ALTRA + 'a.txt']: 'bird,' }, foto: [ALTRA + 'a.png'], aperte: [[D + 'a.png', ['cat', 'dog'], ['cat']]] });
    await s.render().handleSaveChanges(); await s.finisci();
    dice('una foto con lo stesso nome in un\'altra cartella tiene i suoi tag', ['bird', 'bird', false], s.foto(ALTRA + 'a.png'));
    const r = await scena({ disco: { [D + 'a.txt']: 'cat,' }, foto: [D + 'a.png'] });
    await r.finisci();
    dice('nessun Salva durante l\'import: nessuna rilettura', [['cat', 'cat', false], []], [r.foto(D + 'a.png'), r.letture]);
    await r.editor(D + 'a.txt', 'cat, dog,');
    dice('scritto a import finito: come prima', ['cat+dog', 'cat+dog', false], r.foto(D + 'a.png'));
    const b = await scena({ disco: { [D + 'a.txt']: 'cat,' }, foto: [D + 'a.png'] });
    await b.editor(D + 'a.txt', 'cat, dog,'); b.m.set(D + 'a.txt', false); await b.finisci();
    dice('.txt che non si rilegge: la foto entra lo stesso, con i tag letti prima', ['cat', 'cat', false], b.foto(D + 'a.png'));
    const c = await scena({ disco: { [D + 'a.txt']: 'cat,' }, foto: [D + 'a.png'] });
    await c.editor(D + 'a.txt', 'cat, dog,'); c.app.refs.progettoGenRef.current++; await c.finisci();
    dice('progetto chiuso durante l\'import: nessuna foto entra', 0, c.app.images.length);
}

process.exit(esito());

/* ITALIANO: BANCO DI PROVA DELLA COPIA DI SICUREZZA FRA PIU' SESSIONI (crolli di fila)
   Sopra il banco di "Importa" (import-harness.mjs: confermaImport e processImportData VERI) mette la copia
   di sicurezza vera (scriviBackupSubito, recuperoDellImport): si aprono cartelle o foto sciolte, si cambiano
   i tag, si chiudono foto con la X, e crollo() ricomincia con un programma vuoto e la stessa copia.
   I lotti di ogni sessione hanno nomi diversi, come gli id casuali del programma: con nomi uguali due
   sessioni si confonderebbero e una prova passerebbe per sbaglio.
   Non e' una prova: run-tests.mjs lancia solo i file test-*.mjs.

   ENGLISH: TEST BENCH FOR THE CRASH BACKUP ACROSS SEVERAL SESSIONS (crashes in a row)
   On top of the "Import" bench (import-harness.mjs: the REAL confermaImport and processImportData) it puts
   the real crash backup (scriviBackupSubito, recuperoDellImport): folders or loose photos are opened, tags
   changed, photos closed with the X, and crollo() starts again with an empty program and the same backup.
   Each session's batches have different names, like the program's random ids: with equal names two sessions
   would be mixed up and a test would pass by mistake.
   Not a test: run-tests.mjs only runs test-*.mjs files. */

import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaApp } from './import-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const B = await carica('src/utils/tagBackup.ts');
const C = await carica('src/utils/closeGuard.ts');
const BS = '\\';

const file = (percorso) => ({ name: percorso.slice(percorso.lastIndexOf('/') + 1), percorso: 'E:' + BS + percorso.replace(/\//g, BS), size: 10, lastModified: 1000 });
// ITALIANO: i dati di «Carica cartella» su `scelta` ('ds' o 'ds/10_b') fra i file di `disco`.
// ENGLISH: the data of "Load folder" on `scelta` ('ds' or 'ds/10_b') among the files of `disco`.
export const cartella = (scelta, disco) => {
    const maniglie = new Map();
    const maniglia = (d) => {
        if (!maniglie.has(d)) maniglie.set(d, { disco: d, name: d.split('/').pop(), getFileHandle() { }, isSameEntry: async (o) => Boolean(o) && o.disco === d });
        return maniglie.get(d);
    };
    const d = { imgFiles: [], txtFiles: [], handle: maniglia(scelta), folderOf: new Map(), relPathOf: new Map(), pathOf: new Map(), cartellaRelOf: null };
    for (const p of disco) {
        const dir = p.slice(0, p.lastIndexOf('/'));
        if (dir !== scelta && !dir.startsWith(scelta + '/')) continue;
        const f = file(p);
        d.imgFiles.push(f); d.folderOf.set(f, maniglia(dir)); d.pathOf.set(f, f.percorso);
        d.relPathOf.set(f, scelta.split('/').pop() + dir.slice(scelta.length));
    }
    return d;
};
// ITALIANO: la stessa cartella presa dalla rete: il programma non ne conosce i percorsi (nome vero in `finto`).
// ENGLISH: the same folder taken from the network: the program does not know its paths (real name in `finto`).
export const cartellaDiRete = (scelta, disco) => {
    const d = cartella(scelta, disco);
    for (const f of d.imgFiles) { f.finto = f.percorso; f.percorso = ''; }
    return { ...d, pathOf: new Map() };
};
// ITALIANO: i dati di «Carica immagini» (o del trascinamento) con questi file: nessuna cartella scelta.
// ENGLISH: the data of "Load images" (or drag and drop) with these files: no picked folder.
export const sciolte = (percorsi) => {
    const imgFiles = percorsi.map(file);
    return { imgFiles, txtFiles: [], handle: null, folderOf: new Map(imgFiles.map(f => [f, f.percorso.slice(0, f.percorso.lastIndexOf(BS))])), relPathOf: null, pathOf: null, cartellaRelOf: null };
};

export const creaSessioni = () => {
    let copia = null, sessione = 0;
    const s = { app: null, chiuse: new Map(), lotti: new Set() };
    const chi = (img) => (img.file.percorso || img.file.finto).slice(3).split(BS).join('/');
    const metti = (lista) => { s.app.images = lista; s.app.refs.imagesRef.current = lista; };
    s.scrivi = () => C.scriviBackupSubito(s.app.memoria, s.app.images, s.chiuse.values(), '', [], s.lotti);
    // ITALIANO: il programma crolla e riparte: resta solo la copia di sicurezza.
    // ENGLISH: the program crashes and starts again: only the crash backup is left.
    s.crollo = () => {
        copia = s.app ? s.app.backup() : null;
        if (copia) for (const campo of ['lotto', 'da']) copia = copia.split(`"${campo}":"lotto`).join(`"${campo}":"sessione${sessione}-`);
        sessione++;
        s.app = creaApp({ backup: copia }); s.chiuse = s.app.refs.fotoChiuseRef.current; s.lotti = s.app.refs.lottiSessioneRef.current;
    };
    // ITALIANO: apre `d` e preme «Importa» finche' il riepilogo non resta chiuso; torna le foto annunciate da
    //           ogni riepilogo (null = nessuna casella). Il primo e' calcolato come calculateImportSummary.
    // ENGLISH: opens `d` and presses "Import" until the summary stays closed; returns the photos each summary
    //          announced (null = no checkbox). The first one is computed like calculateImportSummary.
    s.apri = async (d, recupera = true) => {
        const chiave = s.app.render(d).makeBackupKeyer, chiaveDi = chiave(d.folderOf, d.relPathOf), fogliaDi = chiave(d.folderOf, null);
        // ITALIANO: senza le foto che sono nel cestino del programma.  ENGLISH: without the photos in the program's trash.
        const nelCestino = new Set(s.app.images.filter(i => i.isTrashed).map(i => i.file.percorso).filter(Boolean));
        let riepilogo = { recupero: B.recuperoDellImport(s.app.backup(), d.handle, d.imgFiles, d.imgFiles.filter(f => !nelCestino.has(f.percorso)).flatMap(f => [chiaveDi(f), fogliaDi(f)]), new Set(s.app.images.map(i => i.lottoImport))) };
        const annunciate = [];
        for (let i = 0; i < 5; i++) {
            annunciate.push(riepilogo.recupero ? riepilogo.recupero.n : null);
            s.app.riepilogoRiaperto = null;
            await s.app.render(d, riepilogo).confermaImport(recupera);
            if (!s.app.riepilogoRiaperto) break;
            riepilogo = s.app.riepilogoRiaperto.summary;
        }
        s.scrivi();
        return annunciate;
    };
    // ITALIANO: come apri, ma il progetto si chiude appena l'import e' partito (durante le miniature).
    // ENGLISH: as apri, but the project closes as soon as the import has started (during the thumbnails).
    s.apriInterrotto = async (d, recupera = true) => {
        const guarda = setInterval(() => { if (s.app.refs.importAttiviRef.current > 0) { clearInterval(guarda); s.app.refs.progettoGenRef.current++; } }, 5);
        try { return await s.apri(d, recupera); } finally { clearInterval(guarda); }
    };
    s.tagga = (percorsi, ...tag) => { metti(s.app.images.map(i => (percorsi.includes(chi(i)) ? { ...i, tags: [...i.tags, ...tag] } : i))); s.scrivi(); };
    // ITALIANO: «Salva Modifiche» andato bene.  ENGLISH: a successful "Save Changes".
    s.salvate = () => { metti(s.app.images.map(i => ({ ...i, originalTags: [...i.tags] }))); s.scrivi(); };
    // ITALIANO: la X della scheda, come handleCloseImage.  ENGLISH: the card's X, like handleCloseImage.
    s.chiudi = (percorso) => {
        const img = s.app.images.find(i => chi(i) === percorso);
        s.chiuse.set(img.id, { id: img.id, name: img.file.name, lotto: String(img.lottoImport || ''), cartella: String(img.cartellaImport || ''), foto: img });
        metti(s.app.images.filter(i => i !== img)); s.scrivi();
    };
    // ITALIANO: Ctrl+Z sulla X: la foto torna com'era, e resta anche fra le chiuse (come nel programma).
    // ENGLISH: Ctrl+Z on the X: the photo comes back as it was, and stays among the closed ones too (as in the program).
    s.riporta = (percorso) => { metti([...s.app.images, [...s.chiuse.values()].map(c => c.foto).find(i => chi(i) === percorso)]); s.scrivi(); };
    // ITALIANO: nel cestino del programma, o di nuovo in galleria.  ENGLISH: into the program's trash, or back to the gallery.
    s.cestina = (percorso, si = true) => { metti(s.app.images.map(i => (chi(i) === percorso ? { ...i, isTrashed: si } : i))); s.scrivi(); };
    // ITALIANO: i tag di ogni voce della copia, sorgente per sorgente (nome della cartella -> tag).
    // ENGLISH: the tags of every backup entry, source by source (folder name -> tags).
    s.versioni = () => JSON.parse(s.app.backup() || '{"sources":[]}').sources.map(x => [x.signature.split('|')[0], ...Object.values(x.data).map(v => v.tags.join(' '))]).sort();
    s.tag = () => Object.fromEntries(s.app.images.map(i => [chi(i), i.tags.join(' ')]).sort());
    // ITALIANO: le sorgenti della copia: impronta -> le chiavi delle foto, con «/» al posto del separatore.
    // ENGLISH: the backup's sources: fingerprint -> the photos' keys, with "/" in place of the separator.
    s.sorgenti = () => JSON.parse(s.app.backup() || '{"sources":[]}').sources.map(x => [x.signature, Object.keys(x.data).map(k => k.split(B.BACKUP_KEY_SEP).join('/')).sort()]);
    s.crollo();
    return s;
};

/* ITALIANO: PROVA DEL BACKUP ANTI-CRASH CON DUE SERIE APERTE INSIEME CHE HANNO GLI STESSI NOMI
   Foto sciolte 0001.png...0003.png da due cartelle, o due cartelle Kohya «img» con sottocartelle diverse
   (10_anna, 10_bea): l'impronta (nome della cartella, numero, prima e ultima foto) e' la stessa, e il
   backup lasciava fuori tutte e due le serie. Bastava aprire la seconda, senza toccarla, e un secondo dopo
   il backup della prima era cancellato senza un avviso. Le chiavi (cartella + nome) sono diverse e la
   lettura le distingue: si lasciano fuori solo due serie con le stesse chiavi.
   Usa confermaImport e processImportData veri (import-harness.mjs) e la vera scriviBackupSubito.
   Uso:  node scripts/test-backup-two-open-same-names.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE CRASH BACKUP WITH TWO SETS OPEN TOGETHER THAT SHARE THE SAME NAMES
   Loose photos 0001.png...0003.png from two folders, or two Kohya "img" folders with different subfolders
   (10_anna, 10_bea): the fingerprint (folder name, count, first and last photo) is the same, and the backup
   left both sets out. Opening the second one, without touching it, was enough: one second later the first
   one's backup was deleted with no notice. The keys (folder + name) differ and reading tells them apart:
   only two sets with the same keys are left out.
   Uses the real confermaImport and processImportData (import-harness.mjs) and the real scriviBackupSubito.
   Usage:  node scripts/test-backup-two-open-same-names.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';
import { creaApp, cartella } from './import-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const C = await carica('src/utils/closeGuard.ts');
const S = await carica('src/utils/sidecarTags.ts');
const { dice, esito } = creaControlli();

const NOMI = ['0001.png', '0002.png', '0003.png'];
// ITALIANO: foto sciolte (Carica immagini, trascinamento) in Electron: la chiave porta il percorso vero.
// ENGLISH: loose photos (Load images, drag and drop) in Electron: the key carries the real path.
const sciolte = (dir) => {
    const imgFiles = NOMI.map(n => ({ name: n, percorso: dir + '\\' + n, size: 10, lastModified: 1000 }));
    return { imgFiles, txtFiles: [], handle: null, folderOf: new Map(imgFiles.map(f => [f, S.cartellaImmagine(f.percorso)])), relPathOf: null, pathOf: null, cartellaRelOf: null };
};
// ITALIANO: «Carica cartella» su `nome`, con le foto in `sotto` ('' = direttamente dentro).
// ENGLISH: "Load folder" on `nome`, with the photos in `sotto` ('' = directly inside).
const scelta = (disco, nome, sotto) => {
    const h = cartella(disco, nome);
    const dove = sotto ? cartella(disco + '/' + sotto, sotto) : h;
    const imgFiles = NOMI.map(n => ({ name: n, percorso: [disco, nome, sotto, n].filter(Boolean).join('\\'), size: 10, lastModified: 1000 }));
    return { imgFiles, txtFiles: [], handle: h, folderOf: new Map(imgFiles.map(f => [f, dove])), relPathOf: new Map(imgFiles.map(f => [f, sotto ? nome + '/' + sotto : nome])),
        pathOf: new Map(imgFiles.map(f => [f, f.percorso])), cartellaRelOf: new Map(imgFiles.map(f => [f, sotto])) };
};

// ITALIANO: apre la prima serie e la modifica, apre la seconda e la modifica; dopo ogni passo riscrive il
//           backup. Poi il crash: ogni serie riaperta da sola con quel backup.
// ENGLISH: opens the first set and edits it, opens the second and edits it; after each step it rewrites the
//          backup. Then the crash: each set reopened alone with that backup.
const prova = async (prima, seconda) => {
    let v = null;
    const memoria = { getItem: () => v, setItem: (_, x) => { v = String(x); }, removeItem: () => { v = null; } };
    const sessione = new Set(), app = creaApp();
    const scrivi = () => { C.scriviBackupSubito(memoria, app.images, [], '', [], sessione); return v ? JSON.parse(v).sources.map(s => Object.keys(s.data).length) : null; };
    const modifica = (lotto, tag) => { app.images = app.images.map(i => i.lottoImport === lotto ? { ...i, tags: [...i.tags, tag] } : i); app.refs.imagesRef.current = app.images; };
    // ITALIANO: dopo il riavvio i lotti sono altri: nel banco si chiamano sempre lotto1, lotto2.
    // ENGLISH: after the restart the batches are others: in the bench they are always called lotto1, lotto2.
    const riapri = async (d) => { const x = creaApp({ backup: v && v.replace(/"lotto":"lotto/g, '"lotto":"prima') }); await x.conferma(d); return x.images.map(i => i.tags.join()); };
    await app.conferma(prima());
    const uno = app.images[0].lottoImport;
    modifica(uno, 'prima');
    const r = { sola: scrivi() };
    await app.conferma(seconda());
    r.apertaAnche = scrivi();
    r.primaDopoCrash = await riapri(prima());
    modifica(app.images.find(i => i.lottoImport !== uno).lottoImport, 'seconda');
    r.tutteEDue = scrivi();
    r.dopoCrash = [await riapri(prima()), await riapri(seconda())];
    return r;
};
const tre = (tag) => [tag, tag, tag];

for (const [nome, a, b] of [
    ['foto sciolte da due cartelle', () => sciolte('D:\\anna'), () => sciolte('D:\\bea')],
    ['foto sciolte da due sottocartelle con lo stesso nome', () => sciolte('D:\\anna\\foto'), () => sciolte('D:\\bea\\foto')],
    ['due cartelle «img» con 10_anna e 10_bea', () => scelta('D:\\anna', 'img', '10_anna'), () => scelta('D:\\bea', 'img', '10_bea')],
]) {
    console.log('\n--- ' + nome + ' ---');
    const r = await prova(a, b);
    dice('la prima serie modificata e\' nel backup', [3], r.sola);
    dice('aperta anche la seconda, senza toccarla: il backup della prima resta', [3], r.apertaAnche);
    dice('e dopo un crash la prima ritrova le sue modifiche', tre('prima'), r.primaDopoCrash);
    dice('modificate tutte e due: due sorgenti', [3, 3], r.tutteEDue);
    dice('dopo un crash ognuna ritrova le sue, non quelle dell\'altra', [tre('prima'), tre('seconda')], r.dopoCrash);
}

console.log('\n--- quello che NON deve cambiare: serie che alla riapertura non si distinguono ---');
for (const [nome, a, b] of [
    ['due «img» con la stessa sottocartella', () => scelta('D:\\anna', 'img', '10_x'), () => scelta('D:\\bea', 'img', '10_x')],
    // ITALIANO: la riapertura accetta anche la chiave col solo nome della sottocartella (versioni vecchie):
    //           le foto in «ds» dentro «ds» prenderebbero le voci dell'altra «ds».
    // ENGLISH: reopening also accepts the key with the subfolder's name alone (old versions): the photos in
    //          "ds" inside "ds" would take the other "ds"'s entries.
    ['una «ds» con le foto dentro e una con le foto in «ds\\ds»', () => scelta('D:\\anna', 'ds', ''), () => scelta('D:\\bea', 'ds', 'ds')],
]) {
    const r = await prova(a, b);
    dice(nome + ': fuori tutte e due (lato sicuro)', [[3], null, null], [r.sola, r.apertaAnche, r.tutteEDue]);
    dice('  e nessuna riceve i tag dell\'altra', [tre(''), tre('')], r.dopoCrash);
}

process.exit(esito());

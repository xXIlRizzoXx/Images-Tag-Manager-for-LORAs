/* ITALIANO: PROVA DEL .TXT NUOVO CHE RESTA VUOTO QUANDO IL SALVATAGGIO NON ARRIVA IN FONDO
   Con «Carica cartella», getFileHandle({ create: true }) crea SUBITO il .txt da 0 byte e il testo arriva solo con
   close(). Se la scrittura falliva (disco pieno, antivirus) o una seconda X chiudeva il programma in mezzo,
   accanto a una foto che non ne aveva restava un .txt vuoto: Kohya si ferma su quello («caption file is empty»),
   non su uno che manca. Ora il .txt nato in quel momento e rimasto vuoto si toglie, e la seconda X aspetta la
   fine del file in corso (al massimo 3 secondi; una terza X chiude subito). Un .txt che c'era gia' non si tocca.
   Si eseguono i testi VERI di performSave e del gestore beforeunload (src/App.tsx) e di handleSaveSingleTxt
   (src/components/Lightbox.tsx), con una cartella finta che fa come Chromium.
   Uso:  node scripts/test-save-no-new-empty-txt.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE NEW .TXT LEFT EMPTY WHEN THE SAVE DOES NOT GET TO THE END
   With "Load folder", getFileHandle({ create: true }) creates the 0-byte .txt AT ONCE and the text arrives only
   with close(). When the write failed (full disk, antivirus) or a second X closed the program in between, an
   empty .txt was left next to a photo that had none: Kohya stops on that ("caption file is empty"), not on a
   missing one. Now the .txt born at that moment and left empty is removed, and the second X waits for the file
   in progress to end (3 seconds at most; a third X closes at once). A .txt that was already there is not touched.
   The REAL texts of performSave and of the beforeunload handler (src/App.tsx) and of handleSaveSingleTxt
   (src/components/Lightbox.tsx) run, with a fake folder that behaves like Chromium.
   Usage:  node scripts/test-save-no-new-empty-txt.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const carica = async (rel) => {
    const uscita = await esbuild.build({ entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent' });
    return import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));
};
const P = await carica('src/utils/pathUtils.ts');
const t = (await carica('src/constants.ts')).translations.en;
const ritaglia = async (file, intestazione, chiusura = /\r?\n    \};\r?\n/g) => {
    const sorgente = fs.readFileSync(path.join(radice, file), 'utf8');
    const inizio = sorgente.indexOf(intestazione);
    chiusura.lastIndex = Math.max(inizio, 0);
    const fine = inizio < 0 ? null : chiusura.exec(sorgente);
    if (!fine) { console.log('NO  non trovato in ' + file + ': ' + intestazione.trim()); process.exit(1); }
    return (await esbuild.transform(sorgente.slice(inizio, fine.index + fine[0].length), { loader: 'tsx' })).code;
};
const codiceSalva = await ritaglia('src/App.tsx', '    const performSave = async (imagesToSave: any[]');
const codiceX = await ritaglia('src/App.tsx', '        const allaChiusura = (e: BeforeUnloadEvent) => {', /\r?\n        \};\r?\n/g);
const codiceUno = await ritaglia('src/components/Lightbox.tsx', '    const handleSaveSingleTxt = async () => {');
const nulla = () => { };
const muto = { log: nulla, warn: nulla, error: nulla };

// ITALIANO: la cartella finta: create: true crea il file da 0 byte, close() ci mette il testo, remove() lo toglie.
//           `guasto` = { passo: 'createWritable' | 'write' | 'close', file }: li' la scrittura fallisce.
//           `durante(nome)` gira a meta' della scrittura di un file.
// ENGLISH: the fake folder: create: true creates the 0-byte file, close() puts the text in, remove() takes it away.
//          `guasto` = { passo: 'createWritable' | 'write' | 'close', file }: there the write fails.
//          `durante(nome)` runs halfway through a file's write.
const cartella = (presenti, { guasto = null, durante = null } = {}) => {
    const disco = new Map(Object.entries(presenti));
    const c = { name: 'img', disco, tolti: [], annullati: [] };
    const rompi = (passo, nome) => { if (guasto && guasto.passo === passo && guasto.file === nome) throw new DOMException('quota', 'QuotaExceededError'); };
    c.getFileHandle = async (nome, opz) => {
        if (!disco.has(nome)) { if (!(opz && opz.create)) throw new DOMException('not found', 'NotFoundError'); disco.set(nome, ''); }
        return {
            getFile: async () => ({ size: disco.get(nome).length }),
            remove: async () => { c.tolti.push(nome); disco.delete(nome); },
            createWritable: async () => {
                rompi('createWritable', nome);
                let testo = '';
                return { write: async (s) => { rompi('write', nome); testo += s; if (durante) await durante(nome); },
                    close: async () => { rompi('close', nome); disco.set(nome, testo); }, abort: async () => { c.annullati.push(nome); } };
            },
        };
    };
    c.txt = () => Object.fromEntries([...disco].filter(([n]) => n.endsWith('.txt')));
    return c;
};
const foto5 = (c, tags = ['ohwx']) => [1, 2, 3, 4, 5].map(i => ({ id: String(i), file: { name: `f${i}.png` }, tags, originalTags: [], dirHandle: c }));
const png = () => Object.fromEntries([1, 2, 3, 4, 5].map(i => [`f${i}.png`, 'foto']));

// ITALIANO: un ref per ogni nome che finisce in Ref, uguale per performSave e per la X.
// ENGLISH: one ref for every name ending in Ref, the same for performSave and for the X.
const nomiRef = [...new Set((codiceSalva + codiceX).match(/\b\w+Ref\b/g))];
const programma = () => {
    const p = { notifiche: [], chiusure: 0, timer: [], salvate: null };
    const refs = Object.fromEntries(nomiRef.map(n => [n, { current: false }]));
    Object.assign(refs, { avvisoSalvataggioRef: { current: '' }, imagesRef: { current: [{ id: '1' }] }, fotoChiuseRef: { current: new Map() }, globalTriggersRef: { current: [] },
        lottiSessioneRef: { current: new Set() }, saveCloseDialogRef: { current: { isOpen: false } }, isSavingRef: { current: true }, salvataggioInCartellaRef: { current: { attivo: false, chiudi: null } } });
    p.refs = refs;
    const finestra = { electronAPI: {}, close: () => { p.chiusure++; } };
    const orologio = (f, ms) => { if (ms === 0 || ms === 500) { if (ms === 0) f(); return 0; } p.timer.push({ f, ms }); return p.timer.length; };
    const tra = ['setIsSaving', 'setImportProgress', 'showNotification', 't', 'getOrderedTagString', 'window', 'setImages', 'soundManager', 'console',
        'buildTagFileName', 'sanitizeFileName', 'sidecarTagFileName', 'document', 'URL', 'Blob', 'setTimeout', 'clearTimeout', 'gemelliDelTxt',
        'dirHandle', 'scriviBackupSubito', 'localStorage', 'setIsTagEditorOpen', 'modificheNonSalvate', 'setSaveCloseDialog', 'isUndoRedoAction'];
    const valori = [nulla, nulla, (m, tipo) => p.notifiche.push([m, tipo]), t, (x) => (x.length ? x.join(', ') + ',' : ''), finestra, (f) => { p.salvate = f; }, { chime: nulla }, muto,
        P.buildTagFileName, P.sanitizeFileName, P.sidecarTagFileName, {}, URL, Blob, orologio, (n) => { if (n) p.timer[n - 1].fermo = true; }, async () => nulla,
        null, nulla, {}, nulla, () => true, nulla, { current: false }];
    const f = new Function(...tra, ...nomiRef, codiceSalva + codiceX + '\nreturn { performSave, allaChiusura };')(...valori, ...nomiRef.map(n => refs[n]));
    p.salva = f.performSave;
    p.x = () => { const e = { fermata: false, preventDefault() { this.fermata = true; } }; f.allaChiusura(e); return e.fermata; };
    return p;
};
const ultimo = (p) => p.notifiche[p.notifiche.length - 1];

for (const passo of ['createWritable', 'write', 'close']) {
    console.log(`\n--- «Salva Modifiche»: ${passo}() fallisce sulla terza foto ---`);
    const c = cartella(png(), { guasto: { passo, file: 'f3.txt' } }), p = programma();
    const riuscito = await p.salva(foto5(c));
    dice('nessun .txt vuoto: f3.txt non c\'e\', gli altri sono scritti', { 'f1.txt': 'ohwx,', 'f2.txt': 'ohwx,', 'f4.txt': 'ohwx,', 'f5.txt': 'ohwx,' }, c.txt());
    dice('l\'avviso dice ancora che f3.png non e\' salvata', [false, true, 'error'], [riuscito, ultimo(p)[0].includes('f3.png'), ultimo(p)[1]]);
    for (const [cosa, prima] of [['con del testo', 'vecchio,'], ['vuoto', '']]) {
        const d = cartella({ ...png(), 'f3.txt': prima }, { guasto: { passo, file: 'f3.txt' } });
        await programma().salva(foto5(d));
        dice(`un f3.txt che c'era gia', ${cosa}, resta com'era`, [prima, []], [d.disco.get('f3.txt'), d.tolti]);
    }
}

console.log('\n--- seconda X mentre «Salva Modifiche» scrive il terzo .txt ---');
{
    const p = programma(), esiti = [];
    let allaChiusura = null;
    const c = cartella(png(), { durante: (nome) => { if (nome === 'f3.txt') { esiti.push(p.x(), p.x()); allaChiusura = p.chiusure; } } });
    const riuscito = await p.salva(foto5(c));
    dice('la prima X si ferma e avvisa, la seconda aspetta la fine del file', [[true, true], 0], [esiti, allaChiusura]);
    dice('f3.txt e\' scritto intero, le foto dopo non sono state toccate', { 'f1.txt': 'ohwx,', 'f2.txt': 'ohwx,', 'f3.txt': 'ohwx,' }, c.txt());
    dice('poi la finestra si chiude, una volta sola', [1, true], [p.chiusure, p.refs.permettiChiusuraRef.current]);
    dice('il salvataggio non risulta riuscito e nessuna foto e\' segnata come salvata', [false, true], [riuscito, p.salvate === null]);
    dice('il timer di sicurezza e\' di 3 secondi ed e\' fermato', [[3000, true]], p.timer.map(x => [x.ms, !!x.fermo]));
    p.timer.forEach(x => x.f());
    dice('...e se scattasse lo stesso non chiuderebbe due volte', 1, p.chiusure);
}
{
    const p = programma();
    p.refs.salvataggioInCartellaRef.current.attivo = true;
    dice('scrittura bloccata: la seconda X aspetta...', [true, true, 0], [p.x(), p.x(), p.chiusure]);
    dice('...una terza X chiude subito', false, p.x());
    p.timer.forEach(x => x.f());
    dice('...e dopo 3 secondi si chiude comunque', [1, true], [p.chiusure, p.refs.permettiChiusuraRef.current]);
}
{
    const p = programma(), esiti = [];
    const c = cartella(png(), { durante: (nome) => { if (nome === 'f3.txt') esiti.push(p.x()); } });
    const riuscito = await p.salva(foto5(c));
    dice('una X sola: si ferma, e il salvataggio arriva in fondo', [[true], true, 5, 0], [esiti, riuscito, Object.keys(c.txt()).length, p.chiusure]);
    dice('finito il salvataggio, la seconda X non aspetta piu\' niente', false, p.x());
}

console.log('\n--- «Salva file .txt» del visualizzatore ---');
const salvaUna = async (c, tags = ['ohwx']) => {
    const notifiche = [];
    let salvata = false;
    await new Function('orderTags', 'currentTags', 'image', 'dirHandle', 'updateOriginalTags', 'soundManager', 'showNotification', 't', 'window', 'console', 'buildTagFileName', 'sidecarTagFileName', 'confermaSovrascrittura',
        codiceUno + '\nreturn handleSaveSingleTxt;')((x) => x, tags, { id: '1', file: { name: 'f1.png' }, originalTags: [] }, c, () => { salvata = true; }, { chime: nulla },
        (m, tipo) => notifiche.push(tipo), t, {}, muto, P.buildTagFileName, P.sidecarTagFileName, undefined)();
    return [c.txt(), salvata, notifiche];
};
for (const passo of ['createWritable', 'write', 'close']) {
    const guasto = { guasto: { passo, file: 'f1.txt' } };
    dice(`${passo}() fallisce: nessun f1.txt vuoto, la foto resta da salvare, avviso d'errore`, [{}, false, ['error']], await salvaUna(cartella({ 'f1.png': 'foto' }, guasto)));
    dice('  un f1.txt che c\'era gia\' resta com\'era', [{ 'f1.txt': 'vecchio,' }, false, ['error']], await salvaUna(cartella({ 'f1.png': 'foto', 'f1.txt': 'vecchio,' }, guasto)));
    dice('  anche se era vuoto', [{ 'f1.txt': '' }, false, ['error']], await salvaUna(cartella({ 'f1.png': 'foto', 'f1.txt': '' }, guasto)));
}
dice('senza guasti il .txt nuovo si scrive', [{ 'f1.txt': 'ohwx,' }, true, ['success']], await salvaUna(cartella({ 'f1.png': 'foto' })));
dice('e uno che c\'era si svuota se la foto non ha piu\' tag', [{ 'f1.txt': '' }, true, ['info']], await salvaUna(cartella({ 'f1.png': 'foto', 'f1.txt': 'x,' }), []));

process.exit(esito());

/* ITALIANO: PROVA: UNA SCRITTURA FALLITA DOPO "SALVA COME" NON LASCIA UN FILE DA 0 BYTE
   La finestra "Salva" di Windows crea (o svuota) il file scelto appena si conferma; se poi la scrittura
   falliva (disco pieno, antivirus che tiene il file) restava li' vuoto: un .txt vuoto accanto alla foto
   ferma Kohya. Succedeva con "Salva come" dell'editor dei file di tag, con l'esportazione dei tag del
   progetto e con il salvataggio dell'estensione per Claude. Ora la scrittura si annulla (abort) e il file
   si toglie, solo se e' davvero vuoto.
   Casi vicini: il "Salva" sul file gia' aperto non toglie MAI il file (il contenuto di prima e' intatto);
   un file che non e' vuoto resta; una pulizia che fallisce non nasconde l'avviso; se il file scelto e'
   quello gia' aperto, i tag tornano da salvare e "Salva" richiede dove; a scrittura riuscita niente cambia.
   Si eseguono i testi VERI di src/components/TagFileEditor.tsx e src/App.tsx con un file finto.
   Uso:  node scripts/test-save-as-failed-leftover.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST: A WRITE THAT FAILS AFTER "SAVE AS" DOES NOT LEAVE A 0-BYTE FILE
   Windows' "Save" dialog creates (or empties) the chosen file as soon as it is confirmed; when the write
   then failed (disk full, antivirus holding the file) it stayed there empty: an empty .txt next to the photo
   stops Kohya. It happened with the tag file editor's "Save as", with the project tags export and with
   saving the Claude extension. Now the write is discarded (abort) and the file removed, only when it really
   is empty.
   Neighbouring cases: "Save" on the already open file NEVER removes it (its earlier content is intact); a
   file that is not empty stays; a clean-up that fails does not hide the notice; if the chosen file is the
   one already open, the tags are unsaved again and "Save" asks where; when the write works nothing changes.
   The REAL code of src/components/TagFileEditor.tsx and src/App.tsx is run with a fake file.
   Usage:  node scripts/test-save-as-failed-leftover.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
// ITALIANO: il modulo puo' non esserci ancora (codice di prima).  ENGLISH: the module may not exist yet (previous code).
let F = {};
try { F = await carica('src/utils/scriviFileScelto.ts'); } catch (_) { F = {}; }
const { unSelettoreAllaVolta } = await carica('src/utils/selettoreFile.ts');
const ritaglia = async (file, intestazione, chiusura = /\r?\n    \};\r?\n/g) => {
    const sorgente = fs.readFileSync(path.join(radice, file), 'utf8');
    const i = sorgente.indexOf(intestazione);
    chiusura.lastIndex = Math.max(i, 0);
    const fine = i < 0 ? null : chiusura.exec(sorgente);
    if (!fine) { console.log('NO  non trovato in ' + file + ': ' + intestazione.trim()); process.exit(1); }
    return (await esbuild.transform(sorgente.slice(i, fine.index + fine[0].length).replace(/^export /, ''), { loader: 'ts' })).code;
};
const testoSalva = (await ritaglia('src/components/TagFileEditor.tsx', 'export const serializeTagFile = (', /\r?\n\};\r?\n/g)) + '\n'
    + (await ritaglia('src/components/TagFileEditor.tsx', '    const salva = async (forzaNuovoFile = false): Promise<boolean> => {'));
const testoEsporta = await ritaglia('src/App.tsx', '    const handleExportProjectTags = async () => {');
const testoEstensione = await ritaglia('src/App.tsx', '    const salvaEstensioneClaude = async () => {');

const errore = (nome) => Object.assign(new Error(nome), { name: nome });
/* ITALIANO: un file come in Chromium: si scrive su un file di scambio, che close() mette al posto di quello
   scelto. `guasto` = il passo che fallisce; `disco.testo` null = il file non c'e'.
   ENGLISH: a file as in Chromium: writing goes to a swap file, which close() puts in place of the chosen one.
   `guasto` = the step that fails; `disco.testo` null = the file is not there. */
const nuovoFile = (nome, testo, guasto, { rimozione = true, comeRotto = null } = {}) => {
    const h = { name: nome, disco: { testo }, abort: 0, tolto: 0, guasto };
    h.getFile = async () => { if (h.disco.testo === null) throw errore('NotFoundError'); return { size: Buffer.byteLength(h.disco.testo), text: async () => h.disco.testo, arrayBuffer: async () => Buffer.from(h.disco.testo) }; };
    h.isSameEntry = async (altro) => altro === h || (altro && altro.gemello === h) || h.gemello === altro;
    h.createWritable = async () => {
        if (h.disco.testo === null) throw errore('NotFoundError');
        if (h.guasto === 'createWritable') throw errore('NoModificationAllowedError');
        let scambio = '';
        return {
            async write(c) { if (h.guasto === 'write') { if (comeRotto !== null) h.disco.testo = comeRotto; throw errore('QuotaExceededError'); } scambio += typeof c === 'string' ? c : '(dati)'; },
            async close() { if (h.guasto === 'close') throw errore('InvalidStateError'); h.disco.testo = scambio; },
            async abort() { h.abort++; if (h.guasto === 'close') throw errore('TypeError'); },
        };
    };
    h.remove = async () => { h.tolto++; if (!rimozione) throw errore('NoModificationAllowedError'); h.disco.testo = null; };
    return h;
};
// ITALIANO: la finestra "Salva": alla conferma crea o svuota il file scelto; null = annullata.
// ENGLISH: the "Save" dialog: on confirm it creates or empties the chosen file; null = cancelled.
const finestra = (h, r) => ({ showSaveFilePicker: async () => { r.finestre++; if (!h) throw errore('AbortError'); h.disco.testo = ''; return h; } });
const muto = { log() { }, warn() { }, error() { } };
const suono = (r) => ({ chime() { r.suoni++; }, pop() { } });
const t = { tagEditorSaved: 'Salvato', tagEditorSaveError: 'Impossibile salvare il file', tagEditorDownloaded: '{name}', projectTagsExported: 'Esportati', mcpClaudeSaved: 'Estensione salvata', exportFmtJson: 'JSON', exportFmtTxt: 'TXT', noTagsInProject: 'nessuno' };
const ERRORE = [[t.tagEditorSaveError, 'error']];

const editor = (scelto, aperto = null) => {
    const r = { notifiche: [], suoni: 0, finestre: 0, sporco: null, sincronizzate: 0, handle: { current: aperto } };
    const tags = ['solo', '1girl'];
    r.salva = new Function('tags', 'fileName', 'rileggendo', 'handleRef', 'triggersRef', 'formaJsonRef', 'savedTagsRef', 'tagsRef', 'setDirty', 'setFileName', 'soundManager', 'showNotification',
        't', 'onFileSaved', 'window', 'document', 'URL', 'Blob', 'inAttesa', 'setTags', 'setInputValue', 'uniqueTagsIgnoringCase', 'hasTagIgnoringCase', 'fileTagCambiato', 'chiediSovrascrittura',
        'console', 'scriviFileScelto', 'foglioRef', 'testoCasellaRef', 'dirtyRef', 'salvaComeRef', 'chiusureRef', 'unSelettoreAllaVolta', testoSalva + '\nconst segnaScrittura = () => () => { }; const aperturaRef = { current: 0 }; const restoJsonRef = { current: \'\' }; const restoDelJson = () => \'\';\nreturn salva;')(
        tags, 'a.txt', false, r.handle, { current: [] }, { current: null }, { current: ['vecchi'] }, { current: tags }, (v) => { r.sporco = v; }, () => { }, suono(r), (m, tipo) => r.notifiche.push([m, tipo]),
        t, () => { r.sincronizzate++; }, finestra(scelto, r), {}, {}, class { }, () => [], () => { }, () => { }, (l) => [...new Set(l)], (l, x) => l.includes(x), async () => false, async () => true,
        muto, F.scriviFileScelto, { current: 0 }, { current: '' }, { current: true }, { current: null }, { current: 0 }, unSelettoreAllaVolta);
    return r;
};

console.log('\n--- editor dei file di tag, "Salva come" ---');
for (const guasto of ['createWritable', 'write', 'close']) for (const [quale, testo] of [['nuovo', null], ['che esisteva', 'vecchi, tag,']]) {
    const h = nuovoFile('a.txt', testo, guasto);
    const r = editor(h);
    const scritto = await r.salva(true);
    dice(`${guasto} fallisce, file ${quale}: nessun .txt vuoto, un solo avviso di errore, tags ancora da salvare`,
        [null, ERRORE, false, 0, 0, null], [h.disco.testo, r.notifiche, scritto, r.suoni, r.sincronizzate, r.sporco]);
    dice('...e la scrittura aperta viene annullata', guasto === 'createWritable' ? 0 : 1, h.abort);
}
{
    const h = nuovoFile('a.txt', null, 'write', { rimozione: false });
    const r = editor(h);
    dice('se nemmeno la pulizia riesce, l\'avviso c\'e\' lo stesso', [false, ERRORE], [await r.salva(true), r.notifiche]);
    const pieno = nuovoFile('a.txt', null, 'write', { comeRotto: 'altro' });
    const p = editor(pieno);
    await p.salva(true);
    dice('un file che non e\' vuoto non si tocca', ['altro', 0], [pieno.disco.testo, pieno.tolto]);
    const annullata = editor(null);
    dice('finestra chiusa senza scegliere: nessun avviso', [false, []], [await annullata.salva(true), annullata.notifiche]);
    const senza = nuovoFile('a.txt', null, 'write'); delete senza.getFile; delete senza.remove;
    const s = editor(senza);
    dice('un file che non si puo\' rileggere ne\' togliere: solo l\'avviso', [false, ERRORE], [await s.salva(true), s.notifiche]);
}
{
    // ITALIANO: "Salva come" sullo stesso file gia' aperto: due handle, un file.
    // ENGLISH: "Save as" onto the same already open file: two handles, one file.
    const aperto = nuovoFile('a.txt', 'vecchi,', null);
    const scelto = nuovoFile('a.txt', 'vecchi,', 'write');
    scelto.gemello = aperto; scelto.disco = aperto.disco;
    const r = editor(scelto, aperto);
    await r.salva(true);
    dice('scelto il file gia\' aperto: tolto, i tag risultano da salvare', [null, true], [aperto.disco.testo, r.sporco]);
    scelto.guasto = null;
    dice('...e il "Salva" dopo chiede dove e scrive, invece di fallire sul file che non c\'e\' piu\'', [true, 2, 'solo, 1girl,'], [await r.salva(false), r.finestre, scelto.disco.testo]);
    const altro = nuovoFile('altro.txt', 'altri,', null);
    const x = editor(nuovoFile('a.txt', null, 'write'), altro);
    await x.salva(true);
    dice('scelto un file diverso: quello aperto resta aperto e intatto', [true, 'altri,', null], [x.handle.current === altro, altro.disco.testo, x.sporco]);
}
{
    const h = nuovoFile('a.txt', null, null);
    const r = editor(h);
    dice('scrittura riuscita: file scritto, niente tolto, avviso verde', [true, 'solo, 1girl,', 0, 0, [['Salvato: a.txt', 'success']], false],
        [await r.salva(true), h.disco.testo, h.abort, h.tolto, r.notifiche, r.sporco]);
}

console.log('\n--- editor, "Salva" sul file gia\' aperto: mai tolto ---');
for (const guasto of ['createWritable', 'write', 'close']) {
    const h = nuovoFile('a.txt', 'vecchi,', guasto);
    const r = editor(null, h);
    const scritto = await r.salva(false);
    dice(`${guasto} fallisce: il contenuto di prima resta, la scrittura aperta si annulla`, ['vecchi,', 0, guasto === 'createWritable' ? 0 : 1, false, ERRORE],
        [h.disco.testo, h.tolto, h.abort, scritto, r.notifiche]);
}

console.log('\n--- tags del progetto ed estensione per Claude ---');
const esporta = async (h) => {
    const r = { notifiche: [], suoni: 0, finestre: 0 };
    await new Function('globalTriggers', 'allUniqueTags', 't', 'showNotification', 'soundManager', 'downloadTextFile', 'console', 'window', 'scriviFileScelto', 'unSelettoreAllaVolta', testoEsporta + '\nreturn handleExportProjectTags;')(
        [], ['1girl'], t, (m, tipo) => r.notifiche.push([m, tipo]), suono(r), () => { }, muto, finestra(h, r), F.scriviFileScelto, unSelettoreAllaVolta)();
    return r;
};
const estensione = async (h) => {
    const r = { notifiche: [], finestre: 0 };
    await new Function('creaEstensioneClaude', 'appVersion', 'indirizzoMcp', 'window', 'NOME_FILE_ESTENSIONE', 't', 'showNotification', 'console', 'scriviFileScelto', 'unSelettoreAllaVolta', testoEstensione + '\nreturn salvaEstensioneClaude;')(
        async () => new Uint8Array([1, 2]), '1', 'http://127.0.0.1', finestra(h, r), 'x.mcpb', t, (m, tipo) => r.notifiche.push([m, tipo]), muto, F.scriviFileScelto, unSelettoreAllaVolta)();
    return r;
};
for (const [nome, fai, file, buono, verde] of [['tag del progetto', esporta, 'project-tags.txt', '1girl\n', t.projectTagsExported], ['estensione', estensione, 'x.mcpb', '(dati)', t.mcpClaudeSaved]]) {
    for (const guasto of ['createWritable', 'write', 'close']) {
        const h = nuovoFile(file, null, guasto);
        const r = await fai(h);
        dice(`${nome}, ${guasto} fallisce: nessun file vuoto e l'avviso di errore`, [null, ERRORE], [h.disco.testo, r.notifiche]);
    }
    const h = nuovoFile(file, null, null);
    const r = await fai(h);
    dice(`${nome}, scrittura riuscita: come prima`, [buono, 0, [[verde, 'success']]], [h.disco.testo, h.tolto, r.notifiche]);
    dice(`${nome}, finestra annullata: niente avvisi`, [], (await fai(null)).notifiche);
}

process.exit(esito());

/* ITALIANO: PROVA DEL DOPPIO CLIC SUI PULSANTI CHE APRONO UNA FINESTRA DI SCELTA DEL FILE
   Il motore del programma ammette una finestra di scelta alla volta: il secondo clic ne chiedeva un'altra, veniva
   rifiutato (NotAllowedError) e usciva l'avviso rosso «Impossibile leggere/salvare il file», anche se il file si apriva
   bene o si premeva Annulla. Vale per «Apri» e «Salva come» dell'editor dei file di tag, per l'esportazione dei tag del
   progetto e per l'estensione di Claude. Un permesso negato davvero, nella scrittura o dalla finestra di scelta, si dice
   ancora.
   Si eseguono l'editor VERO (tag-editor-harness.mjs) e le funzioni VERE di src/App.tsx, con finestre di scelta finte che
   fanno come Chromium.
   Uso:  node scripts/test-picker-double-click.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE DOUBLE CLICK ON THE BUTTONS THAT OPEN A FILE PICKER
   The program's engine allows one picker at a time: the second click asked for another one, was refused
   (NotAllowedError) and the red notice "Could not read/save the file" came up, even when the file opened fine or
   Cancel was pressed. It holds for "Open" and "Save as" of the tag file editor, for the export of the project tags and
   for the Claude extension. A permission really denied, in the write or by the picker, is still reported.
   The REAL editor (tag-editor-harness.mjs) and the REAL functions of src/App.tsx run, with fake pickers that behave like
   Chromium.
   Usage:  node scripts/test-picker-double-click.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';
import { attendi, editor, file } from './tag-editor-harness.mjs';

const { dice, esito } = creaControlli();
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
console.error = () => { };

// ITALIANO: una finestra di scelta alla volta, come Chromium.  ENGLISH: one picker at a time, like Chromium.
let aperta = null, chieste = 0;
const negato = () => new DOMException('File picker already active.', 'NotAllowedError');
const selettore = () => {
    chieste++;
    if (aperta) return Promise.reject(negato());
    return new Promise((ok, no) => { aperta = {
        scegli: async (v) => { aperta = null; ok(v); await attendi(); },
        annulla: async () => { aperta = null; no(new DOMException('annullato', 'AbortError')); await attendi(); },
    }; });
};
const nuovoEditor = () => { const e = editor(); globalThis.showOpenFilePicker = selettore; globalThis.showSaveFilePicker = selettore; return e; };

console.log('\n--- editor dei file di tag, «Apri» ---');
{
    const e = nuovoEditor();
    await e.premi('tagEditorOpen'); await e.premi('tagEditorOpen');
    dice('due clic: nessun avviso', [], e.avvisi);
    await aperta.scegli([file('a.txt', 'sisu, dragon')]);
    dice('il file scelto si apre, senza avvisi', ['a.txt', 'sisu|dragon', []], [e.titolo(), e.tag(), e.avvisi]);
    await e.premi('tagEditorOpen'); await e.premi('tagEditorOpen'); await aperta.annulla();
    dice('due clic e poi Annulla: nessun avviso, il file resta', ['a.txt', 'sisu|dragon', []], [e.titolo(), e.tag(), e.avvisi]);
    await e.premi('tagEditorOpen');
    dice('dopo Annulla il pulsante riapre la finestra', true, !!aperta);
    await aperta.scegli([file('b.txt', 'cat')]);
    dice('...e il file nuovo si apre', ['b.txt', 'cat'], [e.titolo(), e.tag()]);
}

console.log('\n--- editor dei file di tag, «Salva come» ---');
{
    const e = nuovoEditor();
    e.aggiungi('cat');
    await e.premi('tagEditorSaveAs'); await e.premi('tagEditorSaveAs'); await aperta.annulla();
    dice('due clic e poi Annulla: nessun avviso', [], e.avvisi);
    const f = file('c.txt', '');
    await e.premi('tagEditorSaveAs'); await e.premi('tagEditorSaveAs'); await aperta.scegli(f);
    dice('due clic e poi un file: scritto una volta, un solo avviso di riuscita', [1, [['tagEditorSaved: c.txt', 'success']]], [f.scritture, e.avvisi]);
    dice('...ed e\' il file aperto', 'c.txt', e.titolo());
}
{
    // ITALIANO: un foglio nuovo: anche «Salva» passa dalla finestra di scelta.  ENGLISH: a new sheet: "Save" goes through the picker too.
    const e = nuovoEditor();
    e.aggiungi('cat');
    await e.premi('tagEditorSave'); await e.premi('tagEditorSave'); await aperta.annulla();
    dice('«Salva» di un foglio nuovo, due clic e Annulla: nessun avviso', [], e.avvisi);
}

console.log('\n--- un permesso negato davvero si dice ancora ---');
{
    const e = nuovoEditor();
    e.aggiungi('cat');
    const f = file('d.txt', ''); f.createWritable = async () => { throw new DOMException('negato', 'NotAllowedError'); };
    await e.premi('tagEditorSaveAs'); await aperta.scegli(f);
    dice('«Salva come», scrittura negata: avviso rosso', [['tagEditorSaveError', 'error']], e.avvisi);
    const rotto = async () => { throw new DOMException('negato', 'NotAllowedError'); };
    const g = nuovoEditor(); globalThis.showOpenFilePicker = rotto;
    await g.premi('tagEditorOpen'); await g.premi('tagEditorOpen');
    dice('«Apri», finestra rifiutata senza che ce ne sia un\'altra: avviso rosso, ogni volta', [['tagEditorOpenError', 'error'], ['tagEditorOpenError', 'error']], g.avvisi);
}

// ITALIANO: le due funzioni vere di App.tsx, con il modulo vero dei selettori.  ENGLISH: the two real functions of App.tsx, with the real picker module.
const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8').replace(/\r\n/g, '\n');
const modulo = path.join(radice, 'src/utils/selettoreFile.ts');
const { unSelettoreAllaVolta } = fs.existsSync(modulo)
    ? await import('data:text/javascript;base64,' + Buffer.from((await esbuild.transform(fs.readFileSync(modulo, 'utf8'), { loader: 'ts' })).code).toString('base64')) : {};
for (const [nome, ok] of [['handleExportProjectTags', 'projectTagsExported'], ['salvaEstensioneClaude', 'mcpClaudeSaved']]) {
    console.log(`\n--- ${nome} ---`);
    const i = sorgente.indexOf(`    const ${nome} = async (`);
    const js = (await esbuild.transform(sorgente.slice(i, sorgente.indexOf('\n    };\n', i) + 7), { loader: 'ts' })).code;
    const avvisi = [], scritti = []; let guasto = null;
    const nomi = { window: { showSaveFilePicker: selettore }, globalTriggers: [], allUniqueTags: ['cat'], showNotification: (m, tipo) => avvisi.push([m, tipo]),
        t: new Proxy({}, { get: (_, k) => String(k) }), soundManager: { chime() { } }, scriviFileScelto: async (h) => { if (guasto) return { errore: guasto, vuotato: false }; scritti.push(h.name); return null; },
        downloadTextFile() { }, console: { error() { } }, creaEstensioneClaude: async () => new Uint8Array(1), appVersion: '2', indirizzoMcp: '', NOME_FILE_ESTENSIONE: 'x.mcpb', unSelettoreAllaVolta };
    const premi = new Function(...Object.keys(nomi), js + `; return ${nome};`)(...Object.values(nomi));
    premi(); premi(); await attendi(); await aperta.annulla();
    dice('due clic e poi Annulla: nessun avviso', [], avvisi);
    premi(); await attendi(); premi(); await attendi(); await aperta.scegli({ name: 'x' });
    dice('due clic e poi un file: scritto una volta, un solo avviso di riuscita', [['x'], [[ok, 'success']]], [scritti, avvisi]);
    guasto = negato(); premi(); await attendi(); await aperta.scegli({ name: 'y' });
    dice('scrittura negata: avviso rosso', ['tagEditorSaveError', 'error'], avvisi.at(-1));
}
dice('premessa: le finestre di scelta sono state chieste', true, chieste > 10);

process.exit(esito());

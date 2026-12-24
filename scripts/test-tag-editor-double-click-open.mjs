/* ITALIANO: PROVA DEL DOPPIO CLIC SUL PULSANTE CHE APRE L'EDITOR DEI FILE DI TAG
   Con un file gia' caricato (la finestra chiusa lo tiene) il primo clic riapre l'editor, e il secondo cadeva sulle prime
   righe dei tag, che stanno proprio sotto il pulsante: sulla x di un tag lo toglieva dal file, senza chiedere. Ora i clic
   che continuano quello di apertura non contano; vale il primo clic nuovo, e a ogni apertura si riparte.
   React VERO, editor VERO e pulsante VERO di src/App.tsx (vedi click-harness.mjs).
   Uso:  node scripts/test-tag-editor-double-click-open.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE DOUBLE CLICK ON THE BUTTON THAT OPENS THE TAG FILE EDITOR
   With a file already loaded (the closed window keeps it) the first click reopens the editor, and the second one landed on
   the first rows of tags, which lie right under the button: on the x of a tag it removed it from the file, without asking.
   Now the clicks that continue the opening one do not count; the first new click does, and every opening starts over.
   REAL React, REAL editor and REAL button of src/App.tsx (see click-harness.mjs).
   Usage:  node scripts/test-tag-editor-double-click-open.mjs      (exits with code 1 if anything is off) */

import fs from 'node:fs';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';
import { clic, montaProgramma, radice } from './click-harness.mjs';

const { dice, esito } = creaControlli();
const apri = /<button onClick=(\{\(\) => \{ setIsTagEditorOpen\(true\);[^\n]*?\}\}) className/.exec(fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8'));
if (!apri) { console.log('NO  pulsante dell\'editor dei file di tag non trovato in src/App.tsx'); process.exit(1); }

let disco = 'sisu, dragon, female, cat,';
const file = { name: 'foto.txt', getFile: async () => new File([disco], 'foto.txt'),
    createWritable: async () => { let s = ''; return { write: async (x) => { s += x; }, close: async () => { disco = s; }, abort: async () => { } }; } };
globalThis.showOpenFilePicker = async () => [file];

const { tutti } = await montaProgramma(`
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { TagFileEditor } from './src/components/TagFileEditor';
import { soundManager } from './src/utils/soundManager';
Object.assign(soundManager, { pop() {}, click() {}, chime() {} });
const t: any = new Proxy({}, { get: (_: any, k: any) => String(k) }), niente = () => {}, vuoto: any[] = [];
function Programma() {
    const [isTagEditorOpen, setIsTagEditorOpen] = useState(false);
    return <div><button title="apri" onClick=${apri[1]}>x</button>
        <TagFileEditor {...({ isOpen: isTagEditorOpen, onClose: () => setIsTagEditorOpen(false), t, isDarkMode: true, lang: 'en', showNotification: niente,
            onFileSaved: niente, projectTags: vuoto, onImportTagsToProject: niente } as any)} /></div>;
}
export const monta = (c: any) => createRoot(c).render(<Programma />);
`);
const pillole = () => tutti(n => n.nodeName === 'SPAN' && n.attr.title);
const tag = () => pillole().map(n => n.textContent).join('|');
const pulsanti = () => tutti(n => n.nodeName === 'BUTTON');
const xDi = (nome) => pulsanti().find(n => n.parentNode.nodeName === 'SPAN' && n.parentNode.textContent === nome);
const titolo = () => tutti(n => n.nodeName === 'P')[0].textContent;
const pulsanteApri = () => pulsanti().find(n => n.attr.title === 'apri');
const chiudi = () => clic(pulsanti()[1], 1);
const tasto = (nome) => pulsanti().find(n => n.textContent.trim() === nome);

await clic(pulsanteApri(), 1);
await clic(tasto('tagEditorOpen'), 1);
dice('premessa: il file e\' aperto', ['foto.txt', 'sisu|dragon|female|cat'], [titolo(), tag()]);
await chiudi();
dice('premessa: la finestra e\' chiusa', 0, pillole().length);

console.log('\n--- riaperto con un doppio clic, con il file gia\' caricato ---');
await clic(pulsanteApri(), 1);
await clic(xDi('dragon'), 2);
dice('il secondo clic sulla x non toglie il tag', ['foto.txt', 'sisu|dragon|female|cat'], [titolo(), tag()]);
await clic(xDi('dragon'), 3);
dice('nemmeno il terzo', 'sisu|dragon|female|cat', tag());
await clic(xDi('dragon') || xDi('cat'), 1);
dice('un clic nuovo lo toglie', ['foto.txt •', 'sisu|female|cat'], [titolo(), tag()]);
await clic(xDi('female'), 2);
dice('...e da li\' in poi anche i clic veloci valgono', 'sisu|cat', tag());
await clic(tasto('tagEditorSave'), 1);
dice('«Salva» scrive quello che si vede', 'sisu, cat,', disco.trim());

console.log('\n--- chiuso e riaperto: la protezione riparte ---');
await chiudi();
await clic(pulsanteApri(), 1);
await clic(xDi('cat'), 2);
dice('il secondo clic non toglie il tag', 'sisu|cat', tag());
await clic(xDi('cat') || xDi('sisu'), 0);
dice('dalla tastiera (detail 0) vale subito', 'sisu', tag());

process.exit(esito());

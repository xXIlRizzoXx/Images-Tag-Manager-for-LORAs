/* ITALIANO: PROVA DI UN ELENCO CON UN TAG PER RIGA INCOLLATO NELLE CASELLE SEMPLICI
   Le caselle di una riga sola (visualizzatore, pannello in blocco, tag del progetto, editor dei file di tag)
   non tengono gli a capo: Chromium li cambia in spazi mentre incolla. Un elenco con un tag per riga, il formato
   dell'esportazione TXT del programma, diventava UN tag solo: «1girl solo blue eyes», anche su centinaia di foto.
   Ora incollaElencoTag (src/utils/tagCase.ts) mette le voci con le virgole, e Invio le divide come sempre.
   Si eseguono la regola VERA, l'onPaste scritto nelle quattro caselle e i loro gestori VERI di Invio; la casella
   e' finta e si comporta come Chromium (non provato dal vivo).
   Uso:  node scripts/test-paste-one-tag-per-line.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF A ONE-TAG-PER-LINE LIST PASTED INTO THE PLAIN BOXES
   The single-line boxes (viewer, bulk panel, project tags, tag file editor) do not keep line breaks: Chromium
   turns them into spaces while pasting. A list with one tag per line, the format of the program's own TXT
   export, became ONE tag: "1girl solo blue eyes", even on hundreds of photos. Now incollaElencoTag
   (src/utils/tagCase.ts) puts the items in with commas, and Enter splits them as always.
   The REAL rule, the onPaste written on the four boxes and their REAL Enter handlers are run; the box is a fake
   that behaves like Chromium (not tried live).
   Usage:  node scripts/test-paste-one-tag-per-line.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const uscita = await esbuild.build({ entryPoints: [path.join(radice, 'src/utils/tagCase.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent' });
const C = await import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));
const leggi = (f) => fs.readFileSync(path.join(radice, f), 'utf8');
const app = leggi('src/App.tsx'), viewer = leggi('src/components/Lightbox.tsx'), editor = leggi('src/components/TagFileEditor.tsx');
const js = async (s) => (await esbuild.transform(s, { loader: 'ts' })).code;
const muto = { pop() { }, click() { } };
const manca = (cosa) => { console.log('NO  non trovato: ' + cosa); process.exit(1); };

// ITALIANO: il testo dell'elemento <input ...> con questo placeholder.  ENGLISH: the text of the <input ...> element with this placeholder.
const casellaCon = (sorgente, placeholder) => {
    const p = sorgente.indexOf('placeholder={' + placeholder + '}');
    if (p < 0) manca(placeholder);
    return sorgente.slice(sorgente.lastIndexOf('<input', p), sorgente.indexOf('/>', p));
};
const attributo = (testo, nome) => {
    const i = testo.indexOf(nome + '={');
    if (i < 0) return null;
    let j = i + nome.length + 1, prof = 0;
    const da = j;
    for (; j < testo.length; j++) { if (testo[j] === '{') prof++; else if (testo[j] === '}' && --prof === 0) break; }
    return testo.slice(da + 1, j);
};
const funzione = (sorgente, inizio) => {
    const i = sorgente.indexOf(inizio), fine = /\r?\n    \};\r?\n/g;
    fine.lastIndex = Math.max(i, 0);
    const m = i < 0 ? null : fine.exec(sorgente);
    if (!m) manca(inizio.trim());
    return sorgente.slice(i, m.index + m[0].length);
};
const cV = await js(funzione(viewer, '    const handleSidebarKeyDown = ')), cE = await js(funzione(editor, '    const aggiungiTag = () => {'));
const cB = await js('const gestore = ' + attributo(casellaCon(app, 't.bulkAddPlaceholder'), 'onKeyDown') + ';');
const cP = await js('const gestore = ' + attributo(casellaCon(app, 't.addTagToProject'), 'onKeyDown') + ';');
const invio = (campo) => ({ key: 'Enter', preventDefault() { }, target: campo });
// ITALIANO: per ogni casella il suo <input> e i tag che nascono premendo Invio con quel testo dentro.
// ENGLISH: for every box its <input> and the tags born pressing Enter with that text in it.
const CASELLE = {
    'visualizzatore': [casellaCon(viewer, 't.searchOrAdd'), (campo) => { let r = []; new Function('filterText', 'currentTags', 'hasTagIgnoringCase', 'updateTags', 'image', 'setFilterText', 'soundManager', 'splitTagInput', cV + '\nreturn handleSidebarKeyDown;')(campo.value, [], C.hasTagIgnoringCase, (_, n) => { r = n; }, { id: 'p' }, () => { }, muto, C.splitTagInput)(invio(campo)); return r; }],
    'pannello in blocco': [casellaCon(app, 't.bulkAddPlaceholder'), (campo) => { let r = []; new Function('setStagedBulkTags', 'hasTagIgnoringCase', 'soundManager', 'splitTagInput', cB + '\nreturn gestore;')((g) => { r = g(r); }, C.hasTagIgnoringCase, muto, C.splitTagInput)(invio(campo)); return r; }],
    'tag del progetto': [casellaCon(app, 't.addTagToProject'), (campo) => { let r = []; new Function('allUniqueTags', 'setCustomProjectTags', 'hasTagIgnoringCase', 'soundManager', 'splitTagInput', cP + '\nreturn gestore;')([], (g) => { r = g(r); }, C.hasTagIgnoringCase, muto, C.splitTagInput)(invio(campo)); return r; }],
    'editor dei file di tag': [casellaCon(editor, 't.tagEditorPlaceholder'), (campo) => { let r = []; new Function('inputValue', 'countNewTagsIgnoringCase', 'uniqueTagsIgnoringCase', 'hasTagIgnoringCase', 'tagsRef', 'setTags', 'setInputValue', 'setDirty', 'soundManager', cE + '\nreturn aggiungiTag;')(campo.value, C.countNewTagsIgnoringCase, C.uniqueTagsIgnoringCase, C.hasTagIgnoringCase, { current: [] }, (g) => { r = g(r); }, () => { }, () => { }, muto)(); return r; }],
};

// ITALIANO: una casella di una riga: `value`, il cursore, e l'incolla del browser che cambia gli a capo in spazi.
//           `comando` = se document.execCommand funziona (nel programma sempre).
// ENGLISH: a single-line box: `value`, the caret, and the browser's paste turning line breaks into spaces.
//          `comando` = whether document.execCommand works (in the program always).
const incolla = (gestore, testo, { value = '', da = value.length, a = da, comando = true } = {}) => {
    const campo = { value, selectionStart: da, selectionEnd: a, eventi: 0, dispatchEvent(e) { if (e.type === 'input' && e.bubbles) campo.eventi++; return true; } };
    campo.setRangeText = (nuovo, i, f) => { campo.value = campo.value.slice(0, i) + nuovo + campo.value.slice(f); campo.selectionStart = campo.selectionEnd = i + nuovo.length; };
    const scrivi = (nuovo) => { campo.setRangeText(nuovo, campo.selectionStart, campo.selectionEnd); campo.eventi++; };
    globalThis.document = { execCommand: (nome, _, nuovo) => { if (!comando || nome !== 'insertText') return false; scrivi(nuovo); return true; } };
    let fermato = false;
    gestore?.({ clipboardData: { getData: () => testo }, preventDefault() { fermato = true; }, target: campo, currentTarget: campo });
    if (!fermato) scrivi(testo.replace(/[\r\n]+$/, '').replace(/\r\n|\r|\n/g, ' '));
    return { campo, fermato };
};

const ELENCO = '1girl\r\nsolo\r\nblue eyes\r\n';
for (const [nome, [input, premi]] of Object.entries(CASELLE)) {
    console.log(`\n--- ${nome} ---`);
    const chi = attributo(input, 'onPaste');
    dice('la casella ha il suo onPaste', 'incollaElencoTag', chi);
    const gestore = chi ? C[chi] : undefined;
    const { campo } = incolla(gestore, ELENCO);
    dice('un tag per riga: tre tag', ['1girl', 'solo', 'blue eyes'], premi(campo));
    dice('un elenco con le virgole: come prima', ['1girl', 'solo'], premi(incolla(gestore, '1girl, solo').campo));
}

console.log('\n--- la regola ---');
{
    const g = C.incollaElencoTag;
    const v = (testo, o) => { const r = incolla(g, testo, o); return [r.campo.value, r.fermato, r.campo.eventi]; };
    dice('l\'elenco si vede nella casella con le virgole, e React riceve l\'evento', ['1girl, solo, blue eyes', true, 1], v(ELENCO));
    dice('righe vuote, spazi e virgole in fondo alla riga: nessuna voce vuota', ['a, b, c d', true, 1], v('a,\r\n\r\n  b ,\n, c d\n'));
    dice('una riga con le sue virgole resta com\'e\'', ['a, b, c', true, 1], v('a, b\nc'));
    dice('al posto della selezione, dentro un testo gia\' scritto', ['cat, x, y, dog', true, 1], v('x\ny', { value: 'cat, OLD, dog', da: 5, a: 8 }));
    dice('se execCommand non va, il testo entra lo stesso (con l\'evento per React)', ['cat, x, y', true, 1], v('x\ny', { value: 'cat, ', comando: false }));
    dice('un tag solo con l\'a capo in fondo: lo fa il browser', ['1girl', false, 1], v('1girl\r\n'));
    dice('testo senza a capo: lo fa il browser', ['a, b', false, 1], v('a, b'));
    dice('solo a capo e virgole: lo fa il browser', false, incolla(g, ',\n,\n').fermato);
}

process.exit(esito());

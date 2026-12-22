/* ITALIANO: PROVA DELL'INCOLLA NELLA CASELLA DEI TAG CON DEL TESTO GIA' SCRITTO
   Scritto «red » nella casella di una card (o in quella delle trigger word) e incollato «dress» per
   completare il tag, entrava subito il tag «dress» e «red » restava nella casella: uscendo diventava un
   secondo tag. Nel .txt finivano due tag sbagliati, con le trigger su tutte le foto. Ora, con del testo
   nella casella, si incolla nel testo come in ogni altra casella: senza virgole ne' a capo lo fa il
   browser (cursore, selezione e Ctrl+Z del campo restano giusti); con un elenco si compone il testo
   intero, al posto del cursore o della selezione, e poi si divide in tag.
   A casella vuota non cambia niente: l'incollato entra subito.
   Si esegue il TagInput VERO di src/components/ui.tsx con un React finto, senza DOM.
   Uso:  node scripts/test-tag-input-paste-pending.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF PASTING INTO THE TAG BOX WITH TEXT ALREADY TYPED
   With "red " typed in a card's box (or in the trigger words' one) and "dress" pasted to complete the
   tag, the tag "dress" went in at once and "red " stayed in the box: on leaving it became a second tag.
   Two wrong tags ended up in the .txt, with triggers on every photo. Now, with text in the box, the paste
   goes into the text as in any other box: without commas or line breaks the browser does it (the field's
   caret, selection and Ctrl+Z stay right); with a list the whole text is composed, in place of the caret
   or the selection, and then split into tags.
   With an empty box nothing changes: what is pasted goes in at once.
   The REAL TagInput of src/components/ui.tsx runs with a fake React, no DOM.
   Usage:  node scripts/test-tag-input-paste-pending.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const testoUi = fs.readFileSync(path.join(radice, 'src/components/ui.tsx'), 'utf8');
const icone = [...testoUi.matchAll(/import\s*\{([^}]*)\}\s*from\s*'lucide-react'/g)].flatMap(m => m[1].split(',').map(s => s.trim().split(/\s+as\s+/)[0]).filter(Boolean));
const FINTI = {
    react: `
        const G = () => globalThis.__GANCI__;
        export const useState = (v) => { const S = G(); const i = S.i++; if (!(i in S.v)) S.v[i] = typeof v === 'function' ? v() : v; return [S.v[i], (x) => { S.v[i] = typeof x === 'function' ? x(S.v[i]) : x; }]; };
        export const useRef = (v) => { const S = G(); const i = S.i++; if (!(i in S.v)) S.v[i] = { current: v }; return S.v[i]; };
        export const useEffect = () => {};
        export default { useState, useRef, useEffect };`,
    jsx: "export const jsx = (type, props, key) => ({ type, props, key }); export const jsxs = jsx; export const Fragment = 'Fragment';",
    lucide: `const I = () => null; export const ${[...new Set(icone)].map(n => n + ' = I').join(', ')};`,
    suoni: 'export const soundManager = { pop(){}, click(){}, chime(){}, enabled: false };',
};
const finti = {
    name: 'finti',
    setup(b) {
        for (const [filtro, nome] of [[/^react$/, 'react'], [/^react\/jsx-runtime$/, 'jsx'], [/^lucide-react$/, 'lucide'], [/soundManager$/, 'suoni']]) b.onResolve({ filter: filtro }, () => ({ path: nome, namespace: 'finto' }));
        b.onLoad({ filter: /.*/, namespace: 'finto' }, (a) => ({ loader: 'js', contents: FINTI[a.path] }));
    },
};
const u = await esbuild.build({
    entryPoints: [path.join(radice, 'src/components/ui.tsx')], bundle: true, format: 'esm', platform: 'node', write: false,
    plugins: [finti], logLevel: 'silent', jsx: 'automatic', absWorkingDir: radice,
});
const UI = await import('data:text/javascript;base64,' + Buffer.from(u.outputFiles[0].text).toString('base64'));
const trova = (nodo) => {
    if (!nodo || typeof nodo !== 'object') return null;
    if (Array.isArray(nodo)) { for (const n of nodo) { const x = trova(n); if (x) return x; } return null; }
    return nodo.type === 'input' ? nodo : trova(nodo.props && nodo.props.children);
};

/* ITALIANO: scrive `testo`, seleziona da `da` a `a` (il cursore, in fondo se mancano) e incolla `appunti`.
   Se il gestore non ferma l'evento fa quello che fa Chromium: mette gli appunti al posto della selezione,
   con gli a capo ai bordi tolti. Poi, con `esci`, la casella perde il fuoco.
   ENGLISH: types `testo`, selects from `da` to `a` (the caret, at the end when missing) and pastes
   `appunti`. If the handler does not stop the event it does what Chromium does: puts the clipboard in
   place of the selection, with the line breaks at the edges removed. Then, with `esci`, the box loses focus. */
const incolla = (testo, appunti, { iniziali = ['cat'], da = testo.length, a = da, esci = false, isGlobal = false } = {}) => {
    globalThis.__GANCI__ = { i: 0, v: {} };
    let tags = [...iniziali];
    const campo = () => { globalThis.__GANCI__.i = 0; return trova(UI.TagInput({ tags, setTags: (n) => { tags = n; }, isGlobal, lang: 'en' })); };
    if (testo) campo().props.onChange({ target: { value: testo } });
    const c = campo();
    if (c.props.ref) c.props.ref.current = { value: testo, selectionStart: da, selectionEnd: a };
    let fermato = false;
    c.props.onPaste({ preventDefault() { fermato = true; }, clipboardData: { getData: () => appunti } });
    if (!fermato) campo().props.onChange({ target: { value: testo.slice(0, da) + appunti.replace(/^[\r\n]+|[\r\n]+$/g, '') + testo.slice(a) } });
    if (esci) campo().props.onBlur({ target: {} });
    return { tags, casella: campo().props.value, fermato };
};

console.log('\n--- «red » scritto, poi si incolla «dress» ---');
dice('niente entra ancora: il testo e\' «red dress» nella casella', { tags: ['cat'], casella: 'red dress', fermato: false }, incolla('red ', 'dress'));
dice('uscendo entra un solo tag, «red dress»', ['cat', 'red dress'], incolla('red ', 'dress', { esci: true }).tags);
dice('lo stesso nel riquadro delle trigger word', ['red dress'], incolla('red ', 'dress', { esci: true, iniziali: [], isGlobal: true }).tags);
dice('copiato con l\'a capo in fondo: lo stesso', ['cat', 'red dress'], incolla('red ', 'dress\r\n', { esci: true }).tags);
dice('a meta\' parola: si incolla li\'', ['cat', 'dark blue eyes'], incolla('dark eyes', 'blue ', { da: 5, esci: true }).tags);
dice('sopra una parola selezionata: la sostituisce', ['cat', 'green eyes'], incolla('blue eyes', 'green', { da: 0, a: 4, esci: true }).tags);

console.log('\n--- «red » scritto, poi si incolla un elenco ---');
dice('«dress, hat»: il primo completa il testo, la casella si svuota', { tags: ['cat', 'red dress', 'hat'], casella: '', fermato: true }, incolla('red ', 'dress, hat'));
dice('...anche un elenco con gli a capo', ['cat', 'red dress', 'hat'], incolla('red ', 'dress\r\nhat').tags);
dice('al posto di tutto il testo selezionato', { tags: ['cat', 'dress', 'hat'], casella: '', fermato: true }, incolla('red ', 'dress, hat', { da: 0, a: 4 }));
dice('un elenco che comincia con la virgola lascia intero il testo scritto', ['cat', 'red', 'hat'], incolla('red', ', hat').tags);
dice('a meta\' testo: l\'elenco va dove sta il cursore', ['cat', 'red dress', 'hat hair'], incolla('red hair', 'dress, hat ', { da: 4 }).tags);
dice('tag gia\' presenti: nessun doppione, la casella si svuota', { tags: ['cat', 'red dress'], casella: '', fermato: true }, incolla('Red ', 'dress, Cat', { iniziali: ['cat', 'red dress'] }));
// ITALIANO: qui unire darebbe «1girlsolo», e l'elenco entra subito: il testo scritto resta un tag a se' (come prima, uscendo).
// ENGLISH: joining here would give "1girlsolo", and the list goes in at once: the typed text stays its own tag (as before, on leaving).
dice('«1girl» senza spazio, poi «solo, smile»: tre tag, non «1girlsolo»', { tags: ['cat', '1girl', 'solo', 'smile'], casella: '', fermato: true }, incolla('1girl', 'solo, smile'));
dice('...ma «long_» piu\' «hair, smile» si completa', ['cat', 'long_hair', 'smile'], incolla('long_', 'hair, smile').tags);

console.log('\n--- quello che NON deve cambiare: casella vuota ---');
dice('«dress» entra subito', { tags: ['cat', 'dress'], casella: '', fermato: true }, incolla('', 'dress'));
dice('un elenco entra subito, senza doppioni', { tags: ['cat', 'a', 'b'], casella: '', fermato: true }, incolla('', 'a, b\nCat'));
dice('solo spazi nella casella: come vuota', ['cat', 'dress'], incolla('  ', 'dress').tags);

process.exit(esito());

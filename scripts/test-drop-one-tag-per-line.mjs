/* ITALIANO: PROVA DI UN ELENCO CON UN TAG PER RIGA TRASCINATO IN UNA CASELLA DEI TAG
   Il testo rilasciato in una casella lo inserisce il browser, e una casella di una riga cambia gli a capo in
   spazi: un elenco «1girl / solo / red dress» trascinato dal Blocco note diventava UN tag, «1girl solo red
   dress», mentre incollato dava tre tag. Ora rilasciaElencoTag (src/utils/tagCase.ts) mette le righe con le
   virgole, come fa incollaElencoTag per l'incolla.
   Si eseguono la regola VERA e l'onDrop scritto in tutte le caselle che aggiungono tag: le quattro con
   incollaElencoTag e il TagInput VERO di src/components/ui.tsx (card, trigger word) con un React finto. La
   casella e' finta e si comporta come Chromium (non provato dal vivo).
   Casi vicini: una riga sola resta al browser, i file restano all'importazione, l'evento sale fino alla
   finestra, il testo gia' scritto non si attacca.
   Uso:  node scripts/test-drop-one-tag-per-line.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF A ONE-TAG-PER-LINE LIST DRAGGED INTO A TAG BOX
   Text dropped in a box is inserted by the browser, and a single-line box turns line breaks into spaces: a
   list "1girl / solo / red dress" dragged from Notepad became ONE tag, "1girl solo red dress", while pasted it
   gave three. Now rilasciaElencoTag (src/utils/tagCase.ts) puts the lines in with commas, as incollaElencoTag
   does for the paste.
   The REAL rule and the onDrop written on all the boxes that add tags are run: the four with incollaElencoTag
   and the REAL TagInput of src/components/ui.tsx (cards, trigger words) with a fake React. The box is a fake
   that behaves like Chromium (not tried live).
   Neighbouring cases: a single line is left to the browser, files are left to the import, the event goes up to
   the window, text already typed is not glued.
   Usage:  node scripts/test-drop-one-tag-per-line.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const leggi = (f) => fs.readFileSync(path.join(radice, f), 'utf8');
const importa = async (opzioni) => {
    const u = await esbuild.build({ bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent', absWorkingDir: radice, ...opzioni });
    return import('data:text/javascript;base64,' + Buffer.from(u.outputFiles[0].text).toString('base64'));
};
const C = await importa({ entryPoints: [path.join(radice, 'src/utils/tagCase.ts')] });

const testoUi = leggi('src/components/ui.tsx');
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
const UI = await importa({
    entryPoints: [path.join(radice, 'src/components/ui.tsx')], jsx: 'automatic', plugins: [{
        name: 'finti',
        setup(b) {
            for (const [filtro, nome] of [[/^react$/, 'react'], [/^react\/jsx-runtime$/, 'jsx'], [/^lucide-react$/, 'lucide'], [/soundManager$/, 'suoni']]) b.onResolve({ filter: filtro }, () => ({ path: nome, namespace: 'finto' }));
            b.onLoad({ filter: /.*/, namespace: 'finto' }, (a) => ({ loader: 'js', contents: FINTI[a.path] }));
        },
    }],
});
const trova = (nodo) => {
    if (!nodo || typeof nodo !== 'object') return null;
    if (Array.isArray(nodo)) { for (const n of nodo) { const x = trova(n); if (x) return x; } return null; }
    return nodo.type === 'input' ? nodo : trova(nodo.props && nodo.props.children);
};

/* ITALIANO: rilascia `testo` su una casella con `value` dentro. Il cursore sta all'inizio e la casella non ha il
   fuoco, come prima di un rilascio; il comando insertText scrive solo nella casella col fuoco. Se il gestore non
   annulla il rilascio fa il browser: a capo in spazi, fuoco alla casella, evento input.
   ENGLISH: drops `testo` on a box with `value` in it. The caret is at the start and the box is not focused, as
   before a drop; the insertText command writes only into the focused box. If the handler does not cancel the
   drop the browser does it: line breaks into spaces, focus to the box, input event. */
const rilascia = (gestore, testo, { value = '', file = false, comando = true, onInput = null } = {}) => {
    let conFuoco = null;
    const campo = { value, selectionStart: 0, selectionEnd: 0, eventi: 0,
        focus() { conFuoco = campo; },
        setSelectionRange(i, f) { campo.selectionStart = i; campo.selectionEnd = f; },
        dispatchEvent(e) { if (e.type === 'input' && e.bubbles) { campo.eventi++; onInput?.(campo); } return true; },
        setRangeText(nuovo, i, f) { campo.value = campo.value.slice(0, i) + nuovo + campo.value.slice(f); campo.selectionStart = campo.selectionEnd = i + nuovo.length; } };
    const scrivi = (nuovo) => { campo.setRangeText(nuovo, campo.selectionStart, campo.selectionEnd); campo.eventi++; onInput?.(campo); };
    globalThis.document = { execCommand: (nome, _, nuovo) => { if (!comando || nome !== 'insertText' || conFuoco !== campo) return false; scrivi(nuovo); return true; } };
    let fermato = false, propagazioneFermata = false;
    gestore?.({
        dataTransfer: { types: file ? ['Files', 'text/plain'] : ['text/plain'], files: file ? [{ name: 'a.png' }] : [], getData: (tipo) => (/^text(\/plain)?$/.test(tipo) ? testo : '') },
        preventDefault() { fermato = true; }, stopPropagation() { propagazioneFermata = true; }, target: campo, currentTarget: campo,
    });
    if (!fermato && !file) { campo.focus(); campo.setSelectionRange(campo.value.length, campo.value.length); scrivi(testo.replace(/[\r\n]+$/, '').replace(/\r\n|\r|\n/g, ' ')); }
    return { campo, fermato, propagazioneFermata, fuoco: conFuoco === campo };
};

const ELENCO = '1girl\r\nsolo\r\nred dress\r\n';
const TRE = ['1girl', 'solo', 'red dress'];

console.log('\n--- le caselle semplici (visualizzatore, pannello in blocco, tag del progetto, editor dei file di tag) ---');
const inputDi = (sorgente) => [...sorgente.matchAll(/<input\b[\s\S]*?\/>/g)].map(m => m[0]);
let caselle = 0;
for (const [f, attese] of [['src/App.tsx', 2], ['src/components/Lightbox.tsx', 1], ['src/components/TagFileEditor.tsx', 1]]) {
    const conIncolla = inputDi(leggi(f)).filter(x => x.includes('onPaste={incollaElencoTag}'));
    dice(f + ': le caselle con l\'incolla degli elenchi', attese, conIncolla.length);
    for (const x of conIncolla) {
        caselle++;
        const nome = (/placeholder=\{t\.(\w+)\}/.exec(x) || [])[1];
        const chi = (/onDrop=\{(\w+)\}/.exec(x) || [])[1];
        dice(nome + ': ha anche il suo onDrop', 'rilasciaElencoTag', chi);
        dice(nome + ': un tag per riga, tre tag', TRE, C.splitTagInput(rilascia(chi ? C[chi] : null, ELENCO).campo.value));
    }
}
dice('caselle semplici provate', 4, caselle);

console.log('\n--- la casella delle card e delle trigger word (TagInput vero) ---');
const inTagInput = (testo, { iniziali = [], scritto = '', isGlobal = false, uscita = 'Invio', file = false } = {}) => {
    globalThis.__GANCI__ = { i: 0, v: {} };
    let tags = [...iniziali];
    const casella = () => { globalThis.__GANCI__.i = 0; return trova(UI.TagInput({ tags, setTags: (n) => { tags = n; }, isGlobal, lang: 'en' })); };
    if (scritto) casella().props.onChange({ target: { value: scritto } });
    const r = rilascia(casella().props.onDrop, testo, { value: scritto, file, onInput: (campo) => casella().props.onChange({ target: { value: campo.value } }) });
    const vista = casella().props.value;
    if (uscita === 'Invio') casella().props.onKeyDown({ key: 'Enter', preventDefault() { }, target: r.campo });
    else casella().props.onBlur({ target: {} });
    return { tags, vista, fermato: r.fermato };
};
dice('un tag per riga: si vede con le virgole, Invio da\' tre tag', { tags: TRE, vista: '1girl, solo, red dress', fermato: true }, inTagInput(ELENCO));
dice('...anche uscendo dalla casella', TRE, inTagInput(ELENCO, { uscita: 'fuori' }).tags);
dice('...e nel riquadro delle trigger word', TRE, inTagInput(ELENCO, { isGlobal: true }).tags);
dice('un tag gia\' presente non si ripete', ['solo', '1girl', 'red dress'], inTagInput(ELENCO, { iniziali: ['solo'] }).tags);
dice('con «cat» gia\' scritto: quattro tag, niente parole attaccate', ['cat', ...TRE], inTagInput(ELENCO, { scritto: 'cat' }).tags);
dice('una riga sola: la inserisce il browser', { tags: ['red dress'], vista: 'red dress', fermato: false }, inTagInput('red dress'));
dice('un file: la casella non lo tocca', { tags: [], vista: '', fermato: false }, inTagInput(ELENCO, { file: true }));

console.log('\n--- la regola ---');
{
    const g = C.rilasciaElencoTag;
    const v = (testo, o) => { const r = rilascia(g, testo, o); return [r.campo.value, r.fermato, r.campo.eventi]; };
    dice('la regola c\'e\'', 'function', typeof g);
    dice('le righe entrano con le virgole, e React riceve l\'evento', ['1girl, solo, red dress', true, 1], v(ELENCO));
    dice('righe vuote e virgole in fondo: nessuna voce vuota', ['a, b, c d', true, 1], v('a,\r\n\r\n  b ,\n, c d\n'));
    dice('in fondo al testo gia\' scritto, separate', ['cat, x, y', true, 1], v('x\ny', { value: 'cat' }));
    dice('...senza una seconda virgola se c\'e\' gia\'', [['cat, x, y', true, 1], ['cat,x, y', true, 1]], [v('x\ny', { value: 'cat, ' }), v('x\ny', { value: 'cat,' })]);
    dice('se execCommand non va, il testo entra lo stesso', ['cat, x, y', true, 1], v('x\ny', { value: 'cat', comando: false }));
    dice('una riga con l\'a capo in fondo, o con le virgole: lo fa il browser', [['1girl', false, 1], ['a, b', false, 1]], [v('1girl\r\n'), v('a, b')]);
    const r = rilascia(g, ELENCO);
    dice('la casella prende il fuoco, e l\'evento sale fino alla finestra (velo spento)', [true, false], [r.fuoco, r.propagazioneFermata]);
    const f = rilascia(g, ELENCO, { file: true });
    dice('dei file: niente, li importa la finestra', ['', false, false], [f.campo.value, f.fermato, f.propagazioneFermata]);
}

process.exit(esito());

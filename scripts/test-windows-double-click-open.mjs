/* ITALIANO: PROVA DEL DOPPIO CLIC SUI PULSANTI «STATISTICHE» E «VISUALIZZA TUTTI I TAG DEL PROGETTO»
   Il primo clic apre la finestra, e il secondo cadeva su quello che adesso sta sotto il puntatore: lo sfondo scuro,
   che la richiudeva (su uno schermo largo 1920 «Statistiche» faceva solo un lampo), oppure «Pulisci tag
   inutilizzati», che toglieva i tag senza chiedere. Ora le due finestre ignorano i clic che continuano quello con cui
   sono state aperte (detail 2, 3...), fino al primo clic nuovo, a ogni apertura. E' la regola del visualizzatore
   (vedi test-lightbox-double-click-open.mjs).
   React VERO (produzione) su un DOM finto, con i pulsanti, gli hook e gli sfondi VERI ritagliati da src/App.tsx.
   Uso:  node scripts/test-windows-double-click-open.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE DOUBLE CLICK ON "STATISTICS" AND "VIEW ALL PROJECT TAGS"
   The first click opens the window, and the second one landed on whatever is now under the pointer: the dark backdrop,
   which closed it again (on a 1920-wide screen "Statistics" only flashed), or "Clean unused tags", which removed the
   tags without asking. Now the two windows ignore the clicks that continue the one that opened them (detail 2, 3...),
   up to the first new click, at every opening. It is the viewer's rule (see test-lightbox-double-click-open.mjs).
   REAL React (production) on a fake DOM, with the REAL buttons, hooks and backdrops cut out of src/App.tsx.
   Usage:  node scripts/test-windows-double-click-open.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8').replace(/\r\n/g, '\n');
const taglia = (nome, regola) => {
    const m = regola.exec(sorgente);
    if (!m) { console.log(`NO  ${nome}: non trovato in src/App.tsx`); process.exit(1); }
    return m[1];
};
// ITALIANO: gli hook delle due finestre = le righe `const nome = useQualcosa(...)` fra i loro stati e il primo stato dopo.
// ENGLISH: the hooks of the two windows = the `const name = useSomething(...)` lines between their states and the next state.
const hook = taglia('gli hook delle finestre', /const \[isGlobalTagManagerOpen, setIsGlobalTagManagerOpen\] = useState\(false\);\n([\s\S]*?)\n    const \[isTagSuggestionsOpen/)
    .split('\n').filter(r => !/^\s*\/\//.test(r)).join('\n');
const apriTag = taglia('il pulsante dei tag del progetto', /<button\s+onClick=(\{\(\) => setIsGlobalTagManagerOpen\(true\)\})/);
const apriStatistiche = taglia('il pulsante Statistiche', /<button onClick=(\{\(\) => \{ setIsStatsOpen\(true\);[^\n]*?\}\}) disabled/);
const sfondoTag = taglia('lo sfondo dei tag del progetto', /\{isGlobalTagManagerOpen && \(\n\s*(<div [^\n]*>)\n/);
const sfondoStatistiche = taglia('lo sfondo delle Statistiche', /\{isStatsOpen && \(\n\s*(<div [^\n]*>)\n/);
const riquadroTag = taglia('il riquadro dei tag del progetto', /\{isGlobalTagManagerOpen && \(\n[^\n]*\n\s*(<div [^\n]*>)\n/);
const pulisci = taglia('il pulsante «Pulisci tag inutilizzati»', /<button\s+onClick=(\{handleCleanUnusedTags\})/);

// --- DOM finto minimo (vedi test-lightbox-double-click-open.mjs) / minimal fake DOM
class Nodo {
    constructor(doc, tipo, nome) { this.ownerDocument = doc; this.nodeType = tipo; this.nodeName = nome; this.childNodes = []; this.parentNode = null; this._asc = []; }
    get firstChild() { return this.childNodes[0] || null; }
    get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
    get nextSibling() { const p = this.parentNode; return p ? p.childNodes[p.childNodes.indexOf(this) + 1] || null : null; }
    get previousSibling() { const p = this.parentNode; return p ? p.childNodes[p.childNodes.indexOf(this) - 1] || null : null; }
    appendChild(f) { return this.insertBefore(f, null); }
    insertBefore(f, rif) { if (f.parentNode) f.parentNode.removeChild(f); const i = rif ? this.childNodes.indexOf(rif) : this.childNodes.length; this.childNodes.splice(i, 0, f); f.parentNode = this; return f; }
    removeChild(f) { const i = this.childNodes.indexOf(f); if (i >= 0) this.childNodes.splice(i, 1); f.parentNode = null; return f; }
    contains(altro) { for (let n = altro; n; n = n.parentNode) if (n === this) return true; return false; }
    addEventListener(tipo, fn, opz) { this._asc.push({ tipo, fn, cattura: opz === true || !!(opz && opz.capture) }); }
    removeEventListener(tipo, fn, opz) { const cattura = opz === true || !!(opz && opz.capture); this._asc = this._asc.filter(a => !(a.tipo === tipo && a.fn === fn && a.cattura === cattura)); }
    set textContent(v) { this.childNodes.forEach(c => { c.parentNode = null; }); this.childNodes = []; if (v) this.appendChild(new Testo(this.ownerDocument, String(v))); }
    get textContent() { return this.childNodes.map(c => c.textContent).join(''); }
}
class Testo extends Nodo { constructor(doc, v) { super(doc, 3, '#text'); this.nodeValue = v; } get textContent() { return this.nodeValue; } set textContent(v) { this.nodeValue = v; } }
class Elemento extends Nodo {
    constructor(doc, tag) { super(doc, 1, tag.toUpperCase()); this.tagName = tag.toUpperCase(); this.namespaceURI = 'http://www.w3.org/1999/xhtml'; this.attr = {}; this.style = {}; }
    setAttribute(k, v) { this.attr[k] = String(v); } removeAttribute(k) { delete this.attr[k]; } getAttribute(k) { return k in this.attr ? this.attr[k] : null; } hasAttribute(k) { return k in this.attr; }
}
class Documento extends Nodo {
    constructor() { super(null, 9, '#document'); this.documentElement = new Elemento(this, 'html'); this.body = new Elemento(this, 'body'); this.appendChild(this.documentElement); this.documentElement.appendChild(this.body); this.activeElement = this.body; }
    createElement(tag) { return new Elemento(this, tag); }
    createElementNS(_ns, tag) { return new Elemento(this, tag); }
    createTextNode(v) { return new Testo(this, v); }
    createComment(v) { const n = new Nodo(this, 8, '#comment'); n.nodeValue = v; return n; }
}
const document = new Documento();
document.defaultView = globalThis;
globalThis.window = globalThis;
globalThis.document = document;
globalThis.HTMLElement = Elemento;
globalThis.HTMLIFrameElement = class {};
globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};

const riposo = (ms = 30) => new Promise(r => setTimeout(r, ms));
// ITALIANO: un clic vero = pressione, rilascio e click con lo stesso «detail» (2 = secondo di un doppio clic,
//           0 = da tastiera), consegnati come fa il browser: cattura dall'alto, poi bolla.
// ENGLISH: a real click = press, release and click with the same "detail" (2 = second of a double click,
//          0 = from the keyboard), delivered as the browser does: capture from the top, then bubble.
async function clic(bersaglio, detail) {
    for (const tipo of detail === 0 ? ['click'] : ['mousedown', 'mouseup', 'click']) {
        const catena = []; for (let n = bersaglio; n; n = n.parentNode) catena.push(n);
        const ev = { type: tipo, detail, target: bersaglio, srcElement: bersaglio, bubbles: true, cancelable: true, isTrusted: true, timeStamp: Date.now(), button: 0, buttons: 1, clientX: 5, clientY: 5,
            defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this._stop = true; }, getModifierState() { return false; }, composedPath() { return catena; } };
        for (const cattura of [true, false]) {
            for (const n of cattura ? [...catena].reverse() : catena) {
                if (ev._stop) break;
                for (const a of [...n._asc]) {
                    if (a.tipo !== tipo || a.cattura !== cattura) continue;
                    ev.currentTarget = n; globalThis.event = ev;
                    a.fn.call(n, ev);
                    globalThis.event = undefined;
                    await Promise.resolve(); await Promise.resolve();
                }
            }
        }
    }
    await riposo();
}

const pacco = await esbuild.build({
    stdin: { resolveDir: radice, loader: 'tsx', contents: `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as sfondi from './src/utils/backdropClose.ts';
const { useChiusuraSfondo, useIgnoraClicDiApertura } = sfondi as any;
const soundManager = { pop() {} };
const isDarkMode = true;
export const stato: any = { puliti: 0 };
function Programma() {
    const [isStatsOpen, setIsStatsOpen] = useState(false);
    const [isGlobalTagManagerOpen, setIsGlobalTagManagerOpen] = useState(false);
    const [, ridisegna] = useState(0);
${hook}
    const handleCleanUnusedTags = () => { stato.puliti++; ridisegna(n => n + 1); };
    Object.assign(stato, { tag: isGlobalTagManagerOpen, statistiche: isStatsOpen,
        chiudi: () => { setIsStatsOpen(false); setIsGlobalTagManagerOpen(false); } });
    return <div>
        <button title="apri tag" onClick=${apriTag}>x</button>
        <button title="apri statistiche" onClick=${apriStatistiche}>x</button>
        {isGlobalTagManagerOpen && (${sfondoTag}${riquadroTag}<button title="pulisci" onClick=${pulisci}>x</button></div></div>)}
        {isStatsOpen && (${sfondoStatistiche}<div title="dentro">x</div></div>)}
    </div>;
}
export const monta = (c: any) => createRoot(c).render(<Programma />);
` },
    bundle: true, format: 'cjs', platform: 'node', write: false, logLevel: 'error', define: { 'process.env.NODE_ENV': '"production"' },
});
const modulo = { exports: {} };
new Function('module', 'exports', 'require', pacco.outputFiles[0].text)(modulo, modulo.exports, createRequire(path.join(radice, 'package.json')));
const { monta, stato } = modulo.exports;
const contenitore = document.createElement('div');
document.body.appendChild(contenitore);
monta(contenitore);
await riposo();

const trova = (f, n = contenitore) => { if (n.nodeType === 1 && f(n)) return n; for (const c of n.childNodes) { const x = trova(f, c); if (x) return x; } return null; };
const titolo = (x) => trova(n => n.attr.title === x);
const sfondo = () => trova(n => String(n.attr.class || n.className || '').includes('fixed inset-0'));
// ITALIANO: un elemento che non c'e' piu' (finestra gia' richiusa) non riceve clic.
// ENGLISH: an element that is gone (window already closed) gets no click.
const premi = async (cerca, detail) => { const n = cerca(); if (n) await clic(n, detail); };

for (const [nome, apri, chiave] of [['Statistiche', 'apri statistiche', 'statistiche'], ['tag del progetto', 'apri tag', 'tag']]) {
    const riapri = async (detail = 1) => { stato.chiudi(); await riposo(); await clic(titolo(apri), detail); };
    console.log(`\n--- ${nome} ---`);
    await riapri();
    dice('il primo clic apre la finestra', true, stato[chiave]);
    await premi(sfondo, 2);
    dice('il secondo, sullo sfondo, non la richiude', true, stato[chiave]);
    await premi(sfondo, 3);
    dice('nemmeno il terzo', true, stato[chiave]);
    await premi(sfondo, 1);
    dice('un clic nuovo sullo sfondo la chiude', false, stato[chiave]);
    await riapri();
    await premi(sfondo, 2);
    dice('riaperta: la protezione riparte', true, stato[chiave]);
    await riapri(0);
    await premi(sfondo, 1);
    dice('aperta con la tastiera, il primo clic sullo sfondo la chiude', false, stato[chiave]);
}

console.log('\n--- «Pulisci tag inutilizzati» sotto il puntatore ---');
const pannello = async () => { stato.chiudi(); await riposo(); stato.puliti = 0; await clic(titolo('apri tag'), 1); };
const bottone = () => titolo('pulisci');
await pannello();
await premi(bottone, 2);
dice('il secondo clic del doppio clic non toglie i tag', [0, true], [stato.puliti, stato.tag]);
await premi(bottone, 1);
dice('un clic nuovo vale', 1, stato.puliti);
await premi(bottone, 2);
dice('e quello veloce subito dopo vale anche lui', 2, stato.puliti);
await pannello();
await premi(bottone, 2);
dice('riaprendo il pannello la protezione riparte', 0, stato.puliti);
await pannello();
await premi(bottone, 0);
dice('Invio o Spazio sul pulsante valgono subito', 1, stato.puliti);

process.exit(esito());

/* ITALIANO: BANCO DI PROVA DEI CLIC: React VERO (produzione) su un DOM finto minimo, con i clic consegnati come fa il browser:
   prima in cattura da window giu' fino all'elemento, poi in bolla fino a window. Serve alle prove dei doppi clic, dove
   conta `detail` (2 = secondo di un doppio clic, 0 = da tastiera). Nessuna finestra.
   Non e' una prova: run-tests.mjs lancia solo i file test-*.mjs.

   ENGLISH: CLICK TEST BENCH: REAL React (production) on a minimal fake DOM, with clicks delivered as the browser does: first
   in capture from window down to the element, then bubbling up to window. It serves the double-click tests, where
   `detail` matters (2 = second of a double click, 0 = from the keyboard). No window.
   It is not a test: run-tests.mjs only runs the test-*.mjs files. */

import * as esbuild from 'esbuild';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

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
export const document = new Documento();
document.defaultView = globalThis;
globalThis.window = globalThis;
globalThis.document = document;
globalThis.HTMLElement = Elemento;
Elemento.prototype.focus = function () { };
globalThis.localStorage = { getItem: () => null, setItem() { }, removeItem() { } };
globalThis.HTMLIFrameElement = class {};
// ITALIANO: gli ascoltatori messi su window.  ENGLISH: the listeners put on window.
const finestra = new Nodo(null, 0, '#window');
globalThis.addEventListener = (...a) => finestra.addEventListener(...a);
globalThis.removeEventListener = (...a) => finestra.removeEventListener(...a);

// ITALIANO: dopo il tempo aspetta anche i disegni di React contando i giri del ciclo degli eventi (in Node React lavora con
// setImmediate): con il PC occupato il timer del programma e questo scattano insieme, prima del disegno.
// ENGLISH: after the time it also waits for React's redraws by counting event-loop turns (in Node React works with
// setImmediate): on a busy PC the program's timer and this one fire together, before the redraw.
export const riposo = async (ms = 30) => {
    await new Promise(r => setTimeout(r, ms));
    for (let i = 0; i < 50; i++) await new Promise(r => setImmediate(r));
};
export async function clic(bersaglio, detail) {
    for (const tipo of detail === 0 ? ['click'] : ['mousedown', 'mouseup', 'click']) {
        const catena = []; for (let n = bersaglio; n; n = n.parentNode) catena.push(n);
        catena.push(finestra);
        const ev = { type: tipo, detail, target: bersaglio, srcElement: bersaglio, bubbles: true, cancelable: true, isTrusted: true, timeStamp: Date.now(), button: 0, buttons: 1, clientX: 5, clientY: 5,
            defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this._stop = true; }, getModifierState() { return false; }, composedPath() { return catena; } };
        for (const cattura of [true, false]) {
            for (const n of cattura ? [...catena].reverse() : catena) {
                if (ev._stop) break;
                for (const a of n._asc.filter(x => x.tipo === tipo && x.cattura === cattura)) {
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

/* ITALIANO: compila `contents` (tsx, con gli import dalla radice del repo), che esporta `monta(contenitore)`, lo monta e
   torna quello che esporta piu' `tutti(f)` = gli elementi a schermo che soddisfano `f`.
   ENGLISH: compiles `contents` (tsx, with imports from the repo root), which exports `monta(container)`, mounts it and
   returns what it exports plus `tutti(f)` = the elements on screen that satisfy `f`. */
export const montaProgramma = async (contents) => {
    const pacco = await esbuild.build({ stdin: { resolveDir: radice, loader: 'tsx', contents }, bundle: true, format: 'cjs', platform: 'node', write: false, logLevel: 'error', define: { 'process.env.NODE_ENV': '"production"' } });
    const modulo = { exports: {} };
    new Function('module', 'exports', 'require', pacco.outputFiles[0].text)(modulo, modulo.exports, createRequire(path.join(radice, 'package.json')));
    const contenitore = document.createElement('div');
    document.body.appendChild(contenitore);
    modulo.exports.monta(contenitore);
    await riposo();
    const tutti = (f, n = contenitore, trovati = []) => { if (n.nodeType === 1 && f(n)) trovati.push(n); n.childNodes.forEach(x => tutti(f, x, trovati)); return trovati; };
    return { ...modulo.exports, tutti };
};

/* ITALIANO: PROVA DEL DOPPIO CLIC SU UNA FOTO DELLA GALLERIA
   Il primo clic apre il visualizzatore a tutto schermo, e il secondo cadeva su quello che adesso sta sotto il
   puntatore: sulle schede piu' a destra la colonna dei tag, dove toglieva o aggiungeva un tag alla foto senza
   avviso; altrove ingrandiva la foto o passava a quella accanto. Ora il visualizzatore ignora i clic che
   continuano quello con cui e' stato aperto (detail 2, 3...), fino al primo clic nuovo.
   React VERO (produzione) su un DOM finto, con la GalleryCard, il handleCardClick e il Lightbox VERI.
   Uso:  node scripts/test-lightbox-double-click-open.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE DOUBLE CLICK ON A GALLERY PHOTO
   The first click opens the full-screen viewer, and the second one landed on whatever is now under the pointer:
   on the rightmost cards the tag column, where it removed or added a tag on the photo with no notice; elsewhere it
   zoomed the photo or moved to the next one. Now the viewer ignores the clicks that continue the one that opened
   it (detail 2, 3...), up to the first new click.
   REAL React (production) on a fake DOM, with the REAL GalleryCard, handleCardClick and Lightbox.
   Usage:  node scripts/test-lightbox-double-click-open.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8').replace(/\r\n/g, '\n');
const clicScheda = /const handleCardClick = (useCallback\(\(id: string\) => \{[\s\S]*?\n    \}, \[\]\));/.exec(sorgente);
if (!clicScheda) { console.log('NO  handleCardClick non trovato in src/App.tsx'); process.exit(1); }

// --- DOM finto minimo (vedi test-settings-help-click-outside.mjs) / minimal fake DOM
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
    getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 100 }; }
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
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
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

const testiGrezzi = { name: 'raw', setup(b) {
    b.onResolve({ filter: /\?raw$/ }, a => ({ path: a.path, namespace: 'raw' }));
    b.onLoad({ filter: /.*/, namespace: 'raw' }, () => ({ contents: 'export default ""', loader: 'js' }));
    b.onLoad({ filter: /src[\\/]App\.tsx$/ }, a => ({ contents: fs.readFileSync(a.path, 'utf8') + '\nexport { GalleryCard };', loader: 'tsx' }));
} };
const pacco = await esbuild.build({
    stdin: { resolveDir: radice, loader: 'tsx', contents: `
import React, { useState, useCallback, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { GalleryCard } from './src/App.tsx';
import { Lightbox } from './src/components/Lightbox.tsx';
import { translations } from './src/constants.ts';
const soundManager = { click() {} };
const n = () => {};
const t = translations.it;
const foto = ['a', 'b', 'c'].map(id => ({ id, tags: ['1girl', 'solo', 'smile'], originalTags: ['1girl', 'solo', 'smile'], thumb: id + '.png', file: new File(['x'], id + '.png'), width: 2048, height: 2048 }));
export const stato: any = {};
function Programma() {
    const [images, setImages] = useState<any[]>(foto);
    const [selectedImageId, setSelectedImageId] = useState<any>(null);
    const [selectedForBulk, setSelectedForBulk] = useState<any[]>([]);
    const selectedForBulkRef = useRef(selectedForBulk);
    selectedForBulkRef.current = selectedForBulk;
    const handleCardClick = ${clicScheda[1]};
    const i = images.findIndex(x => x.id === selectedImageId);
    Object.assign(stato, { aperta: selectedImageId, scelte: selectedForBulk, tag: Object.fromEntries(images.map(x => [x.id, x.tags.join(', ')])),
        chiudi: () => setSelectedImageId(null), scegli: setSelectedForBulk, rimetti: () => setImages(foto) });
    return <div>
        {images.map(img => <GalleryCard key={img.id} img={img} isDarkMode viewMode="square" lang="it" t={t} isSelected={false} copiedCount={0} onCardClick={handleCardClick} onSelectToggle={n} onTrash={n} onClose={n} onCopy={n} onPaste={n} onUpdateTags={n} />)}
        {selectedImageId && <Lightbox image={images[i]} onClose={() => setSelectedImageId(null)} updateTags={(id: any, tags: any) => setImages(p => p.map(x => x.id === id ? { ...x, tags } : x))}
            allTags={['1girl', 'solo', 'smile', 'hat']} t={t} onNext={() => setSelectedImageId(images[i + 1].id)} onPrev={() => setSelectedImageId(images[i - 1].id)} hasNext={i < images.length - 1} hasPrev={i > 0}
            slideDirection={null} showNotification={n} updateOriginalTags={n} dirHandle={null} isDarkMode onMoveToTrash={n} imageIndex={i} imageCount={images.length} lang="it" globalTriggers={[]} />}
    </div>;
}
export const monta = (c: any) => createRoot(c).render(<Programma />);
` },
    bundle: true, format: 'cjs', platform: 'node', write: false, logLevel: 'error', plugins: [testiGrezzi],
    loader: { '.png': 'dataurl', '.svg': 'dataurl', '.css': 'empty' }, define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
});
const modulo = { exports: {} };
new Function('module', 'exports', 'require', pacco.outputFiles[0].text)(modulo, modulo.exports, createRequire(path.join(radice, 'package.json')));
const { monta, stato } = modulo.exports;
const contenitore = document.createElement('div');
document.body.appendChild(contenitore);
monta(contenitore);
await riposo();

const trova = (f, n = contenitore) => { if (n.nodeType === 1 && f(n)) return n; for (const c of n.childNodes) { const x = trova(f, c); if (x) return x; } return null; };
const classe = (n) => String(n.attr.class || n.className || '');
const sfondo = () => trova(n => classe(n).includes('fixed inset-0 z-[100]'));
const nel = (f) => { const s = sfondo(); const x = s && trova(f, s); if (!x) { console.log('NO  elemento del visualizzatore non trovato'); process.exit(1); } return x; };
const scheda = (id) => trova(n => n.tagName === 'IMG' && n.attr.alt === 'Preview' && n.attr.src === id + '.png');
const etichetta = (tag) => nel(n => n.tagName === 'BUTTON' && (n.attr.title === tag || String(n.attr.title).startsWith(tag + ' —')));
const avanti = () => nel(n => n.tagName === 'BUTTON' && classe(n).includes('right-4 top-1/2'));
const immagine = () => nel(n => classe(n).includes('cursor-zoom-'));
const ingrandita = () => classe(immagine()).includes('cursor-zoom-out');
const apri = async (id = 'a') => { stato.chiudi(); stato.scegli([]); stato.rimetti(); await riposo(); await clic(scheda(id), 1); };
const INIZIO = '1girl, solo, smile';

console.log('\n--- il secondo clic del doppio clic che ha aperto la foto ---');
await apri();
dice('il primo clic apre la foto', 'a', stato.aperta);
await clic(etichetta('smile'), 2);
dice('su un tag della foto: il tag resta', INIZIO, stato.tag.a);
await clic(etichetta('smile'), 3);
dice('anche il terzo clic di fila non lo toglie', INIZIO, stato.tag.a);
await apri();
await clic(etichetta('hat'), 2);
dice('su un tag delle altre foto: non viene aggiunto', INIZIO, stato.tag.a);
await apri();
await clic(immagine(), 2);
dice('sulla foto: non si ingrandisce', false, ingrandita());
await apri();
await clic(avanti(), 2);
dice('sulla freccia: resta la foto aperta', 'a', stato.aperta);
await apri();
await clic(sfondo(), 2);
dice('sullo sfondo: la foto non si richiude', 'a', stato.aperta);
await apri();
await riposo(700);
await clic(etichetta('smile'), 2);
dice('doppio clic lento (Windows lo lascia allungare oltre mezzo secondo): il tag resta', INIZIO, stato.tag.a);

console.log('\n--- i clic voluti funzionano come prima ---');
await apri();
await clic(etichetta('smile'), 1);
dice('un clic nuovo, subito dopo l\'apertura, toglie il tag', '1girl, solo', stato.tag.a);
await clic(etichetta('solo'), 2);
dice('e quello veloce subito dopo vale anche lui', '1girl', stato.tag.a);
await apri();
await clic(etichetta('smile'), 2); await clic(etichetta('smile'), 1);
dice('dopo il doppio clic di apertura il primo clic nuovo vale', '1girl, solo', stato.tag.a);
await apri();
await clic(avanti(), 1); await clic(avanti(), 2);
dice('due clic veloci sulla freccia: avanti di due foto', 'c', stato.aperta);
await clic(etichetta('smile'), 2);
dice('cambiando foto con le frecce la guardia non riparte', '1girl, solo', stato.tag.c);
await apri();
await clic(etichetta('smile'), 0); await clic(etichetta('solo'), 2);
dice('Invio o Spazio su un\'etichetta (detail 0) valgono, e poi anche i clic veloci', '1girl', stato.tag.a);
await apri();
await clic(sfondo(), 1);
dice('un clic nuovo sullo sfondo chiude', null, stato.aperta);
await clic(scheda('b'), 1); await clic(etichetta('smile'), 2);
dice('riaprendo un\'altra foto la guardia riparte', ['b', INIZIO], [stato.aperta, stato.tag.b]);
stato.chiudi(); stato.scegli(['c']); await riposo();
await clic(scheda('a'), 1); await clic(scheda('a'), 2);
dice('con una selezione in corso il doppio clic sceglie e toglie la foto, senza aprirla', [null, ['c']], [stato.aperta, stato.scelte]);

process.exit(esito());

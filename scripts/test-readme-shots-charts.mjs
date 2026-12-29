/*
 * ITALIANO: il controllo dello scatto 06 (statistiche) di scripts/make-readme-shots.mjs va provato sui
 *   grafici VERI: qui si ritagliano la torta e le barre da src/App.tsx, le disegna il Recharts
 *   installato su una piccola pagina finta (nessuna finestra) e su quella pagina gira il controllo
 *   vero. Prima le scritte della torta si cercavano dentro ".recharts-pie-labels", ma Recharts le
 *   sposta in un altro gruppo dell'svg: il controllo ne contava sempre zero, lo scatto non si faceva
 *   mai e lo script si fermava. La prova con il documento finto (test-readme-shots-ready.mjs) non
 *   poteva accorgersene.
 * ENGLISH: the check of shot 06 (statistics) in scripts/make-readme-shots.mjs must be tested on the
 *   REAL charts: the pie and the bars are cut out of src/App.tsx, the installed Recharts draws them on
 *   a small fake page (no window) and the real check runs on that page. The pie labels used to be
 *   looked for inside ".recharts-pie-labels", but Recharts moves them to another group of the svg: the
 *   check always counted zero, the shot was never taken and the script stopped. The test on the fake
 *   document (test-readme-shots-ready.mjs) could not notice.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as esbuild from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leggi = (...f) => fs.readFileSync(path.join(ROOT, ...f), 'utf8').replace(/\r\n/g, '\n');
const src = leggi('scripts', 'make-readme-shots.mjs');
const app = leggi('src', 'App.tsx');

let falliti = 0;
const dice = (nome, ok) => { console.log((ok ? 'OK  ' : 'NO  ') + nome); if (!ok) falliti++; };

// ---------------------------------------------------------------- una pagina finta, quanto basta a React / a fake page, just enough for React
const HTML = 'http://www.w3.org/1999/xhtml';
class Nodo {
    constructor(tipo, nome) { this.nodeType = tipo; this.nodeName = nome; this.childNodes = []; this.parentNode = null; }
    get ownerDocument() { return pagina; }
    get firstChild() { return this.childNodes[0] || null; }
    get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
    get nextSibling() { const p = this.parentNode; return p ? p.childNodes[p.childNodes.indexOf(this) + 1] || null : null; }
    get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
    appendChild(c) { return this.insertBefore(c, null); }
    insertBefore(c, prima) {
        if (c.parentNode) c.parentNode.removeChild(c);
        this.childNodes.splice(prima ? this.childNodes.indexOf(prima) : this.childNodes.length, 0, c);
        c.parentNode = this;
        return c;
    }
    removeChild(c) { this.childNodes.splice(this.childNodes.indexOf(c), 1); c.parentNode = null; return c; }
    contains(c) { for (; c; c = c.parentNode) if (c === this) return true; return false; }
    getRootNode() { return pagina; }
    addEventListener() { }
    removeEventListener() { }
    get textContent() { return this.nodeType === 3 ? this.nodeValue : this.childNodes.map(c => c.textContent).join(''); }
    set textContent(v) { this.childNodes = []; if (v !== '') this.appendChild(pagina.createTextNode(String(v))); }
    querySelectorAll(sel) { return discendenti(this).filter(e => corrisponde(e, sel)); }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}
class Elemento extends Nodo {
    constructor(nome, ns) {
        super(1, nome);
        Object.assign(this, { tagName: nome, localName: nome, namespaceURI: ns, attributi: {}, style: { setProperty() { } } });
    }
    setAttribute(k, v) { this.attributi[k] = String(v); }
    setAttributeNS(_, k, v) { this.attributi[k] = String(v); }
    removeAttribute(k) { delete this.attributi[k]; }
    getAttribute(k) { return k in this.attributi ? this.attributi[k] : null; }
    hasAttribute(k) { return k in this.attributi; }
    set className(v) { this.attributi.class = v; }
    get className() { return this.attributi.class || ''; }
    getElementsByClassName(c) { return this.querySelectorAll('.' + c); }
    closest(sel) { for (let e = this; e; e = e.parentElement) if (corrisponde(e, sel)) return e; return null; }
    getBoundingClientRect() { return { left: 0, top: 0, right: 500, bottom: 256, width: 500, height: 256, x: 0, y: 0 }; }
    // come nel browser, gli elementi dell'svg non hanno offsetWidth / as in a browser, svg elements have none
    get offsetWidth() { return this.namespaceURI === HTML ? 500 : undefined; }
    get offsetHeight() { return this.namespaceURI === HTML ? 256 : undefined; }
    getTotalLength() { return 100; }
}
const discendenti = (n, lista = []) => { for (const c of n.childNodes) if (c.nodeType === 1) { lista.push(c); discendenti(c, lista); } return lista; };
// selettori: "tag.classe:has(...)" separati da spazi; il resto e' un errore, non un "non trovato"
// selectors: "tag.class:has(...)" separated by spaces; anything else is an error, not a "not found"
const corrisponde = (e, sel) => {
    const pezzi = sel.trim().split(/\s+(?![^(]*\))/);
    const solo = (x, p) => {
        const m = /^([a-z0-9]*)((?:\.[\w-]+)*)(?::has\(([^()]+)\))?$/i.exec(p);
        if (!m || !p) throw new Error('la pagina finta non capisce il selettore ' + sel);
        const classi = x.className.split(/\s+/);
        return (!m[1] || x.tagName === m[1]) && m[2].split('.').slice(1).every(c => classi.includes(c)) && (!m[3] || x.querySelector(m[3]) !== null);
    };
    if (!solo(e, pezzi.pop())) return false;
    for (let p = e.parentElement; pezzi.length && p; p = p.parentElement) if (solo(p, pezzi[pezzi.length - 1])) pezzi.pop();
    return pezzi.length === 0;
};
const pagina = new Nodo(9, '#document');
Object.assign(pagina, {
    createElement: (n) => new Elemento(n, HTML), createElementNS: (ns, n) => new Elemento(n, ns),
    createTextNode: (v) => Object.assign(new Nodo(3, '#text'), { nodeValue: v }),
    createComment: (v) => Object.assign(new Nodo(8, '#comment'), { nodeValue: v }),
    getElementById: () => null, activeElement: null, defaultView: globalThis,
});
pagina.documentElement = pagina.appendChild(new Elemento('html', HTML));
pagina.head = pagina.documentElement.appendChild(new Elemento('head', HTML));
pagina.body = pagina.documentElement.appendChild(new Elemento('body', HTML));

// i fotogrammi li da' la prova, con il suo orologio: niente attese vere
// the test hands out the frames, with its own clock: no real waiting
let coda = new Map(), numero = 0, adesso = 0;
performance.now = () => adesso;
Object.assign(globalThis, {
    window: globalThis, document: pagina, Node: Nodo, Element: Elemento, HTMLElement: Elemento, SVGElement: Elemento,
    HTMLIFrameElement: class { }, ResizeObserver: class { observe() { } unobserve() { } disconnect() { } },
    addEventListener() { }, removeEventListener() { }, getSelection: () => null, getComputedStyle: () => ({ opacity: '1' }),
    matchMedia: () => ({ matches: false, addEventListener() { }, removeEventListener() { } }),
    requestAnimationFrame: (f) => { coda.set(++numero, f); return numero; }, cancelAnimationFrame: (n) => coda.delete(n),
});
// Recharts lo dice al primo disegno, prima di aver misurato il riquadro: succede anche nel programma
// Recharts says it at the first drawing, before measuring the box: it happens in the program too
const avviso = console.warn;
console.warn = (...a) => { if (!/of chart should be greater than 0/.test(a[0])) avviso(...a); };
const respira = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setImmediate(r)); };
const fotogrammi = async (ms) => {
    for (const fine = adesso + ms; adesso < fine;) {
        adesso += 50;
        const ora = coda;
        coda = new Map();
        for (const f of ora.values()) f(adesso);
        await respira();
    }
};

// ---------------------------------------------------------------- i grafici veri del programma / the program's real charts
const React = await import('react');
const { createRoot } = await import('react-dom/client');
const R = await import('recharts');
const grafico = (nome) => {
    const fine = app.indexOf(`</${nome}>`);
    const i = app.lastIndexOf('<ResponsiveContainer', fine), chiusa = '</ResponsiveContainer>';
    return fine < 0 || i < 0 ? '' : app.slice(i, app.indexOf(chiusa, fine) + chiusa.length);
};
const torta = grafico('RechartsPieChart'), barre = grafico('RechartsBarChart');
dice('trovo la torta e le barre in App.tsx', torta.includes('<Pie\n') && barre.includes('<Bar '));
const { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } = R;
const nomi = {
    React, ResponsiveContainer, RechartsPieChart: PieChart, Pie, Cell, Tooltip, RechartsBarChart: BarChart, Bar, XAxis, YAxis, CartesianGrid,
    isDarkMode: false, COLORS: ['#8884d8', '#82ca9d'],
};
const jsx = (await esbuild.transform(`const Grafici = ({ pieData, barData }) => <main><section>${torta}</section><section>${barre}</section></main>;`, { loader: 'tsx' })).code;
const Grafici = new Function(...Object.keys(nomi), jsx + '\nreturn Grafici;')(...Object.values(nomi));
async function apri(pieData, barData) {
    const riquadro = pagina.body.appendChild(new Elemento('div', HTML));
    const radice = createRoot(riquadro, { onUncaughtError: (e) => { console.log(e.stack); falliti++; } });
    radice.render(React.createElement(Grafici, { pieData, barData }));
    await respira();
    return async () => { radice.unmount(); await respira(); pagina.body.removeChild(riquadro); coda.clear(); };
}

// ---------------------------------------------------------------- il controllo vero dello script / the script's real check
const iH = src.indexOf('const HELPERS = `'), jH = src.indexOf('\ntrue`;', iH);
const iP = src.indexOf('const PAROLE_TRIGGER = ['), jP = src.indexOf('];', iP) + 2;
const helpers = new Function(src.slice(iP, jP) + '\nreturn ' + src.slice(iH + 'const HELPERS = '.length, jH + '\ntrue`'.length) + ';')();
const controllo = () => {
    const w = {};
    new Function('window', 'document', 'getComputedStyle', 'innerWidth', 'innerHeight', helpers)(w, pagina, getComputedStyle, 1600, 1000);
    return w.__shot.manca['06-statistics']();
};
const scritte = () => discendenti(pagina.body).filter(e => e.tagName === 'text' && / \d+%$/.test(e.textContent)).length;

const spicchi = () => pagina.querySelectorAll('.recharts-pie-sector path').length;

const TORTA = [{ name: 'Capelli', value: 5 }, { name: 'Abiti', value: 3 }, { name: 'Sfondo', value: 2 }];
const BARRE = [{ name: 'smile', value: 9 }, { name: '50%', value: 4 }];
dice('senza la finestra delle statistiche si ferma', controllo() !== '');
for (const [caso, dati] of [['piu\' categorie', TORTA], ['una categoria sola', TORTA.slice(0, 1)]]) {
    const chiudi = await apri(dati, BARRE);
    dice(`${caso}: con le animazioni ferme all'inizio si ferma`, controllo() !== '');
    await fotogrammi(1000);
    dice(`${caso}: con la torta a meta' animazione si ferma`, spicchi() > 0 && scritte() === 0 && controllo().includes('torta'));
    await fotogrammi(4000);
    dice(`${caso}: la torta finita ha tutte le sue scritte (${scritte()} su ${dati.length})`, scritte() === dati.length);
    const esito = controllo();
    dice(`${caso}: con torta e barre disegnate lo scatto si fa${esito && ` (il controllo dice: ${esito})`}`, esito === '');
    await chiudi();
}
{
    // le scritte degli assi delle barre non valgono come scritte della torta
    // the texts on the axes of the bars do not count as pie labels
    const chiudi = await apri([], BARRE);
    await fotogrammi(5000);
    dice('una torta vuota accanto alle barre disegnate si ferma', controllo().includes('torta'));
    await chiudi();
}
{
    const chiudi = await apri(TORTA, []);
    await fotogrammi(5000);
    dice('le barre vuote accanto alla torta disegnata si fermano', controllo().includes('barre'));
    await chiudi();
}

if (falliti) { console.log(`\nFALLITO: ${falliti} controlli`); process.exit(1); }
console.log('\nTUTTO OK');
process.exit(0);

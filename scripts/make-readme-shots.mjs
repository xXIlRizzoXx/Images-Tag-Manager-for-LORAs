/*
 * ITALIANO: genera gli SCREENSHOT per il README.
 *   Apre l'app dentro una finestra Electron nascosta (quindi con lo stesso aspetto del
 *   programma vero), la riempie di immagini e fotografa le varie schermate.
 *   Senza --folder le immagini sono di esempio, DISEGNATE al momento: nessuna foto reale,
 *   nessun volto di persone vere. Con --folder <cartella> usa invece --count foto VERE di
 *   quella cartella (solo quelle con il .txt accanto, predefinito 14): le copia con i loro
 *   .txt in public/__shots (ignorata da git, esclusa dall'exe, tolta a fine giro).
 *   Va lanciata con electron, non con node. Serve il server di sviluppo gia' avviato:
 *   con npm run dev (porta 3000) si passa --url http://localhost:3000; senza --url lo
 *   script cerca la porta 3100 (server avviato con npx vite --port=3100).
 *
 * ENGLISH: generates the README screenshots. It opens the app inside a hidden Electron
 *   window (so it looks exactly like the real program), fills it with images and captures
 *   the various screens.
 *   Without --folder the images are samples DRAWN on the fly: no real photos, no real
 *   faces. With --folder <folder> it uses --count REAL photos of that folder instead (only
 *   those with a .txt next to them, 14 by default): it copies them with their .txt files
 *   into public/__shots (ignored by git, left out of the exe, removed at the end).
 *   Launch it with electron, not with node. Requires the dev server to be running: with
 *   npm run dev (port 3000) pass --url http://localhost:3000; without --url the script
 *   looks for port 3100 (server started with npx vite --port=3100).
 *
 *   npx electron scripts/make-readme-shots.mjs [--url http://localhost:3000] [--only 02,03]
 *       [--folder <cartella con foto e .txt / folder with photos and .txt>] [--count 14]
 */
import { app, BrowserWindow, session } from 'electron';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'docs', 'img');

const argv = process.argv.slice(2);
const argOf = (name, def) => {
    const i = argv.indexOf('--' + name);
    return i >= 0 && argv[i + 1] ? argv[i + 1] : def;
};
const URL_APP = argOf('url', 'http://localhost:3100');
const ONLY = argOf('only', '').split(',').map(s => s.trim()).filter(Boolean);
const FOLDER = argOf('folder', '');           // cartella vera da usare / real folder to use
const COUNT = parseInt(argOf('count', '14'), 10);
const W = 1600;
const H = 1000;

const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// ITALIANO: prepara le immagini VERE. Le copio dentro public/ perche' la
//   Content-Security-Policy dell'app permette di scaricare solo dalla propria
//   origine: cosi' la pagina puo' leggerle e "farsele rilasciare" dentro.
// ENGLISH: stages the REAL images. They are copied into public/ because the app's
//   Content-Security-Policy only allows fetching from its own origin, so the page
//   can read them and have them "dropped" into itself.
// ---------------------------------------------------------------------------
const STAGE_DIR = path.join(ROOT, 'public', '__shots');
const IMG_RE = /\.(jpe?g|png|webp|gif|bmp)$/i;

function stageRealFiles(dir, count) {
    const tutti = fs.readdirSync(dir);
    const testi = new Set(tutti.filter(f => f.toLowerCase().endsWith('.txt')).map(f => f.slice(0, -4)));
    const coppie = tutti.filter(f => IMG_RE.test(f) && testi.has(f.replace(IMG_RE, ''))).sort();
    if (coppie.length === 0) throw new Error('nessuna immagine con .txt accanto in ' + dir);
    // scelta distribuita su tutta la cartella / evenly spread across the whole folder
    const passo = Math.max(1, Math.floor(coppie.length / count));
    const scelte = [];
    for (let i = 0; i < coppie.length && scelte.length < count; i += passo) scelte.push(coppie[i]);

    fs.rmSync(STAGE_DIR, { recursive: true, force: true });
    // ITALIANO: su Windows una cartella appena cancellata (o tenuta d'occhio dal server di
    //   sviluppo) puo' rifiutare per un attimo di essere ricreata (EPERM): si riprova.
    // ENGLISH: on Windows a folder just deleted (or watched by the dev server) may refuse for a
    //   moment to be created again (EPERM): retry.
    for (let i = 0; ; i++) {
        try { fs.mkdirSync(STAGE_DIR, { recursive: true }); break; } catch (e) {
            if (e.code !== 'EPERM' || i >= 20) throw e;
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
        }
    }
    const elenco = [];
    for (const img of scelte) {
        const base = img.replace(IMG_RE, '');
        const txt = base + '.txt';
        fs.copyFileSync(path.join(dir, img), path.join(STAGE_DIR, img));
        fs.copyFileSync(path.join(dir, txt), path.join(STAGE_DIR, txt));
        elenco.push([img, txt]);
    }
    console.log('  ' + elenco.length + ' immagini vere pronte (su ' + coppie.length + ' disponibili)');
    // un tag presente su circa meta' delle foto scelte: la ricerca mostra un risultato parziale
    // a tag on roughly half of the chosen photos, so the search shows a partial result
    const conta = new Map();
    for (const [, txt] of elenco) {
        const tags = fs.readFileSync(path.join(STAGE_DIR, txt), 'utf8').split(',').map(t => t.trim()).filter(Boolean);
        new Set(tags).forEach(t => conta.set(t, (conta.get(t) || 0) + 1));
    }
    const buoni = Array.from(conta.entries())
        .filter(([t, c]) => c >= elenco.length * 0.3 && c <= elenco.length * 0.7)
        .sort((a, b) => b[1] - a[1]);
    elenco.tagRicerca = buoni.length ? buoni[0][0] : '';
    console.log('  tag per la ricerca: "' + elenco.tagRicerca + '"');
    return elenco;
}

const seedRealJs = elenco => `(async () => {
    const elenco = ${JSON.stringify(elenco)};
    const tipo = n => n.toLowerCase().endsWith('.png') ? 'image/png'
        : n.toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/jpeg';
    const files = [];
    for (const [img, txt] of elenco) {
        const bi = await (await fetch('/__shots/' + encodeURIComponent(img))).blob();
        const bt = await (await fetch('/__shots/' + encodeURIComponent(txt))).blob();
        files.push(new File([bi], img, { type: tipo(img) }));
        files.push(new File([bt], txt, { type: 'text/plain' }));
    }
    const dt = new DataTransfer();
    files.forEach(f => dt.items.add(f));
    window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    return files.length;
})()`;

// ---------------------------------------------------------------------------
// Codice iniettato nella pagina: disegna le immagini di esempio e le "rilascia"
// nell'app come farebbe un trascinamento vero.
// Injected page code: draws the sample images and "drops" them into the app
// exactly like a real drag & drop would.
// ---------------------------------------------------------------------------
const SEED_FILES = `(async () => {
    const PALETTES = [
        ['#f5d0c5', '#c98f7a', '#5b3a34'], ['#cfe3f7', '#7aa7d9', '#2f4a6b'],
        ['#e8ddf7', '#a98cd8', '#4a3568'], ['#fdeecf', '#e0b072', '#6b4a25'],
        ['#d6f0e6', '#79c4a6', '#2d5a49'], ['#f7d9e6', '#d488ab', '#5e3049'],
        ['#e3e7ef', '#98a2b8', '#3b4256'], ['#fce3d2', '#e39a6e', '#6b3f28'],
        ['#dbe8d3', '#8fb37a', '#3c5230'], ['#efe0f5', '#bb8fd0', '#54325f'],
        ['#d2e9f5', '#6fb0cf', '#26505f'], ['#f6e2c7', '#cfa261', '#5e4222'],
    ];
    const SHAPES = ['bust', 'full', 'profile', 'wide'];

    function draw(i) {
        const portrait = i % 4 !== 3;
        const w = portrait ? 640 : 896;
        const h = portrait ? 896 : 640;
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const g = cv.getContext('2d');
        const p = PALETTES[i % PALETTES.length];
        const shape = SHAPES[i % SHAPES.length];

        // fondale da studio / studio backdrop
        const bg = g.createRadialGradient(w * 0.5, h * 0.3, w * 0.04, w * 0.5, h * 0.62, h * 0.92);
        bg.addColorStop(0, p[0]); bg.addColorStop(1, p[1]);
        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        // inquadratura: quanto e' vicino il soggetto / framing: how close the subject is
        const near = shape === 'profile' || shape === 'bust' ? 1 : shape === 'wide' ? 0.72 : 0.58;
        const headR = h * 0.115 * near;
        const headY = h * (shape === 'full' ? 0.2 : shape === 'wide' ? 0.26 : 0.3);
        const cx = w * (shape === 'profile' ? 0.44 : 0.5);
        const dark = p[2];

        // ombra morbida dietro il soggetto / soft shadow behind the subject
        const sh = g.createRadialGradient(cx, headY + headR * 3.2, 0, cx, headY + headR * 3.2, headR * 6);
        sh.addColorStop(0, 'rgba(0,0,0,0.16)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = sh; g.fillRect(0, 0, w, h);

        g.fillStyle = dark;
        // spalle: trapezio morbido che scende fuori dal bordo / shoulders: soft trapezoid running off-frame
        const shTop = headY + headR * 1.62;
        const shHalf = headR * (shape === 'full' ? 1.5 : 1.95);
        const baseHalf = headR * (shape === 'full' ? 2.1 : 3.1);
        const baseY = shape === 'full' ? headY + headR * 7.2 : h * 1.02;
        g.beginPath();
        g.moveTo(cx - baseHalf, baseY);
        g.bezierCurveTo(cx - baseHalf, shTop + headR * 0.9, cx - shHalf, shTop + headR * 0.1, cx - headR * 0.52, shTop - headR * 0.25);
        g.lineTo(cx + headR * 0.52, shTop - headR * 0.25);
        g.bezierCurveTo(cx + shHalf, shTop + headR * 0.1, cx + baseHalf, shTop + headR * 0.9, cx + baseHalf, baseY);
        g.closePath(); g.fill();
        // collo / neck
        g.beginPath();
        g.moveTo(cx - headR * 0.4, headY + headR * 0.6);
        g.lineTo(cx + headR * 0.4, headY + headR * 0.6);
        g.lineTo(cx + headR * 0.46, shTop);
        g.lineTo(cx - headR * 0.46, shTop);
        g.closePath(); g.fill();
        // testa leggermente ovale / slightly oval head
        g.beginPath(); g.ellipse(cx, headY, headR * 0.82, headR, 0, 0, 7); g.fill();
        // massa dei capelli / hair mass
        g.beginPath();
        g.ellipse(cx, headY - headR * 0.18, headR * 0.98, headR * 0.92, 0, Math.PI * 1.02, Math.PI * 1.98);
        g.fill();
        if (shape !== 'full' && shape !== 'wide') {
            // ciocche laterali dei capelli / side locks
            g.beginPath();
            g.ellipse(cx - headR * 0.86, headY + headR * 0.42, headR * 0.3, headR * 0.85, -0.12, 0, 7);
            g.ellipse(cx + headR * 0.86, headY + headR * 0.42, headR * 0.3, headR * 0.85, 0.12, 0, 7);
            g.fill();
        }

        // luce di contorno / rim light
        g.save();
        g.globalCompositeOperation = 'lighter';
        const rim = g.createLinearGradient(cx - headR * 1.4, headY - headR, cx + headR * 1.6, headY + headR * 2);
        rim.addColorStop(0, 'rgba(255,255,255,0)');
        rim.addColorStop(1, 'rgba(255,255,255,0.16)');
        g.fillStyle = rim; g.fillRect(0, 0, w, h);
        g.restore();

        // vignettatura / vignette
        const vg = g.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.max(w, h) * 0.76);
        vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.32)');
        g.fillStyle = vg; g.fillRect(0, 0, w, h);
        return cv;
    }

    const TAGS = [
        '1girl, solo, long hair, brown hair, looking at viewer, upper body, soft lighting, simple background',
        '1girl, solo, blue eyes, short hair, portrait, side lighting, gradient background, closed mouth',
        '1boy, solo, standing, full body, wide shot, outdoors, sunset, backlighting',
        '1girl, solo, from side, profile, long hair, warm lighting, depth of field',
        '1girl, solo, upper body, smile, green background, studio lighting, looking away',
        '1girl, solo, pink theme, medium shot, soft focus, bokeh, indoors',
        '1boy, solo, grey background, neutral expression, upper body, rim lighting',
        '1girl, solo, orange theme, full body, dynamic pose, dramatic lighting',
        '1girl, solo, outdoors, nature, wide shot, natural lighting, calm',
        '1girl, solo, purple theme, portrait, close-up, high contrast',
        '1boy, solo, cool tones, upper body, looking at viewer, blue lighting',
        '1girl, solo, golden hour, full body, standing, warm tones, backlit',
    ];

    const files = [];
    for (let i = 0; i < 12; i++) {
        const cv = draw(i);
        const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9));
        const base = 'dataset_' + String(i + 1).padStart(2, '0');
        files.push(new File([blob], base + '.jpg', { type: 'image/jpeg' }));
        files.push(new File([TAGS[i]], base + '.txt', { type: 'text/plain' }));
    }

    const dt = new DataTransfer();
    files.forEach(f => dt.items.add(f));
    window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    return files.length;
})()`;

// le trigger dello scatto 15, usate anche dal suo controllo / the trigger words of shot 15, also used by its check
const PAROLE_TRIGGER = ['sisu_ratld', 'masterpiece', 'best quality'];

// helper iniettabili / injectable helpers
const HELPERS = `
window.__shot = {
    byText(text, tags) {
        const wanted = String(text).toLowerCase();
        const list = document.querySelectorAll(tags || 'button, [role=button], a');
        for (const el of list) {
            const label = ((el.innerText || '') + ' ' + (el.getAttribute('title') || '') + ' ' + (el.getAttribute('aria-label') || '')).toLowerCase();
            if (label.includes(wanted)) return el;
        }
        return null;
    },
    clickEsatto(text) {
        // solo i tasti della barra in alto: "Trash" compare anche come titolo sulle miniature
        // header buttons only: "Trash" also shows up as a tooltip on the thumbnails
        const el = Array.from(document.querySelectorAll('button')).find(b =>
            (b.innerText || '').trim().startsWith(text) && b.getBoundingClientRect().top < 130);
        if (el) { el.click(); return true; }
        return false;
    },
    click(text, tags) {
        const el = window.__shot.byText(text, tags);
        if (el) { el.click(); return true; }
        return false;
    },
    buttons() {
        return Array.from(document.querySelectorAll('button')).map(b => (b.innerText || b.getAttribute('title') || b.getAttribute('aria-label') || '').replace(/\\s+/g, ' ').trim()).filter(Boolean);
    },
    set(sel, value, index) {
        const el = document.querySelectorAll(sel)[index || 0];
        if (!el) return false;
        const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, String(value));
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
    },
    topOverlay() {
        // ITALIANO: il velo del trascinamento e' anch'esso fisso e a tutto schermo ma non ha
        //           bottoni: prendo l'ultimo pannello fisso che ne contiene almeno uno.
        // ENGLISH: the drag overlay is fixed and full-screen too but has no buttons: take the
        //          last fixed panel that actually contains one.
        const fissi = Array.from(document.querySelectorAll('body *')).filter(el => {
            if (getComputedStyle(el).position !== 'fixed') return false;
            const r = el.getBoundingClientRect();
            if (r.width < innerWidth * 0.5 || r.height < innerHeight * 0.4) return false;
            return el.querySelector('button') !== null;
        });
        return fissi[fissi.length - 1] || null;
    },
    overlays() {
        const top = window.__shot.topOverlay();
        if (!top) return ['(nessun overlay)'];
        return Array.from(top.querySelectorAll('button')).slice(0, 12).map((b, i) =>
            i + ': "' + (b.innerText || '').replace(/\\s+/g, ' ').trim() + '" title=' + (b.getAttribute('title') || '-'));
    },
    closeTop() {
        const top = window.__shot.topOverlay();
        if (!top) return false;
        // il tasto di chiusura e' quello senza testo piu' in alto a destra
        // the close button is the text-less one nearest the top-right corner
        const cand = Array.from(top.querySelectorAll('button')).filter(b => !(b.innerText || '').trim());
        const scelto = cand.sort((a, b) => {
            const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
            return (ra.top - ra.right) - (rb.top - rb.right);
        })[0];
        if (scelto) { scelto.click(); return true; }
        return false;
    },
    path(sel, index) {
        let el = document.querySelectorAll(sel)[index || 0];
        const out = [];
        for (let i = 0; el && i < 6; i++, el = el.parentElement) {
            out.push(el.tagName + '.' + (el.className || '').toString().replace(/\\s+/g, '.').slice(0, 80));
        }
        return out;
    },
    invio(sel, index) {
        const el = document.querySelectorAll(sel)[index || 0];
        if (!el) return false;
        el.focus();
        ['keydown', 'keypress', 'keyup'].forEach(t => el.dispatchEvent(
            new KeyboardEvent(t, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true })));
        return true;
    },
    hit(sel, index, up) {
        let el = document.querySelectorAll(sel)[index || 0];
        for (let i = 0; i < (up || 0) && el; i++) el = el.parentElement;
        if (!el) return false;
        el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        return true;
    },
    colonne() {
        // conto le posizioni orizzontali diverse delle miniature: e' l'unico modo affidabile
        // count the distinct horizontal positions of the cards: the only reliable way
        const carte = document.querySelectorAll('div.grid > div');
        const x = new Set();
        carte.forEach(c => x.add(Math.round(c.getBoundingClientRect().left)));
        return x.size;
    },
    async zoomPerColonne(n) {
        const inp = document.querySelector('input[type=range]');
        if (!inp) return null;
        const setta = v => {
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, String(v));
            inp.dispatchEvent(new Event('input', { bubbles: true }));
            inp.dispatchEvent(new Event('change', { bubbles: true }));
        };
        for (let v = Number(inp.max); v >= Number(inp.min); v -= 10) {
            setta(v);
            await new Promise(r => setTimeout(r, 160));
            if (window.__shot.colonne() >= n) return { zoom: v, colonne: window.__shot.colonne() };
        }
        return { zoom: Number(inp.min), colonne: window.__shot.colonne() };
    },
    interruttore(i) {
        // gli interruttori sono <div class="w-12 h-6 ...">: 0 suoni, 1 tema, 2 strumenti IA
        // the switches are <div class="w-12 h-6 ...">: 0 sounds, 1 theme, 2 AI tools
        const sw = Array.from(document.querySelectorAll('div.w-12.h-6.rounded-full'));
        if (!sw[i]) return false;
        sw[i].click();
        return true;
    },
    temaChiaro() { return window.__shot.interruttore(1); },
    rettangolo(sel, index) {
        const el = document.querySelectorAll(sel)[index || 0];
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + Math.min(r.height / 2, 120)) };
    },
    tagFrequente() {
        // un tag presente su circa meta' delle foto: la ricerca mostra un risultato parziale
        // a tag on roughly half of the photos, so the search shows a partial result
        const carte = document.querySelectorAll('div.grid > div');
        const conta = new Map();
        carte.forEach(c => new Set(Array.from(c.querySelectorAll('button[title]')).map(b => b.getAttribute('title')))
            .forEach(t => conta.set(t, (conta.get(t) || 0) + 1)));
        const n = carte.length || 1;
        const ordinati = Array.from(conta.entries())
            .filter(([t, c]) => t && t.length > 2 && c >= n * 0.25 && c <= n * 0.75)
            .sort((a, b) => b[1] - a[1]);
        return ordinati.length ? ordinati[0][0] : '';
    },
    dipinto(el) {
        // ITALIANO: si vede davvero? Nella finestra nascosta un'animazione puo' restare ferma
        //   all'inizio: l'elemento c'e' gia', ma e' trasparente, fuori dal bordo o largo zero.
        // ENGLISH: is it really visible? In the hidden window an animation may stay stuck at its
        //   start: the element is there already, but transparent, past the edge or zero wide.
        if (!el) return false;
        const r = el.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0) || r.left < -1 || r.right > innerWidth + 1) return false;
        if (el.offsetWidth && Math.abs(r.width - el.offsetWidth) > 1) return false;
        let opacita = 1;
        for (let e = el; e; e = e.parentElement) opacita *= Number(getComputedStyle(e).opacity);
        return opacita > 0.97;
    },
    // ITALIANO: cosa manca perche' lo scatto mostri quello che la sua scheda promette ('' = niente).
    // ENGLISH: what is missing for the shot to show what its card promises ('' = nothing).
    manca: {
        '06-statistics'() {
            const visti = sel => Array.from(document.querySelectorAll(sel)).filter(e => window.__shot.dipinto(e)).length;
            // le scritte della torta escono solo ad animazione finita, e quella delle barre e' piu' corta
            // the pie labels only come out once its animation is over, and the bars' one is shorter
            // si contano in tutto il grafico: Recharts le sposta fuori da .recharts-pie-labels, che resta vuoto
            // they are counted in the whole chart: Recharts moves them out of .recharts-pie-labels, which stays empty
            const voci = document.querySelectorAll('.recharts-wrapper:has(.recharts-pie) text').length;
            const barre = document.querySelectorAll('.recharts-bar-rectangle').length;
            if (!voci || visti('.recharts-pie-sector path') < voci) return 'la torta non e disegnata tutta';
            if (!barre || visti('.recharts-bar-rectangle path') < barre) return 'le barre dei 10 tag non sono disegnate';
            return '';
        },
        '12-project-tags'() {
            const titolo = Array.from(document.querySelectorAll('h2')).find(h => (h.innerText || '').trim() === 'Generic Project Tags');
            const velo = titolo && titolo.closest('.fixed');
            if (!velo || !window.__shot.dipinto(velo.firstElementChild)) return 'il pannello dei tag del progetto non e aperto';
            return velo.querySelectorAll('span.rounded-full').length ? '' : 'il pannello dei tag del progetto e vuoto';
        },
        '13-original-view'() {
            // si guarda lo sfondo dipinto, non la classe: cambia colore con una dissolvenza
            // the painted background is read, not the class: the colour changes with a transition
            const acceso = nome => {
                const b = Array.from(document.querySelectorAll('button')).find(x => (x.innerText || '').trim() === nome);
                return b ? getComputedStyle(b).backgroundColor !== 'rgba(0, 0, 0, 0)' : null;
            };
            return acceso('Original') === true && acceso('Square') === false ? '' : 'acceso non e (solo) il pulsante Original';
        },
        '15-trigger-words'() {
            const casella = document.querySelector('input[placeholder*="Trigger"]');
            if (!casella) return 'il riquadro delle trigger non si trova';
            if (casella.value) return 'nel riquadro delle trigger resta del testo non confermato: ' + casella.value;
            const pillola = (dove, parola) => Array.from(dove.querySelectorAll('span[title]'))
                .find(s => (s.textContent || '').trim().toLowerCase() === parola.toLowerCase());
            const foto = Array.from(document.querySelectorAll('div.grid > div')).filter(c => c.querySelector('input[data-tag-input]'));
            if (!foto.length) return 'la galleria e vuota';
            for (const parola of ${JSON.stringify(PAROLE_TRIGGER)}) {
                if (!window.__shot.dipinto(pillola(casella.parentElement, parola))) return 'nel riquadro manca la trigger ' + parola;
                if (!foto.every(c => pillola(c, parola))) return 'non tutte le foto hanno la trigger ' + parola;
            }
            return '';
        },
        '20-claude-desktop'() {
            const b = document.querySelector('[data-mcp-salva-estensione]');
            if (!b || !window.__shot.dipinto(b)) return 'la guida di Claude Desktop non e aperta';
            const r = b.getBoundingClientRect();
            const sopra = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return sopra && b.contains(sopra) ? '' : 'la guida di Claude Desktop e coperta da un altra finestra';
        },
    },
};
true`;

// ITALIANO: l'esito di una "Prova i modelli recenti" DIMOSTRATIVO, legato alla chiave finta di
//   shots-demo-bridge.cjs (l'impronta sono le prime 16 cifre del suo SHA-256, come in App.tsx).
// ENGLISH: a DEMO "Test recent models" outcome, tied to the fake key of shots-demo-bridge.cjs
//   (the fingerprint is the first 16 digits of its SHA-256, as in App.tsx).
const CHIAVE_DEMO = 'AIzaDEMO-only-for-the-readme-screenshots';
const PROVA_DEMO = {
    il: Date.now(),
    modelli: [
        { id: 'gemini-4-pro-preview', label: 'Gemini 4 Pro Preview', versione: [4], stato: 'aPagamento' },
        { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash', versione: [3, 8], stato: 'occupato' },
        { id: 'gemini-3.8-flash-lite', label: 'Gemini 3.8 Flash-Lite', versione: [3, 8], stato: 'utilizzabile' },
        { id: 'gemini-3.7-pro', label: 'Gemini 3.7 Pro', versione: [3, 7], stato: 'aPagamento' },
        { id: 'gemini-3.7-flash', label: 'Gemini 3.7 Flash', versione: [3, 7], stato: 'utilizzabile' },
        { id: 'gemini-3.7-flash-lite', label: 'Gemini 3.7 Flash-Lite', versione: [3, 7], stato: 'utilizzabile' },
    ],
};

async function main() {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    // ITALIANO: niente rete: la pagina puo' parlare solo col server di sviluppo. Con la chiave
    //   finta un controllo dei modelli verso Google non deve nemmeno partire.
    // ENGLISH: no network: the page may only talk to the dev server. With the fake key a model
    //   check towards Google must not even start.
    session.defaultSession.webRequest.onBeforeRequest((det, cb) => {
        const u = det.url;
        cb({ cancel: !(u.startsWith(URL_APP) || u.startsWith('data:') || u.startsWith('blob:') || u.startsWith('devtools:') || u.startsWith('ws://localhost')) });
    });
    const crypto = await import('crypto');
    PROVA_DEMO.impronta = crypto.createHash('sha256').update(CHIAVE_DEMO).digest('hex').slice(0, 16);

    let win = null;
    let wc = null;
    // ITALIANO: conPonte = finestra col ponte finto (chiave dimostrativa e MCP), solo per gli
    //   scatti delle Impostazioni AI e MCP; tutti gli altri restano come nell'anteprima del browser.
    // ENGLISH: conPonte = window with the fake bridge (demo key and MCP), only for the AI and MCP
    //   Settings shots; all the others stay as in the browser preview.
    const apriFinestra = async (conPonte) => {
        // la vecchia si chiude DOPO aver aperto la nuova: senza finestre il programma uscirebbe
        // the old one is closed AFTER the new one opens: with no windows the program would quit
        const vecchia = win;
        win = new BrowserWindow({
            width: W, height: H, useContentSize: true, show: false,
            backgroundColor: '#2e1065',
            webPreferences: {
                contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false,
                ...(conPonte ? { preload: path.join(ROOT, 'scripts', 'shots-demo-bridge.cjs') } : {}),
            },
        });
        if (vecchia) vecchia.destroy();
        wc = win.webContents;
        // ITALIANO: il primo caricamento della prima finestra a volte fallisce (ERR_FAILED): su una
        //   pagina d'errore gli scatti dopo restano appesi, quindi si riprova finche' la pagina c'e'.
        // ENGLISH: the first window's first load sometimes fails (ERR_FAILED): on an error page the
        //   later shots hang, so retry until the page is there.
        for (let tentativo = 1; tentativo <= 4; tentativo++) {
            try { await wc.loadURL(URL_APP); break; } catch (e) {
                console.log('   caricamento fallito (' + e.code + '), tentativo', tentativo);
                if (tentativo === 4) throw e;
                await sleep(1500);
            }
        }
        await sleep(1200);
    };
    const run = js => wc.executeJavaScript(js, true);

    // ITALIANO: l'indirizzo del server MCP ("Listening on http://127.0.0.1:...") non deve leggersi
    //   in nessuna immagine pubblica: prima di ogni scatto la sua riga viene sfocata (nelle
    //   Impostazioni e nella finestrella del semaforo). Restituisce quante righe ha sfocato.
    // ENGLISH: the MCP server address ("Listening on http://127.0.0.1:...") must not be readable in
    //   any public image: before every shot its line is blurred (in Settings and in the small
    //   window of the light). Returns how many lines it blurred.
    const censuraIndirizzo = () => wc.executeJavaScript(`(() => {
        const righe = Array.from(document.querySelectorAll('p, span, div, code, label')).filter(el =>
            el.childElementCount === 0 && /(127\\.0\\.0\\.1|localhost):\\d+|\\/images-tag-manager/.test(el.textContent || ''));
        righe.forEach(el => { el.style.filter = 'blur(6px)'; el.style.userSelect = 'none'; });
        return righe.length;
    })()`, true);

    const shot = async (name) => {
        if (ONLY.length && !ONLY.some(o => name.startsWith(o))) return;
        await sleep(400);
        const sfocate = await censuraIndirizzo();
        if (sfocate) console.log('   indirizzo MCP sfocato in', sfocate, 'righe');
        // ITALIANO: la schermata promessa c'e' davvero (vedi "manca" negli helper)? Si aspetta qualche
        //   secondo, facendo avanzare le animazioni con un ridisegno; se manca ancora ci si ferma, invece
        //   di salvare un'immagine sbagliata. Legge la pagina, non l'immagine: gli scatti vanno
        //   comunque guardati a occhio.
        // ENGLISH: is the promised screen really there (see "manca" in the helpers)? Wait a few seconds,
        //   moving the animations on with a redraw; if it is still missing stop, instead of saving a
        //   wrong picture. It reads the page, not the picture: the shots must be looked at anyway.
        const cosaManca = () => run(`(window.__shot.manca[${JSON.stringify(name)}] || (() => ''))()`);
        let manca = await cosaManca();
        for (let i = 0; manca && i < 12; i++) {
            wc.invalidate();
            await wc.capturePage();
            await sleep(500);
            manca = await cosaManca();
        }
        if (manca) throw new Error('scatto ' + name + ' non fatto: ' + manca);
        // la finestra nascosta puo' dare un fotogramma vecchio (senza la sfocatura): ridisegno,
        // primo scatto scartato / the hidden window may give a stale frame (without the blur):
        // redraw, first capture thrown away
        wc.invalidate();
        await sleep(300);
        await wc.capturePage();
        await sleep(300);
        const img = await wc.capturePage();
        const file = path.join(OUT_DIR, name + '.png');
        fs.writeFileSync(file, img.toPNG());
        console.log('  ->', path.relative(ROOT, file), img.getSize().width + 'x' + img.getSize().height);
    };

    // ITALIANO: click VERO col mouse: alcuni gestori di React non reagiscono a un evento
    //   costruito a mano, mentre un click inviato al browser e' indistinguibile da quello umano.
    // ENGLISH: a REAL mouse click: some React handlers ignore a hand-built event, while a click
    //   sent to the browser itself is indistinguishable from a human one.
    const clickReale = async (sel, index) => {
        const p = await run(`window.__shot.rettangolo(${JSON.stringify(sel)}, ${index || 0})`);
        if (!p) { console.log('   click mancato:', sel, index); return false; }
        wc.sendInputEvent({ type: 'mouseMove', x: p.x, y: p.y });
        await sleep(120);
        wc.sendInputEvent({ type: 'mouseDown', x: p.x, y: p.y, button: 'left', clickCount: 1 });
        wc.sendInputEvent({ type: 'mouseUp', x: p.x, y: p.y, button: 'left', clickCount: 1 });
        return true;
    };

    const elenco = FOLDER ? stageRealFiles(FOLDER, COUNT) : null;

    // ITALIANO: prima di OGNI scatto riparto da capo (ricarico e reimporto). Costa qualche
    //   secondo ma evita che un pannello rimasto aperto sporchi la foto successiva.
    // ENGLISH: every shot starts from scratch (reload + re-import). It costs a few seconds but
    //   stops a panel left open from spoiling the next picture.
    const daCapo = async ({ lingua = 'en', conImmagini = true, primoAvvio = false, conferma = true, ai = false } = {}) => {
        await run(`try {
            localStorage.setItem('lang', '${lingua}');
            ${primoAvvio ? `localStorage.removeItem('langChosen');` : `localStorage.setItem('langChosen','1');`}
            localStorage.removeItem('tagBackup');
            localStorage.setItem('aiEnabled', '${ai ? 'true' : 'false'}');
            localStorage.setItem('updateCheck', 'off');
            localStorage.setItem('mcpSpiegazioneVista', '1');
            localStorage.setItem('aiModel', 'gemini-3.7-flash');
            localStorage.setItem('aiModelloFissato', 'false');
            localStorage.setItem('aiModelloControllatoIl', String(Date.now()));
            localStorage.setItem('aiModelloTentatoIl', String(Date.now()));
            ${ai ? `localStorage.setItem('aiModelliChiave', ${JSON.stringify(JSON.stringify(PROVA_DEMO))});` : `localStorage.removeItem('aiModelliChiave');`}
            localStorage.removeItem('isDarkMode');
            localStorage.removeItem('soundEnabled');
        } catch(e) {}; true`).catch(() => { });
        await wc.reload();
        await sleep(1600);
        await run(HELPERS);
        await sleep(4400); // schermata di avvio / splash screen
        await run(HELPERS);
        if (!conImmagini) return;
        if (elenco) await run(seedRealJs(elenco)); else await run(SEED_FILES);
        await sleep(3800);
        if (!conferma) return;   // resto sul riepilogo / stay on the summary dialog
        await run(`window.__shot.click('Import') || window.__shot.click('Importa')`);
        await sleep(4000);
        console.log('   griglia:', JSON.stringify(await run(`window.__shot.zoomPerColonne(5)`)));
        // aspetto che sparisca la notifica verde "immagini caricate"
        // wait for the green "images loaded" toast to fade out
        await sleep(7000);
    };

    console.log('apro', URL_APP);
    await apriFinestra(false);

    // ITALIANO: con --only si saltano anche i preparativi degli scatti non chiesti (sono lenti).
    // ENGLISH: with --only the set-up of the shots not asked for is skipped too (it is slow).
    const vuole = (...nomi) => !ONLY.length || nomi.some(n => ONLY.some(o => n.startsWith(o)));
    if (vuole('01', '02', '03', '04', '05', '06', '08', '09', '10', '11', '12', '13', '14', '15')) {
    // --- 1. galleria ---------------------------------------------------------
    await daCapo();
    await shot('01-gallery');

    // --- 2. selezione multipla ----------------------------------------------
    await run(`window.__shot.click('Select all')`);
    await sleep(1500);
    await shot('02-bulk-tagging');

    // --- 3. ricerca per tag --------------------------------------------------
    await daCapo();
    const tag = (elenco && elenco.tagRicerca) || await run(`window.__shot.tagFrequente()`);
    console.log('   cerco il tag:', tag);
    await run(`window.__shot.set('input[placeholder*="earch"]', ${JSON.stringify(tag)})`);
    await sleep(1800);
    await shot('03-tag-search');

    // --- 4. visualizzatore ---------------------------------------------------
    await daCapo();
    await clickReale('div.grid > div', 3);
    await sleep(2600);
    await shot('04-lightbox');

    // --- 5. editor dei file di tag -------------------------------------------
    await daCapo();
    await run(`window.__shot.click('Tag Editor') || window.__shot.click('Editor')`);
    await sleep(1800);
    await run(`window.__shot.click('project tags') || window.__shot.click('Add project')`);
    await sleep(1800);
    await shot('05-tag-editor');

    // --- 6. statistiche ------------------------------------------------------
    await daCapo();
    await run(`window.__shot.click('Statistics') || window.__shot.click('Project stat')`);
    await sleep(2000);
    await run(`window.dispatchEvent(new Event('resize')); true`);
    await sleep(3000);
    await shot('06-statistics');

    // (7. impostazioni / IA: piu' sotto, nella finestra col ponte finto
    //  7. settings / AI: further down, in the window with the fake bridge)

    // --- 8. tema chiaro ------------------------------------------------------
    await daCapo();
    await run(`window.__shot.click('Settings')`);
    await sleep(1200);
    console.log('   interruttore tema:', await run(`window.__shot.temaChiaro()`));
    await sleep(2500);
    await run(`window.__shot.click('Settings')`); // richiudo il pannello / close the panel again
    // il passaggio al chiaro ha delle transizioni: se scatto subito restano pezzi scuri
    // switching to light has CSS transitions: shooting too early leaves dark patches
    await sleep(4000);
    await shot('08-light-theme');

    // --- 9. cestino ----------------------------------------------------------
    await daCapo();
    for (const i of [2, 5, 7]) {
        await run(`(() => { const c = document.querySelectorAll('div.grid > div')[${i}];
            const b = c && Array.from(c.querySelectorAll('button')).find(x => (x.getAttribute('title')||'').toLowerCase().includes('trash'));
            if (b) { b.click(); return true; } return false; })()`);
        await sleep(900);
    }
    console.log('   apro il cestino:', await run(`window.__shot.clickEsatto('Trash')`));
    await sleep(2200);
    await shot('09-trash');

    // --- 10. scelta della lingua --------------------------------------------
    await daCapo({ conImmagini: false, primoAvvio: true });
    await shot('10-languages');

    // --- 11. tag suggeriti ---------------------------------------------------
    await daCapo();
    await run(`window.__shot.click('Suggested Tags')`);
    await sleep(2000);
    // apro una categoria, altrimenti si vedono solo i titoli chiusi
    // open one category, otherwise only the collapsed headings show
    await run(`window.__shot.click('Camera Shots')`);
    await sleep(1600);
    await shot('11-suggested-tags');

    // --- 12. tutti i tag del progetto ---------------------------------------
    await daCapo();
    await run(`window.__shot.click('View all project tags')`);
    await sleep(2200);
    await shot('12-project-tags');

    // --- 13. vista a immagini intere ----------------------------------------
    await daCapo();
    await run(`window.__shot.clickEsatto('Original') || window.__shot.click('Original')`);
    await sleep(2200);
    await shot('13-original-view');

    // --- 14. riepilogo dell'importazione ------------------------------------
    await daCapo({ conferma: false });
    await sleep(1200);
    await shot('14-import-summary');

    // --- 15. trigger words su tutte le foto ---------------------------------
    await daCapo();
    for (const parola of PAROLE_TRIGGER) {
        await run(`window.__shot.set('input[placeholder*="Trigger"]', ${JSON.stringify(parola)})`);
        await sleep(500);
        await run(`window.__shot.invio('input[placeholder*="Trigger"]')`);
        await sleep(800);
    }
    await shot('15-trigger-words');
    }

    // --- 7, 16-20: Impostazioni AI e MCP, semaforo MCP e guida di Claude Desktop, col ponte finto ---
    // --- 7, 16-20: AI and MCP Settings, the MCP light and the Claude Desktop guide, with the fake bridge
    if (vuole('07', '16', '17', '18', '19', '20')) {
        await apriFinestra(true);
        // porta in vista una sezione del pannello Impostazioni (il pannello scorre)
        // brings a section of the Settings panel into view (the panel scrolls)
        const inVista = testo => run(`(() => {
            const el = Array.from(document.querySelectorAll('div, span, button')).find(e =>
                e.childElementCount < 6 && (e.innerText || '').trim().startsWith(${JSON.stringify(testo)}));
            if (!el) return false;
            el.scrollIntoView({ block: 'start' });
            return true;
        })()`);

        if (vuole('07', '16', '17', '18')) {
        // 7. chiave e modello, come si vedono aprendo le Impostazioni
        //    key and model, as they look when Settings is opened
        await daCapo({ ai: true });
        await run(`window.__shot.click('Settings')`);
        await sleep(1600);
        console.log('   sezione AI in vista:', await inVista('AI Tools'));
        await sleep(800);
        await shot('07-ai-settings');

        // 16. "Avanzate" aperta, con l'esito della prova dei modelli
        //     "Advanced" open, with the model test outcome
        await run(`window.__shot.click('Advanced')`);
        await sleep(1400);
        console.log('   modello in vista:', await inVista('Model'));
        await sleep(800);
        await shot('16-ai-models');

        // 17. server MCP acceso
        //     MCP server switched on
        await daCapo();
        await run(`window.__shot.click('Settings')`);
        await sleep(1600);
        console.log('   sezione MCP in vista:', await inVista('MCP'));
        await sleep(800);
        await shot('17-mcp');

        // 18. la spiegazione "?" della sezione MCP
        //     the "?" explanation of the MCP section
        console.log('   apro la spiegazione MCP:', await run(`(() => {
            const b = Array.from(document.querySelectorAll('button')).filter(x => (x.getAttribute('aria-label') || '').startsWith('Help'));
            const mcp = b.find(x => /MCP/.test(x.getAttribute('aria-label')));
            if (mcp) { mcp.click(); return true; } return false;
        })()`));
        await sleep(1400);
        await shot('18-help');
        }

        // 19. semaforo MCP giallo con la sua finestrella aperta e l'avviso delle foto cambiate.
        //     Lo script fa la parte dell'AI esterna attraverso il ponte finto: legge le foto e
        //     aggiunge "3d" (vero per tutto il dataset Sisu, che e' un film in 3D) alle prime sei.
        //     La richiesta la esegue il codice vero del programma. Prima si apre la finestrella
        //     (clic vero sul semaforo), poi l'AI lavora: cosi' l'avviso e' appena uscito e il
        //     semaforo, giallo per 30 secondi dopo l'ultima chiamata, lo e' di sicuro.
        //     the yellow MCP light with its small window open and the changed photos notice.
        //     The script plays the external AI through the fake bridge: it reads the photos and
        //     adds "3d" (true for the whole Sisu dataset, a 3D film) to the first six. The request
        //     is run by the program's real code. The small window is opened first (a real click
        //     on the light), then the AI works: so the notice has just come out and the light,
        //     yellow for 30 seconds after the last call, surely is.
        if (vuole('19')) {
            await daCapo();
            const aperta = () => run(`!!document.querySelector('[data-mcp-finestra]')`);
            for (let tentativo = 1; tentativo <= 3 && !(await aperta()); tentativo++) {
                await clickReale('[data-mcp-luce]', 0);
                await sleep(1200);
            }
            console.log('   finestrella aperta:', await aperta());
            const elencoMcp = await run(`window.__demoMcp.invia('list_photos', { limit: 50 })`);
            const ids = ((elencoMcp && elencoMcp.risultato && elencoMcp.risultato.photos) || []).slice(0, 6).map(f => f.id);
            const tagMcp = elenco ? '3d' : 'soft lighting';
            const esito = await run(`window.__demoMcp.invia('add_tags', ${JSON.stringify({ ids, tags: [tagMcp] })})`);
            console.log('   AI finta: foto', ids.length, 'cambiate', esito && esito.cambiate);
            await sleep(1600);
            console.log('   semaforo:', await run(`(document.querySelector('[data-mcp-luce]') || {}).dataset?.mcpLuce || 'assente'`),
                '- finestrella ancora aperta:', await aperta());
            // la luce gialla pulsa: si scatta quando e' accesa del tutto, non a meta' dissolvenza
            // the yellow light pulses: shoot when it is fully lit, not halfway through the fade
            console.log('   luce piena:', await run(`new Promise(fatto => {
                const luce = document.querySelector('[data-mcp-luce] span');
                const t0 = Date.now();
                const guarda = () => {
                    const o = luce ? Number(getComputedStyle(luce).opacity) : 1;
                    if (o > 0.97 || Date.now() - t0 > 4000) {
                        // ferma la pulsazione nel suo momento piu' acceso: la finestra nascosta non
                        // ridisegna a ogni fotogramma, e lo scatto arriva qualche istante dopo
                        // freeze the pulse at its brightest moment: the hidden window does not redraw
                        // every frame, and the capture comes a moment later
                        if (luce) luce.style.animationPlayState = 'paused';
                        fatto(o);
                    } else requestAnimationFrame(guarda);
                };
                guarda();
            })`));
            // ITALIANO: la finestra nascosta puo' restituire un fotogramma vecchio: si chiede un
            //   ridisegno, si scarta il primo scatto e si tiene il secondo.
            // ENGLISH: the hidden window may return a stale frame: ask for a redraw, throw the first
            //   capture away and keep the second.
            console.log('   indirizzo MCP sfocato in', await censuraIndirizzo(), 'righe');
            wc.invalidate();
            await sleep(600);
            await wc.capturePage();
            await sleep(600);
            const img19 = await wc.capturePage();
            fs.writeFileSync(path.join(OUT_DIR, '19-mcp-light.png'), img19.toPNG());
            console.log('  ->', path.relative(ROOT, path.join(OUT_DIR, '19-mcp-light.png')), img19.getSize().width + 'x' + img19.getSize().height);
        }

        // 20. la guida "Connect Claude Desktop: extension or by hand", aperta dalla sezione MCP
        //     delle Impostazioni. La guida non mostra ne' l'indirizzo ne' il codice; l'indirizzo
        //     nel pannello dietro viene comunque sfocato da shot().
        //     the "Connect Claude Desktop: extension or by hand" guide, opened from the MCP part of
        //     Settings. The guide shows neither the address nor the token; the address in the panel
        //     behind is blurred by shot() anyway.
        if (vuole('20')) {
            // ITALIANO: finestra nuova: lo scatto 19 lascia tag non salvati, e ricaricando quella pagina uscirebbe
            //   "Close the program?" sopra la guida.
            // ENGLISH: a new window: shot 19 leaves unsaved tags, and reloading that page would show
            //   "Close the program?" over the guide.
            await apriFinestra(true);
            await daCapo();
            await run(`window.__shot.click('Settings')`);
            await sleep(1600);
            console.log('   sezione MCP in vista:', await inVista('MCP'));
            await sleep(800);
            console.log('   apro la guida di Claude Desktop:', await run(`(() => {
                const b = document.querySelector('[data-mcp-guida-claude]');
                if (b) { b.click(); return true; } return false;
            })()`));
            await sleep(1600);
            console.log('   guida aperta:', await run(`!!document.querySelector('[data-mcp-salva-estensione]')`));
            await shot('20-claude-desktop');
        }
    }

    console.log('fine');
    // ITALIANO: lo scatto 19 lascia tag non salvati, e la pagina con modifiche in sospeso blocca la
    //   chiusura normale (beforeunload): la finestra nascosta resterebbe aperta per sempre.
    //   destroy() la chiude senza chiedere.
    // ENGLISH: shot 19 leaves unsaved tags, and the page with pending changes blocks a normal
    //   close (beforeunload): the hidden window would stay open forever. destroy() closes it
    //   without asking.
    if (win && !win.isDestroyed()) win.destroy();
    app.quit();
}

const pulisci = () => { try { fs.rmSync(STAGE_DIR, { recursive: true, force: true }); } catch (_) { /* niente */ } };
app.whenReady().then(() => main().catch(err => { console.error(err); pulisci(); app.exit(1); }));
app.on('quit', pulisci);
app.on('window-all-closed', () => app.quit());

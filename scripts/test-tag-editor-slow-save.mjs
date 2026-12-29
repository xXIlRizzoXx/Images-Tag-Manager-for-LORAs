/* ITALIANO: PROVA DELL'EDITOR DEI FILE DI TAG MENTRE UNA SCRITTURA E' ANCORA IN CORSO
   In una cartella lenta (OneDrive, rete, antivirus) la scrittura dura, e intanto l'editor resta usabile.
   1. «Chiudi file» -> «Salva e chiudi», e durante la scrittura si aggiunge un tag (o si scrive nella
      casella, o si apre un altro file): a scrittura finita il file si chiudeva lo stesso e quel lavoro
      spariva, con il solo avviso verde. Ora si chiude solo se nel frattempo non e' cambiato niente.
   2. «Salva» su a.txt e, durante la scrittura, «Apri» b.txt (o «Nuovo»): a scrittura finita il ricordo di
      a.txt finiva su b.txt, che risultava modificato; la X chiedeva di scartare modifiche mai fatte e il
      Salva dopo diceva che il file era cambiato sul disco. Con «Salva come» il file nuovo diventava quello
      di b.txt, e il Salva dopo scriveva li' i tag di b.txt senza chiedere.
   3. «Salva» o «Salva e chiudi», e durante la scrittura la X con «Chiudi senza salvare»: la X rimette i tag
      di prima, e a scrittura finita il file restava aperto, «modificato», con quei tag vecchi. Il Salva dopo
      toglieva dal .txt, senza chiedere, il tag appena scritto. Ora l'editor mostra quello che c'e' sul disco.
   Casi vicini che non devono cambiare: senza modifiche durante l'attesa il file si chiude (anche con del
   testo in attesa al clic, anche per un foglio nuovo salvato con la finestra), un tag aggiunto durante un
   Salva normale resta «modificato», e il file scritto viene sempre comunicato al progetto.
   Si esegue il TagFileEditor VERO con un React finto; la fine della scrittura la decide la prova.
   Uso:  node scripts/test-tag-editor-slow-save.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE TAG FILE EDITOR WHILE A WRITE IS STILL RUNNING
   In a slow folder (OneDrive, network, antivirus) writing takes time, and the editor stays usable meanwhile.
   1. "Close file" -> "Save and close", and during the write a tag is added (or something is typed in the
      box, or another file is opened): once the write ended the file was closed anyway and that work
      vanished, with only the green notice. Now it closes only if nothing changed meanwhile.
   2. "Save" on a.txt and, during the write, "Open" b.txt (or "New"): once the write ended a.txt's
      remembered tags landed on b.txt, which looked modified; the X asked to discard edits never made and
      the next Save said the file had changed on disk. With "Save as" the new file became b.txt's one, and
      the next Save wrote b.txt's tags there without asking.
   3. "Save" or "Save and close", and during the write the X with "Close without saving": the X puts the
      earlier tags back, and once the write ended the file stayed open, "modified", with those old tags. The
      next Save removed from the .txt, without asking, the tag just written. Now the editor shows what is on disk.
   Neighbouring cases that must not change: with no edits during the wait the file closes (also with pending
   text at the click, also for a new sheet saved through the dialog), a tag added during a plain Save stays
   "modified", and the written file is always reported to the project.
   The REAL TagFileEditor runs with a fake React; the test decides when the write ends.
   Usage:  node scripts/test-tag-editor-slow-save.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();

// ITALIANO: un React finto con ganci numerati ed effetti con dipendenze.  ENGLISH: a fake React with numbered hooks and effects with dependencies.
const REACT = `
let S = [], k = 0, effetti = [];
export const R = { nuovo() { S = []; }, inizia() { k = 0; effetti = []; }, fine() { for (const e of effetti) e(); }, sporco: false };
export const useState = (v) => { const i = k++; const s = S; if (!(i in s)) s[i] = typeof v === 'function' ? v() : v;
    return [s[i], (x) => { const n = typeof x === 'function' ? x(s[i]) : x; if (n !== s[i]) { s[i] = n; R.sporco = true; } }]; };
export const useRef = (v) => { const i = k++; if (!(i in S)) S[i] = { current: v }; return S[i]; };
export const useEffect = (f, d) => { const i = k++; const s = S, p = s[i]; if (!p || !d || d.some((x, j) => x !== p.d[j])) effetti.push(() => { if (p && p.c) p.c(); s[i] = { d, c: f() }; }); };`;
const finti = {
    name: 'finti',
    setup(b) {
        b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'finto' }));
        b.onResolve({ filter: /^react\/jsx-runtime$/ }, () => ({ path: 'jsx', namespace: 'finto' }));
        b.onResolve({ filter: /^lucide-react$/ }, () => ({ path: 'lucide', namespace: 'finto' }));
        b.onResolve({ filter: /soundManager$/ }, () => ({ path: 'suoni', namespace: 'finto' }));
        b.onLoad({ filter: /.*/, namespace: 'finto' }, (a) => ({
            loader: 'js', contents: a.path === 'react' ? REACT
                : a.path === 'jsx' ? 'export const jsx = (t, p) => ({ t, p }); export const jsxs = jsx; export const Fragment = "F";'
                    : a.path === 'lucide' ? 'export const X = "i", FilePlus2 = "i", FolderOpen = "i", Save = "i", Tag = "i", ListPlus = "i", FileX2 = "i";'
                        : 'export const soundManager = { pop() { }, click() { }, chime() { } };',
        }));
    },
};
const uscita = await esbuild.build({
    stdin: { contents: "export { TagFileEditor } from './src/components/TagFileEditor'; export { R } from 'react';", resolveDir: radice, loader: 'ts' },
    bundle: true, format: 'esm', platform: 'node', write: false, jsx: 'automatic', plugins: [finti], logLevel: 'silent',
});
const M = await import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));

globalThis.window = globalThis;
// ITALIANO: i pulsanti che chiudono mettono un ascoltatore su window (fermaClicDiSeguito).  ENGLISH: the closing buttons put a listener on window.
globalThis.addEventListener = () => { }; globalThis.removeEventListener = () => { };
const attendi = async () => { for (let i = 0; i < 8; i++) await new Promise(ok => setTimeout(ok, 0)); };
// ITALIANO: un file sul disco; con `lento` la scrittura resta ferma finche' la prova non chiama sblocca().
// ENGLISH: a file on disk; with `lento` the write stays still until the test calls sblocca().
const file = (nome, testo, lento = false) => {
    const f = { name: nome, testo, lento, scritture: 0, sblocca: () => { } };
    f.getFile = async () => new File([f.testo], nome, { type: 'text/plain' });
    f.createWritable = async () => { let s = ''; return {
        write: async (x) => { s += x; },
        close: async () => { if (f.lento) await new Promise(ok => { f.sblocca = ok; }); f.testo = s; f.scritture++; },
        abort: async () => { },
    }; };
    return f;
};
const testi = new Proxy({}, { get: (_, k) => String(k) });
const piatto = (n) => n == null || typeof n === 'boolean' ? [] : Array.isArray(n) ? n.flatMap(piatto) : typeof n === 'object' ? [n, ...piatto(n.p && n.p.children)] : [n];
const scritto = (n) => piatto(n).filter(x => typeof x === 'string' || typeof x === 'number').join('').trim();

/* ITALIANO: l'editor appena aperto, foglio bianco. `apri(f)` e `salvaCome(f)` scelgono il file nella finestra finta.
   ENGLISH: the editor just opened, blank sheet. `apri(f)` and `salvaCome(f)` pick the file in the fake dialog. */
const editor = () => {
    M.R.nuovo();
    const e = { avvisi: [], alProgetto: [] };
    const props = { isOpen: true, onClose() { props.isOpen = false; }, t: testi, isDarkMode: true, lang: 'en', showNotification: (m, tipo) => e.avvisi.push([m, tipo]),
        onFileSaved: (nome, tags) => e.alProgetto.push([nome, tags.join('|')]), projectTags: [], onImportTagsToProject() { } };
    let albero;
    const disegna = () => { do { M.R.sporco = false; M.R.inizia(); albero = M.TagFileEditor(props); M.R.fine(); } while (M.R.sporco); return piatto(albero); };
    const tasto = (nome) => disegna().filter(n => n.t === 'button' && scritto(n) === nome).pop();
    e.premi = async (nome) => {
        const b = tasto(nome);
        // ITALIANO: un pulsante spento o assente non fa niente: lo dice il controllo dopo.  ENGLISH: an off or missing button does nothing: the next check tells.
        if (!b || b.p.disabled) { console.log(`    (pulsante ${b ? 'spento' : 'assente'}: ${nome})`); return; }
        b.p.onClick(); disegna(); await attendi(); disegna();
    };
    const casella = () => disegna().find(n => n.t === 'input' && n.p.type === 'text');
    e.digita = (testo) => { casella().p.onChange({ target: { value: testo } }); disegna(); };
    e.aggiungi = (tag) => { e.digita(tag); casella().p.onKeyDown({ key: 'Enter', preventDefault() { } }); disegna(); };
    e.togli = (tag) => { piatto(disegna().find(n => n.t === 'span' && n.p.title && scritto(n) === tag)).find(n => n.t === 'button').p.onClick(); disegna(); };
    e.casella = () => casella().p.value;
    e.titolo = () => scritto(disegna().find(n => n.t === 'p'));
    e.tag = () => disegna().filter(n => n.t === 'span' && n.p.title).map(scritto).join('|');
    e.chiede = (testo) => disegna().some(n => n.t === 'p' && scritto(n) === testo);
    e.x = () => { disegna().find(n => n.t === 'button').p.onClick(); disegna(); return e.chiede('tagEditorDiscardConfirm'); };
    e.apri = async (f) => {
        globalThis.showOpenFilePicker = async () => [f];
        await e.premi('tagEditorOpen');
        if (e.chiede('tagEditorDiscardConfirm')) await e.premi('closeWithoutSaving');
    };
    e.nuovo = async () => { await e.premi('tagEditorNew'); if (e.chiede('tagEditorDiscardConfirm')) await e.premi('closeWithoutSaving'); };
    e.salvaCome = async (f) => { globalThis.showSaveFilePicker = async () => f; await e.premi('tagEditorSaveAs'); };
    e.salvaEChiudi = async () => { await e.premi('tagEditorCloseFile'); await e.premi('saveAndClose'); };
    e.finisci = async (f) => { f.sblocca(); await attendi(); disegna(); };
    // ITALIANO: la X con «Chiudi senza salvare», e la riapertura della finestra (il componente resta montato, come in App).
    // ENGLISH: the X with "Close without saving", and the window reopened (the component stays mounted, as in App).
    e.scarta = async () => { const chiesto = e.x(); if (chiesto) await e.premi('closeWithoutSaving'); return chiesto; };
    e.riapri = async () => { props.isOpen = true; disegna(); await attendi(); disegna(); };
    return e;
};
const VUOTO = 'tagEditorNoFile';
const conA = async (lento = true) => {
    const e = editor(), a = file('a.txt', 'cat, dog,');
    await e.apri(a); e.aggiungi('NUOVO'); a.lento = lento;
    return { e, a };
};

console.log('\n--- «Salva e chiudi» lento, e intanto si continua a lavorare ---');
{
    const { e, a } = await conA();
    await e.salvaEChiudi(); e.aggiungi('DURANTE'); await e.finisci(a);
    dice('un tag aggiunto durante la scrittura: il file resta aperto e modificato, il tag c\'e\'', ['a.txt •', 'cat|dog|NUOVO|DURANTE', 'cat, dog, NUOVO,'], [e.titolo(), e.tag(), a.testo]);
    a.lento = false; await e.salvaEChiudi();
    dice('...e il «Salva e chiudi» dopo lo scrive e chiude, senza domande', [VUOTO, '', 'cat, dog, NUOVO, DURANTE,'], [e.titolo(), e.tag(), a.testo]);
}
{
    const { e, a } = await conA();
    await e.salvaEChiudi(); e.digita('a meta'); await e.finisci(a);
    dice('del testo nella casella senza Invio: il file resta aperto e il testo resta', ['a.txt', 'cat|dog|NUOVO', 'a meta'], [e.titolo(), e.tag(), e.casella()]);
    dice('...e la X chiede prima di buttarlo', true, e.x());
}
{
    const { e, a } = await conA(), b = file('b.txt', 'car, road,');
    await e.salvaEChiudi(); await e.apri(b); e.aggiungi('IN_B'); await e.finisci(a);
    dice('un altro file aperto intanto: resta aperto con le sue modifiche', ['b.txt •', 'car|road|IN_B', 'cat, dog, NUOVO,'], [e.titolo(), e.tag(), a.testo]);
}

console.log('\n--- «Salva» lento, e intanto si apre un altro file ---');
{
    const { e, a } = await conA(), b = file('b.txt', 'car, road,');
    await e.premi('tagEditorSave'); await e.apri(b); await e.finisci(a);
    dice('b.txt non risulta modificato', ['b.txt', 'car|road'], [e.titolo(), e.tag()]);
    dice('a.txt e\' stato scritto e comunicato al progetto con i suoi tag', ['cat, dog, NUOVO,', [['a.txt', 'cat|dog|NUOVO']], [['tagEditorSaved: a.txt', 'success']]], [a.testo, e.alProgetto, e.avvisi]);
    e.aggiungi('Z'); await e.premi('tagEditorSave');
    dice('un Salva su b.txt non dice che e\' cambiato da fuori e scrive i suoi tag', [false, 'car, road, Z,', 'cat, dog, NUOVO,'], [e.chiede('saveTxtChangedTitle'), b.testo, a.testo]);
}
{
    const { e, a } = await conA(), b = file('b.txt', 'car, road,');
    await e.premi('tagEditorSave'); await e.apri(b); await e.finisci(a);
    dice('la X non chiede di scartare modifiche mai fatte', false, e.x());
}
{
    const { e, a } = await conA();
    await e.premi('tagEditorSave'); await e.nuovo(); await e.finisci(a);
    dice('«Nuovo» durante la scrittura: il foglio resta bianco e non modificato', [VUOTO, '', false], [e.titolo(), e.tag(), e.x()]);
    dice('...e resta bianco', '', e.tag());
}

console.log('\n--- «Salva come» lento, e intanto si cambia file ---');
{
    const { e } = await conA(false), c = file('c.txt', '', true), b = file('b.txt', 'car, road,');
    await e.salvaCome(c); await e.apri(b); await e.finisci(c);
    dice('il file aperto resta b.txt, non modificato', ['b.txt', 'car|road', 'cat, dog, NUOVO,'], [e.titolo(), e.tag(), c.testo]);
    e.aggiungi('Z'); await e.premi('tagEditorSave');
    dice('il Salva dopo scrive b.txt e non tocca c.txt', ['car, road, Z,', 'cat, dog, NUOVO,'], [b.testo, c.testo]);
}
{
    // ITALIANO: qui l'handle e' null prima e dopo: confrontare solo l'handle non basterebbe.
    // ENGLISH: here the handle is null before and after: comparing the handle alone would not do.
    const e = editor(), c = file('c.txt', '', true);
    e.aggiungi('uno'); await e.salvaCome(c); await e.nuovo(); e.aggiungi('due'); await e.finisci(c);
    dice('da un foglio nuovo, poi «Nuovo»: il secondo foglio non prende il nome del primo', [VUOTO + ' •', 'due', 'uno,'], [e.titolo(), e.tag(), c.testo]);
}

console.log('\n--- scrittura lenta, e intanto X e «Chiudi senza salvare» ---');
{
    const { e, a } = await conA();
    await e.salvaEChiudi();
    dice('premessa: la X chiede, perche\' le modifiche non sono ancora scritte', true, await e.scarta());
    await e.finisci(a); await e.riapri();
    dice('«Salva e chiudi»: alla riapertura il foglio e\' bianco e il file ha il tag nuovo', [VUOTO, '', 'cat, dog, NUOVO,'], [e.titolo(), e.tag(), a.testo]);
    dice('...e la X non chiede niente', false, e.x());
}
{
    const { e, a } = await conA();
    await e.premi('tagEditorSave'); await e.scarta(); await e.finisci(a); await e.riapri();
    dice('«Salva»: alla riapertura il file ha i tag scritti e non risulta modificato', ['a.txt', 'cat|dog|NUOVO'], [e.titolo(), e.tag()]);
    a.lento = false; e.aggiungi('POI'); await e.premi('tagEditorSave');
    dice('...e il Salva dopo tiene il tag di prima, senza domande', [false, 'cat, dog, NUOVO, POI,'], [e.chiede('saveTxtChangedTitle'), a.testo]);
}
{
    const { e } = await conA(false), c = file('c.txt', '', true);
    await e.salvaCome(c); await e.scarta(); await e.finisci(c); await e.riapri();
    dice('«Salva come»: lo stesso, sul file nuovo', ['c.txt', 'cat|dog|NUOVO', 'cat, dog, NUOVO,'], [e.titolo(), e.tag(), c.testo]);
}
{
    const { e, a } = await conA();
    await e.premi('tagEditorSave'); await e.scarta(); await e.riapri(); e.aggiungi('DOPO'); await e.finisci(a);
    dice('riaperto prima della fine e aggiunto un tag: quel lavoro resta, da salvare', ['a.txt •', 'cat|dog|DOPO'], [e.titolo(), e.tag()]);
}
{
    const { e, a } = await conA();
    await e.salvaEChiudi(); await e.scarta(); await e.riapri(); e.digita('a meta'); await e.finisci(a);
    dice('riaperto e scritto nella casella: il file resta aperto e il testo resta', ['a.txt', 'cat|dog|NUOVO', 'a meta'], [e.titolo(), e.tag(), e.casella()]);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const { e, a } = await conA();
    await e.salvaEChiudi(); await e.finisci(a);
    dice('«Salva e chiudi» senza modifiche durante l\'attesa: chiude', [VUOTO, '', 'cat, dog, NUOVO,'], [e.titolo(), e.tag(), a.testo]);
}
{
    const { e, a } = await conA();
    e.digita('in attesa'); await e.salvaEChiudi(); await e.finisci(a);
    dice('...anche con del testo in attesa al momento del clic, che viene scritto', [VUOTO, '', '', 'cat, dog, NUOVO, in attesa,'], [e.titolo(), e.tag(), e.casella(), a.testo]);
}
{
    const { e, a } = await conA(false);
    e.digita('in attesa'); await e.salvaEChiudi();
    dice('...e con una scrittura veloce', [VUOTO, '', '', 'cat, dog, NUOVO, in attesa,'], [e.titolo(), e.tag(), e.casella(), a.testo]);
}
{
    const { e, a } = await conA();
    await e.salvaEChiudi(); e.aggiungi('ripensato'); e.togli('ripensato'); await e.finisci(a);
    dice('...e se l\'elenco e\' tornato quello scritto', [VUOTO, ''], [e.titolo(), e.tag()]);
}
{
    const e = editor(), n = file('nuovo.txt', '', true);
    e.aggiungi('uno'); globalThis.showSaveFilePicker = async () => n;
    await e.salvaEChiudi(); await e.finisci(n);
    dice('un foglio nuovo salvato con la finestra: scritto e chiuso', [VUOTO, '', 'uno,'], [e.titolo(), e.tag(), n.testo]);
}
{
    const { e, a } = await conA();
    await e.premi('tagEditorSave'); await e.finisci(a);
    dice('Salva lento senza modifiche: il pallino si spegne', 'a.txt', e.titolo());
    e.aggiungi('ALTRO'); await e.premi('tagEditorSave'); e.aggiungi('DURANTE'); await e.finisci(a);
    dice('Salva lento con un tag aggiunto intanto: resta modificato', ['a.txt •', 'cat|dog|NUOVO|ALTRO|DURANTE'], [e.titolo(), e.tag()]);
}
{
    const { e } = await conA(false), c = file('c.txt', '', true);
    await e.salvaCome(c); await e.finisci(c);
    dice('«Salva come» sullo stesso foglio: il file aperto diventa quello nuovo', 'c.txt', e.titolo());
}

process.exit(esito());

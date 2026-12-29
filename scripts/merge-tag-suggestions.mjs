/*
 * ITALIANO: unisce nuovi tag al dizionario dei suggerimenti senza creare doppioni.
 *
 *   Passo 1 — guarda cosa c'e' di nuovo:
 *     node scripts/merge-tag-suggestions.mjs lista1.txt lista2.txt
 *   Stampa quanti tag erano gia' presenti (e in quale categoria) e quali mancano.
 *   Con --out piano.json scrive un file gia' pronto da riempire, dove per ogni tag
 *   nuovo si indica la categoria e la traduzione italiana. Se quel file c'e' gia', le voci
 *   gia' riempite restano: i tag nuovi si aggiungono vuoti, niente si riscrive da zero.
 *
 *   Passo 2 — inseriscili davvero:
 *     node scripts/merge-tag-suggestions.mjs --apply piano.json
 *   Aggiunge ogni tag in fondo alla sua categoria dentro src/constants/tagSuggestions.ts.
 *   Non tocca nulla se un tag risulta gia' presente o se la categoria non esiste.
 *
 * ENGLISH: merges new tags into the suggestion dictionary without ever creating duplicates.
 *   Step 1 reports what is new, step 2 (--apply) inserts them into their category.
 *   An existing --out plan is merged, never rewritten from scratch: filled entries stay.
 *   A tag already in the dictionary is never inserted twice, whatever its spelling.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE_TAG = path.join(ROOT, 'src', 'constants', 'tagSuggestions.ts');

const argv = process.argv.slice(2);
const argOf = (n) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : null; };
const APPLY = argOf('apply');
const OUT = argOf('out');
const ingressi = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')));

// ITALIANO: due tag sono "lo stesso tag" anche se scritti con trattini bassi, doppi spazi
//   o maiuscole diverse: e' cosi' che si evitano i doppioni veri.
// ENGLISH: two tags are "the same tag" even when spelled with underscores, extra spaces or
//   different case: that is what actually prevents duplicates.
// ITALIANO: il testo tra parentesi resta nella chiave: 'spring (object)' (la molla) e
//   'aura (sousou no frieren)' (un personaggio) sono tag diversi da 'spring' e 'aura'. Prima la
//   chiave lo toglieva e il rapporto li dava per "gia' nel dizionario" senza avvisare.
// ENGLISH: the text in parentheses stays in the key: 'spring (object)' (the coil) and
//   'aura (sousou no frieren)' (a character) are different tags from 'spring' and 'aura'. The key
//   used to remove it and the report called them "already in the dictionary" without a word.
// ITALIANO: i pesi dei prompt: '(masterpiece)', '((best quality))', '(smile:1.2)', '[blue sky]' sono
//   i tag masterpiece, best quality, smile, blue sky con un peso intorno. Si tolgono prima di tutto,
//   altrimenti il rapporto li proponeva come tag nuovi. Restano i tag che sono parentesi e basta:
//   '(x)' (una lettera sola, senza peso) e '(o)_(o)' (parentesi dentro) non sono pesi.
// ENGLISH: prompt weights: '(masterpiece)', '((best quality))', '(smile:1.2)', '[blue sky]' are the
//   tags masterpiece, best quality, smile, blue sky with a weight around them. They are removed first,
//   otherwise the report offered them as new tags. Tags that are just parentheses stay: '(x)' (one
//   letter, no weight) and '(o)_(o)' (parentheses inside) are not weights.
const senzaPeso = s => {
    const m = /^[([]+([^()[\]]*?)(:[\d.]+)?[)\]]+$/.exec(s);
    return m && (m[2] || /[\p{L}\p{N}].*[\p{L}\p{N}]/u.test(m[1])) ? m[1].trim() : s;
};
// ITALIANO: gli spazi attorno alla parentesi di una precisazione non contano: 'miku(vocaloid)' e
//   'miku ( vocaloid )' diventano 'miku (vocaloid)'. Solo con una lettera o una cifra sia prima
//   sia dopo la parentesi, cosi' '(o)_(o)', '(x)', ':(' e le emoticon giapponesi come 'o(^-^)o'
//   o 'ヽ(・∀・)ﾉ' restano come sono.
// ENGLISH: the spaces around a qualifier's parenthesis do not count: 'miku(vocaloid)' and
//   'miku ( vocaloid )' become 'miku (vocaloid)'. Only with a letter or a digit both before and
//   after the parenthesis, so '(o)_(o)', '(x)', ':(' and Japanese emoticons such as 'o(^-^)o' or
//   'ヽ(・∀・)ﾉ' stay as they are.
// ITALIANO: lettere latine soltanto: gli occhi di 'ლ(ಠ益ಠლ)' o 'щ(ﾟдﾟщ)' per Unicode sono lettere.
// ENGLISH: Latin letters only: the eyes of 'ლ(ಠ益ಠლ)' or 'щ(ﾟдﾟщ)' are letters for Unicode.
const spaziParentesi = s => s.replace(/([\p{Script=Latin}0-9])\s*\(\s*(?=[\p{Script=Latin}0-9])/gu, '$1 (').replace(/([\p{Script=Latin}0-9])\s+\)/gu, '$1)');
const chiave = t => spaziParentesi(senzaPeso(String(t).toLowerCase().trim()).replace(/[_\s]+/g, ' ').trim());

// ITALIANO: la forma con cui un tag nuovo entra nel dizionario, dove sono tutti in minuscolo con
//   spazi singoli: 'Blue_Sky' diventa 'blue sky'. Le parentesi restano (come in chiave),
//   e un'emoticon senza lettere ne' cifre (^_^) tiene i suoi trattini bassi.
// ENGLISH: the form in which a new tag enters the dictionary, where every tag is lowercase with
//   single spaces: 'Blue_Sky' becomes 'blue sky'. Parentheses stay (as in chiave), and an
//   emoticon without letters or digits (^_^) keeps its underscores.
// ITALIANO: il trattino basso resta anche dove fa parte del tag, perche' i modelli conoscono
//   solo quella forma: le emoticon di WD14 (o_o, x_x, 0_0: un segno, _, un segno, piu' le poche
//   piu' lunghe) e i tag di qualita' di Pony (score_9, score_8_up, source_anime, rating_safe).
//   Vale anche per un piano corretto a mano, che passa di qui con --apply.
// ENGLISH: the underscore also stays where it is part of the tag, because models only know that
//   form: the WD14 emoticons (o_o, x_x, 0_0: one sign, _, one sign, plus the few longer ones)
//   and Pony's quality tags (score_9, score_8_up, source_anime, rating_safe). This also holds for
//   a plan corrected by hand, which goes through here on --apply.
const EMOTICON_LUNGHE = new Set(['(o)_(o)', '<o>_<o>', '<|>_<|>', '||_||']);
const tieneTrattino = s => /^[^\s_]_[^\s_]$/u.test(s) || EMOTICON_LUNGHE.has(s) || /^(score|source|rating)_[\p{L}\p{N}_]+$/u.test(s);
const grafia = t => {
    const s = senzaPeso(String(t).toLowerCase().trim());
    if (tieneTrattino(s)) return s;
    return (/[\p{L}\p{N}]/u.test(s) ? spaziParentesi(s.replace(/[_\s]+/g, ' ')) : s.replace(/\s+/g, ' ')).trim();
};

function leggiDizionario() {
    const src = fs.readFileSync(FILE_TAG, 'utf8');
    const categorie = [];
    const reCat = /\{\s*\n\s*id: '([^']+)',\s*\n\s*name: \{ it: '((?:[^'\\]|\\.)*)', en: '((?:[^'\\]|\\.)*)' \}/g;
    let m;
    while ((m = reCat.exec(src)) !== null) categorie.push({ id: m[1], it: m[2], en: m[3], da: m.index });
    categorie.forEach((c, i) => { c.a = i + 1 < categorie.length ? categorie[i + 1].da : src.length; });

    const perChiave = new Map();
    for (const c of categorie) {
        c.tags = [];
        const blocco = src.slice(c.da, c.a);
        const reTag = /\{ tag: '((?:[^'\\]|\\.)*)'/g;
        let t;
        while ((t = reTag.exec(blocco)) !== null) {
            // ITALIANO: l'inverso di esc() qui sotto: via la protezione dell'apostrofo e della barra,
            //   altrimenti '\m/' non risultava mai gia' presente e --apply lo riscriveva.
            // ENGLISH: the inverse of esc() below: both the apostrophe's and the backslash's protection
            //   go, otherwise '\m/' was never found as already present and --apply wrote it again.
            const nome = t[1].replace(/\\(.)/g, '$1');
            c.tags.push(nome);
            if (!perChiave.has(chiave(nome))) perChiave.set(chiave(nome), { tag: nome, categoria: c.id });
        }
    }
    return { src, categorie, perChiave };
}

// ITALIANO: il testo di un file di tag dai suoi byte, con la stessa regola di decodificaSidecar
//   dell'app: BOM FF FE / FE FF -> UTF-16 (Blocco note "Unicode", ">" di Windows PowerShell 5.1),
//   altrimenti UTF-8 valido senza caratteri NUL (il BOM UTF-8 lo toglie TextDecoder). Il resto
//   torna null. Prima si leggeva sempre in UTF-8: un file UTF-16 dava tag pieni di NUL, "hat" non
//   risultava gia' nel dizionario e il piano lo riproponeva.
// ENGLISH: a tag file's text from its bytes, with the same rule as the app's decodificaSidecar:
//   BOM FF FE / FE FF -> UTF-16 (Notepad "Unicode", ">" in Windows PowerShell 5.1), otherwise valid
//   UTF-8 with no NUL characters (TextDecoder drops the UTF-8 BOM). Anything else returns null. It
//   used to be always read as UTF-8: a UTF-16 file gave NUL-filled tags, "hat" was not found in the
//   dictionary and the plan offered it again.
const decodifica = (buf) => {
    try {
        if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder('utf-16le', { fatal: true }).decode(buf.subarray(2));
        if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) {
            const corpo = Buffer.from(buf.subarray(2));
            if (corpo.length % 2 !== 0) return null;
            return new TextDecoder('utf-16le', { fatal: true }).decode(corpo.swap16());
        }
        const testo = new TextDecoder('utf-8', { fatal: true }).decode(buf);
        return testo.includes('\u0000') ? null : testo;
    } catch (_) {
        return null;
    }
};

function leggiTagDaFile(file) {
    const testo = decodifica(fs.readFileSync(file));
    // ITALIANO: un file che non si decodifica ferma tutto, invece di proporre tag storpiati.
    // ENGLISH: a file that cannot be decoded stops everything, instead of offering mangled tags.
    if (testo === null) {
        console.error(`${file}: non e' UTF-8 ne' UTF-16 con BOM, impossibile leggerlo. Risalvalo in UTF-8 e rilancia.`);
        process.exit(1);
    }
    let grezzi = [];
    if (file.toLowerCase().endsWith('.json')) {
        // ITALIANO: un .json rotto (una virgola in fondo all'elenco) ferma tutto con il nome del file,
        //   come in --apply: prima usciva un SyntaxError con lo stack trace e non si sapeva quale file.
        // ENGLISH: a broken .json (a trailing comma in the list) stops everything naming the file, as
        //   in --apply: it used to throw a SyntaxError with the stack trace and no file name.
        let d;
        try {
            d = JSON.parse(testo);
        } catch (_) {
            console.error(`${file}: non e' un JSON valido (controlla virgole, virgolette e parentesi), nessun rapporto scritto.`);
            process.exit(1);
        }
        // ITALIANO: il .json salvato dall'editor porta anche nome dell'app, tipo e versione:
        //   se ne prendessi tutte le stringhe finirebbe "Images Tag Manager for LORAs" fra i tag.
        // ENGLISH: the .json written by the editor also carries the app name, type and version:
        //   collecting every string would file "Images Tag Manager for LORAs" as a tag.
        if (d && typeof d === 'object' && !Array.isArray(d) && (Array.isArray(d.tags) || Array.isArray(d.globalTriggers))) {
            grezzi = [...(d.globalTriggers || []), ...(d.tags || [])].filter(v => typeof v === 'string');
        } else {
            const SALTA = new Set(['app', 'type', 'version', 'format', 'generator', 'exportedAt', 'name']);
            const raccogli = (v, chiave) => {
                if (SALTA.has(chiave)) return;
                if (typeof v === 'string') grezzi.push(v);
                else if (Array.isArray(v)) v.forEach(x => raccogli(x, chiave));
                else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => raccogli(x, k));
            };
            raccogli(d, '');
        }
    } else {
        // i .txt dei dataset separano con virgole, a volte con a capo
        grezzi = testo.split(/[,\n\r]+/);
    }
    return grezzi.map(t => t.trim()).filter(Boolean);
}

// ---------------------------------------------------------------------------
// Passo 2: inserimento vero
// ---------------------------------------------------------------------------
if (APPLY) {
    // ITALIANO: il piano corretto a mano passa dalla stessa decodifica dei file di tag: risalvato con
    //   Windows PowerShell 5.1 o con il Blocco note ha un BOM (o e' UTF-16), e prima JSON.parse si
    //   fermava con uno stack trace. Un piano illeggibile o con un JSON rotto ferma tutto con un messaggio.
    // ENGLISH: the hand-corrected plan goes through the same decoding as the tag files: saved again
    //   with Windows PowerShell 5.1 or Notepad it has a BOM (or is UTF-16), and JSON.parse used to stop
    //   with a stack trace. An unreadable plan or broken JSON stops everything with a message.
    const testoPiano = decodifica(fs.readFileSync(APPLY));
    if (testoPiano === null) {
        console.error(`${APPLY}: non e' UTF-8 ne' UTF-16 con BOM, impossibile leggerlo. Risalvalo in UTF-8 e rilancia.`);
        process.exit(1);
    }
    let piano;
    try {
        piano = JSON.parse(testoPiano);
    } catch (_) {
        console.error(`${APPLY}: non e' un JSON valido (controlla virgole, virgolette e parentesi), nessun tag aggiunto.`);
        process.exit(1);
    }
    // ITALIANO: un JSON valido ma che non e' un oggetto (null, elenco, testo, numero) prima faceva
    //   fermare lo script con un TypeError e lo stack trace.
    // ENGLISH: valid JSON that is not an object (null, list, string, number) used to stop the
    //   script with a TypeError and the stack trace.
    if (piano === null || typeof piano !== 'object' || Array.isArray(piano)) {
        console.error(`${APPLY}: il piano deve essere un oggetto { tag: { categoria, it } }, nessun tag aggiunto.`);
        process.exit(1);
    }
    const { src, categorie, perChiave } = leggiDizionario();
    const perCategoria = new Map();
    const saltati = [];

    for (const [tag, info] of Object.entries(piano)) {
        const k = chiave(tag);
        if (perChiave.has(k)) { saltati.push(`${tag} -> gia' presente in ${perChiave.get(k).categoria}`); continue; }
        // ITALIANO: una voce null (o testo, numero, elenco) si salta invece di fermare tutto.
        // ENGLISH: a null (or string, number, list) entry is skipped instead of stopping everything.
        if (info === null || typeof info !== 'object' || Array.isArray(info)) { saltati.push(`${tag} -> voce non valida (servono categoria e it)`); continue; }
        const cat = categorie.find(c => c.id === info.categoria);
        if (!cat) { saltati.push(`${tag} -> categoria sconosciuta "${info.categoria}"`); continue; }
        if (!info.it || !String(info.it).trim()) { saltati.push(`${tag} -> manca la traduzione italiana`); continue; }
        if (!perCategoria.has(cat.id)) perCategoria.set(cat.id, []);
        perCategoria.get(cat.id).push({ tag: grafia(tag), it: String(info.it).trim() });
        perChiave.set(k, { tag: grafia(tag), categoria: cat.id });   // niente doppioni dentro lo stesso piano
    }

    // inserisco partendo dal fondo del file, cosi' le posizioni non si spostano
    let nuovo = src;
    const daFare = categorie.filter(c => perCategoria.has(c.id)).sort((a, b) => b.da - a.da);
    for (const cat of daFare) {
        const blocco = nuovo.slice(cat.da, cat.a);
        const ultimo = blocco.lastIndexOf('{ tag:');
        if (ultimo === -1) { saltati.push(`categoria ${cat.id} senza tag, saltata`); continue; }
        const fineRiga = blocco.indexOf('\n', ultimo);
        const punto = cat.da + (fineRiga === -1 ? blocco.length : fineRiga);
        const esc = s => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        const righe = perCategoria.get(cat.id)
            .map(v => `\n            { tag: '${esc(v.tag)}', translations: { it: '${esc(v.it)}', en: '${esc(v.tag)}' } },`)
            .join('');
        nuovo = nuovo.slice(0, punto) + righe + nuovo.slice(punto);
        console.log(`  ${cat.en}: +${perCategoria.get(cat.id).length}`);
    }

    if (nuovo !== src) {
        fs.writeFileSync(FILE_TAG, nuovo);
        const aggiunti = [...perCategoria.values()].reduce((s, v) => s + v.length, 0);
        console.log(`\naggiunti ${aggiunti} tag a ${perCategoria.size} categorie`);
    } else {
        console.log('\nnessun tag da aggiungere');
    }
    if (saltati.length) {
        console.log(`\nsaltati ${saltati.length}:`);
        saltati.forEach(s => console.log('  ' + s));
    }
    console.log('\nora lancia:  npx tsc --noEmit');
    process.exit(0);
}

// ---------------------------------------------------------------------------
// Passo 1: rapporto
// ---------------------------------------------------------------------------
if (ingressi.length === 0) {
    console.log('uso: node scripts/merge-tag-suggestions.mjs <file di tag...> [--out piano.json]');
    console.log('     node scripts/merge-tag-suggestions.mjs --apply piano.json');
    process.exit(1);
}

// ITALIANO: un piano gia' scritto con --out (forse riempito a mano, anche centinaia di voci) prima
//   si riscriveva da zero rilanciando il passo 1, e categorie e traduzioni sparivano senza avviso.
//   Ora si legge (stessa decodifica di --apply) e si unisce; se esiste ma non e' un piano leggibile
//   ci si ferma prima di tutto, senza toccarlo. Un file vuoto non contiene lavoro: si scrive.
// ENGLISH: a plan already written with --out (maybe filled in by hand, even hundreds of entries)
//   used to be rewritten from scratch when step 1 ran again, and categories and translations were
//   gone without a warning. Now it is read (same decoding as --apply) and merged; if it exists but
//   is not a readable plan everything stops first, without touching it. An empty file holds no work.
const leggiPianoEsistente = (file) => {
    if (!fs.existsSync(file)) return null;
    const testo = decodifica(fs.readFileSync(file));
    if (testo !== null && !testo.trim()) return null;
    let piano = null;
    try { if (testo !== null) piano = JSON.parse(testo); } catch (_) { piano = null; }
    if (piano === null || typeof piano !== 'object' || Array.isArray(piano)) {
        console.error(`${file}: esiste gia' e non e' un piano leggibile { tag: { categoria, it } }, non lo sovrascrivo. Correggilo, spostalo o scegli un altro nome con --out.`);
        process.exit(1);
    }
    // ITALIANO: anche una sola voce che non e' un oggetto { categoria, it } (testo, elenco, numero, null:
    //   scritta a mano in un'altra forma, o un JSON che non e' un piano, come l'esportazione dei tag del
    //   progetto) ferma tutto: prima la voce tornava vuota, o le chiavi del file diventavano tag, senza avviso.
    // ENGLISH: even one entry that is not an object { categoria, it } (string, list, number, null: written
    //   by hand in another form, or a JSON that is not a plan, like the project tags export) stops
    //   everything: the entry used to come back empty, or the file's keys became tags, without a warning.
    // ITALIANO: lo stesso per una voce oggetto senza ne' «categoria» ne' «it» (e non vuota): un JSON di
    //   soli oggetti che non e' un piano (un file di configurazione, di traduzioni) veniva riscritto.
    // ENGLISH: the same for an object entry with neither "categoria" nor "it" (and not empty): a JSON of
    //   objects only that is not a plan (a configuration or translations file) was rewritten.
    const nonPiano = v => Object.keys(v).length > 0 && !('categoria' in v) && !('it' in v);
    const storta = Object.entries(piano).find(([, v]) => v === null || typeof v !== 'object' || Array.isArray(v) || nonPiano(v));
    if (storta) {
        console.error(`${file}: esiste gia' ma la voce "${storta[0]}" non e' { categoria, it }: non e' un piano leggibile, non lo sovrascrivo. Correggilo, spostalo o scegli un altro nome con --out.`);
        process.exit(1);
    }
    return piano;
};
const pianoPrima = OUT ? leggiPianoEsistente(OUT) : null;

const { categorie, perChiave } = leggiDizionario();
console.log(`dizionario attuale: ${perChiave.size} tag in ${categorie.length} categorie\n`);

const visti = new Map();     // chiave -> prima grafia incontrata, nella forma del dizionario
for (const f of ingressi) {
    const tags = leggiTagDaFile(f);
    let nuoviQui = 0;
    for (const t of tags) {
        const k = chiave(t);
        if (!k) continue;
        if (!visti.has(k)) { visti.set(k, grafia(t)); if (!perChiave.has(k)) nuoviQui++; }
    }
    console.log(`${path.basename(f)}: ${tags.length} tag letti, ${nuoviQui} mai visti prima`);
}

const gia = [...visti.keys()].filter(k => perChiave.has(k));
const nuovi = [...visti.entries()].filter(([k]) => !perChiave.has(k)).map(([, t]) => t).sort();

console.log(`\ntag distinti nei file : ${visti.size}`);
console.log(`gia' nel dizionario   : ${gia.length}  (non vanno reinseriti)`);
console.log(`da aggiungere         : ${nuovi.length}`);

if (nuovi.length) {
    console.log('\nnuovi:');
    nuovi.forEach(t => console.log('  ' + t));
}

if (OUT) {
    const piano = {};
    nuovi.forEach(t => { piano[t] = { categoria: '', it: '' }; });
    // ITALIANO: le voci del piano di prima, confrontate con chiave() come i tag (un 'ZZQX_Beta' scritto
    //   a mano e' 'zzqx beta'): se lo stesso tag c'e' due volte vince la voce riempita. Un tag ancora
    //   nuovo tiene la sua voce, uno che non e' nei file di adesso resta nel piano, uno che nel
    //   frattempo e' nel dizionario si toglie (--apply lo salterebbe comunque).
    // ENGLISH: the entries of the earlier plan, compared with chiave() like the tags (a hand-written
    //   'ZZQX_Beta' is 'zzqx beta'): when the same tag is there twice the filled entry wins. A tag
    //   that is still new keeps its entry, one not in the current files stays in the plan, one that
    //   meanwhile is in the dictionary is removed (--apply would skip it anyway).
    let tenute = 0, fuori = 0, tolte = 0;
    if (pianoPrima) {
        const riempita = v => !!v && typeof v === 'object' && !Array.isArray(v) && (String(v.categoria ?? '').trim() !== '' || String(v.it ?? '').trim() !== '');
        const prima = new Map();
        for (const [tag, info] of Object.entries(pianoPrima)) {
            const k = chiave(tag);
            if (!k || (prima.has(k) && (riempita(prima.get(k).info) || !riempita(info)))) continue;
            prima.set(k, { tag, info });
        }
        const nuoviPerChiave = new Map(nuovi.map(t => [chiave(t), t]));
        for (const [k, { tag, info }] of prima) {
            if (perChiave.has(k)) { tolte++; continue; }
            const nome = nuoviPerChiave.get(k);
            if (nome === undefined) fuori++;
            piano[nome ?? tag] = info && typeof info === 'object' && !Array.isArray(info) ? info : { categoria: '', it: '' };
            if (riempita(info)) tenute++;
        }
    }
    const ordinato = {};
    Object.keys(piano).sort().forEach(t => { ordinato[t] = piano[t]; });
    fs.writeFileSync(OUT, JSON.stringify(ordinato, null, 1));
    console.log(`\nscritto ${OUT} — riempi "categoria" e "it" per ogni tag, poi --apply`);
    if (pianoPrima) {
        console.log(`${OUT} c'era gia': ${tenute === 1 ? "tenuta 1 voce gia' riempita" : `tenute ${tenute} voci gia' riempite`} (categoria e traduzione)`);
        if (fuori) console.log(`  ${fuori === 1 ? "1 voce del piano non e' nei file di adesso: resta" : `${fuori} voci del piano non sono nei file di adesso: restano`} nel piano`);
        if (tolte) console.log(`  ${tolte === 1 ? "1 voce del piano e' gia' nel dizionario: tolta" : `${tolte} voci del piano sono gia' nel dizionario: tolte`} dal piano`);
    }
    console.log('categorie disponibili:');
    categorie.forEach(c => console.log(`  ${c.id.padEnd(20)} ${c.en}`));
}

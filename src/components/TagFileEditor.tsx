/******************************************************************************
**  ITALIANO: EDITOR DI TAG                                                   **
**  Apre, modifica e salva file di tag, sia .txt sia .json. Si puo' partire   **
**  da un file esistente (compreso il .txt di una singola foto) oppure da     **
**  zero. I tag si vedono tutti insieme come pillole: si aggiungono           **
**  scrivendoli e si tolgono con la X.                                        **
**                                                                            **
**  ENGLISH: TAG EDITOR                                                       **
**  Opens, edits and saves tag files, both .txt and .json. You can start from **
**  an existing file (including a single photo's .txt) or from scratch. Every **
**  tag is shown as a pill: type to add one, click the X to remove it.        **
******************************************************************************/
import { useState, useRef, useEffect } from 'react';
import { X, FilePlus2, FolderOpen, Save, Tag as TagIcon, ListPlus, FileX2 } from 'lucide-react';
import { getTagCategory, getActiveCategoryColor } from '../utils/tagCategorization';
import { translateTag } from '../utils/tagTranslation';
import { soundManager } from '../utils/soundManager';
import { uniqueTagsIgnoringCase, hasTagIgnoringCase, countNewTagsIgnoringCase, incollaElencoTag, rilasciaElencoTag } from '../utils/tagCase';
import { leggiTestoSidecar } from '../utils/sidecarTags';
import { scriviFileScelto } from '../utils/scriviFileScelto';
import { unSelettoreAllaVolta } from '../utils/selettoreFile';
import { fermaClicDiSeguito, useIgnoraClicDiApertura } from '../utils/backdropClose';
import type { Strings } from '../constants';

// ITALIANO: Legge i tag da un testo. Il .json accetta sia il formato esportato
//           dall'app ({tags: [...]}) sia un semplice elenco ["a","b"]. Il .txt usa
//           virgole o a capo come separatori, come i sidecar delle foto.
// ENGLISH: Reads tags out of a text. JSON accepts both the app's exported shape
//          ({tags: [...]}) and a plain list ["a","b"]. TXT uses commas or newlines,
//          like the photo sidecars.
// ITALIANO: tetto di dimensione per i file aperti nell'editor (come i sidecar delle foto).
// ENGLISH: size cap for files opened in the editor (same as the photo sidecars).
const EDITOR_MAX_BYTES = 1024 * 1024;

// ITALIANO: un testo che comincia come un JSON vero: un oggetto ({ seguito da " o }) o un elenco di
//           testi (["... oppure []). Serve a distinguere un JSON rotto da un .txt di tag che inizia
//           con una parentesi, come "[artist name], 1girl," o "{best quality}, 1girl,".
// ENGLISH: a text that starts like real JSON: an object ({ followed by " or }) or a list of strings
//          (["... or []). Tells broken JSON apart from a tag .txt that starts with a bracket, such
//          as "[artist name], 1girl," or "{best quality}, 1girl,".
const SEMBRA_JSON = /^\s*(\{\s*["}]|\[\s*["\]])/;

export const parseTagFile = (text: string, fileName: string): string[] => {
    // ITALIANO: un .json e' sempre JSON. Un altro nome lo e' solo se il testo si legge come JSON:
    //           Salva ordina i tag e mette "[artist name]" o "{best quality}" in testa, e quel .txt
    //           finiva in JSON.parse e non si apriva piu'. Un JSON chiaramente rotto resta un errore.
    // ENGLISH: a .json is always JSON. Any other name is JSON only when the text parses as JSON:
    //          Save sorts the tags and puts "[artist name]" or "{best quality}" first, and that .txt
    //          went to JSON.parse and could not be opened. Clearly broken JSON stays an error.
    let isJson = fileName.toLowerCase().endsWith('.json');
    let parsed: any = undefined;
    if (isJson) {
        parsed = JSON.parse(text);
    } else if (/^\s*[[{]/.test(text)) {
        try { parsed = JSON.parse(text); isJson = true; }
        catch (err) { if (SEMBRA_JSON.test(text)) throw err; }
    }
    let raw: unknown[] = [];
    if (isJson) {
        if (Array.isArray(parsed)) raw = parsed;
        // ITALIANO: globalTriggers solo se e' un elenco, come nell'import dei tag del progetto: un testo
        //           ("ohwx") veniva sparso lettera per lettera in «o», «h», «w», «x».
        // ENGLISH: globalTriggers only when it is a list, as in the project tag import: a text ("ohwx")
        //          was spread letter by letter into "o", "h", "w", "x".
        else if (parsed && Array.isArray(parsed.tags)) raw = [...(Array.isArray(parsed.globalTriggers) ? parsed.globalTriggers : []), ...parsed.tags];
        else throw new Error('JSON senza elenco di tag');
        // ITALIANO: i tag devono essere testo (o numeri), non oggetti/array. Senza questo controllo
        //           un elenco di oggetti diventava un unico tag "[object Object]" e, salvando, il
        //           file originale veniva distrutto senza alcun avviso.
        // ENGLISH: tags must be text (or numbers), not objects/arrays. Without this check a list of
        //          objects became a single "[object Object]" tag and, on save, the original file was
        //          destroyed with no warning.
        if (raw.some(x => x !== null && typeof x === 'object')) {
            throw new Error('JSON senza elenco di tag');
        }
        // ITALIANO: le voci null (e undefined) si saltano, come nell'import dei tag del progetto:
        //           String(null) diventava il tag «null», anche nell'elenco del progetto e nel file salvato.
        // ENGLISH: null (and undefined) entries are skipped, as in the project tag import: String(null)
        //          became the tag "null", in the project list and in the saved file too.
        raw = raw.filter(x => x !== null && x !== undefined);
        // ITALIANO: una voce con una virgola dentro ("red hair, blue eyes") si divide come nel TXT:
        //           nel .txt salvato tornava come due tag, con doppioni.
        // ENGLISH: an entry with a comma inside ("red hair, blue eyes") is split as in the TXT: in the
        //          saved .txt it came back as two tags, with duplicates.
        raw = raw.flatMap(x => String(x).split(/[,\n\r]+/));
    } else {
        raw = text.split(/[,\n\r]+/);
    }
    return [...new Set(
        raw.map(x => String(x).replace(/[\x00-\x1F\x7F]/g, ' ').trim()).filter(Boolean)
    )];
};

// ITALIANO: le trigger word eventualmente presenti nel formato progetto ({globalTriggers, tags}).
//           Servono a RISCRIVERLE tali e quali al salvataggio, invece di appiattirle tra i tag.
// ENGLISH: the trigger words possibly present in the project shape ({globalTriggers, tags}). Used to
//          WRITE THEM BACK unchanged on save, instead of flattening them into the plain tag list.
export const parseTagTriggers = (text: string, fileName: string): string[] => {
    const isJson = fileName.toLowerCase().endsWith('.json') || /^\s*[[{]/.test(text);
    if (!isJson) return [];
    try {
        const parsed = JSON.parse(text);
        if (parsed && Array.isArray(parsed.globalTriggers)) {
            const puliti = (parsed.globalTriggers as unknown[]).filter(x => x !== null && x !== undefined).flatMap(x => String(x).split(/[,\n\r]+/)).map(x => x.trim()).filter(Boolean);
            return [...new Set(puliti)];
        }
    } catch (_) { /* ITALIANO: gestito da parseTagFile — ENGLISH: handled by parseTagFile */ }
    return [];
};

// ITALIANO: la forma di un .json letto: 'elenco' per ["a","b"], l'oggetto intero se ha "tags".
//           Serve a risalvare lo stesso file nella sua forma: prima ogni .json diventava l'oggetto
//           del programma, l'elenco smetteva di esserlo e i campi di un altro programma sparivano.
// ENGLISH: the shape of a .json that was read: 'elenco' for ["a","b"], the whole object when it has
//          "tags". Used to save the same file back in its own shape: every .json used to become the
//          program's object, the list stopped being one and another program's fields vanished.
export type FormaJson = 'elenco' | Record<string, unknown>;
export const parseTagShape = (text: string, fileName: string): FormaJson | null => {
    if (!fileName.toLowerCase().endsWith('.json')) return null;
    try {
        // ITALIANO: un numero che JavaScript riscriverebbe diverso (un seme a 20 cifre, che arrotonda) tiene il testo
        //           del file: prima Salva cambiava le ultime cifre nei campi di un altro programma, senza dirlo.
        // ENGLISH: a number JavaScript would write back differently (a 20-digit seed, which it rounds) keeps the file's
        //          text: Save used to change the last digits in another program's fields, without saying so.
        const rawJSON = (JSON as any).rawJSON;
        const parsed = JSON.parse(text, (_, v: any, c?: { source?: string }) =>
            typeof v === 'number' && c?.source && c.source !== String(v) && rawJSON ? rawJSON(c.source) : v);
        if (Array.isArray(parsed)) return 'elenco';
        if (parsed && typeof parsed === 'object' && Array.isArray(parsed.tags)) return parsed;
    } catch (_) { /* ITALIANO: gestito da parseTagFile — ENGLISH: handled by parseTagFile */ }
    return null;
};

// ITALIANO: quello che in un .json non sono i tag normali: le trigger e gli altri campi, come testo da confrontare
//           ('' per un altro nome, 'elenco' per ["a","b"]). Spazi, ordine dei campi e ordine delle trigger non contano.
// ENGLISH: what in a .json is not the plain tags: the triggers and the other fields, as a text to compare ('' for
//          another name, 'elenco' for ["a","b"]). Spaces, field order and trigger order do not count.
export const restoDelJson = (text: string, fileName: string): string => {
    const forma = parseTagShape(text, fileName);
    if (forma === null) return '';
    if (forma === 'elenco') return forma;
    const resto: Record<string, unknown> = { ...forma, tags: null };
    if (Array.isArray(forma.globalTriggers)) resto.globalTriggers = parseTagTriggers(text, fileName).sort();
    return JSON.stringify(resto, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v);
};

// ITALIANO: `letto` = nome e forma del file aperto: la forma vale solo se si scrive lo STESSO nome
//           (Salva, o Salva come con lo stesso nome); Nuovo e un altro nome usano la forma del programma.
// ENGLISH: `letto` = name and shape of the opened file: the shape applies only when writing the SAME
//          name (Save, or Save as with the same name); New and another name use the program's shape.
export const serializeTagFile = (tags: string[], fileName: string, triggers: string[] = [], letto: { nome: string; forma: FormaJson } | null = null): string => {
    if (fileName.toLowerCase().endsWith('.json')) {
        const forma = letto && letto.nome.toLowerCase() === fileName.toLowerCase() ? letto.forma : null;
        if (forma === 'elenco') return JSON.stringify(tags, null, 2);
        // ITALIANO: conservo la distinzione trigger/tag: le trigger ancora presenti nell'elenco
        //           restano in globalTriggers, il resto va in tags. Prima globalTriggers era sempre
        //           vuoto, quindi ri-salvare un file di progetto ne cancellava le trigger word.
        // ENGLISH: keep the trigger/tag split: triggers still present in the list stay in
        //          globalTriggers, the rest go to tags. globalTriggers used to be always empty, so
        //          re-saving a project file wiped its trigger words.
        const trig = triggers.filter(x => tags.includes(x));
        const rest = tags.filter(x => !trig.includes(x));
        if (forma) {
            const fuori: Record<string, unknown> = { ...forma, tags: rest };
            // ITALIANO: un globalTriggers che non e' un elenco (parseTagFile lo ignora) resta com'era.
            // ENGLISH: a globalTriggers that is not a list (parseTagFile ignores it) stays as it was.
            if (Array.isArray(forma.globalTriggers) || trig.length > 0) fuori.globalTriggers = trig;
            return JSON.stringify(fuori, null, 2);
        }
        return JSON.stringify({ app: 'Images Tag Manager for LORAs', type: 'project-tags', version: 1, globalTriggers: trig, tags: rest }, null, 2);
    }
    return tags.length > 0 ? tags.join(', ') + ',' : '';
};

// ITALIANO: il file aperto e' cambiato sul disco dopo che l'editor l'ha letto o scritto? Un altro
//   programma (il tagger WD14 di Kohya, il Blocco note) puo' riscriverlo con l'editor aperto, e "Salva"
//   lo sostituiva in silenzio. `ricordo` = i tag del file come l'editor li conosce (savedTagsRef). Stessa
//   regola di txtCambiatoSulDisco (sidecarTags.ts), ma i tag si leggono con parseTagFile, come li legge
//   l'editor, cosi' vale anche per i .json: senza ordine e doppioni; file sparito = non e' un cambio
//   (niente da perdere); illeggibile, oltre 1 MB o JSON rotto = cambiato. `resto` = le trigger e gli
//   altri campi del .json come l'editor li conosce (restoDelJson; null = non si guardano): prima una
//   trigger spostata o una nota cambiata da fuori, con gli stessi tag, non si vedeva, e "Salva" rimetteva
//   quella vecchia.
// ENGLISH: has the open file changed on disk since the editor read or wrote it? Another program
//   (Kohya's WD14 tagger, Notepad) can rewrite it with the editor open, and "Save" silently replaced
//   it. `ricordo` = the file's tags as the editor knows them (savedTagsRef). Same rule as
//   txtCambiatoSulDisco (sidecarTags.ts), but the tags are read with parseTagFile, as the editor reads
//   them, so it works for .json too: regardless of order and duplicates; file gone = not a change
//   (nothing to lose); unreadable, over 1 MB or broken JSON = changed. `resto` = the .json's triggers and
//   other fields as the editor knows them (restoDelJson; null = not looked at): a trigger moved or a note
//   changed from outside, with the same tags, did not show, and "Save" put the old one back.
export const fileTagCambiato = async (handle: any, nome: string, ricordo: string[], resto: string | null = null): Promise<boolean> => {
    if (!handle || typeof handle.getFile !== 'function') return false;
    let testo: string;
    try {
        const file = await handle.getFile();
        if (Number(file.size) > EDITOR_MAX_BYTES) return true;
        testo = await leggiTestoSidecar(file);
    } catch (e: any) {
        return !(e && e.name === 'NotFoundError');
    }
    let letti: string[];
    try { letti = parseTagFile(testo, nome); } catch (_) { return true; }
    const chiave = (l: string[]) => [...new Set(l)].sort().join('\x1f');
    // ITALIANO: i tag ricordati passano dalla stessa pulizia di parseTagFile (divisi su virgole e a capo,
    //           caratteri di controllo come spazi): un tag con un TAB incollato si scrive col TAB e si rilegge
    //           con uno spazio, e il Salva dopo chiedeva «Sovrascrivere?» anche se fuori non era cambiato niente.
    // ENGLISH: the remembered tags go through the same cleaning as parseTagFile (split on commas and line
    //          breaks, control characters as spaces): a tag with a pasted TAB is written with the TAB and read
    //          back with a space, and the next Save asked "Overwrite?" although nothing had changed outside.
    const puliti = (Array.isArray(ricordo) ? ricordo : []).flatMap(x => String(x).split(/[,\n\r]+/))
        .map(x => x.replace(/[\x00-\x1F\x7F]/g, ' ').trim()).filter(Boolean);
    return chiave(letti) !== chiave(puliti) || (resto !== null && restoDelJson(testo, nome) !== resto);
};

export const TagFileEditor = ({ isOpen, onClose, t, isDarkMode, lang = 'it', showNotification, onFileSaved, projectTags = [], onImportTagsToProject, onDirtyChange, scritturaInCorso, iniziaScrittura }: { t: Strings; [chiave: string]: any }) => {
    const [tags, setTags] = useState<string[]>([]);
    const [fileName, setFileName] = useState<string>('');
    const [inputValue, setInputValue] = useState('');
    const [dirty, setDirty] = useState(false);
    // ITALIANO: azione in sospeso quando ci sono modifiche non salvate: se != null mostro la finestra
    //           di conferma A TEMA (non piu' il window.confirm di sistema, che stonava con l'app).
    // ENGLISH: pending action when there are unsaved edits: if != null I show the THEMED confirm
    //          dialog (no longer the system window.confirm, which clashed with the app).
    const [discardAction, setDiscardAction] = useState<null | (() => void)>(null);
    // ITALIANO: e' aperta la domanda "chiudo il file: salvo prima?" — ENGLISH: the "closing the file: save first?" question is open
    const [chiusuraFile, setChiusuraFile] = useState(false);
    // ITALIANO: e' aperta la domanda «Sovrascrivere?» (il file e' cambiato da fuori, vedi fileTagCambiato);
    //           `rispostaSovrascritturaRef` = chi aspetta la risposta (null se non c'e' domanda).
    // ENGLISH: the "Overwrite?" question is open (the file changed from outside, see fileTagCambiato);
    //          `rispostaSovrascritturaRef` = whoever awaits the answer (null when there is no question).
    const [domandaSovrascrittura, setDomandaSovrascrittura] = useState(false);
    const rispostaSovrascritturaRef = useRef<null | ((si: boolean) => void)>(null);
    const handleRef = useRef<any>(null);
    // ITALIANO: i tag COME STANNO NEL FILE (ultima apertura o ultimo salvataggio riuscito). Servono
    //           a "Scarta modifiche": si torna a questi, senza chiudere il file.
    // ENGLISH: the tags AS THEY ARE IN THE FILE (last open or last successful save). Used by
    //          "Discard changes": we go back to these, without closing the file.
    const savedTagsRef = useRef<string[]>([]);
    // ITALIANO: specchio SEMPRE aggiornato di `tags`, assegnato durante il render. Serve al
    //           salvataggio per sapere, a scrittura finita, se nel frattempo la lista e' cambiata:
    //           dentro una funzione asincrona `tags` resta congelato al render in cui e' partita.
    // ENGLISH: an ALWAYS-current mirror of `tags`, assigned during render. Saving needs it to tell,
    //          once the write is done, whether the list changed meanwhile: inside an async function
    //          `tags` stays frozen at the render it started from.
    const tagsRef = useRef<string[]>(tags);
    tagsRef.current = tags;
    // ITALIANO: stesso specchio per "modificato": serve alla rilettura asincrona per sapere se
    //           l'utente ha gia' toccato qualcosa mentre leggeva.
    // ENGLISH: the same mirror for "modified": the async re-read needs it to know whether the user
    //          has already touched something while it was reading.
    const dirtyRef = useRef<boolean>(false);
    dirtyRef.current = dirty;
    // ITALIANO: specchio del testo nella casella e conto dei fogli aperti (cresce a ogni file aperto e a ogni
    //           foglio bianco): a scrittura finita dicono se si e' scritto altro o cambiato file nel
    //           frattempo. L'handle non basta: e' null sia prima sia dopo, da un foglio nuovo a un altro.
    // ENGLISH: mirror of the text in the box and count of the opened sheets (it grows with every file opened
    //          and every blank sheet): once a write ends they tell whether something was typed or the file
    //          changed meanwhile. The handle is not enough: it is null both before and after, from one new
    //          sheet to another.
    const testoCasellaRef = useRef<string>('');
    testoCasellaRef.current = inputValue;
    const foglioRef = useRef(0);
    // ITALIANO: il foglio che «Salva come» sta scrivendo (null = nessuno): il file scelto diventa quello del foglio solo
    //           alla fine, e fino ad allora un altro salvataggio dello stesso foglio aspetta (vedi salva).
    // ENGLISH: the sheet "Save as" is writing (null = none): the picked file becomes the sheet's only at the end, and
    //          until then another save of the same sheet waits (see salva).
    const salvaComeRef = useRef<number | null>(null);
    // ITALIANO: quante volte la finestra dell'editor si e' chiusa: un salvataggio che sta rileggendo il file lo guarda
    //           prima di chiedere «Sovrascrivere?». Un conto e non «e' aperta?»: puo' essersi gia' riaperta.
    // ENGLISH: how many times the editor window was closed: a save re-reading the file looks at it before asking
    //          "Overwrite?". A count and not "is it open?": it may already be open again.
    const chiusureRef = useRef(0);
    // ITALIANO: quanti file si sono scelti con «Apri»: una lettura lenta (rete, OneDrive) superata da un'altra scelta
    //           non deve prenderne il posto. `fileLetto` = un file arrivato quando nel foglio c'erano modifiche fatte
    //           mentre lo si leggeva: aspetta la risposta alla domanda di scarto (vedi leggiEApri).
    // ENGLISH: how many files were picked with "Open": a slow read (network, OneDrive) overtaken by another pick must
    //          not take its place. `fileLetto` = a file that arrived when the sheet held edits made while it was being
    //          read: it awaits the answer to the discard question (see leggiEApri).
    const aperturaRef = useRef(0);
    const [fileLetto, setFileLetto] = useState<null | { testo: string; nome: string; handle: any; scritture: number; vale: () => boolean }>(null);
    // ITALIANO: ogni scrittura su disco dell'editor, in ordine (da createWritable a file chiuso, o fallita). Finche' una non
    //           e' finita il file si legge ancora vecchio, e il selettore da' un handle nuovo a ogni scelta: serve a sapere
    //           se un testo letto vale ancora (vedi leggiFile).
    // ENGLISH: every write to disk by the editor, in order (from createWritable to file closed, or failed). Until one is over
    //          the file still reads old, and the picker gives a new handle at every pick: it tells whether a text read still
    //          holds (see leggiFile).
    const scrittureRef = useRef<{ handle: any; finita: boolean; fine: Promise<void> }[]>([]);
    // ITALIANO: true mentre «Salva e chiudi» lavora: `fileLetto` aspetta che finisca (foglio bianco, o ancora da salvare).
    // ENGLISH: true while "Save and close" is at work: `fileLetto` waits for it to end (blank sheet, or still unsaved).
    const [chiudendoFile, setChiudendoFile] = useState(false);
    const triggersRef = useRef<string[]>([]);
    // ITALIANO: nome e forma del .json aperto, per risalvarlo nella sua forma (vedi parseTagShape).
    // ENGLISH: name and shape of the opened .json, to save it back in its own shape (see parseTagShape).
    const formaJsonRef = useRef<{ nome: string; forma: FormaJson } | null>(null);
    // ITALIANO: il resto del .json COME STA NEL FILE (vedi restoDelJson), sempre insieme a savedTagsRef. A parte da
    //           triggersRef e formaJsonRef, che restano quelli dell'apertura: una trigger tolta, salvata e rimessa torna
    //           fra le trigger.
    // ENGLISH: the rest of the .json AS IT IS IN THE FILE (see restoDelJson), always along with savedTagsRef. Apart from
    //          triggersRef and formaJsonRef, which stay those of the opening: a trigger removed, saved and put back goes
    //          among the triggers again.
    const restoJsonRef = useRef('');
    const inputRef = useRef<HTMLInputElement>(null);
    const fallbackInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => { if (isOpen) setTimeout(() => inputRef.current?.focus(), 100); }, [isOpen]);

    // ITALIANO: dice ad App se ci sono modifiche non salvate: la X della finestra (e Alt+F4) le
    //           chiudeva senza chiedere, mentre la X dell'editor chiede. Smontato = niente bozza.
    // ENGLISH: tells App whether there are unsaved edits: the window's X (and Alt+F4) closed them
    //          without asking, while the editor's X asks. Unmounted = no draft.
    useEffect(() => {
        if (onDirtyChange) onDirtyChange(dirty || inputValue.trim() !== '');
        return () => { if (onDirtyChange) onDirtyChange(false); };
    }, [dirty, inputValue, onDirtyChange]);

    // ITALIANO: RIAPERTURA — il file aperto resta aperto anche dopo aver chiuso la finestra, ma nel
    //           frattempo quel .txt puo' essere cambiato sul disco (per esempio l'hai modificato dai
    //           tag della foto nel progetto, o con un altro programma). Allora, riaprendo l'editor,
    //           lo RILEGGO dal disco: cosi' vedi la versione vera e un "Salva" non riscrive sopra
    //           alle modifiche piu' recenti con quelle vecchie rimaste in memoria. Se il file non e'
    //           piu' leggibile (spostato, permessi persi) tengo quello che c'e' senza disturbare.
    // ENGLISH: REOPEN — the open file stays open after the window is closed, but meanwhile that .txt
    //          may have changed on disk (e.g. edited from the photo's tags in the project, or by
    //          another program). So, on reopening the editor, I RE-READ it from disk: you see the
    //          real version and a "Save" does not overwrite newer changes with stale in-memory ones.
    //          If the file is no longer readable (moved, permission lost) I keep what is there.
    // ITALIANO: true mentre la rilettura dal disco e' in corso. Serve a due cose: disabilitare Salva
    //           (altrimenti si potrebbe scrivere la versione vecchia in memoria SOPRA quella piu'
    //           recente sul disco, cioe' esattamente cio' che la rilettura deve impedire) e far
    //           uscire subito salva() se viene invocata lo stesso.
    // ENGLISH: true while the re-read from disk is running. It serves two purposes: disabling Save
    //          (otherwise the stale in-memory version could be written OVER the newer one on disk —
    //          exactly what the re-read is meant to prevent) and making salva() bail out at once if
    //          it gets invoked anyway.
    const [rileggendo, setRileggendo] = useState(false);

    // ITALIANO: segna una scrittura che comincia; la funzione che torna la dice finita (chiamarla due volte non fa danni).
    // ENGLISH: marks a write that starts; the function returned says it is over (calling it twice does no harm).
    const segnaScrittura = (handle: any) => {
        let sblocca = () => { };
        const scrittura = { handle, finita: false, fine: new Promise<void>(ok => { sblocca = ok; }) };
        scrittureRef.current.push(scrittura);
        return () => { scrittura.finita = true; sblocca(); };
    };
    // ITALIANO: la prima scrittura sullo stesso file di `handle` fra quelle che `quali` sceglie. Un handle che non si sa
    //           confrontare e' un altro file.
    // ENGLISH: the first write on `handle`'s same file among those `quali` picks. A handle that cannot be compared is
    //          another file.
    const scritturaDi = async (handle: any, quali: (s: { finita: boolean }, i: number) => boolean) => {
        for (const s of scrittureRef.current.filter(quali)) {
            if (s.handle === handle) return s;
            try { if (handle && typeof handle.isSameEntry === 'function' && await handle.isSameEntry(s.handle)) return s; } catch (_) { /* un altro file / another file */ }
        }
        return undefined;
    };
    // ITALIANO: LA REGOLA DI OGNI LETTURA («Apri», il file in attesa, la riapertura della finestra): il testo letto vale solo se
    //           intanto l'editor non stava scrivendo quello stesso file. Se scriveva si aspetta la fine, riuscita o no, e si
    //           rilegge. Prima lo stesso file ripreso durante un Salva lento restava a schermo com'era prima, con l'avviso
    //           «salvato», e il Salva dopo toglieva dal disco i tag appena scritti. `vale` si guarda dopo ogni attesa; null =
    //           lettura superata. `testo` null = file troppo grande. `scritture` = quante ce n'erano alla lettura.
    // ENGLISH: THE RULE FOR EVERY READ ("Open", the waiting file, the window reopened): the text read holds only if the editor was
    //          not writing that same file meanwhile. If it was, wait for the end, successful or not, and read again. The same
    //          file taken again during a slow Save used to stay on screen as it was before, with the "saved" notice, and the
    //          next Save removed from disk the tags just written. `vale` is checked after every wait; null = read superseded.
    //          `testo` null = file too big. `scritture` = how many there were at the read.
    const leggiFile = async (prendiFile: () => any, handle: any, vale: () => boolean): Promise<null | { file: any; testo: string | null; scritture: number }> => {
        for (;;) {
            for (let s = await scritturaDi(handle, x => !x.finita); s; s = await scritturaDi(handle, x => !x.finita)) {
                await s.fine;
                if (!vale()) return null;
            }
            const scritture = scrittureRef.current.length;
            let letto: null | { file: any; testo: string | null; scritture: number } = null, errore: any = null;
            try {
                const file = await prendiFile();
                if (!vale()) return null;
                letto = { file, testo: file.size > EDITOR_MAX_BYTES ? null : await leggiTestoSidecar(file), scritture };
            } catch (err) { errore = err; }
            if (!vale()) return null;
            if (scrittureRef.current.length > scritture && await scritturaDi(handle, (_, i) => i >= scritture)) { if (!vale()) return null; continue; }
            if (!vale()) return null;
            if (!letto) throw errore;
            return { ...letto, scritture: scrittureRef.current.length };
        }
    };

    useEffect(() => {
        if (!isOpen) return undefined;
        const handle = handleRef.current;
        if (!handle || typeof handle.getFile !== 'function') return undefined;
        let annullato = false;
        setRileggendo(true);
        (async () => {
            try {
                // ITALIANO: dopo OGNI attesa controllo anche che il bersaglio non sia cambiato. Il
                //           solo flag `annullato` scatta quando la finestra si chiude, ma NON quando
                //           l'utente preme Nuovo o apre un altro file mentre la lettura e' in corso:
                //           una lettura lenta (cartella di rete, OneDrive, antivirus che scansiona)
                //           avrebbe sovrascritto il file appena aperto coi tag di quello vecchio.
                // ENGLISH: after EVERY await I also check that the target has not changed. The
                //          `annullato` flag alone fires when the window closes, but NOT when the user
                //          hits New or opens another file mid-read: a slow read (network folder,
                //          OneDrive, antivirus scanning) would have overwritten the just-opened file
                //          with the old one's tags.
                const letto = await leggiFile(() => handle.getFile(), handle, () => !annullato && handleRef.current === handle);
                if (!letto || letto.testo === null) return;
                const { file, testo } = letto;
                const nuoviTag = parseTagFile(testo, file.name);
                triggersRef.current = parseTagTriggers(testo, file.name);
                const formaLetta = parseTagShape(testo, file.name);
                formaJsonRef.current = formaLetta ? { nome: file.name, forma: formaLetta } : null;
                const prima = savedTagsRef.current;
                savedTagsRef.current = [...nuoviTag];
                restoJsonRef.current = restoDelJson(testo, file.name);
                setFileName(file.name);
                // ITALIANO: se nel frattempo l'utente ha gia' toccato qualcosa (la casella, le pillole e
                //           "Aggiungi tag del progetto" non sono disabilitati durante la lettura), il suo
                //           lavoro NON si butta: i tag che ha aggiunto e tolto rispetto a prima (`prima`) si
                //           riportano su quelli appena letti, e "modificato" resta acceso. Prima restavano a
                //           schermo i tag vecchi con i suoi sopra, mentre savedTagsRef era gia' quello del
                //           disco: Salva non chiedeva niente e toglieva dal .txt i tag piu' recenti. Lo scarto
                //           torna al contenuto del disco. Una grafia gia' nel file non si raddoppia.
                // ENGLISH: if the user has already touched something meanwhile (the box, the pills and "Add
                //          project tags" are not disabled during the read), their work is NOT thrown away:
                //          the tags they added and removed compared with before (`prima`) are carried over
                //          onto the ones just read, and "modified" stays on. The old tags with theirs on top
                //          used to stay on screen, while savedTagsRef was already the disk's: Save asked
                //          nothing and removed the newer tags from the .txt. Discarding goes back to the disk
                //          content. A spelling already in the file is not doubled.
                if (dirtyRef.current) {
                    setTags(attuali => {
                        const tolti = prima.filter(x => !attuali.includes(x));
                        const restano = nuoviTag.filter(x => attuali.includes(x) || !hasTagIgnoringCase(tolti, x));
                        return [...restano, ...attuali.filter(x => !prima.includes(x) && !hasTagIgnoringCase(restano, x))];
                    });
                    return;
                }
                setTags(nuoviTag);
                setDirty(false);
            } catch (_) { /* file non piu' leggibile: tengo il contenuto in memoria */ }
            finally { if (!annullato) setRileggendo(false); }
        })();
        return () => { annullato = true; setRileggendo(false); };
    }, [isOpen]);

    // ITALIANO: la finestra dell'editor si chiude con la domanda «Sovrascrivere?» aperta: vale "no" (il file
    //           resta com'e'), invece di lasciare il salvataggio in attesa e la domanda alla riapertura. Una domanda
    //           non ancora nata non nasce piu' (`chiusureRef`, vedi salva).
    // ENGLISH: the editor window closes with the "Overwrite?" question open: it counts as "no" (the file
    //          stays as it is), instead of leaving the save waiting and the question there on reopening. A question
    //          not born yet is not born any more (`chiusureRef`, see salva).
    useEffect(() => { if (!isOpen && rispostaSovrascritturaRef.current) rispostaSovrascritturaRef.current(false); }, [isOpen]);
    useEffect(() => { if (!isOpen) chiusureRef.current++; }, [isOpen]);

    // ITALIANO: `fileLetto` aspettava perche' c'erano modifiche, e ora non ce ne sono piu' (di solito le ha salvate un
    //           Salva finito dopo il suo arrivo): si apre senza chiedere. Prima la domanda di scarto restava, o compariva
    //           subito dopo «Salvato», e con «Annulla» il file scelto non si apriva.
    // ENGLISH: `fileLetto` was waiting because there were edits, and now there are none left (usually a Save that ended
    //          after it arrived has saved them): it opens without asking. The discard question used to stay, or to come up
    //          right after "Saved", and with "Cancel" the picked file did not open.
    useEffect(() => { if (isOpen && fileLettoPronto && !modificato) apriFileLetto(); }, [isOpen, fileLetto, dirty, inputValue, discardAction, chiusuraFile, domandaSovrascrittura, chiudendoFile]);

    // ITALIANO: doppio clic sul pulsante che apre l'editor: con un file gia' caricato il secondo clic cadeva sulla x di
    //           un tag e lo toglieva.
    // ENGLISH: double click on the button that opens the editor: with a file already loaded the second click landed on
    //          the x of a tag and removed it.
    const ignoraApertura = useIgnoraClicDiApertura(isOpen);

    if (!isOpen) return null;

    // ITALIANO: esegue l'azione subito se non ci sono modifiche non salvate; altrimenti chiede prima
    //           conferma con la finestra a tema. Sostituisce il vecchio window.confirm sincrono.
    // ENGLISH: runs the action immediately when there are no unsaved edits; otherwise asks for
    //          confirmation first with the themed dialog. Replaces the old synchronous window.confirm.
    // ITALIANO: il testo scritto nella casella e non ancora confermato con Invio e' una modifica
    //           anche lui: prima chiudere, aprire un altro file o "Nuovo" lo buttavano senza chiedere.
    // ENGLISH: the text typed in the box and not yet confirmed with Enter is an edit too: closing,
    //          opening another file or "New" used to throw it away without asking.
    const inAttesa = (): string[] => inputValue.split(/[,\n]+/).map(x => x.trim()).filter(Boolean);
    const modificato = dirty || inAttesa().length > 0;
    const guardDiscard = (action: () => void) => {
        if (!modificato) { action(); return; }
        setDiscardAction(() => action);
    };

    // ITALIANO: riporta l'editor a foglio bianco: tag, nome file, casella di scrittura, stato
    //           "modificato" e soprattutto l'handle del file di destinazione.
    // ENGLISH: brings the editor back to a blank sheet: tags, file name, input box, "modified"
    //          flag and above all the target file handle.
    const azzera = () => {
        foglioRef.current++;
        setTags([]); setFileName(''); setInputValue(''); setDirty(false);
        handleRef.current = null; triggersRef.current = []; formaJsonRef.current = null; savedTagsRef.current = []; restoJsonRef.current = '';
    };

    const nuovo = () => guardDiscard(() => {
        azzera();
        soundManager.pop();
    });

    // ITALIANO: CHIUDI FILE. Con modifiche non salvate chiede prima cosa farne (salvare, buttare,
    //           lasciar perdere); senza modifiche chiude subito. Diverso dalla X in alto a destra,
    //           che mette via la finestra ma tiene il file aperto per quando la si riapre.
    // ENGLISH: CLOSE FILE. With unsaved edits it asks what to do with them first (save, throw away,
    //          never mind); with nothing pending it closes straight away. Different from the X in
    //          the corner, which only puts the window away and keeps the file open for next time.
    const chiudiFile = () => {
        if (!modificato) { azzera(); soundManager.pop(); return; }
        setChiusuraFile(true);
    };

    const salvaEChiudiFile = async () => {
        setChiusuraFile(false);
        // ITALIANO: chiudo SOLO se il salvataggio e' andato a buon fine e se intanto non e' cambiato niente:
        //           con una scrittura lenta (OneDrive, rete) un tag aggiunto, del testo scritto nella casella o
        //           un altro file aperto sparivano in silenzio. Quello che c'e' di nuovo resta da salvare.
        // ENGLISH: close ONLY if the save actually succeeded and if nothing changed meanwhile: with a slow
        //          write (OneDrive, network) a tag added, some text typed in the box or another file opened
        //          vanished silently. Whatever is new stays there, unsaved.
        const foglio = foglioRef.current;
        setChiudendoFile(true);
        try {
            const scritto = await salva(false);
            if (!scritto || foglioRef.current !== foglio || testoCasellaRef.current.trim() !== '') return;
            if (tagsRef.current.join('\x1f') !== savedTagsRef.current.join('\x1f')) return;
            azzera(); soundManager.pop();
        } finally { setChiudendoFile(false); }
    };

    // ITALIANO: fa il parsing PRIMA di toccare qualsiasi stato: se il file e' illeggibile lancia,
    //           e chi chiama NON aggiorna l'handle di scrittura. Cosi' contenuto mostrato e file di
    //           destinazione restano sempre lo stesso file (prima potevano divergere: un file
    //           illeggibile lasciava l'handle sul nuovo file e i tag sul vecchio, e "Salva"
    //           sovrascriveva il file nuovo coi tag vecchi).
    // ENGLISH: parse BEFORE touching any state: an unreadable file throws, and the caller does NOT
    //          update the write handle. Shown content and save target thus always stay the same file
    //          (they could diverge before: an unreadable file left the handle on the new file and the
    //          tags on the old one, and "Save" overwrote the new file with the old tags).
    const caricaTesto = (testo: string, nome: string) => {
        const nuoviTag = parseTagFile(testo, nome);       // ITALIANO: puo' lanciare — ENGLISH: may throw
        foglioRef.current++;
        triggersRef.current = parseTagTriggers(testo, nome);
        const formaLetta = parseTagShape(testo, nome);
        formaJsonRef.current = formaLetta ? { nome, forma: formaLetta } : null;
        savedTagsRef.current = [...nuoviTag];
        restoJsonRef.current = restoDelJson(testo, nome);
        setTags(nuoviTag);
        setFileName(nome);
        setDirty(false);
        // ITALIANO: il file nuovo parte con la casella vuota: il testo in attesa del file di prima e'
        //           gia' stato scartato (domanda "Chiudi senza salvare"); prima restava li' e il primo
        //           Salva lo scriveva DENTRO questo file.
        // ENGLISH: the new file starts with an empty box: the previous file's pending text has already
        //          been discarded ("Close without saving" question); it used to stay there and the
        //          first Save wrote it INTO this file.
        setInputValue('');
        // ITALIANO: rendo questi tag disponibili anche nel pannello di selezione in blocco del progetto.
        // ENGLISH: also make these tags available in the project's bulk-selection panel.
        if (onImportTagsToProject) onImportTagsToProject(nuoviTag);
        soundManager.chime();
    };

    // ITALIANO: legge il file scelto e lo apre. Durante la lettura il foglio resta modificabile: prima, con un file
    //           lento, i tag aggiunti e il testo scritto intanto sparivano senza domande, e un file arrivato tardi
    //           sostituiva quello aperto dopo di lui. Ora la lettura superata (altro file scelto, «Nuovo», «Chiudi
    //           file») si ignora, errori compresi, e con modifiche nuove si chiede prima. Si confronta con il foglio
    //           com'era alla scelta e non si guarda solo «modificato»: le modifiche gia' scartate al clic lo tengono
    //           acceso, e la domanda usciva due volte.
    // ENGLISH: reads the picked file and opens it. During the read the sheet can still be edited: with a slow file the
    //          tags added and the text typed meanwhile used to vanish without asking, and a file arriving late replaced
    //          the one opened after it. Now an overtaken read (another file picked, "New", "Close file") is ignored,
    //          errors included, and with new edits it asks first. The comparison is with the sheet as it was at the pick
    //          and not just with "modified": the edits already discarded at the click keep it on, and the question
    //          would have come up twice.
    const leggiEApri = async (prendiFile: () => any, handle: any) => {
        const apertura = ++aperturaRef.current;
        const foglio = foglioRef.current;
        const chiusure = chiusureRef.current;
        const contenuto = () => tagsRef.current.join('\x1f') + '\x1e' + testoCasellaRef.current;
        const allaScelta = contenuto();
        const vale = () => aperturaRef.current === apertura && foglioRef.current === foglio;
        try {
            const letto = await leggiFile(prendiFile, handle, vale);
            if (!letto) return;
            const { file, testo, scritture } = letto;
            // ITALIANO: un file di tag legittimo pesa pochi KB. Oltre 1 MB e' sospetto (file
            //           enorme/sbagliato) e leggerlo tutto potrebbe bloccare l'app: lo rifiuto.
            // ENGLISH: a legit tag file weighs a few KB. Over 1 MB is suspicious (huge/wrong
            //          file) and reading it all could freeze the app: reject it.
            if (testo === null) { showNotification(t.tagEditorOpenError, 'error'); return; }
            if (contenuto() !== allaScelta && (dirtyRef.current || testoCasellaRef.current.trim() !== '')) {
                // ITALIANO: un file illeggibile lo si dice subito, prima di chiedere di scartare qualcosa.
                // ENGLISH: an unreadable file is reported at once, before asking to discard anything.
                parseTagFile(testo, file.name);
                setFileLetto({ testo, nome: file.name, handle, scritture, vale: () => vale() && chiusureRef.current === chiusure });
                return;
            }
            // ITALIANO: prima il parse (puo' lanciare), poi affido l'handle: se il file non e'
            //           leggibile l'handle di scrittura NON cambia.
            // ENGLISH: parse first (may throw), then adopt the handle: if the file is unreadable
            //          the write handle does NOT change.
            caricaTesto(testo, file.name);
            handleRef.current = handle;
        } catch (err: any) {
            if (!vale() || (err && err.name === 'AbortError')) return;
            console.error('[Editor tag] file illeggibile', err);
            showNotification(t.tagEditorOpenError, 'error');
        }
    };
    // ITALIANO: la domanda di scarto per `fileLetto`: mai sopra un'altra domanda gia' aperta, e solo se c'e' ancora
    //           qualcosa da scartare (se no si apre da solo, vedi l'effetto in alto).
    // ENGLISH: the discard question for `fileLetto`: never over another question already open, and only if there is still
    //          something to discard (otherwise it opens by itself, see the effect above).
    const fileLettoPronto = !!fileLetto && fileLetto.vale() && !discardAction && !chiusuraFile && !domandaSovrascrittura && !chiudendoFile;
    const chiediPerFileLetto = fileLettoPronto && modificato;
    // ITALIANO: se mentre aspettava l'editor ha scritto quello stesso file, il testo tenuto da parte e' vecchio: si rilegge.
    // ENGLISH: if the editor wrote that same file while it was waiting, the text kept aside is old: it is read again.
    const apriFileLetto = async () => {
        setFileLetto(null);
        if (!fileLetto || !fileLetto.vale()) return;
        const { testo, nome, handle, scritture } = fileLetto;
        if (handle && scrittureRef.current.length > scritture && await scritturaDi(handle, (_, i) => i >= scritture)) {
            if (fileLetto.vale()) await leggiEApri(() => handle.getFile(), handle);
            return;
        }
        if (fileLetto.vale()) { caricaTesto(testo, nome); handleRef.current = handle; }
    };
    const annullaScarto = () => { setDiscardAction(null); setFileLetto(null); };
    const confermaScarto = () => {
        annullaScarto();
        if (discardAction) discardAction();
        else apriFileLetto();
    };

    const apri = () => guardDiscard(async () => {
        // ITALIANO: selettore moderno se disponibile: cosi' possiamo anche RISALVARE
        //           sullo stesso file senza richiedere di nuovo dove metterlo.
        // ENGLISH: modern picker when available: it also lets us SAVE BACK into the same
        //          file without asking again where to put it.
        if ('showOpenFilePicker' in window) {
            let handle: any;
            try {
                [handle] = await unSelettoreAllaVolta<any[]>(() => (window as any).showOpenFilePicker({
                    id: 'itm-tag-editor',
                    types: [{ description: `${t.tagEditor} (.txt, .json)`, accept: { 'text/plain': ['.txt'], 'application/json': ['.json'] } }],
                }));
            } catch (err: any) {
                if (err && err.name !== 'AbortError') {
                    console.error('[Editor tag] file illeggibile', err);
                    showNotification(t.tagEditorOpenError, 'error');
                }
                return;
            }
            await leggiEApri(() => handle.getFile(), handle);
            return;
        }
        fallbackInputRef.current?.click();
    });

    const apriDaInput = async (e: any) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        await leggiEApri(() => file, null); // ITALIANO: senza handle si salva con "Salva come" — ENGLISH: no handle: saving goes through "Save as"
    };

    // ITALIANO: mostra la domanda «Sovrascrivere?» e aspetta la risposta (true = sovrascrivi). Una domanda
    //           gia' aperta vale "no".
    // ENGLISH: shows the "Overwrite?" question and awaits the answer (true = overwrite). A question
    //          already open counts as "no".
    const chiediSovrascrittura = () => new Promise<boolean>(risolvi => {
        const vecchia = rispostaSovrascritturaRef.current;
        if (vecchia) vecchia(false);
        const rispondi = (si: boolean) => {
            if (rispostaSovrascritturaRef.current === rispondi) { rispostaSovrascritturaRef.current = null; setDomandaSovrascrittura(false); }
            risolvi(si);
        };
        rispostaSovrascritturaRef.current = rispondi;
        setDomandaSovrascrittura(true);
    });

    // ITALIANO: restituisce true SOLO se il file e' stato scritto davvero. Serve a "Salva e chiudi":
    //           se la scrittura fallisce o l'utente annulla la finestra di salvataggio, il file NON
    //           va chiuso, altrimenti il lavoro sparirebbe in silenzio.
    // ENGLISH: returns true ONLY if the file was really written. "Save and close" needs it: if the
    //          write fails or the user cancels the save dialog, the file must NOT be closed,
    //          otherwise the work would vanish silently.
    const salva = async (forzaNuovoFile = false): Promise<boolean> => {
        // ITALIANO: se una rilettura dal disco e' ancora in corso NON si salva: si scriverebbe la
        //           versione vecchia in memoria sopra quella piu' recente.
        // ENGLISH: if a re-read from disk is still running do NOT save: it would write the stale
        //          in-memory version over the newer one.
        if (rileggendo) return false;
        // ITALIANO: e nemmeno mentre «Salva Modifiche» (o un'esportazione) sta scrivendo: se il file e' il .txt di
        //           una foto, il programma ci riscriveva sopra i tag di prima (vedi handleSaveSingleTxt in
        //           Lightbox.tsx). L'avviso dice di riprovare; le modifiche restano qui, da salvare. Si riguarda
        //           anche dopo la domanda «Sovrascrivere?», che aspetta.
        // ENGLISH: nor while "Save Changes" (or an export) is writing: when the file is a photo's .txt, the
        //          program wrote the earlier tags back over it (see handleSaveSingleTxt in Lightbox.tsx). The
        //          notice says to try again; the edits stay here, unsaved. It is checked again after the
        //          "Overwrite?" question, which waits.
        const siScrive = (file = '') => {
            if (typeof scritturaInCorso !== 'function' || !scritturaInCorso(file)) return false;
            showNotification(t.saveWaitForWrite, 'info');
            return true;
        };
        // ITALIANO: il file che questo salvataggio sta rileggendo o scrivendo, segnato per App.tsx (vedi scrittureSingoleRef):
        //           un secondo Salva o «Salva Modifiche» aspettano. '' = finito, o la domanda aspetta l'utente.
        // ENGLISH: the file this save is reading back or writing, marked for App.tsx (see scrittureSingoleRef): a second
        //          Save or "Save Changes" wait. '' = done, or the question awaits the user.
        let finita = () => { };
        const segnaFile = (file: string) => { finita(); finita = file && typeof iniziaScrittura === 'function' ? iniziaScrittura(file) : () => { }; };
        // ITALIANO: allinea le foto del progetto al file scritto e aspetta che sia fatto. Un errore qui non e' del file.
        // ENGLISH: syncs the project's photos with the file written and waits until done. An error here is not the file's.
        const avvisaProgetto = async (file: string, scritti: string[], handle: any) => {
            try { if (onFileSaved) await onFileSaved(file, scritti, handle); }
            catch (err) { console.error('[Editor tag] foto del progetto non allineate', err); }
        };
        const nome = fileName || 'tags.txt';
        // ITALIANO: conta anche un altro salvataggio di questo stesso file non ancora finito (un secondo Salva).
        // ENGLISH: another save of this very file, not finished yet, counts too (a second Save).
        if (siScrive(handleRef.current ? nome : '')) return false;
        // ITALIANO: e «Salva come» di questo foglio non ancora finito, che scrive un file con un altro nome: il tag aggiunto
        //           intanto finiva nel file di prima, e spariva dall'elenco quando il foglio passava a quello nuovo.
        // ENGLISH: and this sheet's "Save as" not finished yet, which writes a file with another name: the tag added
        //          meanwhile landed in the earlier file, and vanished from the list when the sheet moved to the new one.
        if (salvaComeRef.current === foglioRef.current) { showNotification(t.saveWaitForWrite, 'info'); return false; }
        // ITALIANO: FOTOGRAFIA dei tag al momento del salvataggio. La scrittura e' asincrona e puo'
        //           durare (OneDrive, cartella di rete, antivirus che scansiona): se nel frattempo
        //           l'utente aggiunge un tag, a fine scrittura NON devo dichiarare "tutto salvato"
        //           sulla base della lista vecchia. Prima lo facevo, e siccome adesso la chiusura
        //           riporta i tag a savedTagsRef, quella modifica spariva in silenzio.
        // ENGLISH: SNAPSHOT of the tags at save time. Writing is asynchronous and can take a while
        //          (OneDrive, network folder, antivirus scanning): if the user adds a tag meanwhile,
        //          I must NOT declare "all saved" based on the old list once the write ends. It used
        //          to, and since closing now restores tags from savedTagsRef, that edit vanished
        //          silently.
        // ITALIANO: con dentro il testo scritto e non confermato con Invio: prima "Salva e chiudi" lo
        //           buttava (si salvava senza e poi la casella si svuotava chiudendo il file).
        // ENGLISH: including the text typed and not confirmed with Enter: "Save and close" used to drop
        //          it (it saved without it, then closing the file emptied the box).
        const pendenti = inAttesa();
        const istantanea = pendenti.length === 0 ? tags
            : [...tags, ...uniqueTagsIgnoringCase(pendenti).filter(n => !hasTagIgnoringCase(tags, n))];
        if (pendenti.length > 0) {
            tagsRef.current = istantanea;
            testoCasellaRef.current = '';
            setTags(istantanea);
            setInputValue('');
            setDirty(true);
        }
        // ITALIANO: un elenco vuoto non si scrive mai (Salva e Salva come sono spenti, e ora anche
        //           "Salva e chiudi"): prima quest'ultimo scriveva un .txt vuoto sopra quello della
        //           foto, con l'avviso verde, e Kohya si ferma su un .txt vuoto.
        // ENGLISH: an empty list is never written (Save and Save as are off, and now "Save and
        //          close" too): the latter used to write an empty .txt over the photo's one, with the
        //          green notice, and Kohya stops on an empty .txt.
        if (istantanea.length === 0) return false;
        const contenuto =serializeTagFile(istantanea, nome, triggersRef.current, formaJsonRef.current);
        // ITALIANO: "modificato" si spegne solo se nel frattempo nulla e' cambiato. Se durante la scrittura si
        //           e' aperto un altro file (o un foglio nuovo) non lo si tocca: prendeva il ricordo di
        //           questo, risultava modificato e il Salva dopo lo diceva cambiato da fuori.
        // ENGLISH: the "modified" flag clears only if nothing changed meanwhile. If another file (or a new
        //          sheet) was opened during the write it is left alone: it used to take this one's
        //          remembered tags, look modified, and the next Save said it had changed outside.
        const foglio = foglioRef.current;
        const concludiSalvataggio = (testoScritto: string, nomeScritto: string) => {
            if (foglioRef.current !== foglio) return;
            savedTagsRef.current = [...istantanea];
            restoJsonRef.current = restoDelJson(testoScritto, nomeScritto);
            // ITALIANO: «modificato» spento a scrittura finita = le modifiche sono state scartate con la X mentre
            //           si scriveva: la X ha rimesso i tag di prima, ma sul disco ci sono quelli scritti, e si
            //           mostrano quelli. Prima il file restava aperto «modificato» con i tag vecchi, e il Salva
            //           dopo toglieva dal .txt, senza chiedere, i tag appena scritti.
            // ENGLISH: "modified" off once the write ends = the edits were discarded with the X while writing: the
            //          X put the earlier tags back, but the disk holds the written ones, and those are shown.
            //          The file used to stay open, "modified", with the old tags, and the next Save removed
            //          from the .txt, without asking, the tags just written.
            if (!dirtyRef.current) { tagsRef.current = istantanea; setTags(istantanea); }
            setDirty(tagsRef.current !== istantanea);
        };

        if (!forzaNuovoFile && handleRef.current) {
            // ITALIANO: congelo anche il BERSAGLIO, non solo i tag. Prima l'avviso al progetto
            //           (onFileSaved) rileggeva handleRef.current DOPO la scrittura: se nel frattempo
            //           l'utente apriva un altro file, il progetto riceveva i tag del PRIMO file
            //           abbinati al SECONDO. Con un .txt omonimo di un'altra sottocartella — normale
            //           nei dataset LoRA — la foto sbagliata prendeva in memoria quei tag e al primo
            //           salvataggio del progetto il suo .txt vero veniva sovrascritto.
            // ENGLISH: freeze the TARGET too, not just the tags. The project notification
            //          (onFileSaved) used to re-read handleRef.current AFTER the write: if the user
            //          opened another file meanwhile, the project got the FIRST file's tags paired
            //          with the SECOND one. With a .txt of the same name from another subfolder —
            //          routine in LoRA datasets — the wrong photo took those tags in memory and the
            //          next project save overwrote its real .txt.
            const bersaglio = handleRef.current;
            // ITALIANO: il file cambiato da un altro programma dopo l'apertura (vedi fileTagCambiato) non si
            //           sostituisce senza chiedere: con "no" resta com'e', le modifiche restano da salvare e
            //           "Salva e chiudi" non chiude. Un handle che non si rilegge non si controlla.
            // ENGLISH: the file changed by another program after opening (see fileTagCambiato) is not
            //          replaced without asking: with "no" it stays as it is, the edits stay unsaved and
            //          "Save and close" does not close. A handle that cannot be read back is not checked.
            const ricordo = savedTagsRef.current;
            const resto = restoJsonRef.current;
            const chiusure = chiusureRef.current;
            const apertura = aperturaRef.current;
            segnaFile(nome);
            // ITALIANO: la scrittura comincia qui, con il controllo «cambiato da un altro programma?»: lo stesso file riaperto
            //           mentre il controllo rilegge piano restava a schermo com'era prima del Salva (vedi leggiFile).
            // ENGLISH: the write starts here, with the "changed by another program?" check: the same file reopened while the
            //          check re-reads slowly stayed on screen as it was before the Save (see leggiFile).
            const scritturaFinita = segnaScrittura(bersaglio);
            try {
            if (typeof bersaglio.getFile === 'function' && await fileTagCambiato(bersaglio, nome, ricordo, resto)) {
                segnaFile('');
                // ITALIANO: durante la rilettura si e' chiusa la finestra o si e' aperto un altro file: le modifiche sono gia'
                //           state scartate, e vale "no". Prima la domanda compariva alla riapertura, o sull'altro file, e con
                //           «si'» il file riprendeva i tag scartati e perdeva quelli scritti da fuori. Lo stesso file riaperto
                //           non e' ancora un altro foglio: aspetta la fine di questa scrittura (vedi leggiFile), e conta `apertura`.
                // ENGLISH: during the re-read the window was closed or another file was opened: the edits were already
                //          discarded, and it counts as "no". The question used to show on reopening, or over the other file,
                //          and with "yes" the file took the discarded tags back and lost the ones written from outside. The same
                //          file reopened is not another sheet yet: it waits for this write to end (see leggiFile), so `apertura` counts.
                if (foglioRef.current !== foglio || chiusureRef.current !== chiusure || aperturaRef.current !== apertura) return false;
                if (!(await chiediSovrascrittura())) return false;
                segnaFile(nome);
            }
            if (siScrive()) { segnaFile(''); return false; }
            let writable: any = null;
            try {
                writable = await bersaglio.createWritable();
                await writable.write(contenuto);
                await writable.close();
                concludiSalvataggio(contenuto, nome);
                scritturaFinita();
                soundManager.chime();
                showNotification(`${t.tagEditorSaved}: ${nome}`, 'success');
                // ITALIANO: se il file appena scritto e' il .txt di una foto aperta nel progetto,
                //           allineo i suoi tag in memoria: altrimenti un successivo salvataggio del
                //           progetto lo riscriverebbe coi tag vecchi, annullando questa modifica.
                //           Passo l'handle del file: cosi' App verifica l'IDENTITA' vera (stessa
                //           cartella), non solo il nome, e un file omonimo non dirotta la foto.
                // ENGLISH: if the file just written is a photo's .txt open in the project, sync its
                //          in-memory tags: otherwise a later project save would rewrite it with the
                //          old tags, undoing this edit. I pass the file handle so App can verify the
                //          real IDENTITY (same folder), not just the name, so a same-named file
                //          can't hijack the photo.
                await avvisaProgetto(nome, istantanea, bersaglio);
                return true;
            } catch (err) {
                console.error('[Editor tag] salvataggio fallito', err);
                // ITALIANO: si butta il file di scambio; il file aperto ha ancora il contenuto di prima e resta.
                // ENGLISH: the swap file is thrown away; the open file still has its earlier content and stays.
                if (writable) { try { await writable.abort(); } catch (_) { } }
                showNotification(t.tagEditorSaveError, 'error');
                return false;
            } finally { segnaFile(''); }
            } finally { scritturaFinita(); }
        }

        if ('showSaveFilePicker' in window) {
            try {
                const handle = await unSelettoreAllaVolta<any>(() => (window as any).showSaveFilePicker({
                    id: 'itm-tag-editor',
                    suggestedName: nome,
                    types: [
                        { description: 'TXT', accept: { 'text/plain': ['.txt'] } },
                        { description: 'JSON', accept: { 'application/json': ['.json'] } },
                    ],
                }));
                segnaFile(handle.name);
                salvaComeRef.current = foglio;
                // ITALIANO: il formato lo decide l'estensione scelta nella finestra di salvataggio
                // ENGLISH: the format follows the extension chosen in the save dialog
                const daScrivere = serializeTagFile(istantanea, handle.name, triggersRef.current, formaJsonRef.current);
                const scritturaFinita = segnaScrittura(handle);
                const guasto = await scriviFileScelto(handle, daScrivere).finally(scritturaFinita);
                if (guasto) {
                    // ITALIANO: era il file gia' aperto, svuotato dalla finestra: sul disco i suoi tag non ci sono
                    //           piu', quindi sono da salvare, e "Salva" chiede di nuovo dove (il file e' stato tolto).
                    // ENGLISH: it was the already open file, emptied by the dialog: its tags are no longer on disk,
                    //          so they are unsaved, and "Save" asks again where (the file was removed).
                    const aperto = handleRef.current;
                    if (guasto.vuotato && aperto && typeof handle.isSameEntry === 'function' && await handle.isSameEntry(aperto).catch(() => false)) {
                        if (handleRef.current === aperto) { handleRef.current = null; setDirty(true); }
                    }
                    throw guasto.errore;
                }
                // ITALIANO: con un altro file aperto intanto, il file scritto non diventa il suo: il Salva
                //           dopo ci metteva dentro i tag dell'altro senza chiedere.
                // ENGLISH: with another file opened meanwhile, the written file does not become its own: the
                //          next Save put the other one's tags into it without asking.
                if (foglioRef.current === foglio) {
                    handleRef.current = handle;
                    setFileName(handle.name);
                }
                concludiSalvataggio(daScrivere, handle.name);
                soundManager.chime();
                showNotification(`${t.tagEditorSaved}: ${handle.name}`, 'success');
                await avvisaProgetto(handle.name, istantanea, handle);
                return true;
            } catch (err: any) {
                if (err && err.name !== 'AbortError') {
                    console.error(err);
                    showNotification(t.tagEditorSaveError, 'error');
                }
                return false;
            } finally {
                segnaFile('');
                // ITALIANO: solo il proprio segno: un altro foglio aperto intanto puo' avere il suo.
                // ENGLISH: only its own mark: another sheet opened meanwhile may have its own.
                if (salvaComeRef.current === foglio) salvaComeRef.current = null;
            }
        }

        // ITALIANO: riserva per browser senza selettore di salvataggio
        // ENGLISH: fallback for browsers without a save picker
        const blob = new Blob([contenuto], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        try {
            const a = document.createElement('a');
            a.href = url; a.download = nome;
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
            // ITALIANO: e' un download, non un salvataggio: il file aperto non e' cambiato, quindi le
            //           modifiche restano da salvare e "Salva e chiudi" non chiude. Prima diceva "Salvato".
            // ENGLISH: it is a download, not a save: the open file did not change, so the edits stay
            //          unsaved and "Save and close" does not close. It used to say "Saved".
            showNotification(t.tagEditorDownloaded.replace('{name}', () => nome), 'info');
            return false;
        } finally { URL.revokeObjectURL(url); }
    };

    // ITALIANO: chiusura con avviso a tema se ci sono modifiche non salvate (tasto X e sfondo).
    //           Il FILE RESTA APERTO: chiudendo la finestra lo si mette solo via, e riaprendola si
    //           ritrova. A chiudere il file davvero e' il tasto "Nuovo". Quello che invece NON
    //           sopravvive sono le modifiche che si e' scelto di SCARTARE: prima restavano in
    //           memoria, ricomparivano alla riapertura e un "Salva" le rimetteva nel file — cioe'
    //           lo scarto era una bugia. Ora si torna al contenuto vero del file.
    // ENGLISH: close with a themed warning when there are unsaved edits (X button and backdrop).
    //          The FILE STAYS OPEN: closing the window merely puts it away, reopening brings it
    //          back. The "New" button is what actually closes the file. What does NOT survive are
    //          the edits the user chose to DISCARD: they used to stay in memory, reappear on reopen
    //          and a "Save" put them into the file — the discard was a lie. Now the editor goes
    //          back to the file's real content.
    const chiudi = () => guardDiscard(() => {
        setTags([...savedTagsRef.current]);
        setInputValue('');
        setDirty(false);
        onClose();
    });

    const aggiungiTag = () => {
        const nuovi = inputValue.split(/[,\n]+/).map(s => s.trim()).filter(Boolean);
        if (!nuovi.length) return;
        // ITALIANO: ci sono gia' tutti: si svuota solo la casella. Prima il file risultava modificato senza
        //           esserlo, e la X chiedeva di scartare modifiche mai fatte.
        // ENGLISH: they are all there already: only the box is emptied. The file used to look modified without
        //          being so, and the X asked to discard edits never made.
        if (countNewTagsIgnoringCase(tagsRef.current, nuovi) === 0) { setInputValue(''); return; }
        // ITALIANO: "Smile" su un file con "smile" non entra: come nel resto dell'app, i tag che
        //           differiscono solo per le maiuscole sono uno, e resta la grafia gia' presente.
        //           Prima Salva scriveva "smile, Smile,". I tag gia' nel file non si toccano.
        // ENGLISH: "Smile" on a file with "smile" does not go in: as in the rest of the app, tags
        //          that differ only in case are one, and the spelling already there stays. Save
        //          used to write "smile, Smile,". The tags already in the file are not touched.
        setTags(prev => [...prev, ...uniqueTagsIgnoringCase(nuovi).filter(n => !hasTagIgnoringCase(prev, n))]);
        setInputValue('');
        setDirty(true);
        soundManager.pop();
    };

    // ITALIANO: inserisce nell'editor TUTTI i tag conosciuti del progetto attuale (senza doppioni).
    // ENGLISH: inserts ALL the current project's known tags into the editor (without duplicates).
    const aggiungiTagProgetto = () => {
        const nuovi = [...new Set((projectTags as any[]).map(s => String(s).trim()).filter(Boolean))];
        if (!nuovi.length) { showNotification(t.noTagsInProject, 'info'); return; }
        // ITALIANO: ci sono gia' tutti (vedi aggiungiTag): lo si dice, e il file non risulta modificato.
        // ENGLISH: they are all there already (see aggiungiTag): say so, and the file does not look modified.
        if (countNewTagsIgnoringCase(tagsRef.current, nuovi) === 0) { showNotification(t.tagEditorNothingNew, 'info'); return; }
        // ITALIANO: stessa regola di aggiungiTag: niente seconda grafia di un tag gia' presente.
        // ENGLISH: same rule as aggiungiTag: no second spelling of a tag already there.
        setTags(prev => [...prev, ...uniqueTagsIgnoringCase(nuovi).filter(n => !hasTagIgnoringCase(prev, n))]);
        setDirty(true);
        soundManager.pop();
    };

    const togliTag = (tag: string) => {
        setTags(prev => prev.filter(x => x !== tag));
        setDirty(true);
        soundManager.click();
    };

    const bordo = isDarkMode ? 'border-gray-700' : 'border-gray-200';
    const testo = isDarkMode ? 'text-gray-200' : 'text-gray-800';

    const tastoBase = `flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed`;

    return (
        // ITALIANO: La finestra riempie lo schermo lasciando su OGNI lato il DOPPIO del rientro
        //           dell'app (l'app usa p-4 md:p-6 = 16/24 px, qui 32/48 px): serve spazio per
        //           vedere molti tag insieme, e resta comunque incorniciata come una finestra.
        // ENGLISH: The window fills the screen leaving on EVERY side DOUBLE the app's own inset
        //          (the app uses p-4 md:p-6 = 16/24 px, here 32/48 px): room is needed to see many
        //          tags at once, while still reading as a framed window.
        <div onClickCapture={ignoraApertura} className="fixed inset-0 z-[320] bg-black/60 backdrop-blur-sm animate-in fade-in">
            <div className={`absolute inset-8 md:inset-12 ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} rounded-2xl shadow-2xl border overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col`}>

                <div className={`p-5 border-b ${bordo} flex items-center justify-between shrink-0`}>
                    <div className="flex items-center gap-3 min-w-0">
                        <TagIcon size={22} className="text-indigo-500 shrink-0" />
                        <div className="min-w-0">
                            <h3 className={`text-lg font-bold ${testo} leading-tight`}>{t.tagEditor}</h3>
                            <p className={`text-xs truncate ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                                {fileName || t.tagEditorNoFile}{dirty ? ' •' : ''}
                            </p>
                        </div>
                    </div>
                    <button onClick={() => { fermaClicDiSeguito(); chiudi(); }} className={`p-1.5 rounded-full transition-colors shrink-0 ${isDarkMode ? 'text-gray-400 hover:bg-gray-700' : 'text-gray-500 hover:bg-gray-100'}`}>
                        <X size={18} />
                    </button>
                </div>

                <div className={`px-5 py-3 border-b ${bordo} flex flex-wrap gap-2 shrink-0`}>
                    <button onClick={nuovo} className={`${tastoBase} ${isDarkMode ? 'bg-gray-700 hover:bg-gray-600 text-gray-200' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}>
                        <FilePlus2 size={14} /> {t.tagEditorNew}
                    </button>
                    <button onClick={apri} className={`${tastoBase} bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 text-white shadow-md`}>
                        <FolderOpen size={14} /> {t.tagEditorOpen}
                    </button>
                    {/* ITALIANO: inserisce tutti i tag conosciuti del progetto attuale */}
                    {/* ENGLISH: inserts all known tags of the current project */}
                    <button onClick={aggiungiTagProgetto} className={`${tastoBase} ${isDarkMode ? 'bg-gray-700 hover:bg-gray-600 text-gray-200' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}>
                        <ListPlus size={14} /> {t.tagEditorAddProjectTags}
                    </button>
                    <div className="flex-1" />
                    {/* ITALIANO: chiude il file aperto. Spento quando l'editor e' gia' un foglio bianco. */}
                    {/* ENGLISH: closes the open file. Off when the editor is already a blank sheet. */}
                    <button onClick={chiudiFile} disabled={!fileName && tags.length === 0} className={`${tastoBase} bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 text-white shadow-md`}>
                        <FileX2 size={14} /> {t.tagEditorCloseFile}
                    </button>
                    <button onClick={() => salva(false)} disabled={(tags.length === 0 && inputValue.trim() === '') || rileggendo} className={`${tastoBase} bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 text-white shadow-md`}>
                        <Save size={14} /> {t.tagEditorSave}
                    </button>
                    <button onClick={() => salva(true)} disabled={(tags.length === 0 && inputValue.trim() === '') || rileggendo} className={`${tastoBase} ${isDarkMode ? 'bg-gray-700 hover:bg-gray-600 text-gray-200' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}>
                        {t.tagEditorSaveAs}
                    </button>
                </div>

                <div className="p-5 flex-1 overflow-y-auto lightbox-scroll min-h-0">
                    {tags.length === 0 ? (
                        <p className={`text-sm italic text-center py-10 ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`}>{t.tagEditorEmpty}</p>
                    ) : (
                        <div className="flex flex-wrap gap-2">
                            {tags.map(tag => {
                                const traduzione = translateTag(tag, lang);
                                return (
                                    <span key={tag} title={traduzione ? `${tag} — ${traduzione}` : tag}
                                        className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] leading-tight font-medium ${getActiveCategoryColor(getTagCategory(tag))}`}>
                                        {tag}
                                        <button onClick={() => togliTag(tag)} className="hover:bg-black/20 rounded-full p-0.5 transition-colors">
                                            <X size={10} />
                                        </button>
                                    </span>
                                );
                            })}
                        </div>
                    )}
                </div>

                <div className={`p-4 border-t ${bordo} shrink-0 flex items-center gap-2`}>
                    <input
                        ref={inputRef}
                        type="text"
                        value={inputValue}
                        onChange={e => setInputValue(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); aggiungiTag(); } }}
                        onPaste={incollaElencoTag}
                        onDrop={rilasciaElencoTag}
                        placeholder={t.tagEditorPlaceholder}
                        className={`flex-1 px-3 py-2 rounded-xl border text-sm outline-none transition-all focus:ring-2 focus:ring-indigo-500/50 ${isDarkMode ? 'bg-gray-900 border-gray-700 text-gray-100 placeholder-gray-500' : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400'}`}
                    />
                    <span className={`text-xs font-bold tabular-nums shrink-0 px-2 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                        {tags.length}
                    </span>
                </div>

                <input ref={fallbackInputRef} type="file" accept=".txt,.json,text/plain,application/json" className="hidden" onChange={apriDaInput} />
            </div>

            {/* ITALIANO: queste domande si chiudono a ogni clic su un pulsante o sullo sfondo: il secondo clic di un doppio
                clic non deve cadere su quello che c'e' sotto (la x di un tag, una foto della galleria).
                ENGLISH: these questions close at every click on a button or on the backdrop: the second click of a double
                click must not land on what lies underneath (the x of a tag, a gallery photo). */}
            {/* ITALIANO: conferma "scarta modifiche" A TEMA (prima era il window.confirm di sistema). */}
            {/* ENGLISH: THEMED "discard changes" confirm (used to be the system window.confirm). */}
            {(discardAction || chiediPerFileLetto) && (
                <div className="fixed inset-0 z-[340] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in" onClickCapture={fermaClicDiSeguito} onClick={annullaScarto}>
                    <div className={`w-[90%] max-w-sm rounded-2xl shadow-2xl border p-5 flex flex-col gap-4 animate-in zoom-in-95 ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`} onClick={e => e.stopPropagation()}>
                        <p className={`text-sm ${testo}`}>{t.tagEditorDiscardConfirm}</p>
                        <div className="flex justify-end gap-2">
                            <button onClick={annullaScarto} className={`${tastoBase} ${isDarkMode ? 'bg-gray-700 hover:bg-gray-600 text-gray-200' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}>{t.cancel}</button>
                            <button onClick={confermaScarto} className={`${tastoBase} bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 text-white shadow-md`}>{t.closeWithoutSaving}</button>
                        </div>
                    </div>
                </div>
            )}

            {/* ITALIANO: chiusura del FILE con modifiche in sospeso: tre strade, come per il progetto. */}
            {/* ENGLISH: closing the FILE with pending edits: three ways out, as for the project. */}
            {chiusuraFile && (
                <div className="fixed inset-0 z-[340] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in" onClickCapture={fermaClicDiSeguito} onClick={() => setChiusuraFile(false)}>
                    <div className={`w-[90%] max-w-md rounded-2xl shadow-2xl border p-5 flex flex-col gap-4 animate-in zoom-in-95 ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`} onClick={e => e.stopPropagation()}>
                        <p className={`text-sm ${testo}`}>{t.tagEditorCloseConfirm}</p>
                        <div className="flex flex-wrap justify-end gap-2">
                            <button onClick={() => setChiusuraFile(false)} className={`${tastoBase} ${isDarkMode ? 'bg-gray-700 hover:bg-gray-600 text-gray-200' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}>{t.cancel}</button>
                            <button onClick={() => { setChiusuraFile(false); azzera(); soundManager.pop(); }} className={`${tastoBase} bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 text-white shadow-md`}>{t.closeWithoutSaving}</button>
                            <button onClick={salvaEChiudiFile} disabled={(tags.length === 0 && inputValue.trim() === '') || rileggendo} className={`${tastoBase} bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 text-white shadow-md`}>
                                <Save size={14} /> {t.saveAndClose}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ITALIANO: il file e' cambiato da fuori dopo l'apertura: sovrascriverlo? (vedi fileTagCambiato). */}
            {/* ENGLISH: the file changed from outside after opening: overwrite it? (see fileTagCambiato). */}
            {domandaSovrascrittura && (
                <div className="fixed inset-0 z-[340] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in" onClickCapture={fermaClicDiSeguito} onClick={() => rispostaSovrascritturaRef.current?.(false)}>
                    <div className={`w-[90%] max-w-md rounded-2xl shadow-2xl border p-5 flex flex-col gap-4 animate-in zoom-in-95 ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`} onClick={e => e.stopPropagation()}>
                        <p className={`text-sm font-bold ${testo}`}>{t.saveTxtChangedTitle}</p>
                        {/* ITALIANO: un testo dell'editor: il file puo' essere un .json o un .txt che non e' di una foto. */}
                        {/* ENGLISH: an editor string: the file can be a .json or a .txt that belongs to no photo. */}
                        <p className={`text-sm ${testo}`}>{t.tagEditorFileChangedAsk.replace('{name}', () => fileName || 'tags.txt')}</p>
                        <div className="flex justify-end gap-2">
                            <button onClick={() => rispostaSovrascritturaRef.current?.(false)} className={`${tastoBase} ${isDarkMode ? 'bg-gray-700 hover:bg-gray-600 text-gray-200' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}>{t.cancel}</button>
                            <button onClick={() => rispostaSovrascritturaRef.current?.(true)} className={`${tastoBase} bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 text-white shadow-md`}>{t.saveTxtChangedTitle}</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

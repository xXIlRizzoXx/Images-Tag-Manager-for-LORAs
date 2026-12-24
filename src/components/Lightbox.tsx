/******************************************************************************
*******************************************************************************
**                                                                            **
**  ITALIANO: VISUALIZZATORE IMMAGINI (LIGHTBOX)                              **
**  Questo file gestisce la finestra che si apre quando clicchi su un'immagine.**
**  Permette di vedere l'immagine ingrandita, modificarne tag e didascalia,   **
**  e usare l'AI offline (tag WD14 + didascalia BLIP) se abilitata.           **
**                                                                            **
**  ENGLISH: IMAGE VIEWER (LIGHTBOX)                                          **
**  This file manages the window that opens when you click on an image.       **
**  It allows viewing, editing tags and caption, plus offline AI (WD14 tags + **
**  BLIP caption) when enabled.                                               **
**                                                                            **
*******************************************************************************
*******************************************************************************/
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { X, ChevronLeft, ChevronRight, Save, LayoutDashboard, Tag, Trash2, Tags, AlertTriangle, Wand2, Loader2, Copy, ClipboardPaste, Check } from 'lucide-react';
import { soundManager } from '../utils/soundManager';
import { AppleToggle } from './ui';

import { getTagCategory, getCategoryColor, getActiveCategoryColor } from '../utils/tagCategorization';
import { translateTag } from '../utils/tagTranslation';
import { TagSuggestionsPanel } from './TagSuggestionsPanel';
import { buildTagFileName, dividiNomeFile, sidecarTagFileName } from '../utils/pathUtils';
import { copiaNegliAppunti, creaRiscontroCopia, statoPulsanteCopia, testoMotivoCopia, type RiscontroCopia } from '../utils/riscontroCopia';
import { hasTagIgnoringCase, splitTagInput, countNewTagsIgnoringCase, incollaElencoTag, rilasciaElencoTag, perCercare } from '../utils/tagCase';
import { qualityWarningText } from '../utils/imageQuality';
import { useChiusuraSfondo, fermaClicDiSeguito } from '../utils/backdropClose';
import type { Strings } from '../constants';

export const Lightbox = ({ image, onClose, updateTags, allTags, t, onNext, onPrev, hasNext, hasPrev, slideDirection, showNotification, updateOriginalTags, dirHandle, isDarkMode, onMoveToTrash, imageIndex = -1, imageCount = 0, lang, globalTriggers = [], aiEnabled = false, aiBusy = false, onAITagSingle, addProjectTag, copiedTags = null, onCopyTags, tastiBloccati = false, confermaSovrascrittura, scritturaInCorso, iniziaScrittura }: { t: Strings; [chiave: string]: any }) => {
    const [zoomLevel, setZoomLevel] = useState(0);
    const [filterText, setFilterText] = useState('');
    const [zoomOrigin, setZoomOrigin] = useState('center');
    const [highResUrl, setHighResUrl] = useState<string | null>(null);
    const [isHighResLoaded, setIsHighResLoaded] = useState(false);
    // ITALIANO: l'indirizzo HD che il programma non ha saputo mostrare (TIFF, HEIC, file rovinato).
    //           Senza, la rotella "Caricamento HD..." restava per sempre: arriva "errore", non "caricata".
    // ENGLISH: the HD address the app could not display (TIFF, HEIC, damaged file). Without it the
    //          "Loading HD..." spinner stayed forever: "error" arrives, not "load".
    const [hdErroreUrl, setHdErroreUrl] = useState<string | null>(null);
    // ITALIANO: l'errore viene dal file, che non si legge piu' dal disco (foto senza cartella ritoccata in un
    //           altro programma, cancellata, disco staccato): la frase "formato non supportato o file
    //           danneggiato" era falsa e senza rimedio. Vale per hdErroreUrl, si imposta insieme a lui.
    // ENGLISH: the error comes from the file, which can no longer be read from the disk (photo with no folder
    //          retouched in another program, deleted, drive unplugged): the "unsupported format or damaged
    //          file" sentence was false and gave no remedy. It goes with hdErroreUrl, set together with it.
    const [hdNonSiLegge, setHdNonSiLegge] = useState(false);
    const hdUrlRef = useRef('');
    const [showOnlyAdded, setShowOnlyAdded] = useState(false);
    const [isTagSuggestionsOpen, setIsTagSuggestionsOpen] = useState(false);

    const imageRef = useRef(image);
    const isMountedRef = useRef(true);

    useEffect(() => {
        isMountedRef.current = true;
        return () => { isMountedRef.current = false; };
    }, []);

    useEffect(() => {
        imageRef.current = image;
    }, [image]);

    const handleKeyDown = useCallback((e: any) => {
        if (!imageRef.current) return;
        // ITALIANO: con una finestra aperta SOPRA il visualizzatore (chiave API, riepilogo
        //           dell'importazione...) Esc chiudeva il visualizzatore sotto e lasciava la finestra,
        //           e le frecce cambiavano foto dietro di lei. App.tsx passa le stesse finestre di Ctrl+Z.
        // ENGLISH: with a dialog open OVER the viewer (API key, import summary...) Esc closed the
        //          viewer underneath and left the dialog, and the arrows changed photo behind it.
        //          App.tsx passes the same dialogs as Ctrl+Z.
        if (tastiBloccati) return;
        if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) return;
        if (e.key === 'ArrowRight' && hasNext) onNext();
        else if (e.key === 'ArrowLeft' && hasPrev) onPrev();
        else if (e.key === 'Escape') onClose();
    }, [hasNext, hasPrev, onNext, onPrev, onClose, tastiBloccati]);

    useEffect(() => { window.addEventListener('keydown', handleKeyDown); return () => window.removeEventListener('keydown', handleKeyDown); }, [handleKeyDown]);

    useEffect(() => {
        let currentUrl: string | null = null;
        if (image && image.file) {
            setIsHighResLoaded(false);
            // ITALIANO: anche la posizione: prima restava quella dell'ultimo punto del mouse, e la foto dopo si apriva di lato.
            // ENGLISH: the position too: it used to stay at the last mouse point, and the next photo opened off to one side.
            setZoomLevel(0); setZoomOrigin('center');
            currentUrl = URL.createObjectURL(image.file);
            setHighResUrl(currentUrl);
        } else setHighResUrl(null);
        hdUrlRef.current = currentUrl || '';
        return () => { hdUrlRef.current = ''; if (currentUrl) URL.revokeObjectURL(currentUrl); };
    }, [image?.id, image?.file]);

    // ITALIANO: l'immagine HD ha dato errore: un byte del file dice se e' il file a non leggersi piu' o la foto
    //           a non potersi mostrare. Se intanto si e' passati a un'altra foto la risposta non conta.
    // ENGLISH: the HD image failed: one byte of the file tells whether the file can no longer be read or the
    //          photo cannot be displayed. If another photo was opened meanwhile the answer does not count.
    const erroreHd = async (url: string, file: File) => {
        let siLegge = true;
        try { await file.slice(0, 1).arrayBuffer(); } catch (_) { siLegge = false; }
        if (hdUrlRef.current !== url) return;
        setHdNonSiLegge(!siLegge);
        setHdErroreUrl(url);
    };

    // ITALIANO: lo sfondo chiude solo se la pressione e' partita dallo sfondo (selezionare il testo
    //           della casella e rilasciare fuori non chiude piu' il visualizzatore).
    // ENGLISH: the backdrop closes only if the press started on it (selecting the field's text and
    //          releasing outside no longer closes the viewer).
    const chiusuraSfondo = useChiusuraSfondo(onClose);

    // ITALIANO: doppio clic su una foto della galleria: il primo clic apre il visualizzatore, il secondo cadeva su
    //           quello che adesso sta sotto il puntatore (un tag, tolto o aggiunto senza avviso; una freccia; lo
    //           zoom). Si ignorano i clic che continuano quello di apertura (detail 2, 3...) fino al primo clic
    //           nuovo. Niente limite di tempo: in Windows la velocita' del doppio clic si puo' cambiare.
    // ENGLISH: double click on a gallery photo: the first click opens the viewer, the second landed on whatever is
    //          now under the pointer (a tag, removed or added with no notice; an arrow; the zoom). The clicks that
    //          continue the opening one (detail 2, 3...) are ignored up to the first new click. No time limit:
    //          the double-click speed can be changed in Windows.
    const clicNuovoRef = useRef(false);
    const ignoraClicDiApertura = (e: React.MouseEvent) => {
        if (clicNuovoRef.current || e.detail <= 1) { clicNuovoRef.current = true; return; }
        e.stopPropagation();
        e.preventDefault();
    };

    // ITALIANO: il riscontro sul pulsante che copia il nome del file (verde con la spunta per 2 secondi,
    //           rosso se non riesce), lo stesso dei pulsanti di copia MCP. La chiave e' la foto: passando
    //           alla foto dopo, il suo pulsante non risulta gia' premuto.
    // ENGLISH: the feedback on the button copying the file name (green with the tick for 2 seconds, red
    //          if it fails), the same as the MCP copy buttons. The key is the photo: moving on to the
    //          next one, its button does not look already pressed.
    const [riscontroNome, setRiscontroNome] = useState<RiscontroCopia>(null);
    const riscontroNomeRef = useRef<ReturnType<typeof creaRiscontroCopia> | null>(null);
    if (!riscontroNomeRef.current) riscontroNomeRef.current = creaRiscontroCopia(setRiscontroNome);
    useEffect(() => () => { riscontroNomeRef.current?.ferma(); }, []);

    if (!image) return null;

    const currentTags = image.tags || [];
    const filterLc = perCercare(filterText);
    // ITALIANO: Pannello a due zone (3.8.0): SOPRA i tag già su questa immagine,
    //           SOTTO i tag delle ALTRE immagini del progetto non ancora messi qui.
    //           La zona "sotto" deriva da allTags (unione dei tag di tutte le immagini)
    //           meno i tag correnti: un tag unico rimosso da sopra esce dal vocabolario
    //           e sparisce del tutto (scelta B).
    // ENGLISH: Two-zone panel (3.8.0): applied tags on TOP, tags from OTHER project
    //          images not yet here on the BOTTOM. The bottom derives from allTags
    //          (union of every image's tags) minus current tags: a tag unique to this
    //          image, once removed, leaves the vocabulary and disappears (choice B).
    // ITALIANO: Ordine dei tag scelti: prima le trigger word, poi il resto in ORDINE
    //           ALFABETICO. Vale anche per i tag appena caricati da un .txt (che nel file
    //           potrebbero essere in disordine): a schermo si vedono sempre ordinati.
    // ENGLISH: Chosen-tags order: trigger words first, then the rest ALPHABETICALLY. Applies
    //          even to tags just loaded from a .txt (which may be unordered in the file): on
    //          screen they always appear sorted.
    const orderTags = (tags: string[]): string[] => [
        ...globalTriggers.filter((tag: string) => tags.includes(tag)),
        ...tags.filter((tag: string) => !globalTriggers.includes(tag)).sort((a: string, b: string) => a.localeCompare(b))
    ];
    const appliedTags = orderTags(currentTags).filter((tag: string) => perCercare(tag).includes(filterLc));
    // ITALIANO: "Smile" di un'altra foto non si offre a questa, che ha gia' "smile" (vedi tagCase).
    //           Un Set in minuscolo, fatto una volta: l'elenco del progetto puo' avere migliaia di tag
    //           e si ricalcola a ogni lettera scritta nel filtro.
    // ENGLISH: another photo's "Smile" is not offered to this one, which already has "smile" (see
    //          tagCase). A lowercase Set, built once: the project list can hold thousands of tags and
    //          is recomputed on every letter typed in the filter.
    const giaQui = new Set(currentTags.map((tag: string) => tag.toLowerCase()));
    const availableTags = allTags.filter((tag: string) => !giaQui.has(tag.toLowerCase()) && perCercare(tag).includes(filterLc)).sort((a: string, b: string) => a.localeCompare(b));

    const toggleTag = (tag: string) => {
        if (currentTags.includes(tag)) {
            updateTags(image.id, currentTags.filter((t: string) => t !== tag));
            soundManager.click();
        } else {
            updateTags(image.id, [...currentTags, tag]);
            soundManager.pop();
        }
    };

    // ITALIANO: Renderizza una pillola-tag; `selected` = è già sull'immagine (zona sopra)
    // ENGLISH: Render a tag pill; `selected` = already on the image (top zone)
    const renderTag = (tag: string, key: string, selected: boolean) => {
        const category = getTagCategory(tag);
        const isNsfw = category === 'nsfw';
        const colorClass = selected
            ? `${getActiveCategoryColor(category)} scale-105 font-bold`
            : `${getCategoryColor(category, isDarkMode)} border border-transparent hover:brightness-110 shadow-sm`;
        // ITALIANO: traduzione mostrata al passaggio del mouse (solo se disponibile
        //           nella lingua impostata; per i tag scritti a mano non c'e').
        // ENGLISH: translation shown on hover (only if available in the set language;
        //          hand-typed tags have none).
        const translation = translateTag(tag, lang);
        return (
            <div key={key} className="relative group/tag">
                {/* ITALIANO: title nativo come rete di sicurezza — il tooltip grafico qui sotto puo'
                              essere tagliato dal riquadro scorrevole dei tag; il title no. */}
                {/* ENGLISH: native title as a safety net — the graphical tooltip below can be clipped
                             by the scrollable tag box; the native title is not. */}
                <button onClick={() => toggleTag(tag)} title={translation ? `${tag} — ${translation}` : tag} className={`px-2 py-1 rounded-full text-[11px] leading-tight transition-all flex items-center gap-1 ${colorClass}`}>
                    {isNsfw && <span className={`font-bold text-[9px] px-1 rounded-sm mr-0.5 ${selected ? 'bg-white text-red-500' : 'bg-red-500 text-white'}`}>+18</span>}
                    {tag}
                </button>
                {translation && (
                    <div className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 rounded text-[10px] font-bold whitespace-nowrap opacity-0 invisible group-hover/tag:opacity-100 group-hover/tag:visible transition-all z-50 shadow-lg pointer-events-none ${isDarkMode ? 'bg-gray-700 text-white border border-gray-600' : 'bg-gray-800 text-white'}`}>
                        {translation}
                        <div className={`absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent ${isDarkMode ? 'border-t-gray-700' : 'border-t-gray-800'}`}></div>
                    </div>
                )}
            </div>
        );
    };

    const handleSidebarKeyDown = (e: any) => {
        if (e.key === ',' || e.key === 'Enter') {
            e.preventDefault();
            // ITALIANO: un elenco incollato ("1girl, solo, smile") diventa un tag per voce (vedi splitTagInput).
            // ENGLISH: a pasted list ("1girl, solo, smile") becomes one tag per item (see splitTagInput).
            const nuovi = splitTagInput(filterText).filter(tag => !hasTagIgnoringCase(currentTags, tag));
            if (nuovi.length > 0) {
                updateTags(image.id, [...currentTags, ...nuovi]);
                setFilterText('');
                soundManager.pop();
            // ITALIANO: ci sono gia': la virgola svuota la casella (vedi handleKeyDown in ui.tsx).
            // ENGLISH: already there: the comma empties the box (see handleKeyDown in ui.tsx).
            } else if (e.key === ',') setFilterText('');
        }
    };

    // ITALIANO: prima i tag della foto: di due grafie resta la prima (vedi updateImageTags), e l'elenco del
    //           progetto da solo riscriveva "Red Hair" della foto con "red hair" di un'altra.
    // ENGLISH: the photo's tags first: of two spellings the first one stays (see updateImageTags), and the
    //          project list alone rewrote the photo's "Red Hair" as another photo's "red hair".
    // ITALIANO: la foto li ha gia' tutti: updateTags li avrebbe solo messi in ordine alfabetico, e la foto
    //           risultava da salvare senza nessun tag in piu'.
    // ENGLISH: the photo already has them all: updateTags would only have sorted them alphabetically, and the
    //          photo counted as unsaved with no tag added.
    const handleAddAll = () => {
        if (countNewTagsIgnoringCase(currentTags, allTags) === 0) { if (showNotification) showNotification(t.addAllNothingNew, 'info'); return; }
        updateTags(image.id, [...currentTags, ...allTags]);
        soundManager.chime();
    };
    // ITALIANO: le trigger word che la foto aveva restano, come in "Elimina tutti i tag" di App.tsx.
    //           Prima se ne andavano anche loro mentre il riquadro delle trigger le mostrava attive,
    //           e niente le rimetteva: il .txt salvato dopo usciva senza la parola chiave. Una trigger
    //           si toglie ancora da questa sola foto con un clic sulla sua pillola (toggleTag).
    // ENGLISH: the trigger words the photo had stay, as in App.tsx's "Delete all tags". They used
    //          to go too while the trigger box showed them as active, and nothing put them back:
    //          the .txt saved afterwards came out without the keyword. A trigger can still be
    //          removed from this photo only with a click on its pill (toggleTag).
    const handleRemoveAll = () => { updateTags(image.id, currentTags.filter((tag: string) => hasTagIgnoringCase(globalTriggers, tag))); soundManager.pop(); };

    // ITALIANO: Copia i tag di QUESTA foto (li conserva App), poi li puoi incollare
    //           su un'altra foto. L'incolla li AGGIUNGE senza creare doppioni.
    // ENGLISH: Copy THIS photo's tags (App keeps them), then paste onto another photo.
    //          Paste ADDS them without creating duplicates.
    const handleCopyTags = () => {
        if (!currentTags.length) { if (showNotification) showNotification(t.noTagsToCopy, 'info'); return; }
        if (onCopyTags) onCopyTags(currentTags);
        soundManager.click();
    };
    const handlePasteTags = () => {
        if (!copiedTags || !copiedTags.length) return;
        // ITALIANO: la foto ha gia' tutti i tag copiati (a parte le maiuscole): non si dice "incollati".
        // ENGLISH: the photo already has every copied tag (apart from case): do not say "pasted".
        if (countNewTagsIgnoringCase(currentTags, copiedTags) === 0) { if (showNotification) showNotification(t.tagsPasteNothingNew, 'info'); return; }
        updateTags(image.id, [...new Set([...currentTags, ...copiedTags])]);
        if (showNotification) showNotification(t.tagsPastedNotif, 'success');
        soundManager.pop();
    };

    // ITALIANO: il nome del file in cima alla foto, con l'estensione a parte: si copia solo il nome.
    // ENGLISH: the file name above the photo, with the extension apart: only the name is copied.
    const nomeFile: string = (image.file && image.file.name) || image.name || '';
    const { base: nomeSenzaEstensione, estensione } = dividiNomeFile(nomeFile);
    const avvisoQualita = qualityWarningText(t, image.width, image.height, lang);
    const statoNome = statoPulsanteCopia(riscontroNome, String(image.id));
    const copiaNomeFile = async () => {
        const esito = await copiaNegliAppunti(nomeSenzaEstensione);
        riscontroNomeRef.current?.segna(String(image.id), esito);
        if (esito.ok) soundManager.pop();
        if (showNotification) showNotification(esito.ok ? `${t.fileNameCopied}: ${nomeSenzaEstensione}` : testoMotivoCopia(esito, t), esito.ok ? 'success' : 'error');
    };

    const handleSaveSingleTxt = async () => {
        // ITALIANO: mentre «Salva Modifiche» (o un'esportazione) sta scrivendo non si salva la foto da sola: il
        //           programma arrivava dopo e riscriveva il .txt coi tag del suo clic, oppure ricordava quelli
        //           come contenuto del disco, e un tag tolto dopo restava nel .txt («Nessuna modifica da
        //           salvare»). L'avviso dice di riprovare; i tag restano sulla foto, da salvare. Si riguarda
        //           anche dopo la domanda «Sovrascrivere?», che aspetta.
        // ENGLISH: while "Save Changes" (or an export) is writing, the single photo is not saved: the program
        //          got there later and rewrote the .txt with the tags of its own click, or remembered those as
        //          the disk content, and a tag removed later stayed in the .txt ("No changes to save"). The
        //          notice says to try again; the tags stay on the photo, unsaved. It is checked again after the
        //          "Overwrite?" question, which waits.
        // ITALIANO: la prima volta conta anche un altro salvataggio di questo stesso .txt non ancora finito (un secondo clic,
        //           vedi scrittureSingoleRef in App.tsx); dopo la domanda no: il segno e' di questo.
        // ENGLISH: the first time another save of this very .txt, not finished yet, counts too (a second click, see
        //          scrittureSingoleRef in App.tsx); after the question it does not: the mark is this one's.
        const siScrive = (nome = '') => {
            if (typeof scritturaInCorso !== 'function' || !scritturaInCorso(nome)) return false;
            if (showNotification) showNotification(t.saveWaitForWrite, 'info');
            return true;
        };
        const suoTxt = sidecarTagFileName(image.file.name);
        if (siScrive(suoTxt)) return;
        const orderedTags = orderTags(currentTags);
        const tagString = orderedTags.length > 0 ? orderedTags.join(', ') + ',' : '';
        const fileName = buildTagFileName(image.file.name);
        // ITALIANO: senza tag il .txt e' vuoto, e Kohya si ferma su un .txt vuoto ("caption file is
        //           empty"), non su uno che manca: un .txt vuoto NUOVO non si crea, quello che c'era
        //           si svuota (come chiesto) e il messaggio lo dice.
        // ENGLISH: with no tags the .txt is empty, and Kohya stops on an empty .txt ("caption file
        //          is empty"), not on a missing one: a NEW empty .txt is not created, one that was
        //          there is emptied (as asked) and the message says so.
        const vuoto = tagString === '';
        // ITALIANO: senza tag e senza un .txt sul disco non si scrive niente: il messaggio lo dice
        //           invece di "salvato con successo", che faceva credere a una didascalia inesistente.
        // ENGLISH: with no tags and no .txt on disk nothing is written: the message says so instead
        //          of "saved successfully", which made the user believe in a caption that is not there.
        // ITALIANO: torna quando la foto ricorda i tag scritti: fino ad allora il salvataggio non e' finito.
        // ENGLISH: returns when the photo remembers the tags written: until then the save has not finished.
        const salvato = async (svuotato: boolean, nessunFile = false) => {
            const ricordo = updateOriginalTags(image.id, currentTags);
            soundManager.chime();
            if (showNotification) {
                if (nessunFile) showNotification(t.saveNoTagsNoFile, "info");
                else showNotification(svuotato ? t.successSaveSingle + ' ' + t.saveEmptyCaptionOne : t.successSaveSingle, svuotato ? "info" : "success");
            }
            await ricordo;
        };

        const finita = typeof iniziaScrittura === 'function' ? iniziaScrittura(suoTxt) : () => { };
        try {
            // ITALIANO: il .txt cambiato sul disco dopo l'apertura (un altro programma) non si sostituisce
            //           senza chiedere: con "no" resta com'e' e la foto resta da salvare (vedi
            //           confermaSovrascrittura in App.tsx). Prima lo si riscriveva in silenzio.
            // ENGLISH: a .txt changed on disk after opening (another program) is not replaced without
            //          asking: with "no" it stays as it is and the photo stays unsaved (see
            //          confermaSovrascrittura in App.tsx). It used to be rewritten silently.
            if (typeof confermaSovrascrittura === 'function' && (await confermaSovrascrittura([image])).size > 0) {
                if (showNotification) showNotification(t.saveTxtChangedOne.replace('{names}', () => image.file.name), 'info');
                return;
            }
            if (siScrive()) return;
            if (dirHandle) {
                // ITALIANO: accanto alla foto va il .txt che l'import rilegge e Kohya usa, col nome
                //           non ripulito (vedi sidecarTagFileName); `fileName` resta per il download.
                // ENGLISH: next to the photo goes the .txt the import reads back and Kohya uses, with
                //          the name uncleaned (see sidecarTagFileName); `fileName` stays for the download.
                const nomeTxt = sidecarTagFileName(image.file.name);
                // ITALIANO: la foto cancellata o rinominata da Esplora file non riceve un .txt orfano: errore
                //           (vedi performSave in App.tsx).
                // ENGLISH: a photo deleted or renamed in File Explorer does not get an orphan .txt: error
                //          (see performSave in App.tsx).
                try { await dirHandle.getFileHandle(image.file.name); }
                catch (e: any) { if (e && e.name === 'NotFoundError') throw e; }
                let fileHandle: any = null;
                try { fileHandle = await dirHandle.getFileHandle(nomeTxt); }
                catch (e: any) { if (!e || e.name !== 'NotFoundError') throw e; }
                const giaSulDisco = !!fileHandle;
                if (!giaSulDisco && !vuoto) fileHandle = await dirHandle.getFileHandle(nomeTxt, { create: true });
                if (fileHandle) {
                    let writable: any = null;
                    try {
                        writable = await fileHandle.createWritable();
                        await writable.write(tagString);
                        await writable.close();
                    } catch (errScrittura) {
                        // ITALIANO: il .txt nato adesso e rimasto da 0 byte si toglie, uno che c'era gia' no
                        //           (vedi performSave in App.tsx).
                        // ENGLISH: the .txt just born and left at 0 bytes is removed, one already there is not
                        //          (see performSave in App.tsx).
                        if (writable) { try { await writable.abort(); } catch (_) { } }
                        if (!giaSulDisco) {
                            try { if ((await fileHandle.getFile()).size === 0) await fileHandle.remove(); } catch (_) { }
                        }
                        throw errScrittura;
                    }
                }
                await salvato(vuoto && !!fileHandle, vuoto && !fileHandle);
                return;
            }
            // ITALIANO: foto senza cartella (caricata con "Carica immagini"): in Electron scrivo il
            //           .txt SUL POSTO accanto all'immagine vera, con esito REALE. Prima anche qui si
            //           passava dal download del browser e si diceva "salvato" senza sapere se il file
            //           fosse stato scritto: stesso rischio del salvataggio in blocco (gia' corretto in
            //           App.performSave), che qui era rimasto.
            // ENGLISH: folder-less photo (loaded via "Load images"): in Electron write the .txt IN
            //          PLACE next to the real image, with a REAL outcome. This path also used to go
            //          through a browser download and claim "saved" without knowing whether the file
            //          was written: same risk as the bulk save (already fixed in App.performSave) that
            //          was still present here.
            const api = (window as any).electronAPI;
            if (api && typeof api.getPathForFile === 'function' && typeof api.writeSidecarTags === 'function') {
                const imagePath = api.getPathForFile(image.file) || '';
                const res = await api.writeSidecarTags([{ imagePath, content: tagString }]);
                if (res && Array.isArray(res.results) && res.results[0]) {
                    // ITALIANO: il processo principale non crea un .txt vuoto nuovo, ma svuota quello che
                    //           c'e' (anche gia' vuoto): decide `written`, cioe' quello che e' successo sul
                    //           disco, non i tag letti all'import. Senza `written` (risposta vecchia) vale
                    //           la regola di prima.
                    // ENGLISH: the main process does not create a new empty .txt, but empties the one that
                    //          is there (even one already empty): `written` decides, i.e. what happened on
                    //          disk, not the tags read at import. Without `written` (old answer) the earlier
                    //          rule applies.
                    const scritto = typeof res.written === 'number' ? res.written > 0 : (image.originalTags || []).length > 0;
                    await salvato(vuoto && scritto, vuoto && !scritto);
                } else if (showNotification) {
                    showNotification(t.errorSaveGen || t.dirError, 'error');
                }
                return;
            }
            // ITALIANO: vero ripiego BROWSER: il download e' un'ESPORTAZIONE, non un salvataggio
            //           verificato. NON segno la foto come salvata (resta "modificata"): cosi' non si
            //           perde la modifica se il download viene annullato.
            // ENGLISH: true BROWSER fallback: the download is an EXPORT, not a verified save. I do NOT
            //          mark the photo as saved (it stays "modified"), so the edit is not lost if the
            //          download is cancelled.
            const blob = new Blob([tagString], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            try {
                const a = document.createElement('a');
                a.href = url; a.download = fileName;
                document.body.appendChild(a); a.click(); document.body.removeChild(a);
            } finally { URL.revokeObjectURL(url); }
            soundManager.chime();
            // ITALIANO: un solo file: la frase al singolare (prima "Download multiplo avviato").
            // ENGLISH: a single file: the singular sentence (it used to say "Multiple download started").
            if (showNotification) showNotification(t.saveDownloadedOne, "info");
        } catch (err) {
            // ITALIANO: prima qui non veniva mostrato NULLA: se la cartella era stata spostata,
            //           il disco era pieno o il file era bloccato, il salvataggio falliva in
            //           silenzio ed era indistinguibile da uno riuscito. Con decine di foto si
            //           andava avanti convinti di aver salvato. Ora l'errore si vede.
            // ENGLISH: nothing at all used to be shown here: if the folder had moved, the disk was
            //          full or the file was locked, the save failed silently and looked exactly
            //          like a successful one. With dozens of photos you would move on believing it
            //          had been saved. The error is now visible.
            console.error('Errore salvataggio singolo', err);
            if (showNotification) showNotification(t.errorSaveGen || t.dirError, 'error');
        } finally {
            finita();
        }
    };

    const handleAITagClick = async () => {
        if (!onAITagSingle || aiBusy) return;
        await onAITagSingle(image.id);
    };

    const animClass = slideDirection === 'left' ? 'anim-slide-right' : 'anim-slide-left';

    return (
        <div className={`fixed inset-0 z-[100] flex ${isDarkMode ? 'bg-black/95' : 'bg-gray-50/98'} backdrop-blur-sm p-4 md:p-6 animate-in fade-in`} {...chiusuraSfondo} onClickCapture={ignoraClicDiApertura}>
            {/* ITALIANO: Nessun tetto di larghezza: la finestra riempie tutto lo schermo anche
                          su monitor larghi (prima si fermava a 1920px lasciando fasce vuote).
                ENGLISH: No width cap: the window fills the whole screen even on wide monitors
                         (it used to stop at 1920px, leaving empty bands). */}
            <div className="w-full h-full mx-auto flex gap-4 lg:gap-6 relative" onClick={e => e.stopPropagation()}>
                <div className="flex-1 flex flex-col items-center gap-6 h-full min-w-0 relative">
                    {/* ITALIANO: la fila in cima e' larga quanto la foto: pulsanti e contatore a sinistra, il nome
                                  del file centrato nello spazio che resta (si accorcia se non ci sta). Con
                                  l'avviso giallo a destra la fila gli lascia il posto (pr-14). */}
                    {/* ENGLISH: the top row is as wide as the photo: buttons and counter on the left, the file
                                 name centred in the space left (shortened if it does not fit). With the yellow
                                 warning on the right the row leaves room for it (pr-14). */}
                    <div className={`absolute top-0 left-0 right-0 flex gap-2 z-[110] ${avvisoQualita !== null ? 'pr-14' : ''}`}>
                        <button className={`shrink-0 p-2.5 ${isDarkMode ? 'bg-gray-800/60 hover:bg-red-500 text-white border-gray-700/50' : 'bg-white hover:bg-red-500 text-gray-800 hover:text-white border-gray-200'} rounded-full transition-all border shadow-md`} onClick={() => { fermaClicDiSeguito(); onClose(); }} title={t.close}><X size={24} /></button>
                        {onMoveToTrash && (
                            <button className={`shrink-0 p-2.5 ${isDarkMode ? 'bg-gray-800/60 hover:bg-red-500 text-white border-gray-700/50' : 'bg-white hover:bg-red-500 text-gray-800 hover:text-white border-gray-200'} rounded-full transition-all border shadow-md`} onClick={(e) => { e.stopPropagation(); onMoveToTrash(image.id); }} title={t.moveToTrash}><Trash2 size={24} /></button>
                        )}
                        {/* ITALIANO: Contatore posizione foto (es. "3 / 120") */}
                        {/* ENGLISH: Photo position counter (e.g. "3 / 120") */}
                        {imageCount > 0 && imageIndex >= 0 && (
                            <div className={`shrink-0 whitespace-nowrap px-3 h-[42px] flex items-center rounded-full border shadow-md text-sm font-bold tabular-nums ${isDarkMode ? 'bg-gray-800/60 text-gray-200 border-gray-700/50' : 'bg-white text-gray-700 border-gray-200'}`}>
                                {imageIndex + 1} / {imageCount}
                            </div>
                        )}
                        {/* ITALIANO: il nome del file, con il pulsante che lo copia senza estensione; l'estensione
                                      sta in un riquadrino suo. Il nome intero si legge passandoci sopra. */}
                        {/* ENGLISH: the file name, with the button copying it without the extension; the extension
                                     sits in a small box of its own. The whole name shows on hover. */}
                        {nomeFile && (
                            <div className="flex-1 min-w-0 flex items-center justify-center gap-2">
                                <div className={`min-w-0 h-[42px] flex items-center gap-2 pl-4 pr-1.5 rounded-full border shadow-md text-sm font-bold ${isDarkMode ? 'bg-gray-800/60 text-gray-200 border-gray-700/50' : 'bg-white text-gray-700 border-gray-200'}`}>
                                    <span className="truncate select-text" title={nomeFile}>{nomeSenzaEstensione}</span>
                                    <button onClick={(e) => { e.stopPropagation(); copiaNomeFile(); }} title={t.copyFileName} aria-label={t.copyFileName} className={`shrink-0 p-1.5 rounded-full border transition-all ${isDarkMode ? 'bg-gray-700/60 hover:bg-indigo-600 text-gray-200 hover:text-white border-gray-600/50' : 'bg-gray-100 hover:bg-indigo-600 text-gray-700 hover:text-white border-gray-200'}${statoNome.classi}`}>
                                        {statoNome.aspetto === 'riuscita' ? <Check size={15} /> : statoNome.aspetto === 'fallita' ? <AlertTriangle size={15} /> : <Copy size={15} />}
                                    </button>
                                </div>
                                {estensione && (
                                    <span className={`shrink-0 px-2 py-1 rounded-md border text-xs font-bold ${isDarkMode ? 'bg-gray-800/60 text-gray-400 border-gray-700/50' : 'bg-white text-gray-500 border-gray-200'}`}>{estensione}</span>
                                )}
                            </div>
                        )}
                    </div>
                    <div className="absolute top-0 right-0 flex gap-2 z-[110]">
                        {/* ITALIANO: foto piccola, o che il programma non sa mostrare (0x0): vedi qualityWarningText. */}
                        {/* ENGLISH: a small photo, or one the program cannot display (0x0): see qualityWarningText. */}
                        {avvisoQualita !== null && (
                            <div className="relative group/alert">
                                <div className="p-2.5 bg-yellow-500 text-white rounded-full transition-all border border-yellow-600 shadow-md flex items-center justify-center cursor-help">
                                    <AlertTriangle size={24} strokeWidth={2.5} />
                                </div>
                                <div className="absolute right-0 top-full mt-2 w-64 p-2.5 bg-gray-900 text-white text-xs rounded-lg shadow-xl opacity-0 invisible group-hover/alert:opacity-100 group-hover/alert:visible transition-all duration-200 pointer-events-none whitespace-pre-line border border-gray-700">
                                    {avvisoQualita}
                                </div>
                            </div>
                        )}
                    </div>
                    <div className={`relative w-full flex-1 rounded-xl mt-14 overflow-hidden shadow-2xl flex items-center justify-center border ${isDarkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200'}`}>
                        {hasPrev && <button onClick={(e) => { e.stopPropagation(); onPrev(); }} className={`absolute left-4 top-1/2 -translate-y-1/2 p-3 ${isDarkMode ? 'bg-black/40 hover:bg-indigo-600 text-white border-white/10' : 'bg-white/60 hover:bg-indigo-600 text-gray-800 hover:text-white border-gray-200'} rounded-full backdrop-blur-md z-[110] border transition-all shadow-lg`}><ChevronLeft size={32} /></button>}
                        {hasNext && <button onClick={(e) => { e.stopPropagation(); onNext(); }} className={`absolute right-4 top-1/2 -translate-y-1/2 p-3 ${isDarkMode ? 'bg-black/40 hover:bg-indigo-600 text-white border-white/10' : 'bg-white/60 hover:bg-indigo-600 text-gray-800 hover:text-white border-gray-200'} rounded-full backdrop-blur-md z-[110] border transition-all shadow-lg`}><ChevronRight size={32} /></button>}
                        <div key={image.id} className={`w-full h-full relative ${animClass} ${zoomLevel > 0 ? 'cursor-zoom-out' : 'cursor-zoom-in'}`} onClick={(e) => {
                            const nextZoom = (zoomLevel + 1) % 3;
                            if (nextZoom !== 0) {
                                const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
                                setZoomOrigin(`${((e.clientX - left) / width) * 100}% ${((e.clientY - top) / height) * 100}%`);
                            } else setZoomOrigin('center');
                            setZoomLevel(nextZoom);
                        }} onMouseMove={(e) => {
                            if (zoomLevel > 0) {
                                const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
                                setZoomOrigin(`${((e.clientX - left) / width) * 100}% ${((e.clientY - top) / height) * 100}%`);
                            }
                        }}>
                            {/* ITALIANO: se l'immagine HD da' errore la rotella lascia il posto alla frase "non si puo' mostrare". */}
                            {/* ENGLISH: if the HD image fails the spinner gives way to the "cannot display" sentence. */}
                            {!isHighResLoaded && <div className="absolute inset-0 flex flex-col items-center justify-center z-10"><div className="absolute inset-0 bg-cover bg-center filter blur-lg opacity-40 scale-110" style={{ backgroundImage: `url(${image.thumb})` }} /><div className={`relative ${isDarkMode ? 'bg-black/60 border-white/10' : 'bg-white/60 border-gray-200'} p-4 rounded-2xl backdrop-blur-md text-center border shadow-xl`}>{highResUrl && hdErroreUrl === highResUrl ? <span className={`${isDarkMode ? 'text-white' : 'text-gray-800'} block max-w-xs text-sm font-semibold`}>{hdNonSiLegge ? t.aiPhotoUnreadable : t.imageUnreadable}</span> : <><div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto"></div><span className={`${isDarkMode ? 'text-white' : 'text-gray-800'} mt-3 block text-sm font-semibold tracking-wider`}>{t.loadingHD}</span></>}</div></div>}
                            <div className="w-full h-full" style={{ backgroundImage: `url(${highResUrl})`, backgroundPosition: zoomOrigin, backgroundSize: zoomLevel === 2 ? '350%' : zoomLevel === 1 ? '200%' : 'contain', backgroundRepeat: 'no-repeat', transition: 'background-size 0.3s', opacity: isHighResLoaded ? 1 : 0 }} />
                            {highResUrl && <img src={highResUrl} onLoad={() => setIsHighResLoaded(true)} onError={() => erroreHd(highResUrl, image.file)} className="hidden" alt="HD" /> }
                        </div>
                    </div>
                </div>
                {/* ITALIANO: la colonna dei tag c'e' a ogni larghezza, piu' stretta sotto i 1024 px.
                              Era "hidden lg:flex": con la finestra a meta' schermo spariva, e con
                              lei i tag della foto, "Genera tag con AI" e "Salva file .txt".
                    ENGLISH: the tag column is there at every width, narrower below 1024 px. It was
                             "hidden lg:flex": with the window at half the screen it vanished, and
                             with it the photo's tags, "Generate tags with AI" and "Save .txt file". */}
                <div className={`flex flex-col w-64 lg:w-80 ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} rounded-2xl shadow-xl border shrink-0 h-full overflow-hidden`}>
                            <div className={`p-4 border-b ${isDarkMode ? 'border-gray-700 bg-gray-900' : 'border-gray-200 bg-gray-50'} text-center shrink-0`}>
                                <h3 className={`text-sm font-bold ${isDarkMode ? 'text-gray-200' : 'text-gray-800'} flex items-center justify-center gap-2`}><LayoutDashboard size={16} className="text-indigo-500" /> {t.tagsAlreadyInserted}</h3>
                                <p className={`text-[10px] ${isDarkMode ? 'text-gray-400' : 'text-gray-500'} mt-1 uppercase tracking-wide`}>{t.clickPillsToAdd}</p>
                            </div>

                            <div className={`px-4 py-3 border-b ${isDarkMode ? 'border-gray-700 bg-gray-800' : 'border-gray-200 bg-white'} shrink-0 flex flex-col gap-3 shadow-sm z-10`}>
                                {aiEnabled && (
                                    <button
                                        onClick={handleAITagClick}
                                        disabled={aiBusy}
                                        className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-bold transition-all ${aiBusy ? (isDarkMode ? 'bg-gray-800 text-gray-500 cursor-not-allowed' : 'bg-gray-100 text-gray-400 cursor-not-allowed') : 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white shadow-md active:scale-95'}`}
                                    >
                                        {aiBusy ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
                                        {aiBusy
                                            ? (t.aiTaggingInProgress || 'Tagging…')
                                            : (t.aiAutoTagSingle || 'Generate tags with AI')}
                                    </button>
                                )}
                                <div className="flex items-center justify-between px-1">
                                    <span className={`text-xs font-semibold ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>{t.showOnlyAdded}</span>
                                    <AppleToggle checked={showOnlyAdded} onChange={setShowOnlyAdded} iconOn={<span />} iconOff={<span />} colorClass="bg-indigo-500" />
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={handleAddAll} className={`flex-1 py-1.5 ${isDarkMode ? 'bg-indigo-900/30 border-indigo-800/50 text-indigo-400 hover:bg-indigo-900/50' : 'bg-indigo-50 border-indigo-100 text-indigo-600 hover:bg-indigo-100'} rounded-lg text-xs font-bold transition-colors border`}>
                                        {t.addAllTags}
                                    </button>
                                    <button onClick={handleRemoveAll} className={`flex-1 py-1.5 ${isDarkMode ? 'bg-red-900/30 border-red-800/50 text-red-400 hover:bg-red-900/50' : 'bg-red-50 border-red-100 text-red-600 hover:bg-red-100'} rounded-lg text-xs font-bold transition-colors border`}>
                                        {t.removeAllTags}
                                    </button>
                                </div>
                                {/* ITALIANO: Copia i tag di questa foto / Incolla quelli copiati (li aggiunge) */}
                                {/* ENGLISH: Copy this photo's tags / Paste copied ones (adds them) */}
                                <div className="flex gap-2">
                                    <button onClick={handleCopyTags} title={t.copyTags} className={`flex-1 py-1.5 flex items-center justify-center gap-1.5 ${isDarkMode ? 'bg-gray-700/60 border-gray-600 text-gray-200 hover:bg-gray-700' : 'bg-gray-100 border-gray-200 text-gray-700 hover:bg-gray-200'} rounded-lg text-xs font-bold transition-colors border`}>
                                        <Copy size={13} /> {t.copyTags}
                                    </button>
                                    <button onClick={handlePasteTags} disabled={!copiedTags || copiedTags.length === 0} title={t.pasteTags} className={`flex-1 py-1.5 flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors border ${(!copiedTags || copiedTags.length === 0) ? (isDarkMode ? 'bg-gray-800/40 border-gray-700/50 text-gray-600 cursor-not-allowed' : 'bg-gray-50 border-gray-100 text-gray-300 cursor-not-allowed') : (isDarkMode ? 'bg-emerald-900/30 border-emerald-800/50 text-emerald-400 hover:bg-emerald-900/50' : 'bg-emerald-50 border-emerald-100 text-emerald-600 hover:bg-emerald-100')}`}>
                                        <ClipboardPaste size={13} /> {t.pasteTags}{copiedTags && copiedTags.length > 0 ? ` (${copiedTags.length})` : ''}
                                    </button>
                                </div>
                                <input type="text" value={filterText} onChange={e => setFilterText(e.target.value)} onKeyDown={handleSidebarKeyDown} onPaste={incollaElencoTag} onDrop={rilasciaElencoTag} placeholder={t.searchOrAdd} className={`w-full mt-1 ${isDarkMode ? 'bg-gray-800 border-gray-600 text-gray-200' : 'bg-white border-gray-300 text-gray-800'} border rounded-lg px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500`} />

                                <button
                                    onClick={() => setIsTagSuggestionsOpen(!isTagSuggestionsOpen)}
                                    className={`w-full flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-colors border ${isDarkMode ? 'bg-cyan-900/30 border-cyan-800/50 text-cyan-400 hover:bg-cyan-900/50' : 'bg-cyan-50 border-cyan-100 text-cyan-600 hover:bg-cyan-100'}`}
                                >
                                    <Tags size={14} />
                                    {t.suggestedTags || 'Tag Suggeriti'}
                                </button>
                            </div>

                            <div className={`flex-1 overflow-y-auto lightbox-scroll relative ${isDarkMode ? 'bg-gray-800' : 'bg-white'}`}>
                                {allTags.length === 0 && appliedTags.length === 0 ? (
                                    <p className="text-sm text-gray-500 w-full text-center mt-4 italic px-3">{t.noTagsInProject}</p>
                                ) : (
                                    <>
                                        {/* ITALIANO: Zona SOPRA — i tag già presenti su questa immagine (clic = rimuovi) */}
                                        {/* ENGLISH: TOP zone — tags already on this image (click = remove) */}
                                        <div className="px-3 pt-3 pb-2">
                                            <div className={`flex items-center gap-1.5 mb-2 text-[10px] font-bold uppercase tracking-wide ${isDarkMode ? 'text-indigo-400' : 'text-indigo-600'}`}>
                                                <Tag size={12} /> {t.lbAppliedTitle || 'On this image'} <span className="opacity-60">({filterLc ? `${appliedTags.length} / ${currentTags.length}` : appliedTags.length})</span>
                                            </div>
                                            <div className="flex flex-wrap content-start gap-3.5">
                                                {/* ITALIANO: i tag ci sono ma li nasconde il filtro: non e' una foto senza tag */}
                                                {/* ENGLISH: the tags are there but hidden by the filter: not a photo without tags */}
                                                {appliedTags.length === 0
                                                    ? <p className="text-xs text-gray-500 italic w-full">{currentTags.length > 0 ? t.noTagsFound : (t.lbNoApplied || 'No tags on this image yet')}</p>
                                                    : appliedTags.map((tag: string) => renderTag(tag, `applied-${tag}`, true))}
                                            </div>
                                        </div>
                                        {/* ITALIANO: Zona SOTTO — tag delle ALTRE immagini non su questa (clic = aggiungi). Nascosta con "mostra solo aggiunti". */}
                                        {/* ENGLISH: BOTTOM zone — tags from OTHER images not on this one (click = add). Hidden by "show only added". */}
                                        {!showOnlyAdded && (
                                            <div className={`px-3 pt-3 pb-3 border-t ${isDarkMode ? 'border-gray-700/70' : 'border-gray-200'}`}>
                                                <div className={`flex items-center gap-1.5 mb-2 text-[10px] font-bold uppercase tracking-wide ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                                                    <Tags size={12} /> {t.lbAvailableTitle || 'Other tags in the project'} <span className="opacity-60">({availableTags.length})</span>
                                                </div>
                                                <div className="flex flex-wrap content-start gap-3.5">
                                                    {availableTags.length === 0
                                                        ? (filterLc ? <p className="text-xs text-gray-500 italic w-full">{t.noTagsFound}</p> : null)
                                                        : availableTags.map((tag: string) => renderTag(tag, `avail-${tag}`, false))}
                                                </div>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>

                            <div className={`p-4 border-t ${isDarkMode ? 'border-gray-700 bg-gray-900' : 'border-gray-200 bg-gray-50'} shrink-0`}>
                                <button onClick={handleSaveSingleTxt} className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-lg shadow-md font-semibold transition-all active:scale-95 text-sm"><Save size={16} /> {t.saveSingleTxt}</button>
                            </div>
                </div>
                <TagSuggestionsPanel
                    isOpen={isTagSuggestionsOpen}
                    onClose={() => setIsTagSuggestionsOpen(false)}
                    onTagClick={(tag) => {
                        // ITALIANO: I tag suggeriti NON vanno più direttamente sull'immagine: finiscono
                        //           tra gli "Altri tag del progetto" (zona sotto). Poi l'utente li applica
                        //           cliccandoli lì, immagine per immagine.
                        // ENGLISH: Suggested tags no longer go straight onto the image: they land in the
                        //          "other project tags" bottom zone. The user then applies them from there,
                        //          one image at a time.
                        if (addProjectTag) addProjectTag(tag);
                        soundManager.pop();
                    }}
                    lang={lang}
                    isDarkMode={isDarkMode}
                    t={t}
                    isLightbox={true}
                    selectedTags={allTags}
                />
            </div>
        </div>
    );
};

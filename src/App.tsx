/******************************************************************************
*******************************************************************************
**                                                                            **
**  ITALIANO: COMPONENTE PRINCIPALE DELL'APP                                  **
**  Questo è il cuore del programma. Gestisce il caricamento delle immagini,  **
**  la lista dei tag e l'aspetto generale della finestra principale.          **
**                                                                            **
**  ENGLISH: MAIN APPLICATION COMPONENT                                       **
**  This is the heart of the program. It handles image loading,               **
**  the tag list, and the overall appearance of the main window.              **
**                                                                            **
*******************************************************************************
*******************************************************************************/
import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, useDeferredValue } from 'react';
import { Folder, Trash, Trash2, RefreshCw, Tag, Tags, Save, SaveAll, ImageIcon, Settings, Volume2, VolumeX, Globe, LayoutGrid, Grid3X3, ZoomOut, ZoomIn, X, Check, ArrowDownUp, Sun, Moon, PieChart, BarChart3, AlertTriangle, Sparkles, Loader2, Wand2, KeyRound, BookOpen, ChevronUp, ChevronDown, ExternalLink, Download, Upload, Copy, ClipboardPaste, Search, Ungroup, Undo2, Plug, Eye, EyeOff } from 'lucide-react';
import { aggiungiModificaAi, eseguiStrumentoMcp, fotoPerMcp, modificaAiRimasta } from './utils/mcpBridge';
import type { ModificaAi, RispostaMcp } from './utils/mcpBridge';
import { creaFineLavoroMcp } from './utils/mcpFineLavoro';
import { oraContatto } from './utils/oraContatto';
import { creaEstensioneClaude, NOME_FILE_ESTENSIONE, improntaPonte, ponteDaAggiornare } from './utils/claudeExtension';
import { scriviFileScelto } from './utils/scriviFileScelto';
import { unSelettoreAllaVolta } from './utils/selettoreFile';
import { copiaNegliAppunti, creaRiscontroCopia, statoPulsanteCopia, testoMotivoCopia, type EsitoCopia, type RiscontroCopia } from './utils/riscontroCopia';
import type { McpStatus, McpRichiesta } from './electron';
import { getTagCategory, getCategoryColor, getActiveCategoryColor } from './utils/tagCategorization';
import { getGeminiTags, verifyGeminiApiKey, GEMINI_MODELS, normalizeModelId, getModelTier, classifyGeminiError, aggiornaModelloAutomatico, elencaModelliRemoti, confrontaVersioni, versioneDi, provaTuttiIModelli, ultimeGenerazioni } from './services/geminiService';
import type { ModelloChiave, StatoModello } from './services/geminiService';
import { getSecret, setSecret, deleteSecret } from './utils/secureStorage';
import {
    PieChart as RechartsPieChart,
    Pie,
    Cell,
    Tooltip,
    ResponsiveContainer,
    BarChart as RechartsBarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid
} from 'recharts';
import { translations, type Strings } from './constants';
import { soundManager } from './utils/soundManager';
import { generateThumbnail } from './utils/imageUtils';
import { AppleToggle, TagInput, Toast, CustomConfirmDialog, SaveBeforeCloseDialog, ImportSummaryDialog, UpdateDialog, ExportChoiceDialog } from './components/ui';
import { Lightbox } from './components/Lightbox';
import { TagSuggestionsPanel } from './components/TagSuggestionsPanel';
import { sanitizeFileName, buildTagFileName, sidecarTagFileName } from './utils/pathUtils';
import { makeFolderKeyer, cartellaImmagine, cartellaTesto, fileDaSidecar, leggiTestoSidecar, parseSidecarText, tagDiImport, tagDopoEditor, pulisciTagProgetto, txtNonLettoInVigore, txtCambiatoSulDisco, testoTxtSulDisco } from './utils/sidecarTags';
import { BACKUP_KEY_SEP, folderSignature, backupDellImport, recuperoDellImport, tagDaRipristinare, recuperataConLeTrigger, ripresiSuFotoAperta, voceInSospeso, senzaSorgenteDellImport, type FotoChiusa } from './utils/tagBackup';
import { modificheNonSalvate, fotoDaSalvare, scriviBackupSubito, backupDopoChiusura } from './utils/closeGuard';
import { isLetterShortcut, isTextEditingWithText } from './utils/shortcuts';
import { qualityWarningText } from './utils/imageQuality';
import { useChiusuraSfondo, useIgnoraClicDiApertura, fermaClicDiSeguito } from './utils/backdropClose';
import { avvisoImport } from './utils/importNotice';
import { purgeIdsFromHistory, addPhotosToHistory, withLiveOriginalTags, nearestDifferentStep, segnaTagDelleTrigger, segnaPassoNuovo, portaSegno, conRiquadroTrigger, triggerTolteNeiPassi, usciteConLaTrigger, fotoNeiPassi, seguiTxtNeiPassi, type TxtSeguito } from './utils/historyUtils';
import { hasTagIgnoringCase, uniqueTagsIgnoringCase, countNewTagsIgnoringCase, hasTagsBeyondTriggers, splitTagInput, incollaElencoTag, rilasciaElencoTag, perCercare } from './utils/tagCase';
import { scriviZip, ERRORE_LETTURA_ZIP, type VoceZip } from './utils/zipWriter';
import { scanDirectoryHandle, fileDiMac } from './utils/folderScan';
import { eFileImmagine } from './utils/imageFile';
import { fileDiAdesso } from './utils/freshFile';
import { fotoGiaAperte } from './utils/alreadyOpen';
import { bulkPanelDaRidurre } from './utils/bulkPanel';
import { flagUri, flagUriForLang } from './utils/flags';
import { translateTag, translateCategory } from './utils/tagTranslation';
import { TagFileEditor } from './components/TagFileEditor';
import { archivioConCopiaSuFile } from './utils/backupFile';

// ITALIANO: in tutto App.tsx "localStorage" e' questo involucro: passa tutto al localStorage vero, e il
//           backup anti-crash va anche in un file scritto subito dal processo principale (vedi
//           backupFile.ts): Chromium scrive il localStorage sul disco qualche secondo dopo, e un'uscita
//           brusca perdeva l'ultima modifica.
// ENGLISH: throughout App.tsx "localStorage" is this wrapper: everything goes to the real localStorage,
//          and the crash backup also goes to a file written at once by the main process (see
//          backupFile.ts): Chromium writes localStorage to disk a few seconds later, and a sudden exit
//          lost the last edit.
const localStorage = archivioConCopiaSuFile(() => window.localStorage, (window as any).electronAPI);

// ITALIANO: Profilo GitHub dell'autore, aperto dal copyright della schermata di avvio.
// ENGLISH: The author's GitHub profile, opened from the splash screen's copyright line.
const GITHUB_PROFILE = 'https://github.com/xXIlRizzoXx';

// ITALIANO: Lingue dell'interfaccia — usate sia dal selettore nelle impostazioni
//           sia dalla schermata di scelta lingua al primo avvio.
// ENGLISH: UI languages — used by both the settings selector and the first-run picker.
const APP_LANGUAGES = [
    { code: 'it', label: 'Italiano', flag: 'it' },
    { code: 'en', label: 'English', flag: 'gb' },
    { code: 'fr', label: 'Français', flag: 'fr' },
    { code: 'es', label: 'Español', flag: 'es' },
    { code: 'de', label: 'Deutsch', flag: 'de' },
    { code: 'zh', label: '中文 (简体)', flag: 'cn' },
    { code: 'ja', label: '日本語', flag: 'jp' },
    { code: 'pt', label: 'Português', flag: 'br' },
    { code: 'ru', label: 'Русский', flag: 'ru' },
];
const LANG_CODES = APP_LANGUAGES.map(l => l.code);

// ITALIANO: i gruppi della tendina dei modelli dopo "Prova i modelli recenti", nell'ordine in cui
//           si mostrano. `spento` = si vedono ma non si possono scegliere.
// ENGLISH: the model dropdown's groups after "Test recent models", in display order. `spento` =
//          shown but not selectable.
// ITALIANO: le sezioni delle Impostazioni che hanno un tasto "?" con la spiegazione.
// ENGLISH: the Settings sections that have a "?" button with the explanation.
type AiutoImpostazioni = 'aggiornamenti' | 'ai' | 'modello' | 'tagga' | 'mcp' | 'claudeDesktop';

const GRUPPI_MODELLI: ReadonlyArray<{
    stato: StatoModello | 'daProvare';
    etichetta: 'aiGroupUsable' | 'aiGroupRetry' | 'aiGroupUntested' | 'aiGroupPaid' | 'aiGroupNoAccess' | 'aiGroupNotSuitable';
    spento: boolean;
}> = [
    { stato: 'utilizzabile', etichetta: 'aiGroupUsable', spento: false },
    { stato: 'occupato', etichetta: 'aiGroupRetry', spento: false },
    { stato: 'daProvare', etichetta: 'aiGroupUntested', spento: false },
    { stato: 'aPagamento', etichetta: 'aiGroupPaid', spento: false },
    { stato: 'senzaAccesso', etichetta: 'aiGroupNoAccess', spento: true },
    { stato: 'nonAdatto', etichetta: 'aiGroupNotSuitable', spento: true },
];

// ITALIANO: Lingua iniziale: quella già scelta, altrimenti quella del sistema operativo,
//           altrimenti inglese (così un PC tedesco parte in tedesco).
// ENGLISH: Initial language: the saved choice, else the OS language, else English.
const detectInitialLang = (): string => {
    try {
        const saved = localStorage.getItem('lang');
        if (saved && LANG_CODES.includes(saved)) return saved;
    } catch (_) { /* ignore */ }
    try {
        const sys = (navigator.language || '').slice(0, 2).toLowerCase();
        if (LANG_CODES.includes(sys)) return sys;
    } catch (_) { /* ignore */ }
    return 'en';
};

// ITALIANO: IDENTIFICATIVO INTERNO di ogni foto importata. Prima era
//   `Math.random().toString(36).substring(7)`: una stringa di 4-6 caratteri che su un import da
//   3000 foto dava due id uguali circa una volta su 160. Due foto con lo stesso id diventano
//   gemelle: `updateImageTags` riscrive TUTTE le foto che portano quell'id, quindi un tag messo
//   su una finiva anche sull'altra e al salvataggio il .txt della seconda veniva sovrascritto —
//   in silenzio, senza nessun avviso, in un programma che serve a preparare dataset.
//   `crypto.randomUUID()` non puo' ripetersi ed e' sempre disponibile: nell'app la pagina sta su
//   file://, che Chromium considera contesto sicuro, e in sviluppo su http://localhost.
//   Il ripiego col contatore copre solo il caso limite di un contesto non sicuro, dove
//   `randomUUID` non esiste: meglio un id buono che un import che si pianta.
// ENGLISH: INTERNAL ID of every imported photo. It used to be
//   `Math.random().toString(36).substring(7)`: a 4-6 char string that produced a duplicate roughly
//   once every 160 imports of 3000 photos. Two photos sharing an id become twins: `updateImageTags`
//   rewrites EVERY photo carrying that id, so a tag typed on one landed on the other as well and
//   the save then overwrote the second photo's .txt — silently, with no warning, in a tool whose
//   whole job is preparing datasets. `crypto.randomUUID()` cannot repeat and is always there: the
//   app's page is served from file://, which Chromium treats as a secure context, and dev runs on
//   http://localhost. The counter fallback only covers the edge case of a non-secure context, where
//   `randomUUID` is missing: a good id beats an import that throws.
let contatoreIdFoto = 0;
const nuovoIdFoto = (): string => {
    try {
        return crypto.randomUUID();
    } catch (_) {
        return `img-${Date.now().toString(36)}-${(++contatoreIdFoto).toString(36)}`;
    }
};

// ITALIANO: Chiave del BACKUP anti-crash: cartella + nome del file. Deve restare identica fra
//           una sessione e l'altra (il backup si rilegge dopo un riavvio), quindi NON puo' usare
//           i numeri progressivi di makeFolderKeyer, che dipendono dall'ordine di scansione.
//           Uso il NOME della cartella (o il percorso, quando c'e'). Col solo nome del file, due
//           foto omonime in sottocartelle diverse (10_viso\img.png e 20_corpo\img.png, la tipica
//           struttura LoRA) si sovrascrivevano a vicenda nel backup: dopo un crash i tag di una
//           venivano ripristinati sull'ALTRA e al primo salvataggio finivano nel .txt sbagliato.
// ENGLISH: Crash-backup key: folder + file name. It must stay identical across sessions (the
//          backup is re-read after a restart), so it canNOT use makeFolderKeyer's running numbers,
//          which depend on scan order. I use the folder NAME (or the path, when available). With
//          the file name alone, two same-named photos in different subfolders (10_face\img.png and
//          20_body\img.png, the typical LoRA layout) overwrote each other in the backup: after a
//          crash one photo's tags were restored onto the OTHER and the first save wrote them into
//          the wrong .txt.
// ITALIANO: `relPathOf` (quando c'e') porta il percorso RELATIVO completo della sottocartella,
//           es. "anna_bea/char_anna/10_face". Serve perche' l'handle di una cartella espone solo
//           il nome FOGLIA: con quello, char_anna\10_face e char_bea\10_face davano la stessa
//           etichetta e due foto omonime tornavano a condividere la chiave di backup, cioe' il
//           difetto che si voleva chiudere, spostato di un livello di annidamento.
// ENGLISH: `relPathOf` (when present) carries the full RELATIVE subfolder path, e.g.
//          "anna_bea/char_anna/10_face". Needed because a directory handle only exposes its LEAF
//          name: with that, char_anna\10_face and char_bea\10_face produced the same label and two
//          same-named photos shared a backup key again — the very defect this was meant to close,
//          just moved one nesting level deeper.
const makeBackupKeyer = (folderOf: Map<any, any> | null | undefined, relPathOf?: Map<any, string> | null) => {
    return (file: any): string => {
        const rel = relPathOf ? relPathOf.get(file) : undefined;
        if (typeof rel === 'string' && rel !== '') return rel + BACKUP_KEY_SEP + file.name;
        const dir = folderOf ? folderOf.get(file) : null;
        let label = '';
        // ITALIANO: le altre strade (Electron e webkitdirectory) mettono in folderOf un PERCORSO
        //           gia' completo, quindi li' non c'e' ambiguita' e il ripiego va benissimo.
        // ENGLISH: the other paths (Electron and webkitdirectory) store an already COMPLETE path in
        //          folderOf, so there is no ambiguity there and this fallback is fine.
        if (typeof dir === 'string') label = dir;
        else if (dir && typeof dir.name === 'string') label = dir.name;
        return label + BACKUP_KEY_SEP + file.name;
    };
};

// ITALIANO: La cartella di un'immagine va usata come destinazione di salvataggio SOLO se e'
//           un vero handle scrivibile (ha getFileHandle). Le stringhe-percorso servono solo
//           per la chiave qui sopra: non devono mai finire in dirHandle, o il salvataggio
//           su file si romperebbe (una stringa non ha getFileHandle).
// ENGLISH: An image's folder may be used as a save target ONLY if it is a real writable
//          handle (has getFileHandle). Path strings are only for the key above: they must
//          never end up in dirHandle, or saving to file would break (a string has no
//          getFileHandle).
const asDirHandle = (dir: any): any =>
    (dir && typeof dir.getFileHandle === 'function') ? dir : null;

// ITALIANO: ordinamento condiviso da galleria, cestino e visualizzatore (ordina la lista ricevuta
//           e la restituisce). Tenerlo in un posto solo evita che le liste finiscano in ordini
//           diversi fra loro.
// ENGLISH: sorting shared by gallery, trash and viewer (sorts the given list and returns it).
//          Keeping it in one place stops the lists from drifting into different orders.
const applySort = (list: any[], order: string): any[] => {
    if (order === 'name-asc') list.sort((a, b) => a.file.name.localeCompare(b.file.name));
    else if (order === 'name-desc') list.sort((a, b) => b.file.name.localeCompare(a.file.name));
    else if (order === 'date-asc') list.sort((a, b) => a.file.lastModified - b.file.lastModified);
    else if (order === 'date-desc') list.sort((a, b) => b.file.lastModified - a.file.lastModified);
    return list;
};

// ITALIANO: PRESTAZIONI — una singola card della galleria, MEMORIZZATA con React.memo. Prima le
//           miniature erano tutte inline nel corpo di App: ogni piccola modifica (es. un tag su UNA
//           foto) ridisegnava TUTTE le card, e con migliaia di foto la galleria scattava. Ora ogni
//           card si ridisegna SOLO se cambiano le sue proprieta' (il suo oggetto `img`, la sua
//           selezione, ecc.): modificando i tag di una foto si ridisegna solo la sua card. Le
//           funzioni passate come prop sono "stabili" (useCallback in App), condizione necessaria
//           perche' il memo funzioni. content-visibility:auto evita anche di DISEGNARE le card fuori
//           schermo. Nessuna funzione cambia: e' identica alla versione inline di prima.
// ENGLISH: PERF — a single gallery card, MEMOIZED with React.memo. The thumbnails used to be all
//          inline in App's body: any small change (e.g. a tag on ONE photo) re-rendered EVERY card,
//          and with thousands of photos the gallery stuttered. Now each card re-renders ONLY when
//          its own props change (its `img` object, its selection, etc.): editing one photo's tags
//          re-renders only that card. The functions passed as props are "stable" (useCallback in
//          App), which the memo needs. content-visibility:auto also skips PAINTING off-screen cards.
//          No behavior changes: it is identical to the previous inline version.
// ITALIANO: `--card-h` e' l'altezza che il browser RISERVA a una card non ancora disegnata. Era
//           fissa a 320px per tutti e due i modi, ma in "Quadrate" una card e' alta quanto la
//           colonna piu' l'area dei tag: con lo zoom in alto il segnaposto era meno della meta'
//           del vero, quindi alla prima scorsa di una cartella grande la pagina si ricalcolava di
//           continuo e la barra di scorrimento saltava. Il valore arriva dalla griglia (vedi lo
//           stile del contenitore), non come prop: passarlo come prop farebbe ridisegnare TUTTE le
//           card memorizzate mentre si trascina il cursore dello zoom, che oggi e' solo CSS.
// ENGLISH: `--card-h` is the height the browser RESERVES for a card it has not painted yet. It was
//          a flat 320px for both modes, but in "Square" a card is as tall as the column plus the
//          tag area: at high zoom the placeholder was less than half the real thing, so the first
//          pass through a large folder kept re-laying out and the scrollbar jumped. The value comes
//          from the grid (see the container's style), not as a prop: passing it as a prop would
//          re-render EVERY memoised card while dragging the zoom slider, which today is pure CSS.
// ITALIANO: una foto che Chromium non sa disegnare (TIFF, HEIC, file rovinato) ha 0x0 e la sua
//           "miniatura" e' un indirizzo che non si apre: la galleria mostrava l'icona dell'immagine
//           rotta. Al suo posto un riquadro con l'estensione del file e una frase.
// ENGLISH: a photo Chromium cannot draw (TIFF, HEIC, damaged file) is 0x0 and its "thumbnail" is an
//          address that does not open: the gallery showed the broken-image icon. In its place a box
//          with the file's extension and a sentence.
const senzaAnteprima = (img: any): boolean => !!img && img.width === 0 && img.height === 0;
const AnteprimaNonDisponibile = ({ img, isDarkMode, t }: { t: Strings; [chiave: string]: any }) => {
    const nome = String(img?.file?.name || '');
    const punto = nome.lastIndexOf('.');
    const estensione = punto > 0 ? nome.slice(punto + 1).toUpperCase() : '';
    return (
        <div className={`w-full h-full min-h-[120px] flex flex-col items-center justify-center gap-1.5 p-3 text-center ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
            <ImageIcon size={28} strokeWidth={1.5} />
            {estensione && <span className="text-xs font-bold tracking-wider">{estensione}</span>}
            <span className="text-[11px] leading-snug">{t.thumbUnavailable}</span>
        </div>
    );
};

const GalleryCard = React.memo(function GalleryCard({ img, isDarkMode, viewMode, lang, t, isSelected, copiedCount, onCardClick, onSelectToggle, onTrash, onClose, onCopy, onPaste, onUpdateTags }: any) {
    // ITALIANO: foto piccola, o che il programma non sa mostrare (0x0): vedi qualityWarningText.
    // ENGLISH: a small photo, or one the program cannot display (0x0): see qualityWarningText.
    const qualityWarning = qualityWarningText(t, img.width, img.height, lang);
    const lowQuality = qualityWarning !== null;
    return (
        <div className={`group ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all border flex flex-col h-full ${isSelected ? 'border-indigo-500 ring-2 ring-indigo-500/50' : ''}`} style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto var(--card-h, 320px)' }}>
            <div className={`relative ${isDarkMode ? 'bg-gray-900' : 'bg-gray-50'} overflow-hidden shrink-0 flex justify-center items-center cursor-pointer ${viewMode === 'square' ? 'aspect-square' : ''}`} style={viewMode === 'original' ? { height: 'auto', minHeight: '120px' } : {}} onClick={() => onCardClick(img.id)}>
                {senzaAnteprima(img)
                    ? <AnteprimaNonDisponibile img={img} isDarkMode={isDarkMode} t={t} />
                    : <img src={img.thumb} alt="Preview" loading="lazy" className={`w-full ${viewMode === 'square' ? 'h-full object-cover' : 'h-auto object-contain'} group-hover:scale-[1.02] transition-transform duration-500 ${isSelected ? 'opacity-80' : ''}`} />}

                {/* ITALIANO: il testo sta nel title, che si disegna fuori dalla scheda: un riquadro qui dentro (come nel
                    visualizzatore) lo taglia la scheda, e con quelle piccole la frase non si leggeva. */}
                {/* ENGLISH: the text is in the title, drawn outside the card: a box in here (as in the viewer) is cut by
                    the card, and with small ones the sentence could not be read. */}
                {lowQuality && (
                    <div className="absolute top-2 right-2 z-30" title={qualityWarning}>
                        <div className="p-1.5 bg-yellow-500 text-white rounded-lg shadow-md cursor-help">
                            <AlertTriangle size={16} strokeWidth={2.5} />
                        </div>
                    </div>
                )}

                <div className="absolute top-2 left-2 z-20" onClick={(e) => { e.stopPropagation(); onSelectToggle(img.id); }}><div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors shadow-sm ${isSelected ? 'bg-indigo-500 border-indigo-500' : 'bg-black/30 border-white/70 hover:bg-black/50'}`}>{isSelected && <Check size={14} className="text-white" />}</div></div>
                <button onClick={(e) => { e.stopPropagation(); onTrash(img.id); }} className={`absolute top-2 ${lowQuality ? 'right-10' : 'right-2'} p-1.5 bg-black/50 hover:bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all z-20`} title={t.moveToTrash}><Trash2 size={14} /></button>
                {/* ITALIANO: chiude la foto (la toglie dalla vista) senza cestinarla ne' toccarla su disco */}
                {/* ENGLISH: closes the photo (removes it from view) without trashing it or touching the disk */}
                <button onClick={(e) => { e.stopPropagation(); onClose(img.id); }} className={`absolute top-2 ${lowQuality ? 'right-[4.5rem]' : 'right-10'} p-1.5 bg-black/50 hover:bg-amber-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all z-20`} title={t.closeImageTitle}><X size={14} /></button>
                {/* ITALIANO: Contatore tag della singola foto. Ne' lui ne' il cerchio della selezione hanno
                              lo sfocato dietro (backdrop-blur): ognuno costava un livello composto per card,
                              154 con mille foto, e su uno sfondo scuro quasi pieno non si vedeva. */}
                {/* ENGLISH: Per-photo tag count. Neither it nor the selection circle has the backdrop blur:
                             each cost one composited layer per card, 154 with a thousand photos, and on an
                             almost solid dark background it was barely visible. */}
                <div className={`absolute bottom-2 left-2 z-20 flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold shadow-md ${(img.tags?.length || 0) > 0 ? 'bg-indigo-500/90 text-white' : 'bg-black/50 text-gray-300'}`} title={t.tagCountLabel.replace('{n}', String(img.tags?.length || 0))}>
                    <Tag size={11} />{img.tags?.length || 0}
                </div>
                {/* ITALIANO: Copia/incolla TUTTI i tag di questa foto, dalla galleria (al passaggio del mouse) */}
                {/* ENGLISH: Copy/paste ALL this photo's tags, from the gallery (on hover) */}
                <div className="absolute bottom-2 right-2 z-20 flex gap-1 opacity-0 group-hover:opacity-100 transition-all">
                    <button onClick={(e) => { e.stopPropagation(); onCopy(img); }} title={t.copyTags} className="p-1.5 bg-black/50 hover:bg-indigo-500 text-white rounded-full shadow-md transition-colors"><Copy size={13} /></button>
                    <button onClick={(e) => { e.stopPropagation(); onPaste(img); }} disabled={copiedCount === 0} title={copiedCount > 0 ? `${t.pasteTags} (${copiedCount})` : t.pasteTags} className="p-1.5 bg-black/50 hover:bg-emerald-500 text-white rounded-full shadow-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-black/50"><ClipboardPaste size={13} /></button>
                </div>
            </div>
            <div className={`p-3 flex-1 flex flex-col ${isDarkMode ? 'bg-gray-800' : 'bg-white'}`}>
                {/* ITALIANO: Area tag sotto l'anteprima, organizzata esteticamente */}
                {/* ENGLISH: Tag area under the preview, aesthetically organized */}
                <div className={`flex-1 rounded-xl border p-1 min-h-0 ${isDarkMode ? 'bg-gray-900/30 border-gray-700/50' : 'bg-gray-50 border-gray-100'}`}>
                    {/* ITALIANO: in "Intere" l'area tag RIEMPIE lo spazio libero della card (prima restava
                                  un grosso vuoto sotto); in "Quadrate" resta limitata a 180px. In entrambi
                                  i casi scorre se i tag sono tanti. */}
                    {/* ENGLISH: in "original/Intere" mode the tag area FILLS the card's free space (there
                                 used to be a big empty gap below); in "square" it stays capped at 180px.
                                 Both scroll when there are many tags. */}
                    <TagInput lang={lang} tags={img.tags} setTags={(newTags: string[]) => onUpdateTags(img.id, newTags)} placeholder={t.addTag} maxHeight={viewMode === 'original' ? 'h-full max-h-none' : 'max-h-[180px]'} isDarkMode={isDarkMode} />
                </div>
            </div>
        </div>
    );
});

export default function App() {
    const [lang, setLang] = useState<string>(detectInitialLang);
    const t = translations[lang as keyof typeof translations];
    // ITALIANO: Al primissimo avvio (nessuna scelta salvata) mostra la schermata di scelta lingua.
    // ENGLISH: On the very first launch (no saved choice) show the language picker screen.
    const [showLangPicker, setShowLangPicker] = useState<boolean>(() => {
        try { return !localStorage.getItem('langChosen'); } catch (_) { return false; }
    });
    // ITALIANO: Lingua solo EVIDENZIATA nella schermata iniziale: non si applica da sola,
    //           serve premere il tasto di conferma.
    // ENGLISH: Language only HIGHLIGHTED in the first-run screen: it is not applied on click,
    //          the user must press the confirm button.
    const [pendingLang, setPendingLang] = useState<string>(lang);
    // ITALIANO: Testi della schermata di scelta lingua: seguono la lingua EVIDENZIATA, non
    //           quella attiva, cosi' tutta la finestra cambia lingua a ogni clic (anteprima).
    // ENGLISH: First-run screen texts: they follow the HIGHLIGHTED language, not the active
    //          one, so the whole window switches language on every click (live preview).
    const tPending = translations[pendingLang as keyof typeof translations] ?? translations.en;
    // ITALIANO: La lingua scelta viene ricordata tra un avvio e l'altro (prima si perdeva).
    // ENGLISH: The chosen language is remembered across launches (it used to be lost).
    useEffect(() => {
        try { localStorage.setItem('lang', lang); } catch (_) { /* ignore */ }
        // ITALIANO: comunico la lingua al processo principale, che la usa per la schermata di avvio
        // ENGLISH: tell the main process the language, which it uses for the splash screen
        try { (window as any).electronAPI?.persistLang?.(lang); } catch (_) { /* ignore */ }
    }, [lang]);
    const [images, setImages] = useState<any[]>([]);
    const [globalTriggers, setGlobalTriggers] = useState<string[]>([]);
    // ITALIANO: Suoni e tema (piu' sotto) vengono ricordati tra un avvio e l'altro, come la lingua.
    //           Prima ripartivano sempre accesi e scuri, mentre l'installazione pulita dice di
    //           cancellarli: vuol dire che sono impostazioni salvate. Senza niente di salvato (o con
    //           localStorage non disponibile) si parte come prima: suoni accesi, tema scuro.
    // ENGLISH: Sounds and theme (below) are remembered across launches, like the language. They
    //          always came back on and dark, while the clean install says it wipes them: that makes
    //          them saved settings. With nothing saved (or localStorage unavailable) the start is as
    //          before: sounds on, dark theme.
    const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
        try { return localStorage.getItem('soundEnabled') !== 'false'; } catch (_) { return true; }
    });

    // ITALIANO: CONTROLLO DELLE VERSIONI NUOVE. Tre stati, non due: 'on', 'off', e NON ANCORA
    //           CHIESTO. Il terzo serve: finche' l'utente non ha risposto il programma non si
    //           collega, e la domanda gli viene fatta una volta sola. La risposta sta in
    //           localStorage e non nei dati cifrati perche' non e' un segreto, e perche'
    //           l'installazione pulita deve poterla azzerare insieme al resto.
    // ENGLISH: NEW VERSION CHECK. Three states, not two: 'on', 'off', and NOT ASKED YET. The
    //          third one matters: until the user answers, the program does not connect, and
    //          the question is asked once. The answer lives in localStorage, not in the
    //          encrypted store: it is not a secret, and a clean install must be able to wipe
    //          it along with everything else.
    // ITALIANO: Il guscio Electron letto una volta per il corpo del componente. Nelle funzioni
    //           piu' sotto resta l'abitudine di rileggerlo in locale: quelle non le tocco.
    //           Nel browser di prova vale undefined, e tutto quello che dipende da lui sparisce
    //           da solo: la domanda non compare e nessun collegamento viene aperto.
    // ENGLISH: The Electron shell, read once for the component body. The functions below keep
    //          reading it locally; those are left alone. In the browser preview it is
    //          undefined, so everything that depends on it disappears by itself: the question
    //          never shows and no connection is ever opened.
    const apiElectron = (window as any).electronAPI;

    const [updateCheckChoice, setUpdateCheckChoice] = useState<'on' | 'off' | null>(() => {
        try { const v = localStorage.getItem('updateCheck'); return v === 'on' || v === 'off' ? v : null; }
        catch (_) { return null; }
    });
    const [updateAskOpen, setUpdateAskOpen] = useState(false);

    // ITALIANO: La scelta di cosa mettere nell'archivio. Tiene dentro anche l'elenco gia'
    //           filtrato, cosi' fra la domanda e l'esportazione non si rischia di lavorare su
    //           un elenco diverso da quello su cui sono stati calcolati numero e peso.
    // ENGLISH: The choice of what goes into the archive. It also holds the already-filtered
    //          list, so the export cannot end up working on a different set than the one the
    //          count and size were computed from.
    const [exportChoice, setExportChoice] = useState<any>(null);

    // ITALIANO: L'ultimo svuotamento del cestino, tenuto da parte per poterlo annullare: le foto
    //           con i loro tag e i percorsi dei file finiti nel Cestino di Windows. Dura quanto
    //           la sessione: chiudendo il programma se ne va, e da li' in poi resta il Cestino
    //           di Windows, che e' comunque la rete di sicurezza vera.
    // ENGLISH: The last emptying of the trash, kept aside so it can be undone: the photos with
    //          their tags and the paths of the files that went to the Windows Recycle Bin. It
    //          lasts as long as the session: close the program and it is gone, and from then on
    //          the Windows Recycle Bin is there, which is the real safety net anyway.
    const [ultimoSvuotamento, setUltimoSvuotamento] = useState<any>(null);
    const [ripristinoInCorso, setRipristinoInCorso] = useState(false);
    // ITALIANO: lo stesso segnale, sempre aggiornato, per handleEmptyTrash: la finestra di conferma
    //           ne conserva la versione del momento in cui e' stata aperta, che non lo vedrebbe.
    // ENGLISH: the same signal, always current, for handleEmptyTrash: the confirm dialog keeps the
    //          version from the moment it opened, which would not see it.
    const ripristinoInCorsoRef = useRef(false);
    // ITALIANO: il numero del progetto aperto: sale a ogni Chiudi progetto e Reset. "Svuota cestino"
    //           e "Annulla lo svuotamento" durano a lungo e intanto il progetto si puo' chiudere (la
    //           X del cestino resta libera): finito il lavoro, se il numero e' cambiato non toccano
    //           niente del progetto di adesso. Prima il tasto "Annulla lo svuotamento" compariva nel
    //           progetto successivo e ci infilava le foto di quello chiuso, con le anteprime rotte.
    // ENGLISH: the number of the open project: it goes up on every Close project and Reset. "Empty
    //          trash" and "Undo the emptying" take long and meanwhile the project can be closed (the
    //          trash's X stays free): when the job ends, if the number changed it touches nothing of
    //          the current project. The "Undo the emptying" button used to appear in the next project
    //          and push the closed project's photos into it, with broken thumbnails.
    const progettoGenRef = useRef(0);
    const [updateFound, setUpdateFound] = useState<{ versione: string; pagina: string } | null>(null);
    const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
        try { return localStorage.getItem('isDarkMode') !== 'false'; } catch (_) { return true; }
    });
    const [sortOrder, setSortOrder] = useState<'name-asc' | 'name-desc' | 'date-asc' | 'date-desc'>('name-asc');
    
    const [dirHandle, setDirHandle] = useState<any>(null);
    
    const [imageWidth, setImageWidth] = useState(300);
    const [trashImageWidth, setTrashImageWidth] = useState(250);
    const [trashSortOrder, setTrashSortOrder] = useState('date-desc'); 
    
    const [viewMode, setViewMode] = useState('square'); 
    const [selectedImageId, setSelectedImageId] = useState<string | null>(null); 
    const [slideDirection, setSlideDirection] = useState('right');
    const [toast, setToast] = useState({ show: false, message: '', type: 'info', id: 0 });
    // ITALIANO: `sopra` = la domanda arriva durante "Salva e chiudi": va sopra quella finestra (vedi confermaSovrascrittura).
    // ENGLISH: `sopra` = the question comes during "Save and close": it goes above that dialog (see confermaSovrascrittura).
    const [confirmDialog, setConfirmDialog] = useState<{ isOpen: boolean; title: string; message: string; onConfirm: () => void; onCancel: () => void; sopra?: boolean }>({ isOpen: false, title: '', message: '', onConfirm: () => {}, onCancel: () => {} });
    // ITALIANO: Finestra a tre scelte mostrata chiudendo il progetto con modifiche non salvate
    // ENGLISH: Three-choice dialog shown when closing the project with unsaved changes
    const [saveCloseDialog, setSaveCloseDialog] = useState({ isOpen: false, isSaving: false });
    // ITALIANO: Editor di tag: apre/crea file .txt e .json di tag, indipendente dal progetto
    // ENGLISH: Tag editor: opens/creates .txt and .json tag files, independent of the project
    const [isTagEditorOpen, setIsTagEditorOpen] = useState(false);
    const [importSummary, setImportSummary] = useState<{ isOpen: boolean, summary: any, pendingData: any }>({ isOpen: false, summary: null, pendingData: null });
    const [selectedForBulk, setSelectedForBulk] = useState<string[]>([]);
    const [stagedBulkTags, setStagedBulkTags] = useState<string[]>([]);
    // ITALIANO: la casella "Scrivi un tag da aggiungere..." del pannello in blocco: Conferma prende anche
    //           il testo rimasto li' senza Invio (vedi applyBulkTags).
    // ENGLISH: the bulk panel's "Type a tag to add..." box: Confirm also takes the text left there
    //          without Enter (see applyBulkTags).
    const bulkAddInputRef = useRef<HTMLInputElement>(null);
    // ITALIANO: il pannello in blocco ridotto alla sola riga del titolo. Si decide quando comincia una scelta (vedi
    //           bulkPanelDaRidurre); da li' in poi comanda il pulsante accanto alla X. Il resto del pannello si
    //           nasconde senza toglierlo: la scelta, i tag preparati e il testo gia' scritto restano.
    // ENGLISH: the bulk panel reduced to its title row. It is decided when a selection starts (see
    //          bulkPanelDaRidurre); from then on the button next to the X is in charge. The rest of the panel is
    //          hidden, not removed: the selection, the staged tags and the text already typed stay.
    const [bulkPanelRidotto, setBulkPanelRidotto] = useState(false);
    const zonaFotoRef = useRef<HTMLDivElement>(null);
    const sceltaInBlocco = selectedForBulk.length > 0;
    useLayoutEffect(() => {
        if (sceltaInBlocco && zonaFotoRef.current) setBulkPanelRidotto(bulkPanelDaRidurre(zonaFotoRef.current.clientHeight, window.innerHeight));
    }, [sceltaInBlocco]);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [isTrashOpen, setIsTrashOpen] = useState(false);
    // ITALIANO: acceso mentre lo svuotamento sta spostando i file: spegne "Ripristina tutte" e
    //           "Svuota cestino", che restano a schermo perche' la finestra ora non si chiude subito.
    // ENGLISH: on while the empty is moving files: disables "Restore all" and "Empty trash", which
    //          stay on screen now that the window no longer closes right away.
    const [isEmptyingTrash, setIsEmptyingTrash] = useState(false);
    const [isImporting, setIsImporting] = useState(false);
    // ITALIANO: quanti import sono in corso (processImportData). Un secondo import puo' partire
    //           durante il primo: chi finisce prima non deve spegnere la striscia dell'altro.
    // ENGLISH: how many imports are running (processImportData). A second import can start during
    //          the first: whichever ends first must not switch off the other's strip.
    const importAttiviRef = useRef(0);
    // ITALIANO: le foto degli import confermati e non ancora finiti (vedi confermaImport): entrano in
    //           galleria solo alla fine, e senza questo elenco riaprire la stessa cartella mentre si
    //           fanno le miniature le faceva entrare tutte due volte. `progetto` = il progetto in cui
    //           e' partito l'import: dopo Reset o Chiudi progetto quelle foto non contano piu'.
    // ENGLISH: the photos of the imports confirmed and not finished yet (see confermaImport): they
    //          enter the gallery only at the end, and without this list reopening the same folder
    //          while the thumbnails were made brought them all in twice. `progetto` = the project the
    //          import started in: after Reset or Close project those photos no longer count.
    // ITALIANO: `txtScritti` = i nomi (minuscoli) dei .txt che il programma ha scritto mentre l'import era in corso,
    //           da rileggere prima di creare le foto (vedi processImportData).
    // ENGLISH: `txtScritti` = the names (lower case) of the .txt files the program wrote while the import was running,
    //          to be read again before making the photos (see processImportData).
    const importInCorsoRef = useRef<{ progetto: number; foto: any[]; txtScritti?: Set<string> }[]>([]);
    const [importProgress, setImportProgress] = useState(0);
    // ITALIANO: Stessa barra di avanzamento, ma durante il SALVATAGGIO. Riusa importProgress
    //           per la percentuale; isSaving decide se mostrarla e con quale etichetta.
    // ENGLISH: Same progress bar, but during SAVING. Reuses importProgress for the percentage;
    //          isSaving controls whether it shows and with which label.
    const [isSaving, setIsSaving] = useState(false);

    const [isStatsOpen, setIsStatsOpen] = useState(false);
    // ITALIANO: ricerca e ordinamento della lista completa dei tag nelle statistiche
    // ENGLISH: search and sort for the full tag list in the statistics
    const [statsSearch, setStatsSearch] = useState('');
    // ITALIANO: ricerca dentro il pannello di selezione in blocco (filtra le pillole dei tag).
    // ENGLISH: search inside the bulk-selection panel (filters the tag pills).
    const [bulkSearch, setBulkSearch] = useState('');
    // ITALIANO: ricerca per tag nella PAGINA PRINCIPALE (filtra le immagini). Uno o piu' tag separati
    //           da virgola/spazio; un'immagine passa se contiene TUTTI i termini indicati.
    // ENGLISH: tag search on the MAIN PAGE (filters images). One or more tags separated by comma/space;
    //          an image passes if it contains ALL the given terms.
    const [tagSearch, setTagSearch] = useState('');
    // ITALIANO: true mentre si trascinano file sopra la finestra (per mostrare l'area di rilascio).
    // ENGLISH: true while files are dragged over the window (to show the drop overlay).
    const [isDragging, setIsDragging] = useState(false);
    // ITALIANO: PRESTAZIONI — la ricerca nella lista tag delle statistiche usa un valore "differito":
    //           mentre scrivi, la casella resta immediata ma il filtro/ordinamento e il ridisegno
    //           della lista (potenzialmente decine di migliaia di righe) vengono aggiornati con calma,
    //           senza far scattare la digitazione. Il comportamento e' identico, solo piu' fluido.
    // ENGLISH: PERF — the stats tag-list search uses a DEFERRED value: while you type the input stays
    //          immediate, but the filter/sort and the (potentially tens-of-thousands-of-rows) list
    //          re-render are updated lazily, so typing does not stutter. Same behavior, just smoother.
    const deferredStatsSearch = useDeferredValue(statsSearch);
    const [statsSort, setStatsSort] = useState<'count' | 'name'>('count');
    // ITALIANO: "Appunti" dei tag: copiati da una foto, incollabili su un'altra.
    // ENGLISH: Tag "clipboard": copied from one photo, pasteable onto another.
    const [copiedTags, setCopiedTags] = useState<string[] | null>(null);

    // ITALIANO: Pulizia della sola chiave legacy 'customPrompt' (vecchia AI locale).
    //           NON rimuovere 'geminiApiKey' (getSecret la migra in safeStorage) né 'aiModel' (chiave viva).
    // ENGLISH: Cleanup of the legacy 'customPrompt' key only (old local AI).
    //          Do NOT remove 'geminiApiKey' (getSecret migrates it into safeStorage) nor 'aiModel' (live key).
    useEffect(() => {
        try {
            localStorage.removeItem('customPrompt');
        } catch (_) { /* ignore */ }
    }, []);

    // ITALIANO: Configurazione AI cloud (Gemini), persistente
    // ENGLISH: Cloud AI config (Gemini), persistent
    const [aiEnabled, setAiEnabled] = useState<boolean>(() => localStorage.getItem('aiEnabled') === 'true');
    // ITALIANO: normalizeModelId riporta a un modello valido chi aveva salvato uno dei
    //           modelli poi rimossi (altrimenti l'AI fallirebbe a ogni chiamata).
    // ENGLISH: normalizeModelId brings anyone who saved a since-removed model back to a
    //          valid one (otherwise every AI call would fail).
    const [aiModel, setAiModel] = useState<string>(() => normalizeModelId(localStorage.getItem('aiModel')));
    const [aiMaxTags, setAiMaxTags] = useState<number>(() => {
        const v = parseInt(localStorage.getItem('aiMaxTags') || '30', 10);
        return Number.isFinite(v) ? Math.max(1, Math.min(80, v)) : 30;
    });
    const [aiCustomPrompt, setAiCustomPrompt] = useState<string>(() => localStorage.getItem('aiCustomPrompt') || '');
    const [aiRpm, setAiRpm] = useState<number>(() => {
        const v = parseInt(localStorage.getItem('aiRpm') || '14', 10);
        return Number.isFinite(v) ? Math.max(5, Math.min(60, v)) : 14;
    });
    const [aiSkipTagged, setAiSkipTagged] = useState<boolean>(() => localStorage.getItem('aiSkipTagged') !== 'false');
    const aiCancelRequestedRef = useRef<boolean>(false);
    // ITALIANO: Stato gemello del ref aiCancelRequestedRef — solo per aggiornare l'UI del pulsante Annulla
    // ENGLISH: Mirror state of aiCancelRequestedRef — UI-only signal for the Cancel button
    const [aiCancelRequested, setAiCancelRequested] = useState<boolean>(false);
    // ITALIANO: AbortController del batch AI in corso — permette di interrompere anche la richiesta HTTP appesa
    // ENGLISH: AbortController of the running AI batch — lets Cancel interrupt even a hung HTTP request
    const aiAbortControllerRef = useRef<AbortController | null>(null);
    // ITALIANO: il numero dell'ultimo lotto "Tagga tutte con AI" partito: il riepilogo ritardato di un lotto
    //           vecchio non compare piu' se nel frattempo ne e' partito un altro.
    // ENGLISH: the number of the last "Auto-tag all with AI" batch started: a late summary of an old batch
    //          no longer shows up when another batch started in the meantime.
    const aiLottoRef = useRef(0);
    // ITALIANO: AbortController della richiesta AI di UNA foto ("Genera tag con AI"): l'interruttore
    //           dell'AI e "Togli la chiave" la fermano, come fanno con il lotto.
    // ENGLISH: AbortController of the AI request for ONE photo ("Generate tags with AI"): the AI
    //          switch and "Remove the key" stop it, as they do with the batch.
    const aiSingolaControllerRef = useRef<AbortController | null>(null);
    const [geminiApiKey, setGeminiApiKey] = useState<string>('');
    const [isApiKeyDialogOpen, setIsApiKeyDialogOpen] = useState<boolean>(false);
    const [tempApiKey, setTempApiKey] = useState<string>('');
    const [isApiKeyGuideOpen, setIsApiKeyGuideOpen] = useState<boolean>(false);
    const [isVerifyingApiKey, setIsVerifyingApiKey] = useState<boolean>(false);
    const [apiKeyError, setApiKeyError] = useState<string>('');
    const [isAIBusy, setIsAIBusy] = useState<boolean>(false);
    const [isGlobalAITagging, setIsGlobalAITagging] = useState<boolean>(false);
    const [globalAIProgress, setGlobalAIProgress] = useState<{ done: number; total: number; ok: number; errors: number; skipped: number }>({ done: 0, total: 0, ok: 0, errors: 0, skipped: 0 });
    const apiKeyLoadedRef = useRef<boolean>(false);
    // ITALIANO: la chiave che si sa essere nell'archivio cifrato (letta all'avvio o salvata con
    //           successo); null = non si sa. L'effetto che salva la chiave non riscrive questo valore:
    //           all'avvio riscriveva la chiave appena letta e, con il file non scrivibile, diceva
    //           "chiave NON salvata" a ogni avvio anche se la chiave era salvata.
    // ENGLISH: the key known to be in the encrypted store (read at start or saved successfully);
    //          null = unknown. The effect that saves the key does not write this value again: at
    //          start it rewrote the key just read and, with the file not writable, said "key NOT
    //          saved" at every start even though the key was saved.
    const chiaveSuDiscoRef = useRef<string | null>(null);

    // ITALIANO: Versione mostrata nelle impostazioni — letta da package.json tramite Electron,
    //           così nell'exe è SEMPRE aggiornata senza doverla cambiare a mano. In browser/dev
    //           usa il valore di riserva qui sotto.
    // ENGLISH: Version shown in settings — read from package.json via Electron, so the built app
    //          is ALWAYS current without a manual edit. In browser/dev it uses the fallback below.
    const [appVersion, setAppVersion] = useState<string>('2.0.6');
    useEffect(() => {
        const api = (window as any).electronAPI;
        if (api && typeof api.getAppVersion === 'function') {
            api.getAppVersion().then((v: string) => { if (v) setAppVersion(v); }).catch(() => {});
        }
    }, []);

    // ITALIANO: ogni scrittura ha il suo try: con il localStorage pieno (backup anti-crash che non entra piu')
    //           un errore dentro un effetto smonterebbe l'app e farebbe perdere le modifiche non salvate.
    // ENGLISH: every write has its own try: with a full localStorage (crash backup no longer fitting) an
    //          error inside an effect would unmount the app and lose the unsaved changes.
    useEffect(() => { try { localStorage.setItem('aiEnabled', String(aiEnabled)); } catch (_) { /* ignore */ } }, [aiEnabled]);
    useEffect(() => { try { localStorage.setItem('aiModel', aiModel); } catch (_) { /* ignore */ } }, [aiModel]);
    useEffect(() => { try { localStorage.setItem('aiMaxTags', String(aiMaxTags)); } catch (_) { /* ignore */ } }, [aiMaxTags]);
    useEffect(() => { try { localStorage.setItem('aiCustomPrompt', aiCustomPrompt); } catch (_) { /* ignore */ } }, [aiCustomPrompt]);
    useEffect(() => { try { localStorage.setItem('aiRpm', String(aiRpm)); } catch (_) { /* ignore */ } }, [aiRpm]);
    useEffect(() => { try { localStorage.setItem('aiSkipTagged', String(aiSkipTagged)); } catch (_) { /* ignore */ } }, [aiSkipTagged]);
    // ITALIANO: tema e suoni scelti in Impostazioni (letti all'avvio, vedi soundEnabled).
    // ENGLISH: theme and sounds picked in Settings (read at start, see soundEnabled).
    useEffect(() => { try { localStorage.setItem('isDarkMode', String(isDarkMode)); } catch (_) { /* ignore */ } }, [isDarkMode]);
    useEffect(() => { try { localStorage.setItem('soundEnabled', String(soundEnabled)); } catch (_) { /* ignore */ } }, [soundEnabled]);

    // ITALIANO: Carico la API key dallo storage cifrato all'avvio
    // ENGLISH: Load the API key from encrypted storage on mount
    useEffect(() => {
        let cancelled = false;
        getSecret('geminiApiKey').then((value) => {
            if (cancelled) return;
            // ITALIANO: un residuo in chiaro rimasto in localStorage vuol dire che lo spostamento
            //           nell'archivio cifrato non e' riuscito: la chiave non e' sul disco, si ritenta.
            // ENGLISH: a clear-text leftover still in localStorage means the move into the
            //          encrypted store failed: the key is not on disk, it is retried.
            let residuo = false;
            try { residuo = !!localStorage.getItem('geminiApiKey'); } catch (_) { /* ignore */ }
            if (!residuo) chiaveSuDiscoRef.current = value || '';
            if (value) setGeminiApiKey(value);
            apiKeyLoadedRef.current = true;
            setChiaveApiCaricata(true);
        }).catch(() => { apiKeyLoadedRef.current = true; setChiaveApiCaricata(true); });
        return () => { cancelled = true; };
    }, []);

    // ITALIANO: Segnale di "APP PRONTA": la pagina ha finito di caricare tutto (immagini, font
    //           compresi) E la chiave cifrata e' stata letta. Serve alla schermata di
    //           caricamento, che deve restare finche' l'app non e' davvero pronta.
    // ENGLISH: "APP READY" signal: the page finished loading everything (images and fonts
    //          included) AND the encrypted key has been read. The loading screen uses it to stay
    //          up until the app is genuinely ready.
    useEffect(() => {
        if (document.readyState === 'complete') { setPaginaCaricata(true); return undefined; }
        const onLoad = () => setPaginaCaricata(true);
        window.addEventListener('load', onLoad, { once: true });
        return () => window.removeEventListener('load', onLoad);
    }, []);

    // ITALIANO: Persisti la API key in safeStorage (cifrata) appena cambia
    // ENGLISH: Persist the API key in safeStorage (encrypted) on every change
    useEffect(() => {
        if (!apiKeyLoadedRef.current) return;
        if (geminiApiKey === chiaveSuDiscoRef.current) return;
        const valore = geminiApiKey;
        setSecret('geminiApiKey', valore).then((ok) => {
            chiaveSuDiscoRef.current = ok ? valore : null;
            // ITALIANO: Fail-closed: se lo storage cifrato non è disponibile la chiave NON viene
            //           salvata in chiaro — avvisiamo l'utente che resterà valida solo per la sessione
            // ENGLISH: Fail-closed: if encrypted storage is unavailable the key is NOT saved in
            //          cleartext — warn the user it will only last for this session
            if (!ok && geminiApiKey) {
                showNotification(t.apiKeyNotSaved, 'error');
            }
        }).catch(err => console.error('Failed to persist API key', err));
    }, [geminiApiKey]);

    useEffect(() => {
        if (isApiKeyDialogOpen) {
            setTempApiKey(geminiApiKey);
            setApiKeyError('');
        }
    }, [isApiKeyDialogOpen, geminiApiKey]);

    // ITALIANO: la chiave com'e' adesso, letta dalla prova dei modelli e dal controllo del modello
    //           dopo ogni attesa: se nel frattempo e' stata tolta o cambiata, si fermano senza
    //           usarla ancora. Un effetto e non un'assegnazione a ogni disegno: "Togli la chiave" la
    //           svuota subito, e un disegno prima di setGeminiApiKey('') non deve rimetterla.
    // ENGLISH: the key as it is now, read by the model test and the model check after every wait:
    //          if it was removed or changed meanwhile, they stop without using it again. An effect,
    //          not an assignment on every render: "Remove the key" empties it at once, and a render
    //          before setGeminiApiKey('') must not put it back.
    const geminiApiKeyRef = useRef(geminiApiKey);
    useEffect(() => { geminiApiKeyRef.current = geminiApiKey; }, [geminiApiKey]);

    // ITALIANO: Cancella la API key cifrata e termina sessione AI
    // ENGLISH: Wipe the encrypted API key and end AI session
    const handleClearApiKey = useCallback(async () => {
        try {
            // ITALIANO: Ferma SUBITO un eventuale batch in corso — altrimenti continuerebbe
            //           invisibile (e non annullabile) con la vecchia chiave catturata nella closure
            // ENGLISH: Stop any running batch IMMEDIATELY — otherwise it would keep running
            //          invisibly (and uncancellably) with the old key captured in its closure
            aiCancelRequestedRef.current = true;
            setAiCancelRequested(true);
            aiAbortControllerRef.current?.abort();
            // ITALIANO: ...e anche "Prova i modelli recenti" e il controllo del modello: prima
            //           continuavano a chiamare Google con la chiave appena tolta.
            // ENGLISH: ...and also "Test recent models" and the model check: they used to keep
            //          calling Google with the key just removed.
            geminiApiKeyRef.current = '';
            provaModelliRef.current?.abort();
            aiSingolaControllerRef.current?.abort();
            const cancellata = await deleteSecret('geminiApiKey');
            setGeminiApiKey('');
            setIsAIBusy(false);
            setIsGlobalAITagging(false);
            setGlobalAIProgress({ done: 0, total: 0, ok: 0, errors: 0, skipped: 0 });
            // ITALIANO: la sessione smette comunque di usarla, ma "rimossa" si dice solo se e' vero:
            //           altrimenti al prossimo avvio la chiave torna, e l'utente lo deve sapere.
            // ENGLISH: the session stops using it either way, but "removed" is said only when true:
            //          otherwise the key comes back at the next start, and the user must know.
            if (!cancellata) {
                showNotification(t.aiKeyNotRemoved, 'error');
                return;
            }
            soundManager.chime();
            showNotification(t.aiKeyCleared || 'API Key removed', 'success');
        } catch (e: any) {
            console.error('Failed to clear API key', e);
            showNotification(`${t.aiError || 'AI Error'}: ${e?.message || ''}`.trim(), 'error');
        }
    }, [t]);

    const [isGlobalTagManagerOpen, setIsGlobalTagManagerOpen] = useState(false);
    // ITALIANO: pannello dei tag del progetto, Statistiche e aiuto chiudono dallo sfondo solo se la pressione
    //           e' partita dallo sfondo: selezionare il testo di una casella e rilasciare fuori non chiude.
    // ENGLISH: the project tags panel, Statistics and the help close from the backdrop only if the press started
    //          there: selecting a field's text and releasing outside does not close them.
    const chiusuraSfondoTag = useChiusuraSfondo(() => setIsGlobalTagManagerOpen(false));
    const chiusuraSfondoStatistiche = useChiusuraSfondo(() => setIsStatsOpen(false));
    const chiusuraSfondoAiuto = useChiusuraSfondo(() => setAiuto(null));
    // ITALIANO: doppio clic sul pulsante che le apre: il secondo clic non deve richiuderle ne' premere cio' che c'e' sotto.
    // ENGLISH: double click on the button that opens them: the second click must not close them nor press what is beneath.
    const ignoraAperturaTag = useIgnoraClicDiApertura(isGlobalTagManagerOpen);
    const ignoraAperturaStatistiche = useIgnoraClicDiApertura(isStatsOpen);
    const [isTagSuggestionsOpen, setIsTagSuggestionsOpen] = useState(false);
    const [customProjectTags, setCustomProjectTags] = useState<string[]>([]);
    const [showSplash, setShowSplash] = useState(true);
    const [splashProgress, setSplashProgress] = useState(0);
    // ITALIANO: i due pezzi del segnale "app pronta" usato dalla schermata di caricamento
    // ENGLISH: the two halves of the "app ready" signal used by the loading screen
    const [paginaCaricata, setPaginaCaricata] = useState(false);
    const [chiaveApiCaricata, setChiaveApiCaricata] = useState(false);

    const folderInputRef = useRef<HTMLInputElement>(null);
    // ITALIANO: una cartella ("Carica Cartella" o trascinata) o delle foto sciolte si stanno aprendo: fino
    //           al riepilogo una seconda apertura non parte (vedi handleLoadFolderClick, apriCartellaTrascinata,
    //           handleImagesUpload e handleDroppedFiles), o il suo riepilogo prenderebbe il posto del primo.
    // ENGLISH: a folder ("Load Folder" or dropped) or loose photos are being opened: until the summary a
    //          second opening does not start (see handleLoadFolderClick, apriCartellaTrascinata,
    //          handleImagesUpload and handleDroppedFiles), or its summary would take the first one's place.
    const aperturaCartellaRef = useRef(false);
    const settingsRef = useRef<HTMLDivElement>(null);
    // ITALIANO: Specchio sempre aggiornato di `images` per i loop async (evita snapshot stantii che sovrascrivono le modifiche manuali)
    // ENGLISH: Always-fresh mirror of `images` for async loops (avoids stale snapshots that overwrite manual edits)
    const imagesRef = useRef<any[]>([]);
    // ITALIANO: le trigger word di ADESSO, per l'import che le legge dopo lunghe attese (le miniature
    //           di migliaia di foto): la sua copia di globalTriggers e' quella di quando si e' premuto
    //           Importa. Prima una trigger scritta (o tolta) nel frattempo non arrivava alle foto in
    //           arrivo, e i loro .txt si salvavano diversi da quello che il riquadro mostrava. Si
    //           aggiorna a ogni render e subito in handleGlobalTagsChange.
    // ENGLISH: the CURRENT trigger words, for the import that reads them after long waits (the
    //          thumbnails of thousands of photos): its copy of globalTriggers is the one from when
    //          Import was pressed. A trigger typed (or removed) meanwhile used to miss the incoming
    //          photos, and their .txt files were saved unlike what the box showed. It is updated on
    //          every render and at once in handleGlobalTagsChange.
    const globalTriggersRef = useRef<string[]>(globalTriggers);
    globalTriggersRef.current = globalTriggers;
    // ITALIANO: Le foto CHIUSE con la "x" (per id): tolte dalla vista ma ancora su disco, quindi
    //           ancora contate nell'impronta del backup anti-crash (vedi costruisciBackup). Ne
    //           escono solo quando il file lascia davvero il disco (cestino svuotato, eliminata per
    //           sempre) e si azzerano con Chiudi progetto e Reset.
    // ENGLISH: The photos CLOSED with the "x" (by id): out of view but still on disk, so still
    //          counted in the crash backup's fingerprint (see costruisciBackup). They leave only
    //          when the file really leaves the disk (trash emptied, deleted for good) and are
    //          cleared by Close project and Reset.
    const fotoChiuseRef = useRef<Map<string, FotoChiusa>>(new Map());
    // ITALIANO: TUTTE le anteprime create per il progetto (import e ricarico dopo un ritocco
    //           esterno). Le foto chiuse con la X o cancellate per sempre escono dall'elenco ma la
    //           loro anteprima resta viva (Ctrl+Z le riporta), e alla chiusura nessuno la vedeva
    //           piu': restava in memoria per tutta la sessione. Chiudi progetto e Reset le liberano
    //           tutte da qui (vedi liberaAnteprimeProgetto).
    // ENGLISH: EVERY thumbnail made for the project (import and reload after an outside retouch).
    //          Photos closed with the X or deleted for good leave the list but their thumbnail stays
    //          alive (Ctrl+Z brings them back), and on close nobody saw it any more: it stayed in
    //          memory for the whole session. Close project and Reset release them all from here
    //          (see liberaAnteprimeProgetto).
    const anteprimeProgettoRef = useRef<Set<string>>(new Set());

    const [history, setHistory] = useState<any[][]>([]);
    const [historyIndex, setHistoryIndex] = useState(-1);
    // ITALIANO: gli stessi due, com'erano all'ultimo disegno: «Annulla lo svuotamento» aspetta il Cestino di Windows
    //           per secondi, e alla fine deve vedere anche i passi fatti nel frattempo.
    // ENGLISH: the same two, as of the last redraw: "Undo the emptying" waits for the Windows Recycle Bin for
    //          seconds, and in the end it must also see the steps made meanwhile.
    const cronologiaRef = useRef({ passi: history, indice: historyIndex });
    cronologiaRef.current = { passi: history, indice: historyIndex };
    // ITALIANO: le trigger word di ogni passo della cronologia, allo stesso indice del passo. Il
    //           riquadro delle trigger e le foto cambiano insieme (handleGlobalTagsChange) in un solo
    //           passo, ma la cronologia ricordava solo le foto: Ctrl+Z toglieva la trigger dalle foto e
    //           il riquadro continuava a mostrarla (o il contrario, e il .txt non la scriveva piu' per
    //           prima). Il numero dei passi resta uguale a quello di `history`: si taglia, si aggiunge
    //           e si accorcia insieme a lei, e le pulizie della cronologia non cambiano i passi.
    // ENGLISH: the trigger words of every history step, at the same index as the step. The trigger
    //          box and the photos change together (handleGlobalTagsChange) in one step, but the
    //          history remembered only the photos: Ctrl+Z took the trigger off the photos while the
    //          box kept showing it (or the other way round, and the .txt no longer wrote it first).
    //          The number of steps stays the same as `history`: it is cut, pushed and shortened
    //          along with it, and the history clean-ups do not change the steps.
    const triggerHistoryRef = useRef<string[][]>([]);
    // ITALIANO: per ogni passo, le trigger che sono state nel riquadro in quel passo o in uno PRIMA. Il riquadro da solo non
    //           lo dice: il passo d'entrata puo' essere uscito dal fondo (oltre 50), e un cambio a galleria vuota
    //           riscrive i riquadri di tutti i passi. Serve ad "Annulla lo svuotamento" (vedi nonAncoraTolte).
    // ENGLISH: for every step, the triggers that have been in the box in that step or in one BEFORE it. The box alone does
    //          not tell: the step they entered in may have left the bottom (past 50), and a change with an empty gallery
    //          rewrites every step's box. For "Undo the emptying" (see nonAncoraTolte).
    const triggerEntrateRef = useRef<string[][]>([]);
    // ITALIANO: tutte le trigger passate dal riquadro da quando il programma e' aperto. I passi non bastano: con Ctrl+Z e
    //           poi una modifica quelli con la trigger sono tagliati, ma il .txt salvato allora la contiene ancora. Serve ad
    //           "Annulla lo svuotamento" (vedi comeLaGemella).
    // ENGLISH: every trigger that went through the box since the program was opened. The steps are not enough: with Ctrl+Z
    //          and then an edit those with the trigger are cut, but the .txt saved then still holds it. For "Undo the
    //          emptying" (see comeLaGemella).
    const triggerVisteRef = useRef<Set<string>>(new Set());
    useEffect(() => { globalTriggers.forEach(x => triggerVisteRef.current.add(x)); }, [globalTriggers]);
    // ITALIANO: lo stesso per l'elenco dei tag del progetto («Visualizza tutti i tag»): l'elenco di ogni
    //           passo (customTagsHistoryRef), quello di adesso (customProjectTagsRef) e l'ultimo
    //           registrato in un passo o rimesso da Ctrl+Z (elencoRegistratoRef). Prima la cronologia non
    //           lo ricordava: la X su un tag che nessuna foto aveva faceva annullare a Ctrl+Z la modifica
    //           di prima, e dopo «Elimina tutti i tag» Ctrl+Z rimetteva i tag sulle foto ma non l'elenco.
    // ENGLISH: the same for the project tag list ("View all tags"): each step's list
    //          (customTagsHistoryRef), the current one (customProjectTagsRef) and the last one recorded in
    //          a step or put back by Ctrl+Z (elencoRegistratoRef). The history used to ignore it: the X on a
    //          tag no photo had made Ctrl+Z undo the edit before it, and after "Delete all tags" Ctrl+Z put
    //          the tags back on the photos but not the list.
    const customTagsHistoryRef = useRef<string[][]>([]);
    const customProjectTagsRef = useRef<string[]>(customProjectTags);
    customProjectTagsRef.current = customProjectTags;
    const elencoRegistratoRef = useRef<string[]>(customProjectTags);
    // ITALIANO: acceso quando l'effetto dell'elenco (qui sotto) ha chiesto un passo con setImages, spento dall'effetto
    //           della cronologia quando quel disegno arriva. Il passo arriva solo al disegno DOPO: fino ad allora
    //           aspettaDisegno continua ad aspettare, o la trigger dell'AI entrerebbe nello stesso passo dell'elenco.
    // ENGLISH: on when the list effect (below) has asked for a step with setImages, turned off by the history effect
    //          when that redraw comes. The step only comes in the NEXT redraw: until then aspettaDisegno keeps
    //          waiting, or the AI's trigger would go into the same step as the list.
    const passoElencoChiestoRef = useRef(false);

    const handleSuggestedTagClick = (tag: string) => {
        if (selectedImageId) {
            // Siamo nella Lightbox
            const image = images.find(img => img.id === selectedImageId);
            if (image && !image.tags.includes(tag)) {
                updateImageTags(selectedImageId, [...image.tags, tag]);
                soundManager.pop();
            }
        } else if (selectedForBulk.length > 0) {
            // Siamo nella vista principale con immagini selezionate
            if (!stagedBulkTags.includes(tag)) {
                setStagedBulkTags(prev => [...prev, tag]);
                soundManager.pop();
            }
        } else {
            showNotification(t.selectImagesFirst || "Seleziona una o più immagini per aggiungere tag", "info");
        }
    };
    const isUndoRedoAction = useRef(false);
    // ITALIANO: l'ultima modifica e' gia' un passo della cronologia, e quella che Ctrl+Z vede lo contiene? Una
    //           modifica che non nasce da un clic (l'AI via MCP, «Tagga tutte con AI») si registra in un compito DOPO
    //           il disegno, e la cronologia nuova si disegna dopo ancora: un Ctrl+Z premuto in mezzo toglieva due
    //           passi insieme, e il passo dell'AI non si registrava piu' (trovava accesa la bandierina di Annulla),
    //           quindi Ctrl+Shift+Z non riportava niente. Il gestore dei tasti qui sotto aspetta questo si'.
    //           fotoRegistrateRef = le foto viste dall'effetto della cronologia; passoInArrivoRef = il passo e'
    //           registrato ma non ancora disegnato. I due effetti stanno PRIMA di quello della cronologia: il
    //           secondo legge la bandierina prima che lui la spenga.
    // ENGLISH: is the last change already a history step, and does the history Ctrl+Z sees hold it? A change that does
    //          not come from a click (the AI through MCP, "Auto-tag all with AI") is recorded in a task AFTER the
    //          redraw, and the new history is drawn even later: a Ctrl+Z pressed in between removed two steps
    //          together, and the AI's step was never recorded (it found the undo flag on), so Ctrl+Shift+Z brought
    //          nothing back. The key handler below waits for this to be true.
    //          fotoRegistrateRef = the photos seen by the history effect; passoInArrivoRef = the step is recorded but
    //          not drawn yet. The two effects sit BEFORE the history one: the second reads the flag before that one
    //          turns it off.
    const fotoRegistrateRef = useRef<any[]>(images);
    const passoInArrivoRef = useRef(false);
    useEffect(() => { passoInArrivoRef.current = false; }, [history, historyIndex]);
    useEffect(() => { fotoRegistrateRef.current = images; passoInArrivoRef.current = !isUndoRedoAction.current; }, [images]);
    const cronologiaPronta = () => !passoInArrivoRef.current && !passoElencoChiestoRef.current && !isUndoRedoAction.current
        && fotoRegistrateRef.current === imagesRef.current;

    useEffect(() => {
        // ITALIANO: questo disegno porta il passo chiesto dall'effetto dell'elenco, se c'era (anche quando e' un Ctrl+Z).
        // ENGLISH: this redraw carries the step asked by the list effect, if any (also when it is a Ctrl+Z).
        passoElencoChiestoRef.current = false;
        if (isUndoRedoAction.current) {
            isUndoRedoAction.current = false;
            return;
        }
        // ITALIANO: il riquadro delle trigger del passo da cui si parte, letto prima dei tagli qui sotto.
        // ENGLISH: the trigger box of the step we start from, read before the cuts below.
        const triggerPassoPrima = triggerHistoryRef.current[historyIndex] || [];
        setHistory(prev => {
            const newHistory = prev.slice(0, historyIndex + 1);
            // ITALIANO: quali tag delle foto di questo passo ha messo una trigger si decide adesso, confrontando
            //           con il passo da cui si parte (vedi segnaPassoNuovo): prima si ricavava solo quando si
            //           toglieva una trigger a galleria vuota, sui passi rimasti, e oltre 50 passi un tag scritto
            //           a mano usciva da tutti. Le foto gia' segnate si saltano: ripetere l'aggiornamento
            //           (StrictMode) non cambia niente.
            // ENGLISH: which tags of this step's photos a trigger put there is decided now, against the step we
            //          start from (see segnaPassoNuovo): it used to be worked out only when a trigger was removed
            //          with an empty gallery, on the steps left, and past 50 steps a tag typed by hand left every
            //          one of them. Photos already marked are skipped: running the update again (StrictMode)
            //          changes nothing.
            segnaPassoNuovo(newHistory[newHistory.length - 1], triggerPassoPrima, images, globalTriggers,
                tagDelleTriggerRef.current, txtAllImportRef.current);
            newHistory.push(images);
            if (newHistory.length > 50) newHistory.shift();
            return newHistory;
        });
        // ITALIANO: le trigger di questo passo, con gli stessi tagli della cronologia qui sopra.
        // ENGLISH: this step's triggers, with the same cuts as the history above.
        const triggerPassi = triggerHistoryRef.current.slice(0, historyIndex + 1);
        triggerPassi.push(globalTriggers);
        if (triggerPassi.length > 50) triggerPassi.shift();
        triggerHistoryRef.current = triggerPassi;
        // ITALIANO: e le trigger entrate fin qui (triggerEntrateRef), con gli stessi tagli.
        // ENGLISH: and the triggers that entered so far (triggerEntrateRef), with the same cuts.
        const entratePassi = triggerEntrateRef.current.slice(0, historyIndex + 1);
        const entratePrima = entratePassi[historyIndex] || [];
        entratePassi.push([...entratePrima, ...globalTriggers.filter(x => !entratePrima.includes(x))]);
        if (entratePassi.length > 50) entratePassi.shift();
        triggerEntrateRef.current = entratePassi;
        // ITALIANO: e l'elenco dei tag del progetto, con gli stessi tagli.
        // ENGLISH: and the project tag list, with the same cuts.
        const elencoPassi = customTagsHistoryRef.current.slice(0, historyIndex + 1);
        elencoPassi.push(customProjectTagsRef.current);
        if (elencoPassi.length > 50) elencoPassi.shift();
        customTagsHistoryRef.current = elencoPassi;
        elencoRegistratoRef.current = customProjectTagsRef.current;
        // ITALIANO: l'indice dallo stesso historyIndex dei tagli qui sopra, non da `prev + 1`: React
        //           in StrictMode (anteprima di sviluppo) ripete l'effetto all'avvio, e con `prev + 1`
        //           l'indice finiva un passo oltre l'ultimo (il primo Ctrl+Z non faceva niente).
        // ENGLISH: the index from the same historyIndex as the cuts above, not from `prev + 1`: React
        //          in StrictMode (development preview) repeats the effect on mount, and with
        //          `prev + 1` the index ended one step past the last (the first Ctrl+Z did nothing).
        setHistoryIndex(Math.min(historyIndex + 1, 49));
    }, [images]);
    // ITALIANO: un cambio del SOLO elenco dei tag del progetto (X su un tag che nessuna foto ha, «Pulisci
    //           tag inutilizzati», un tag scritto, importato o preso dai suggeriti) diventa un passo
    //           della cronologia: si rifa' l'elenco delle foto (stesse foto) e l'effetto qui sopra
    //           registra il passo con l'elenco nuovo. Se l'elenco e' cambiato insieme alle foto, o lo ha
    //           rimesso Ctrl+Z, e' gia' registrato e non succede niente.
    // ENGLISH: a change of the project tag list ALONE (X on a tag no photo has, "Clean unused tags", a tag
    //          typed, imported or taken from the suggestions) becomes a history step: the photo list is
    //          rebuilt (same photos) and the effect above records the step with the new list. If the list
    //          changed together with the photos, or Ctrl+Z put it back, it is already recorded and nothing
    //          happens.
    useEffect(() => {
        const registrato = elencoRegistratoRef.current;
        if (customProjectTags === registrato) return;
        if (registrato.length === customProjectTags.length && registrato.every((tag, i) => tag === customProjectTags[i])) {
            elencoRegistratoRef.current = customProjectTags;
            return;
        }
        // ITALIANO: a galleria vuota niente passo (come handleGlobalTagsChange per le trigger): sarebbe un
        //           passo vuoto, che Ctrl+Z salta sempre, ma tagliava i passi da rifare (dopo un Ctrl+Z
        //           oltre l'import le foto non tornavano piu') e restava in mezzo prima dell'import, dove
        //           «Annulla lo svuotamento» lo riempiva. L'import dopo registra l'elenco nel suo passo.
        // ENGLISH: with an empty gallery no step (like handleGlobalTagsChange for the triggers): it would be
        //          an empty step, which Ctrl+Z always skips, but it cut the steps to redo (after a Ctrl+Z
        //          past the import the photos never came back) and stayed before the import, where "Undo
        //          the emptying" filled it. The import after records the list in its own step.
        // ITALIANO: ma il cambio vale per tutti i passi: i tag aggiunti entrano nell'elenco di ogni passo e
        //           quelli tolti ne escono. Senza, Ctrl+Shift+Z (o Ctrl+Z) verso un passo con foto rimetteva
        //           l'elenco salvato li', e un tag scritto a galleria vuota spariva senza avviso.
        // ENGLISH: but the change holds for every step: the added tags go into each step's list and the
        //          removed ones leave it. Without this, Ctrl+Shift+Z (or Ctrl+Z) to a step with photos put
        //          back the list saved there, and a tag typed with an empty gallery vanished with no notice.
        // ITALIANO: senza badare alle maiuscole, come il resto del programma (vedi tagCase): «Foo» tolto e
        //           «foo» scritto finivano tutti e due nell'elenco di un passo, e Ctrl+Z mostrava
        //           ['Foo','foo']. Di ogni tag resta la grafia che il passo aveva gia'.
        // ENGLISH: regardless of case, like the rest of the program (see tagCase): "Foo" removed and "foo"
        //          typed both ended up in a step's list, and Ctrl+Z showed ['Foo','foo']. Each tag keeps
        //          the spelling the step already had.
        if (images.length === 0) {
            const tolti = registrato.filter(tag => !hasTagIgnoringCase(customProjectTags, tag));
            const aggiunti = customProjectTags.filter(tag => !hasTagIgnoringCase(registrato, tag));
            customTagsHistoryRef.current = customTagsHistoryRef.current.map(delPasso =>
                uniqueTagsIgnoringCase([...delPasso.filter(tag => !hasTagIgnoringCase(tolti, tag)), ...aggiunti]));
            elencoRegistratoRef.current = customProjectTags;
            return;
        }
        passoElencoChiestoRef.current = true;
        setImages(prev => [...prev]);
    }, [customProjectTags]);

    // ITALIANO: dentro il commit (useLayoutEffect), non in un compito dopo: il gestore MCP e
    //           updateImageTags aggiornano imagesRef subito, e un useEffect vecchio, girato dopo
    //           una chiamata MCP gia' in coda, rimetteva i tag di prima (la modifica dopo li
    //           riscriveva sopra e una modifica dell'AI spariva).
    // ENGLISH: inside the commit (useLayoutEffect), not in a later task: the MCP handler and
    //          updateImageTags update imagesRef at once, and a stale useEffect, run after an MCP
    //          call already queued, put the old tags back (the next change wrote over them and
    //          one of the AI's changes vanished).
    useLayoutEffect(() => { imagesRef.current = images; }, [images]);
    // ITALIANO: aspetta che React disegni le modifiche gia' chieste (setImages e il resto): chiede un disegno
    //           e riparte quando e' fatto. Serve al gestore MCP perche' un cambio delle trigger sia un passo
    //           suo della cronologia: due chiamate arrivate prima di un disegno finivano nello stesso passo, e
    //           un tag messo da add_tags insieme alla trigger uguale sembrava messo dalla trigger (togliendola
    //           a galleria vuota spariva da tutti i passi). Se il disegno non arriva entro 2 secondi riparte
    //           lo stesso, per non fermare l'AI.
    // ENGLISH: waits for React to draw the changes already asked for (setImages and the rest): it asks for a
    //          redraw and resumes when it is done. The MCP handler needs it so that a trigger change is a
    //          history step of its own: two calls arriving before a redraw ended up in the same step, and a
    //          tag added by add_tags together with the equal trigger looked put there by the trigger (removing
    //          it with an empty gallery took it out of every step). If the redraw does not come within 2
    //          seconds it resumes anyway, so as not to stop the AI.
    const attesaDisegnoRef = useRef<(() => void)[]>([]);
    const [giroDisegno, setGiroDisegno] = useState(0);
    // ITALIANO: l'attesa si chiude in un effetto passivo (useEffect), scritto DOPO l'effetto della cronologia, non
    //           in un effetto di disegno: per gli aggiornamenti che non vengono da un clic o da un tasto (le
    //           chiamate MCP arrivano dal processo principale) React 19 fa girare gli effetti passivi in un compito
    //           dopo, e chi aspettava ripartiva prima che il passo di quel disegno fosse registrato. Se nello
    //           stesso disegno la galleria si svuotava, la trigger messa a galleria vuota mancava dal passo vuoto, e
    //           Ctrl+Z seguito da Ctrl+Shift+Z la toglieva dal riquadro. Gli effetti passivi di un disegno girano
    //           tutti insieme e nell'ordine in cui sono scritti, e chi aspetta riparte (in un microtask) solo dopo.
    // ENGLISH: the wait ends in a passive effect (useEffect), written AFTER the history effect, not in a layout
    //          effect: for the updates that do not come from a click or a key (MCP calls come from the main
    //          process) React 19 runs the passive effects in a later task, and whoever waited resumed before the
    //          step of that redraw was recorded. If the gallery was emptied in the same redraw, the trigger set
    //          with an empty gallery was missing from the empty step, and Ctrl+Z followed by Ctrl+Shift+Z took it
    //          out of the box. The passive effects of a redraw run all together and in their written order, and
    //          whoever waits resumes (in a microtask) only afterwards.
    useEffect(() => { attesaDisegnoRef.current.splice(0).forEach(fatto => fatto()); }, [giroDisegno]);
    // ITALIANO: se in questo disegno e' cambiato SOLO l'elenco dei tag del progetto (l'import di un file di tag, i tag di un
    //           file aperto nell'editor, tutti e due dopo un `await`), l'effetto dell'elenco ha chiesto il suo passo con un
    //           setImages che React disegna solo al giro dopo: si aspetta un altro disegno finche' quel passo non e'
    //           registrato (passoElencoChiestoRef). Prima chi aspettava ripartiva subito, la trigger dell'AI entrava nello
    //           stesso disegno, e Ctrl+Z toglieva insieme la trigger e i tag importati. Il tetto resta di 2 secondi in tutto.
    // ENGLISH: if ONLY the project tag list changed in this redraw (importing a tag file, the tags of a file open in the
    //          editor, both after an `await`), the list effect asked for its step with a setImages that React draws only in
    //          the next round: another redraw is awaited until that step is recorded (passoElencoChiestoRef). Whoever waited
    //          used to resume at once, the AI's trigger went into the same redraw, and Ctrl+Z took away the trigger and the
    //          imported tags together. The cap stays 2 seconds in all.
    const aspettaDisegno = async () => {
        const limite = Date.now() + 2000;
        do {
            await new Promise<void>(ok => {
                const fatto = () => { clearTimeout(scadenza); ok(); };
                const scadenza = setTimeout(fatto, Math.max(0, limite - Date.now()));
                attesaDisegnoRef.current.push(fatto);
                setGiroDisegno(n => n + 1);
            });
        } while (passoElencoChiestoRef.current && Date.now() < limite);
    };

    // ITALIANO: cosa c'e' su disco per ogni foto (id -> l'ultimo originalTags visto), tenuto FUORI
    //           dalla cronologia. Ctrl+Z e Ctrl+Shift+Z lo rimettono sulle foto che riportano a
    //           schermo (vedi withLiveOriginalTags), anche su quelle che in quel momento non erano
    //           in galleria (Ctrl+Z oltre l'import, foto chiusa con la X): prima tornavano con il
    //           valore dell'import e risultavano "uguali al disco" dopo un salvataggio. Ogni
    //           scrittura di originalTags (import, Salva, il visualizzatore, l'editor di tag) passa
    //           da setImages, quindi da qui. Si svuota con la cronologia (Reset, Chiudi progetto).
    // ENGLISH: what is on disk for each photo (id -> the last originalTags seen), kept OUTSIDE the
    //          history. Ctrl+Z and Ctrl+Shift+Z put it on the photos they bring back on screen (see
    //          withLiveOriginalTags), also on those that were not in the gallery at that moment
    //          (Ctrl+Z past the import, a photo closed with the X): they used to come back with the
    //          import's value and count as "same as disk" after a save. Every write of originalTags
    //          (import, Save, the viewer, the tag editor) goes through setImages, hence through
    //          here. It is cleared together with the history (Reset, Close project).
    const discoNotoRef = useRef<Map<string, unknown>>(new Map());
    // ITALIANO: e, sempre fuori dalla cronologia, i tag del .txt letto all'import di ogni foto (id -> il
    //           primo originalTags visto, cioe' quello dell'import; gli id sono nuovi a ogni import), e
    //           quali tag di ogni foto della cronologia ci ha messo una trigger (vedi segnaTagDelleTrigger):
    //           servono a togliere una trigger a galleria vuota solo dove era li' come trigger.
    //           Il secondo e' una WeakMap sugli oggetti delle foto: se ne va con loro.
    // ENGLISH: and, still outside the history, the tags of the .txt read at each photo's import (id -> the
    //          first originalTags seen, i.e. the import's; ids are new at every import), and which tags
    //          of each history photo a trigger put there (see segnaTagDelleTrigger): they serve to remove
    //          a trigger with an empty gallery only where it was there as a trigger. The second is a
    //          WeakMap on the photo objects: it goes away with them.
    // ITALIANO: il primo si svuota con la cronologia: una cronologia vuota c'e' solo dopo Reset e
    //           Chiudi progetto (al montaggio l'effetto della cronologia registra subito il primo passo).
    // ENGLISH: the first is cleared with the history: an empty history only exists after Reset and
    //          Close project (on mount the history effect records the first step at once).
    const txtAllImportRef = useRef<Map<string, unknown>>(new Map());
    const tagDelleTriggerRef = useRef<WeakMap<object, string[]>>(new WeakMap());
    // ITALIANO: i tag che una foto della cronologia aveva prima di una trigger scritta a galleria vuota, che ne sposta e
    //           riscrive il tag uguale, e il ricordo del disco di quel momento (vedi handleGlobalTagsChange). WeakMap come sopra.
    // ENGLISH: the tags a history photo had before a trigger typed with an empty gallery, which moves and respells the
    //          equal tag, and the record of the disk at that moment (see handleGlobalTagsChange). A WeakMap as above.
    // ITALIANO: `parole` = le trigger scritte a galleria vuota da quando c'e' il ricordo.
    // ENGLISH: `parole` = the triggers typed with an empty gallery since the record exists.
    const tagPrimaDellaTriggerRef = useRef<WeakMap<object, { tags: string[]; disco: unknown; parole: string[] }>>(new WeakMap());
    useEffect(() => {
        images.forEach((foto: any) => discoNotoRef.current.set(foto.id, foto.originalTags));
    }, [images]);
    useEffect(() => {
        images.forEach((foto: any) => { if (!txtAllImportRef.current.has(foto.id)) txtAllImportRef.current.set(foto.id, foto.originalTags); });
    }, [images]);
    useEffect(() => {
        if (history.length === 0) txtAllImportRef.current.clear();
    }, [history]);

    // ITALIANO: PRESTAZIONI — copia "sempre aggiornata" della selezione, per far leggere lo stato ai
    //           gestori della galleria SENZA doverli ricreare ad ogni cambio di selezione (cosi' le
    //           card memorizzate non si ridisegnano tutte). Vedi GalleryCard piu' in basso.
    // ENGLISH: PERF — an always-current copy of the selection, so the gallery handlers can read the
    //          state WITHOUT being recreated on every selection change (keeping the memoized cards
    //          from all re-rendering). See GalleryCard below.
    const selectedForBulkRef = useRef<string[]>([]);
    useEffect(() => { selectedForBulkRef.current = selectedForBulk; }, [selectedForBulk]);

    // ITALIANO: quando la selezione in blocco si svuota (deseleziona tutto, si toglie l'ultima foto,
    //           si cestina/chiude/elimina l'ultima selezionata) azzero anche i tag "in preparazione".
    //           Prima restavano armati: riaprendo il pannello per un ALTRO gruppo di foto comparivano
    //           gia' pronti col tasto Conferma attivo, e un clic li applicava a foto sbagliate.
    // ENGLISH: when the bulk selection becomes empty (deselect-all, unticking the last photo,
    //          trashing/closing/deleting the last selected one) also clear the STAGED tags. They
    //          used to survive: reopening the panel for a DIFFERENT set of photos showed them already
    //          armed with Confirm live, and one click applied them to the wrong photos.
    useEffect(() => {
        if (selectedForBulk.length === 0 && stagedBulkTags.length > 0) setStagedBulkTags([]);
    }, [selectedForBulk.length, stagedBulkTags.length]);

    // ITALIANO: Backup automatico (debounce 1s) dei tag in localStorage — rete anti-crash: al
    //           re-import della cartella le modifiche non salvate vengono ripristinate.
    //           Contiene SOLO le foto con modifiche non salvate, con un'impronta per ogni cartella
    //           aperta (le regole e il perche' stanno in costruisciBackup). Quando non resta niente
    //           da salvare si cancella da solo; Reset lo cancella, Chiudi progetto ne toglie le
    //           cartelle in memoria e tiene quelle mai riaperte dopo un crash. Con la
    //           lista vuota all'avvio del programma (nessuna foto ancora entrata) non si tocca: e'
    //           proprio li' che serve il recupero dopo un crash. Dopo, una lista vuota vuol dire
    //           che l'utente ha chiuso tutte le foto, e il backup si ricalcola come sempre: prima
    //           restava, e chiudendo l'ultima foto con la X ("le modifiche andranno perse") le
    //           modifiche buttate via tornavano al caricamento successivo come "recuperate".
    // ENGLISH: Debounced (1s) automatic backup of the tags to localStorage — crash safety net:
    //          re-importing the folder restores unsaved edits.
    //          It holds ONLY the photos with unsaved edits, with one fingerprint per open folder
    //          (the rules and the why live in costruisciBackup). When nothing is left unsaved it
    //          removes itself; Reset removes it, Close project drops the folders in memory from it
    //          and keeps those never reopened after a crash. With an empty list at program
    //          start (no photo loaded yet) it is left alone: that is exactly when crash recovery is
    //          needed. Afterwards an empty list means the user closed every photo, and the backup is
    //          recomputed as always: it used to stay, and closing the last photo with the X ("the
    //          changes will be lost") brought the discarded edits back on the next load as
    //          "recovered".
    const backupConFotoRef = useRef(false);
    // ITALIANO: i lotti di import entrati in memoria in questa sessione (li aggiunge scriviBackupSubito):
    //           la sorgente di uno di loro che in memoria non c'e' piu' l'ha tolta un Ctrl+Z oltre
    //           l'import, non un crash, e lascia il backup (vedi sorgentiDaTenere).
    // ENGLISH: the import batches that entered memory in this session (scriviBackupSubito adds them):
    //          the source of one of them that is no longer in memory was removed by a Ctrl+Z past the
    //          import, not by a crash, and leaves the backup (see sorgentiDaTenere).
    const lottiSessioneRef = useRef<Set<string>>(new Set());
    // ITALIANO: il backup non entra piu' nel localStorage (troppe foto da salvare insieme): lo si dice
    //           e si chiede di salvare. Prima il rifiuto era muto. Una volta sola finche' non entra di
    //           nuovo: dopo una scrittura riuscita (backupPienoDettoRef torna false) la volta dopo che
    //           non entra lo si ridice. Prima lo si diceva una volta per tutta la sessione.
    // ENGLISH: the backup no longer fits in localStorage (too many photos to save at once): the user is
    //          told and asked to save. The refusal used to be silent. Once only until it fits again:
    //          after a successful write (backupPienoDettoRef back to false) the next time it does not
    //          fit the user is told again. It used to be said once for the whole session.
    const backupPienoDettoRef = useRef(false);
    const avvisoBackupPienoRef = useRef<() => void>(() => { });
    avvisoBackupPienoRef.current = () => { if (backupPienoDettoRef.current) return; backupPienoDettoRef.current = true; showNotification(t.backupTooBig, 'error'); };
    useEffect(() => {
        if (images.length > 0) backupConFotoRef.current = true;
        else if (!backupConFotoRef.current) return undefined;
        const handle = setTimeout(() => {
            const folder = (dirHandle && dirHandle.name) ? String(dirHandle.name) : '';
            const scritto = scriviBackupSubito(localStorage, images, fotoChiuseRef.current.values(), folder, globalTriggersRef.current, lottiSessioneRef.current, () => avvisoBackupPienoRef.current());
            if (scritto) backupPienoDettoRef.current = false;
        }, 1000);
        return () => clearTimeout(handle);
    }, [images, dirHandle]);

    // ITALIANO: CHIUSURA DELLA FINESTRA (X, Alt+F4). "Chiudi progetto" con modifiche non salvate
    //           chiede Salva e chiudi / Chiudi senza salvare / Annulla; la X invece chiudeva subito,
    //           e una modifica fatta meno di un secondo prima non finiva nemmeno nel backup (il suo
    //           timer moriva con la pagina). Ora alla chiusura il backup si scrive SUBITO e, in
    //           Electron, con modifiche non salvate la chiusura si ferma e compare la STESSA finestra
    //           a tre scelte: "Chiudi senza salvare" e un "Salva e chiudi" riuscito chiudono poi la
    //           finestra davvero (chiudiFinestraSeRichiesto). Electron ferma la chiusura in silenzio
    //           perche' il processo principale non ascolta 'will-prevent-unload'. Nell'anteprima del
    //           browser non si ferma niente: si scrive solo il backup. Con l'app smontata (schermata
    //           d'errore) l'ascolto non c'e' piu', e il pulsante che ricarica resta libero.
    // ENGLISH: CLOSING THE WINDOW (X, Alt+F4). "Close project" with unsaved edits asks Save and
    //          close / Close without saving / Cancel; the X instead closed at once, and an edit made
    //          less than a second earlier did not even reach the backup (its timer died with the
    //          page). Now on close the backup is written AT ONCE and, in Electron, with unsaved edits
    //          the close stops and the SAME three-choice dialog shows: "Close without saving" and a
    //          successful "Save and close" then really close the window (chiudiFinestraSeRichiesto).
    //          Electron stops the close silently because the main process does not listen for
    //          'will-prevent-unload'. In the browser preview nothing is stopped: only the backup is
    //          written. With the app unmounted (error screen) the listener is gone, and the button
    //          that reloads stays free.
    const permettiChiusuraRef = useRef(false);
    const chiusuraFinestraRef = useRef(false);
    // ITALIANO: l'editor dei file di tag ha modifiche non salvate (le segnala lui, onDirtyChange). La
    //           sua X chiede prima di buttarle; la X della finestra e Alt+F4 invece chiudevano subito
    //           e la bozza spariva, anche senza nessuna foto aperta. Ora, in Electron, la chiusura si
    //           ferma, l'editor resta in vista e un avviso dice di salvare o scartare prima. La
    //           finestra a tre scelte non va bene qui: il suo "Salva e chiudi" non salva l'editor.
    // ENGLISH: the tag file editor has unsaved edits (it reports them itself, onDirtyChange). Its X
    //          asks before throwing them away; the window's X and Alt+F4 instead closed at once and
    //          the draft was gone, with no photo open too. Now, in Electron, the close stops, the
    //          editor stays in view and a notice says to save or discard first. The three-choice
    //          dialog does not fit here: its "Save and close" does not save the editor.
    const tagEditorDirtyRef = useRef(false);
    const segnaEditorSporco = useCallback((sporco: boolean) => { tagEditorDirtyRef.current = sporco; }, []);
    const saveCloseDialogRef = useRef(saveCloseDialog);
    saveCloseDialogRef.current = saveCloseDialog;
    // ITALIANO: un salvataggio o un'esportazione sta scrivendo (isSaving). La X della finestra
    //           chiudeva anche a meta' archivio, senza chiedere niente se non c'erano modifiche, e
    //           l'archivio a meta' andava perso. Ora la PRIMA X durante una scrittura si ferma e
    //           avvisa; una seconda X chiude comunque (chiusuraInScritturaRef), cosi' un'esportazione
    //           bloccata non tiene la finestra aperta per sempre. Finita la scrittura si riparte da capo.
    // ENGLISH: a save or an export is writing (isSaving). The window's X closed even mid-archive,
    //          asking nothing when there were no edits, and the half-written archive was lost. Now the
    //          FIRST X during a write stops and warns; a second X closes anyway
    //          (chiusuraInScritturaRef), so a stuck export does not keep the window open forever. Once
    //          the write is over it starts again from scratch.
    const isSavingRef = useRef(isSaving);
    isSavingRef.current = isSaving;
    // ITALIANO: la domanda «Sovrascrivere?» aperta da confermaSovrascrittura (null se non ce n'e'): la
    //           finestra di conferma che le spetta e chi aspetta la risposta. isSaving e' acceso, ma non
    //           si sta scrivendo niente: si aspetta l'utente.
    // ENGLISH: the "Overwrite?" question opened by confermaSovrascrittura (null when there is none): its
    //          confirm dialog and whoever awaits the answer. isSaving is on, but nothing is being
    //          written: the user is awaited.
    // ITALIANO: `prima` = la finestra di conferma mostrata quando la domanda e' partita: un effetto
    //           rimasto indietro che la vede ancora non scambia lei per una finestra nuova.
    // ENGLISH: `prima` = the confirm dialog shown when the question started: an effect lagging behind
    //          that still sees it does not take it for a new dialog.
    // ITALIANO: `perSalva` = la domanda e' quella di «Salva Modifiche» (isSaving acceso da lei, nessuna
    //           scrittura in corso). Quella del visualizzatore puo' aprirsi mentre un'esportazione scrive.
    // ENGLISH: `perSalva` = the question is the one of "Save Changes" (isSaving turned on by it, no write
    //          in progress). The viewer's one can open while an export is writing.
    const domandaSovrascritturaRef = useRef<{ dialogo: any; prima: any; risolvi: (si: boolean) => void; perSalva: boolean } | null>(null);
    // ITALIANO: i .txt che un salvataggio SINGOLO («Salva file .txt» del visualizzatore, Salva dell'editor dei file di tag)
    //           sta rileggendo o scrivendo: isSaving non li conta. Con un disco lento non si vedeva niente, e un secondo
    //           clic o «Salva Modifiche» rileggeva il .txt gia' nuovo e lo confrontava col ricordo di prima: usciva
    //           «Sovrascrivere?», che dava la colpa a un altro programma, e poi «Foto non salvata» con il file giusto. Ora
    //           aspettano con l'avviso saveWaitForWrite. Un'altra foto, con un altro .txt, si puo' salvare intanto. Un ref
    //           a parte: isSavingRef si riscrive a ogni disegno.
    // ENGLISH: the .txt files a SINGLE save (the viewer's "Save .txt file", Save in the tag file editor) is reading back or
    //          writing: isSaving does not count them. With a slow disk nothing showed, and a second click or "Save Changes"
    //          read back the .txt already new and compared it with the earlier record: "Overwrite?" came up, blaming
    //          another program, and then "Photo not saved" while the file was right. Now they wait, with the
    //          saveWaitForWrite notice. Another photo, with another .txt, can be saved meanwhile. A ref of its own:
    //          isSavingRef is rewritten at every redraw.
    const scrittureSingoleRef = useRef<string[]>([]);
    const scritturaInCorso = (nomeTxt = ''): boolean => {
        return isSavingRef.current || (nomeTxt !== '' && scrittureSingoleRef.current.includes(nomeTxt.toLowerCase()));
    };
    // ITALIANO: segna il .txt e torna chi toglie il segno, a disegno fatto: chi salva dopo vede gia' il ricordo nuovo.
    // ENGLISH: marks the .txt and returns whoever removes the mark, once redrawn: the next save already sees the new record.
    const iniziaScritturaSingola = (nomeTxt: string): (() => void) => {
        const voce = nomeTxt.toLowerCase();
        scrittureSingoleRef.current = [...scrittureSingoleRef.current, voce];
        let finita = false;
        return () => {
            if (finita) return;
            finita = true;
            void aspettaDisegno().then(() => {
                const i = scrittureSingoleRef.current.indexOf(voce);
                scrittureSingoleRef.current = scrittureSingoleRef.current.filter((_, k) => k !== i);
            });
        };
    };
    // ITALIANO: con la domanda «Sovrascrivere?» del visualizzatore aperta non si scrive niente: si aspetta l'utente.
    // ENGLISH: with the viewer's "Overwrite?" question open nothing is being written: the user is awaited.
    const salvataggioSingoloInCorso = (): boolean => {
        return scrittureSingoleRef.current.length > 0 && !domandaSovrascritturaRef.current;
    };
    const confirmDialogRef = useRef(confirmDialog);
    confirmDialogRef.current = confirmDialog;
    // ITALIANO: lo stesso per il riepilogo dell'importazione (vedi handleDroppedFiles).
    // ENGLISH: the same for the import summary (see handleDroppedFiles).
    const importSummaryRef = useRef(importSummary);
    importSummaryRef.current = importSummary;
    const chiusuraInScritturaRef = useRef(false);
    if (!isSaving) chiusuraInScritturaRef.current = false;
    // ITALIANO: un'esportazione sta scrivendo il suo .zip su disco (createWritable): la seconda X non chiude
    //           subito ma chiede di interromperla (interruzioneEsportazioneRef, col timer di sicurezza), cosi'
    //           gira la pulizia di exportAllAsZip (abort e dataset.zip da 0 byte tolto). Prima la pagina moriva a
    //           meta' e il dataset.zip vuoto restava nella cartella scelta.
    // ENGLISH: an export is writing its .zip to disk (createWritable): the second X does not close at once but
    //          asks to interrupt it (interruzioneEsportazioneRef, with the safety timer), so exportAllAsZip's
    //          clean-up runs (abort and the 0-byte dataset.zip removed). The page used to die halfway and the
    //          empty dataset.zip stayed in the chosen folder.
    const esportazioneSuDiscoRef = useRef(false);
    const interruzioneEsportazioneRef = useRef<{ timer: any } | null>(null);
    // ITALIANO: lo stesso per «Salva Modifiche» mentre scrive i .txt di una cartella (`attivo`): la seconda X mette
    //           in `chiudi` la chiusura, performSave finisce il file in corso, non ne comincia altri e la chiama.
    //           Prima la pagina moriva fra la nascita del .txt (subito, da 0 byte) e il suo testo, e una foto che
    //           non ne aveva restava con un .txt vuoto, che ferma Kohya.
    // ENGLISH: the same for "Save Changes" while it writes a folder's .txt files (`attivo`): the second X puts the
    //          close in `chiudi`, performSave finishes the file in progress, starts no other and calls it. The page
    //          used to die between the birth of the .txt (at once, 0 bytes) and its text, and a photo that had none
    //          was left with an empty .txt, which stops Kohya.
    const salvataggioInCartellaRef = useRef<{ attivo: boolean; chiudi: (() => void) | null }>({ attivo: false, chiudi: null });
    // ITALIANO: lo stesso per "Annulla lo svuotamento" (ripristinoInCorsoRef): riprende prima le
    //           immagini e poi, con una seconda chiamata, i loro .txt. Chiudendo la finestra in mezzo
    //           le immagini tornavano nella cartella e i .txt restavano nel Cestino di Windows, senza
    //           un avviso. La prima X si ferma e avvisa; una seconda X chiude comunque.
    // ENGLISH: the same for "Undo the emptying" (ripristinoInCorsoRef): it takes the images back
    //          first and then, with a second call, their .txt files. Closing the window in between
    //          put the images back in the folder and left the .txt files in the Windows Recycle Bin,
    //          with no notice. The first X stops and warns; a second X closes anyway.
    const chiusuraInRipristinoRef = useRef(false);
    if (!ripristinoInCorso) chiusuraInRipristinoRef.current = false;
    // ITALIANO: lo stesso per "Svuota Cestino" e la cancellazione definitiva (isEmptyingTrash): tolgono
    //           una foto alla volta, prima l'immagine e poi il .txt. Chiudendo in mezzo le foto non
    //           ancora tolte restavano nella cartella e tornavano in galleria alla riapertura, senza
    //           un avviso. La prima X si ferma e avvisa; una seconda X chiude comunque.
    // ENGLISH: the same for "Empty Trash" and the permanent delete (isEmptyingTrash): they remove one
    //          photo at a time, the image first and then the .txt. Closing in between left the photos
    //          not removed yet in the folder, back in the gallery on reopening, with no notice. The
    //          first X stops and warns; a second X closes anyway.
    const svuotamentoInCorsoRef = useRef(isEmptyingTrash);
    svuotamentoInCorsoRef.current = isEmptyingTrash;
    // ITALIANO: quante volte il programma ha FINITO di togliere dal disco delle foto del cestino. Chi legge una
    //           cartella lo guarda all'inizio e alla fine: uno svuotamento cominciato e finito in mezzo non si vede
    //           dalla spia qui sopra, e il riepilogo contava foto che sul disco non c'erano piu'. Conta anche la fine di
    //           "Annulla lo svuotamento": letta in mezzo, la cartella aveva le immagini tornate senza i loro .txt.
    // ENGLISH: how many times the program has FINISHED removing the trash's photos from the disk. Whoever reads a
    //          folder looks at it at the start and at the end: an emptying begun and ended in between does not show
    //          in the flag above, and the summary counted photos no longer on disk. The end of "Undo the emptying" counts
    //          too: read in between, the folder had the images back without their .txt files.
    const svuotamentiRef = useRef(0);
    // ITALIANO: lo stesso per «Salva Modifiche»: `attivo` da quando rilegge i .txt a quando li ha scritti tutti, domanda
    //           «Sovrascrivere?» compresa; `finiti` = quante volte ha finito di scrivere. Con Reset (o la X su una foto)
    //           durante un salvataggio lento, la stessa cartella riaperta leggeva i .txt di prima: le foto entravano coi
    //           tag vecchi, segnate come salvate, e il disco aveva quelli nuovi. isSaving non basta: e' acceso anche
    //           durante un'esportazione, che i .txt non li cambia.
    // ENGLISH: the same for "Save Changes": `attivo` from when it reads the .txt files back to when it has written them all,
    //          "Overwrite?" question included; `finiti` = how many times it has finished writing. With Reset (or the X on a
    //          photo) during a slow save, the same folder reopened read the earlier .txt files: the photos came in with the
    //          old tags, marked as saved, while the disk held the new ones. isSaving is not enough: it is on during an
    //          export too, which does not change the .txt files.
    const salvaTxtRef = useRef({ attivo: false, finiti: 0 });
    const chiusuraInSvuotamentoRef = useRef(false);
    if (!isEmptyingTrash) chiusuraInSvuotamentoRef.current = false;
    useEffect(() => {
        const allaChiusura = (e: BeforeUnloadEvent) => {
            // ITALIANO: l'utente ha gia' deciso (salvato, o chiuso senza salvare): si chiude e basta.
            // ENGLISH: the user already decided (saved, or closed without saving): just close.
            if (permettiChiusuraRef.current) return;
            // ITALIANO: un tag o una trigger scritti senza Invio stanno solo nella casella (TagInput): la X non le toglie
            //           il fuoco, e se non c'era altro da salvare il programma si chiudeva senza chiedere niente e la
            //           parola si perdeva. Entrano adesso, come premendo Invio (non con blur(), che a finestra non
            //           attiva non fa niente): foto e trigger cambiano subito in imagesRef e globalTriggersRef, quindi
            //           il backup e il controllo qui sotto li vedono gia'.
            // ENGLISH: a tag or a trigger typed without Enter lives only in the box (TagInput): the X does not take the
            //          focus from it, and when there was nothing else to save the program closed asking nothing and the
            //          word was lost. They go in now, as if pressing Enter (not with blur(), which does nothing when the
            //          window is not active): photos and triggers change at once in imagesRef and globalTriggersRef, so
            //          the backup and the check below already see them.
            const casella: any = (window as any).electronAPI && typeof document !== 'undefined' ? document.activeElement : null;
            if (casella && typeof casella.matches === 'function' && casella.matches('input[data-tag-input]') && casella.value.trim()) {
                casella.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
            }
            const lista = imagesRef.current;
            const editorSporco = tagEditorDirtyRef.current;
            // ITALIANO: con l'elenco vuoto il backup si riscrive lo stesso se nella sessione c'erano
            //           foto (backupConFotoRef, come l'effetto col timer): chiusa l'ultima foto con la X
            //           e la finestra entro un secondo, il timer moriva con la pagina e le modifiche
            //           buttate via tornavano come "recuperate". All'avvio (nessuna foto) non si tocca.
            // ENGLISH: with an empty list the backup is still rewritten when the session had photos
            //          (backupConFotoRef, as the timer effect does): with the last photo closed with the
            //          X and the window within a second, the timer died with the page and the discarded
            //          edits came back as "recovered". At start-up (no photo) it is left alone.
            const conFoto = lista.length > 0 || backupConFotoRef.current;
            if (!conFoto && !editorSporco) return;
            const folder = (dirHandle && dirHandle.name) ? String(dirHandle.name) : '';
            if (conFoto) scriviBackupSubito(localStorage, lista, fotoChiuseRef.current.values(), folder, globalTriggersRef.current, lottiSessioneRef.current);
            if (!(window as any).electronAPI) return;
            // ITALIANO: una scrittura in corso (vedi isSavingRef): la prima X si ferma e avvisa. Con la
            //           domanda «Sovrascrivere?» aperta non si scrive niente: si aspetta la risposta, e
            //           l'avviso lo dice (prima diceva di aspettare la barra, che non spariva da sola).
            // ENGLISH: a write in progress (see isSavingRef): the first X stops and warns. With the
            //          "Overwrite?" question open nothing is being written: the answer is awaited, and
            //          the notice says so (it used to say to wait for the bar, which never went away).
            if (isSavingRef.current && !chiusuraInScritturaRef.current) {
                e.preventDefault();
                e.returnValue = false;
                chiusuraInScritturaRef.current = true;
                // ITALIANO: solo la domanda di «Salva Modifiche» vuol dire "non si scrive niente"; con quella
                //           del visualizzatore isSaving e' di un'altra scrittura (un'esportazione), che e' vera.
                // ENGLISH: only the "Save Changes" question means "nothing is being written"; with the
                //          viewer's one isSaving belongs to another write (an export), which is real.
                const avviso = domandaSovrascritturaRef.current && domandaSovrascritturaRef.current.perSalva ? t.closeWhileAsking : t.closeWhileWriting;
                setTimeout(() => showNotification(avviso, 'info'), 0);
                return;
            }
            // ITALIANO: un "Annulla lo svuotamento" in corso (vedi chiusuraInRipristinoRef).
            // ENGLISH: an "Undo the emptying" in progress (see chiusuraInRipristinoRef).
            if (ripristinoInCorsoRef.current && !chiusuraInRipristinoRef.current) {
                e.preventDefault();
                e.returnValue = false;
                chiusuraInRipristinoRef.current = true;
                setTimeout(() => showNotification(t.closeWhileRestoring, 'info'), 0);
                return;
            }
            // ITALIANO: uno svuotamento del cestino in corso (vedi chiusuraInSvuotamentoRef).
            // ENGLISH: a trash emptying in progress (see chiusuraInSvuotamentoRef).
            if (svuotamentoInCorsoRef.current && !chiusuraInSvuotamentoRef.current) {
                e.preventDefault();
                e.returnValue = false;
                chiusuraInSvuotamentoRef.current = true;
                setTimeout(() => showNotification(t.closeWhileEmptying, 'info'), 0);
                return;
            }
            // ITALIANO: prima la bozza dell'editor (vedi tagEditorDirtyRef); le foto si chiedono alla X dopo.
            // ENGLISH: the editor's draft first (see tagEditorDirtyRef); the photos are asked at the next X.
            if (editorSporco) {
                e.preventDefault();
                e.returnValue = false;
                setTimeout(() => { setIsTagEditorOpen(true); showNotification(t.tagEditorUnsavedOnWindowClose, 'info'); }, 0);
                return;
            }
            // ITALIANO: seconda X durante una scrittura o un ripristino: si chiude, come promettono i due
            //           avvisi. Durante "Salva modifiche" le foto risultano salvate solo alla fine, quindi
            //           qui c'erano sempre modifiche: si apriva la finestra a tre scelte e il suo "Salva e
            //           chiudi" diceva di riprovare dopo. Le modifiche sono gia' nel backup (sopra).
            // ENGLISH: second X during a write or a restore: it closes, as both notices promise. During
            //          "Save changes" the photos count as saved only at the end, so there were always
            //          edits here: the three-choice dialog opened and its "Save and close" said to try
            //          again later. The edits are already in the backup (above).
            // ITALIANO: seconda X mentre un'esportazione scrive il .zip su disco: la chiusura aspetta che la scrittura
            //           si fermi e butti il file a meta' (vedi esportazioneSuDiscoRef); se entro 3 secondi non si ferma
            //           (disco bloccato) si chiude comunque. Una terza X chiude subito.
            // ENGLISH: second X while an export writes the .zip to disk: the close waits for the write to stop and
            //          throw away the half-written file (see esportazioneSuDiscoRef); if it has not stopped within 3
            //          seconds (stuck disk) it closes anyway. A third X closes at once.
            if (isSavingRef.current && esportazioneSuDiscoRef.current && !interruzioneEsportazioneRef.current) {
                e.preventDefault();
                e.returnValue = false;
                interruzioneEsportazioneRef.current = { timer: setTimeout(() => { if (!interruzioneEsportazioneRef.current) return; interruzioneEsportazioneRef.current = null; permettiChiusuraRef.current = true; window.close(); }, 3000) };
                return;
            }
            // ITALIANO: lo stesso durante «Salva Modifiche» su una cartella (vedi salvataggioInCartellaRef).
            // ENGLISH: the same during "Save Changes" on a folder (see salvataggioInCartellaRef).
            const salvataggio = salvataggioInCartellaRef.current;
            if (isSavingRef.current && salvataggio.attivo && !salvataggio.chiudi) {
                e.preventDefault();
                e.returnValue = false;
                let fatto = false;
                const chiudi = () => { if (fatto) return; fatto = true; clearTimeout(timer); permettiChiusuraRef.current = true; window.close(); };
                const timer = setTimeout(chiudi, 3000);
                salvataggio.chiudi = chiudi;
                return;
            }
            if (isSavingRef.current || ripristinoInCorsoRef.current || svuotamentoInCorsoRef.current) return;
            if (!modificheNonSalvate(lista, globalTriggersRef.current)) return;
            e.preventDefault();
            // ITALIANO: come chiede la guida di Electron: returnValue esplicito, non solo preventDefault.
            // ENGLISH: as Electron's guide asks: an explicit returnValue, not just preventDefault.
            e.returnValue = false;
            chiusuraFinestraRef.current = true;
            // ITALIANO: l'editor (senza modifiche, a questo punto) si mette via: la finestra a tre
            //           scelte sta sotto di lui e restava nascosta.
            // ENGLISH: the editor (with no edits, at this point) is put away: the three-choice dialog
            //          sits below it and stayed hidden.
            if (!saveCloseDialogRef.current.isOpen) setTimeout(() => { setIsTagEditorOpen(false); setSaveCloseDialog({ isOpen: true, isSaving: false }); }, 0);
            // ITALIANO: gia' aperta da "Chiudi progetto": un oggetto nuovo con lo stesso contenuto la fa
            //           ridisegnare, cosi' titolo e testo (che leggono chiusuraFinestraRef) passano a
            //           quelli del programma. Prima restava "Chiudere il progetto attuale?" e i tasti
            //           chiudevano il programma.
            // ENGLISH: already open from "Close project": a new object with the same content makes it
            //          redraw, so title and text (which read chiusuraFinestraRef) switch to the
            //          program's. It used to stay "Close the current project?" while the buttons closed
            //          the program.
            else setTimeout(() => setSaveCloseDialog(d => ({ ...d })), 0);
        };
        window.addEventListener('beforeunload', allaChiusura);
        return () => window.removeEventListener('beforeunload', allaChiusura);
    }, [dirHandle, t]);

    // ITALIANO: dopo "Chiudi senza salvare" o un "Salva e chiudi" riuscito: se la domanda era nata
    //           dalla X della finestra, la finestra si chiude davvero; se era nata da "Chiudi
    //           progetto", resta aperta come sempre.
    // ENGLISH: after "Close without saving" or a successful "Save and close": if the question came
    //          from the window's X, the window really closes; if it came from "Close project", it
    //          stays open as always.
    const chiudiFinestraSeRichiesto = () => {
        if (!chiusuraFinestraRef.current) return;
        chiusuraFinestraRef.current = false;
        permettiChiusuraRef.current = true;
        window.close();
    };

    // ITALIANO: Ctrl+Z e Ctrl+Shift+Z rimettono i tag del passo, ma non il ricordo di cosa c'e' su
    //           disco: quello resta l'ultimo noto (discoNotoRef, vedi withLiveOriginalTags).
    //           Prima, dopo un salvataggio, annullare riportava indietro anche lui e l'app diceva
    //           "niente da salvare" mentre il .txt conteneva ancora i tag appena tolti.
    // ENGLISH: Ctrl+Z and Ctrl+Shift+Z put back the step's tags, but not the record of what is on
    //          disk: that stays the last known one (discoNotoRef, see withLiveOriginalTags). After
    //          a save, undoing used to roll it back too, and the app said "nothing to save" while
    //          the .txt still held the tags just removed.
    // ITALIANO: si salta al passo piu' vicino DIVERSO da quello attuale (vedi nearestDifferentStep):
    //           le foto uscite dal disco lasciano passi identici, e un Ctrl+Z li' diceva "Azione
    //           annullata" senza cambiare niente. Se non c'e' un passo diverso, niente e nessun avviso.
    // ENGLISH: jump to the nearest step DIFFERENT from the current one (see nearestDifferentStep):
    //          photos that left the disk leave identical steps, and a Ctrl+Z there said "Action
    //          undone" without changing anything. With no different step: nothing, and no notice.
    // ITALIANO: e rimettono anche il riquadro delle trigger com'era in quel passo (triggerHistoryRef),
    //           tranne quando si torna alla galleria vuota di prima dell'import: una trigger scritta
    //           prima di importare non deve sparire per questo.
    // ENGLISH: and they also put the trigger box back as it was at that step (triggerHistoryRef),
    //          except when going back to the empty gallery from before the import: a trigger typed
    //          before importing must not vanish because of that.
    // ITALIANO: lo stesso per l'elenco dei tag del progetto (customTagsHistoryRef).
    // ENGLISH: the same for the project tag list (customTagsHistoryRef).
    const handleUndo = useCallback(() => {
        const passo = nearestDifferentStep(history, historyIndex, -1, { passi: triggerHistoryRef.current, attuali: globalTriggersRef.current },
            { passi: customTagsHistoryRef.current, attuali: customProjectTagsRef.current });
        if (passo >= 0) {
            isUndoRedoAction.current = true;
            setHistoryIndex(passo);
            // ITALIANO: le copie fatte per la galleria portano il segno dei tag delle trigger (vedi withLiveOriginalTags).
            // ENGLISH: the copies made for the gallery carry the trigger-tag mark (see withLiveOriginalTags).
            setImages(withLiveOriginalTags(history[passo], discoNotoRef.current, tagDelleTriggerRef.current));
            const triggerDelPasso = triggerHistoryRef.current[passo];
            if (triggerDelPasso && history[passo].length > 0) { globalTriggersRef.current = triggerDelPasso; setGlobalTriggers(triggerDelPasso); }
            const elencoDelPasso = customTagsHistoryRef.current[passo];
            if (elencoDelPasso && history[passo].length > 0) { elencoRegistratoRef.current = elencoDelPasso; setCustomProjectTags(elencoDelPasso); }
            setToast({ show: true, message: t.undoSuccess || "Azione annullata", type: 'info', id: Date.now() });
        }
    }, [history, historyIndex, t]);

    const handleRedo = useCallback(() => {
        let passo = nearestDifferentStep(history, historyIndex, 1, { passi: triggerHistoryRef.current, attuali: globalTriggersRef.current },
            { passi: customTagsHistoryRef.current, attuali: customProjectTagsRef.current });
        if (passo >= 0) {
            // ITALIANO: verso una galleria vuota (passi rimasti vuoti dopo uno svuotamento) si va all'ULTIMO passo
            //           vuoto della fila e se ne rimettono riquadro ed elenco: e' lo stato vero a galleria vuota (i
            //           cambi fatti li' valgono per tutti i passi). Prima si restava sul primo, senza rimettere
            //           niente: dopo Ctrl+Z e Ctrl+Shift+Z trigger ed elenco scritti prima dello svuotamento erano
            //           persi, e una trigger tolta tornava. Il passo 0 (prima dell'import) resta escluso.
            // ENGLISH: towards an empty gallery (steps left empty after an emptying) go to the LAST empty step of
            //          the run and put back its box and list: it is the real state with the empty gallery (changes
            //          made there hold for every step). It used to stop at the first one and put back nothing:
            //          after Ctrl+Z and Ctrl+Shift+Z the triggers and list typed before the emptying were lost, and
            //          a removed trigger came back. Step 0 (before the import) stays excluded.
            const versoVuota = passo > 0 && history[passo].length === 0;
            if (versoVuota) while (passo + 1 < history.length && history[passo + 1].length === 0) passo++;
            isUndoRedoAction.current = true;
            setHistoryIndex(passo);
            // ITALIANO: come in handleUndo, con il segno dei tag delle trigger.  ENGLISH: as in handleUndo, with the trigger-tag mark.
            setImages(withLiveOriginalTags(history[passo], discoNotoRef.current, tagDelleTriggerRef.current));
            const triggerDelPasso = triggerHistoryRef.current[passo];
            if (triggerDelPasso && (history[passo].length > 0 || versoVuota)) { globalTriggersRef.current = triggerDelPasso; setGlobalTriggers(triggerDelPasso); }
            const elencoDelPasso = customTagsHistoryRef.current[passo];
            if (elencoDelPasso && (history[passo].length > 0 || versoVuota)) { elencoRegistratoRef.current = elencoDelPasso; setCustomProjectTags(elencoDelPasso); }
            setToast({ show: true, message: t.redoSuccess || "Azione ripristinata", type: 'info', id: Date.now() });
        }
    }, [history, historyIndex, t]);

    // ITALIANO: la finestra di aiuto "?" delle Impostazioni (vedi tastoAiuto): qui perche' il gestore
    //           di Ctrl+Z qui sotto la legge.
    // ENGLISH: the Settings "?" help window (see tastoAiuto): here because the Ctrl+Z handler below
    //          reads it.
    const [aiuto, setAiuto] = useState<AiutoImpostazioni | null>(null);
    // ITALIANO: i Ctrl+Z e Ctrl+Shift+Z che aspettano la cronologia (vedi cronologiaPronta) e il gestore dell'ultimo
    //           disegno, quello che li esegue: ricontrolla anche se intanto si e' aperta una finestra.
    // ENGLISH: the Ctrl+Z and Ctrl+Shift+Z waiting for the history (see cronologiaPronta) and the last redraw's
    //          handler, which runs them: it also checks again whether a dialog has opened meanwhile.
    const tastiAnnullaRef = useRef<KeyboardEvent[]>([]);
    const gestoreAnnullaRef = useRef<(e: KeyboardEvent) => void>(() => { });

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // ITALIANO: solo i campi dove si scrive testo tengono Ctrl+Z per se' (vedi isTextEditingElement):
            //           il cursore dello zoom no, e dopo averlo trascinato Ctrl+Z restava muto.
            // ENGLISH: only fields where text is typed keep Ctrl+Z for themselves (see isTextEditingElement):
            //          the zoom slider does not, and after dragging it Ctrl+Z stayed silent.
            // ITALIANO: e solo se hanno del testo (isTextEditingWithText): dopo Invio la casella dei tag
            //           resta vuota col fuoco, e Ctrl+Z non annullava il tag appena aggiunto.
            // ENGLISH: and only when they hold text (isTextEditingWithText): after Enter the tag box
            //          stays empty with the focus, and Ctrl+Z did not undo the tag just added.
            if (isTextEditingWithText(document.activeElement as any)) {
                return;
            }
            // ITALIANO: con una finestra aperta SOPRA il progetto, Ctrl+Z non lo tocca: nell'editor
            //           di tag (dopo la X su una pillola il fuoco torna alla pagina) annullava in
            //           silenzio l'ultima modifica del progetto dietro la finestra, e su una conferma
            //           cambiava le foto prima del "Conferma". Restano attivi galleria, visualizzatore,
            //           cestino e gestione dei tag del progetto, dove il progetto si vede. Vale anche
            //           per la finestra di aiuto "?" delle Impostazioni.
            // ENGLISH: with a dialog open OVER the project, Ctrl+Z leaves it alone: in the tag editor
            //          (after the X on a pill the focus goes back to the page) it silently undid the
            //          project's last edit behind the dialog, and on a confirmation it changed the
            //          photos before "Confirm". Gallery, viewer, trash and project tag manager keep
            //          it, as the project is in view there. The Settings "?" help window counts too.
            if (isTagEditorOpen || confirmDialog.isOpen || saveCloseDialog.isOpen || importSummary.isOpen
                || isApiKeyDialogOpen || isStatsOpen || !!exportChoice || updateAskOpen || !!updateFound || !!aiuto) {
                return;
            }
            // ITALIANO: con un'importazione di questo progetto in corso i due tasti aspettano, e lo si dice: le foto in
            //           arrivo sono state confrontate con quelle aperte all'inizio (vedi confermaImport), e un passo che ne
            //           riportava qualcuna in galleria la faceva entrare due volte.
            // ENGLISH: with an import of this project in progress the two keys wait, and the user is told: the photos coming
            //          in were compared with the open ones at the start (see confermaImport), and a step bringing one of
            //          them back to the gallery made it come in twice.
            if (e.ctrlKey && isLetterShortcut(e, 'z') && importInCorsoRef.current.some(v => v.progetto === progettoGenRef.current)) {
                e.preventDefault();
                showNotification(t.folderOpenBusy, 'info');
                return;
            }
            // ITALIANO: anche con una tastiera non latina (russa: "я"), vedi isLetterShortcut.
            // ENGLISH: also with a non-Latin keyboard (Russian: "я"), see isLetterShortcut.
            if (e.ctrlKey && e.shiftKey && isLetterShortcut(e, 'z')) {
                e.preventDefault();
                handleRedo();
            } else if (e.ctrlKey && isLetterShortcut(e, 'z')) {
                e.preventDefault();
                handleUndo();
            }
        };
        gestoreAnnullaRef.current = handleKeyDown;
        // ITALIANO: se l'ultima modifica non e' ancora un passo, il tasto si mette in fila e si riprova fra un compito
        //           e l'altro, uno alla volta e nell'ordine in cui sono stati premuti. Dopo 2 secondi parte lo
        //           stesso, per non lasciare il tasto muto.
        // ENGLISH: when the last change is not a step yet, the key queues up and is tried again between one task and
        //          the next, one at a time and in the order they were pressed. After 2 seconds it runs anyway, so
        //          the key does not stay silent.
        const ascolta = (e: KeyboardEvent) => {
            const fila = tastiAnnullaRef.current;
            if (!e.ctrlKey || !isLetterShortcut(e, 'z') || isTextEditingWithText(document.activeElement as any)
                || (fila.length === 0 && cronologiaPronta())) { handleKeyDown(e); return; }
            e.preventDefault();
            fila.push(e);
            if (fila.length > 1) return;
            let limite = Date.now() + 2000;
            const prova = () => {
                while (fila.length > 0) {
                    if (!cronologiaPronta() && Date.now() < limite) { setTimeout(prova, 0); return; }
                    gestoreAnnullaRef.current(fila.shift()!);
                    limite = Date.now() + 2000;
                }
            };
            setTimeout(prova, 0);
        };
        window.addEventListener('keydown', ascolta);
        return () => window.removeEventListener('keydown', ascolta);
    }, [handleUndo, handleRedo, isTagEditorOpen, confirmDialog.isOpen, saveCloseDialog.isOpen, importSummary.isOpen,
        isApiKeyDialogOpen, isStatsOpen, exportChoice, updateAskOpen, updateFound, aiuto]);

    const allUniqueTags = useMemo(() => {
        // ITALIANO: solo le foto in galleria: una foto nel cestino non porta piu' il suo vocabolario
        //           nell'elenco del progetto e nel suo export.
        // ENGLISH: only the photos in the gallery: a photo in the trash no longer brings its vocabulary
        //          into the project list and its export.
        const imgTags = images.filter(img => !img.isTrashed).flatMap(img => img.tags);
        return [...new Set([...imgTags, ...customProjectTags])].sort((a, b) => a.localeCompare(b));
    }, [images, customProjectTags]);

    const displayedImages = useMemo(() => {
        let sorted = [...images].filter(img => !img.isTrashed);
        // ITALIANO: RICERCA PER TAG (pagina principale). Uno o piu' termini separati da VIRGOLA (i tag
        //           possono contenere spazi, es. "open eyes", quindi NON divido sugli spazi). Un'immagine
        //           passa se contiene TUTTI i termini (confronto per sottostringa, non distingue maiuscole).
        //           Cosi' "Seleziona tutte" (che opera su displayedImages) seleziona SOLO le filtrate.
        // ENGLISH: TAG SEARCH (main page). One or more terms separated by COMMA (tags may contain spaces,
        //          e.g. "open eyes", so I do NOT split on spaces). An image passes if it contains ALL the
        //          terms (case-insensitive substring). This way "Select all" (which works on
        //          displayedImages) selects ONLY the filtered ones.
        const terms = tagSearch.split(',').map(perCercare).filter(Boolean);
        if (terms.length > 0) {
            sorted = sorted.filter(img => {
                const lower = (img.tags || []).map(perCercare);
                return terms.every(term => lower.some((tg: string) => tg.includes(term)));
            });
        }
        return applySort(sorted, sortOrder);
    }, [images, sortOrder, tagSearch]);

    // ITALIANO: lista usata dal VISUALIZZATORE. E' quella filtrata, ma se la foto aperta e' appena
    //           uscita dal filtro (tipico: cerchi "smile", apri una foto e le TOGLI il tag "smile")
    //           la tengo dentro finche' resta aperta. Prima spariva di colpo: la finestra grande si
    //           chiudeva da sola a meta' lavoro e si tornava alla griglia senza piu' frecce avanti
    //           e indietro. Cosi' invece si continua a sfogliare e si chiude quando si vuole.
    // ENGLISH: list used by the VIEWER. It is the filtered one, but if the open photo has just left
    //          the filter (typical: search "smile", open a photo and REMOVE its "smile" tag) I keep
    //          it in while it stays open. It used to vanish at once: the big window closed by itself
    //          mid-task and dropped the user back on the grid with no next/prev arrows. Now browsing
    //          continues and the window closes when the user decides.
    //           Le foto uscite dal filtro vengono TRATTENUTE per tutta la sessione del
    //           visualizzatore, non solo finche' sono quella aperta. Trattenendo la sola aperta,
    //           premendo Avanti la foto spariva dall'elenco e Indietro non ci tornava piu' sopra:
    //           saltava a un'altra e il contatore calava da solo, come se fosse stata cancellata.
    //           L'elenco torna quello normale quando si chiude il visualizzatore.
    // ENGLISH: photos that left the filter are HELD for the whole viewer session, not only while
    //          they are the open one. Holding just the open photo meant that pressing Next made it
    //          drop out of the list, so Back no longer returned to it: it skipped to another one and
    //          the counter went down by itself, as if the photo had been deleted. The list goes back
    //          to normal when the viewer is closed.
    const [trattenuteNelVisualizzatore, setTrattenuteNelVisualizzatore] = useState<string[]>([]);
    useEffect(() => {
        if (!selectedImageId) {
            setTrattenuteNelVisualizzatore(prev => (prev.length > 0 ? [] : prev));
            return;
        }
        const visibili = new Set(displayedImages.map(img => img.id));
        setTrattenuteNelVisualizzatore(prev => {
            // ITALIANO: una foto che RIENTRA nel filtro (le si rimette il tag cercato) non ha piu'
            //           bisogno di essere trattenuta: la tolgo, cosi' l'elenco resta corto.
            // ENGLISH: a photo that comes BACK into the filter (the searched tag is put back) no
            //          longer needs holding: I drop it, keeping the list short.
            const ripulito = prev.filter(id => !visibili.has(id));
            const serve = !visibili.has(selectedImageId);
            const finale = serve && !ripulito.includes(selectedImageId) ? [...ripulito, selectedImageId] : ripulito;
            return finale.length === prev.length && finale.every((id, i) => id === prev[i]) ? prev : finale;
        });
    }, [selectedImageId, displayedImages]);

    const lightboxImages = useMemo(() => {
        if (!selectedImageId) return displayedImages;
        const visibili = new Set(displayedImages.map(img => img.id));
        const idsFuori = [...new Set([...trattenuteNelVisualizzatore, selectedImageId])].filter(id => !visibili.has(id));
        if (idsFuori.length === 0) return displayedImages;
        // ITALIANO: PRESTAZIONI — indice per id costruito UNA volta. Prima ogni foto trattenuta
        //           veniva cercata scorrendo tutto l'elenco: sfogliando a lungo una ricerca su
        //           migliaia di foto il costo cresceva a ogni modifica dei tag, e il visualizzatore
        //           rallentava man mano che si lavorava.
        // ENGLISH: PERF — an id index built ONCE. Every held photo used to be located by scanning
        //          the whole list: browsing a long search over thousands of photos made the cost grow
        //          with every tag edit, and the viewer got slower the more the user worked.
        const perId = new Map(images.map(img => [img.id, img]));
        const fuori = idsFuori
            .map(id => perId.get(id))
            .filter(img => img && !img.isTrashed);
        if (fuori.length === 0) return displayedImages;
        return applySort([...displayedImages, ...fuori], sortOrder);
    }, [displayedImages, images, selectedImageId, sortOrder, trattenuteNelVisualizzatore]);

    // ITALIANO: la foto aperta nel visualizzatore non c'e' piu' o e' nel cestino (Ctrl+Z, Ctrl+Shift+Z
    //           o un annullamento oltre l'import): il visualizzatore si chiude davvero, come fanno
    //           "Sposta nel cestino" e la X. Prima spariva ma l'app lo credeva ancora aperto: un tag
    //           suggerito finiva sulla foto nascosta nel cestino invece che sulle foto selezionate,
    //           Esc non rispondeva e ripristinando la foto il visualizzatore si riapriva da solo.
    // ENGLISH: the photo open in the viewer is gone or in the trash (Ctrl+Z, Ctrl+Shift+Z or an undo
    //          past the import): the viewer really closes, as "Move to trash" and the X do. It used to
    //          vanish while the app still believed it open: a suggested tag landed on the photo hidden
    //          in the trash instead of the selected photos, Esc did not answer and restoring the photo
    //          reopened the viewer by itself.
    useEffect(() => {
        if (selectedImageId && !images.some(img => img.id === selectedImageId && !img.isTrashed)) setSelectedImageId(null);
    }, [selectedImageId, images]);

    // ITALIANO: lo stesso per la selezione in blocco: una foto che non c'e' piu' o che e' nel
    //           cestino (Ctrl+Z, Ctrl+Shift+Z, un annullamento oltre l'import) esce dalla
    //           selezione. Prima restava: il pannello la contava ("foto selezionate: 2" con una sola
    //           a schermo), le pillole "presenti su alcune" mostravano i suoi tag e Conferma diceva
    //           un numero piu' basso. Le foto nascoste solo dalla ricerca restano selezionate. Se non
    //           cambia niente si tiene lo stesso elenco, cosi' le card non si ridisegnano.
    // ENGLISH: the same for the bulk selection: a photo that is gone or in the trash (Ctrl+Z,
    //          Ctrl+Shift+Z, an undo past the import) leaves the selection. It used to stay: the
    //          panel counted it ("selected photos: 2" with one on screen), the "on some" pills
    //          showed its tags and Confirm said a lower number. Photos hidden only by the search
    //          stay selected. When nothing changes the same list is kept, so the cards are not
    //          redrawn.
    useEffect(() => {
        setSelectedForBulk(prev => {
            if (prev.length === 0) return prev;
            const fotoNelProgetto = new Set(images.filter(img => !img.isTrashed).map(img => img.id));
            const restano = prev.filter(id => fotoNelProgetto.has(id));
            return restano.length === prev.length ? prev : restano;
        });
    }, [images]);

    const trashedImages = useMemo(() => images.filter(img => img.isTrashed), [images]);
    // ITALIANO: le foto del progetto, cioe' quelle fuori dal cestino: il contatore della barra le
    //           conta cosi' con e senza ricerca, come la galleria e le Statistiche. Senza ricerca
    //           contava anche le foto nel cestino ("5 immagini aperte" sopra una galleria di 3).
    // ENGLISH: the project's photos, i.e. those outside the trash: the bar counter counts them this
    //          way with and without a search, like the gallery and Statistics. Without a search it
    //          counted the trashed photos too ("5 images opened" above a gallery of 3).
    const fotoAttive = images.length - trashedImages.length;

    // ITALIANO: PRESTAZIONI — selezione come Set per un test O(1) "questa foto e' selezionata?".
    //           Serve alle card memorizzate della galleria (prop booleana isSelected).
    // ENGLISH: PERF — selection as a Set for an O(1) "is this photo selected?" test. Used by the
    //          memoized gallery cards (isSelected boolean prop).
    const selectedForBulkSet = useMemo(() => new Set(selectedForBulk), [selectedForBulk]);

    // ITALIANO: quante foto SELEZIONATE non sono piu' visibili per via della ricerca per tag. La
    //           selezione sopravvive di proposito al cambio di filtro (come in qualsiasi programma),
    //           ma i tag in blocco finiscono anche su quelle nascoste: senza avviso si rischiava di
    //           credere di taggare le 30 foto a schermo mentre se ne stavano taggando 150 invisibili.
    //           Il pannello lo dice chiaramente prima della conferma.
    // ENGLISH: how many SELECTED photos are no longer visible because of the tag search. The
    //          selection deliberately survives a filter change (as in any program), but bulk tags
    //          also land on the hidden ones: with no warning one could believe they were tagging the
    //          30 photos on screen while actually tagging 150 invisible ones. The panel now says so
    //          plainly before the confirmation.
    //           Conto SOLO le foto che riceveranno davvero i tag: presenti e non cestinate. Prima
    //           bastava "non visibile", ma displayedImages esclude gia' le cestinate, quindi una
    //           foto tornata nel cestino (per esempio con Annulla) veniva contata come "nascosta
    //           dalla ricerca" e l'avviso prometteva tag che applyBulkTags non avrebbe mai scritto.
    // ENGLISH: I count ONLY the photos that will really receive the tags: present and not trashed.
    //          It used to be enough to be "not visible", but displayedImages already excludes
    //          trashed ones, so a photo sent back to the trash (e.g. by Undo) was counted as
    //          "hidden by the search" and the warning promised tags applyBulkTags would never write.
    // ITALIANO: forma UNICA per tutti i tasti del pannello di selezione (Elimina / Annulla /
    //           Conferma): stessa altezza, stessi angoli, stessa ombra e stesso peso del testo,
    //           come i tasti grandi della barra comandi. Cambia solo il COLORE, che e' l'unica
    //           cosa che deve distinguerli. Tenerla in un posto solo evita che col tempo tornino
    //           ad avere aspetti diversi fra loro.
    // ENGLISH: ONE shape for every button in the selection panel (Delete / Cancel / Confirm): same
    //          height, corners, shadow and text weight as the big command-bar buttons. Only the
    //          COLOUR changes, which is the only thing that should tell them apart. Keeping it in
    //          one place stops them from drifting apart again over time.
    const bulkPanelBtn = 'h-[34px] shrink-0 flex justify-center items-center gap-2 px-4 rounded-xl shadow-md font-semibold transition-all active:scale-95 whitespace-nowrap text-xs';

    // ITALIANO: stessa idea per i quattro tasti del pannello "tutti i tag del progetto" (elimina
    //           tutti / pulisci inutilizzati / esporta / importa): forma unica, cambia solo il
    //           colore. Prima due erano a tinta piena con ombra e due piatti col bordo, e sembravano
    //           appartenere a schermate diverse.
    // ENGLISH: same idea for the four buttons of the "all project tags" panel (delete all / clean
    //          unused / export / import): one shape, only the colour changes. Two used to be solid
    //          with a shadow and two flat with a border, so they looked like they belonged to
    //          different screens.
    const tagPanelBtn = 'flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-bold text-white shadow-md border-0 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed';

    const hiddenSelectedCount = useMemo(() => {
        if (selectedForBulk.length === 0) return 0;
        const attive = new Set(images.filter(img => !img.isTrashed).map(img => img.id));
        const visibili = new Set(displayedImages.map(img => img.id));
        return selectedForBulk.filter(id => attive.has(id) && !visibili.has(id)).length;
    }, [selectedForBulk, displayedImages, images]);

    const sortedTrashedImages = useMemo(() => {
        return applySort([...trashedImages], trashSortOrder);
    }, [trashedImages, trashSortOrder]);

    // ITALIANO: `id` distingue ogni notifica, anche con lo stesso testo: da li' Toast fa ripartire
    //           i suoi 4 secondi (vedi Toast in components/ui.tsx).
    // ENGLISH: `id` tells every notification apart, even with the same text: Toast restarts its
    //          4 seconds from it (see Toast in components/ui.tsx).
    const showNotification = (message: string, type = 'info') => setToast({ show: true, message, type, id: Date.now() });

    // ITALIANO: SCELTA AUTOMATICA DEL MODELLO AI
    //   Quali modelli esistano lo dice Google, non questo file: cosi' il programma non resta
    //   legato a una sigla che un giorno Google chiude, e chi la usava non si ritrova l'AI
    //   rotta senza capire perche'. La regola di scelta, e il motivo per cui ogni candidato
    //   viene PROVATO prima di essere adottato, stanno in geminiService. Qui c'e' solo il
    //   QUANDO: una volta al giorno all'avvio, e subito quando il modello di adesso risponde
    //   "non esisto".
    //   Nota sulla privacy: si parte solo con l'AI accesa E la chiave presente. Chi non usa
    //   l'AI non fa partire nessun collegamento, e quella promessa resta vera alla lettera.
    // ENGLISH: AUTOMATIC AI MODEL SELECTION
    //   Which models exist is Google's word, not this file's: that way the program is not tied
    //   to an id Google may retire one day, leaving whoever used it with a broken AI and no
    //   explanation. The selection rule, and why every candidate is PROBED before being
    //   adopted, live in geminiService. Here there is only the WHEN: once a day at startup,
    //   and immediately when the current model answers "I do not exist".
    //   Privacy note: this runs only with AI enabled AND a key present. Whoever does not use
    //   the AI starts no connection at all, and that promise stays true to the letter.
    const [modelliDisponibili, setModelliDisponibili] = useState<any[]>(() => {
        try {
            const grezzo = JSON.parse(localStorage.getItem('aiModelliTrovati') || '[]');
            return Array.isArray(grezzo) ? grezzo : [];
        } catch (_) { return []; }
    });
    const [controlloModelloInCorso, setControlloModelloInCorso] = useState(false);
    const [modelloControllatoIl, setModelloControllatoIl] = useState<number>(() => {
        const n = parseInt(localStorage.getItem('aiModelloControllatoIl') || '0', 10);
        return Number.isFinite(n) ? n : 0;
    });
    const controlloModelloRef = useRef(false);
    // ITALIANO: il modello che ha appena risposto "non esisto" (un oggetto nuovo a ogni errore, vedi l'effetto che ripara).
    // ENGLISH: the model that has just answered "I do not exist" (a new object for every error, see the repairing effect).
    const [riparaModello, setRiparaModello] = useState<{ modello: string } | null>(null);
    // ITALIANO: l'interruttore AI com'e' adesso, letto dal controllo dei modelli prima di partire e
    //           dopo ogni attesa: con l'AI spenta non si parla con Google (README), e la riparazione
    //           chiesta da una foto o il controllo di avvio non devono cambiare modello dopo.
    // ENGLISH: the AI switch as it is now, read by the model check before it starts and after every
    //          wait: with the AI off Google is not contacted (README), and a repair asked by a photo
    //          or the startup check must not switch the model afterwards.
    const aiEnabledRef = useRef(aiEnabled);
    aiEnabledRef.current = aiEnabled;

    // ITALIANO: TUTTI I MODELLI DELLA CHIAVE, PROVATI. L'esito della prova vale per UNA chiave:
    //           con un'altra chiave i modelli utilizzabili possono essere diversi. Per questo si
    //           salva con un'impronta della chiave (16 cifre del suo SHA-256, mai la chiave) e lo
    //           si mostra solo se l'impronta e' quella della chiave di adesso.
    // ENGLISH: ALL THE KEY'S MODELS, PROBED. The probe's outcome holds for ONE key: with another
    //          key the usable models may differ. So it is saved with a fingerprint of the key (16
    //          digits of its SHA-256, never the key itself) and shown only when the fingerprint is
    //          the current key's.
    type ProvaSalvata = { impronta: string; il: number; modelli: ModelloChiave[] };
    const [modelliChiave, setModelliChiave] = useState<ProvaSalvata | null>(() => {
        try {
            const g = JSON.parse(localStorage.getItem('aiModelliChiave') || 'null');
            return g && typeof g.impronta === 'string' && Array.isArray(g.modelli) ? g : null;
        } catch (_) { return null; }
    });
    const [improntaChiave, setImprontaChiave] = useState('');
    const [provaModelliStato, setProvaModelliStato] = useState<{ fatti: number; totale: number } | null>(null);
    // ITALIANO: la parte "Avanzate" delle Impostazioni AI (controlli dei modelli e Come tagga) e'
    //           chiusa di serie: in vista restano solo chiave e modello. Si apre da sola mentre una
    //           prova o un controllo e' in corso, cosi' l'avanzamento si vede.
    // ENGLISH: the "Advanced" part of the AI settings (model checks and How it tags) is closed by
    //          default: only key and model stay in view. It opens by itself while a probe or a check
    //          is running, so the progress shows.
    const [aiAvanzate, setAiAvanzate] = useState(false);
    // ITALIANO: le spiegazioni lunghe delle Impostazioni non stanno piu' nel pannello: un tasto "?"
    //           accanto a ogni sezione le apre in una finestra. `aiutoRef` serve a non chiudere il
    //           pannello quando si clicca dentro la finestra (che sta fuori dal pannello).
    // ENGLISH: the long Settings explanations no longer sit in the panel: a "?" button next to each
    //          section opens them in a window. `aiutoRef` keeps the panel open when clicking inside
    //          the window (which lives outside the panel).
    // ITALIANO: lo stato `aiuto` e' dichiarato piu' in alto, prima del gestore di Ctrl+Z che lo legge.
    // ENGLISH: the `aiuto` state is declared further up, before the Ctrl+Z handler that reads it.
    const aiutoRef = useRef<HTMLDivElement>(null);
    // ITALIANO: come per Statistiche e tag del progetto (vedi ignoraAperturaTag): il secondo clic di un doppio clic su «?»,
    //           sulla guida di Claude Desktop o sull'interruttore del server MCP cadeva sullo sfondo e richiudeva la
    //           spiegazione, e quella del server MCP si apre da sola una volta soltanto. Sta sullo sfondo, che e' uno:
    //           vale per ogni pulsante che la apre.
    // ENGLISH: as for Statistics and the project tags (see ignoraAperturaTag): the second click of a double click on "?",
    //          on the Claude Desktop guide or on the MCP server switch landed on the backdrop and closed the explanation,
    //          and the MCP server one opens by itself only once. It sits on the backdrop, which is one: it covers every
    //          button that opens it.
    const ignoraAperturaAiuto = useIgnoraClicDiApertura(!!aiuto);
    useEffect(() => {
        if (!aiuto) return undefined;
        const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setAiuto(null); } };
        window.addEventListener('keydown', esc, true);
        return () => window.removeEventListener('keydown', esc, true);
    }, [aiuto]);
    const provaModelliRef = useRef<AbortController | null>(null);
    useEffect(() => {
        let vivo = true;
        if (!geminiApiKey || !globalThis.crypto?.subtle) { setImprontaChiave(''); return undefined; }
        globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(geminiApiKey)).then(h => {
            if (!vivo) return;
            setImprontaChiave(Array.from(new Uint8Array(h)).slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join(''));
        }).catch(() => { if (vivo) setImprontaChiave(''); });
        return () => { vivo = false; };
    }, [geminiApiKey]);
    const modelliProvati: ModelloChiave[] | null = modelliChiave && improntaChiave && modelliChiave.impronta === improntaChiave
        ? ultimeGenerazioni(modelliChiave.modelli) : null;
    // ITALIANO: i modelli che Google ha elencato in un controllo fatto DOPO la prova e che nella prova non
    //           c'erano: nella tendina stanno fra i «Non ancora provati». Prima «Controlla ora» annunciava un
    //           modello nuovo che li' non c'era, e per sceglierlo bisognava rifare tutta la prova. Restano fuori
    //           le versioni piu' vecchie di quelle mostrate (vedi ultimeGenerazioni). Stanno a parte: l'esito
    //           della prova e il suo riepilogo parlano solo di cio' che e' stato provato.
    // ENGLISH: the models Google listed in a check made AFTER the test and that the test did not have: in the
    //          dropdown they sit among the "Not tested yet" ones. "Check now" used to announce a new model that
    //          was not there, and picking it took running the whole test again. Versions older than those shown
    //          stay out (see ultimeGenerazioni). They are kept apart: the test's outcome and its summary only
    //          talk about what was tested.
    const versionePiuVecchia = (modelliProvati || []).map(m => versioneDi(m.id)).filter(v => v.length > 0).sort(confrontaVersioni)[0];
    const modelliUscitiDopo: ModelloChiave[] = modelliProvati && modelliChiave && versionePiuVecchia && modelloControllatoIl > modelliChiave.il
        ? modelliDisponibili.filter((m: any) => m && typeof m.id === 'string' && !modelliChiave.modelli.some(x => x.id === m.id) && confrontaVersioni(versioneDi(m.id), versionePiuVecchia) >= 0)
            .map((m: any) => ({ id: m.id, label: String(m.label || m.id), versione: versioneDi(m.id) })) : [];
    const modelliInTendina = modelliProvati && [...modelliProvati, ...modelliUscitiDopo];
    // ITALIANO: l'esito della prova per il modello in uso: quando c'e', vale piu' di quanto si
    //           indovina dal nome (un "pro" che risponde non e' "a pagamento" per questa chiave).
    // ENGLISH: the probe outcome for the model in use: when present it beats the guess from the
    //          name (a "pro" that answers is not "paid" for this key).
    const statoModelloInUso: StatoModello | undefined = modelliProvati?.find(m => m.id === aiModel)?.stato;
    // ITALIANO: aspetto delle schede nelle Impostazioni AI e MCP (solo stile, niente logica).
    // ENGLISH: look of the cards in the AI and MCP settings (style only, no logic).
    const schedaAi = `flex flex-col gap-2 p-2.5 rounded-xl border ${isDarkMode ? 'bg-gray-800/50 border-gray-700/70' : 'bg-white border-purple-100 shadow-sm'}`;
    const titoloSchedaAi = `flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${isDarkMode ? 'text-purple-300' : 'text-purple-700'}`;
    const pulsanteSchedaAi = `flex items-center justify-center gap-1.5 text-[10px] font-medium px-2 py-1.5 rounded-lg border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${isDarkMode ? 'border-gray-600 text-gray-200 bg-gray-700/40 hover:bg-gray-700' : 'border-purple-200 text-purple-800 bg-purple-50/60 hover:bg-purple-100'}`;
    const notaSchedaAi = `text-[9.5px] leading-snug ${isDarkMode ? 'text-gray-500' : 'text-gray-500'}`;
    // ITALIANO: il tasto "?" che apre la spiegazione di una sezione delle Impostazioni.
    // ENGLISH: the "?" button that opens the explanation of a Settings section.
    const tastoAiuto = (quale: AiutoImpostazioni) => (
        <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setAiuto(quale); }}
            title={`${t.helpButton} — ${testiAiuto[quale].titolo}`}
            aria-label={`${t.helpButton} — ${testiAiuto[quale].titolo}`}
            className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold leading-none border shrink-0 transition-colors ${isDarkMode ? 'border-gray-600 text-gray-400 hover:text-white hover:border-gray-400' : 'border-gray-300 text-gray-500 hover:text-gray-900 hover:border-gray-500'}`}
        >?</button>
    );
    // ITALIANO: cosa dice la finestra di ogni sezione: i testi che prima stavano nel pannello.
    // ENGLISH: what each section's window says: the texts that used to sit in the panel.
    const testiAiuto: Record<AiutoImpostazioni, { titolo: string; testi: string[] }> = {
        aggiornamenti: { titolo: t.updateCheckLabel, testi: [t.updateCheckHint] },
        ai: { titolo: t.aiSettings, testi: [t.aiCloudInfo, t.aiBetaHint] },
        modello: { titolo: t.aiModelLabel, testi: [t.aiModelAutoHint, t.aiProbeHint, t.aiModelLegend] },
        tagga: { titolo: t.aiCardTagging, testi: [t.aiRpmHint, t.aiSkipTaggedHint] },
        mcp: { titolo: t.mcpTitle, testi: [t.mcpHint, t.mcpDesktopNote, t.mcpClaudeCodeReconnect] },
        claudeDesktop: { titolo: t.mcpClaudeGuide, testi: [] },
    };

    // ITALIANO: IL MODELLO SCELTO A MANO RESTA FISSO. E' cio' che la spiegazione promette
    //           ("scegliendo un modello preciso, resta fisso quello") e prima non era vero: nel
    //           codice non c'era nessun blocco, e il controllo del giorno dopo scavalcava la
    //           scelta senza chiedere. Scegliendo "Automatico" il blocco si toglie.
    //           Chi arriva dalla 1.2.0 parte da Automatico: e' la scelta che si voleva di serie.
    // ENGLISH: A MODEL PICKED BY HAND STAYS FIXED. That is what the hint promises ("pick a
    //          specific model and that one stays fixed") and it used to be false: there was no
    //          lock in the code, and the next day's check overrode the choice without asking.
    //          Picking "Automatic" removes the lock. Anyone coming from 1.2.0 starts on
    //          Automatic: that is the intended default.
    const [aiModelloFissato, setAiModelloFissato] = useState<boolean>(() => localStorage.getItem('aiModelloFissato') === 'true');
    // ITALIANO: due ref che il controllo dei modelli legge DOPO le sue attese (lo stato che ha in
    //           mano e' quello di quando e' partito): il blocco com'e' adesso, e quante volte si e'
    //           scelto un modello a mano nella tendina.
    // ENGLISH: two refs the model check reads AFTER its awaits (the state it holds is the one from
    //          when it started): the lock as it is now, and how many times a model was picked by
    //          hand in the dropdown.
    const aiModelloFissatoRef = useRef(aiModelloFissato);
    const sceltaManualeRef = useRef(0);
    // ITALIANO: l'ultimo modello scelto a mano nella tendina: dopo le attese il controllo ha in mano
    //           il modello di quando e' partito, non quello in uso adesso.
    // ENGLISH: the last model picked by hand in the dropdown: after its awaits the check holds the
    //          model from when it started, not the one in use now.
    const ultimaSceltaRef = useRef('');
    useEffect(() => {
        aiModelloFissatoRef.current = aiModelloFissato;
        try { localStorage.setItem('aiModelloFissato', aiModelloFissato ? 'true' : 'false'); } catch (_) { }
    }, [aiModelloFissato]);

    // ITALIANO: `fissato` si passa esplicitamente quando lo stato sta per cambiare nello stesso
    //           clic (passaggio ad Automatico): React non l'avrebbe ancora aggiornato, e il
    //           controllo partirebbe credendo il modello ancora bloccato.
    // ENGLISH: `fissato` is passed explicitly when the state is about to change in the same
    //          click (switching to Automatic): React would not have updated it yet, and the
    //          check would run believing the model still locked.
    const controllaModello = async (rotto: boolean, dilloComunque: boolean, fissato: boolean = aiModelloFissato) => {
        // ITALIANO: il ref, non lo stato: due controlli in parallelo sprecherebbero chiamate e
        //           potrebbero scriversi addosso il modello scelto.
        // ENGLISH: the ref, not the state: two checks in parallel would waste calls and could
        //          overwrite each other's chosen model.
        if (controlloModelloRef.current) return;
        if (!aiEnabledRef.current) return;
        if (!geminiApiKey) { if (dilloComunque) showNotification(t.aiModelCheckFailed, 'error'); return; }
        controlloModelloRef.current = true;
        setControlloModelloInCorso(true);
        const scelteAllInizio = sceltaManualeRef.current;
        // ITALIANO: dopo ogni attesa si va avanti solo con l'AI ancora accesa e la STESSA chiave:
        //           tolta o cambiata nel frattempo, il controllo si ferma senza cambi ne' avvisi.
        // ENGLISH: after every wait it goes on only with the AI still on and the SAME key: if it
        //          was removed or changed meanwhile, the check stops with no changes and no notices.
        const ancoraValido = () => aiEnabledRef.current && geminiApiKeyRef.current === geminiApiKey;

        // ITALIANO: "ultimo controllo" si scrive SOLO quando Google ha dato una risposta vera.
        //           Prima si scriveva sempre, anche dopo un fallimento: le Impostazioni dicevano
        //           "controllato oggi" su un controllo mai riuscito, e il tentativo successivo
        //           aspettava 24 ore.
        // ENGLISH: "last check" is written ONLY when Google gave a real answer. It used to be
        //          written every time, even after a failure: Settings said "checked today" for a
        //          check that never succeeded, and the next attempt waited 24 hours.
        const segnaControllo = () => {
            const adesso = Date.now();
            setModelloControllatoIl(adesso);
            try { localStorage.setItem('aiModelloControllatoIl', String(adesso)); } catch (_) { }
        };
        const tieniElenco = (elenco: any[]) => {
            if (!elenco || elenco.length === 0) return;
            setModelliDisponibili(elenco);
            try { localStorage.setItem('aiModelliTrovati', JSON.stringify(elenco)); } catch (_) { }
        };

        // ITALIANO: la frase sul modello in uso che nessuno di piu' recente sostituisce. Se la prova dei modelli l'ha
        //           dato a pagamento o non adatto, si ripete quello che dice la scheda, non "sei gia' sul piu'
        //           recente" in verde. `provatoAdesso`: Google ha appena risposto bene, e vale quella prova.
        // ENGLISH: the sentence on the model in use when nothing newer replaces it. If the test found it paid or
        //          not suitable, what the card says is repeated, not a green "you are already on the
        //          newest". `provatoAdesso`: Google has just answered fine, and that test counts.
        const diModelloInUso = (id: string, provatoAdesso: boolean) => {
            const stato = provatoAdesso ? undefined : modelliProvati?.find(p => p.id === id)?.stato;
            if (stato === 'aPagamento') showNotification(t.aiModelPaidWarning, 'info');
            else if (stato === 'senzaAccesso' || stato === 'nonAdatto') showNotification(t.aiModelNotWorkingWarning, 'info');
            else showNotification(t.aiModelUpToDate.replace('{a}', id), 'success');
        };
        try {
            // ITALIANO: modello bloccato e ancora vivo: niente cambi da soli. Si aggiorna solo
            //           l'elenco nella tendina e, se lo si e' chiesto, si dice se ce n'e' uno piu'
            //           nuovo. Se invece il modello bloccato non esiste piu' (rotto), si ripara
            //           comunque: tenere un modello morto non e' rispettare una scelta.
            // ENGLISH: model locked and still alive: no changes on our own. Only the dropdown
            //          list is refreshed and, if asked, we say whether a newer one exists. If the
            //          locked model no longer exists (rotto), it is repaired anyway: keeping a
            //          dead model is not respecting a choice.
            if (fissato && !rotto) {
                const elenco = await elencaModelliRemoti(geminiApiKey);
                // ITALIANO: l'AI e' stata spenta (o la chiave tolta) mentre Google rispondeva: niente avvisi, niente cambi.
                // ENGLISH: the AI was switched off (or the key removed) while Google answered: no notices, no changes.
                if (!ancoraValido()) return;
                // ITALIANO: mentre Google rispondeva l'utente e' passato ad Automatico: il controllo
                //           chiesto da quel clic si e' perso (questo era in corso), quindi lo fa
                //           questo, proseguendo come Automatico. Prima diceva "ce n'e' uno piu'
                //           recente", segnava il controllo come fatto, e Automatico restava sul
                //           modello vecchio fino al giorno dopo.
                // ENGLISH: while Google was answering the user switched to Automatic: the check that
                //          click asked for was lost (this one was running), so this one does it,
                //          going on as Automatic. It used to say "a newer one is available", mark
                //          the check as done, and Automatic stayed on the old model until the next day.
                if (aiModelloFissatoRef.current) {
                    if (elenco.length === 0) {
                        if (dilloComunque) showNotification(t.aiModelCheckFailed, 'error');
                        return;
                    }
                    tieniElenco(elenco);
                    segnaControllo();
                    if (dilloComunque) {
                        // ITALIANO: "piu' recente" solo se la VERSIONE e' piu' alta. A parita' di
                        //           versione il flash pieno viene prima del lite nell'elenco: con
                        //           gemini-3.6-flash-lite bloccato si annunciava gemini-3.6-flash
                        //           come "piu' recente", ed e' la stessa 3.6.
                        // ENGLISH: "newer" only if the VERSION is higher. At equal version the full
                        //          flash comes before the lite in the list: with gemini-3.6-flash-lite
                        //          locked, gemini-3.6-flash was announced as "newer", and it is the
                        //          same 3.6.
                        // ITALIANO: un modello bloccato fuori dalla linea confrontata (un pro scelto dopo
                        //           "Prova i modelli recenti") non e' "il piu' recente della linea
                        //           gratuita": lo si dice fuori dal confronto e resta quello scelto.
                        // ENGLISH: a model locked outside the compared line (a pro picked after "Test
                        //          recent models") is not "the newest of the free line": it is said to
                        //          be outside the comparison and stays as chosen.
                        // ITALIANO: il modello in uso ADESSO: scelto a mano mentre Google rispondeva, e' quello
                        //           (ultimaSceltaRef, come nel ramo Automatico qui sotto). Prima l'avviso
                        //           parlava del modello di quando il controllo era partito.
                        // ENGLISH: the model in use NOW: picked by hand while Google was answering, it is
                        //          that one (ultimaSceltaRef, as in the Automatic branch below). The notice
                        //          used to speak of the model the check had started with.
                        const inUso = sceltaManualeRef.current !== scelteAllInizio ? ultimaSceltaRef.current : aiModel;
                        // ITALIANO: non si annuncia un modello che «Prova i modelli recenti», con questa chiave, ha gia'
                        //           scartato: la tendina lo mostra a pagamento o spento, e l'avviso la contraddiceva.
                        // ENGLISH: a model "Test recent models" already ruled out with this key is not announced: the
                        //          dropdown shows it as paid or turned off, and the notice contradicted it.
                        const nuovo = elenco.find(m => !['aPagamento', 'senzaAccesso', 'nonAdatto'].includes(modelliProvati?.find(p => p.id === m.id)?.stato || ''));
                        // ITALIANO: un modello in uso senza numero (gemini-helium) non si puo' dire piu' vecchio.
                        // ENGLISH: a model in use with no number (gemini-helium) cannot be called older.
                        if (nuovo && versioneDi(inUso).length > 0 && confrontaVersioni(versioneDi(nuovo.id), versioneDi(inUso)) > 0) showNotification(t.aiModelNewerAvailable.replace('{a}', nuovo.id), 'info');
                        else if (!elenco.some(m => m.id === inUso)) showNotification(t.aiModelOutsideFreeLine.replace('{a}', inUso), 'info');
                        else diModelloInUso(inUso, false);
                    }
                    return;
                }
                tieniElenco(elenco);
            }

            // ITALIANO: l'AI spenta a meta' ferma anche le prove non ancora partite, non solo il risultato.
            // ENGLISH: the AI switched off midway also stops the probes not yet started, not just the result.
            const esito = await aggiornaModelloAutomatico(geminiApiKey, aiModel, rotto, ancoraValido);
            if (!ancoraValido()) return;
            tieniElenco(esito.disponibili);
            if (esito.esito !== 'nonRaggiungibile' && esito.esito !== 'chiaveNonValida' && esito.esito !== 'progettoRifiutato' && esito.esito !== 'progettoDaVerificare' && esito.esito !== 'creditoFinito' && esito.esito !== 'occupato') segnaControllo();

            // ITALIANO: mentre Google rispondeva (da pochi secondi a qualche minuto: elenco e fino a tre prove da 60 s)
            //           l'utente ha scelto a mano un modello preciso, ed e' ancora bloccato: vale
            //           la sua scelta. Il risultato si mette da parte senza dire niente (l'elenco
            //           della tendina e' gia' aggiornato). Prima lo si applicava lo stesso: la
            //           scelta spariva, il blocco cadeva e l'avviso diceva "Prima:" col modello
            //           di prima della scelta. Se invece e' tornato su Automatico, il risultato vale.
            // ENGLISH: while Google was answering (seconds to a few minutes: the list and up to three 60 s probes)
            //          the user picked a specific model by hand, and it is still locked: their
            //          choice stands. The result is set aside without a word (the dropdown list is
            //          already refreshed). It used to be applied anyway: the choice vanished, the
            //          lock dropped and the notice said "Before:" with the model from before the
            //          pick. If they went back to Automatic instead, the result stands.
            if (sceltaManualeRef.current !== scelteAllInizio && aiModelloFissatoRef.current) return;

            // ITALIANO: "invariato" arriva anche senza nessuna prova, quando il modello di partenza e' gia' il primo
            //           dell'elenco (vedi aggiornaModelloAutomatico); in una riparazione la prova c'e' sempre.
            // ENGLISH: "invariato" also comes with no test at all, when the starting model is already the first in the
            //          list (see aggiornaModelloAutomatico); in a repair the test is always there.
            const provatoAdesso = rotto || esito.disponibili[0]?.id !== esito.modello || esito.cambiato;

            // ITALIANO: ...e se e' tornato su Automatico, il modello in uso e' quello scelto a mano
            //           (ultimaSceltaRef), non quello da cui il controllo e' partito. Prima si
            //           applicava solo un risultato "cambiato" rispetto alla partenza: partendo gia'
            //           dal piu' recente la risposta era "invariato", e Automatico restava sul modello
            //           vecchio scelto a mano fino al controllo del giorno dopo (il "torna su
            //           Automatico" della tendina, arrivato a controllo in corso, era stato scartato).
            //           Quando Google ha indicato un modello, si confronta con quello in uso e il
            //           cambio si annuncia nominando quello davvero sostituito.
            // ENGLISH: ...and if they went back to Automatic, the model in use is the hand-picked one
            //          (ultimaSceltaRef), not the one the check started from. Only a result "changed"
            //          against the start used to be applied: starting from the newest already, the
            //          answer was "unchanged", and Automatic stayed on the old hand-picked model until
            //          the next day's check (the dropdown's "back to Automatic", arriving while the
            //          check was running, had been dropped). When Google named a model, it is compared
            //          with the one in use and the switch is announced naming the one really replaced.
            if (sceltaManualeRef.current !== scelteAllInizio
                && (esito.esito === 'invariato' || esito.esito === 'aggiornato' || esito.esito === 'riparato')) {
                if (esito.modello !== ultimaSceltaRef.current) {
                    setAiModel(esito.modello);
                    setAiModelloFissato(false);
                    showNotification(t.aiModelSwitched.replace('{da}', ultimaSceltaRef.current).replace('{a}', esito.modello), 'info');
                } else if (dilloComunque) {
                    diModelloInUso(esito.modello, provatoAdesso);
                }
                return;
            }

            if (esito.cambiato) {
                // ITALIANO: il cambio si annuncia SEMPRE. Un modello nuovo puo' taggare in modo
                //           diverso, e se sei a meta' di un dataset e' una cosa che devi sapere:
                //           cambiare di nascosto sarebbe comodo da programmare e sleale da usare.
                //           Dopo una riparazione il blocco cade: il modello bloccato non c'e' piu'.
                // ENGLISH: the switch is ALWAYS announced. A new model can tag differently, and
                //          if you are halfway through a dataset that is something you need to
                //          know: switching quietly would be easy to code and unfair to use.
                //          After a repair the lock is dropped: the locked model is gone.
                setAiModel(esito.modello);
                setAiModelloFissato(false);
                const testo = esito.esito === 'riparato' ? t.aiModelRepaired : t.aiModelSwitched;
                showNotification(testo.replace('{da}', esito.precedente).replace('{a}', esito.modello), 'info');
            } else if (dilloComunque) {
                // ITALIANO: il motivo decide la frase: "non raggiungibile", "Google chiede di
                //           rallentare" e "nessuno passa la prova" sono tre cose diverse, e prima
                //           dicevano tutte la stessa - sbagliata per due su tre.
                // ENGLISH: the reason picks the sentence: "unreachable", "Google asks to slow
                //          down" and "none passes the test" are three different things, and they
                //          all used to say the same one - wrong for two of the three.
                if (esito.esito === 'nonRaggiungibile') showNotification(t.aiModelCheckFailed, 'error');
                else if (esito.esito === 'chiaveNonValida') showNotification(t.aiModelCheckKeyInvalid, 'error');
                else if (esito.esito === 'progettoRifiutato') showNotification(t.aiModelCheckProjectRefused, 'error');
                else if (esito.esito === 'progettoDaVerificare') showNotification(t.aiProjectToVerify, 'error');
                else if (esito.esito === 'creditoFinito') showNotification(t.aiCreditExhausted, 'error');
                else if (esito.esito === 'occupato') showNotification(t.aiModelCheckBusy, 'info');
                else if (esito.esito === 'nessunoValido') showNotification(t.aiModelNoneWorking, 'error');
                else diModelloInUso(esito.modello, provatoAdesso);
            }
        } catch (err) {
            console.warn('[AI] Controllo del modello non riuscito:', err);
            // ITALIANO: con il modello bloccato l'elenco si chiede da qui: una chiave scaduta o
            //           revocata non e' "Google non raggiungibile", come nel giro automatico.
            // ENGLISH: with the model locked the list is asked from here: an expired or revoked
            //          key is not "Google unreachable", as in the automatic round.
            // ITALIANO: ...e nemmeno un progetto rifiutato, troppe richieste o Google sovraccarico:
            //           stesse frasi del giro automatico. "Non raggiungibile" resta per la rete.
            // ENGLISH: ...nor is a refused project, too many requests or Google overloaded: the same
            //          sentences as the automatic round. "Unreachable" stays for the network.
            if (dilloComunque && ancoraValido()) {
                const { kind, creditoFinito, daVerificare } = classifyGeminiError(err);
                if (kind === 'invalid_key') showNotification(t.aiModelCheckKeyInvalid, 'error');
                else if (daVerificare) showNotification(t.aiProjectToVerify, 'error');
                else if (kind === 'billing_required') showNotification(t.aiModelCheckProjectRefused, 'error');
                else if (creditoFinito) showNotification(t.aiCreditExhausted, 'error');
                else if (kind === 'rate_limit' || kind === 'busy') showNotification(t.aiModelCheckBusy, 'info');
                else showNotification(t.aiModelCheckFailed, 'error');
            }
        } finally {
            controlloModelloRef.current = false;
            setControlloModelloInCorso(false);
        }
    };


    // ITALIANO: "Prova i modelli recenti": parte solo a mano, con l'AI accesa e la chiave salvata
    //           (con l'AI spenta non si parla con Google). Spegnere l'AI a meta' ferma la prova.
    //           Non gira insieme al controllo del modello: si contenderebbero le chiamate.
    // ENGLISH: "Test recent models": starts only by hand, with the AI on and a key saved (with the
    //          AI off Google is not contacted). Switching the AI off halfway stops the test. It
    //          does not run together with the model check: they would compete for calls.
    const provaModelliChiave = async () => {
        if (provaModelliRef.current || controlloModelloRef.current) return;
        if (!aiEnabledRef.current || !geminiApiKey || !improntaChiave) return;
        const ctrl = new AbortController();
        provaModelliRef.current = ctrl;
        const impronta = improntaChiave;
        setProvaModelliStato({ fatti: 0, totale: 0 });
        // ITALIANO: un modello che questo giro non ha ancora provato tiene l'esito di prima per la stessa chiave; cosi'
        //           anche gli `appesi` (vedi EsitoProvaModelli). Prima una prova interrotta dopo il primo modello li
        //           riportava tutti a «Non ancora provati», e uno senza accesso si poteva di nuovo scegliere.
        // ENGLISH: a model this round has not tested yet keeps its earlier outcome for the same key; so do the
        //          `appesi` (see EsitoProvaModelli). A test interrupted after the first model used to send them all
        //          back to "Not tested yet", and one with no access could be picked again.
        const prima = modelliChiave?.impronta === impronta ? modelliChiave.modelli : [];
        const salva = (modelli: ModelloChiave[], appesi: string[] = []) => {
            const v: ProvaSalvata = { impronta, il: Date.now(), modelli: modelli.map(m => {
                const stato = prima.find(p => p.id === m.id)?.stato;
                return stato && (!m.stato || appesi.includes(m.id)) ? { ...m, stato } : m;
            }) };
            setModelliChiave(v);
            try { localStorage.setItem('aiModelliChiave', JSON.stringify(v)); } catch (_) { }
        };
        try {
            const r = await provaTuttiIModelli(geminiApiKey, (modelli, fatti) => {
                // ITALIANO: AI spenta o chiave tolta/cambiata: ci si ferma e non si salva piu' niente.
                // ENGLISH: AI off or key removed/changed: stop and save nothing more.
                if (!aiEnabledRef.current || geminiApiKeyRef.current !== geminiApiKey) { ctrl.abort(); return; }
                setProvaModelliStato({ fatti, totale: modelli.length });
                // ITALIANO: con l'elenco appena arrivato (nessun modello provato) l'esito di prima per questa chiave
                //           resta com'e', data compresa: si aggiorna dal primo modello provato. Prima
                //           una prova fermata subito (credito
                //           finito, rete caduta) lo cancellava, e tornava «Non ancora provati» per tutti.
                // ENGLISH: with the list just arrived (no model tested) this key's earlier outcome stays, date
                //          included: it is updated from the first model tested. A test
                //          stopped at once (credit used up, network
                //          down) used to wipe it, and every model went back to "Not tested yet".
                if (fatti > 0 || modelliChiave?.impronta !== impronta) salva(modelli);
            }, ctrl.signal);
            if (!aiEnabledRef.current || geminiApiKeyRef.current !== geminiApiKey) return;
            if (r.appesi) salva(r.modelli, r.appesi);
            const tot = String(r.modelli.length);
            if (r.esito === 'fatto') {
                const ok = r.modelli.filter(m => m.stato === 'utilizzabile').length;
                showNotification(t.aiProbeDone.replace('{ok}', String(ok)).replace('{tot}', tot), ok > 0 ? 'success' : 'info');
            } else if (r.esito === 'fermato') {
                if (r.modelli.length > 0) {
                    const provati = r.modelli.filter(m => m.stato).length;
                    showNotification(t.aiProbeStopped.replace('{n}', String(provati)).replace('{tot}', tot), 'info');
                }
            } else if (r.esito === 'nessunModello') showNotification(t.aiProbeNoneFound, 'error');
            else if (r.esito === 'chiaveNonValida') showNotification(t.aiModelCheckKeyInvalid, 'error');
            else if (r.esito === 'progettoRifiutato') showNotification(t.aiModelCheckProjectRefused, 'error');
            else if (r.esito === 'progettoDaVerificare') showNotification(t.aiProjectToVerify, 'error');
            else if (r.esito === 'creditoFinito') showNotification(t.aiCreditExhausted, 'error');
            // ITALIANO: una frase sua: quella del controllo del modello prometteva "verra' ripetuto piu'
            //           avanti", ma la prova parte solo dal pulsante e niente la ripete da sola.
            // ENGLISH: a sentence of its own: the model check's one promised "will be repeated later",
            //          but the test starts only from the button and nothing repeats it by itself.
            else if (r.esito === 'occupato') showNotification(t.aiProbeBusy, 'info');
            else showNotification(t.aiModelCheckFailed, 'error');
        } finally {
            provaModelliRef.current = null;
            setProvaModelliStato(null);
        }
    };
    // ITALIANO: SERVER MCP PER LE AI ESTERNE (vedi src/utils/mcpBridge.ts ed electron/mcp-server.src.mjs).
    //           Le domande arrivano dal processo principale; si risponde con i dati in memoria.
    //           Le modifiche ai tag aggiornano SUBITO anche imagesRef: un'AI puo' fare piu'
    //           chiamate insieme, e la seconda deve vedere i tag gia' cambiati dalla prima.
    // ENGLISH: MCP SERVER FOR EXTERNAL AIs. Questions come from the main process; answers come
    //          from what is in memory. Tag changes update imagesRef AT ONCE too: an AI may make
    //          several calls together, and the second must see the tags already changed by the first.
    const [mcpStato, setMcpStato] = useState<McpStatus | null>(null);
    const [mcpCodiceVisibile, setMcpCodiceVisibile] = useState(false);
    // ITALIANO: l'estensione per Claude Desktop non si aggiorna con il programma. Il server dice quale
    //           ponte ha visto (mcpStato.ponte, vedi riconosciPonte in electron/mcp-server.src.mjs); qui si
    //           calcola l'impronta del ponte che il programma salverebbe oggi, e se sono diverse le
    //           Impostazioni MCP e il semaforino dicono di salvare di nuovo l'estensione.
    // ENGLISH: the Claude Desktop extension does not update with the program. The server says which
    //          bridge it saw (mcpStato.ponte, see riconosciPonte in electron/mcp-server.src.mjs); here the
    //          fingerprint of the bridge the program would save today is computed, and if they differ
    //          the MCP Settings and the light say to save the extension again.
    const [improntaPonteAttuale, setImprontaPonteAttuale] = useState<string | null>(null);
    useEffect(() => { improntaPonte().then(setImprontaPonteAttuale).catch(() => { }); }, []);
    const ponteVecchio = ponteDaAggiornare(mcpStato?.ponte, improntaPonteAttuale);
    // ITALIANO: un'AI esterna sta lavorando adesso (per il semaforo in alto, vedi mcpFineLavoro.ts).
    // ENGLISH: an external AI is working right now (for the light at the top, see mcpFineLavoro.ts).
    const [mcpAlLavoro, setMcpAlLavoro] = useState(false);
    const mcpGestoreRef = useRef<(r: McpRichiesta) => void>(() => { });
    // ITALIANO: il turno dell'ultima chiamata MCP sulle trigger ancora in corso: le chiamate arrivate dopo la
    //           aspettano, cosi' restano nell'ordine di arrivo e il cambio delle trigger resta un passo suo.
    // ENGLISH: the turn of the last MCP call on the triggers still running: the calls that came after it wait
    //          for it, so they keep the arrival order and the trigger change stays a step of its own.
    const mcpTurnoTriggerRef = useRef<Promise<void> | null>(null);
    // ITALIANO: le foto cambiate dall'AI esterna, per l'avviso: set_tags accetta un solo id, quindi
    //           un'AI che tagga 40 foto fa 40 chiamate, e l'avviso diceva il numero dell'ultima (1).
    //           Per ogni foto si tiene l'originalTags del momento della modifica: ogni salvataggio ne
    //           mette uno nuovo, quindi una foto salvata e poi ritoccata a mano non si conta piu'.
    // ENGLISH: the photos changed by the external AI, for the notice: set_tags takes one id only, so
    //          an AI tagging 40 photos makes 40 calls, and the notice said the last call's number (1).
    //          For each photo the originalTags of the moment of the change is kept: every save puts a
    //          new one there, so a photo saved and then retouched by hand no longer counts.
    // ITALIANO: si tiene anche cosa ha cambiato l'AI (ModificaAi): originalTags cambia oggetto pure senza
    //           salvare la modifica (AI durante "Salva Modifiche", editor dei file di tag), e allora la foto
    //           resta solo se la modifica dell'AI non e' ancora in originalTags. Ctrl+Z invece non lo cambia.
    // ENGLISH: what the AI changed is kept too (ModificaAi): originalTags changes object even without saving
    //          the change (AI during "Save Changes", tag file editor), and then the photo stays only if the
    //          AI's change is not in originalTags yet. Ctrl+Z, instead, does not change it.
    const mcpCambiateRef = useRef<Map<string, ModificaAi & { originali: unknown }>>(new Map());
    // ITALIANO: l'avviso "foto cambiate dall'AI, non ancora salvate", dopo ogni modifica e di nuovo a
    //           fine lavoro. Si contano le foto cambiate dall'AI ancora da salvare (non quelle salvate,
    //           chiuse o nel cestino), ognuna una volta. L'avviso non copre un errore ancora a schermo
    //           (per esempio quello di "Salva Modifiche"): arriva alla chiamata dopo.
    // ENGLISH: the "photos changed by the AI, not saved yet" notice, after every change and again at
    //          the end of the work. The photos changed by the AI that still need saving are counted
    //          (not the saved, closed or trashed ones), each once. The notice does not cover an error
    //          still on screen (for example the "Save Changes" one): it comes with the next call.
    const mcpAvvisoRef = useRef<() => void>(() => { });
    mcpAvvisoRef.current = () => {
        const vive = new Map(imagesRef.current.map(img => [img.id, img]));
        const presente = (m: ModificaAi) => m.messi.length > 0 || m.tolti.length > 0 || m.davanti.length > 0;
        const rimaste = [...mcpCambiateRef.current].filter(([id, voce]) => {
            const img = vive.get(id);
            // ITALIANO: chiusa o nel cestino: non si conta (vedi `ancora`), ma la voce resta, perche' Ripristina
            //           o Ctrl+Z possono rimetterla con la modifica dell'AI ancora da salvare.
            // ENGLISH: closed or in the trash: not counted (see `ancora`), but the entry stays, because Restore
            //          or Ctrl+Z may bring it back with the AI's change still to save.
            if (!img || img.isTrashed) return true;
            if (img.originalTags === voce.originali) return true;
            // ITALIANO: originalTags e' nuovo: la foto resta solo se un tag aggiunto dall'AI c'e' ancora
            //           e non e' in originalTags, o uno tolto dall'AI manca ancora ed e' in originalTags.
            // ENGLISH: originalTags is new: the photo stays only if a tag added by the AI is still there
            //          and not in originalTags, or one removed by the AI is still missing and in originalTags.
            Object.assign(voce, modificaAiRimasta(voce, img.tags, Array.isArray(img.originalTags) ? img.originalTags : []), { originali: img.originalTags });
            return presente(voce);
        });
        mcpCambiateRef.current = new Map(rimaste);
        // ITALIANO: una foto a cui Ctrl+Z ha tolto la modifica dell'AI (uguale al suo .txt, o da salvare solo per i
        //           ritocchi a mano) non si conta; la voce resta, perche' Ctrl+Shift+Z puo' rimettere la modifica.
        // ENGLISH: a photo whose AI change Ctrl+Z removed (equal to its .txt, or unsaved only because of retouches
        //          by hand) is not counted; its entry stays, because Ctrl+Shift+Z may put the change back.
        const ancora = rimaste.filter(([id, voce]) => {
            const img = vive.get(id);
            return !!img && !img.isTrashed && fotoDaSalvare(img, globalTriggersRef.current) && presente(modificaAiRimasta(voce, img.tags));
        }).map(([id]) => id);
        if (ancora.length > 0) {
            const message = ancora.length === 1 ? t.mcpEditedNoticeOne : t.mcpEditedNotice.replace('{n}', String(ancora.length));
            setToast(prev => (prev.show && prev.type === 'error' ? prev : { show: true, message, type: 'info', id: Date.now() }));
        }
    };
    // ITALIANO: a fine lavoro dell'AI esterna (dopo aver cambiato dei tag resta in silenzio, vedi
    //           src/utils/mcpFineLavoro.ts) suona e ripete l'avviso, per chi non guardava. Il suono
    //           rispetta "Suoni UI" come gli altri; l'avviso esce solo se resta qualcosa da salvare.
    // ENGLISH: at the end of the external AI's work (after changing tags it goes silent, see
    //          src/utils/mcpFineLavoro.ts) it sounds and repeats the notice, for whoever was not
    //          looking. The sound follows "UI Sounds" like the others; the notice shows only if
    //          something is still to save.
    // ITALIANO: con il server spento non suona: una risposta partita dopo lo spegnimento fa ripartire l'attesa.
    // ENGLISH: with the server off it does not sound: an answer sent after switching off restarts the wait.
    const mcpAccesoRef = useRef(false);
    mcpAccesoRef.current = !!mcpStato?.acceso;
    const mcpFineRef = useRef<ReturnType<typeof creaFineLavoroMcp> | null>(null);
    if (!mcpFineRef.current) mcpFineRef.current = creaFineLavoroMcp(() => { if (!mcpAccesoRef.current) return; soundManager.chime(); mcpAvvisoRef.current(); }, { attivita: setMcpAlLavoro });
    mcpGestoreRef.current = async (r: McpRichiesta) => {
        const giroMcp = mcpFineRef.current?.inizio() ?? 0;
        // ITALIANO: una chiamata sulle trigger e' un passo suo, come quando la trigger si scrive a mano: prima si
        //           fanno disegnare le modifiche arrivate prima di lei, poi la sua; le chiamate arrivate dopo
        //           aspettano il suo turno. Prima, nello stesso turno, add_tags(a, ohwx) e add_trigger_words(ohwx)
        //           erano un passo solo, e «ohwx» su «a» risultava messo dalla trigger.
        // ENGLISH: a call on the triggers is a step of its own, as when the trigger is typed by hand: first the
        //          changes that came before it are drawn, then its own; the calls that came after it wait for
        //          its turn. In the same turn add_tags(a, ohwx) and add_trigger_words(ohwx) used to be one step,
        //          and "ohwx" on "a" looked put there by the trigger.
        const suTrigger = r.strumento === 'add_trigger_words' || r.strumento === 'remove_trigger_words';
        const turnoPrima = mcpTurnoTriggerRef.current;
        let chiudiTurno = () => { };
        if (suTrigger) {
            const turno: Promise<void> = new Promise<void>(ok => {
                chiudiTurno = () => { if (mcpTurnoTriggerRef.current === turno) mcpTurnoTriggerRef.current = null; ok(); };
            });
            mcpTurnoTriggerRef.current = turno;
        }
        // ITALIANO: le foto cambiate dall'AI entrano nel conto dell'avviso (vedi mcpCambiateRef).
        // ENGLISH: the photos changed by the AI enter the notice's count (see mcpCambiateRef).
        const ricordaCambiate = (tagPrima: Map<string, string[]>, nuovi: Map<string, string[]>) => {
            imagesRef.current.forEach(img => {
                if (!nuovi.has(img.id)) return;
                // ITALIANO: le modifiche dell'AI si sommano; dopo un salvataggio restano solo quelle non salvate.
                // ENGLISH: the AI's changes add up; after a save only the unsaved ones stay.
                const voce = mcpCambiateRef.current.get(img.id), prima = tagPrima.get(img.id) || [];
                const giaSue = !voce ? { messi: [], tolti: [], davanti: [] } : voce.originali === img.originalTags ? voce
                    : modificaAiRimasta(voce, prima, Array.isArray(img.originalTags) ? img.originalTags : []);
                mcpCambiateRef.current.set(img.id, { originali: img.originalTags, ...aggiungiModificaAi(giaSue, prima, nuovi.get(img.id) || []) });
            });
        };
        let risposta: RispostaMcp;
        try {
            if (turnoPrima) await turnoPrima;
            if (suTrigger) await aspettaDisegno();
            risposta = await eseguiStrumentoMcp(String(r.strumento), r.argomenti || {}, {
                foto: () => imagesRef.current,
                trigger: () => globalTriggersRef.current,
                applica: (nuovi) => {
                    const tagPrima = new Map(imagesRef.current.map(img => [img.id, img.tags]));
                    imagesRef.current = imagesRef.current.map(img => (nuovi.has(img.id) ? { ...img, tags: nuovi.get(img.id) } : img));
                    setImages(prev => prev.map(img => (nuovi.has(img.id) ? { ...img, tags: nuovi.get(img.id) } : img)));
                    ricordaCambiate(tagPrima, nuovi);
                },
                // ITALIANO: le trigger word passano dalla STESSA strada del riquadro «Trigger Words Globali»
                //           (handleGlobalTagsChange): in testa a tutte le foto, un passo di Ctrl+Z, l'origine dei
                //           tag segnata, e a galleria vuota il cambio vale per i passi e per le foto aperte dopo.
                //           Torna quante foto aperte (fuori dal cestino) hanno cambiato tag.
                // ENGLISH: the trigger words go the SAME way as the "Global Trigger Words" box
                //          (handleGlobalTagsChange): first on every photo, one Ctrl+Z step, the tags' origin
                //          marked, and with an empty gallery the change holds for the steps and the photos
                //          opened later. Returns the open photos (out of the trash) that changed tags, and
                //          how many in the trash changed (the box changes those too).
                // ITALIANO: `nuove` e' costruita sul riquadro di adesso (ctx.trigger), che si passa come base: il
                //           gestore puo' essere di un render di prima (ha aspettato un disegno).
                // ENGLISH: `nuove` is built on the current box (ctx.trigger), passed as the base: the handler
                //          can belong to an earlier render (it waited for a redraw).
                applicaTrigger: (nuove) => {
                    const tagPrima = new Map(imagesRef.current.map(img => [img.id, img.tags as string[]]));
                    handleGlobalTagsChange(nuove, globalTriggersRef.current);
                    // ITALIANO: `nuovi` ha anche le foto nel cestino: l'avviso le conta quando Ripristina le rimette (vedi
                    //           mcpAvvisoRef). Prima restavano fuori, e l'avviso diceva una foto in meno.
                    // ENGLISH: `nuovi` holds the photos in the trash too: the notice counts them once Restore puts them
                    //          back (see mcpAvvisoRef). They used to stay out, and the notice said one photo less.
                    const nuovi = new Map<string, string[]>();
                    const cambiate: string[] = [];
                    let cestino = 0;
                    imagesRef.current.forEach(img => {
                        const prima = tagPrima.get(img.id);
                        if (!prima || (prima.length === img.tags.length && prima.every((tg, i) => tg === img.tags[i]))) return;
                        nuovi.set(img.id, img.tags);
                        if (img.isTrashed) cestino++;
                        else cambiate.push(img.id);
                    });
                    ricordaCambiate(tagPrima, nuovi);
                    return { cambiate, cestino };
                },
                // ITALIANO: la foto com'e' adesso sul disco, non l'istantanea dell'import (vedi fileDiAdesso).
                // ENGLISH: the photo as it is on disk now, not the import snapshot (see fileDiAdesso).
                immagine: async (id) => {
                    const img = imagesRef.current.find(i => i.id === id);
                    return img ? fotoPerMcp(await fileDiAdesso(img)) : null;
                },
            });
            if (suTrigger) await aspettaDisegno();
        } catch (e) {
            console.warn('[MCP] request failed', e);
            risposta = { errore: 'Images Tag Manager could not answer this request.' };
        } finally {
            chiudiTurno();
        }
        // ITALIANO: la fine si conta anche se l'invio della risposta fallisse, o il semaforo resterebbe giallo.
        // ENGLISH: the end is counted even if sending the answer failed, or the light would stay yellow.
        try { window.electronAPI?.mcp?.respond(r.id, risposta); } finally { mcpFineRef.current?.fine(!!risposta.cambiate, giroMcp); }
        if (risposta.cambiate) mcpAvvisoRef.current();
    };
    useEffect(() => {
        const api = window.electronAPI?.mcp;
        if (!api) return undefined;
        api.getStatus().then(setMcpStato).catch(() => { });
        const smetti = api.onRequest((r) => { mcpGestoreRef.current(r); });
        const smettiStato = api.onStatus?.((s) => setMcpStato(s)) ?? (() => { });
        return () => { smetti(); smettiStato(); mcpFineRef.current?.ferma(); };
    }, []);
    // ITALIANO: una cartella protetta (Windows, programmi, dati del programma) resta chiusa: il
    //           processo principale lo dice qui, e l'utente sa perche' non si e' aperta niente.
    // ENGLISH: a protected folder (Windows, programs, program data) stays closed: the main process
    //          says so here, and the user learns why nothing opened.
    // ITALIANO: l'ora dell'ultimo avviso: una cartella protetta TRASCINATA arriva anche a handleDroppedFiles
    //           con la maniglia rifiutata, e senza questo il suo «Trascina immagini o una cartella»
    //           copriva il messaggio giusto.
    // ENGLISH: the time of the last notice: a protected folder that is DROPPED also reaches
    //          handleDroppedFiles with its handle refused, and without this its "Drag images or a
    //          folder" covered the right message.
    const cartellaProtettaOraRef = useRef(0);
    // ITALIANO: fino a quando ignorare l'avviso su un FILE: lo decide onDrop quando si rilasciano delle
    //           foto. Una foto si importa anche con la maniglia rifiutata, e «Questa cartella non si può
    //           aprire» sarebbe falso. L'avviso su una cartella si mostra sempre.
    // ENGLISH: until when a notice about a FILE is ignored: onDrop decides it when photos are dropped. A
    //          photo is imported even with its handle refused, and "This folder cannot be opened" would
    //          be false. A notice about a folder is always shown.
    const fotoRilasciateFinoRef = useRef(0);
    useEffect(() => {
        const smetti = window.electronAPI?.onFolderRestricted?.((eCartella) => { if (eCartella === false && Date.now() <= fotoRilasciateFinoRef.current) return; cartellaProtettaOraRef.current = Date.now(); showNotification(t.folderProtected, 'error'); });
        return () => { smetti?.(); };
    }, [t]);
    // ITALIANO: la pagina e' stata ricaricata dal processo principale dopo un crollo (memoria finita):
    //           parte vuota, e senza una parola l'utente credeva di aver perso tutto. Il processo
    //           principale lo dice una volta sola; niente annullamento all'uscita dell'effetto, cosi'
    //           il doppio avvio di StrictMode non perde la risposta.
    // ENGLISH: the main process reloaded the page after a crash (out of memory): it starts empty, and
    //          without a word the user thought everything was lost. The main process says so only
    //          once; no cancel on effect cleanup, so StrictMode's double start does not lose the answer.
    useEffect(() => {
        window.electronAPI?.takeCrashNotice?.().then((crollo) => { if (crollo) showNotification(t.crashReloadNotice, 'error'); }).catch(() => { });
    }, []);
    const cambiaMcp = async (acceso: boolean) => {
        const api = window.electronAPI?.mcp;
        if (!api) return;
        try { setMcpStato(await api.setEnabled(acceso)); } catch (_) { showNotification(t.mcpErrStart, 'error'); }
    };
    const nuovoCodiceMcp = async () => {
        const api = window.electronAPI?.mcp;
        if (!api) return;
        try {
            const s = await api.newToken();
            setMcpStato(s);
            showNotification(s.errore === 'salvataggio' ? t.mcpErrSave : t.mcpNewTokenDone, s.errore === 'salvataggio' ? 'error' : 'info');
        } catch (_) { showNotification(t.mcpErrSave, 'error'); }
    };
    // ITALIANO: i pulsanti di copia MCP: oltre all'avviso in basso a destra, il pulsante premuto diventa
    //           per 2 secondi verde con la spunta e «Copiato!», o rosso con il motivo se la copia non
    //           riesce (vedi src/utils/riscontroCopia.ts). `chiave` dice quale pulsante: il codice nella
    //           guida ha la sua, perche' la guida sta sopra le Impostazioni che mostrano l'altro.
    // ENGLISH: the MCP copy buttons: besides the notice at the bottom right, the pressed button turns
    //          green with the tick and "Copied!" for 2 seconds, or red with the reason if the copy fails
    //          (see src/utils/riscontroCopia.ts). `chiave` says which button: the token in the guide has
    //          its own, because the guide sits above the Settings showing the other one.
    type ChiaveCopiaMcp = 'codice' | 'codiceGuida' | 'voce' | 'claudeCode' | 'desktop' | 'cursor';
    const [riscontroCopia, setRiscontroCopia] = useState<RiscontroCopia>(null);
    const riscontroCopiaRef = useRef<ReturnType<typeof creaRiscontroCopia> | null>(null);
    if (!riscontroCopiaRef.current) riscontroCopiaRef.current = creaRiscontroCopia(setRiscontroCopia);
    useEffect(() => () => { riscontroCopiaRef.current?.ferma(); }, []);
    const motivoCopia = (esito: EsitoCopia) => testoMotivoCopia(esito, t);
    const copiaMcp = async (testo: string, chiave: ChiaveCopiaMcp) => {
        const esito = await copiaNegliAppunti(testo);
        riscontroCopiaRef.current?.segna(chiave, esito);
        if (esito.ok) showNotification(t.mcpCopied, 'success');
        else showNotification(motivoCopia(esito), 'error');
    };
    // ITALIANO: lo stato di ogni pulsante viene da statoPulsanteCopia (src/utils/riscontroCopia.ts); i
    //           colori vincono su quelli del pulsante (!): verde riuscita, rosso fallita.
    // ENGLISH: each button's state comes from statoPulsanteCopia (src/utils/riscontroCopia.ts); the
    //          colours win over the button's own (!): green success, red failure.
    const statoCopia = (chiave: ChiaveCopiaMcp) => statoPulsanteCopia(riscontroCopia, chiave);
    const coloreCopia = (chiave: ChiaveCopiaMcp) => statoCopia(chiave).classi;
    // ITALIANO: il contenuto del pulsante; la zona "aria-live" c'e' sempre, cosi' chi usa un lettore di
    //           schermo sente «Copiato!» o il motivo quando cambia. `breve`: il pulsantino del codice,
    //           solo icona, che da fallito dice la parola breve (il motivo va sotto: motivoCopiaFallita).
    // ENGLISH: the button's content; the "aria-live" area is always there, so screen reader users hear
    //          "Copied!" or the reason when it changes. `breve`: the token's small icon-only button,
    //          which on failure says the short word (the reason goes below: motivoCopiaFallita).
    const testoCopia = (chiave: ChiaveCopiaMcp, icona: React.ReactNode, testo: string, breve = false) => {
        const s = statoCopia(chiave);
        const misura = breve ? 12 : 11;
        return (
            <span aria-live="polite" className={`inline-flex items-center ${breve ? 'gap-1' : 'gap-1.5'}`}>
                {s.aspetto === 'normale' ? <>{icona}{testo}</>
                    : s.aspetto === 'riuscita' ? <><Check size={misura} className="shrink-0"/>{t.mcpCopiedShort}</>
                    : <><AlertTriangle size={misura} className="shrink-0"/>{breve || !s.esito ? t.mcpNotCopiedShort : motivoCopia(s.esito)}</>}
            </span>
        );
    };
    const motivoCopiaFallita = (chiave: ChiaveCopiaMcp) => {
        const s = statoCopia(chiave);
        return s.aspetto === 'fallita' && s.esito ? motivoCopia(s.esito) : '';
    };
    const indirizzoMcp = mcpStato ? `http://127.0.0.1:${mcpStato.porta}/images-tag-manager` : '';
    const configMcp = (tipo: 'claudeCode' | 'desktop' | 'cursor'): string => {
        const codice = mcpStato?.codice || '';
        // ITALIANO: --scope user: senza, il server vale solo nella cartella da cui si lancia il comando.
        // ENGLISH: --scope user: without it the server only works in the folder the command is run from.
        if (tipo === 'claudeCode') return `claude mcp add --transport http --scope user images-tag-manager ${indirizzoMcp} --header "Authorization: Bearer ${codice}"`;
        // ITALIANO: Claude Desktop parla solo con programmi locali: mcp-remote fa da ponte. Il codice
        //           sta in una variabile d'ambiente perche' su Windows gli spazi negli argomenti si rompono.
        // ENGLISH: Claude Desktop only talks to local programs: mcp-remote bridges. The token sits in an
        //          environment variable because on Windows spaces inside arguments break.
        if (tipo === 'desktop') return JSON.stringify({ mcpServers: { 'images-tag-manager': {
            command: 'npx', args: ['-y', 'mcp-remote', indirizzoMcp, '--allow-http', '--header', 'Authorization:${AUTH_HEADER}'],
            env: { AUTH_HEADER: `Bearer ${codice}` } } } }, null, 2);
        return JSON.stringify({ mcpServers: { 'images-tag-manager': { url: indirizzoMcp, headers: { Authorization: `Bearer ${codice}` } } } }, null, 2);
    };
    // ITALIANO: la sola voce del server, da incollare in un file di Claude che ha gia' altro dentro:
    //           la configurazione intera, incollata li', cancellerebbe le impostazioni di Claude.
    // ENGLISH: the server's entry alone, to paste in a Claude file that already holds other things:
    //          the whole configuration, pasted there, would wipe Claude's settings.
    const voceMcpDesktop = () => {
        const voce = JSON.parse(configMcp('desktop')).mcpServers['images-tag-manager'];
        return `"images-tag-manager": ${JSON.stringify(voce, null, 2)}`;
    };
    const salvaEstensioneClaude = async () => {
        try {
            const contenuto = await creaEstensioneClaude(appVersion, indirizzoMcp);
            if ('showSaveFilePicker' in window) {
                const handle = await unSelettoreAllaVolta<any>(() => (window as any).showSaveFilePicker({
                    id: 'itm-claude-extension',
                    suggestedName: NOME_FILE_ESTENSIONE,
                    types: [{ description: 'Claude', accept: { 'application/zip': ['.mcpb'] } }],
                }));
                const guasto = await scriviFileScelto(handle, contenuto);
                if (guasto) throw guasto.errore;
            } else {
                const url = URL.createObjectURL(new Blob([contenuto as BlobPart], { type: 'application/zip' }));
                const collegamento = document.createElement('a');
                collegamento.href = url;
                collegamento.download = NOME_FILE_ESTENSIONE;
                collegamento.click();
                URL.revokeObjectURL(url);
            }
            showNotification(t.mcpClaudeSaved, 'success');
        } catch (err: any) {
            if (err && err.name !== 'AbortError') { console.error(err); showNotification(t.tagEditorSaveError, 'error'); }
        }
    };
    // ITALIANO: i due modi di collegare Claude Desktop, nella finestra di spiegazione.
    // ENGLISH: the two ways of connecting Claude Desktop, in the explanation window.
    const guidaClaude = () => (
        <>
            <h4 className="font-bold">{t.mcpClaudeExtTitle}</h4>
            <p>{t.mcpClaudeExt1}</p>
            <button data-mcp-salva-estensione onClick={salvaEstensioneClaude} className={`${pulsanteSchedaAi} self-start`}>
                <Download size={11} className="shrink-0"/>{t.mcpClaudeExtSave}
            </button>
            <p>{t.mcpClaudeExt2}</p>
            <p>{t.mcpClaudeExt3}</p>
            <button onClick={() => copiaMcp(mcpStato?.codice || '', 'codiceGuida')} className={`${pulsanteSchedaAi} self-start${coloreCopia('codiceGuida')}`}>
                {testoCopia('codiceGuida', <Copy size={11} className="shrink-0"/>, t.mcpCopyToken)}
            </button>
            <p>{t.mcpClaudeExt4}</p>
            <h4 className="font-bold mt-2">{t.mcpClaudeManTitle}</h4>
            <p>{t.mcpClaudeMan1}</p>
            <p>{t.mcpClaudeMan2}</p>
            <button data-mcp-copia-voce onClick={() => copiaMcp(voceMcpDesktop(), 'voce')} className={`${pulsanteSchedaAi} self-start${coloreCopia('voce')}`}>
                {testoCopia('voce', <Copy size={11} className="shrink-0"/>, t.mcpClaudeManCopy)}
            </button>
            <p>{t.mcpClaudeMan3}</p>
            <p className={`text-[12px] ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>{t.mcpClaudeConnectorNote}</p>
        </>
    );
    // ITALIANO: stato del server, indirizzo, codice e configurazioni da copiare: gli stessi nelle
    //           Impostazioni e nella finestrella del semaforo MCP in alto.
    // ENGLISH: server state, address, token and configurations to copy: the same in Settings and in
    //          the small window of the MCP light at the top.
    const datiMcp = () => (
        <>
            {!window.electronAPI?.mcp && <p className="leading-relaxed">{t.mcpOnlyDesktop}</p>}
            {mcpStato?.errore === 'porta' && <p className="text-red-500 leading-snug">{t.mcpErrPort.replace('{porta}', String(mcpStato.porta))}</p>}
            {mcpStato?.errore === 'avvio' && <p className="text-red-500 leading-snug">{t.mcpErrStart}</p>}
            {mcpStato?.errore === 'salvataggio' && <p className="text-red-500 leading-snug">{t.mcpErrSave}</p>}
            {mcpStato?.acceso && mcpStato.attivo && (
                <>
                    <p className={`font-medium ${isDarkMode ? 'text-emerald-400' : 'text-emerald-700'}`}>{t.mcpListening.replace('{url}', indirizzoMcp)}</p>
                    {/* ITALIANO: il server non tiene linee aperte: si sa solo quando un'AI si e' fatta viva l'ultima volta.
                        ENGLISH: the server keeps no line open: only when an AI last showed up can be known. */}
                    {mcpStato.ultimoContatto
                        ? <p data-mcp-contatto className="leading-snug">{t.mcpLastContact.replace('{ora}', oraContatto(mcpStato.ultimoContatto, lang))}</p>
                        : <p data-mcp-contatto="nessuno" className={`leading-snug ${isDarkMode ? 'text-red-400' : 'text-red-600'}`}>{t.mcpNoAiYet}</p>}
                    {/* ITALIANO: l'estensione installata in Claude Desktop e' di un'altra versione: va salvata di nuovo
                                  con il pulsante della guida qui sotto e ritrascinata in Claude.
                        ENGLISH: the extension installed in Claude Desktop is from another version: it must be saved
                                 again with the guide button below and dragged into Claude again. */}
                    {ponteVecchio && <p data-mcp-ponte-vecchio className={`leading-snug font-medium ${isDarkMode ? 'text-amber-300' : 'text-amber-700'}`}>{t.mcpBridgeOld.replace('{pulsante}', t.mcpClaudeGuide)}</p>}
                    <div className="flex flex-col gap-1">
                        <label className="font-medium text-[11px]">{t.mcpToken}</label>
                        <div className="flex items-center gap-1">
                            <code className={`flex-1 min-w-0 truncate rounded-lg border px-2.5 py-1.5 font-mono ${isDarkMode ? 'bg-gray-900/70 border-gray-700 text-gray-200' : 'bg-gray-50 border-gray-200 text-gray-800'}`}>
                                {mcpCodiceVisibile ? mcpStato.codice : '•'.repeat(16)}
                            </code>
                            <button onClick={() => setMcpCodiceVisibile(v => !v)} title={mcpCodiceVisibile ? t.mcpHide : t.mcpShow} aria-label={mcpCodiceVisibile ? t.mcpHide : t.mcpShow}
                                className={`p-1 rounded-md border shrink-0 ${isDarkMode ? 'border-gray-700 hover:bg-gray-700' : 'border-gray-300 hover:bg-gray-100'}`}>
                                {mcpCodiceVisibile ? <EyeOff size={12}/> : <Eye size={12}/>}
                            </button>
                            {/* ITALIANO: il pulsantino del codice e' solo un'icona: il riscontro ci mette la parola
                                          breve, e il motivo di un errore va sulla riga sotto.
                                ENGLISH: the token's small button is only an icon: the feedback adds the short
                                         word, and the reason for an error goes on the line below. */}
                            <button onClick={() => copiaMcp(mcpStato.codice, 'codice')} title={t.mcpCopyToken} aria-label={t.mcpCopyToken}
                                className={`flex items-center gap-1 p-1 rounded-md border shrink-0 text-[10px] font-medium ${isDarkMode ? 'border-gray-700 hover:bg-gray-700' : 'border-gray-300 hover:bg-gray-100'}${coloreCopia('codice')}`}>
                                {testoCopia('codice', <Copy size={12}/>, '', true)}
                            </button>
                            <button onClick={nuovoCodiceMcp} title={t.mcpNewToken} aria-label={t.mcpNewToken}
                                className={`p-1 rounded-md border shrink-0 ${isDarkMode ? 'border-gray-700 hover:bg-gray-700' : 'border-gray-300 hover:bg-gray-100'}`}>
                                <RefreshCw size={12}/>
                            </button>
                        </div>
                        {motivoCopiaFallita('codice') && (
                            <p data-mcp-copia-fallita className="text-red-500 leading-snug text-[11px]">{motivoCopiaFallita('codice')}</p>
                        )}
                    </div>
                    {(['claudeCode', 'desktop', 'cursor'] as const).map(tipo => (
                        <button key={tipo} onClick={() => copiaMcp(configMcp(tipo), tipo)}
                            className={`${pulsanteSchedaAi} !justify-start text-left${coloreCopia(tipo)}`}>
                            {testoCopia(tipo, <Copy size={11} className="shrink-0"/>,
                                tipo === 'claudeCode' ? t.mcpCopyClaudeCode : tipo === 'desktop' ? t.mcpCopyDesktop : t.mcpCopyCursor)}
                        </button>
                    ))}
                    <button data-mcp-guida-claude onClick={() => setAiuto('claudeDesktop')} className={`${pulsanteSchedaAi} !justify-start text-left`}>
                        <BookOpen size={11} className="shrink-0"/>{t.mcpClaudeGuide}
                    </button>
                </>
            )}
        </>
    );
    // ITALIANO: la finestrella del semaforo MCP: si chiude cliccando fuori o spegnendo il server.
    // ENGLISH: the small window of the MCP light: it closes on an outside click or when the server goes off.
    const mcpFinestraRef = useRef<HTMLDivElement>(null);
    const [mcpFinestraAperta, setMcpFinestraAperta] = useState(false);
    // ITALIANO: server spento (dopo che lo e' davvero): finestrella chiusa, niente piu' giallo ne' suono in attesa.
    // ENGLISH: server off (once it really is): small window closed, no more yellow nor pending sound.
    useEffect(() => {
        if (mcpStato?.acceso) return;
        setMcpFinestraAperta(false);
        mcpFineRef.current?.ferma();
    }, [mcpStato?.acceso]);
    // ITALIANO: il server parte in modo asincrono: se lo stato letto dice "acceso ma non ancora attivo"
    //           senza errori, si rilegge fra poco, altrimenti il semaforo resterebbe rosso per sempre.
    // ENGLISH: the server starts asynchronously: if the state read says "on but not active yet" with no
    //          error, it is read again shortly, otherwise the light would stay red forever.
    useEffect(() => {
        const api = window.electronAPI?.mcp;
        if (!api || !mcpStato?.acceso || mcpStato.attivo || mcpStato.errore) return undefined;
        const id = setTimeout(() => { api.getStatus().then(setMcpStato).catch(() => { }); }, 1500);
        return () => clearTimeout(id);
    }, [mcpStato]);

    // ITALIANO: con l'AI spenta una prova in corso si ferma subito, anche fra una chiamata e l'altra.
    // ENGLISH: with the AI switched off a running test stops at once, even between two calls.
    useEffect(() => { if (!aiEnabled) provaModelliRef.current?.abort(); }, [aiEnabled]);

    useEffect(() => {
        if (!aiEnabled || !geminiApiKey) return;
        // ITALIANO: un "ultimo controllo" nel futuro (orologio del PC avanti, poi corretto) vale
        //           come assente, come il tentativo qui sotto: prima fermava il controllo fino a quella data.
        // ENGLISH: a "last check" in the future (PC clock ahead, then corrected) counts as missing,
        //          like the attempt below: it used to stop the check until that date.
        if (modelloControllatoIl <= Date.now() && Date.now() - modelloControllatoIl < 24 * 60 * 60 * 1000) return;
        // ITALIANO: "al massimo una volta al giorno" vale anche per i controlli non riusciti
        //           (Google occupato, rete assente, chiave che non va), che "ultimo controllo" non
        //           annota: prima ogni avvio, e ogni volta che si riaccendeva l'AI, si ricollegava.
        //           Il tentativo si annota a parte, cosi' le Impostazioni dicono ancora l'ultimo
        //           controllo riuscito. "Controlla ora" e la riparazione non passano da qui.
        // ENGLISH: "at most once a day" holds for failed checks too (Google busy, no network, a key
        //          that does not work), which "last check" does not record: every launch, and every
        //          time the AI was switched back on, used to connect again. The attempt is recorded
        //          apart, so Settings still shows the last successful check. "Check now" and the
        //          repair do not go through here.
        const adesso = Date.now();
        let tentatoIl = 0;
        try { tentatoIl = parseInt(localStorage.getItem('aiModelloTentatoIl') || '0', 10); } catch (_) { }
        if (Number.isFinite(tentatoIl) && tentatoIl <= adesso && adesso - tentatoIl < 24 * 60 * 60 * 1000) return;
        try { localStorage.setItem('aiModelloTentatoIl', String(adesso)); } catch (_) { }
        controllaModello(false, false);
    }, [aiEnabled, geminiApiKey]);

    // ITALIANO: il modello di adesso ha appena risposto "non esisto": si cerca subito il
    //           sostituto, senza aspettare il controllo del giorno dopo. Passa da uno stato
    //           invece che da una chiamata diretta, cosi' la funzione che tagga non si rifa'
    //           a ogni battito di questo controllo.
    // ENGLISH: the current model has just answered "I do not exist": look for the replacement
    //          right away instead of waiting for tomorrow's check. It goes through a state
    //          rather than a direct call, so the tagging function is not rebuilt on every beat
    //          of this check.
    useEffect(() => {
        // ITALIANO: la riparazione dice SEMPRE com'e' andata: chi ha appena visto "modello non
        //           disponibile' deve sapere se e' stato sostituito o se non c'e' riuscita.
        // ENGLISH: the repair ALWAYS reports how it went: whoever just saw "model unavailable"
        //          needs to know whether it was replaced or whether that failed.
        // ITALIANO: solo se quel modello e' ancora in uso: se intanto l'utente ne ha scelto un altro a mano,
        //           prima si sostituiva quello, che funzionava, e l'avviso lo diceva non disponibile.
        // ENGLISH: only if that model is still in use: if the user picked another one by hand meanwhile, that
        //          one, which worked, used to be replaced, and the notice called it unavailable.
        if (riparaModello && riparaModello.modello === aiModel) controllaModello(true, true);
    }, [riparaModello]);

    // ITALIANO: quello che si vede nella tendina. Se Google ha gia' risposto una volta, sono i
    //           suoi modelli; altrimenti la riserva incorporata. Il modello IN USO ci dev'essere
    //           sempre, altrimenti la tendina resterebbe vuota proprio mentre lo si sta usando.
    // ENGLISH: what the dropdown shows. If Google has answered at least once, those are its
    //          models; otherwise the built-in fallback. The model IN USE must always be there,
    //          or the dropdown would sit blank precisely while it is being used.
    const elencoModelli = useMemo(() => {
        const base = modelliDisponibili.length > 0
            ? modelliDisponibili.map((m: any) => ({ id: String(m.id), label: String(m.label || m.id), tier: getModelTier(String(m.id)), recommended: false }))
            : GEMINI_MODELS.map(m => ({ id: m.id, label: m.label, tier: m.tier as string, recommended: m.recommended }));
        if (!base.some(m => m.id === aiModel)) {
            base.unshift({ id: aiModel, label: aiModel, tier: getModelTier(aiModel), recommended: false });
        }
        return base;
    }, [modelliDisponibili, aiModel]);

    const handleDeleteAllTags = () => {
        setConfirmDialog({
            isOpen: true,
            title: t.deleteAllTags,
            message: t.confirmDeleteAllTagsMsg,
            onConfirm: () => {
                // ITALIANO: le trigger word restano sulle foto che le avevano. Prima se ne andavano
                //           anche loro mentre il riquadro delle trigger continuava a mostrarle, e
                //           niente le rimetteva: i .txt salvati dopo uscivano senza trigger, quelli
                //           delle foto importate dopo con. Non si svuota il riquadro: questo comando
                //           toglie i tag delle foto, non le trigger, che restano le prime nei .txt.
                // ENGLISH: trigger words stay on the photos that had them. They used to go too while
                //          the trigger box kept showing them, and nothing put them back: .txt files
                //          saved afterwards came out without the trigger, those of photos imported
                //          later with it. The box is not emptied: this command removes the photos'
                //          tags, not the triggers, which stay first in the .txt files.
                // ITALIANO: a galleria vuota l'elenco delle foto resta lo stesso (prev): un elenco nuovo,
                //           anche vuoto, diventava un passo vuoto che tagliava i passi da rifare, e dopo un
                //           Ctrl+Z di troppo le foto e le loro modifiche non salvate non tornavano piu'.
                // ENGLISH: with an empty gallery the photo list stays the same (prev): a new list, even an
                //          empty one, became an empty step that cut the steps to redo, and after one Ctrl+Z
                //          too many the photos and their unsaved edits never came back.
                // ITALIANO: il riquadro di adesso, non quello di quando si e' aperta la domanda: intanto un'AI esterna
                //           puo' averci messo una trigger, che spariva da tutte le foto restando nel riquadro.
                // ENGLISH: the current box, not the one from when the question opened: meanwhile an external AI may have
                //          put a trigger there, which vanished from every photo while staying in the box.
                const triggerAdesso = globalTriggersRef.current;
                setImages(prev => prev.length === 0 ? prev : prev.map(img => ({ ...img, tags: triggerAdesso.filter(tg => img.tags.includes(tg)) })));
                setCustomProjectTags([]);
                setConfirmDialog(prev => ({ ...prev, isOpen: false }));
                soundManager.pop();
                showNotification(t.allTagsDeleted, "success");
            },
            onCancel: () => setConfirmDialog(prev => ({ ...prev, isOpen: false }))
        });
    };

    const handleCleanUnusedTags = () => {
        // ITALIANO: la stessa regola di allUniqueTags: una foto nel cestino non tiene in vita un tag
        //           del progetto (nelle Statistiche ha 0 usi, e restava nell'elenco e nell'export).
        // ENGLISH: the same rule as allUniqueTags: a photo in the trash does not keep a project tag
        //          alive (it has 0 uses in the Statistics, and it stayed in the list and the export).
        const usedTags = new Set(images.filter(img => !img.isTrashed).flatMap(img => img.tags));
        setCustomProjectTags(prev => prev.filter(tag => usedTags.has(tag)));
        showNotification(t.completed, 'success');
        soundManager.pop();
    };

    const handleDeleteTagFromProject = (tagToDelete: string) => {
        // ITALIANO: la X su una trigger word la toglie anche dal suo riquadro, come toglierla da li'
        //           a mano (che la toglie da tutte le foto). Prima lasciava le foto ma restava nel
        //           riquadro: i .txt salvati dopo uscivano senza, le foto importate dopo con.
        // ENGLISH: the X on a trigger word also takes it out of its box, like removing it there by
        //          hand (which strips it from every photo). It used to leave the photos but stay in
        //          the box: .txt files saved afterwards came out without it, photos imported later with.
        // ITALIANO: il riquadro di adesso, non quello di questo render: un'AI esterna puo' averlo appena cambiato.
        // ENGLISH: the current box, not this render's: an external AI may have just changed it.
        const triggerAdesso = globalTriggersRef.current;
        if (triggerAdesso.includes(tagToDelete)) {
            handleGlobalTagsChange(triggerAdesso.filter(tg => tg !== tagToDelete), triggerAdesso);
        } else {
            // ITALIANO: a galleria vuota niente passo vuoto (vedi handleDeleteAllTags).
            // ENGLISH: with an empty gallery no empty step (see handleDeleteAllTags).
            setImages(prev => prev.length === 0 ? prev : prev.map(img => ({
                ...img,
                tags: img.tags.filter(t => t !== tagToDelete)
            })));
        }
        setCustomProjectTags(prev => prev.filter(t => t !== tagToDelete));
        soundManager.click();
    };

    // ITALIANO: CHIUDE una singola immagine: la toglie dalla vista senza cestinarla e senza
    //           toccare nulla su disco — l'equivalente di "Chiudi progetto" per una sola foto.
    //           Se ha modifiche non salvate lo dice prima, cosi' non si perdono per distrazione.
    // ENGLISH: CLOSES a single image: removes it from view without trashing it and without
    //          touching anything on disk — the single-photo equivalent of "Close project".
    //          If it has unsaved changes it says so first, so they are not lost by accident.
    const handleCloseImage = useCallback((id: string) => {
        const img = imagesRef.current.find(i => i.id === id);
        if (!img) return;
        const chiudi = () => {
            // ITALIANO: NON libero qui la miniatura. Chiudere una foto e' un'azione ANNULLABILE
            //           (Ctrl+Z la riporta): se ne revocassi subito l'anteprima, all'annulla la foto
            //           tornerebbe con l'immagine ROTTA. Come per il cestino, l'anteprima resta valida
            //           e viene liberata in blocco alla chiusura/reset del progetto.
            // ENGLISH: do NOT free the thumbnail here. Closing a photo is an UNDOABLE action (Ctrl+Z
            //          brings it back): revoking its preview now would make the photo come back with a
            //          BROKEN image on undo. Like the trash, the preview stays valid and is freed in
            //          bulk on project close/reset.
            // ITALIANO: il file resta su disco: la foto conta ancora nell'impronta del backup.
            // ENGLISH: the file stays on disk: the photo still counts in the backup's fingerprint.
            fotoChiuseRef.current.set(id, { id, name: img.file.name, lotto: String(img.lottoImport || ''), cartella: String(img.cartellaImport || ''), foto: img });
            setImages(prev => prev.filter(i => i.id !== id));
            setSelectedForBulk(prev => prev.filter(x => x !== id));
            setSelectedImageId(prev => prev === id ? null : prev);
            soundManager.pop();
        };
        const nonSalvata = JSON.stringify(img.tags) !== JSON.stringify(img.originalTags);
        if (!nonSalvata) return chiudi();
        setConfirmDialog({
            isOpen: true,
            title: t.closeImageTitle,
            message: t.closeImageUnsavedMsg,
            onConfirm: () => { chiudi(); setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: () => {}, onCancel: () => {} }); },
            onCancel: () => setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: () => {}, onCancel: () => {} })
        });
    }, [t]);

    // ITALIANO: le foto che adesso NON sono in galleria ma che Ctrl+Z o Ctrl+Shift+Z possono riportare (chiuse con la
    //           X, importazione annullata), con il ricordo del disco di adesso.
    // ENGLISH: the photos that are NOT in the gallery now but that Ctrl+Z or Ctrl+Shift+Z can bring back (closed with
    //          the X, import undone), with the record of the disk as it is now.
    const fuoriGalleria = (): any[] => {
        const inGalleria = new Set(imagesRef.current.map(i => i.id));
        return withLiveOriginalTags([...fotoNeiPassi<any>(cronologiaRef.current.passi).values()].filter(f => !inGalleria.has(f.id)), discoNotoRef.current);
    };
    // ITALIANO: dopo una scrittura, il ricordo del disco anche delle foto fuori dalla galleria: setImages non le
    //           tocca, quindi l'effetto di discoNotoRef non le vede. `scritte` = le foto scritte coi loro tag;
    //           `seguite` = quelle il cui .txt l'ha riscritto qualcun altro, che nei passi ne prendono anche i tag
    //           (vedi seguiTxtNeiPassi): col solo ricordo aggiornato, il Salva dopo avrebbe riscritto il .txt
    //           coi tag vecchi senza chiedere. Prima una foto chiusa mentre si scriveva tornava col ricordo
    //           vecchio, e un tag tolto dopo restava nel .txt con «Nessuna modifica da salvare».
    // ENGLISH: after a write, the record of the disk of the photos out of the gallery too: setImages does not
    //          touch them, so the discoNotoRef effect does not see them. `scritte` = the photos written with their
    //          tags; `seguite` = those whose .txt someone else rewrote, which in the steps take its tags as well
    //          (see seguiTxtNeiPassi): with the record alone updated, the next Save would have rewritten the .txt
    //          with the old tags without asking. A photo closed while writing used to come back with the old
    //          record, and a tag removed afterwards stayed in the .txt with "No changes to save".
    const seguiFuoriGalleria = (scritte: { id: string; tags: string[] }[], seguite: Map<string, TxtSeguito>) => {
        scritte.forEach(s => discoNotoRef.current.set(s.id, [...s.tags]));
        if (seguite.size === 0) return;
        seguite.forEach((s, id) => discoNotoRef.current.set(id, [...s.tags]));
        // ITALIANO: ogni passo con il SUO riquadro delle trigger. Letto qui e non dentro l'aggiornamento: React puo' eseguirlo dopo
        //           l'effetto della cronologia, che intanto taglia e allunga i riquadri.
        // ENGLISH: every step with ITS OWN trigger box. Read here and not inside the update: React may run it after the history
        //          effect, which meanwhile cuts and extends the boxes.
        const riquadri = triggerHistoryRef.current;
        setHistory(prev => seguiTxtNeiPassi(prev, seguite, globalTriggersRef.current, tagDelleTriggerRef.current, riquadri));
    };

    // ITALIANO: Quando l'editor di tag salva un file, se quel file e' DAVVERO il .txt di una foto
    //           del progetto ne allineo i tag in memoria (sia tags sia originalTags). Senza questo,
    //           un successivo salvataggio del progetto riscriverebbe quel .txt con i tag vecchi,
    //           annullando in silenzio la modifica fatta nell'editor.
    //           SICUREZZA: l'editor apre QUALSIASI file, quindi NON basta il nome. Due foto (o due
    //           .txt) chiamate uguale in cartelle diverse sono comunissime nei dataset LoRA: abbinare
    //           per solo nome farebbe dirottare i tag della foto sbagliata e, al salvataggio, ne
    //           distruggerebbe il .txt vero. Percio' confronto l'IDENTITA' reale del file salvato con
    //           il sidecar della foto (stessa cartella) tramite isSameEntry sugli handle: allineo solo
    //           la foto il cui sidecar E' ESATTAMENTE quel file. Se l'identita' non e' verificabile
    //           (niente handle dall'editor, foto senza cartella, sidecar non ancora su disco) NON
    //           tocco nulla: meglio non sincronizzare che corrompere.
    // ENGLISH: When the tag editor saves a file, if that file is TRULY a project photo's .txt I sync
    //          its in-memory tags (both tags and originalTags). Without this, a later project save
    //          would rewrite that .txt with the old tags, silently undoing the editor's change.
    //          SAFETY: the editor opens ANY file, so the name alone is NOT enough. Two photos (or two
    //          .txt) with the same name in different folders are extremely common in LoRA datasets:
    //          matching by name alone would hijack the wrong photo's tags and, on save, destroy its
    //          real .txt. So I compare the saved file's REAL IDENTITY with the photo's sidecar (same
    //          folder) via isSameEntry on the handles: I sync only the photo whose sidecar IS EXACTLY
    //          that file. If identity can't be verified (no handle from the editor, folder-less photo,
    //          sidecar not yet on disk) I touch NOTHING: better not to sync than to corrupt.
    const handleTagEditorSaved = async (savedName: string, savedTags: string[], savedHandle?: any) => {
        if (!savedHandle || typeof savedHandle.isSameEntry !== 'function') return;
        // ITALIANO: solo un .txt e' il file di tag di una foto. Un img_001.json salvato accanto a
        //           img_001.png la "allineava" lo stesso (stesso nome, e isSameEntry lo provava il
        //           .json stesso): la foto risultava salvata mentre il suo .txt restava com'era.
        // ENGLISH: only a .txt is a photo's tag file. An img_001.json saved next to img_001.png still
        //          "synced" it (same name, and isSameEntry was proven by the .json itself): the photo
        //          counted as saved while its .txt stayed as it was.
        if (!savedName.toLowerCase().endsWith('.txt')) return;
        // ITALIANO: un import in corso che l'ha gia' letto lo rilegge (vedi processImportData): segnato subito, prima di
        //           ogni attesa. E la galleria e' quella di adesso, non quella del clic su Salva (`images`): l'import
        //           puo' essere finito durante una scrittura lenta. Prima la foto teneva i tag vecchi, «salvata».
        // ENGLISH: a running import that has already read it reads it again (see processImportData): marked at once,
        //          before any wait. And the gallery is the current one, not that of the click on Save (`images`): the
        //          import may have ended during a slow write. The photo used to keep the old tags, "saved".
        importInCorsoRef.current.forEach(v => v.txtScritti?.add(savedName.toLowerCase()));
        const inGalleria: any[] = imagesRef.current;
        // ITALIANO: il nome si confronta SENZA maiuscole, come fa l'import (makeFolderKeyer):
        //           IMG_001.JPG e img_001.txt sono una coppia. L'identita' vera la prova isSameEntry.
        // ENGLISH: the name is compared WITHOUT case, as the import does (makeFolderKeyer):
        //          IMG_001.JPG and img_001.txt are a pair. isSameEntry proves the real identity.
        const base = savedName.split('.').slice(0, -1).join('.').toLowerCase();
        // ITALIANO: cerco le foto la cui cartella contiene ESATTAMENTE questo file salvato. Tutte, non
        //           la prima: a.png e a.jpg nella stessa cartella hanno lo stesso a.txt, e prima si
        //           allineava solo la prima trovata; l'altra restava coi tag vecchi e il suo Salva
        //           riscriveva a.txt sopra il file dell'editor.
        // ENGLISH: find the photos whose folder contains EXACTLY this saved file. All of them, not the
        //          first: a.png and a.jpg in the same folder have the same a.txt, and only the first
        //          one found used to sync; the other kept the old tags and its Save rewrote a.txt over
        //          the editor's file.
        // ITALIANO: anche fra le foto fuori dalla galleria: prima una foto chiusa tornava con Ctrl+Z coi tag vecchi,
        //           "salvata", mentre il .txt aveva quelli dell'editor.
        // ENGLISH: among the photos out of the gallery too: a closed photo used to come back with Ctrl+Z with the old
        //          tags, "saved", while the .txt held the editor's.
        const fuori = fuoriGalleria();
        const matchIds = new Set<string>();
        for (const img of [...inGalleria, ...fuori]) {
            if (img.file.name.split('.').slice(0, -1).join('.').toLowerCase() !== base) continue;
            const dir = img.dirHandle;
            if (!dir || typeof dir.getFileHandle !== 'function') continue;
            try {
                const sidecar = await dir.getFileHandle(savedName);
                if (await savedHandle.isSameEntry(sidecar)) matchIds.add(img.id);
            } catch { /* ITALIANO: sidecar assente o non confrontabile: salto, per prudenza */ }
        }
        // ITALIANO: anche quando una foto con la cartella combacia: a.jpg da "Carica cartella" e a.png
        //           trascinata, nella stessa cartella, hanno lo stesso a.txt; prima a.png restava coi tag
        //           vecchi e il suo Salva riscriveva a.txt sopra il file dell'editor.
        // ENGLISH: also when a photo with a folder matches: a.jpg from "Load folder" and a.png dropped in,
        //          in the same folder, share a.txt; a.png used to keep the old tags and its Save rewrote
        //          a.txt over the editor's file.
        const dalDisco = new Map<string, string[]>();
        {
            // ITALIANO: foto SENZA cartella ("Carica immagini", trascinamento): nessun handle da
            //           confrontare, e prima restavano coi tag vecchi, che il primo "Salva" dopo una
            //           modifica riscriveva sopra il file dell'editor. In Electron si rilegge il .txt
            //           di ognuna dal SUO percorso vero (lo stesso canale dell'import): solo se sul
            //           disco c'e' altro rispetto a originalTags la foto si allinea, come sopra. Una
            //           foto omonima di un'altra cartella, col suo .txt invariato, non cambia.
            // ENGLISH: photos WITHOUT a folder ("Load images", drag and drop): no handle to compare,
            //          and they used to keep the old tags, which the first "Save" after an edit wrote
            //          over the editor's file. In Electron each one's .txt is read again from ITS real
            //          path (the same channel as the import): only if the disk holds something other
            //          than originalTags does the photo sync, as above. A same-named photo from another
            //          folder, with its .txt unchanged, does not change.
            const senzaCartella = [...inGalleria, ...fuori].filter(img => !img.dirHandle && img.file.name.split('.').slice(0, -1).join('.').toLowerCase() === base);
            const api = senzaCartella.length > 0 ? (window as any).electronAPI : null;
            const conApi = !!api && typeof api.readSidecarTags === 'function' && typeof api.getPathForFile === 'function';
            for (const img of conApi ? senzaCartella : []) {
                const percorso = api.getPathForFile(img.file) || img.filePath || '';
                if (!percorso) continue;
                try {
                    const letti = await api.readSidecarTags([percorso]);
                    const s = Array.isArray(letti) ? letti[0] : null;
                    if (!s || s.skipped || typeof s.content !== 'string' || String(s.name).toLowerCase() !== savedName.toLowerCase()) continue;
                    const sulDisco = parseSidecarText(s.content).tags;
                    // ITALIANO: anche uguale, se il .txt all'import non si era letto: ora e' scritto e noto.
                    // ENGLISH: also when equal, if the .txt was unread at import: it is now written and known.
                    if (JSON.stringify(sulDisco) !== JSON.stringify(img.originalTags || []) || txtNonLettoInVigore(img)) dalDisco.set(img.id, sulDisco);
                } catch { /* ITALIANO: .txt non rileggibile: la foto resta com'era / ENGLISH: .txt not readable: the photo stays as it was */ }
            }
        }
        if (matchIds.size === 0 && dalDisco.size === 0) return;
        const fonte = inGalleria.find(i => matchIds.has(i.id))?.id;
        const seguite = new Map<string, TxtSeguito>();
        for (const img of fuori) {
            const tags = matchIds.has(img.id) ? savedTags : dalDisco.get(img.id);
            if (tags) seguite.set(img.id, { tags, prima: img.originalTags || [], fonte: matchIds.has(img.id) ? fonte : undefined });
        }
        seguiFuoriGalleria([], seguite);
        // ITALIANO: nessuna foto in galleria da allineare: niente setImages, che farebbe un passo vuoto.
        // ENGLISH: no gallery photo to sync: no setImages, which would make an empty step.
        if (!inGalleria.some(i => matchIds.has(i.id) || dalDisco.has(i.id))) return;
        // ITALIANO: una trigger word ancora da salvare resta sulla foto (vedi tagDopoEditor): l'editor
        //           non l'ha mai vista, e prima spariva insieme alla sua scrittura nel .txt.
        // ENGLISH: a trigger word still to be saved stays on the photo (see tagDopoEditor): the editor
        //          never saw it, and it used to vanish along with its write into the .txt.
        setImages(prev => prev.map(i =>
            matchIds.has(i.id) ? { ...i, ...tagDopoEditor(i.tags, i.originalTags || [], savedTags, globalTriggers, i.baseTxtNonLetto) }
                : dalDisco.has(i.id) ? { ...i, ...tagDopoEditor(i.tags, i.originalTags || [], dalDisco.get(i.id) || [], globalTriggers, i.baseTxtNonLetto) } : i
        ));
    };

    // ITALIANO: useCallback con identita' STABILE (nessuna dipendenza): cosi' passandolo a tutte le
    //           card memorizzate della galleria non le fa ridisegnare. Uso la forma "funzionale" di
    //           setSelectedImageId per non dover leggere selectedImageId (che lo renderebbe instabile).
    // ENGLISH: useCallback with a STABLE identity (no deps): so passing it to every memoized gallery
    //          card does not force them to re-render. I use the functional form of setSelectedImageId
    //          to avoid reading selectedImageId (which would make it unstable).
    const handleMoveToTrash = useCallback((id: string) => {
        setImages(prev => prev.map(img => img.id === id ? { ...img, isTrashed: true } : img));
        // ITALIANO: tolgo la foto anche dalla selezione in blocco (o resterebbe taggabile/riscrivibile).
        // ENGLISH: also drop the photo from the bulk selection (else it stays taggable/writable).
        setSelectedForBulk(prev => prev.filter(x => x !== id));
        setSelectedImageId(prev => prev === id ? null : prev);
        soundManager.pop();
    }, []);

    // ITALIANO: Sposta nel cestino TUTTE le foto selezionate in una volta. Come per la singola,
    //           e' un'azione REVERSIBILE: le foto finiscono nel cestino dell'app e si possono
    //           ripristinare; nessun file viene toccato su disco finche' non si svuota il cestino.
    //           Agisco solo su quelle NON gia' cestinate, azzero la selezione (cosi' il pannello si
    //           chiude da solo) e chiudo il visualizzatore se stava mostrando una delle cestinate.
    // ENGLISH: Move ALL selected photos to the trash at once. Like the single-photo action it is
    //          REVERSIBLE: the photos land in the app's trash and can be restored; no file on disk
    //          is touched until the trash is emptied. It only acts on the ones NOT already trashed,
    //          clears the selection (so the panel closes by itself) and closes the viewer if it was
    //          showing one of the trashed photos.
    const handleMoveSelectedToTrash = useCallback(() => {
        const ids = new Set(selectedForBulkRef.current);
        if (ids.size === 0) return;
        // ITALIANO: il conteggio si calcola PRIMA, sulla copia sempre aggiornata: contarlo dentro
        //           l'aggiornamento di stato lo farebbe contare due volte (React puo' rieseguire
        //           quella funzione) e il messaggio direbbe un numero sbagliato.
        // ENGLISH: the count is computed BEFORE, on the always-current copy: counting inside the
        //          state updater would double it (React may re-run that function) and the message
        //          would show a wrong number.
        const quante = imagesRef.current.filter(img => ids.has(img.id) && !img.isTrashed).length;
        if (quante === 0) return;
        setImages(prev => prev.map(img => (ids.has(img.id) && !img.isTrashed ? { ...img, isTrashed: true } : img)));
        setSelectedImageId(prev => (prev && ids.has(prev) ? null : prev));
        setSelectedForBulk([]);
        setStagedBulkTags([]);
        soundManager.pop();
        showNotification(t.movedToTrashCount.replace('{n}', String(quante)), 'info');
    }, [t]);

    // ITALIANO: Cestina la foto APERTA nel visualizzatore e passa direttamente alla
    //           successiva (o alla precedente se era l'ultima), senza chiudere la finestra.
    //           Chiude solo se non resta piu' nessuna foto. Il "prossimo" si calcola PRIMA
    //           di cestinare, sulla lista visibile in quel momento.
    // ENGLISH: Trash the OPEN photo in the viewer and jump straight to the next one (or the
    //          previous if it was the last), without closing the window. Closes only if no
    //          photo is left. "Next" is computed BEFORE trashing, on the currently shown list.
    const handleTrashFromLightbox = (id: string) => {
        const idx = lightboxImages.findIndex(img => img.id === id);
        const nextImg = idx === -1 ? null : (lightboxImages[idx + 1] || lightboxImages[idx - 1] || null);
        setImages(prev => prev.map(img => img.id === id ? { ...img, isTrashed: true } : img));
        // ITALIANO: come sopra, tolgo la foto cestinata dalla selezione in blocco.
        // ENGLISH: as above, drop the trashed photo from the bulk selection.
        setSelectedForBulk(prev => prev.filter(x => x !== id));
        setSelectedImageId(nextImg ? nextImg.id : null);
        soundManager.pop();
    };

    const handleRestore = (id: string) => {
        setImages(prev => prev.map(img => img.id === id ? { ...img, isTrashed: false } : img));
        soundManager.pop();
    };

    // ITALIANO: Sposta nel CESTINO DI WINDOWS l'immagine e il suo .txt, e ritorna l'ESITO VERO.
    //           O il file arriva nel Cestino di Windows, da dove si recupera, o non si tocca niente
    //           e chi chiama lo viene a sapere. Due cose sono state tolte da qui, ed erano tutte e
    //           due bugie sui file dell'utente:
    //           1) il ripiego `removeEntry`, che quando il Cestino falliva (file bloccato, permessi)
    //              cancellava il file DAVVERO, senza cestino e senza possibilita' di recupero — cioe'
    //              proprio nel caso in cui l'utente aveva piu' bisogno di poter tornare indietro;
    //           2) il `return true` finale, che dichiarava riuscita anche una cancellazione mai
    //              avvenuta: l'app diceva "File eliminati con successo" e toglieva la foto dal
    //              progetto mentre il file era ancora al suo posto.
    //           Un .txt assente (foto senza tag) NON e' un errore: lo salta gia' il canale di sistema.
    // ENGLISH: Moves the image and its .txt to the WINDOWS RECYCLE BIN and returns the REAL outcome.
    //          Either the file reaches the Recycle Bin, where it can be restored, or nothing is
    //          touched and the caller is told. Two things were removed from here, both of them lies
    //          about the user's files:
    //          1) the `removeEntry` fallback, which on a failed trash (locked file, permissions)
    //             deleted the file FOR GOOD, no bin and no way back — exactly when the user most
    //             needed to be able to undo;
    //          2) the trailing `return true`, which declared success for a deletion that never
    //             happened: the app said "Files deleted successfully" and dropped the photo from the
    //             project while the file was still sitting on disk.
    //          A missing .txt (photo with no tags) is NOT an error: the system channel already skips it.
    // ITALIANO: 'trashed' = nel Cestino di Windows, recuperabile · 'nopath' = il Cestino non e'
    //           raggiungibile perche' di questa foto non si conosce il percorso su disco, ma la
    //           cartella e' aperta e la cancellazione diretta sarebbe possibile (DEFINITIVA) ·
    //           'failed' = non si e' potuto fare niente.
    //           STORIA, perche' spiega perche' esiste 'nopath': il selettore di cartelle del browser
    //           consegna file SENZA percorso su disco, quindi `getPathForFile` torna vuoto e per un
    //           po' questo ha significato che nessuna foto aperta con "Carica Cartella" poteva
    //           andare nel Cestino di Windows (provato il 17 agosto 2026 sull'app vera: "Foto
    //           spostate nel Cestino di Windows: 0"). Ora il percorso lo cattura il processo
    //           principale al momento della scelta e arriva qui come `img.filePath`, quindi il caso
    //           normale e' 'trashed'. Restano su 'nopath' due situazioni: le unita' senza Cestino
    //           (cartelle di RETE, chiavette USB, schede SD: Windows rifiuta lo spostamento) e
    //           l'anteprima nel browser, dove non c'e' il guscio Electron.
    // ENGLISH: 'trashed' = in the Windows Recycle Bin, recoverable · 'nopath' = the Recycle Bin is
    //          out of reach because this photo's path on disk is unknown, but its folder is open and
    //          a direct delete would work (PERMANENTLY) · 'failed' = nothing could be done.
    //          HISTORY, because it explains why 'nopath' exists: the browser's folder picker hands
    //          over files WITHOUT a path on disk, so `getPathForFile` comes back empty, and for a
    //          while that meant no photo opened with "Load Folder" could reach the Windows Recycle
    //          Bin (verified 2026-08-17 on the real app: "Photos moved to the Windows Recycle Bin:
    //          0"). The path is now captured by the main process at pick time and arrives here as
    //          `img.filePath`, so the normal case is 'trashed'. Two situations stay on 'nopath':
    //          drives with no Recycle Bin (NETWORK folders, USB sticks, SD cards: Windows refuses
    //          the move) and the browser preview, where there is no Electron shell.
    // ITALIANO: I due percorsi su disco di una foto: l'immagine e il .txt con lo stesso nome.
    //           Sta qui, in un posto solo, perche' lo usano sia chi manda i file nel Cestino di
    //           Windows sia chi ce li ripesca. Se i due calcolassero il nome in modo anche solo
    //           leggermente diverso, l'annullamento andrebbe a cercare file che non ha mai
    //           cestinato e direbbe "non trovato" su roba che nel Cestino c'e' eccome.
    // ENGLISH: The two on-disk paths of a photo: the image and the same-named .txt. It lives here,
    //          in one place, because both the code that sends files to the Windows Recycle Bin and
    //          the code that fishes them back out use it. If the two worked the name out even
    //          slightly differently, the undo would look for files it never trashed and report
    //          "not found" for things that are sitting right there in the Recycle Bin.
    const percorsiSuDisco = (img: any): { imgPath: string; txtPath: string } => {
        const apiLocale = (window as any).electronAPI;
        const imgPath = (apiLocale && typeof apiLocale.getPathForFile === 'function' ? apiLocale.getPathForFile(img.file) : '') || img.filePath || '';
        if (!imgPath) return { imgPath: '', txtPath: '' };
        return { imgPath, txtPath: imgPath.replace(/\.[^.\\/]+$/, '') + '.txt' };
    };

    // ITALIANO: a.png e a.jpg nella stessa cartella usano lo STESSO a.txt: l'import lo da' a tutte
    //           e due (makeFolderKeyer), Kohya pure, e Salva lo sa. Togliendo solo a.png, a.txt
    //           deve restare per a.jpg: prima se ne andava con a.png, e a.jpg restava in galleria
    //           "salvata" ma senza piu' il suo .txt sul disco (per sempre, su chiavette e schede SD).
    //           Dice se un'ALTRA foto ancora nel progetto (in galleria o nel cestino dell'app) usa
    //           il .txt di `img`. `giaTolte` sono le foto gia' tolte nella stessa operazione: restano
    //           in imagesRef fino alla fine del giro, e senza saltarle il .txt non se ne andrebbe
    //           mai. Cosi' il .txt parte con l'ultima foto che lo usa. In caso di dubbio (errore) il
    //           .txt resta: un .txt in piu' sul disco e' innocuo, una didascalia persa no.
    // ENGLISH: a.png and a.jpg in the same folder use the SAME a.txt: the import gives it to both
    //          (makeFolderKeyer), so does Kohya, and Save knows it. Removing only a.png, a.txt must
    //          stay for a.jpg: it used to leave with a.png, and a.jpg stayed in the gallery "saved"
    //          but with no .txt left on disk (for good, on USB sticks and SD cards).
    //          Tells whether ANOTHER photo still in the project (gallery or app trash) uses the .txt
    //          of `img`. `giaTolte` are the photos already removed in the same operation: they stay
    //          in imagesRef until the loop ends, and without skipping them the .txt would never
    //          leave. So the .txt goes with the last photo that uses it. When in doubt (an error)
    //          the .txt stays: an extra .txt on disk is harmless, a lost caption is not.
    const txtUsatoDaAltre = async (img: any, giaTolte?: Set<string>): Promise<boolean> => {
        try {
            const nome = sidecarTagFileName(img.file.name).toLowerCase();
            const mio = percorsiSuDisco(img).txtPath.toLowerCase();
            // ITALIANO: anche le foto chiuse con la X della scheda: sono ancora sul disco e Ctrl+Z le
            //           riporta; prima il loro .txt condiviso se ne andava (per sempre su chiavette e SD).
            // ENGLISH: photos closed with the card's X too: they are still on disk and Ctrl+Z brings them
            //          back; their shared .txt used to leave (for good on USB sticks and SD cards).
            const chiuse = [...fotoChiuseRef.current.values()].map((c: any) => c && c.foto).filter(Boolean);
            // ITALIANO: e le foto di un import ancora in corso in questo progetto (importInCorsoRef), che in
            //           galleria entrano solo alla fine: svuotando a.png mentre a.jpg arrivava, a.txt se ne
            //           andava e a.jpg entrava "salvata" ma senza il suo .txt sul disco. Non hanno un id.
            // ENGLISH: and the photos of an import still running in this project (importInCorsoRef), which enter
            //          the gallery only at the end: emptying a.png while a.jpg was on its way in, a.txt left
            //          and a.jpg came in "saved" but with no .txt on disk. They have no id.
            const inArrivo = importInCorsoRef.current.filter(v => v.progetto === progettoGenRef.current)
                .flatMap(v => v.foto).map((f: any) => ({ file: f.file, filePath: f.percorso, dirHandle: f.cartella }));
            // ITALIANO: e quelle che stanno solo nei passi della cronologia (l'importazione annullata con Ctrl+Z):
            //           sono sul disco e Ctrl+Shift+Z le riporta, "salvate"; prima il loro .txt condiviso se ne andava.
            // ENGLISH: and those that are only in the history steps (the import undone with Ctrl+Z): they are on
            //          disk and Ctrl+Shift+Z brings them back, "saved"; their shared .txt used to leave.
            const giaViste = new Set<string>([...imagesRef.current, ...chiuse].map((f: any) => f.id));
            const daPassi = [...fotoNeiPassi<any>(cronologiaRef.current.passi).values()].filter(f => !giaViste.has(f.id));
            for (const altra of [...imagesRef.current, ...chiuse, ...daPassi, ...inArrivo] as any[]) {
                if (!altra || altra.id === img.id || (giaTolte && giaTolte.has(altra.id))) continue;
                if (!altra.file || sidecarTagFileName(altra.file.name).toLowerCase() !== nome) continue;
                // ITALIANO: lo stesso nome INTERO (a.png e a.png) non e' un'altra foto che usa il .txt:
                //           o sta in un'altra cartella (e allora il .txt e' un altro), o e' lo STESSO
                //           file, per esempio la foto chiusa con la X e poi riaperta con un id nuovo.
                //           Prima quella foto chiusa teneva a.txt sul disco, orfano, mentre l'immagine
                //           se ne andava. Le maiuscole non contano, come per Windows.
                // ENGLISH: the same WHOLE name (a.png and a.png) is not another photo using the .txt:
                //          either it sits in another folder (so the .txt is another one), or it is the
                //          SAME file, e.g. the photo closed with the X and reopened with a new id. That
                //          closed photo used to keep a.txt on disk, orphaned, while the image left.
                //          Case does not count, as for Windows.
                if (String(altra.file.name).toLowerCase() === String(img.file.name).toLowerCase()) continue;
                // ITALIANO: una copia chiusa che e' lo STESSO file di una foto gia' tolta nella stessa
                //           operazione (a.jpg chiusa con la X, riaperta con un id nuovo e appena svuotata)
                //           non usa piu' niente: prima teneva a.txt sul disco, orfano, quando le due
                //           gemelle erano state chiuse e riaperte. Stessa regola di
                //           copieChiuseDelloStessoFile: stesso nome intero e stesso percorso, oppure, senza
                //           percorsi, la stessa cartella aperta.
                // ENGLISH: a closed copy that is the SAME file as a photo already removed in the same
                //          operation (a.jpg closed with the X, reopened with a new id and just emptied)
                //          uses nothing any more: it used to keep a.txt on disk, orphaned, when both twins
                //          had been closed and reopened. Same rule as copieChiuseDelloStessoFile: same
                //          whole name and same path, or, with no paths, the same open folder.
                if (giaTolte && giaTolte.size > 0 && !imagesRef.current.some(i => i.id === altra.id)) {
                    const suaImg = percorsiSuDisco(altra).imgPath.toLowerCase();
                    let giaTolta = false;
                    for (const tolta of imagesRef.current as any[]) {
                        if (!giaTolte.has(tolta.id) || !tolta.file || String(tolta.file.name).toLowerCase() !== String(altra.file.name).toLowerCase()) continue;
                        const imgTolta = percorsiSuDisco(tolta).imgPath.toLowerCase();
                        // ITALIANO: anche la coppia MISTA (la copia chiusa col solo percorso, la foto tolta con
                        //           la sola cartella), con la regola severa di copieChiuseDelloStessoFile:
                        //           cartella con il nome di quella del percorso, stessa dimensione e data.
                        //           Prima restava "viva" e a.txt rimaneva orfano dopo aver tolto le due gemelle.
                        // ENGLISH: the MIXED pair too (the closed copy with only the path, the removed photo
                        //          with only the folder), with the strict rule of copieChiuseDelloStessoFile:
                        //          folder named like the path's one, same size and date. It used to stay
                        //          "alive" and a.txt was left orphaned after removing both twins.
                        const pTolta = imgTolta && !suaImg ? tolta : suaImg && !imgTolta ? altra : null;
                        const cTolta = pTolta === tolta ? altra : tolta;
                        const partiTolta = pTolta && !pTolta.dirHandle && cTolta.dirHandle
                            ? (imgTolta || suaImg).replace(/\//g, '\\').split('\\').filter(Boolean) : null;
                        giaTolta = suaImg && imgTolta ? suaImg === imgTolta
                            : partiTolta ? partiTolta.length >= 2 && partiTolta[partiTolta.length - 2] === String(cTolta.dirHandle.name || '').toLowerCase()
                                && typeof tolta.file.size === 'number' && tolta.file.size === altra.file.size
                                && typeof tolta.file.lastModified === 'number' && tolta.file.lastModified === altra.file.lastModified
                            : !!(tolta.dirHandle && altra.dirHandle && (tolta.dirHandle === altra.dirHandle
                                || (typeof tolta.dirHandle.isSameEntry === 'function' && await tolta.dirHandle.isSameEntry(altra.dirHandle))));
                        if (giaTolta) break;
                    }
                    if (giaTolta) continue;
                }
                // ITALIANO: con i due percorsi su disco decide il percorso (stessa cartella o no);
                //           senza (anteprima nel browser) decide la cartella aperta.
                // ENGLISH: with both paths on disk the path decides (same folder or not); without
                //          them (browser preview) the open folder decides.
                const suo = percorsiSuDisco(altra).txtPath.toLowerCase();
                if (mio && suo) { if (suo === mio) return true; continue; }
                // ITALIANO: la coppia MISTA (vedi stessaFotoMista in alreadyOpen.ts): una foto ha solo il
                //           percorso (trascinata), l'altra solo la cartella aperta, senza percorso (una
                //           cartella di rete con "Carica Cartella"). Prima la si saltava, e "Elimina per
                //           sempre" toglieva il .txt che l'altra usava ancora. Se la cartella aperta ha il
                //           nome della cartella del percorso, il .txt resta: nel dubbio vince la didascalia.
                // ENGLISH: the MIXED pair (see stessaFotoMista in alreadyOpen.ts): one photo has only the
                //          path (dropped), the other only the open folder, with no path (a network folder
                //          with "Load Folder"). It used to be skipped, and "Delete for good" removed the .txt
                //          the other one still used. When the open folder has the name of the path's
                //          folder, the .txt stays: when in doubt the caption wins.
                const soloPercorso = mio ? img : suo ? altra : null;
                const soloCartella = mio ? altra : img;
                if (soloPercorso && !soloPercorso.dirHandle && soloCartella.dirHandle) {
                    const parti = (mio || suo).replace(/\//g, '\\').split('\\').filter(Boolean);
                    if (parti.length >= 2 && parti[parti.length - 2] === String(soloCartella.dirHandle.name || '').toLowerCase()) return true;
                    continue;
                }
                if (!img.dirHandle || !altra.dirHandle) continue;
                if (altra.dirHandle === img.dirHandle) return true;
                if (typeof img.dirHandle.isSameEntry === 'function' && await img.dirHandle.isSameEntry(altra.dirHandle)) return true;
            }
            return false;
        } catch (err) {
            console.warn('[Cestino] Non so se il .txt serve ad altre foto: lo lascio sul disco.', err);
            return true;
        }
    };

    // ITALIANO: le foto chiuse con la X che sono lo STESSO file di quelle appena tolte dal disco (la
    //           foto chiusa e poi riaperta con un id nuovo): stesso nome intero, senza maiuscole, e
    //           stesso percorso; senza percorsi, la stessa cartella aperta (come txtUsatoDaAltre).
    //           Restavano fra le chiuse e nella cronologia: un Ctrl+Z le rimetteva in galleria senza
    //           file, e contavano ancora nell'impronta del backup. Una copia di nuovo in galleria
    //           (riportata con Ctrl+Z) non si tocca; nel dubbio (errore) la copia resta.
    // ENGLISH: the photos closed with the X that are the SAME file as the ones just taken off the disk
    //          (the photo closed and then reopened with a new id): same whole name, ignoring case,
    //          and same path; with no paths, the same open folder (as txtUsatoDaAltre). They stayed
    //          among the closed photos and in the history: one Ctrl+Z put them back in the gallery
    //          with no file, and they still counted in the backup fingerprint. A copy back in the
    //          gallery (brought back with Ctrl+Z) is left alone; when in doubt (an error) it stays.
    // ITALIANO: anche le copie che stanno SOLO nei passi della cronologia (la cartella riaperta e poi annullata con
    //           Ctrl+Z): non sono fra le chiuse, e Ctrl+Shift+Z le riportava in galleria senza file.
    // ENGLISH: the copies that are ONLY in the history steps too (the folder reopened and then undone with Ctrl+Z):
    //          they are not among the closed ones, and Ctrl+Shift+Z brought them back to the gallery with no file.
    const copieChiuseDelloStessoFile = async (tolte: any[]): Promise<string[]> => {
        const trovate: string[] = [];
        const nonChiuse = new Set([...imagesRef.current.map(i => i.id), ...tolte.map(f => f && f.id)]);
        const candidate = new Map<string, any>(fotoNeiPassi<any>(cronologiaRef.current.passi));
        fotoChiuseRef.current.forEach((voce: any, id) => candidate.set(id, voce && voce.foto));
        for (const [id, chiusa] of candidate) {
            if (!chiusa || !chiusa.file || nonChiuse.has(id)) continue;
            for (const img of tolte) {
                if (!img || !img.file || String(img.file.name).toLowerCase() !== String(chiusa.file.name).toLowerCase()) continue;
                try {
                    const mio = percorsiSuDisco(img).imgPath.toLowerCase();
                    const suo = percorsiSuDisco(chiusa).imgPath.toLowerCase();
                    // ITALIANO: la coppia MISTA (vedi txtUsatoDaAltre): una col solo percorso, l'altra con la
                    //           sola cartella. E' lo stesso file se la cartella aperta ha il nome della
                    //           cartella del percorso e dimensione e data di modifica coincidono (la regola
                    //           di stessaFotoMista): qui sbagliare toglierebbe dalle chiuse un altro file.
                    // ENGLISH: the MIXED pair (see txtUsatoDaAltre): one with only the path, the other with
                    //          only the folder. It is the same file when the open folder has the name of the
                    //          path's folder and size and modification date match (the stessaFotoMista rule):
                    //          a mistake here would take another file off the closed list.
                    const soloPercorso = mio && !suo ? img : suo && !mio ? chiusa : null;
                    const soloCartella = soloPercorso === img ? chiusa : img;
                    const partiMiste = soloPercorso && !soloPercorso.dirHandle && soloCartella.dirHandle
                        ? (mio || suo).replace(/\//g, '\\').split('\\').filter(Boolean) : null;
                    const stesso = mio && suo ? mio === suo
                        : partiMiste ? partiMiste.length >= 2 && partiMiste[partiMiste.length - 2] === String(soloCartella.dirHandle.name || '').toLowerCase()
                            && typeof img.file.size === 'number' && img.file.size === chiusa.file.size
                            && typeof img.file.lastModified === 'number' && img.file.lastModified === chiusa.file.lastModified
                        : !!(img.dirHandle && chiusa.dirHandle && (img.dirHandle === chiusa.dirHandle
                            || (typeof img.dirHandle.isSameEntry === 'function' && await img.dirHandle.isSameEntry(chiusa.dirHandle))));
                    if (stesso) { trovate.push(id); break; }
                } catch (err) {
                    console.warn('[Cestino] Non so se la foto chiusa e\' lo stesso file: la lascio fra le chiuse.', err);
                }
            }
        }
        return trovate;
    };

    // ITALIANO: `spostati` (facoltativo) dice cosa e' arrivato DAVVERO nel Cestino di Windows. Il
    //           canale risponde 'ok' anche per un file che non c'e' (il .txt di una foto senza tag):
    //           solo il conto `trashed` distingue "spostato" da "non c'era". "Annulla lo
    //           svuotamento" deve ripescare solo cio' che e' stato spostato, o tirerebbe fuori un
    //           omonimo lasciato nel Cestino da uno svuotamento vecchio.
    // ENGLISH: `spostati` (optional) tells what REALLY reached the Windows Recycle Bin. The channel
    //          answers 'ok' also for a file that is not there (the .txt of a photo with no tags):
    //          only the `trashed` count tells "moved" from "was not there". "Undo the emptying"
    //          must fish back only what was moved, or it would pull out a namesake left in the
    //          Recycle Bin by an older emptying.
    // ITALIANO: `giaTolte` (facoltativo): le foto gia' tolte nella stessa operazione (vedi
    //           txtUsatoDaAltre).
    // ENGLISH: `giaTolte` (optional): the photos already removed in the same operation (see
    //          txtUsatoDaAltre).
    const deleteImageFiles = async (img: any, spostati?: { img?: boolean; txt?: boolean; condiviso?: boolean }, giaTolte?: Set<string>): Promise<'trashed' | 'nopath' | 'failed' | 'norecycle'> => {
        const api = (window as any).electronAPI;
        if (!api || typeof api.getPathForFile !== 'function' || typeof api.trashFiles !== 'function') {
            return img.dirHandle ? 'nopath' : 'failed';
        }
        try {
            // ITALIANO: `getPathForFile` resta PRIMO, cosi' le foto caricate una per una o
            //           trascinate continuano a comportarsi esattamente come prima. `img.filePath`
            //           copre solo il buco che lascia il selettore di cartelle del browser.
            // ENGLISH: `getPathForFile` stays FIRST, so photos loaded individually or dropped in
            //          keep behaving exactly as before. `img.filePath` only fills the gap left by
            //          the browser's folder picker.
            const { imgPath, txtPath } = percorsiSuDisco(img);
            if (!imgPath) return img.dirHandle ? 'nopath' : 'failed';
            // ITALIANO: due chiamate separate, non una sola con due percorsi: il canale ritorna un
            //           `ok` unico per tutto il gruppo, quindi con un .txt bloccato l'esito diceva
            //           "non riuscito" mentre l'IMMAGINE era gia' nel Cestino di Windows — e la foto
            //           restava nel cestino dell'app a puntare a un file che non c'e' piu'.
            //           Quello che conta per togliere la foto dal progetto e' l'immagine; un .txt
            //           rimasto indietro e' un residuo innocuo, e viene annotato nel registro.
            // ENGLISH: two separate calls, not one with both paths: the channel returns a single `ok`
            //          for the whole batch, so a locked .txt reported failure while the IMAGE had
            //          already reached the Recycle Bin - and the photo stayed in the app's trash
            //          pointing at a file that was gone. What decides whether the photo leaves the
            //          project is the image; a .txt left behind is a harmless leftover, logged here.
            // ITALIANO: e il .txt parte SOLO DOPO che l'immagine e' arrivata nel Cestino di Windows.
            //           Prima partiva comunque: con l'immagine bloccata la foto restava nel cestino
            //           dell'app ("Non rimosse: 1") ma il suo .txt era gia' sparito dal disco, e
            //           ripristinandola Salva non trovava niente da riscrivere. La coppia resta unita.
            // ENGLISH: and the .txt goes ONLY AFTER the image has reached the Windows Recycle Bin.
            //          It used to go regardless: with the image locked the photo stayed in the app's
            //          trash ("Not removed: 1") but its .txt had already left the disk, and after a
            //          restore Save found nothing to rewrite. The pair stays together.
            // ITALIANO: il .txt serve a un'altra foto? Si chiede anche PRIMA, senza aspettare la risposta: se il
            //           progetto si chiude mentre l'immagine si sposta, dopo gli elenchi sono vuoti e la
            //           risposta sarebbe sempre no, con la gemella ancora sul disco.
            // ENGLISH: does another photo need the .txt? It is asked BEFORE too, without waiting for the answer: if
            //          the project closes while the image is moving, the lists are empty afterwards and the
            //          answer would always be no, with the twin still on disk.
            const progetto = progettoGenRef.current;
            const servivaPrima = txtUsatoDaAltre(img, giaTolte);
            const resImg = await api.trashFiles([imgPath]);
            // ITALIANO: 'rifiutato' vuol dire che il Cestino di Windows non e' applicabile a questo
            //           file (cartella di rete, chiavetta, scheda SD, o estensione fuori elenco).
            //           Con la cartella aperta ("Carica cartella") si torna 'nopath', cioe' la strada
            //           della seconda conferma, che cancella passando dalla cartella. Senza cartella
            //           (foto caricate una per una o trascinate) il programma non ha modo di
            //           cancellarle: si torna 'norecycle', e il messaggio dice perche' e cosa fare,
            //           invece del solo "Non rimosse: 1" a ogni tentativo.
            // ENGLISH: 'rifiutato' means the Windows Recycle Bin does not apply to this file (network
            //          folder, USB stick, SD card, or an extension outside the list). With the folder
            //          open ("Load Folder") we return 'nopath', the second-confirmation road, which
            //          deletes through the folder. With no folder (photos loaded one by one or
            //          dropped in) the program has no way to delete them: we return 'norecycle', and
            //          the message says why and what to do, instead of a bare "Not removed: 1" on
            //          every try.
            const esitoImg = resImg && Array.isArray(resImg.results) ? resImg.results[0] : undefined;
            if (esitoImg === 'ok') {
                if (spostati) spostati.img = !!(resImg && resImg.trashed > 0);
                // ITALIANO: il .txt serve ancora a un'altra foto del progetto: resta dov'e', e
                //           "Annulla lo svuotamento" non lo chiede indietro (spostati.txt falso).
                // ENGLISH: the .txt is still used by another photo of the project: it stays where
                //          it is, and "Undo the emptying" does not ask it back (spostati.txt false).
                // ITALIANO: `condiviso` dice PERCHE' il .txt non e' partito: e' rimasto per un'altra
                //           foto. Senza, un .txt mai esistito (trashed 0) sembrava uno rimasto qui.
                // ENGLISH: `condiviso` says WHY the .txt did not leave: it stayed for another photo.
                //          Without it, a .txt that never existed (trashed 0) looked like one kept here.
                if ((progetto !== progettoGenRef.current && await servivaPrima) || await txtUsatoDaAltre(img, giaTolte)) {
                    if (spostati) { spostati.txt = false; spostati.condiviso = true; }
                    return 'trashed';
                }
                const resTxt = await api.trashFiles([txtPath]);
                if (spostati) spostati.txt = !!(resTxt && resTxt.trashed > 0);
                if (resTxt && !resTxt.ok) console.warn('[Cestino] Il file di testo non e\' stato spostato:', txtPath);
                return 'trashed';
            }
            if (esitoImg === 'rifiutato') return img.dirHandle ? 'nopath' : 'norecycle';
            return 'failed';
        } catch (err) {
            console.warn('[Cestino] Spostamento nel Cestino di Windows non riuscito:', err);
            return 'failed';
        }
    };

    // ITALIANO: cancellazione DEFINITIVA dalla cartella aperta, senza Cestino di Windows e senza
    //           possibilita' di recupero. Si usa SOLO dopo che l'utente ha letto e confermato la
    //           seconda finestra, quella che lo dice a parole. Fino a stamattina questa stessa
    //           chiamata partiva da sola, in silenzio, ogni volta che il Cestino non era
    //           raggiungibile — cioe' sempre, per le cartelle aperte con "Carica Cartella" — e
    //           l'app annunciava comunque "File eliminati con successo".
    // ENGLISH: PERMANENT delete from the open folder: no Recycle Bin, no way back. Used ONLY after
    //          the user has read and confirmed the second dialog, the one that says so in words.
    //          Until this morning this very call ran on its own, silently, whenever the Recycle Bin
    //          was out of reach - that is, always, for folders opened with "Load Folder" - and the
    //          app still announced "Files deleted successfully".
    // ITALIANO: 'sparita' = il file non c'era gia' piu' (cancellato da Esplora file o da un altro PC): la foto
    //           esce dal progetto, ma non l'ha cancellata il programma. Prima contava come fallita e la foto
    //           restava nel cestino dell'app a ogni tentativo. Una cartella di rete scollegata da' lo stesso
    //           errore: si crede al "non c'e'" solo se la cartella si legge ancora.
    // ENGLISH: 'sparita' = the file was already gone (deleted in File Explorer or by another PC): the photo
    //          leaves the project, but the program did not delete it. It used to count as failed and the photo
    //          stayed in the app's trash on every try. A disconnected network folder gives the same error:
    //          "not there" is believed only if the folder can still be read.
    const deleteImageFilesForGood = async (img: any, giaTolte?: Set<string>): Promise<'cancellata' | 'sparita' | 'fallita'> => {
        const folder = img.dirHandle;
        if (!folder || typeof folder.removeEntry !== 'function') return 'fallita';
        let esito: 'cancellata' | 'sparita' = 'cancellata';
        try {
            // ITALIANO: il nome VERO della foto, com'e' nella cartella, e il .txt che l'import le
            //           abbina (sidecarTagFileName). Col nome "ripulito", "photo..v2.png" diventava
            //           "photo.v2.png": un'ALTRA foto, se c'era, cancellata per sempre al suo posto.
            // ENGLISH: the photo's REAL name, as it is in the folder, and the .txt the import pairs
            //          with it (sidecarTagFileName). With the "cleaned" name, "photo..v2.png" became
            //          "photo.v2.png": ANOTHER photo, if there was one, deleted for good in its place.
            // ITALIANO: la domanda sul .txt fatta anche prima, come in deleteImageFiles (progetto chiuso a meta').
            // ENGLISH: the question about the .txt asked before too, as in deleteImageFiles (project closed midway).
            const progetto = progettoGenRef.current;
            const servivaPrima = txtUsatoDaAltre(img, giaTolte);
            try { await folder.removeEntry(img.file.name); }
            catch (err: any) {
                if (!err || err.name !== 'NotFoundError') throw err;
                await folder.values().next();
                esito = 'sparita';
            }
            // ITALIANO: il .txt in comune con un'altra foto del progetto resta (vedi txtUsatoDaAltre).
            // ENGLISH: a .txt shared with another photo of the project stays (see txtUsatoDaAltre).
            if ((progetto !== progettoGenRef.current && await servivaPrima) || await txtUsatoDaAltre(img, giaTolte)) return esito;
            try { await folder.removeEntry(sidecarTagFileName(img.file.name)); } catch (_) { /* il .txt puo' non esserci */ }
            return esito;
        } catch (err) {
            console.error('[Cestino] Cancellazione definitiva non riuscita:', img.file.name, err);
            return 'fallita';
        }
    };

    // ITALIANO: Le anteprime vivono in memoria finche' non le si libera esplicitamente. Non veniva
    //           fatto da nessuna parte: chiudendo un progetto da 2000 foto restavano occupati
    //           ~200 MB per tutta la sessione, e cambiando dataset piu' volte l'app finiva la
    //           memoria. Va chiamata ogni volta che delle immagini escono dall'elenco.
    // ENGLISH: Thumbnails stay in memory until explicitly released. Nothing ever did: closing a
    //          2000-photo project left ~200 MB pinned for the whole session, and switching datasets
    //          a few times exhausted the renderer. Call this whenever images leave the list.
    const releaseThumbnails = (imgs: any[]) => {
        for (const img of imgs || []) {
            if (img && typeof img.thumb === 'string' && img.thumb.startsWith('blob:')) {
                try { URL.revokeObjectURL(img.thumb); } catch (_) { /* ignore */ }
            }
        }
    };

    // ITALIANO: libera ogni anteprima annotata per il progetto, anche quelle delle foto che non sono
    //           piu' nell'elenco, e riparte da zero per il progetto dopo. Liberarne una due volte
    //           non fa niente.
    // ENGLISH: releases every thumbnail recorded for the project, including those of photos no
    //          longer in the list, and starts from zero for the next project. Releasing one twice
    //          does nothing.
    const liberaAnteprimeProgetto = () => {
        releaseThumbnails([...anteprimeProgettoRef.current].map(thumb => ({ thumb })));
        anteprimeProgettoRef.current.clear();
    };

    const handleDeletePermanently = async (id: string) => {
        // ITALIANO: la foto com'e' ADESSO, non com'era quando si e' aperta la conferma: se nel
        //           frattempo e' tornata in galleria (Ctrl+Z), non si tocca.
        // ENGLISH: the photo as it is NOW, not as it was when the confirmation opened: if it went
        //          back to the gallery meanwhile (Ctrl+Z), it is left alone.
        const img = imagesRef.current.find(i => i.id === id);
        if (!img || !img.isTrashed) return;
        // ITALIANO: la X accende la stessa spia dello svuotamento: su un disco lento lo spostamento dura
        //           secondi, e senza spia la scheda restava uguale con X, "Ripristina" e "Svuota cestino"
        //           attivi. Una seconda X dava un avviso rosso falso, "Svuota cestino" un "Non rimosse" a
        //           cestino vuoto. Il ref (sempre aggiornato) ferma anche un clic che arriva lo stesso.
        // ENGLISH: the X turns on the same flag as the emptying: on a slow drive the move takes seconds,
        //          and without a flag the card stayed the same with the X, "Restore" and "Empty trash"
        //          live. A second X gave a false red notice, "Empty trash" a "Not removed" with the trash
        //          empty. The (always current) ref also stops a click that gets through anyway.
        if (svuotamentoInCorsoRef.current) return;
        svuotamentoInCorsoRef.current = true;
        setIsEmptyingTrash(true);
        try {
            // ITALIANO: il progetto in cui la X e' stata premuta: se intanto lo si chiude (il Cestino
            //           di Windows su un'unita' lenta risponde dopo secondi), alla fine non si dice e
            //           non si tocca niente del progetto nuovo (come in handleEmptyTrash).
            // ENGLISH: the project the X was pressed in: if it is closed meanwhile (the Windows Recycle
            //          Bin on a slow drive answers after seconds), at the end nothing of the new project
            //          is said or touched (as in handleEmptyTrash).
            const progetto = progettoGenRef.current;

            let esito: 'trashed' | 'nopath' | 'failed' | 'norecycle' = 'failed';
            const spostati: { img?: boolean; txt?: boolean; condiviso?: boolean } = {};
            try {
                esito = await deleteImageFiles(img, spostati);
            } catch (error) {
                console.error(error);
            }
            if (progetto !== progettoGenRef.current) {
                console.warn('[Cestino] X su una foto finita dopo la chiusura del progetto: progetto attuale non toccato. Esito:', esito);
                return;
            }
            // ITALIANO: niente Cestino di Windows e niente cartella aperta: si dice perche' e cosa fare.
            // ENGLISH: no Windows Recycle Bin and no open folder: say why and what to do.
            if (esito === 'norecycle') {
                showNotification(t.deleteNoRecycleBin, 'error');
                return;
            }
            // ITALIANO: il Cestino di Windows non e' raggiungibile per questa foto: si puo' solo
            //           cancellarla per sempre, e non lo si fa senza chiederlo.
            // ENGLISH: the Windows Recycle Bin is out of reach for this photo: the only option is a
            //          permanent delete, and that is not done without asking.
            if (esito === 'nopath') {
                chiediEliminazioneDefinitiva([img]);
                return;
            }
            // ITALIANO: se il file non e' finito nel Cestino di Windows, la foto RESTA nel cestino
            //           dell'app: cosi' si puo' riprovare. Prima veniva tolta comunque dal progetto e
            //           spariva dalla vista pur essendo ancora sul disco.
            // ENGLISH: if the file did not reach the Windows Recycle Bin, the photo STAYS in the app's
            //          trash so it can be retried. It used to be dropped from the project anyway,
            //          vanishing from view while still sitting on disk.
            if (esito !== 'trashed') {
                showNotification(t.deleteError, 'error');
                return;
            }

            // ITALIANO: il file ha lasciato il disco: non conta piu' nell'impronta del backup, anche se
            //           era stato chiuso e riportato con Ctrl+Z.
            // ENGLISH: the file has left the disk: it no longer counts in the backup's fingerprint, even
            //          if it had been closed and brought back with Ctrl+Z.
            // ITALIANO: con lei le sue copie chiuse (vedi copieChiuseDelloStessoFile).
            // ENGLISH: and its closed copies with it (see copieChiuseDelloStessoFile).
            const copieChiuse = await copieChiuseDelloStessoFile([img]);
            if (progetto !== progettoGenRef.current) return;
            fotoChiuseRef.current.delete(id);
            copieChiuse.forEach(c => fotoChiuseRef.current.delete(c));
            // ITALIANO: e non conta piu' nemmeno nella cronologia: un Ctrl+Z la rimetteva nel cestino
            //           dell'app mentre il file era nel Cestino di Windows (vedi purgeIdsFromHistory).
            //           L'uscita della foto non e' un passo da annullare: il file non c'e' piu'.
            // ENGLISH: nor in the history any more: one Ctrl+Z put it back in the app's trash while the
            //          file sat in the Windows Recycle Bin (see purgeIdsFromHistory). The photo leaving
            //          is not a step to undo: the file is gone.
            isUndoRedoAction.current = true;
            setImages(prev => prev.filter(i => i.id !== id));
            setHistory(prev => purgeIdsFromHistory(prev, new Set([id, ...copieChiuse])));
            // ITALIANO: la foto non esiste piu': tolgo il suo id anche dalla selezione in blocco, o il
            //           pannello continuerebbe a contarla e ad agire su un id ormai inesistente.
            // ENGLISH: the photo no longer exists: drop its id from the bulk selection too, or the panel
            //          would keep counting it and acting on an id that is gone.
            setSelectedForBulk(prev => prev.filter(x => x !== id));
            // ITALIANO: il file non c'era piu' sul disco (cancellato da Esplora file, come consiglia
            //           deleteNoRecycleBin): la foto esce, ma nel Cestino di Windows non e' andato niente.
            // ENGLISH: the file was no longer on disk (deleted in File Explorer, as deleteNoRecycleBin
            //          suggests): the photo leaves, but nothing went to the Windows Recycle Bin.
            showNotification(spostati.img === false ? t.deleteAlreadyGoneOne : t.deleteSuccess, 'success');
            soundManager.pop();
        } finally {
            svuotamentiRef.current++;
            svuotamentoInCorsoRef.current = false;
            setIsEmptyingTrash(false);
        }
    };

    // ITALIANO: ANNULLA LO SVUOTAMENTO
    //   Rimette al loro posto i file dell'ultimo svuotamento, ripescandoli dal Cestino di Windows.
    //   Le foto tornano nel cestino dell'app, cioe' esattamente dove stavano un attimo prima: e'
    //   il contrario esatto del passo che si vuole annullare, non una scorciatoia che le rimette
    //   in galleria saltando un passaggio che l'utente non ha chiesto di saltare.
    //
    //   Si conta la FOTO, non il file: moltissime foto non hanno un .txt accanto, e un .txt che
    //   non e' mai esistito non e' un fallimento da annunciare. Quello che decide e' l'immagine.
    // ENGLISH: UNDO THE EMPTYING
    //   Puts the files of the last emptying back where they were, fishing them out of the Windows
    //   Recycle Bin. The photos return to the app's trash, exactly where they were a moment
    //   earlier: that is the precise opposite of the step being undone, not a shortcut that drops
    //   them back in the gallery, skipping a step the user never asked to skip.
    //
    //   We count the PHOTO, not the file: plenty of photos have no .txt beside them, and a .txt
    //   that never existed is not a failure worth announcing. The image is what decides.
    const annullaSvuotamento = async () => {
        // ITALIANO: non durante uno svuotamento: alla sua fine liberava le anteprime delle foto che
        //           stavano tornando, e l'annullamento, finendo, cancellava il ricordo del nuovo
        //           svuotamento. I due tasti sono spenti; questo vale se un clic arriva lo stesso.
        // ENGLISH: not during an emptying: when it ended it released the thumbnails of the photos
        //          on their way back, and the undo, on finishing, erased the new emptying's record.
        //          Both buttons are disabled; this holds if a click gets through anyway.
        if (!ultimoSvuotamento || ripristinoInCorso || isEmptyingTrash) return;
        const apiLocale = (window as any).electronAPI;
        if (!apiLocale || typeof apiLocale.restoreTrashed !== 'function') return;
        setRipristinoInCorso(true);
        ripristinoInCorsoRef.current = true;
        const progetto = progettoGenRef.current;
        try {
            const voci: any[] = ultimoSvuotamento.voci || [];
            // ITALIANO: PRIMA le sole immagini, e i .txt solo dopo, solo per le foto tornate
            //           davvero. Il .txt di una foto che NON puo' tornare non va rimesso: finirebbe
            //           accanto all'immagine diversa che nel frattempo ha preso il suo nome, e le
            //           attaccherebbe in silenzio i tag di un'altra foto. Per un dataset e' un
            //           errore che poi non si scopre piu'. La coppia torna insieme o non torna.
            // ENGLISH: images FIRST, and the .txt files only afterwards, only for the photos that
            //          actually came back. The .txt of a photo that CANNOT return must not be put
            //          back: it would land beside the different image that has taken its name in the
            //          meantime and silently attach another photo's tags to it. For a dataset that is
            //          a mistake nobody ever catches. The pair comes back together or not at all.
            const esito = await apiLocale.restoreTrashed(voci.map((v: any) => v.imgPath).filter(Boolean), ultimoSvuotamento.finoA, ultimoSvuotamento.daQuando);
            const perPercorso = new Map<string, string>();
            if (esito && Array.isArray(esito.results)) {
                esito.results.forEach((r: any) => { if (r && r.percorso) perPercorso.set(r.percorso, String(r.esito || '')); });
            }
            const tornate = voci.filter((v: any) => perPercorso.get(v.imgPath) === 'ok');
            const bloccate = voci.filter((v: any) => perPercorso.get(v.imgPath) === 'occupato');
            const rimaste = voci.filter((v: any) => perPercorso.get(v.imgPath) !== 'ok');
            // ITALIANO: 'nonTrovato' = il Cestino di Windows e' stato letto fino in fondo e il file
            //           non c'e': da li' non tornera' piu'. Tutti gli altri esiti ('fallito',
            //           'rifiutato', nessuna risposta) dicono solo che questa volta non ci si e'
            //           riusciti: il file e' ancora nel Cestino e si puo' riprovare.
            // ENGLISH: 'nonTrovato' = the Windows Recycle Bin was read to the end and the file is not
            //          there: it will never come back from it. Every other outcome ('fallito',
            //          'rifiutato', no answer) only says it did not work this time: the file is still
            //          in the Recycle Bin and a retry is possible.
            const nonTrovate = voci.filter((v: any) => perPercorso.get(v.imgPath) === 'nonTrovato');

            const testi = tornate.map((v: any) => v.txtPath).filter(Boolean);
            // ITALIANO: le foto la cui immagine e' tornata ma il cui .txt no. I tag sono ancora in
            //           memoria, ma la foto risultava salvata (tag uguali a originalTags), quindi
            //           "Salva Modifiche" non riscriveva mai quel .txt e il dataset restava con una
            //           foto senza didascalia. Conta come non tornato ogni esito che non sia 'ok',
            //           anche nessuna risposta o una seconda chiamata che si rompe: prima quella
            //           finiva nel catch e le immagini gia' tornate non rientravano nemmeno nel
            //           cestino dell'app.
            // ENGLISH: the photos whose image came back but whose .txt did not. The tags are still in
            //          memory, but the photo counted as saved (tags equal to originalTags), so "Save
            //          Changes" never rewrote that .txt and the dataset kept a photo with no caption.
            //          Every outcome other than 'ok' counts as not back, no answer and a second call
            //          that breaks too: that one used to land in the catch, and the images already
            //          back did not even re-enter the app's trash.
            const senzaTesto = new Set<string>();
            // ITALIANO: a parte le foto il cui .txt all'import non si era letto (txtNonLettoInVigore):
            //           il programma non sa cosa conteneva, quindi non le si rende "da salvare" (Salva
            //           scriverebbe le sole trigger al posto della didascalia vera, rimasta nel Cestino
            //           di Windows) e l'avviso dice di riprendere il file a mano, non di salvarlo.
            // ENGLISH: apart, the photos whose .txt could not be read at import (txtNonLettoInVigore):
            //          the app does not know what it held, so they are not made "to be saved" (Save
            //          would write the triggers alone in place of the real caption, left in the Windows
            //          Recycle Bin) and the notice says to take the file back by hand, not to save it.
            const testoNonLetto = new Set<string>();
            const segnaSenzaTesto = (v: any) => { (txtNonLettoInVigore(v.img) ? testoNonLetto : senzaTesto).add(v.img.id); };
            if (testi.length > 0) {
                let esitoTesti: any = null;
                try {
                    esitoTesti = await apiLocale.restoreTrashed(testi, ultimoSvuotamento.finoA, ultimoSvuotamento.daQuando);
                } catch (err) {
                    console.warn('[Cestino] I file di testo non sono tornati:', err);
                }
                const testoPerPercorso = new Map<string, string>();
                if (esitoTesti && Array.isArray(esitoTesti.results)) {
                    esitoTesti.results.forEach((r: any) => { if (r && r.percorso) testoPerPercorso.set(r.percorso, String(r.esito || '')); });
                }
                tornate.forEach((v: any) => {
                    if (!v.txtPath || testoPerPercorso.get(v.txtPath) === 'ok') return;
                    console.warn('[Cestino] Il file di testo non e\' tornato:', v.txtPath, testoPerPercorso.get(v.txtPath) || '(nessuna risposta)');
                    segnaSenzaTesto(v);
                });
            }

            // ITALIANO: le foto tornate il cui .txt era rimasto sul disco perche' serviva a un'altra foto
            //           (a.png e a.jpg con un solo a.txt): nel frattempo quel .txt puo' essere andato via
            //           con l'altra (la X su a.jpg) o non tornare con lei. Se manca, la foto resta da
            //           salvare come quelle senza testo: Salva lo riscrive dai tag in memoria.
            // ENGLISH: the returned photos whose .txt had stayed on disk because another photo used it
            //          (a.png and a.jpg sharing one a.txt): meanwhile that .txt may have left with the
            //          other one (the X on a.jpg) or not come back with it. If it is missing, the photo
            //          stays to be saved like those with no text: Save rewrites it from the tags in memory.
            // ITALIANO: manca SOLO a quelle (txtCondiviso): una foto il cui .txt non c'era proprio non ha niente
            //           da controllare, e prima l'avviso parlava di .txt "non ripresi" mai esistiti.
            // ENGLISH: it can be missing ONLY for those (txtCondiviso): a photo whose .txt was simply not there has
            //          nothing to check, and the notice used to talk about .txt files "not taken back" that never existed.
            // ITALIANO: il contenuto invece si riguarda anche per le foto tornate con il loro .txt (txtPath): svuotate
            //           a.png e a.jpg mentre un Salva aveva gia' scritto a.txt per una delle due, l'altra (l'ultima, che
            //           porta via a.txt) tornava «salvata» coi tag di prima, diversi dal suo .txt. Li' lo stesso elenco
            //           in un altro ordine non e' un cambio: Salva scrive i tag in fila.
            // ENGLISH: the content instead is looked at also for the photos back with their own .txt (txtPath): with
            //          a.png and a.jpg emptied while a Save had already written a.txt for one of them, the other (the
            //          last one, which takes a.txt along) came back "saved" with the earlier tags, not those of its
            //          .txt. There the same list in another order is not a change: Save writes the tags sorted.
            // ITALIANO: `dalDisco` = le foto il cui .txt condiviso c'e' ma nel frattempo e' cambiato (il
            //           Salva di a.jpg con "dog"): tornano con il contenuto del disco come ricordo e le
            //           loro modifiche sopra, con la regola dell'editor dei file di tag (tagDopoEditor).
            //           Prima tornavano con i tag di allora come salvate: il Salva dopo, fatto su di
            //           loro, riscriveva il .txt senza "dog" con l'avviso verde. Un .txt che non si
            //           legge (skipped) resta com'e'.
            // ENGLISH: `dalDisco` = the photos whose shared .txt is there but changed meanwhile (a.jpg
            //          saved with "dog"): they come back with the disk's content as record and their
            //          own edits on top, with the tag file editor's rule (tagDopoEditor). They used to
            //          come back with the tags of then as saved: the next Save, made on them, rewrote
            //          the .txt without "dog" with the green notice. A .txt that cannot be read
            //          (skipped) stays as it is.
            // ITALIANO: si confrontano anche le foto tornate senza tag (tutti tolti a mano): prima
            //           restavano col ricordo vecchio e il Salva dopo "Ripristina" svuotava il .txt
            //           condiviso, cancellando quello che l'altra foto vi aveva salvato. "Senza testo"
            //           invece vale solo per chi ha tag da riscrivere e un .txt che c'era davvero
            //           (ricordo del disco non vuoto, o un .txt non letto): con una gemella e nessun
            //           .txt mai esistito l'avviso parlava di file "non ripresi" che non c'erano.
            // ENGLISH: the photos that came back with no tags (all removed by hand) are compared too:
            //          they used to keep the old record and the Save after "Restore" emptied the
            //          shared .txt, wiping what the other photo had saved there. "No text" instead
            //          applies only to those with tags to rewrite and a .txt that really existed
            //          (non-empty disk record, or an unread .txt): with a twin and no .txt ever, the
            //          notice talked about files "not taken back" that were never there.
            const dalDisco = new Map<string, string[]>();
            // ITALIANO: `nelFile` = cosa c'e' adesso in ogni .txt letto, anche se non e' cambiato (vedi `via` in comeLaGemella).
            // ENGLISH: `nelFile` = what every .txt read holds now, even if it did not change (see `via` in comeLaGemella).
            const nelFile = new Map<string, string[]>();
            const daControllare = tornate.filter((v: any) => (v.txtCondiviso || v.txtPath) && !senzaTesto.has(v.img.id) && !testoNonLetto.has(v.img.id) && Array.isArray(v.img.tags));
            // ITALIANO: il ricordo del disco di ADESSO (discoNotoRef, vedi comeAllora): un Salva finito dopo lo svuotamento puo'
            //           aver scritto altro. Col ricordo di allora il .txt risalvato dall'altra foto sembrava lo stesso,
            //           e la foto tornava «salvata» con tag che il .txt non ha.
            // ENGLISH: the record of the disk as it is NOW (discoNotoRef, see comeAllora): a Save that ended after the
            //          emptying may have written something else. With the record of then, the .txt saved again by the other
            //          photo looked the same, and the photo came back "saved" with tags the .txt does not have.
            const discoAdesso = (img: any): string[] => withLiveOriginalTags([img], discoNotoRef.current)[0].originalTags || [];
            // ITALIANO: e il .txt puo' essere nato con quel Salva: il ricordo di allora e' vuoto, quello di adesso no.
            // ENGLISH: and the .txt may have been born with that Save: the record of then is empty, the one of now is not.
            const txtDaRiprendere = (v: any) => !v.txtPath && v.img.tags.length > 0 && (discoAdesso(v.img).length > 0 || (v.img.originalTags || []).length > 0 || !!v.img.baseTxtNonLetto);
            if (daControllare.length > 0 && typeof apiLocale.readSidecarTags === 'function') {
                const chiave = (p: string) => String(p || '').replace(/\//g, '\\').toLowerCase();
                try {
                    const trovati = await apiLocale.readSidecarTags(daControllare.map((v: any) => v.imgPath));
                    const ci = new Map<string, any>((Array.isArray(trovati) ? trovati : [])
                        .filter((s: any) => s && s.name && s.dir)
                        .map((s: any) => [chiave(String(s.dir).replace(/[\\/]+$/, '') + '\\' + s.name), s]));
                    daControllare.forEach((v: any) => {
                        const s = ci.get(chiave(percorsiSuDisco(v.img).txtPath || ''));
                        if (!s) { if (txtDaRiprendere(v)) segnaSenzaTesto(v); return; }
                        if (s.skipped || typeof s.content !== 'string') return;
                        const sulDisco = parseSidecarText(s.content).tags;
                        nelFile.set(v.img.id, sulDisco);
                        const inFila = (tags: string[]) => JSON.stringify(v.txtPath ? [...tags].sort() : tags);
                        if (inFila(sulDisco) !== inFila(discoAdesso(v.img))) dalDisco.set(v.img.id, sulDisco);
                    });
                } catch (err) {
                    console.warn('[Cestino] Non so se il .txt condiviso c\'e\' ancora: le foto restano da salvare.', err);
                    daControllare.forEach((v: any) => { if (txtDaRiprendere(v)) segnaSenzaTesto(v); });
                }
            }

            // ITALIANO: il progetto e' stato chiuso o azzerato mentre si aspettava il Cestino di
            //           Windows: i file sono tornati nella loro cartella (immagine e .txt insieme), ma
            //           le foto non entrano nel progetto di adesso, ne' il suo tasto di annullamento.
            // ENGLISH: the project was closed or reset while waiting for the Windows Recycle Bin: the
            //          files are back in their folder (image and .txt together), but the photos do not
            //          enter the current project, nor does its undo button.
            if (progetto !== progettoGenRef.current) {
                console.warn('[Cestino] Annullamento finito dopo la chiusura del progetto: file rimessi su disco, progetto attuale non toccato.');
                return;
            }

            if (tornate.length > 0) {
                // ITALIANO: tornano nel cestino dell'app, da dove "Ripristina" le riporta in galleria.
                // ENGLISH: back into the app's trash, from where "Restore" brings them to the gallery.
                // ITALIANO: mai due volte: una foto che nel progetto c'e' gia' non si aggiunge di
                //           nuovo, o ci sarebbero due card con lo stesso id.
                // ENGLISH: never twice: a photo already in the project is not added again, or
                //          there would be two cards with the same id.
                // ITALIANO: originalTags vuoto = "sul disco non c'e' il suo .txt": la foto resta da
                //           salvare, e dopo "Ripristina" (Salva salta le foto nel cestino) "Salva
                //           Modifiche" lo riscrive dai tag in memoria; il messaggio lo dice.
                // ENGLISH: empty originalTags = "its .txt is not on disk": the photo stays to be
                //          saved, and after "Restore" (Save skips trashed photos) "Save Changes"
                //          rewrites it from the tags in memory; the message says so.
                // ITALIANO: e il ritorno non e' un passo da annullare, come non lo e' l'uscita (vedi
                //           addPhotosToHistory): un Ctrl+Z subito dopo le toglieva dall'app mentre i
                //           loro file erano di nuovo nella cartella.
                // ENGLISH: and the return is not a step to undo, just as the leaving is not (see
                //          addPhotosToHistory): a Ctrl+Z right after took them out of the app while
                //          their files were back in the folder.
                // ITALIANO: ogni foto tornata porta il segno dei tag delle trigger della foto da cui nasce (portaSegno):
                //           entra in ogni passo senza farne uno, e senza segno un tag uguale alla trigger scritto
                //           a mano veniva preso per della trigger e tolto togliendo la trigger a galleria vuota.
                // ENGLISH: every returned photo carries the trigger-tag mark of the photo it comes from (portaSegno):
                //          it enters every step without making one, and with no mark a tag equal to the trigger
                //          typed by hand was taken for the trigger's and removed when the trigger was removed with
                //          an empty gallery.
                // ITALIANO: il ricordo del disco e' quello di ADESSO (discoNotoRef, come con Ctrl+Z): un «Salva Modifiche» che
                //           aveva gia' scritto il .txt puo' essere finito dopo lo svuotamento. Prima la foto tornava col
                //           ricordo vecchio, e un tag tolto dopo restava nel .txt con «Nessuna modifica da salvare».
                // ENGLISH: the record of the disk is the CURRENT one (discoNotoRef, as with Ctrl+Z): a "Save Changes" that had
                //          already written the .txt may have ended after the emptying. The photo used to come back with the
                //          old record, and a tag removed afterwards stayed in the .txt with "No changes to save".
                const comeAllora = tornate.map((v: any) => portaSegno(v.img, senzaTesto.has(v.img.id) ? { ...v.img, isTrashed: true, originalTags: [] }
                    : dalDisco.has(v.img.id) ? { ...v.img, ...tagDopoEditor(v.img.tags, discoAdesso(v.img), dalDisco.get(v.img.id) || [], globalTriggersRef.current, v.img.baseTxtNonLetto,
                        (v.usciteConTrigger || []).filter((x: string) => !hasTagIgnoringCase(globalTriggersRef.current, x))), isTrashed: true }
                    : { ...withLiveOriginalTags([v.img], discoNotoRef.current)[0], isTrashed: true }, tagDelleTriggerRef.current));
                // ITALIANO: e in galleria entrano con le trigger del riquadro di ADESSO (vedi conRiquadroTrigger):
                //           `triggerDelleFoto` = il riquadro che quelle foto portano, cioe' quello del momento dello
                //           svuotamento (salvato nel ricordo). Un ricordo senza riquadro usa quello di adesso.
                // ENGLISH: and they enter the gallery with the triggers of the CURRENT box (see
                //          conRiquadroTrigger): `triggerDelleFoto` = the box those photos carry, i.e. the one of the
                //          moment of the emptying (saved in the record). A record with no box uses the current one.
                const triggerAdesso: string[] = globalTriggersRef.current;
                const triggerDelleFoto: string[] = Array.isArray(ultimoSvuotamento.trigger) ? ultimoSvuotamento.trigger : triggerAdesso;
                // ITALIANO: `allineate` = le foto prese dal .txt condiviso cambiato (dalDisco), com'entrano adesso, e le
                //           trigger con cui sono d'accordo (vedi sotto): gli altri passi partono da li'.
                // ENGLISH: `allineate` = the photos taken from the changed shared .txt (dalDisco), as they enter now, and
                //          the triggers they agree with (see below): the other steps start from there.
                const allineate = new Map<string, { foto: any; trigger: string[] }>();
                const conRiquadro = (riquadro: string[], sempre: string[]) => comeAllora.map((f: any) => {
                    const a = allineate.get(f.id);
                    const daFuori = messiDaFuori.get(f.id) || [];
                    return conRiquadroTrigger(a ? a.foto : f, a ? a.trigger : triggerDelleFoto, riquadro, tagDelleTriggerRef.current, txtAllImportRef.current,
                        daFuori.length === 0 ? sempre : sempre.filter(x => !hasTagIgnoringCase(daFuori, x)));
                });
                // ITALIANO: le trigger delle foto che il passo `j`, con il suo `riquadro`, non ha piu' ma un passo
                //           PRIMA di lui, con delle foto, ha ancora: le ha tolte un passo, quindi escono anche dalle
                //           foto tornate (Ctrl+Z le ridà). Un cambio a galleria vuota le toglie dai riquadri di tutti
                //           i passi: li' non si trovano, e decide il segno (vedi conRiquadroTrigger). Lo stesso per una
                //           trigger entrata nel riquadro DOPO lo svuotamento, in un passo che allora non c'era o non
                //           l'aveva mai avuta: scritta ohwx (gia' nei .txt) e cambiata in sks, la foto tornava con tutte
                //           e due. Una trigger uscita prima dello svuotamento non conta: se la foto la ha, e' scritta a mano.
                // ENGLISH: the photos' triggers that step `j`, with its `riquadro`, no longer has but a step BEFORE
                //          it, with photos, still has: a step removed them, so they leave the returned photos too
                //          (Ctrl+Z gives them back). A change with an empty gallery takes them out of every step's
                //          box: there they are not found, and the mark decides (see conRiquadroTrigger). The same for a
                //          trigger that entered the box AFTER the emptying, in a step that was not there then or had
                //          never had it: with ohwx (already in the .txt files) typed and changed into sks, the photo came
                //          back with both. A trigger gone before the emptying does not count: if the photo has it, it was
                //          typed by hand.
                const passiDiAllora: string[][] = ultimoSvuotamento.passi || [];
                const entrateAllora = passiDiAllora[passiDiAllora.length - 1] || [];
                const tolteDaUnPasso = (passi: any[][], j: number, riquadro: string[]) => uniqueTagsIgnoringCase([...triggerDelleFoto, ...triggerHistoryRef.current.flat()])
                    .filter(x => !hasTagIgnoringCase(riquadro, x)
                        && passi.some((passo, k) => k < j && passo.length > 0 && hasTagIgnoringCase(triggerHistoryRef.current[k] || [], x)
                            && (hasTagIgnoringCase(triggerDelleFoto, x) || !hasTagIgnoringCase(entrateAllora, x) || !passiDiAllora.includes(triggerEntrateRef.current[k]))));
                // ITALIANO: il caso opposto: i tag che le foto avevano gia' (nel .txt) prima della trigger uguale, e che sono
                //           usciti con lei prima dello svuotamento (`tolteConLaTrigger`, vedi handleEmptyTrash). In un passo
                //           PRIMA di quella trigger ci sono ancora: i due riquadri non lo dicono, e Ctrl+Z ridava «ohwx, cat»
                //           alle altre foto ma lasciava «cat» a queste, da salvare. Rientrano nel posto che hanno nel .txt e
                //           senza il segno: non li ha messi una trigger. Con la trigger ancora nel riquadro allo svuotamento
                //           la foto il tag ce l'ha, ma scritto e messo come la trigger («OHWX» davanti): riprende la grafia
                //           e il posto di prima. Si sposta solo lui, gli altri tag tengono il loro ordine; se nel .txt non
                //           c'e' resta dov'e'. Le foto in `dalDisco` seguono la gemella (comeLaGemella).
                // ENGLISH: the opposite case: the tags the photos already had (in the .txt) before the equal trigger, and that
                //          left with it before the emptying (`tolteConLaTrigger`, see handleEmptyTrash). In a step BEFORE that
                //          trigger they are still there: the two boxes do not say so, and Ctrl+Z gave "ohwx, cat" back to
                //          the other photos but left "cat" on these, to be saved. They go back to their place in the .txt
                //          and with no mark: no trigger put them there. With the trigger still in the box at the emptying the
                //          photo does have the tag, but spelled and placed like the trigger ("OHWX" in front): it takes back
                //          the spelling and the place of before. Only that tag moves, the others keep their order; if it is
                //          not in the .txt it stays where it is. The photos in `dalDisco` follow their twin (comeLaGemella).
                // ITALIANO: che un passo venga PRIMA di quella trigger lo dice un passo dopo che la ha, oppure triggerEntrateRef:
                //           con Ctrl+Z e poi una modifica i passi con la trigger sono stati cancellati, e la foto tornava senza
                //           il tag che ha nel suo .txt, da salvare.
                // ENGLISH: that a step comes BEFORE that trigger is told by a later step that has it, or by triggerEntrateRef:
                //          with Ctrl+Z and then an edit the steps with the trigger have been cut, and the photo came back
                //          without the tag it has in its .txt, to be saved.
                const uscite = new Map<string, string[]>(tornate.map((v: any) => [v.img.id, v.tolteConLaTrigger || []]));
                const tutteUscite = uniqueTagsIgnoringCase([...uscite.values()].flat());
                const nonAncoraTolte = (passi: any[][], j: number, riquadro: string[]) => tutteUscite.filter(x => !hasTagIgnoringCase(riquadro, x)
                    && !passi.some((passo, k) => k < j && passo.length > 0 && hasTagIgnoringCase(triggerHistoryRef.current[k] || [], x))
                    && (!hasTagIgnoringCase(triggerEntrateRef.current[j] || [], x)
                        || passi.some((passo, k) => k > j && passo.length > 0 && hasTagIgnoringCase(triggerHistoryRef.current[k] || [], x))));
                const ridai = (foto: any[], riquadro: string[], tag: string[], ancheDalDisco = false) => (tag.length === 0 ? foto : foto.map((f: any) => {
                    const suoi = dalDisco.has(f.id) && !ancheDalDisco ? [] : (uscite.get(f.id) || []).filter(x => hasTagIgnoringCase(tag, x));
                    const letto = txtAllImportRef.current.get(f.id);
                    const delTxt: string[] = Array.isArray(letto) ? letto as string[] : [];
                    const nelTxt = suoi.filter(x => hasTagIgnoringCase(delTxt, x));
                    const tags = suoi.reduce((elenco: string[], x) => {
                        if (hasTagIgnoringCase(elenco, x)) return elenco.map(y => (hasTagIgnoringCase([x], y) ? x : y));
                        const davanti = nelTxt.includes(x) ? [...riquadro, ...delTxt.slice(0, delTxt.findIndex(y => hasTagIgnoringCase([x], y)))] : elenco;
                        const posto = elenco.reduce((n, y, k) => (hasTagIgnoringCase(davanti, y) ? k + 1 : n), 0);
                        return [...elenco.slice(0, posto), x, ...elenco.slice(posto)];
                    }, f.tags.filter((x: string) => !hasTagIgnoringCase(nelTxt, x)));
                    return tags.every((x, k) => x === f.tags[k]) && tags.length === f.tags.length ? f : portaSegno(f, { ...f, tags }, tagDelleTriggerRef.current);
                }));
                const { passi: passiAdesso, indice } = cronologiaRef.current;
                // ITALIANO: una foto presa dal .txt condiviso (dalDisco) ha i tag che il Salva ha scritto dopo lo svuotamento, e il
                //           file non dice se una trigger c'e' perche' era nel riquadro in quel momento o perche' l'utente l'ha
                //           scritta a mano. Lo dice la gemella che usa lo stesso .txt, in ogni passo: di un tag che e' stato una
                //           trigger e che il riquadro del passo non ha, la foto tornata segue lei. Lo perde se la gemella non lo
                //           ha (e la foto non lo aveva allo svuotamento); lo riprende, con la grafia e il posto di lei, se la
                //           gemella lo ha e sta nel file, oppure la foto lo aveva e nessun passo prima l'ha tolto. Prima una
                //           trigger salvata e poi cambiata restava solo sulla foto tornata, e una gia' nel .txt tornava con
                //           Ctrl+Z solo sulla gemella: Salva rifiutava tutte e due. Gli altri tag non si toccano. Senza gemella
                //           nel passo valgono le regole delle altre foto; `ridate` = i tag da ridare (a schermo nessuno: li'
                //           comanda il file). Una trigger che il riquadro del passo ha manca solo se il Salva l'aveva tolta dal
                //           file e poi e' stata riscritta: torna, se la foto l'aveva allo svuotamento. Se invece la foto la ha,
                //           ma scritta diversa o non davanti (il .txt aveva gia' «cat, SKS»), e la gemella la ha davanti, ci va
                //           anche la sua (`testa`): restava da salvare, e il Salva metteva la trigger in fondo al file.
                //           `contate` = le parole uscite con la trigger che in quel passo contano come della foto (di solito
                //           quelle da ridare): negli altri passi, se la gemella non le ha, escono anche da lei. Una trigger
                //           gia' nel .txt e poi cambiata restava sulla foto tornata dopo due Ctrl+Z e due Ctrl+Shift+Z.
                //           LA REGOLA IN BREVE, per una parola che e' (stata) una trigger, passo per passo: la foto tornata fa come
                //           la gemella, tranne quello che ha deciso l'utente su di lei. Suoi sono i tag che aveva allo svuotamento
                //           (non quelli che le aveva messo solo la trigger: `suoi`), quelli messi nel file da fuori, e quelli tolti
                //           a mano. Non lo e' un tag uscito con la trigger: se la gemella lo ha, riscritto a mano e salvato, torna
                //           anche a lei (prima il Salva dopo lo cancellava dal file e da tutte e due).
                //           `via` = le trigger del riquadro che la gemella nel passo non ha, e a schermo il file nemmeno: il riquadro le mette
                //           su tutte, quindi le ha tolte l'utente, e non arrivano neanche a lei (prima tornavano sulla foto, e il
                //           Salva le rimetteva nel file e sulla gemella), salvo quelle scritte a mano su di lei (`aMano`).
                //           `messe` = nei passi in cui la gemella le ha ancora ci sono anche qui, se non tolte a mano da lei.
                // ENGLISH: a photo taken from the shared .txt (dalDisco) has the tags Save wrote after the emptying, and the file
                //          does not say whether a trigger is there because it was in the box at that moment or because the
                //          user typed it by hand. The twin using the same .txt says so, in every step: for a tag that has been
                //          a trigger and that the step's box does not have, the returned photo follows it. It loses the tag if
                //          the twin does not have it (and the photo did not have it at the emptying); it takes it back, with
                //          the twin's spelling and place, if the twin has it and it is in the file, or the photo had it and no
                //          earlier step removed it. A trigger saved and then changed used to stay only on the returned photo,
                //          and one already in the .txt came back with Ctrl+Z only on the twin: Save refused both. The other
                //          tags are not touched. With no twin in the step the rules of the other photos apply; `ridate` = the
                //          tags to give back (none on screen: there the file rules). A trigger the step's box has is missing
                //          only if Save had taken it out of the file and it was typed again: it comes back, if the photo had
                //          it at the emptying. If instead the photo has it, but spelled differently or not in front (the .txt
                //          already had "cat, SKS"), and the twin has it in front, the photo's goes there too (`testa`): it stayed
                //          unsaved, and Save put the trigger at the end of the file. `contate` = the words gone with the trigger
                //          that count as the photo's in that step (usually the ones to give back): in the other steps, if the
                //          twin does not have them, they leave the photo too. A trigger already in the .txt and then changed
                //          stayed on the returned photo after two Ctrl+Z and two Ctrl+Shift+Z.
                //          THE RULE IN SHORT, for a word that is (or was) a trigger, step by step: the returned photo does as the twin,
                //          except for what the user decided on it. Its own are the tags it had at the emptying (not those only
                //          the trigger had put there: `suoi`), those put in the file from outside, and those removed by hand. A
                //          tag that left with the trigger is not: if the twin has it, typed again by hand and saved, it comes
                //          back here too (the next Save used to delete it from the file and from both).
                //          `via` = the box's triggers that in the step the twin lacks, and on screen the file too: the box puts them on every
                //          photo, so the user removed them, and they do not reach this one either (they used to come back on the
                //          photo, and Save put them back in the file and on the twin), except those typed on it by hand
                //          (`aMano`). `messe` = in the steps where the twin still has them they are here too, unless removed by
                //          hand from this photo.
                // ITALIANO: `messiDaFuori` = i tag che nel .txt condiviso ha messo un altro programma: stanno nel file ma nel
                //           ricordo del disco di nessuna foto che lo usa. Anche se sono stati una trigger, la gemella non ne sa
                //           niente: seguendo lei la foto tornata li perdeva, risultava da salvare, e il Salva dopo li cancellava
                //           dal file senza chiedere. Restano in ogni passo, come gli altri tag del file, e non sono di una trigger.
                //           Senza altre foto con quel .txt non si puo' sapere, e valgono le regole di prima.
                // ENGLISH: `messiDaFuori` = the tags another program put in the shared .txt: they are in the file but in the disk
                //          record of no photo using it. Even if they have been a trigger, the twin knows nothing of them:
                //          following it the returned photo lost them, looked unsaved, and the next Save wiped them from the file
                //          without asking. They stay in every step, like the file's other tags, and belong to no trigger.
                //          With no other photo using that .txt there is no way to know, and the earlier rules apply.
                const messiDaFuori = new Map<string, string[]>();
                const txtDi = new Map<string, string>();
                if (nelFile.size > 0) {
                    const txt = (i: any) => String(percorsiSuDisco(i).txtPath || '').replace(/\//g, '\\').toLowerCase();
                    const cercati = new Set(tornate.filter((v: any) => nelFile.has(v.img.id)).map((v: any) => txt(v.img)));
                    new Map<string, any>([...passiAdesso.flat(), ...imagesRef.current, ...tornate.map((v: any) => v.img)].map((i: any) => [i.id, i]))
                        .forEach((i, id) => { const k = txt(i); if (k && cercati.has(k)) txtDi.set(id, k); });
                    comeAllora.forEach((f: any) => {
                        if (!dalDisco.has(f.id)) return;
                        const altre = [...txtDi.keys()].filter(id => id !== f.id && txtDi.get(id) === txtDi.get(f.id));
                        if (altre.length === 0) return;
                        const noti = [f.id, ...altre].flatMap(id => (discoNotoRef.current.get(id) || []) as string[]);
                        const daFuori = (dalDisco.get(f.id) || []).filter(x => !hasTagIgnoringCase(noti, x));
                        if (daFuori.length === 0) return;
                        messiDaFuori.set(f.id, daFuori);
                        const segno = tagDelleTriggerRef.current.get(f);
                        if (segno) tagDelleTriggerRef.current.set(f, segno.filter(x => !hasTagIgnoringCase(daFuori, x)));
                    });
                }
                const stateTrigger = uniqueTagsIgnoringCase([...tutteUscite, ...triggerDelleFoto, ...triggerHistoryRef.current.flat(), ...triggerVisteRef.current]);
                const comeLaGemella = (foto: any[], riquadro: string[], tolte: string[], ridate: string[], passo: any[], contate: string[] = ridate) => {
                    if (txtDi.size === 0) return foto;
                    const davanti = (i: any, x: string) => i.tags.includes(x) && i.tags.slice(0, i.tags.indexOf(x)).every((y: string) => hasTagIgnoringCase(riquadro, y));
                    const gemelle = new Map<string, any[]>();
                    passo.forEach((i: any) => {
                        const k = uscite.has(i.id) ? undefined : txtDi.get(i.id);
                        if (k) gemelle.set(k, [...(gemelle.get(k) || []), i]);
                    });
                    return foto.map((conRiquadroDelPasso: any, k: number) => {
                        let f = conRiquadroDelPasso;
                        const sue = gemelle.get(txtDi.get(f.id) || '');
                        if (!sue) return dalDisco.has(f.id) ? ridai([f], riquadro, ridate, true)[0] : f;
                        const segnoAllora = tagDelleTriggerRef.current.get(tornate[k].img) || [];
                        const inLei = (x: string) => sue.some((i: any) => hasTagIgnoringCase(i.tags, x));
                        const aMano = tornate[k].img.tags.filter((x: string) => !hasTagIgnoringCase(tornate[k].img.originalTags || [], x) && !hasTagIgnoringCase(segnoAllora, x));
                        const delFile = (passo === imagesRef.current ? nelFile : messiDaFuori).get(f.id) || [];
                        const via = riquadro.filter(x => hasTagIgnoringCase(f.tags, x) && !hasTagIgnoringCase(aMano, x) && !inLei(x) && !hasTagIgnoringCase(delFile, x));
                        const messe = riquadro.filter(x => !hasTagIgnoringCase(f.tags, x) && inLei(x)
                            && (hasTagIgnoringCase(tornate[k].img.tags, x) || !hasTagIgnoringCase(triggerDelleFoto, x)));
                        if (via.length > 0 || messe.length > 0) {
                            const ha = [...messe, ...f.tags.filter((y: string) => !hasTagIgnoringCase(via, y))];
                            f = portaSegno(f, { ...f, tags: [...riquadro.filter(x => ha.includes(x)), ...ha.filter(y => !riquadro.includes(y))] }, tagDelleTriggerRef.current);
                            if (messe.length > 0) tagDelleTriggerRef.current.set(f, [...(tagDelleTriggerRef.current.get(f) || []), ...messe]);
                        }
                        if (!dalDisco.has(f.id)) return f;
                        const suoi = [...tornate[k].img.tags.filter((x: string) => !hasTagIgnoringCase(segnoAllora, x)), ...(uscite.get(f.id) || []).filter(x => hasTagIgnoringCase(contate, x))]
                            .filter(x => !hasTagIgnoringCase(tolte, x));
                        const allora = [...tornate[k].img.tags, ...(uscite.get(f.id) || []).filter(x => hasTagIgnoringCase([...contate, ...(tornate[k].usciteConTrigger || [])], x))];
                        const sueTrigger = riquadro.filter(x => hasTagIgnoringCase(f.tags, x) && !hasTagIgnoringCase(messiDaFuori.get(f.id) || [], x)
                            && (davanti(f, x) || sue.some((i: any) => davanti(i, x))));
                        const testa = sueTrigger.every(x => davanti(f, x)) ? [] : sueTrigger;
                        const rimesse = riquadro.filter(x => !hasTagIgnoringCase(f.tags, x) && hasTagIgnoringCase(tornate[k].img.tags, x));
                        const tags = stateTrigger.filter(x => !hasTagIgnoringCase(riquadro, x) || hasTagIgnoringCase(rimesse, x)).reduce((elenco: string[], x) => {
                            const lei = sue.find((i: any) => hasTagIgnoringCase(i.tags, x));
                            const senza = elenco.filter(y => !hasTagIgnoringCase([x], y));
                            if (!lei) return hasTagIgnoringCase(suoi, x) || hasTagIgnoringCase(messiDaFuori.get(f.id) || [], x) ? elenco : senza;
                            const qui = lei.tags.findIndex((y: string) => hasTagIgnoringCase([x], y));
                            if (elenco.includes(lei.tags[qui])) return elenco;
                            if (senza.length === elenco.length && !hasTagIgnoringCase(comeAllora[k].tags, x)
                                && (hasTagIgnoringCase(tolte, x) || !hasTagIgnoringCase(allora, x))) return elenco;
                            const posto = senza.reduce((n, y, j) => (hasTagIgnoringCase(lei.tags.slice(0, qui), y) ? j + 1 : n), 0);
                            return [...senza.slice(0, posto), lei.tags[qui], ...senza.slice(posto)];
                        }, [...testa, ...f.tags.filter((y: string) => !hasTagIgnoringCase(testa, y))]);
                        if (tags.length === f.tags.length && tags.every((x, j) => x === f.tags[j])) return f;
                        const copia = portaSegno(f, { ...f, tags }, tagDelleTriggerRef.current);
                        const segnate = tags.filter(x => hasTagIgnoringCase(rimesse, x) && hasTagIgnoringCase(segnoAllora, x));
                        if (segnate.length > 0) tagDelleTriggerRef.current.set(copia, [...(tagDelleTriggerRef.current.get(copia) || []), ...segnate]);
                        return copia;
                    });
                };
                const tolteAdesso = tolteDaUnPasso(passiAdesso, indice, triggerAdesso);
                const ridateAdesso = nonAncoraTolte(passiAdesso, indice, triggerAdesso);
                const rientrate = comeLaGemella(ridai(conRiquadro(triggerAdesso, tolteAdesso), triggerAdesso, ridateAdesso), triggerAdesso, tolteAdesso, [], imagesRef.current, ridateAdesso);
                // ITALIANO: il .txt condiviso riscritto dal Salva dell'altra foto contiene gia' le trigger di ADESSO, non
                //           quelle dello svuotamento. Partendo da quelle, il passo con il riquadro di allora lasciava la
                //           foto com'era: Ctrl+Z toglieva ohwx dal riquadro e da a.jpg ma non da a.png. Per gli altri
                //           passi si parte quindi dalla foto di adesso: una trigger che allora non aveva e' delle
                //           trigger (il segno). Fra quelle con cui e' d'accordo restano le trigger di allora che ha
                //           ancora, e quelle che le erano state tolte a mano: nei passi vecchi non tornano.
                // ENGLISH: the shared .txt rewritten by the other photo's Save already holds the CURRENT triggers, not
                //          those of the emptying. Starting from those, the step with the box of then left the photo as
                //          it was: Ctrl+Z took ohwx off the box and off a.jpg but not off a.png. So the other steps
                //          start from the current photo: a trigger it did not have then belongs to the triggers (the
                //          mark). Among those it agrees with stay the triggers of then it still has, and those removed
                //          from it by hand: they do not come back in the old steps.
                rientrate.forEach((f: any, k: number) => {
                    if (!dalDisco.has(f.id)) return;
                    const allora = tornate[k].img;
                    const nuove = f.tags.filter((x: string) => hasTagIgnoringCase(triggerAdesso, x) && !hasTagIgnoringCase(messiDaFuori.get(f.id) || [], x)
                        && !hasTagIgnoringCase(allora.tags, x) && !hasTagIgnoringCase(allora.originalTags || [], x));
                    if (nuove.length > 0) {
                        if (!tagDelleTriggerRef.current.has(f)) segnaTagDelleTrigger([[f]], [triggerDelleFoto], triggerDelleFoto, tagDelleTriggerRef.current, txtAllImportRef.current);
                        tagDelleTriggerRef.current.set(f, uniqueTagsIgnoringCase([...(tagDelleTriggerRef.current.get(f) || []), ...nuove]));
                    }
                    allineate.set(f.id, { foto: f, trigger: [...triggerAdesso.filter(x => hasTagIgnoringCase([...f.tags, ...allora.tags, ...triggerDelleFoto], x)), ...triggerDelleFoto.filter(x => !hasTagIgnoringCase(triggerAdesso, x)
                        && (hasTagIgnoringCase(f.tags, x) || !hasTagIgnoringCase(allora.tags, x)))] });
                });
                isUndoRedoAction.current = true;
                setImages(prev => {
                    const presenti = new Set(prev.map(i => i.id));
                    return [...prev, ...rientrate.filter((f: any) => !presenti.has(f.id))];
                });
                // ITALIANO: in ogni passo riquadro e foto tornate devono dire la stessa cosa. Un passo che ha gia'
                //           delle foto tiene il suo riquadro, e le foto tornate ci entrano con le trigger di
                //           quello: prima entravano uguali in tutti, e Ctrl+Z oltre la trigger la toglieva dal
                //           riquadro e dalle altre foto ma non da loro. Un passo rimasto vuoto che ora le riceve
                //           prende il riquadro che le foto portavano (triggerDelleFoto), non il suo ([] prima di
                //           scrivere ohwx): Ctrl+Z svuotava il riquadro lasciando ohwx sulle foto. Il passo a
                //           schermo prende quello di adesso, con le stesse foto della galleria. I passi DOPO quello a
                //           schermo (da rifare) tengono il loro, anche se erano vuoti: prima Ctrl+Shift+Z perdeva una
                //           trigger scritta a galleria vuota. Stesso valore a ogni esecuzione dell'aggiornamento (StrictMode).
                // ENGLISH: in every step box and returned photos must say the same thing. A step that already has
                //          photos keeps its box, and the returned photos enter it with that box's triggers: they
                //          used to enter all the steps alike, and a Ctrl+Z past the trigger took it off the box
                //          and the other photos but not off them. A step left empty that now receives them takes
                //          the box the photos carried (triggerDelleFoto), not its own ([] before typing ohwx):
                //          Ctrl+Z emptied the box while leaving ohwx on the photos. The step on screen takes the
                //          current one, with the same photos as the gallery. The steps AFTER the one on screen (to
                //          redo) keep their own, even if they were empty: Ctrl+Shift+Z used to lose a trigger typed
                //          with an empty gallery. Same value on every run of the update (StrictMode).
                setHistory(prev => {
                    const nuova = addPhotosToHistory(prev, rientrate, indice);
                    const riquadri = nuova.map((_, j) => (prev[j].length === 0 && j <= indice ? (j === indice ? triggerAdesso : triggerDelleFoto)
                        : triggerHistoryRef.current[j] || triggerAdesso));
                    triggerHistoryRef.current = triggerHistoryRef.current.map((delPasso, j) =>
                        (prev[j] && prev[j].length === 0 && nuova[j] && nuova[j].length > 0 ? riquadri[j] : delPasso));
                    // ITALIANO: quei passi, fino a quello a schermo, prendono l'elenco dei tag del progetto di adesso: con
                    //           il loro (magari di prima dell'import) un Ctrl+Z fin li' toglierebbe dall'elenco tag che
                    //           l'utente ha. Quelli dopo tengono il loro: dopo un Ctrl+Z l'elenco di adesso e' quello
                    //           vecchio, e Ctrl+Shift+Z non riportava piu' i tag aggiunti dopo.
                    // ENGLISH: those steps, up to the one on screen, take the current project tag list: with their own
                    //          (maybe from before the import) a Ctrl+Z back there would drop from the list tags the
                    //          user has. The later ones keep their own: after a Ctrl+Z the current list is the old
                    //          one, and Ctrl+Shift+Z no longer brought back the tags added later.
                    customTagsHistoryRef.current = customTagsHistoryRef.current.map((delPasso, j) =>
                        (j <= indice && prev[j] && prev[j].length === 0 && nuova[j] && nuova[j].length > 0 ? customProjectTagsRef.current : delPasso));
                    // ITALIANO: i passi con lo stesso riquadro e le stesse trigger tolte e ridate condividono le stesse foto (meno memoria).
                    // ENGLISH: steps with the same box and the same triggers removed and given back share the same photos (less memory).
                    const posto = new Map<any, number>(rientrate.map((f: any, k: number) => [f, k]));
                    const chiaveDi = (...elenchi: string[][]) => elenchi.map(x => x.join('\u0000')).join('\u0001');
                    const perRiquadro = new Map<string, any[]>([[chiaveDi(triggerAdesso, tolteAdesso, ridateAdesso), rientrate]]);
                    return nuova.map((passo, j) => {
                        if (passo === prev[j]) return passo;
                        const tolte = tolteDaUnPasso(prev, j, riquadri[j]);
                        const ridate = nonAncoraTolte(prev, j, riquadri[j]);
                        const chiave = chiaveDi(riquadri[j], tolte, ridate);
                        if (!perRiquadro.has(chiave)) perRiquadro.set(chiave, ridai(conRiquadro(riquadri[j], tolte), riquadri[j], ridate));
                        const delPasso = j === indice ? perRiquadro.get(chiave)! : comeLaGemella(perRiquadro.get(chiave)!, riquadri[j], tolte, ridate, prev[j]);
                        return passo.map(f => (posto.has(f) ? delPasso[posto.get(f)!] : f));
                    });
                });
            }
            // ITALIANO: si tiene solo cio' che NON e' tornato, cosi' il tasto resta a disposizione
            //           per quelle e sparisce quando non c'e' piu' niente da ripescare.
            // ENGLISH: keep only what did NOT come back, so the button stays available for those
            //          and disappears once there is nothing left to fish out.
            // ITALIANO: e non si tiene cio' che nel Cestino non c'e' piu': prima restava, e il tasto
            //           rifaceva a ogni clic lo stesso giro a vuoto fino alla chiusura del progetto.
            //           Le loro anteprime non le mostra piu' nessuno: si liberano.
            // ENGLISH: and what is no longer in the Recycle Bin is not kept: it used to stay, and the
            //          button redid the same empty round at every click until the project closed.
            //          Their thumbnails are shown by nobody any more: they are released.
            const riprovabili = rimaste.filter((v: any) => perPercorso.get(v.imgPath) !== 'nonTrovato');
            releaseThumbnails(nonTrovate.map((v: any) => v.img));
            setUltimoSvuotamento(riprovabili.length > 0 ? { ...ultimoSvuotamento, voci: riprovabili } : null);

            // ITALIANO: IL MOTIVO CAMBIA IL MESSAGGIO. Dire "non trovate nel Cestino di Windows"
            //           quando il file c'era eccome, e non e' stato rimesso apposta per non
            //           sovrascrivere un omonimo, e' una bugia: manda a cercare nel posto sbagliato
            //           e fa sembrare perso un file che invece e' li'. Il canale la distinzione ce
            //           l'ha; buttarla via qui sarebbe stato lo stesso difetto che questa versione
            //           e' andata a estirpare dappertutto.
            // ENGLISH: THE REASON CHANGES THE MESSAGE. Saying "not found in the Windows Recycle Bin"
            //          when the file was very much there, and was deliberately left alone so as not
            //          to overwrite a namesake, is a lie: it sends the user looking in the wrong
            //          place and makes a file that is safe look lost. The channel keeps the
            //          distinction; throwing it away here would have been the very defect this
            //          version went round the whole program to remove.
            // ITALIANO: e "non trovato, forse e' stato svuotato" solo se e' vero per TUTTE: quando
            //           PowerShell viene fermato, e' bloccato o risponde male, i file sono ancora
            //           nel Cestino di Windows e dirlo svuotato li farebbe credere persi.
            // ENGLISH: and "not found, it may have been emptied" only when true for ALL of them:
            //          when PowerShell is stopped, blocked or answers badly, the files are still in
            //          the Windows Recycle Bin and calling it emptied would make them look lost.
            // ITALIANO: "c'e' gia' un omonimo" solo se e' il motivo di TUTTE quelle non tornate, come
            //           nel ramo parziale qui sotto: prima vinceva appena una era bloccata, diceva
            //           "Foto: 1" su tre e taceva le altre, anche quelle sparite dal Cestino.
            // ENGLISH: "a namesake is already there" only when it is the reason for ALL those not
            //          back, as in the partial branch below: it used to win as soon as one was
            //          blocked, said "Photos: 1" out of three and kept quiet about the others, even
            //          those gone from the Recycle Bin.
            // ITALIANO: non e' tornato niente, per motivi diversi (omonimo, sparita dal Cestino,
            //           non riuscita): una frase con un conto per motivo. Prima si cadeva su
            //           "Dovrebbero essere ancora li'", falso per quelle sparite dal Cestino di
            //           Windows, e il motivo dell'omonimo si perdeva.
            // ENGLISH: nothing came back, for different reasons (namesake, gone from the bin, not
            //          managed): one sentence with a count per reason. It used to fall to "They
            //          should still be there", false for those gone from the Windows Recycle Bin,
            //          and the namesake reason was lost.
            // ITALIANO: i .txt non tornati si dicono accanto all'esito delle immagini, e il
            //           messaggio non e' piu' il verde "tutto a posto".
            // ENGLISH: the .txt files not back are reported next to the images' outcome, and the
            //          message is no longer the green "all done".
            // ITALIANO: quelli mai letti con la loro frase (vedi testoNonLetto).
            // ENGLISH: the never-read ones with their own sentence (see testoNonLetto).
            const conTesti = (frase: string) => [frase,
                ...(senzaTesto.size > 0 ? [senzaTesto.size === 1 ? t.undoEmptyTxtNotBackOne : t.undoEmptyTxtNotBack.replace('{n}', String(senzaTesto.size))] : []),
                ...(testoNonLetto.size > 0 ? [testoNonLetto.size === 1 ? t.undoEmptyTxtNotBackUnreadOne : t.undoEmptyTxtNotBackUnread.replace('{n}', String(testoNonLetto.size))] : [])].join(' · ');
            if (tornate.length === 0 && bloccate.length > 0 && bloccate.length === rimaste.length) {
                showNotification(t.undoEmptyBlocked.replace('{n}', String(bloccate.length)), 'info');
            } else if (tornate.length === 0 && nonTrovate.length === rimaste.length) {
                showNotification(t.undoEmptyNone, 'error');
            } else if (tornate.length === 0 && (bloccate.length > 0 || nonTrovate.length > 0)) {
                showNotification(t.undoEmptyMixed.replace('{blocked}', String(bloccate.length)).replace('{gone}', String(nonTrovate.length))
                    .replace('{failed}', String(rimaste.length - bloccate.length - nonTrovate.length)), 'error');
            } else if (tornate.length === 0) {
                showNotification(t.undoEmptyFailed, 'error');
            } else if (bloccate.length > 0 && bloccate.length === rimaste.length) {
                showNotification(conTesti(t.undoEmptyPartialBlocked.replace('{done}', String(tornate.length)).replace('{n}', String(bloccate.length))), 'info');
            } else if (rimaste.length > 0) {
                showNotification(conTesti(t.undoEmptyPartial.replace('{done}', String(tornate.length)).replace('{failed}', String(rimaste.length))), 'info');
            } else if (senzaTesto.size > 0 || testoNonLetto.size > 0) {
                showNotification(conTesti(t.undoEmptyDone.replace('{n}', String(tornate.length))), 'info');
            } else { showNotification(t.undoEmptyDone.replace('{n}', String(tornate.length)), 'success'); soundManager.pop(); }
        } catch (err) {
            console.error('[Cestino] Annullamento dello svuotamento non riuscito:', err);
            // ITALIANO: un errore del canale non dice niente del Cestino: i file sono ancora li'.
            //           Non lo si dice in un progetto aperto dopo: non e' il suo.
            // ENGLISH: a channel error says nothing about the Recycle Bin: the files are still there.
            //          It is not said in a project opened afterwards: it is not that project's.
            if (progetto === progettoGenRef.current) showNotification(t.undoEmptyFailed, 'error');
        } finally {
            setRipristinoInCorso(false);
            svuotamentiRef.current++;
            ripristinoInCorsoRef.current = false;
        }
    };

    const handleEmptyTrash = async () => {
        setConfirmDialog(prev => ({ ...prev, isOpen: false }));
        // ITALIANO: mentre "Annulla lo svuotamento" ripesca i file non si svuota: il nuovo
        //           svuotamento liberava le anteprime delle foto che stavano tornando, e
        //           l'annullamento, finendo, ne cancellava il ricordo. Il tasto e' spento, ma una
        //           conferma aperta prima arriva lo stesso fin qui: si dice che cosa sta succedendo.
        // ENGLISH: while "Undo the emptying" is fishing files back nothing is emptied: the new
        //          emptying released the thumbnails of the photos on their way back, and the undo,
        //          on finishing, erased its record. The button is off, but a confirmation opened
        //          earlier still gets here: the user is told what is going on.
        if (ripristinoInCorsoRef.current) { showNotification(t.undoEmptyWorking, 'info'); return; }
        // ITALIANO: non mentre la X su una foto sta ancora spostando il suo file (vedi handleDeletePermanently):
        //           il tasto e' spento, questo vale se un clic arriva lo stesso.
        // ENGLISH: not while the X on a photo is still moving its file (see handleDeletePermanently): the
        //          button is off, this holds if a click gets through anyway.
        if (svuotamentoInCorsoRef.current) return;

        // ITALIANO: si tolgono dal progetto SOLO le foto che sono davvero arrivate nel Cestino di
        //           Windows. Quelle che non ce l'hanno fatta restano nel cestino dell'app, sotto gli
        //           occhi, e la finestra non si chiude: prima si svuotava tutto e si annunciava
        //           "riuscito" comunque, quindi un file bloccato spariva dalla vista e restava su
        //           disco senza che nessuno lo sapesse.
        // ENGLISH: only the photos that actually reached the Windows Recycle Bin leave the project.
        //          The ones that failed stay in the app's trash, in plain sight, and the window does
        //          not close: it used to empty everything and report success regardless, so a locked
        //          file vanished from view and stayed on disk with nobody the wiser.
        // ITALIANO: durante il ciclo la finestra resta aperta, quindi "Ripristina tutte" sarebbe
        //           cliccabile: premuto a meta' svuotamento rimetteva le foto in galleria mentre il
        //           ciclo continuava a spostarne i file nel Cestino, lasciando in progetto card che
        //           puntano a file spariti. Con la spia accesa i due tasti sono spenti.
        // ENGLISH: the window stays open during the loop, so "Restore all" would be clickable:
        //          pressed halfway it put the photos back in the gallery while the loop kept moving
        //          their files to the Recycle Bin, leaving cards pointing at files that are gone.
        //          With this flag set, both buttons are disabled.
        // ITALIANO: spenti anche "Ripristina" e la X di ogni singola foto, che prima restavano
        //           attivi durante lo svuotamento.
        // ENGLISH: the "Restore" and the X of every single photo are disabled too; they used to
        //          stay live during the emptying.
        setIsEmptyingTrash(true);
        const progetto = progettoGenRef.current;
        // ITALIANO: il riquadro delle trigger che le foto svuotate portano: "Annulla lo svuotamento" lo
        //           mette nei passi della cronologia che le riprendono (vedi annullaSvuotamento).
        // ENGLISH: the trigger box the emptied photos carry: "Undo the emptying" puts it into the
        //          history steps that take them back (see annullaSvuotamento).
        const triggerAlloSvuotamento = globalTriggersRef.current;
        const fotoAlloSvuotamento = imagesRef.current;
        // ITALIANO: i passi fino ad adesso, riconosciuti dal loro elenco in triggerEntrateRef (uno per passo, mai rifatto): dicono
        //           ad "Annulla lo svuotamento" quali passi, e quali trigger, sono venuti dopo (vedi tolteDaUnPasso).
        // ENGLISH: the steps up to now, recognised by their list in triggerEntrateRef (one per step, never rebuilt): they tell
        //          "Undo the emptying" which steps, and which triggers, came afterwards (see tolteDaUnPasso).
        const passiAlloSvuotamento = triggerEntrateRef.current.slice(0, cronologiaRef.current.indice + 1);
        // ITALIANO: i tag che ogni foto aveva gia' prima della trigger uguale (dataset riaperto): dai passi di adesso, perche'
        //           lo svuotamento toglie le foto anche da li'. Servono ad "Annulla lo svuotamento" (vedi nonAncoraTolte).
        // ENGLISH: the tags every photo already had before the equal trigger (reopened dataset): from the current steps,
        //          because the emptying takes the photos out of those too. For "Undo the emptying" (see nonAncoraTolte).
        const tolteConLaTrigger = triggerTolteNeiPassi(cronologiaRef.current.passi.slice(0, cronologiaRef.current.indice + 1),
            triggerHistoryRef.current, new Set(trashedImages.map(i => i.id)));
        // ITALIANO: e quelli usciti insieme alla trigger, da non prendere per tolti a mano (vedi tagDopoEditor).
        // ENGLISH: and those that left together with the trigger, not to be taken for removed by hand (see tagDopoEditor).
        const usciteAllora = usciteConLaTrigger([...cronologiaRef.current.passi.slice(0, cronologiaRef.current.indice + 1), fotoAlloSvuotamento],
            [...triggerHistoryRef.current.slice(0, cronologiaRef.current.indice + 1), triggerAlloSvuotamento], new Set(trashedImages.map(i => i.id)));
        const removedIds = new Set<string>();
        const tolte: any[] = [];
        const ripescabili: any[] = [];
        const senzaPercorso: any[] = [];
        let failed = 0;
        // ITALIANO: quante fra le non rimosse sono senza Cestino di Windows e senza cartella aperta.
        // ENGLISH: how many of the ones not removed have no Windows Recycle Bin and no open folder.
        let senzaCestino = 0;
        // ITALIANO: quante fra le tolte avevano gia' perso il loro file (niente spostato): il messaggio
        //           non deve dire che sono nel Cestino di Windows.
        // ENGLISH: how many of the removed ones had already lost their file (nothing moved): the message
        //          must not say they are in the Windows Recycle Bin.
        let sparite = 0;
        const daQuando = Date.now();
        for (const scelta of trashedImages) {
            // ITALIANO: l'elenco e' quello del clic su "Svuota"; la foto si guarda com'e' ADESSO.
            //           Una foto tornata in galleria nel frattempo (Ctrl+Z con la conferma aperta,
            //           o il suo "Ripristina" durante lo svuotamento) non va nel Cestino di Windows:
            //           prima ci finiva lo stesso e spariva anche dalla galleria.
            // ENGLISH: the list is the one from the click on "Empty"; the photo is looked at as it
            //          is NOW. A photo that went back to the gallery meanwhile (Ctrl+Z with the
            //          confirmation open, or its own "Restore" during the emptying) does not go to
            //          the Windows Recycle Bin: it used to go anyway and vanish from the gallery too.
            const img = imagesRef.current.find(i => i.id === scelta.id);
            if (!img || !img.isTrashed) continue;
            let esito: 'trashed' | 'nopath' | 'failed' | 'norecycle' = 'failed';
            // ITALIANO: i percorsi si prendono PRIMA di spostare il file: dopo, al suo posto non
            //           c'e' piu' niente da cui ricavarli.
            // ENGLISH: take the paths BEFORE moving the file: afterwards nothing is left in its
            //          place to work them out from.
            const percorsi = percorsiSuDisco(img);
            // ITALIANO: il riquadro che la foto porta adesso: Ctrl+Z o un'AI esterna possono averlo cambiato a meta'
            //           svuotamento, mentre il ricordo ne ha uno solo, quello dell'inizio. La foto si annota quindi con
            //           le trigger di allora: prima, dopo "Annulla lo svuotamento" e il tasto contrario, restava senza
            //           la trigger del riquadro (o con quella tolta). Contano anche i tag che aveva all'inizio: una
            //           trigger tolta a mano non torna, un tag scritto a mano resta.
            // ENGLISH: the box the photo carries now: Ctrl+Z or an external AI may have changed it halfway through the
            //          emptying, while the record has a single one, the one of the start. So the photo is recorded with
            //          the triggers of then: it used to stay, after "Undo the emptying" and the opposite key, without the
            //          box's trigger (or with the removed one). The tags it had at the start count too: a trigger
            //          removed by hand does not come back, a tag typed by hand stays.
            const triggerDellaFoto = globalTriggersRef.current;
            const tagAllora: string[] = fotoAlloSvuotamento.find(i => i.id === img.id)?.tags || img.tags;
            const daAnnotare = conRiquadroTrigger(img, triggerDellaFoto,
                triggerAlloSvuotamento.filter(tg => hasTagIgnoringCase(triggerDellaFoto, tg) || hasTagIgnoringCase(tagAllora, tg)),
                tagDelleTriggerRef.current, txtAllImportRef.current, triggerDellaFoto.filter(tg => !hasTagIgnoringCase(tagAllora, tg)));
            const spostati: { img?: boolean; txt?: boolean; condiviso?: boolean } = {};
            try {
                esito = await deleteImageFiles(img, spostati, removedIds);
            } catch (error) {
                console.error("Failed to delete", img.file.name, error);
            }
            // ITALIANO: si annota solo cio' che e' stato spostato davvero: un .txt che non c'era non
            //           si chiede indietro (finirebbe accanto alla foto il .txt omonimo di un'altra
            //           foto, rimasto nel Cestino da prima), e un'immagine gia' sparita dal disco esce
            //           dal progetto senza poter essere "annullata" in un'immagine vecchia.
            // ENGLISH: record only what really moved: a .txt that was not there is not asked back (the
            //          namesake .txt of another photo, left in the bin from before, would land beside
            //          this photo), and an image already gone from disk leaves the project without
            //          being "undone" into an old image.
            if (esito === 'trashed') {
                removedIds.add(img.id);
                tolte.push(img);
                if (spostati.img === false) sparite++;
                if (percorsi.imgPath && spostati.img) ripescabili.push({ img: daAnnotare, imgPath: percorsi.imgPath, txtPath: spostati.txt ? percorsi.txtPath : '', txtCondiviso: !!spostati.condiviso, usciteConTrigger: usciteAllora.get(img.id) || [], tolteConLaTrigger: tolteConLaTrigger.get(img.id) });
            }
            else if (esito === 'nopath') senzaPercorso.push(img);
            else {
                failed++;
                if (esito === 'norecycle') senzaCestino++;
            }
        }
        // ITALIANO: le copie chiuse dei file appena spostati (vedi copieChiuseDelloStessoFile).
        // ENGLISH: the closed copies of the files just moved (see copieChiuseDelloStessoFile).
        const copieChiuse = await copieChiuseDelloStessoFile(tolte);
        svuotamentiRef.current++;
        setIsEmptyingTrash(false);
        // ITALIANO: il progetto e' stato chiuso o azzerato durante lo svuotamento: da li' il ciclo
        //           non ha piu' spostato niente, e cio' che era gia' nel Cestino di Windows ci resta.
        //           Niente annullamento, messaggi o seconda finestra nel progetto di adesso.
        // ENGLISH: the project was closed or reset during the emptying: from then on the loop moved
        //          nothing more, and what already reached the Windows Recycle Bin stays there. No
        //          undo, messages or second dialog in the current project.
        if (progetto !== progettoGenRef.current) {
            console.warn('[Cestino] Svuotamento interrotto dalla chiusura del progetto: file gia\' spostati nel Cestino di Windows:', removedIds.size);
            return;
        }
        // ITALIANO: nel cestino non era rimasto niente da svuotare (tutto ripristinato nel
        //           frattempo): nessun messaggio di file spostati che non si sono mossi.
        // ENGLISH: nothing was left in the trash to empty (all restored meanwhile): no message
        //          about files moved that never moved.
        if (removedIds.size === 0 && failed === 0 && senzaPercorso.length === 0) return;
        // ITALIANO: cio' che si puo' ancora ripescare dal Cestino di Windows. Senza questo elenco,
        //           dopo lo svuotamento non resterebbe traccia di dove stavano i file, e nel Cestino
        //           di Windows c'e' la roba di tutti: la propria non si riconoscerebbe piu'.
        // ENGLISH: what can still be fished back out of the Windows Recycle Bin. Without this list
        //          nothing would record where the files used to be, and the Windows Recycle Bin
        //          holds everybody's things: ours could no longer be told apart.
        if (ripescabili.length > 0) {
            // ITALIANO: si annulla solo l'ULTIMO svuotamento: quello prima esce di scena, e le sue
            //           anteprime - che nessuno mostra piu' - si liberano invece di restare in
            //           memoria fino alla chiusura.
            // ENGLISH: only the LAST emptying can be undone: the one before leaves the stage, and
            //          its thumbnails - shown by nobody any more - are freed instead of sitting in
            //          memory until the program closes.
            // ITALIANO: mai l'anteprima di una foto che sta nel progetto: se l'annullamento l'ha
            //           rimessa nel cestino dell'app, quell'anteprima e' a schermo.
            // ENGLISH: never the thumbnail of a photo that is in the project: if the undo put it
            //          back in the app's trash, that thumbnail is on screen.
            if (ultimoSvuotamento) {
                const nelProgetto = new Set(imagesRef.current.map(i => i.id));
                releaseThumbnails(ultimoSvuotamento.voci.map((v: any) => v.img).filter((img: any) => !nelProgetto.has(img.id)));
            }
            // ITALIANO: finoA = quando lo svuotamento e' finito. Una voce del Cestino di Windows con lo
            //           stesso percorso ma cancellata DOPO (un omonimo buttato via da Esplora file dopo
            //           l'avviso "c'e' gia' un file") non e' nostra: il canale la salta. daQuando = quando e'
            //           cominciato: un omonimo cancellato PRIMA non e' nostro nemmeno lui, e senza questo
            //           tornava al posto della foto svuotata se lei nel Cestino non c'era piu'.
            // ENGLISH: finoA = when the emptying ended. A Windows Recycle Bin entry with the same path but
            //          deleted AFTER it (a namesake thrown away from Explorer after the "already a file"
            //          notice) is not ours: the channel skips it. daQuando = when it started: a namesake
            //          deleted BEFORE it is not ours either, and without this it came back in the emptied
            //          photo's place when that one was no longer in the bin.
            setUltimoSvuotamento({ voci: ripescabili, trigger: triggerAlloSvuotamento, passi: passiAlloSvuotamento, daQuando, finoA: Date.now() });
        }

        // ITALIANO: se non e' stata rimossa nemmeno una foto, NON si tocca `images`: `filter` creerebbe
        //           comunque un array nuovo, l'effetto che registra la cronologia lo vedrebbe come una
        //           modifica e il primo Ctrl+Z successivo si consumerebbe su un passo vuoto invece di
        //           annullare l'ultima modifica vera ai tag.
        // ENGLISH: if not a single photo was removed, do NOT touch `images`: `filter` would still make
        //          a new array, the history effect would read it as a change, and the next Ctrl+Z would
        //          burn itself on an empty step instead of undoing the user's last real tag edit.
        // ITALIANO: e quando delle foto escono, escono anche da OGNI passo della cronologia, e la
        //           loro uscita non diventa un passo: prima un Ctrl+Z dopo lo svuotamento le
        //           rimetteva nel cestino dell'app mentre i file erano nel Cestino di Windows, e da
        //           li' Salva scriveva .txt orfani nella cartella. Cosi' anche le anteprime del
        //           penultimo svuotamento, liberate qui sopra, non restano in nessun passo.
        // ENGLISH: and when photos leave, they leave EVERY step of the history too, and their
        //          leaving does not become a step: a Ctrl+Z after emptying used to put them back in
        //          the app's trash while the files sat in the Windows Recycle Bin, and from there
        //          Save wrote orphan .txt files into the folder. This way the thumbnails of the
        //          previous emptying, released above, are not left in any step either.
        removedIds.forEach(id => fotoChiuseRef.current.delete(id));
        copieChiuse.forEach(id => fotoChiuseRef.current.delete(id));
        if (removedIds.size > 0) {
            isUndoRedoAction.current = true;
            setImages(prev => prev.filter(i => !removedIds.has(i.id)));
            setHistory(prev => purgeIdsFromHistory(prev, new Set([...removedIds, ...copieChiuse])));
        }
        // ITALIANO: le foto svuotate dal cestino non esistono piu': ripulisco la selezione in blocco
        //           dai loro id, altrimenti il contatore del pannello sovrastimerebbe.
        // ENGLISH: emptied-trash photos are gone: clear their ids from the bulk selection, otherwise
        //          the panel counter would over-report.
        setSelectedForBulk(prev => prev.filter(x => !removedIds.has(x)));
        // ITALIANO: per queste il Cestino di Windows non c'e'. Non si cancella di nascosto: si apre
        //           la seconda finestra, che dice quante sono, perche', e che non si torna indietro.
        // ENGLISH: for these the Windows Recycle Bin is not available. Nothing is deleted behind the
        //          user's back: the second dialog opens, saying how many, why, and that it is final.
        // ITALIANO: con loro viaggia il conto di questa prima parte (spostate nel Cestino di Windows,
        //           non riuscite): prima si perdeva qui, e il messaggio finale non ne diceva niente.
        // ENGLISH: the count of this first part travels with them (moved to the Windows Recycle
        //          Bin, failed): it used to be lost here, and the final message said nothing of it.
        if (senzaPercorso.length > 0) {
            chiediEliminazioneDefinitiva(senzaPercorso, { done: removedIds.size, failed, senzaCestino, sparite });
            return;
        }
        if (failed > 0) {
            showNotification(fraseCestinoWindows({ done: removedIds.size, failed, senzaCestino, sparite }), 'error');
            return;
        }
        setIsTrashOpen(false);
        showNotification(fraseCestinoWindows({ done: removedIds.size, failed: 0, sparite }), 'success');
        soundManager.pop();
    };

    // ITALIANO: la seconda finestra. Compare solo quando il Cestino di Windows non e' raggiungibile,
    //           dice quante foto riguarda e che la cancellazione e' definitiva. Se si annulla, le
    //           foto restano dove sono: nel cestino dell'app e sul disco.
    // ENGLISH: the second dialog. It shows only when the Windows Recycle Bin is out of reach, says
    //          how many photos it covers and that the delete is final. On cancel the photos stay
    //          where they are: in the app's trash and on disk.
    // ITALIANO: `prima` = com'e' andata la prima parte dello stesso svuotamento, quella del Cestino
    //           di Windows. Si dice sempre, che si confermi o che si annulli: prima le foto spostate
    //           sparivano dal cestino dell'app senza una parola, e quelle bloccate non venivano
    //           nominate.
    // ENGLISH: `prima` = how the first part of the same emptying went, the Windows Recycle Bin
    //          one. It is always said, on confirm or on cancel: the moved photos used to vanish from
    //          the app's trash without a word, and the locked ones were never named.
    // ITALIANO: `senzaCestino` = quante fra le non rimosse non hanno ne' il Cestino di Windows ne'
    //           la cartella aperta: per quelle si aggiunge la frase che dice perche' e cosa fare.
    // ENGLISH: `senzaCestino` = how many of the ones not removed have neither the Windows Recycle
    //          Bin nor an open folder: for those the sentence saying why and what to do is added.
    // ITALIANO: `sparite` = quante fra le `done` avevano gia' perso il loro file (cancellato da Esplora
    //           file): sono uscite dal progetto ma non sono nel Cestino di Windows, e lo si dice a parte.
    // ENGLISH: `sparite` = how many of the `done` ones had already lost their file (deleted in File
    //          Explorer): they left the project but are not in the Windows Recycle Bin, and that is said apart.
    const fraseCestinoWindows = (prima: { done: number; failed: number; senzaCestino?: number; sparite?: number }): string => {
        const sparite = Math.min(prima.sparite || 0, prima.done);
        const spostate = prima.done - sparite;
        const fraseSparite = sparite === 1 ? t.deleteAlreadyGoneOne : sparite > 1 ? t.deleteAlreadyGone.replace('{n}', String(sparite)) : '';
        if (prima.failed > 0) return [t.deletePartial.replace('{done}', String(spostate)).replace('{failed}', String(prima.failed)),
            fraseSparite, (prima.senzaCestino || 0) > 0 ? t.deleteNoRecycleBin : ''].filter(Boolean).join(' · ');
        return [spostate > 0 ? t.deleteSuccess : '', fraseSparite].filter(Boolean).join(' · ');
    };

    const chiediEliminazioneDefinitiva = (imgs: any[], prima: { done: number; failed: number; senzaCestino?: number; sparite?: number } = { done: 0, failed: 0 }) => {
        // ITALIANO: arriva dopo un'attesa: se intanto l'utente ha davanti un'altra conferma (Reset, Chiudi
        //           progetto, «Sovrascrivere?») o la finestra a tre scelte, non le si mette al posto ne' sotto:
        //           il suo tasto rosso avrebbe cancellato per sempre senza che nessuno l'avesse letto. Le foto
        //           restano nel cestino dell'app, l'avviso lo dice, e «Svuota cestino» si puo' ripetere.
        // ENGLISH: it comes after a wait: if the user meanwhile has another confirmation in front (Reset, Close
        //          project, "Overwrite?") or the three-choice dialog, it does not take its place or go under it:
        //          its red button would have deleted for good with nobody having read it. The photos stay in the
        //          app's trash, the notice says so, and "Empty trash" can be repeated.
        if (confirmDialogRef.current.isOpen || saveCloseDialogRef.current.isOpen) {
            showNotification(fraseCestinoWindows({ ...prima, failed: prima.failed + imgs.length }), 'error');
            return;
        }
        setConfirmDialog({
            isOpen: true,
            title: t.deleteForGood,
            message: t.confirmHardDelete.replace('{n}', String(imgs.length)),
            onConfirm: () => eliminaPerSempre(imgs, prima),
            onCancel: () => {
                setConfirmDialog(prev => ({ ...prev, isOpen: false }));
                const frase = fraseCestinoWindows(prima);
                if (frase) showNotification(frase, prima.failed > 0 ? 'error' : 'success');
            }
        });
    };

    const eliminaPerSempre = async (imgs: any[], prima: { done: number; failed: number; senzaCestino?: number; sparite?: number } = { done: 0, failed: 0 }) => {
        setConfirmDialog(prev => ({ ...prev, isOpen: false }));
        setIsEmptyingTrash(true);
        const progetto = progettoGenRef.current;
        const removedIds = new Set<string>();
        const tolte: any[] = [];
        let failed = 0;
        // ITALIANO: quante fra le tolte avevano gia' perso il loro file: non le ha cancellate il programma.
        // ENGLISH: how many of the removed ones had already lost their file: the program did not delete them.
        let sparite = 0;
        for (const scelta of imgs) {
            // ITALIANO: come in "Svuota cestino": l'elenco e' quello della finestra, la foto si
            //           guarda com'e' ADESSO. Una foto tornata in galleria nel frattempo (Ctrl+Z
            //           mentre le altre si cancellano) non si tocca: prima veniva cancellata per
            //           sempre lo stesso, e spariva dalla galleria.
            // ENGLISH: as in "Empty trash": the list is the dialog's, the photo is looked at as it
            //          is NOW. A photo that went back to the gallery meanwhile (Ctrl+Z while the
            //          others are being deleted) is not touched: it used to be deleted for good
            //          anyway, and vanished from the gallery.
            const img = imagesRef.current.find(i => i.id === scelta.id);
            if (!img || !img.isTrashed) continue;
            const esito = await deleteImageFilesForGood(img, removedIds);
            if (esito === 'fallita') { failed++; continue; }
            removedIds.add(img.id);
            tolte.push(img);
            if (esito === 'sparita') sparite++;
        }
        // ITALIANO: le copie chiuse dei file appena cancellati (vedi copieChiuseDelloStessoFile).
        // ENGLISH: the closed copies of the files just deleted (see copieChiuseDelloStessoFile).
        const copieChiuse = await copieChiuseDelloStessoFile(tolte);
        svuotamentiRef.current++;
        setIsEmptyingTrash(false);
        // ITALIANO: come in "Svuota cestino": il progetto e' stato chiuso o azzerato durante la
        //           cancellazione. Niente messaggio, chiusura della finestra del cestino o passo di
        //           cronologia nel progetto di adesso: non e' il suo lavoro.
        // ENGLISH: as in "Empty trash": the project was closed or reset during the delete. No
        //          message, trash-window close or history step in the current project: it is not
        //          that project's job.
        if (progetto !== progettoGenRef.current) {
            console.warn('[Cestino] Cancellazione definitiva interrotta dalla chiusura del progetto: file gia\' cancellati:', removedIds.size);
            return;
        }
        // ITALIANO: non e' stata cancellata nessuna foto (tutte tornate in galleria): niente
        //           "eliminate per sempre: 0", si dice solo com'e' andata la prima parte, se c'e'.
        // ENGLISH: no photo was deleted (all back in the gallery): no "deleted for good: 0", only
        //          how the first part went is said, if there was one.
        if (removedIds.size === 0 && failed === 0) {
            const frase = fraseCestinoWindows(prima);
            if (frase) showNotification(frase, prima.failed > 0 ? 'error' : 'success');
            return;
        }

        if (removedIds.size > 0) {
            removedIds.forEach(id => fotoChiuseRef.current.delete(id));
            copieChiuse.forEach(id => fotoChiuseRef.current.delete(id));
            // ITALIANO: come per lo svuotamento: i file non esistono piu', Ctrl+Z non li riporta.
            // ENGLISH: as for the emptying: the files no longer exist, Ctrl+Z does not bring them back.
            isUndoRedoAction.current = true;
            setImages(prev => prev.filter(i => !removedIds.has(i.id)));
            setHistory(prev => purgeIdsFromHistory(prev, new Set([...removedIds, ...copieChiuse])));
            setSelectedForBulk(prev => prev.filter(x => !removedIds.has(x)));
        }
        // ITALIANO: un solo messaggio con le due parti, prima il Cestino di Windows e poi questa.
        //           Se qualcosa e' rimasto nel cestino dell'app (qui o nella prima parte) e' un
        //           errore e la finestra resta aperta, con quelle foto sotto gli occhi.
        // ENGLISH: one message with both parts, first the Windows Recycle Bin and then this one. If
        //          anything stayed in the app's trash (here or in the first part) it is an error and
        //          the window stays open, with those photos in plain sight.
        // ITALIANO: le sparite di qui si sommano a quelle della prima parte, in una frase sola; "eliminate per
        //           sempre" conta solo i file cancellati davvero, e a zero non si dice.
        // ENGLISH: the ones already gone here add up to those of the first part, in one sentence; "deleted for
        //          good" counts only the files really deleted, and at zero it is not said.
        const cancellate = removedIds.size - sparite;
        const testo = [fraseCestinoWindows({ ...prima, done: prima.done + sparite, sparite: (prima.sparite || 0) + sparite }), failed > 0
            ? t.deleteForGoodPartial.replace('{done}', String(cancellate)).replace('{failed}', String(failed))
            : cancellate > 0 ? t.deleteForGoodDone.replace('{done}', String(cancellate)) : ''].filter(Boolean).join(' · ');
        if (failed > 0 || prima.failed > 0) {
            showNotification(testo, 'error');
            return;
        }
        // ITALIANO: la finestra si chiude solo se il cestino e' vuoto davvero: con la X su una sola
        //           foto le altre restano li'. imagesRef non ha ancora tolto quelle appena
        //           cancellate, per questo si escludono a mano.
        // ENGLISH: the window closes only when the trash is really empty: with the X on a single
        //          photo the others stay there. imagesRef has not dropped the ones just deleted yet,
        //          hence they are left out by hand.
        if (!imagesRef.current.some(i => i.isTrashed && !removedIds.has(i.id))) setIsTrashOpen(false);
        showNotification(testo, 'success');
        soundManager.pop();
    };

    const handleRestoreAll = () => {
        // ITALIANO: si rifanno solo le foto del cestino: le altre restano lo STESSO oggetto, come
        //           negli altri passi della cronologia. Prima si copiava ogni foto, e dopo uno
        //           svuotamento il primo Ctrl+Z si fermava su un passo uguale a quello attuale.
        // ENGLISH: only the trashed photos are rebuilt: the others stay the SAME object, as in the
        //          other history steps. Every photo used to be copied, and after an emptying the
        //          first Ctrl+Z stopped on a step equal to the current one.
        setImages(prev => prev.map(img => (img.isTrashed ? { ...img, isTrashed: false } : img)));
        showNotification(t.allPhotosRestored, "success");
        setIsTrashOpen(false);
        soundManager.pop();
    };

    // ITALIANO: Limiti di sicurezza sull'ingestione dei .txt sidecar (un dataset scaricato è input non fidato).
    //           Quelli sul numero e sulla lunghezza dei tag stanno con la lettura, in sidecarTags.
    // ENGLISH: Safety caps on sidecar .txt ingestion (a downloaded dataset is untrusted input).
    //          The caps on tag count and length live with the reading, in sidecarTags.
    const TXT_MAX_BYTES = 1024 * 1024;

    // ITALIANO: "Importa" del riepilogo: le foto gia' aperte nel progetto (stesso percorso su disco)
    //           non entrano una seconda volta; l'avviso di fine import dice quante erano.
    // ENGLISH: the summary's "Import": the photos already open in the project (same path on disk) do
    //          not enter a second time; the end-of-import notice says how many they were.
    // ITALIANO: senza percorsi (cartella di rete \\server\condivisione) decide la cartella, con
    //           isSameEntry (vedi fotoGiaAperte); e contano anche le foto di un import ancora in corso
    //           (importInCorsoRef), che in galleria entrano solo alla fine.
    // ENGLISH: without paths (network folder \\server\share) the folder decides, with isSameEntry
    //          (see fotoGiaAperte); and the photos of an import still running count too
    //          (importInCorsoRef), since they enter the gallery only at the end.
    // ITALIANO: `recuperaBackup` = la casella del riepilogo "Recupera dalla copia di sicurezza locale..."
    //           (spuntata di serie; senza la casella, come prima, il backup si applica).
    // ENGLISH: `recuperaBackup` = the summary's "Recover ... from the local backup" checkbox (ticked by
    //          default; with no checkbox, as before, the backup is applied).
    const confermaImport = async (recuperaBackup = true) => {
        const d = importSummary.pendingData;
        if (!d) return;
        const riepilogoAlClic = importSummary.summary;
        // ITALIANO: "Annulla lo svuotamento" in corso: le immagini gia' tornate entravano come foto nuove
        //           senza tag (il loro .txt era ancora nel Cestino di Windows) e poi tornavano anche quelle
        //           vecchie: due card per lo stesso file. Il riepilogo resta aperto: finito l'annullamento si
        //           preme di nuovo "Importa" e le foto tornate contano come gia' aperte.
        // ENGLISH: "Undo the emptying" running: the images already back came in as new untagged photos (their
        //          .txt was still in the Windows Recycle Bin) and then the old ones came back too: two cards
        //          for the same file. The summary stays open: once the undo is over "Import" is pressed again
        //          and the photos back count as already open.
        if (ripristinoInCorsoRef.current) { showNotification(t.undoEmptyWorking, 'info'); return; }
        // ITALIANO: il riepilogo si chiude SUBITO: il controllo qui sotto aspetta (isSameEntry), e un
        //           secondo clic su Importa non deve far partire lo stesso import un'altra volta.
        // ENGLISH: the summary closes AT ONCE: the check below waits (isSameEntry), and a second click
        //          on Import must not start the same import again.
        setImportSummary({ isOpen: false, summary: null, pendingData: null });
        const progetto = progettoGenRef.current;
        const apiLocale = (window as any).electronAPI;
        const percorsoDi = (f: any): string => (d.pathOf && d.pathOf.get(f))
            || (apiLocale && typeof apiLocale.getPathForFile === 'function' ? apiLocale.getPathForFile(f) : '') || '';
        const importFolder = (d.handle && d.handle.name) ? String(d.handle.name) : '';
        // ITALIANO: dimensione e data di modifica servono alla coppia mista di rete (vedi stessaFotoMista in alreadyOpen.ts).
        // ENGLISH: size and modified date serve the mixed network pair (see stessaFotoMista in alreadyOpen.ts).
        // ITALIANO: e il file vero serve a txtUsatoDaAltre: il .txt di una foto in arrivo resta sul disco.
        // ENGLISH: and the real file serves txtUsatoDaAltre: the .txt of a photo on its way in stays on disk.
        const descritte = new Map<any, { percorso: string; nome: string; cartella: any; dimensione?: number; modificata?: number; file: any }>(d.imgFiles.map((f: any) => [f, {
            percorso: percorsoDi(f), nome: String(f.name || ''), cartella: asDirHandle(d.folderOf && d.folderOf.get(f)) || d.handle || null,
            dimensione: f.size, modificata: f.lastModified, file: f,
        }]));
        // ITALIANO: la modifica di questa foto del cestino il riepilogo NON l'ha contata, quindi senza la spunta resta: stessa
        //           regola di calculateImportSummary (stesso percorso sul disco per la foto e per il file in arrivo; se uno
        //           dei due non ce l'ha, l'ha contata). Mai contate: con il riepilogo riaperto (`senzaCestino`), e per una
        //           foto che questa scelta non contiene (`f` manca).
        // ENGLISH: the summary did NOT count the edit of this trashed photo, so with the box unticked it stays: same rule as
        //          calculateImportSummary (same path on disk for the photo and for the incoming file; when either has none, it
        //          was counted). Never counted: with a reopened summary (`senzaCestino`), and for a photo this choice does
        //          not contain (`f` missing).
        const nonContata = (img: any, f: any): boolean => {
            if (!f || (riepilogoAlClic && riepilogoAlClic.recupero && riepilogoAlClic.recupero.senzaCestino)) return true;
            const suo = percorsiSuDisco(img).imgPath.toLowerCase();
            return suo !== '' && suo === percorsoDi(f).toLowerCase();
        };
        const aperte = [
            ...imagesRef.current.map((img: any) => ({
                percorso: percorsiSuDisco(img).imgPath, nome: String((img.file && img.file.name) || ''), cartella: img.dirHandle || null,
                dimensione: img.file && img.file.size, modificata: img.file && img.file.lastModified,
                lotto: String(img.lottoImport || ''), cartellaImport: String(img.cartellaImport || ''),
                id: String(img.id), cestinata: !!img.isTrashed,
            })),
            ...importInCorsoRef.current.filter(v => v.progetto === progetto).flatMap(v => v.foto),
        ];
        // ITALIANO: queste foto contano come "in arrivo" gia' durante l'attesa qui sotto; dopo restano
        //           solo le nuove, fino alla fine del loro import (anche se fallisce o viene scartato).
        // ENGLISH: these photos count as "on their way in" already during the wait below; afterwards
        //          only the new ones stay, until their import ends (even when it fails or is dropped).
        const voce = { progetto, foto: d.imgFiles.map((f: any) => ({ ...descritte.get(f), lotto: '', cartellaImport: importFolder })), txtScritti: new Set<string>() };
        importInCorsoRef.current = [...importInCorsoRef.current, voce];
        try {
            const doppi = await fotoGiaAperte(d.imgFiles, (f: any) => descritte.get(f)!, aperte);
            // ITALIANO: Reset o Chiudi progetto durante l'attesa: queste foto non entrano nel progetto nuovo.
            // ENGLISH: Reset or Close project during the wait: these photos do not enter the new project.
            if (progetto !== progettoGenRef.current) {
                if (folderInputRef.current) folderInputRef.current.value = '';
                return;
            }
            // ITALIANO: una foto nel cestino dell'app senza cartella (caricata una per una o trascinata)
            //           che arriva di nuovo con la sua cartella riceve quella cartella. Il Cestino di Windows
            //           non c'e' su chiavette, schede SD e rete, e il messaggio dice di aprire la cartella con
            //           "Carica Cartella" ed eliminarle da li': prima la foto restava "gia' aperta" e senza
            //           cartella, e "Svuota Cestino" ridava lo stesso messaggio per sempre. Le foto in galleria
            //           non cambiano (la cartella decide dove Salva scrive). Non e' un passo di Ctrl+Z.
            // ENGLISH: a folder-less photo in the app's trash (loaded one by one or dropped) that comes in
            //          again with its folder gets that folder. There is no Windows Recycle Bin on USB sticks,
            //          SD cards and network drives, and the message says to open the folder with "Load Folder"
            //          and delete them from there: the photo used to stay "already open" and folder-less, and
            //          "Empty Trash" gave the same message again for ever. Gallery photos do not change (the
            //          folder decides where Save writes). It is not a Ctrl+Z step.
            // ITALIANO: solo con lo STESSO percorso su disco. Senza percorsi (cartella di rete
            //           \\server\condivisione) la foto combacia solo per la coppia mista (nome, dimensione,
            //           data, nome della cartella), che vale anche per una copia identica in un'altra cartella
            //           con lo stesso nome: collegata, "Svuota Cestino" la cancellava PER SEMPRE (immagine e
            //           .txt) e l'originale restava. Li' la foto resta senza cartella e vale il messaggio di prima.
            // ENGLISH: only with the SAME path on disk. Without paths (network folder \\server\share) the photo
            //          matches only through the mixed pair (name, size, date, folder name), which also holds
            //          for an identical copy in another folder with the same name: once linked, "Empty Trash"
            //          deleted it FOR GOOD (image and .txt) and the original stayed. There the photo stays
            //          folder-less and the earlier message applies.
            // ITALIANO: cartellaImport resta com'era: la foto resta nel suo lotto di foto sciolte, e il
            //           nome della cartella cambiava l'impronta del backup anti-crash di quel lotto (dopo
            //           un crash le modifiche delle altre foto non tornavano) e divideva l'esportazione.
            // ENGLISH: cartellaImport stays as it was: the photo stays in its batch of loose photos, and
            //          the folder's name changed that batch's crash-backup fingerprint (after a crash the
            //          other photos' edits did not come back) and split the export.
            const stessoPercorso = (a: string, b: string) => !!a && !!b && a.replace(/\//g, '\\').toLowerCase() === b.replace(/\//g, '\\').toLowerCase();
            const daCollegare = new Map<string, { cartella: any; rel: string }>();
            doppi.forEach((aperta: any, f: any) => {
                const sua = descritte.get(f);
                if (aperta && aperta.id && aperta.cestinata && !aperta.cartella && sua && sua.cartella
                    && stessoPercorso(String(aperta.percorso || ''), String(sua.percorso || ''))) daCollegare.set(aperta.id, { cartella: sua.cartella, rel: (d.cartellaRelOf && d.cartellaRelOf.get(f)) || '' });
            });
            if (daCollegare.size > 0) {
                // ITALIANO: la copia porta il segno dei tag delle trigger (vedi portaSegno).
                // ENGLISH: the copy carries the trigger-tag mark (see portaSegno).
                const collega = (img: any) => (daCollegare.has(img.id) && img.isTrashed && !img.dirHandle
                    ? portaSegno(img, { ...img, dirHandle: daCollegare.get(img.id)!.cartella, cartellaRel: daCollegare.get(img.id)!.rel }, tagDelleTriggerRef.current) : img);
                isUndoRedoAction.current = true;
                setImages(prev => prev.map(collega));
                // ITALIANO: anche in ogni passo della cronologia (come purgeIdsFromHistory): il passo attuale
                //           restava senza cartella, e un Ctrl+Z qualsiasi toglieva il collegamento.
                // ENGLISH: also in every history step (like purgeIdsFromHistory): the current step stayed
                //          folder-less, and any Ctrl+Z took the link away.
                setHistory(prev => prev.map(passo => passo.map(collega)));
            }
            const nuove = doppi.size > 0 ? d.imgFiles.filter((f: any) => !doppi.has(f)) : d.imgFiles;
            if (nuove.length === 0) {
                if (folderInputRef.current) folderInputRef.current.value = '';
                // ITALIANO: foto della cartella TUTTE gia' aperte, ma il riepilogo aveva annunciato un recupero (crash con
                //           la cartella intera, poi alla ripartenza le sottocartelle una per una, o le foto trascinate):
                //           le voci tornano sulle foto aperte, di qualunque lotto (le foto sciolte stanno tutte in uno
                //           solo), con la regola di processImportData (ripresiSuFotoAperta).
                //           Prima si usciva qui: niente tornava, la casella tolta non scartava
                //           niente e ogni riapertura annunciava di nuovo le stesse foto. Il numero si ricontrolla come
                //           nell'import con foto nuove (riepilogo riaperto se e' un altro); deciso il recupero o lo scarto,
                //           la sorgente esce dal backup: nessun lotto nuovo ha l'impronta della cartella che la sostituisca,
                //           e le voci rimesse entrano nelle sorgenti dei lotti delle foto aperte.
                // ENGLISH: the folder's photos are ALL already open, but the summary announced a recovery (crash with the
                //          whole folder, then on restart the subfolders one by one, or the dropped photos): the entries go
                //          back on the open photos, of any batch (loose photos all sit in a single one), with
                //          processImportData's rule (ripresiSuFotoAperta).
                //          It used to leave here: nothing came back, the unticked box discarded nothing and every reopening
                //          announced the same photos again. The number is checked again as in the import with new photos
                //          (summary reopened when it is another); once the recovery or the discard is decided, the source
                //          leaves the backup: no new batch has the folder's fingerprint to replace it, and the entries put
                //          back go into the sources of the open photos' batches.
                const annunciato = riepilogoAlClic && riepilogoAlClic.recupero;
                const chiaveQui = makeBackupKeyer(d.folderOf, d.relPathOf);
                const conVoce = annunciato ? ([...doppi.entries()] as any[]).filter(([, a]) => a && a.id)
                    .map(([f, a]) => ({ id: String(a.id), chiave: chiaveQui(f) })) : [];
                if (annunciato && conVoce.length > 0) {
                    const firma = folderSignature(importFolder, d.imgFiles.map((f: any) => String(f.name || '')));
                    const chiavi = conVoce.map(v => v.chiave);
                    let grezzo: string | null = null;
                    let b: { voci: Record<string, any>; lotto?: string } | null = null;
                    const lottiInMemoria = new Set(imagesRef.current.map((img: any) => String(img.lottoImport || '')).filter(Boolean));
                    try { grezzo = localStorage.getItem('tagBackup'); b = backupDellImport(grezzo, importFolder, firma, chiavi, lottiInMemoria); } catch (_) { b = null; }
                    // ITALIANO: una sorgente scritta da un lotto ancora in memoria e' il backup VIVO di questa sessione (per esempio
                    //           a.png caricata da sola e poi la sua cartella: le modifiche non salvate di b.png stanno li'). Non e' un
                    //           recupero: niente si rimette e niente si toglie. Prima, togliendo la spunta, usciva dal localStorage e
                    //           le modifiche di questa sessione non erano piu' nel backup finche' non si cambiava di nuovo qualcosa.
                    // ENGLISH: a source written by a batch still in memory is THIS session's LIVE backup (for example a.png loaded
                    //          alone and then its folder: b.png's unsaved edits sit there). It is not a recovery: nothing is put back
                    //          and nothing removed. Unticking used to take it out of localStorage, and this session's edits were no
                    //          longer in the backup until something changed again.
                    if (b && typeof b.lotto === 'string' && lottiInMemoria.has(b.lotto)) b = null;
                    const vive = new Map(imagesRef.current.map((img: any) => [String(img.id), img]));
                    const triggerAdesso = globalTriggersRef.current;
                    const daRimettere = new Map<string, { prima: string[]; tags: string[]; da: string }>();
                    if (b) for (const v of conVoce) {
                        const img = vive.get(v.id);
                        if (!img || !Object.prototype.hasOwnProperty.call(b.voci, v.chiave)) continue;
                        const ripresi = ripresiSuFotoAperta(b.voci[v.chiave], img, triggerAdesso);
                        if (ripresi) daRimettere.set(v.id, { prima: img.tags, tags: ripresi, da: String(b.voci[v.chiave].da || '') });
                    }
                    // ITALIANO: il riepilogo si riapre solo con un numero diverso ma non zero. Con zero (le foto hanno tutte
                    //           modifiche loro, o la sorgente non si legge) si riapriva senza la casella: la sorgente restava e ogni
                    //           riapertura della cartella annunciava di nuovo le stesse foto, senza modo di scartarle. Ora esce
                    //           dal backup qui sotto e si dice solo "gia' aperte".
                    // ENGLISH: the summary reopens only with a different number that is not zero. With zero (the photos all have
                    //          edits of their own, or the source cannot be read) it reopened without the checkbox: the source
                    //          stayed and every reopening of the folder announced the same photos again, with no way to discard
                    //          them. Now it leaves the backup below and only "already open" is said.
                    if (recuperaBackup !== false && daRimettere.size > 0 && daRimettere.size !== annunciato.n) {
                        setImportSummary({ isOpen: true, summary: { ...riepilogoAlClic, recupero: { ...annunciato, n: daRimettere.size, senzaCestino: true } }, pendingData: d });
                        return;
                    }
                    // ITALIANO: dopo il recupero restano nella sorgente le voci delle foto della cartella ancora in arrivo
                    //           da un import in corso (gia' aperte, ma senza id: non si considerano), recuperabili
                    //           riaprendo la cartella a import finito. Prima usciva la sorgente intera e le loro modifiche
                    //           non salvate si perdevano in silenzio. Con la spunta tolta escono anche loro, come annunciato
                    //           dal riepilogo, che le contava. Per le foto sciolte (impronta che comincia con «|», vedi
                    //           sorgentiDaTenere in tagBackup.ts) restano sempre le voci delle foto che questa scelta non
                    //           ha: 1-3-4 e 1-2-4 hanno la stessa impronta, e la modifica della 3, mai annunciata, spariva.
                    // ENGLISH: after the recovery the entries of the folder's photos still coming in from a running
                    //          import (already open, but with no id: not considered) stay in the source, recoverable by
                    //          reopening the folder once the import ends. The whole source used to leave and their
                    //          unsaved edits were lost silently. Unticked they leave too, as the summary announced, which
                    //          counted them. For loose photos (a fingerprint starting with "|", see sorgentiDaTenere in
                    //          tagBackup.ts) the entries of the photos this choice does not have always stay: 1-3-4 and
                    //          1-2-4 share the fingerprint, and the edit of 3, never announced, used to vanish.
                    // ITALIANO: con la spunta restano anche le voci delle foto nel cestino del programma: non le ha riprese ne'
                    //           scartate nessuno (vedi voceInSospeso). Prima uscivano, e ripristinata la foto la modifica non c'era piu'.
                    // ENGLISH: with the box ticked the entries of the photos in the program's trash stay too: nobody took them back or
                    //          discarded them (see voceInSospeso). They used to leave, and once the photo was restored the edit was gone.
                    const fogliaQui = makeBackupKeyer(d.folderOf, null);
                    const inArrivo = recuperaBackup !== false
                        ? ([...doppi.entries()] as any[]).filter(([, a]) => !a || !a.id).flatMap(([f]) => [chiaveQui(f), fogliaQui(f)]) : null;
                    // ITALIANO: e restano anche senza la spunta: si scarta solo cio' che il riepilogo ha annunciato, e quelle non le
                    //           conta. Senza percorsi su disco (cartelle di rete) le conta ancora, e allora escono (vedi nonContata).
                    // ENGLISH: and they stay with the box unticked too: only what the summary announced is discarded, and it does not
                    //          count them. With no paths on disk (network folders) it still counts them, and then they leave (see nonContata).
                    const nelCestino = b ? ([...doppi.entries()] as any[]).filter(([f, a]) => {
                        const img = a && a.id ? vive.get(String(a.id)) : null;
                        return img && img.isTrashed && (recuperaBackup !== false || nonContata(img, f)) && voceInSospeso(b!.voci[chiaveQui(f)], img, triggerAdesso);
                    }).flatMap(([f]) => [chiaveQui(f), fogliaQui(f)]) : [];
                    if (b) {
                        try {
                            const nellaScelta = new Set([...doppi.keys()].flatMap((f: any) => [chiaveQui(f), fogliaQui(f)]));
                            const fuoriScelta = firma.startsWith('|') ? Object.keys(b.voci).filter(k => !nellaScelta.has(k)) : [];
                            const senza = senzaSorgenteDellImport(grezzo, firma, chiavi, [...(inArrivo || []), ...fuoriScelta, ...nelCestino], lottiInMemoria);
                            if (senza === null) localStorage.removeItem('tagBackup');
                            else if (senza !== grezzo) localStorage.setItem('tagBackup', senza);
                        } catch (_) { /* ignore */ }
                        // ITALIANO: scartate: escono anche dalle altre sorgenti con la stessa modifica (vedi `da` in tagBackup.ts).
                        // ENGLISH: discarded: they leave the other sources with the same edit too (see `da` in tagBackup.ts).
                        if (recuperaBackup === false) for (const f of doppi.keys()) for (const k of [chiaveQui(f), fogliaQui(f)]) {
                            const v = Object.prototype.hasOwnProperty.call(b.voci, k) && !nelCestino.includes(k) ? b.voci[k] : null;
                            if (v && v.da) lottiSessioneRef.current.add(String(v.da));
                        }
                    }
                    if (recuperaBackup !== false && daRimettere.size > 0) {
                        // ITALIANO: il recupero e' un passo di Ctrl+Z anche quando qui sopra una foto del cestino ha ricevuto la
                        //           sua cartella: i due cambi si disegnano insieme, e la bandierina del collegamento lasciava il
                        //           recupero fuori dalla cronologia (il primo Ctrl+Z lo buttava via, senza ritorno).
                        // ENGLISH: the recovery is a Ctrl+Z step also when a trash photo has just received its folder above: the
                        //          two changes are drawn together, and the link's flag kept the recovery out of the history
                        //          (the first Ctrl+Z threw it away, with no way back).
                        isUndoRedoAction.current = false;
                        setImages(prev => prev.map(p => { const r = daRimettere.get(String(p.id)); return r && p.tags === r.prima ? { ...p, tags: r.tags, ...(r.da ? { origineCopia: r.da } : {}) } : p; }));
                        showNotification(t.importRestoredFromBackup.replace('{n}', String(daRimettere.size)) + ' · ' + t.importAlreadyOpen.replace('{n}', String(doppi.size)), 'success');
                        return;
                    }
                }
                showNotification(t.importAlreadyOpen.replace('{n}', String(doppi.size)), 'info');
                return;
            }
            // ITALIANO: riaprendo la stessa cartella per prendere le foto nuove, queste entrano nel LOTTO
            //           delle foto gia' aperte: il backup anti-crash fa un'impronta per lotto, e con un
            //           lotto a parte nessuna delle due impronte era quella della cartella intera (dopo un
            //           crash le modifiche non salvate si perdevano in silenzio). Solo se tutte le foto
            //           gia' aperte vengono da UN lotto di questa stessa cartella; altrimenti un lotto nuovo.
            //           Vale anche per "Carica immagini" e il trascinamento (nessuna cartella scelta, ''):
            //           le foto nuove entrano nel lotto senza cartella delle foto gia' aperte, mai in un
            //           lotto di "Carica cartella". Prima prendevano sempre un lotto a parte.
            // ENGLISH: reopening the same folder to take the new photos, these join the BATCH of the
            //          photos already open: the crash backup keeps one fingerprint per batch, and with a
            //          separate batch neither fingerprint was the whole folder's (after a crash the unsaved
            //          edits were lost silently). Only when every photo already open comes from ONE batch of
            //          this same folder; otherwise a new batch.
            //          The same goes for "Load images" and drag and drop (no picked folder, ''): the new
            //          photos join the folder-less batch of the photos already open, never a "Load folder"
            //          batch. They used to always take a separate batch.
            // ITALIANO: contano solo le foto gia' aperte DI QUESTA cartella: una foto della stessa
            //           cartella caricata prima da sola (lotto sciolto, cartellaImport '') faceva prendere
            //           alle foto nuove un altro lotto, e l'esportazione divideva la cartella in 10_face/ e
            //           10_face_2/.
            // ENGLISH: only the already open photos OF THIS folder count: a photo of the same folder
            //          loaded alone before (loose batch, cartellaImport '') made the new photos take
            //          another batch, and the export split the folder into 10_face/ and 10_face_2/.
            const combacianti = ([...doppi.values()] as any[]).filter(a => a.cartellaImport === importFolder);
            const lottoDaRiusare = combacianti.length > 0
                && combacianti.every(a => a.lotto && a.lotto === combacianti[0].lotto)
                ? String(combacianti[0].lotto) : '';
            const lotto = lottoDaRiusare || nuovoIdFoto();
            // ITALIANO: le foto di questa cartella gia' aperte in un ALTRO lotto (per esempio a.png caricata prima
            //           da sola): i loro nomi contano nell'impronta del lotto delle foto nuove, che cosi' e' quella
            //           della cartella intera, come la trova una riapertura normale. Prima l'impronta contava le
            //           sole foto nuove: dopo un crash la riapertura della cartella non proponeva le loro modifiche
            //           non salvate, e al contrario un recupero annunciato dal riepilogo non si applicava.
            // ENGLISH: this folder's photos already open in ANOTHER batch (for example a.png loaded alone first):
            //          their names count in the new photos' batch fingerprint, which so is the whole folder's, as a
            //          normal reopening finds it. The fingerprint used to count the new photos only: after a crash
            //          reopening the folder did not offer their unsaved edits, and the other way round a recovery
            //          announced by the summary was not applied.
            const altroLotto = ([...doppi.entries()] as any[]).filter(([, a]) => !a || String(a.lotto || '') !== lotto);
            // ITALIANO: e chi sono: l'id della foto aperta e la chiave di backup che quel file ha in QUESTA
            //           cartella. Col solo nome, 0001.png di 10_face e di 20_body sembravano la stessa foto
            //           (l'impronta scritta perdeva le due di 10_face), e la modifica non salvata di una foto
            //           aperta per prima non entrava mai nella sorgente della cartella intera.
            // ENGLISH: and who they are: the open photo's id and the backup key that file has in THIS
            //          folder. With the name alone, 10_face's and 20_body's 0001.png looked like the same
            //          photo (the written fingerprint lost the two of 10_face), and the unsaved edit of a photo
            //          opened first never reached the whole folder's source.
            const chiaveQui = makeBackupKeyer(d.folderOf, d.relPathOf);
            const conId = (voci: any[]) => voci.map(([f, a]) => ({ id: a && a.id ? String(a.id) : '', nome: String(f.name || ''), chiave: chiaveQui(f) }));
            const aperteImpronta = conId(altroLotto);
            // ITALIANO: per CERCARE la sorgente da recuperare contano tutte le foto gia' aperte, anche dello stesso
            //           lotto: «Carica immagini» con 1-2 e poi con 1-2-3-4 fa un lotto solo, e la copia ha l'impronta
            //           di tutte e quattro. Prima si cercava quella delle sole foto nuove: dopo un crash il riepilogo
            //           annunciava il recupero, «Importa» lo riapriva senza la casella e le modifiche si perdevano.
            //           Sulle foto nuove si scrive ancora `aperteImpronta`: il loro lotto le conta gia' da se'.
            // ENGLISH: to LOOK FOR the source to recover every photo already open counts, of the same batch too:
            //          "Load images" with 1-2 and then with 1-2-3-4 makes a single batch, and the backup has the
            //          fingerprint of all four. It used to look for the new photos' one only: after a crash the
            //          summary announced the recovery, "Import" reopened it without the checkbox and the edits were
            //          lost. The new photos still carry `aperteImpronta`: their batch already counts the others.
            let aperteRecupero = aperteImpronta;
            // ITALIANO: i .txt delle foto gia' aperte non si rileggono: l'avviso di fine import li
            //           contava di nuovo fra i saltati o gli accorciati (un errore al posto di "N foto
            //           caricate"). Resta ogni .txt che serve a una foto nuova (a.png aperta e a.jpg nuova
            //           con lo stesso a.txt); un .txt senza foto lo salta processImportData.
            // ENGLISH: the .txt files of the photos already open are not read again: the end-of-import
            //          notice counted them once more among the skipped or shortened ones (an error in
            //          place of "N photos loaded"). Every .txt a new photo needs stays (a.png open and a.jpg
            //          new with the same a.txt); processImportData skips a .txt with no photo.
            let txtFiles = d.txtFiles;
            if (doppi.size > 0) {
                const chiaveDi = makeFolderKeyer(d.folderOf);
                const chiaviNuove = new Set(nuove.map(chiaveDi));
                const chiaviAperte = new Set([...doppi.keys()].map(chiaveDi));
                txtFiles = d.txtFiles.filter((x: any) => chiaviNuove.has(chiaveDi(x)) || !chiaviAperte.has(chiaveDi(x)));
            }
            // ITALIANO: l'import usa solo le foto nuove, e la loro impronta puo' trovare un backup che il
            //           riepilogo (calcolato su tutte) non aveva annunciato: il backup non si applica senza
            //           chiedere, il riepilogo si riapre con la casella. Se invece il riepilogo l'aveva
            //           annunciato con un altro numero (o sulle foto nuove non c'e' niente), si riapre con
            //           quello giusto (vedi sotto).
            // ENGLISH: the import uses only the new photos, and their fingerprint can find a backup the
            //          summary (computed on all of them) had not announced: the backup is not applied without
            //          asking, the summary reopens with the checkbox. When the summary had announced it with
            //          another number instead (or there is nothing for the new photos), it reopens with the
            //          right one (see below).
            const chiesto = !!(riepilogoAlClic && riepilogoAlClic.recupero);
            let recuperoNuove: { n: number; ts: number | null } | null = null;
            // ITALIANO: quello che questo import decide della copia di sicurezza, da togliere quando le foto sono entrate
            //           (vedi `decise` in processImportData).
            // ENGLISH: what this import decides about the crash backup, to be removed once the photos are in (see
            //          `decise` in processImportData).
            const decise: string[] = [];
            // ITALIANO: e le voci che restano in sospeso, per id della foto (vedi `voceSospesa` in tagBackup.ts).
            // ENGLISH: and the entries left pending, by photo id (see `voceSospesa` in tagBackup.ts).
            const sospese = new Map<string, any>();
            try {
                const chiaveDi = makeBackupKeyer(d.folderOf, d.relPathOf), fogliaDi = makeBackupKeyer(d.folderOf, null);
                // ITALIANO: contano anche le voci delle foto gia' aperte altrove: processImportData le rimette
                //           su quelle foto (vedi aperteImpronta). Prima il riepilogo le annunciava, l'import
                //           non le applicava e alla riscrittura del backup sparivano.
                // ENGLISH: the entries of the photos already open elsewhere count too: processImportData puts
                //          them back on those photos (see aperteImpronta). The summary used to announce them,
                //          the import did not apply them and they vanished when the backup was rewritten.
                const grezzo = localStorage.getItem('tagBackup');
                // ITALIANO: mai la sorgente di un lotto ancora in memoria: e' la copia viva di questa sessione (come
                //           in calculateImportSummary).
                // ENGLISH: never the source of a batch still in memory: it is this session's live backup (as in
                //          calculateImportSummary).
                const lottiInMemoria = new Set(imagesRef.current.map((img: any) => String(img.lottoImport || '')).filter(Boolean));
                const immaginiCon = (aperte: typeof aperteImpronta) => [...nuove, ...aperte.map(v => ({ name: v.nome }))];
                const chiaviCon = (aperte: typeof aperteImpronta) => [...nuove.flatMap((f: any) => [chiaveDi(f), fogliaDi(f)]), ...aperte.filter(v => v.id).map(v => v.chiave)];
                const cerca = (aperte: typeof aperteImpronta) => recuperoDellImport(grezzo, d.handle, immaginiCon(aperte), chiaviCon(aperte), lottiInMemoria);
                const tutteAperte = conId([...doppi.entries()]);
                // ITALIANO: ...e anche quelle del lotto che questa scelta non contiene: «Carica immagini» con 1-2 e poi con
                //           2-3 fa un lotto solo, e la copia ha l'impronta di 1-2-3. Prima si cercava quella di 2-3: niente
                //           annuncio, modifiche perse e copia sostituita.
                // ENGLISH: ...and those of the batch this choice does not contain too: "Load images" with 1-2 and then with
                //          2-3 makes a single batch, and the backup has the fingerprint of 1-2-3. It used to look for the one
                //          of 2-3: no announcement, edits lost and backup replaced.
                const nellaScelta = new Set(tutteAperte.map(v => v.id));
                const interoLotto = [...tutteAperte, ...imagesRef.current
                    .filter((img: any) => String(img.lottoImport || '') === lotto && img.backupKey && !nellaScelta.has(String(img.id)))
                    .map((img: any) => ({ id: String(img.id), nome: String(img.file.name), chiave: String(img.backupKey) }))];
                // ITALIANO: ...e quelle del lotto chiuse con la X: il file e' ancora sul disco e costruisciBackup le conta
                //           nell'impronta. Prima qui no: con 1-2-3 nella copia, 1-2 aperte e la 2 chiusa, caricando 1-3 non si
                //           annunciava niente, e la scrittura dopo toglieva le voci della 1 e della 3. Una chiave conta una
                //           volta sola (ripresa, o chiusa due volte), come la'. Non si rimette niente su una foto chiusa: per
                //           questo `id` e' vuoto, conta il nome e non la chiave. Con la chiave vinceva una copia che aveva solo
                //           la modifica della 2 chiusa, e quella della 1, annunciata, stava in un'altra e non tornava.
                // ENGLISH: ...and those of the batch closed with the X: the file is still on disk and costruisciBackup counts them
                //          in the fingerprint. Not here before: with 1-2-3 in the backup, 1-2 open and 2 closed, loading 1-3
                //          announced nothing, and the next write removed the entries of 1 and 3. A key counts only once
                //          (taken back, or closed twice), as there. Nothing is put back on a closed photo: hence the empty
                //          `id`, the name counts and the key does not. With the key a backup holding only the edit of the
                //          closed 2 won, and that of 1, announced, sat in another one and did not come back.
                const chiaviLotto = new Set([...nuove.map(chiaveDi), ...interoLotto.map(v => v.chiave)]);
                const chiuseNelLotto = new Map<string, { id: string; nome: string; chiave: string }>();
                for (const c of fotoChiuseRef.current.values()) {
                    const chiave = String((c.foto as any)?.backupKey || '');
                    if (String(c.lotto || '') !== lotto || !chiave || chiave.startsWith(BACKUP_KEY_SEP) || chiaviLotto.has(chiave)) continue;
                    chiuseNelLotto.set(chiave, { id: '', nome: c.name, chiave });
                }
                // ITALIANO: se con tutte non si trova niente, come prima: la copia puo' avere le sole foto di questa
                //           scelta, o le sole nuove.
                // ENGLISH: when nothing is found with all of them, as before: the backup may hold this choice's photos only,
                //          or the new ones only.
                for (const aperte of [[...interoLotto, ...chiuseNelLotto.values()], interoLotto, tutteAperte, aperteImpronta]) {
                    recuperoNuove = cerca(aperte);
                    if (recuperoNuove) { aperteRecupero = aperte; break; }
                }
                // ITALIANO: ma solo quelle che processImportData rimettera' davvero (ripresiSuFotoAperta): una
                //           foto gia' recuperata riaprendo la sottocartella, o con modifiche sue, o nel cestino,
                //           resta com'e'. Prima contava ogni voce, e l'avviso finale diceva meno foto del
                //           riepilogo. Stessa sorgente di processImportData (stesse chiavi e stessa impronta).
                // ENGLISH: but only those processImportData will really put back (ripresiSuFotoAperta): a photo
                //          already recovered by reopening the subfolder, or with edits of its own, or in the
                //          trash, stays as it is. Every entry used to count, and the final notice said fewer
                //          photos than the summary. Same source as processImportData (same keys and fingerprint).
                const aperteConId = aperteRecupero.filter(v => v.id);
                const b = recuperoNuove ? backupDellImport(grezzo, importFolder, folderSignature(importFolder, immaginiCon(aperteRecupero).map(f => String(f.name || ''))), chiaviCon(aperteRecupero), lottiInMemoria) : null;
                // ITALIANO: con la casella tolta, le foto nel cestino la cui modifica il riepilogo non ha contato: resta in sospeso.
                // ENGLISH: with the box unticked, the photos in the trash whose edit the summary did not count: it stays pending.
                const inArrivoPer = new Map(([...doppi.entries()] as any[]).filter(([, a]) => a && a.id).map(([f, a]) => [String(a.id), f]));
                const taciute = new Set(b && recuperaBackup === false ? aperteConId.filter(v => {
                    const img = imagesRef.current.find((i: any) => String(i.id) === v.id);
                    return img && img.isTrashed && nonContata(img, inArrivoPer.get(v.id)) && voceInSospeso(b.voci[v.chiave], img, globalTriggersRef.current);
                }).map(v => v.chiave) : []);
                if (b && recuperaBackup === false) {
                    // ITALIANO: il lotto che nasce puo' avere un'altra impronta (la sorgente trovata con le sole foto di questa
                    //           scelta), e la stessa modifica puo' stare anche sotto la sottocartella: la sorgente vecchia
                    //           restava, e le modifiche scartate tornavano in un'altra sessione. Con la casella tolta
                    //           escono le voci di queste foto, da ogni sorgente (con la casella si decide piu' sotto).
                    //           Non quella di una foto chiusa con la X: il riepilogo non l'aveva annunciata.
                    // ENGLISH: the batch coming in may have another fingerprint (the source found with this choice's photos
                    //          alone), and the same edit may sit under the subfolder too: the old source stayed, and the
                    //          discarded edits came back in another session. With the box unticked the entries of these
                    //          photos leave, from every source (with the box ticked it is decided further down).
                    //          Not that of a photo closed with the X: the summary had not announced it.
                    //           Ne' quella di una foto nel cestino del programma (vedi `taciute`).
                    //          Nor that of a photo in the program's trash (see `taciute`).
                    const queste = new Set([...chiaviCon(aperteRecupero), ...aperteRecupero.map(v => v.chiave)]);
                    decise.push(...Object.entries(b.voci).filter(([k, v]) => queste.has(k) && !chiuseNelLotto.has(k) && !taciute.has(k) && v && v.da).map(([, v]) => String(v.da)));
                }
                const nonDecise = new Set<string>();
                if (recuperoNuove && aperteConId.length > 0) {
                    const vive = new Map(imagesRef.current.map((img: any) => [String(img.id), img]));
                    const triggerAdesso = globalTriggersRef.current;
                    const saltate = new Set(aperteConId.filter(v => b && Object.prototype.hasOwnProperty.call(b.voci, v.chiave)
                        && !ripresiSuFotoAperta(b.voci[v.chiave], vive.get(v.id), triggerAdesso)).map(v => v.chiave));
                    const n = recuperoNuove.n - saltate.size;
                    recuperoNuove = n > 0 ? { ...recuperoNuove, n } : null;
                    // ITALIANO: una foto saltata non ha deciso la sua voce (e' nel cestino, o ha modifiche sue), a meno che
                    //           non l'abbia gia' ripresa in questa sessione: allora la porta il suo lotto.
                    // ENGLISH: a skipped photo did not decide its entry (it is in the trash, or has edits of its own), unless
                    //          it already took it back in this session: then its own batch carries it.
                    if (b) for (const v of aperteConId) {
                        const img = vive.get(v.id);
                        if (saltate.has(v.chiave) && (!img || img.isTrashed || String(img.origineCopia || '') !== String(b.voci[v.chiave].da || ''))) nonDecise.add(v.chiave);
                        if (taciute.has(v.chiave) || (recuperaBackup !== false && saltate.has(v.chiave) && voceInSospeso(b.voci[v.chiave], img, triggerAdesso))) {
                            const { tags, base, da } = b.voci[v.chiave];
                            sospese.set(v.id, { tags, base, ...(da ? { da } : {}) });
                        }
                    }
                }
                // ITALIANO: con la casella la sorgente vecchia esce intera solo se non ha voci di foto che questa scelta non
                //           riprende (altre foto, o ancora in arrivo) e nessuna foto e' stata saltata. Se qualcuna lo e',
                //           escono solo le voci riprese, e solo da qui: sotto le altre cartelle restano finche' non si
                //           salva. Prima usciva intera, e la modifica di una foto nel cestino si perdeva in silenzio.
                // ENGLISH: with the box ticked the old source leaves whole only when it has no entries of photos this choice
                //          does not take back (other photos, or still on their way in) and no photo was skipped. When one
                //          was, only the entries taken back leave, and only from here: under the other folders they stay
                //          until saved. It used to leave whole, and the edit of a photo in the trash was silently lost.
                if (b && b.lotto && recuperaBackup !== false) {
                    // ITALIANO: `lotti` = le voci vengono da piu' sorgenti (vedi backupDellImport): vale per ognuna.
                    // ENGLISH: `lotti` = the entries come from several sources (see backupDellImport): it holds for each.
                    const queste = new Set(chiaviCon(aperteRecupero)), chiavi = Object.keys(b.voci), lotti = b.lotti || [b.lotto];
                    if (nonDecise.size > 0) decise.push(...chiavi.filter(k => queste.has(k) && !nonDecise.has(k)).flatMap(k => lotti.map(l => l + BACKUP_KEY_SEP + BACKUP_KEY_SEP + k)));
                    else if (chiavi.every(k => queste.has(k))) decise.push(...lotti);
                }
            } catch (_) { recuperoNuove = null; decise.length = 0; sospese.clear(); }
            // ITALIANO: il riepilogo al clic contava tutte le foto della cartella, anche quelle gia' aperte
            //           che non riprendono la loro voce: se il numero giusto e' un altro, il riepilogo si
            //           riapre con quello (o senza la casella, se non resta niente) invece di annunciare
            //           foto che poi non tornano. Con la casella tolta non si applica niente: si va avanti.
            // ENGLISH: the summary at the click counted every photo of the folder, those already open that do
            //          not take their entry back too: when the right number is another, the summary reopens
            //          with it (or without the checkbox, when nothing is left) instead of announcing photos
            //          that then do not come back. With the box unticked nothing is applied: go on.
            if (chiesto && recuperaBackup !== false && (recuperoNuove ? recuperoNuove.n : 0) !== riepilogoAlClic.recupero.n) {
                if (folderInputRef.current) folderInputRef.current.value = '';
                setImportSummary({ isOpen: true, summary: { ...riepilogoAlClic, recupero: recuperoNuove && { ...recuperoNuove, senzaCestino: true } }, pendingData: d });
                return;
            }
            if (recuperoNuove && !chiesto) {
                if (folderInputRef.current) folderInputRef.current.value = '';
                setImportSummary({ isOpen: true, summary: { ...(riepilogoAlClic || {}), recupero: { ...recuperoNuove, senzaCestino: true } }, pendingData: d });
                return;
            }
            voce.foto = nuove.map((f: any) => ({ ...descritte.get(f), lotto, cartellaImport: importFolder }));
            await processImportData(nuove, txtFiles, d.handle, d.folderOf, d.relPathOf, d.pathOf, d.cartellaRelOf, doppi.size, lotto, recuperaBackup !== false && !!recuperoNuove, aperteRecupero.map(v => v.nome),
                aperteImpronta, () => imagesRef.current, recuperaBackup !== false && recuperoNuove ? recuperoNuove.n : 0, aperteRecupero, decise, voce.txtScritti, sospese);
        } finally {
            importInCorsoRef.current = importInCorsoRef.current.filter(v => v !== voce);
        }
    };

    const processImportData = async (imgFiles: any[], txtFiles: any[], handle: any = null, folderOf: Map<any, any> | null = null, relPathOf: Map<any, string> | null = null, pathOf: Map<any, string> | null = null, cartellaRelOf: Map<any, string> | null = null, giaAperte = 0, lottoDaRiusare = '', recuperaBackup = true, nomiImpronta: string[] = [],
        aperteImpronta: { id: string; nome: string; chiave: string }[] = [], leggiAperte: (() => any[]) | null = null, annunciate = 0,
        aperteRecupero: { id: string; nome: string; chiave: string }[] = aperteImpronta, decise: string[] = [], txtScritti: Set<string> = new Set(), sospese: Map<string, any> = new Map()) => {
        setImportSummary({ isOpen: false, summary: null, pendingData: null });
        // ITALIANO: la cartella globale serve solo come "cartella corrente" (backup anti-crash,
        //           visualizzatore). NON la azzeriamo se questo import non ne ha una — prima
        //           "Carica immagini" la metteva a null e i salvataggi degradavano a download.
        // ENGLISH: the global folder is only the "current folder" hint (crash backup, lightbox).
        //          We do NOT clear it when this import has none — "Load images" used to set it to
        //          null, silently degrading every later save into browser downloads.
        if (handle) setDirHandle(handle);
        // ITALIANO: la barra riparte da zero solo se nessun altro import la sta usando (vedi importAttiviRef).
        // ENGLISH: the bar restarts from zero only when no other import is using it (see importAttiviRef).
        if (importAttiviRef.current === 0) setImportProgress(0);
        importAttiviRef.current++;
        setIsImporting(true);
        // ITALIANO: il progetto in cui l'import e' partito (vedi progettoGenRef e il controllo prima di setImages).
        // ENGLISH: the project the import started in (see progettoGenRef and the check before setImages).
        const progetto = progettoGenRef.current;
        let skippedTxtCount = 0;
        // ITALIANO: i nomi dei .txt saltati: l'avviso di fine import dice i primi (vedi avvisoImport).
        // ENGLISH: the names of the skipped .txt files: the end-of-import notice names the first ones (see avvisoImport).
        const nomiSaltati: string[] = [];
        const accorciati = new Set<string>();
        let restoredCount = 0;
        try {
            await new Promise(r => setTimeout(r, 300));

            // ITALIANO: Eventuale backup automatico dei tag (recupero post-crash) — vedi effetto 'tagBackup'.
            //           Lo applichiamo SOLO se l'IMPRONTA di questa cartella coincide (nome cartella +
            //           numero di immagini + prima e ultima in ordine alfabetico): le regole stanno in
            //           backupDellImport. Ogni import e' un "lotto": le foto se lo portano dietro, con il
            //           nome della cartella, cosi' il backup tiene un'impronta per ogni cartella aperta.
            // ENGLISH: Automatic tag backup, if any (post-crash recovery) — see the 'tagBackup' effect.
            //          Applied ONLY when THIS folder's FINGERPRINT matches (folder name + image count +
            //          first and last name alphabetically): the rules live in backupDellImport. Every
            //          import is a "batch": the photos carry it, with the folder's name, so the backup
            //          keeps one fingerprint per open folder.
            const importFolder = (handle && handle.name) ? String(handle.name) : '';
            // ITALIANO: con `nomiImpronta` (vedi confermaImport) e' l'impronta della cartella intera, come quella
            //           scritta dal backup di questo lotto e da una riapertura normale.
            // ENGLISH: with `nomiImpronta` (see confermaImport) it is the whole folder's fingerprint, like the one
            //          written by this batch's backup and by a normal reopening.
            const importSignature = folderSignature(importFolder, [...imgFiles.map(f => f.name), ...nomiImpronta]);
            // ITALIANO: il lotto lo sceglie confermaImport (riapertura della stessa cartella: quello
            //           delle foto gia' aperte); senza, uno nuovo come sempre.
            // ENGLISH: confermaImport picks the batch (reopening the same folder: the one of the photos
            //          already open); without it, a new one as always.
            const lottoImport = lottoDaRiusare || nuovoIdFoto();
            let backup: { voci: Record<string, any>; ts: number | null } | null = null;
            // ITALIANO: senza la spunta del riepilogo il backup non si applica: si prendono i .txt cosi' come sono.
            // ENGLISH: without the summary's tick the backup is not applied: the .txt files are taken as they are.
            if (recuperaBackup) {
                try {
                    // ITALIANO: solo la sorgente con le chiavi di queste foto (vedi backupDellImport).
                    // ENGLISH: only the source holding these photos' keys (see backupDellImport).
                    const chiaveDi = makeBackupKeyer(folderOf, relPathOf), fogliaDi = makeBackupKeyer(folderOf, null);
                    // ITALIANO: con le chiavi delle foto gia' aperte (vedi aperteRecupero in confermaImport).
                    // ENGLISH: with the keys of the photos already open (see aperteRecupero in confermaImport).
                    backup = backupDellImport(localStorage.getItem('tagBackup'), importFolder, importSignature,
                        [...imgFiles.flatMap((f: any) => [chiaveDi(f), fogliaDi(f)]), ...aperteRecupero.filter(v => v.id).map(v => v.chiave)],
                        new Set((leggiAperte ? leggiAperte() : []).map((img: any) => String(img.lottoImport || '')).filter(Boolean)));
                } catch (_) { backup = null; }
            }
            const backupMap = backup ? backup.voci : null;

            // ITALIANO: chiave cartella+nome (vedi makeFolderKeyer): stessa immagine e stesso
            //           .txt SOLO se stanno nella stessa sottocartella.
            // ENGLISH: folder+name key (see makeFolderKeyer): an image and a .txt pair up ONLY
            //          when they live in the same subfolder.
            const folderKeyOf = makeFolderKeyer(folderOf);
            // ITALIANO: chiave del backup anti-crash (cartella + nome), stabile fra le sessioni.
            //           `nomiUnici` contiene i nomi che compaiono UNA sola volta in questo import:
            //           solo per quelli si puo' ancora leggere un backup VECCHIO (salvato col solo
            //           nome del file) senza rischio di scambio, cosi' un recupero gia' in memoria
            //           non va perso con l'aggiornamento.
            // ENGLISH: crash-backup key (folder + name), stable across sessions. `nomiUnici` holds
            //          the names appearing exactly ONCE in this import: only for those can an OLD
            //          backup (keyed by file name alone) still be read with no risk of a mix-up, so
            //          an already-stored recovery is not lost on upgrade.
            const backupKeyOf = makeBackupKeyer(folderOf, relPathOf);
            const conteggioNomi = new Map<string, number>();
            for (const f of imgFiles) conteggioNomi.set(f.name, (conteggioNomi.get(f.name) || 0) + 1);
            const nomiUnici = new Set([...conteggioNomi.entries()].filter(([, n]) => n === 1).map(([nome]) => nome));
            // ITALIANO: secondo ripiego, per i backup scritti dalla versione PRECEDENTE, che usava il
            //           solo nome della sottocartella invece del percorso completo. Senza di esso, chi
            //           aggiorna avendo modifiche non salvate su foto in sottocartella se le vedrebbe
            //           sparire in silenzio. Lo accetto SOLO dove quella chiave vecchia e' univoca in
            //           questo import: se due sottocartelle hanno lo stesso nome, la voce vecchia era
            //           gia' ambigua all'origine e va scartata.
            // ENGLISH: a second fallback for backups written by the PREVIOUS version, which used the
            //          subfolder's leaf name instead of the full path. Without it, anyone upgrading
            //          with unsaved edits on photos in subfolders would see them vanish silently. It
            //          is accepted ONLY where that old key is unique in this import: if two subfolders
            //          share a name, the old entry was already ambiguous at the source and is dropped.
            const chiaveFogliaOf = makeBackupKeyer(folderOf, null);
            const conteggioFoglia = new Map<string, number>();
            for (const f of imgFiles) {
                const k = chiaveFogliaOf(f);
                conteggioFoglia.set(k, (conteggioFoglia.get(k) || 0) + 1);
            }
            const textMap = new Map();
            // ITALIANO: data di modifica di ogni .txt: serve solo ai backup della versione precedente
            //           (vedi tagDaRipristinare).
            // ENGLISH: each .txt's modification date: only needed by the previous version's backups
            //          (see tagDaRipristinare).
            const txtMtime = new Map<string, number>();
            // ITALIANO: i .txt che ci sono ma non si sono potuti leggere: la loro foto non deve
            //           risultare modificata, o "Salva" ci scriverebbe sopra (vedi tagDiImport).
            // ENGLISH: the .txt files that exist but could not be read: their photo must not count
            //          as modified, or "Save" would write over them (see tagDiImport).
            const txtNonLetti = new Set<string>();
            // ITALIANO: un .txt che non e' di nessuna foto (note, sample_prompts.txt) non si legge: lungo
            //           o in ANSI faceva dire "File di tag accorciati" o "File non letti" senza che nessuna
            //           foto avesse perso niente. Stessa istanza di folderKeyOf, quindi stesse chiavi.
            // ENGLISH: a .txt belonging to no photo (notes, sample_prompts.txt) is not read: long or in
            //          ANSI it made the notice say "Tag files shortened" or "Files not read" although no
            //          photo had lost anything. Same folderKeyOf instance, so the same keys.
            const chiaviFoto = new Set(imgFiles.map(folderKeyOf));
            for (let i = 0; i < txtFiles.length; i++) {
                if (txtFiles[i] && !chiaviFoto.has(folderKeyOf(txtFiles[i]))) {
                    setImportProgress(Math.round(((i + 1) / (imgFiles.length + txtFiles.length)) * 50));
                    continue;
                }
                try {
                    if (txtFiles[i].size > TXT_MAX_BYTES) {
                        // ITALIANO: Un sidecar legittimo pesa pochi KB: oltre 1 MB è sospetto, lo saltiamo
                        // ENGLISH: A legit sidecar weighs a few KB: over 1 MB is suspicious, skip it
                        console.warn(`[Import] Skipped oversized .txt (${txtFiles[i].size} bytes):`, txtFiles[i].name);
                        skippedTxtCount++;
                        nomiSaltati.push(String(txtFiles[i].name || ''));
                        txtNonLetti.add(folderKeyOf(txtFiles[i]));
                    } else {
                        // ITALIANO: dai byte: UTF-16 (PowerShell, Blocco note "Unicode") si legge bene, un
                        //           testo che non e' UTF-8 (ANSI) lancia e finisce fra i saltati qui sotto.
                        // ENGLISH: from the bytes: UTF-16 (PowerShell, Notepad "Unicode") reads fine, a text
                        //          that is not UTF-8 (ANSI) throws and lands among the skipped ones below.
                        const text = await leggiTestoSidecar(txtFiles[i]);
                        const letti = parseSidecarText(text);
                        if (letti.truncated) {
                            console.warn('[Import] .txt oltre i limiti, accorciato / over the caps, shortened:', txtFiles[i].name);
                            accorciati.add(folderKeyOf(txtFiles[i]));
                        }
                        textMap.set(folderKeyOf(txtFiles[i]), letti.tags);
                        txtMtime.set(folderKeyOf(txtFiles[i]), Number(txtFiles[i].lastModified) || 0);
                    }
                } catch (e) {
                    // ITALIANO: File illeggibile (lockato/spostato): si salta, l'import non deve bloccarsi
                    // ENGLISH: Unreadable file (locked/moved): skip it, the import must not get stuck
                    console.warn('[Import] Unreadable .txt skipped:', txtFiles[i]?.name, e);
                    skippedTxtCount++;
                    nomiSaltati.push(String((txtFiles[i] && txtFiles[i].name) || ''));
                    if (txtFiles[i]) txtNonLetti.add(folderKeyOf(txtFiles[i]));
                }
                setImportProgress(Math.round(((i + 1) / (imgFiles.length + txtFiles.length)) * 50));
            }

            // ITALIANO: PRESTAZIONI — le miniature si generano a piccoli GRUPPI in PARALLELO, non
            //           piu' una alla volta. La decodifica delle immagini e' il collo di bottiglia
            //           dell'importazione: farla in serie, con tante foto, era lentissima. Il limite
            //           di concorrenza tiene bassa la memoria (poche immagini decodificate insieme).
            //           Il risultato e' identico: ogni foto riceve la sua miniatura.
            // ENGLISH: PERF — thumbnails are generated in small PARALLEL batches, no longer one at a
            //          time. Image decoding is the import bottleneck: doing it serially with many
            //          photos was very slow. The concurrency limit keeps memory bounded (few images
            //          decoded at once). The result is identical: each photo gets its own thumbnail.
            const THUMB_CONCURRENCY = 6;
            const thumbs: any[] = new Array(imgFiles.length).fill(null);
            let thumbsDone = 0;
            for (let start = 0; start < imgFiles.length; start += THUMB_CONCURRENCY) {
                const batch = [];
                for (let i = start; i < Math.min(start + THUMB_CONCURRENCY, imgFiles.length); i++) {
                    const idx = i;
                    batch.push(
                        generateThumbnail(imgFiles[idx])
                            .then((td: any) => { thumbs[idx] = td; })
                            .catch((e: any) => { console.warn('[Import] Thumbnail failed for', imgFiles[idx]?.name, e); })
                            .finally(() => { thumbsDone++; setImportProgress(50 + Math.round((thumbsDone / imgFiles.length) * 50)); })
                    );
                }
                await Promise.all(batch);
            }

            // ITALIANO: i .txt che il programma ha scritto dopo la lettura qui sopra (l'editor dei file di tag, il Salva di
            //           una gemella: a.png aperta e a.jpg in arrivo) si rileggono, ognuno accanto alla SUA foto: un'omonima
            //           di un'altra cartella ritrova i suoi tag. Prima la foto entrava coi tag vecchi, «salvata», senza
            //           nessun avviso. Si ripete se intanto ne arrivano altri; se non si legge, restano i tag di prima.
            // ENGLISH: the .txt files the program wrote after the read above (the tag file editor, a twin's Save: a.png open
            //          and a.jpg on its way in) are read again, each next to ITS photo: a namesake in another folder finds
            //          its own tags. The photo used to come in with the old tags, "saved", with no notice. It repeats if
            //          more come meanwhile; when one cannot be read, the earlier tags stay.
            const riletti = new Set<string>();
            while (txtScritti.size > 0) {
                const scritti = new Set(txtScritti);
                txtScritti.clear();
                const viste = new Set<string>();
                for (const f of imgFiles) {
                    const chiave = folderKeyOf(f), nome = sidecarTagFileName(f.name);
                    if (viste.has(chiave) || !scritti.has(nome.toLowerCase())) continue;
                    viste.add(chiave);
                    const dir = asDirHandle(folderOf && folderOf.get(f)) || handle;
                    const api = (window as any).electronAPI;
                    let testo: unknown;
                    try {
                        if (dir) testo = await testoTxtSulDisco(dir, nome, TXT_MAX_BYTES);
                        else if (api && typeof api.readSidecarTags === 'function' && typeof api.getPathForFile === 'function') {
                            const letto = (await api.readSidecarTags([api.getPathForFile(f)].filter(Boolean)))?.[0];
                            if (letto && !letto.skipped) testo = letto.content;
                        }
                    } catch (e) { console.warn('[Import] .txt non riletto / not read again:', nome, e); }
                    if (typeof testo !== 'string') continue;
                    const letti = parseSidecarText(testo);
                    textMap.set(chiave, letti.tags);
                    txtMtime.set(chiave, Date.now());
                    riletti.add(chiave);
                    if (letti.truncated) accorciati.add(chiave); else accorciati.delete(chiave);
                    // ITALIANO: ora si legge: l'avviso di fine import non lo da' piu' per saltato.
                    // ENGLISH: it can be read now: the end-of-import notice no longer counts it as skipped.
                    if (txtNonLetti.delete(chiave)) {
                        skippedTxtCount--;
                        const i = nomiSaltati.findIndex(n => n.toLowerCase() === nome.toLowerCase());
                        if (i >= 0) nomiSaltati.splice(i, 1);
                    }
                }
            }

            // ITALIANO: le trigger di adesso, non quelle di quando si e' premuto Importa (vedi
            //           globalTriggersRef). Da qui a setImages non c'e' nessuna attesa.
            // ENGLISH: the current triggers, not those from when Import was pressed (see
            //          globalTriggersRef). There is no wait from here to setImages.
            const triggerAttive = globalTriggersRef.current;
            const newImages = [];
            for (let i = 0; i < imgFiles.length; i++) {
                const thumbData: any = thumbs[i];
                // ITALIANO: tags = trigger attive + .txt; originalTags = solo cio' che e' davvero nel .txt
                //           (vedi tagDiImport), cosi' "Salva modifiche" scrive la trigger dove manca.
                // ENGLISH: tags = active triggers + .txt; originalTags = only what is really in the .txt
                //          (see tagDiImport), so "Save changes" writes the trigger where it is missing.
                const { tags: orderedTags, originalTags: delTxt } = tagDiImport(triggerAttive, textMap.get(folderKeyOf(imgFiles[i])) || [], txtNonLetti.has(folderKeyOf(imgFiles[i])));
                // ITALIANO: .txt trascinato insieme alla foto da un'ALTRA cartella: handleDroppedFiles passa il
                //           percorso della foto (relPathOf, senza una cartella scelta) solo quando accanto a lei non ha
                //           trovato nessun .txt. Sul disco li' non c'e' niente: la foto e' da salvare. Prima risultava
                //           salvata, "Salva modifiche" non scriveva e la foto restava senza didascalia. Nel browser
                //           il percorso non si conosce e relPathOf manca: come prima.
                // ENGLISH: .txt dropped together with the photo from ANOTHER folder: handleDroppedFiles passes the
                //          photo's path (relPathOf, with no picked folder) only when it found no .txt next to it. There is
                //          nothing on disk there: the photo is unsaved. It used to count as saved, "Save changes"
                //          wrote nothing and the photo stayed with no caption. In the browser the path is unknown
                //          and relPathOf is missing: as before.
                const txtDaAltrove = !handle && !!relPathOf && relPathOf.has(imgFiles[i]) && !txtNonLetti.has(folderKeyOf(imgFiles[i])) && !riletti.has(folderKeyOf(imgFiles[i]));
                const originalTags = txtDaAltrove ? [] : delTxt;
                // ITALIANO: Se il backup anti-crash ha tag diversi dai sidecar, ripristina le modifiche non salvate
                // ENGLISH: If the crash backup differs from the sidecar tags, restore the unsaved edits
                let finalTags = orderedTags;
                let ripresa = false;
                const chiaveBackup = backupKeyOf(imgFiles[i]);
                let entry: { tags?: unknown; caption?: unknown } | undefined = undefined;
                if (backupMap) {
                    const chiaveFoglia = chiaveFogliaOf(imgFiles[i]);
                    if (Object.prototype.hasOwnProperty.call(backupMap, chiaveBackup)) {
                        entry = backupMap[chiaveBackup];
                    } else if (chiaveFoglia !== chiaveBackup && conteggioFoglia.get(chiaveFoglia) === 1 && Object.prototype.hasOwnProperty.call(backupMap, chiaveFoglia)) {
                        // ITALIANO: backup della versione precedente (chiave col solo nome della
                        //           sottocartella): accettato perche' qui e' univoco.
                        // ENGLISH: backup from the previous version (key with the subfolder's leaf
                        //          name only): accepted because it is unique here.
                        entry = backupMap[chiaveFoglia];
                    } else if (nomiUnici.has(imgFiles[i].name) && Object.prototype.hasOwnProperty.call(backupMap, imgFiles[i].name)) {
                        // ITALIANO: backup salvato da una versione precedente (solo nome file): lo accetto
                        //           SOLO se in questo import quel nome e' unico, quindi non e' ambiguo.
                        // ENGLISH: backup written by an older version (file name only): accepted ONLY when
                        //          that name is unique in this import, so it cannot be ambiguous.
                        entry = backupMap[imgFiles[i].name];
                    }
                }
                const ripristinati = tagDaRipristinare(entry, orderedTags, originalTags, triggerAttive, txtMtime.get(folderKeyOf(imgFiles[i])), backup ? backup.ts : null, txtNonLetti.has(folderKeyOf(imgFiles[i])));
                if (ripristinati) {
                    finalTags = ripristinati;
                    ripresa = true;
                    restoredCount++;
                } else if (entry && recuperataConLeTrigger(entry, orderedTags, originalTags, triggerAttive, txtMtime.get(folderKeyOf(imgFiles[i])), backup ? backup.ts : null, txtNonLetti.has(folderKeyOf(imgFiles[i])))) {
                    // ITALIANO: la modifica e' gia' a schermo grazie alle trigger attive: niente da cambiare, ma conta.
                    // ENGLISH: the edit is already on screen thanks to the active triggers: nothing to change, but it counts.
                    ripresa = true;
                    restoredCount++;
                }
                const discoImport = [...originalTags];
                newImages.push({
                    id: nuovoIdFoto(),
                    file: imgFiles[i],
                    thumb: thumbData?.url || '',
                    width: thumbData?.width || 0,
                    height: thumbData?.height || 0,
                    tags: finalTags,
                    originalTags: discoImport,
                    // ITALIANO: il .txt c'e' ma non si e' potuto leggere: i tag di adesso, cosi' le
                    //           trigger cambiate dopo non lo fanno scrivere (vedi fotoDaSalvare). E'
                    //           LO STESSO array di originalTags: ogni scrittura del .txt ne mette uno
                    //           nuovo, e da li' la regola torna quella di sempre (txtNonLettoInVigore).
                    // ENGLISH: the .txt exists but could not be read: the current tags, so triggers
                    //          changed later do not get it written (see fotoDaSalvare). It is THE SAME
                    //          array as originalTags: every write of the .txt puts a new one there,
                    //          and from then on the usual rule applies (txtNonLettoInVigore).
                    ...(txtNonLetti.has(folderKeyOf(imgFiles[i])) ? { baseTxtNonLetto: discoImport } : {}),
                    // ITALIANO: chiave con cui questa foto viene salvata nel backup anti-crash, e il
                    //           lotto di import con la sua cartella (un'impronta per cartella).
                    // ENGLISH: the key under which this photo is stored in the crash backup, and the
                    //          import batch with its folder (one fingerprint per folder).
                    backupKey: chiaveBackup,
                    // ITALIANO: la modifica del backup che la foto ha ripreso (vedi `da` in tagBackup.ts).
                    // ENGLISH: the backup's edit the photo took back (see `da` in tagBackup.ts).
                    ...(ripresa && (entry as any)?.da ? { origineCopia: String((entry as any).da) } : {}),
                    lottoImport,
                    cartellaImport: importFolder,
                    // ITALIANO: le foto della cartella gia' aperte in un altro lotto: contano nell'impronta del backup
                    //           di questo lotto, e la loro modifica entra nella sua sorgente (vedi costruisciBackup
                    //           e confermaImport).
                    // ENGLISH: the folder's photos already open in another batch: they count in this batch's backup
                    //          fingerprint, and their edit goes into its source (see costruisciBackup and
                    //          confermaImport).
                    ...(aperteImpronta.length > 0 ? { aperteImpronta } : {}),
                    // ITALIANO: percorso VERO del file sul disco, quello che serve a Windows per
                    //           mandarlo nel Cestino. Vuoto quando non si conosce: cartella di rete
                    //           (dove il Cestino di Windows non esiste), oppure fuori da Electron.
                    //           In quel caso il programma chiede conferma e cancella per sempre,
                    //           come faceva prima.
                    // ENGLISH: the file's REAL path on disk, the one Windows needs to move it to the
                    //          Recycle Bin. Empty when unknown: a network folder (where Windows has
                    //          no Recycle Bin at all), or outside Electron. In that case the app asks
                    //          for confirmation and deletes for good, as it did before.
                    filePath: (pathOf && pathOf.get(imgFiles[i])) || '',
                    // ITALIANO: OGNI immagine si porta dietro la cartella da cui proviene. Prima
                    //           esisteva una sola cartella globale: aprendo una seconda cartella
                    //           senza chiudere la prima, i tag della prima venivano scritti dentro
                    //           la seconda (e svuotando il cestino si cancellavano i file sbagliati).
                    // ENGLISH: EVERY image carries the folder it came from. There used to be a single
                    //          global folder: opening a second folder without closing the first wrote
                    //          the first folder's tags into the second one (and emptying the trash
                    //          deleted the wrong files).
                    dirHandle: asDirHandle(folderOf && folderOf.get(imgFiles[i])) || handle || null,
                    // ITALIANO: la sottocartella della foto rispetto alla cartella scelta con "Carica
                    //           cartella" (es. "10_face"; "" alla radice o senza cartella). Solo in
                    //           memoria: serve all'esportazione per rimettere le cartelle Kohya.
                    // ENGLISH: the photo's subfolder relative to the folder picked with "Load folder"
                    //          (e.g. "10_face"; "" at the root or with no folder). In memory only: the
                    //          export uses it to put the Kohya folders back.
                    cartellaRel: (cartellaRelOf && cartellaRelOf.get(imgFiles[i])) || '',
                });
            }

            // ITALIANO: le anteprime si annotano qui, nel momento in cui entrano nel progetto: un
            //           Reset premuto durante l'import non deve liberare quelle che stanno arrivando.
            // ENGLISH: thumbnails are recorded here, the moment they enter the project: a Reset pressed
            //          during the import must not release the ones on their way in.
            // ITALIANO: Reset o Chiudi progetto premuti mentre si generavano le miniature: le foto non
            //           entrano nel progetto nuovo. Prima ci finivano, con la trigger del progetto nuovo
            //           e la cartella di quello chiuso, e un Salva scriveva quella trigger nei .txt della
            //           cartella chiusa. Le miniature si liberano; il finally spegne la striscia.
            // ENGLISH: Reset or Close project pressed while the thumbnails were being made: the photos
            //          do not enter the new project. They used to, with the new project's trigger and the
            //          closed one's folder, and a Save wrote that trigger into the closed folder's .txt
            //          files. The thumbnails are released; the finally switches the strip off.
            if (progetto !== progettoGenRef.current) {
                newImages.forEach(img => { if (img.thumb) URL.revokeObjectURL(img.thumb); });
                console.warn('[Import] Progetto chiuso o azzerato durante l\'import: foto non aggiunte / project closed or reset during the import: photos not added.');
                return;
            }
            newImages.forEach(img => { if (img.thumb) anteprimeProgettoRef.current.add(img.thumb); });
            // ITALIANO: le voci del backup delle foto di questa cartella gia' aperte in un altro lotto (vedi
            //           aperteImpronta) tornano su quelle foto, con la regola di tagDaRipristinare, solo se la
            //           foto aperta non ha modifiche sue (i suoi tag sono quelli del .txt piu' le trigger) e il
            //           .txt non e' cambiato dopo il backup. Prima il riepilogo le annunciava, non tornavano, e
            //           alla riscrittura del backup sparivano per sempre. Nello stesso passo dell'import.
            // ENGLISH: the backup entries of this folder's photos already open in another batch (see
            //          aperteImpronta) go back on those photos, with tagDaRipristinare's rule, only when the
            //          open photo has no edits of its own (its tags are the .txt's plus the triggers) and the
            //          .txt has not changed since the backup. The summary used to announce them, they did not
            //          come back, and they vanished for good when the backup was rewritten. In the same step as
            //          the import.
            const daRimettere = new Map<string, { prima: string[]; tags: string[]; da: string }>();
            if (backupMap && leggiAperte && aperteRecupero.length > 0) {
                const chiaveDellId = new Map(aperteRecupero.filter(v => v.id).map(v => [v.id, v.chiave]));
                for (const img of leggiAperte()) {
                    const chiave = chiaveDellId.get(String(img.id));
                    if (!chiave || !Object.prototype.hasOwnProperty.call(backupMap, chiave)) continue;
                    // ITALIANO: la stessa regola del conteggio in confermaImport (vedi ripresiSuFotoAperta).
                    // ENGLISH: the same rule as the count in confermaImport (see ripresiSuFotoAperta).
                    const ripresi = ripresiSuFotoAperta(backupMap[chiave], img, triggerAttive);
                    if (ripresi) daRimettere.set(String(img.id), { prima: img.tags, tags: ripresi, da: String(backupMap[chiave].da || '') });
                }
                restoredCount += daRimettere.size;
            }
            // ITALIANO: le foto entrano: le sorgenti e le voci del backup decise da questo import escono con la prossima
            //           scrittura, la stessa che mette quelle nuove (vedi sorgentiDaTenere). Prima di qui no: un crollo
            //           durante le miniature, o un import scartato, perderebbe le modifiche.
            // ENGLISH: the photos are coming in: the backup's sources and entries this import decided leave with the next
            //          write, the same one that puts the new ones (see sorgentiDaTenere). Not before: a crash during the
            //          thumbnails, or a dropped import, would lose the edits.
            for (const x of decise) lottiSessioneRef.current.add(x);
            // ITALIANO: le voci in sospeso le porta la foto, in ogni passo: con un Ctrl+Z che la toglie dal cestino la modifica si
            //           perdeva di nuovo. La copia porta il segno dei tag delle trigger (portaSegno).
            // ENGLISH: the photo carries its pending entry, in every step: with a Ctrl+Z taking it out of the trash the edit was
            //          lost again. The copy carries the trigger-tag mark (portaSegno).
            const copie = new Map<any, any>();
            const conSospesa = (img: any) => {
                if (!sospese.has(String(img.id))) return img;
                if (!copie.has(img)) copie.set(img, portaSegno(img, { ...img, voceSospesa: sospese.get(String(img.id)) }, tagDelleTriggerRef.current));
                return copie.get(img);
            };
            if (sospese.size > 0) setHistory(prev => prev.map(passo => (passo.some(img => sospese.has(String(img.id))) ? passo.map(conSospesa) : passo)));
            setImages(prev => {
                const combined = [...(daRimettere.size > 0
                    ? prev.map(p => { const r = daRimettere.get(String(p.id)); return r && p.tags === r.prima ? { ...p, tags: r.tags, ...(r.da ? { origineCopia: r.da } : {}) } : p; })
                    : prev).map(conSospesa), ...newImages];
                return combined.sort((a, b) => a.file.name.localeCompare(b.file.name));
            });
            soundManager.chime();
            // ITALIANO: un .txt accorciato perche' fuori misura va detto: al primo salvataggio la parte
            //           tagliata sparirebbe dal disco. L'avviso prende il posto del messaggio di import
            //           (a schermo ne resta uno solo): le foto caricate si vedono comunque. Le foto
            //           recuperate dal backup e i .txt saltati si dicono con frasi intere (avvisoImport).
            // ENGLISH: a .txt shortened for being over the caps must be reported: the first save would
            //          drop the cut part from disk. The warning takes the import message's place (only
            //          one stays on screen): the loaded photos show anyway. Photos recovered from the
            //          backup and skipped .txt files are told in whole sentences (avvisoImport).
            // ITALIANO: `annunciate` = le foto che il riepilogo ha promesso di recuperare: se ne tornano meno, l'avviso lo dice.
            // ENGLISH: `annunciate` = the photos the summary promised to recover: if fewer come back, the notice says so.
            const avviso = avvisoImport(t, { caricate: newImages.length, ripristinate: restoredCount, saltati: skippedTxtCount, accorciati: accorciati.size, nomiSaltati, giaAperte, annunciate });
            showNotification(avviso.testo, avviso.tipo);
        } catch (error: any) {
            console.error('[Import] Failed', error);
            showNotification(`${t.aiError || 'Error'}: ${String(error?.message || error || '').slice(0, 150)}`, 'error');
        } finally {
            // ITALIANO: Comunque vada, l'UI di import non deve restare bloccata
            //           (si spegne con l'ULTIMO import in corso, vedi importAttiviRef).
            // ENGLISH: No matter what, the import UI must never stay stuck
            //          (it goes off with the LAST running import, see importAttiviRef).
            importAttiviRef.current = Math.max(0, importAttiviRef.current - 1);
            setIsImporting(importAttiviRef.current > 0);
            if (folderInputRef.current) folderInputRef.current.value = '';
        }
    };

    const calculateImportSummary = (imgFiles: any[], txtFiles: any[], handle: any = null, folderOf: Map<any, any> | null = null, relPathOf: Map<any, string> | null = null, pathOf: Map<any, string> | null = null, cartellaRelOf: Map<any, string> | null = null, svuotamentiAllInizio: number | null = null, salvatiAllInizio: number | null = null): boolean => {
        // ITALIANO: il programma sta togliendo dalla cartella le foto del cestino ("Svuota Cestino", la X su una
        //           foto, la cancellazione definitiva): escono dal progetto solo alla fine, quindi un riepilogo
        //           fatto adesso conterrebbe foto che, premuto "Importa" dopo, entrerebbero come nuove senza il
        //           loro file. Le aperture lo controllano gia' prima di partire: qui si ferma la scansione
        //           cominciata prima dello svuotamento. Restituisce false se il riepilogo non si apre.
        // ENGLISH: the program is removing the trash's photos from their folder ("Empty Trash", the X on a photo,
        //          the permanent delete): they leave the project only at the end, so a summary made now would
        //          hold photos that, pressing "Import" later, would come in as new ones without their file. The
        //          openings already check this before starting: here the scan begun before the emptying is
        //          stopped. Returns false when the summary does not open.
        if (svuotamentoInCorsoRef.current) { showNotification(t.openWhileEmptying, 'info'); return false; }
        // ITALIANO: lo stesso mentre "Annulla lo svuotamento" rimette i file: prima le immagini e poi i .txt. A progetto
        //           chiuso le foto tornate non contano come gia' aperte (vedi confermaImport): il riepilogo le dava senza
        //           testo, e finito l'annullamento "Importa" le faceva entrare senza tag, come gia' salvate.
        // ENGLISH: the same while "Undo the emptying" puts the files back: the images first and then the .txt files. With
        //          the project closed the photos back do not count as already open (see confermaImport): the summary gave
        //          them as without text, and once the undo was over "Import" brought them in untagged, as already saved.
        if (ripristinoInCorsoRef.current) { showNotification(t.undoEmptyWorking, 'info'); return false; }
        // ITALIANO: lo stesso se uno dei due e' cominciato e FINITO durante la lettura (vedi svuotamentiRef):
        //           `svuotamentiAllInizio` = il conto quando chi chiama ha cominciato a leggere (null = nessuna attesa).
        // ENGLISH: the same when either of them began and ENDED during the read (see svuotamentiRef):
        //          `svuotamentiAllInizio` = the count when the caller started reading (null = no wait).
        if (svuotamentiAllInizio !== null && svuotamentiRef.current !== svuotamentiAllInizio) { showNotification(t.openTrashChanged, 'info'); return false; }
        // ITALIANO: e mentre «Salva Modifiche» scrive i .txt, o se ha finito durante la lettura (vedi salvaTxtRef).
        // ENGLISH: and while "Save Changes" is writing the .txt files, or if it ended during the read (see salvaTxtRef).
        if (salvaTxtRef.current.attivo) { showNotification(t.openWhileSaving, 'info'); return false; }
        if (salvatiAllInizio !== null && salvaTxtRef.current.finiti !== salvatiAllInizio) { showNotification(t.openSaveFinished, 'info'); return false; }
        // ITALIANO: stesso abbinamento cartella+nome del vero import, cosi' il conteggio
        //           "con testo / senza testo" e' esatto anche con nomi ripetuti tra sottocartelle.
        // ENGLISH: same folder+name pairing as the real import, so the "with text / without text"
        //          count is accurate even with names repeated across subfolders.
        const keyOf = makeFolderKeyer(folderOf);
        const txtKeys = new Set(txtFiles.map(keyOf));
        let withText = 0;
        let withoutText = 0;

        imgFiles.forEach(f => {
            if (txtKeys.has(keyOf(f))) {
                withText++;
            } else {
                withoutText++;
            }
        });

        // ITALIANO: il backup anti-crash si applicava senza chiedere: ora il riepilogo dice prima se c'e'
        //           qualcosa da recuperare per questa cartella (quante foto, di quando), con una casella
        //           spuntata di serie. Stessa impronta che usa l'import (backupDellImport).
        // ENGLISH: the crash backup was applied without asking: the summary now says first whether there is
        //          something to recover for this folder (how many photos, from when), with a checkbox ticked
        //          by default. Same fingerprint the import uses (backupDellImport).
        let recupero: { n: number; ts: number | null } | null = null;
        // ITALIANO: con le chiavi di backup di queste foto: foto sciolte con gli stessi nomi prese da un'altra
        //           cartella hanno la stessa impronta, ma le loro modifiche non sono queste.
        // ENGLISH: with these photos' backup keys: loose photos with the same names from another folder
        //          share the fingerprint, but their edits are not these.
        // ITALIANO: e non il backup VIVO di questa sessione (la sorgente scritta da un lotto ancora in memoria), con
        //           la stessa regola di confermaImport: riaprendo una cartella gia' aperta con modifiche non salvate
        //           il riepilogo proponeva di recuperarle e diceva che senza la spunta venivano scartate, ma
        //           «Importa» non faceva niente in nessuno dei due casi.
        // ENGLISH: and not THIS session's LIVE backup (the source written by a batch still in memory), with the same
        //          rule as confermaImport: reopening an already open folder with unsaved edits, the summary offered
        //          to recover them and said that unticked they were discarded, but "Import" did nothing either way.
        try {
            const chiaveDi = makeBackupKeyer(folderOf, relPathOf), fogliaDi = makeBackupKeyer(folderOf, null);
            const lottiInMemoria = new Set(imagesRef.current.map((img: any) => String(img.lottoImport || '')).filter(Boolean));
            // ITALIANO: senza contare le foto che stanno nel cestino del programma: la loro modifica resta nella copia, ma non puo'
            //           tornare finche' sono li' (vedi voceInSospeso). Prima ogni riapertura la annunciava, e «Importa» non faceva
            //           niente. Senza percorsi su disco (cartelle di rete) si conta come prima.
            // ENGLISH: without counting the photos sitting in the program's trash: their edit stays in the backup, but cannot come
            //          back while they are there (see voceInSospeso). Every reopening used to announce it, and "Import" did
            //          nothing. With no paths on disk (network folders) they are counted as before.
            const cestinate = imagesRef.current.filter((img: any) => img.isTrashed);
            const percorsi = new Set(cestinate.map((img: any) => percorsiSuDisco(img).imgPath.toLowerCase()).filter(Boolean));
            const daContare = percorsi.size === 0 ? imgFiles
                : imgFiles.filter(f => !percorsi.has(String((pathOf && pathOf.get(f)) || percorsiSuDisco({ file: f }).imgPath || '').toLowerCase()));
            recupero = recuperoDellImport(localStorage.getItem('tagBackup'), handle, imgFiles, daContare.flatMap((f: any) => [chiaveDi(f), fogliaDi(f)]), lottiInMemoria);
        } catch (_) { recupero = null; }

        setImportSummary({
            isOpen: true,
            summary: {
                imagesCount: imgFiles.length,
                textFilesCount: txtFiles.length,
                imagesWithText: withText,
                imagesWithoutText: withoutText,
                recupero
            },
            pendingData: { imgFiles, txtFiles, handle, folderOf, relPathOf, pathOf, cartellaRelOf }
        });
        return true;
    };

    // ITALIANO: legge la cartella che l'utente ha dato al programma, scelta con «Carica Cartella» o
    //           trascinata sulla finestra (apriCartellaTrascinata), e apre il riepilogo
    //           dell'importazione. La finestra di registrazione del processo principale
    //           (beginFolderPick) e' gia' aperta da chi chiama, e si chiude qui con
    //           takePickedFolderPath. Un errore di lettura sale a chi chiama, che lo dice all'utente.
    //           `trascinata`: una cartella che sta in quella temporanea non si importa (vedi handleDroppedFiles).
    //           Un programma di archiviazione ne consegna una intera e poi la cancella, con i .txt salvati li'.
    //           Con «Carica Cartella» si apre: l'ha scelta l'utente.
    // ENGLISH: reads the folder the user gave the app, picked with "Load Folder" or dropped on the
    //          window (apriCartellaTrascinata), and opens the import summary. The main process's
    //          recording window (beginFolderPick) is already open from the caller, and is closed
    //          here with takePickedFolderPath. A read error goes up to the caller, which tells the user.
    //          `trascinata` (dropped): a folder inside the temporary one is not imported (see handleDroppedFiles).
    //          An archive program hands over a whole one and then deletes it, with the .txt files saved there.
    //          With "Load Folder" it opens: the user picked it.
    const importaCartellaScelta = async (handle: any, api: any, trascinata = false) => {
        const svuotamentiAllInizio = svuotamentiRef.current;
        const salvatiAllInizio = salvaTxtRef.current.finiti;
        // ITALIANO: immagini e .txt con la sottocartella di ciascuno; le voci illeggibili si
        //           saltano e si contano (vedi scanDirectoryHandle).
        // ENGLISH: images and .txt files with the subfolder of each; unreadable entries are
        //          skipped and counted (see scanDirectoryHandle).
        const { imgFiles, txtFiles, folderOf, relPathOf, skipped } = await scanDirectoryHandle(handle);

        if (imgFiles.length === 0) {
            // ITALIANO: niente immagini: la finestra di registrazione si chiude anche qui (prima
            //           restava aperta fino alla scelta dopo).
            // ENGLISH: no images: the recording window is closed here too (it used to stay open
            //          until the next pick).
            try { await api?.takePickedFolderPath?.([]); } catch (_) { /* ignore */ }
            // ITALIANO: se nessuna immagine e' arrivata e qualcosa non si e' letto, si dice anche
            //           quello: le immagini potevano stare proprio nelle voci saltate.
            // ENGLISH: if no image arrived and something could not be read, that is said too:
            //          the images may have been in the very entries that were skipped.
            const saltate = skipped > 0 ? ' ' + t.folderEntriesSkipped.replace('{n}', String(skipped)) : '';
            showNotification(t.noImagesTitle + saltate, "info");
            return;
        }

        // ITALIANO: il percorso della cartella si ritira DOPO la scansione, non prima:
        //           riaprendo una cartella gia' usata Electron non chiede piu' il permesso
        //           (ce l'ha in memoria) e il percorso arriva solo con i "controlli", che
        //           scattano mentre si leggono i file. Misurato il 17 agosto 2026.
        //           Da qui compongo il percorso di ogni foto: cartella scelta + la parte di
        //           sottocartella che ho gia' costruito scendendo (relPathOf), meno il nome
        //           della radice, che nel percorso c'e' gia'.
        //           Se resta vuoto (cartella di rete, o fuori da Electron) non cambia niente:
        //           il programma si comporta esattamente come prima.
        // ENGLISH: the folder path is collected AFTER the scan, not before: re-opening a
        //          folder already used raises no permission request (the grant is cached) and
        //          the path only arrives with the "checks", which fire while the files are
        //          read. Measured 2026-08-17. From it I compose each photo's path: the picked
        //          folder plus the subfolder part already built while descending (relPathOf),
        //          minus the root's own name, which the path already carries.
        //          If it stays empty (network folder, or outside Electron) nothing changes:
        //          the app behaves exactly as before.
        //           NON basta chiedere "che percorso hai visto": in quella finestra arrivano
        //           anche cartelle che non c'entrano — al rientro del fuoco, quando il
        //           selettore si chiude, la pagina rilegge la foto selezionata di una cartella
        //           aperta prima, e anche quel percorso viene visto. Quindi mando le PROVE di
        //           cosa ho appena letto (nome, sottocartella, dimensione, data di modifica di
        //           qualche file) e il processo principale risponde solo se una cartella
        //           contiene DAVVERO quei file. Il nome della cartella non decide niente: qui
        //           si chiamano quasi tutte "dataset" o "img".
        // ENGLISH: asking "which path did you see" is NOT enough: unrelated folders land in
        //          that window too - on focus, as the picker closes, the page re-reads the
        //          selected photo of a previously opened folder, and that path is seen as
        //          well. So I send PROOF of what I just read (name, subfolder, size and
        //          modification time of a few files) and the main process answers only if a
        //          folder really holds those files. The folder's name decides nothing: around
        //          here they are nearly all called "dataset" or "img".
        const proveLettura = imgFiles.slice(0, 5).map(f => ({
            rel: (relPathOf.get(f) || '').split('/').slice(1).join('/'),
            name: f.name,
            size: f.size,
            mtime: f.lastModified,
        }));
        let rootPath = '';
        try { rootPath = (await api?.takePickedFolderPath?.(proveLettura)) || ''; } catch (_) { rootPath = ''; }
        const pathOf = new Map<any, string>();
        if (rootPath) {
            const sep = rootPath.includes('\\') ? '\\' : '/';
            // ITALIANO: la radice di un disco arriva con la barra finale ("D:\"): senza toglierla
            //           usciva "D:\\a.png", che il Cestino di Windows rifiuta.
            // ENGLISH: a drive root arrives with the trailing separator ("D:\"): without removing
            //          it the result was "D:\\a.png", which the Windows Recycle Bin refuses.
            const base = rootPath.replace(/[\\/]+$/, '');
            for (const f of [...imgFiles, ...txtFiles]) {
                const rel = relPathOf.get(f) || '';
                const sub = rel.split('/').slice(1).join(sep);
                pathOf.set(f, (sub ? base + sep + sub : base) + sep + f.name);
            }
        }
        if (trascinata && pathOf.size > 0 && typeof api?.isInTempFolder === 'function') {
            let temporanea = false;
            try { temporanea = (await api.isInTempFolder(imgFiles.map(f => pathOf.get(f)))) === true; } catch (_) { /* come prima / as before */ }
            if (temporanea) { showNotification(t.dropFromTemp, 'error'); return; }
        }

        // ITALIANO: la sottocartella di ogni foto senza il nome della radice ("" alla radice):
        //           l'esportazione la rimette nell'archivio (vedi exportAllAsZip).
        // ENGLISH: each photo's subfolder without the root's name ("" at the root): the
        //          export puts it back in the archive (see exportAllAsZip).
        const cartellaRelOf = new Map<any, string>();
        for (const f of imgFiles) cartellaRelOf.set(f, (relPathOf.get(f) || '').split('/').slice(1).join('/'));
        const aperto = calculateImportSummary(imgFiles, txtFiles, handle, folderOf, relPathOf, pathOf, cartellaRelOf, svuotamentiAllInizio, salvatiAllInizio);
        if (skipped > 0 && aperto !== false) showNotification(t.folderEntriesSkipped.replace('{n}', String(skipped)), 'info');
    };

    const handleLoadFolderClick = async () => {
        // ITALIANO: con il riepilogo di un'importazione gia' aperto (Invio o Tab sul pulsante sotto il velo) la
        //           seconda scelta ne prendeva il posto, senza dirlo. Niente avviso: il riepilogo e' gia' davanti.
        // ENGLISH: with an import's summary already open (Enter or Tab on the button under the overlay) the
        //          second choice took its place, without saying so. No notice: the summary is already in front.
        if (importSummaryRef.current.isOpen) return;
        // ITALIANO: non mentre si svuota il cestino, si annulla lo svuotamento o si salvano i tag (vedi calculateImportSummary).
        // ENGLISH: not while the trash is being emptied, the emptying undone or the tags saved (see calculateImportSummary).
        if (svuotamentoInCorsoRef.current) { showNotification(t.openWhileEmptying, 'info'); return; }
        if (ripristinoInCorsoRef.current) { showNotification(t.undoEmptyWorking, 'info'); return; }
        if (salvaTxtRef.current.attivo) { showNotification(t.openWhileSaving, 'info'); return; }
        if ('showDirectoryPicker' in window) {
            // ITALIANO: avviso il processo principale che sta per essere scelta una cartella: da
            //           questo momento e' l'unico a poter registrare il percorso che Electron gli
            //           passa. La pagina non lo conosce e non lo manda mai.
            // ENGLISH: tell the main process a folder pick is starting: from now on it is the only
            //          one allowed to record the path Electron hands it. The page never knows the
            //          path and never sends one.
            // ITALIANO: non mentre un'altra cartella si sta aprendo: beginFolderPick azzerava la sua
            //           registrazione, e una delle due entrava senza percorso vero (niente Cestino di
            //           Windows per le sue foto). Durante la lettura non si vede niente: lo si dice.
            // ENGLISH: not while another folder is being opened: beginFolderPick reset its recording,
            //          and one of the two came in without a real path (no Windows Recycle Bin for its
            //          photos). Nothing shows during the read: the user is told.
            if (aperturaCartellaRef.current) { showNotification(t.folderOpenBusy, 'info'); return; }
            aperturaCartellaRef.current = true;
            const api = (window as any).electronAPI;
            try { await api?.beginFolderPick?.(); } catch (_) { /* fuori da Electron non esiste */ }
            // ITALIANO: diventa vero appena il selettore ha dato la cartella: da li' in poi un errore
            //           e' della LETTURA, non del selettore, e il ripiego (il campo nascosto, cioe' un
            //           secondo selettore) non c'entra: si dice all'utente che la cartella non si legge.
            // ENGLISH: becomes true as soon as the picker has returned the folder: from then on an
            //          error belongs to the READ, not to the picker, and the fallback (the hidden input,
            //          i.e. a second picker) does not apply: the user is told the folder cannot be read.
            let cartellaScelta = false;
            try {
                // ITALIANO: l'id fa ricordare al sistema l'ULTIMA cartella usata: la volta dopo
                //           il selettore si riapre lì. startIn come riserva al primo utilizzo.
                // ENGLISH: the id makes the system remember the LAST used folder: next time the
                //          picker reopens there. startIn as a fallback on first use.
                const handle = await (window as any).showDirectoryPicker({ mode: 'readwrite', id: 'itm-project', startIn: 'pictures' });
                cartellaScelta = true;
                await importaCartellaScelta(handle, api);

            } catch (err: any) {
                // ITALIANO: scelta annullata o fallita: chiudo comunque la finestra di registrazione
                //           del processo principale (elenco vuoto = non chiedo niente, azzera e basta),
                //           altrimenti resterebbe aperta a raccogliere cartelle per tutta la sessione.
                // ENGLISH: pick aborted or failed: close the main process's recording window anyway
                //          (empty list = ask for nothing, just reset), otherwise it would stay open
                //          collecting folders for the rest of the session.
                try { await api?.takePickedFolderPath?.([]); } catch (_) { /* ignore */ }
                if (cartellaScelta) {
                    console.error('[Import] Cartella scelta non leggibile / picked folder unreadable:', err);
                    showNotification(t.folderReadError, 'error');
                } else if (err.name !== 'AbortError') {
                    console.warn("Accesso diretto alla cartella bloccato (SecurityError nell'iframe). Uso il fallback standard.", err);
                    if (folderInputRef.current) folderInputRef.current.click();
                }
            } finally {
                aperturaCartellaRef.current = false;
            }
        } else {
            if (folderInputRef.current) folderInputRef.current.click();
        }
    };

    const handleFolderUploadFallback = async (e: any) => {
        // ITALIANO: come "Carica Cartella"; il campo si libera, o la stessa scelta non ripartirebbe.
        // ENGLISH: as "Load Folder"; the field is cleared, or the same choice would not fire again.
        if (svuotamentoInCorsoRef.current || ripristinoInCorsoRef.current || salvaTxtRef.current.attivo) {
            showNotification(svuotamentoInCorsoRef.current ? t.openWhileEmptying : ripristinoInCorsoRef.current ? t.undoEmptyWorking : t.openWhileSaving, 'info');
            if (folderInputRef.current) folderInputRef.current.value = '';
            return;
        }
        // ITALIANO: senza i file nascosti del Mac (__MACOSX, "._nome"), come "Carica cartella".
        // ENGLISH: without the Mac hidden files (__MACOSX, "._name"), as in "Load folder".
        const files = Array.from(e.target.files as FileList).filter((f: any) => !fileDiMac(f.name, f.webkitRelativePath));
        const imgFiles = files.filter(f => eFileImmagine(f));
        const txtFiles = files.filter(f => f.name.toLowerCase().endsWith('.txt'));
        // ITALIANO: una cartella senza immagini va detta, come nelle altre strade, e il campo va
        //           liberato: altrimenti riscegliendo la stessa cartella il browser non avvisa piu'.
        // ENGLISH: a folder with no images must be reported, as on the other roads, and the input
        //          freed: otherwise picking the same folder again no longer fires at all.
        if (imgFiles.length === 0) {
            showNotification(t.noImagesTitle, 'info');
            if (folderInputRef.current) folderInputRef.current.value = '';
            return;
        }

        // ITALIANO: Anche nel fallback (input webkitdirectory) ricostruisco la sottocartella di
        //           ogni file dal suo percorso relativo, cosi' due foto con lo stesso nome in
        //           cartelle diverse non si scambiano i tag. Qui la cartella e' una STRINGA:
        //           serve solo per l'abbinamento, non come destinazione di salvataggio.
        // ENGLISH: In the fallback (webkitdirectory input) too, I rebuild each file's subfolder
        //          from its relative path, so two same-named photos in different folders do not
        //          swap tags. Here the folder is a STRING: used only for pairing, never as a
        //          save target.
        const dirOfRelPath = (f: any): string => {
            const rel: string = f.webkitRelativePath || '';
            const cut = Math.max(rel.lastIndexOf('/'), rel.lastIndexOf('\\'));
            return cut > 0 ? rel.slice(0, cut) : '';
        };
        const folderOf = new Map<any, any>();
        [...imgFiles, ...txtFiles].forEach(f => folderOf.set(f, dirOfRelPath(f)));
        // ITALIANO: come in "Carica cartella": la sottocartella senza il nome della radice.
        // ENGLISH: as in "Load folder": the subfolder without the root's name.
        const cartellaRelOf = new Map<any, string>();
        imgFiles.forEach(f => cartellaRelOf.set(f, dirOfRelPath(f).split(/[\\/]/).slice(1).join('/')));

        calculateImportSummary(imgFiles, txtFiles, null, folderOf, null, null, cartellaRelOf);
    };

    // ITALIANO: Carica SINGOLE immagini (una o piu'), non l'intera cartella. Nel selettore si
    //           scelgono SOLO immagini: i file di testo non compaiono. Se accanto a una foto
    //           c'e' un .txt con lo stesso nome, viene importato e abbinato in automatico;
    //           se non c'e' (es. prima volta) l'immagine si carica senza tag. Senza una
    //           cartella collegata, il salvataggio avviene come download del .txt.
    // ENGLISH: Load INDIVIDUAL images (one or more), not the whole folder. The picker shows
    //          ONLY images: text files do not appear. If a .txt with the same name sits next
    //          to a photo it is imported and paired automatically; if there is none (e.g.
    //          first time) the image loads without tags. With no folder attached, saving
    //          happens as a .txt download.
    const imagesInputRef = useRef<HTMLInputElement>(null);
    // ITALIANO: Cerca, per ogni immagine scelta, il file di testo con lo STESSO nome che sta
    //           accanto ad essa sul disco (foto.jpg -> foto.txt) e lo trasforma in un file
    //           leggibile dall'import. Se non c'e' (o siamo nel browser, senza Electron)
    //           torna una lista vuota: le immagini si caricano semplicemente senza tag.
    // ENGLISH: For each picked image, look for the same-named text file sitting next to it on
    //          disk (photo.jpg -> photo.txt) and turn it into a file the import can read. If
    //          missing (or we are in the browser, without Electron) it returns an empty list:
    //          the images simply load without tags.
    const loadSidecarTxtFiles = async (imgFiles: any[]): Promise<{ txtFiles: any[]; folderOf: Map<any, any> | null }> => {
        const vuoto = { txtFiles: [], folderOf: null };
        const api = (window as any).electronAPI;
        if (!api || typeof api.getPathForFile !== 'function' || typeof api.readSidecarTags !== 'function') return vuoto;
        try {
            // ITALIANO: la cartella di ogni file (immagine o .txt) e' una STRINGA, ricavata dal
            //           percorso reale. Serve SOLO per abbinare testo e immagine giusti: due foto
            //           con lo stesso nome in cartelle diverse restano separate. Non e' un handle,
            //           quindi non diventa mai destinazione di salvataggio (asDirHandle la scarta).
            //           Foto e .txt passano per la stessa regola (cartellaImmagine / cartellaTesto):
            //           alla radice di un'unita' le due forme erano diverse ("E:" contro "E:\").
            // ENGLISH: each file's folder (image or .txt) is a STRING, taken from the real path.
            //          Used ONLY to pair the right text with the right image: two same-named photos
            //          in different folders stay separate. It is not a handle, so it never becomes a
            //          save target (asDirHandle rejects it).
            //          Photo and .txt go through the same rule (cartellaImmagine / cartellaTesto): at
            //          a drive root the two forms used to differ ("E:" against "E:\").
            const folderOf = new Map<any, any>();
            const paths: string[] = [];
            for (const f of imgFiles) {
                const p = api.getPathForFile(f);
                if (p) { paths.push(p); folderOf.set(f, cartellaImmagine(p)); }
            }
            if (paths.length === 0) return vuoto;
            const sidecars = await api.readSidecarTags(paths);
            const txtFiles = (sidecars || []).map((s: any) => {
                // ITALIANO: un .txt che il processo principale non ha letto diventa un file illeggibile:
                //           l'import lo conta fra i saltati (vedi fileDaSidecar).
                // ENGLISH: a .txt the main process did not read becomes an unreadable file: the import
                //          counts it among the skipped ones (see fileDaSidecar).
                const file = fileDaSidecar(s);
                folderOf.set(file, typeof s.dir === 'string' ? cartellaTesto(s.dir) : '');
                return file;
            });
            return { txtFiles, folderOf };
        } catch (err) {
            console.warn('[Import] Tag .txt abbinati non leggibili, carico solo le immagini:', err);
            return vuoto;
        }
    };

    // ITALIANO: il pulsante "Carica Immagini": non mentre una cartella o altre foto si stanno aprendo. Il loro
    //           riepilogo si apriva dietro il selettore, e quello delle foto scelte ne prendeva il posto.
    // ENGLISH: the "Load Images" button: not while a folder or other photos are being opened. Their summary
    //          opened behind the picker, and the one of the picked photos took its place.
    const handleLoadImagesClick = () => {
        // ITALIANO: come "Carica Cartella": non con un riepilogo gia' aperto.
        // ENGLISH: as "Load Folder": not with a summary already open.
        if (importSummaryRef.current.isOpen) return;
        if (aperturaCartellaRef.current) { showNotification(t.folderOpenBusy, 'info'); return; }
        imagesInputRef.current?.click();
    };
    const handleImagesUpload = async (e: any) => {
        // ITALIANO: senza i file nascosti del Mac ("._nome"), come "Carica cartella".
        // ENGLISH: without the Mac hidden files ("._name"), as in "Load folder".
        const files = Array.from(e.target.files as FileList).filter((f: any) => !fileDiMac(f.name));
        try {
            // ITALIANO: come "Carica Cartella": non mentre si svuota il cestino, si annulla lo svuotamento o si salva.
            // ENGLISH: as "Load Folder": not while the trash is being emptied, the emptying undone or the tags saved.
            if (svuotamentoInCorsoRef.current) { showNotification(t.openWhileEmptying, 'info'); return; }
            if (ripristinoInCorsoRef.current) { showNotification(t.undoEmptyWorking, 'info'); return; }
            if (salvaTxtRef.current.attivo) { showNotification(t.openWhileSaving, 'info'); return; }
            const imgFiles = files.filter(f => eFileImmagine(f));
            if (imgFiles.length === 0) { showNotification(t.noImagesTitle, 'info'); return; }
            // ITALIANO: i .txt non si scelgono a mano: li trovo io accanto alle immagini
            // ENGLISH: .txt files are not picked by hand: I find them next to the images
            const svuotamentiAllInizio = svuotamentiRef.current;
            const salvatiAllInizio = salvaTxtRef.current.finiti;
            // ITALIANO: una apertura alla volta, come le cartelle (vedi aperturaCartellaRef).
            // ENGLISH: one opening at a time, like folders (see aperturaCartellaRef).
            if (aperturaCartellaRef.current) { showNotification(t.folderOpenBusy, 'info'); return; }
            aperturaCartellaRef.current = true;
            const { txtFiles, folderOf } = await loadSidecarTxtFiles(imgFiles).finally(() => { aperturaCartellaRef.current = false; });
            calculateImportSummary(imgFiles, txtFiles, null, folderOf, null, null, null, svuotamentiAllInizio, salvatiAllInizio);
        } finally {
            // ITALIANO: il campo va liberato in ogni caso, anche senza immagini: altrimenti riscegliendo
            //           gli stessi file il browser non avvisa piu'.
            // ENGLISH: the field is cleared in every case, even with no image: otherwise picking the
            //          same files again the browser no longer tells us.
            if (imagesInputRef.current) imagesInputRef.current.value = '';
        }
    };

    // ITALIANO: TRASCINAMENTO (drag & drop) di immagini nell'app. Il .txt gemello viene riconosciuto
    //           da solo: sia se trascinato ASSIEME all'immagine, sia se semplicemente PRESENTE nella
    //           stessa cartella su disco — perche' loadSidecarTxtFiles legge il file con lo stesso
    //           nome accanto a ciascuna immagine (via percorso Electron). Nel browser (senza Electron,
    //           niente accesso al disco) uso i .txt effettivamente trascinati, abbinati per nome.
    //           Una CARTELLA trascinata va invece a apriCartellaTrascinata, qui sotto.
    // ENGLISH: DRAG & DROP of images into the app. The sidecar .txt is recognized automatically:
    //          whether dragged TOGETHER with the image or simply PRESENT in the same folder on disk —
    //          because loadSidecarTxtFiles reads the same-named file next to each image (via the
    //          Electron path). In the browser (no Electron, no disk access) I use the .txt files
    //          actually dropped, paired by name.
    //          A dropped FOLDER goes to apriCartellaTrascinata instead, right below.
    // ITALIANO: CARTELLA TRASCINATA sulla finestra: si apre per la stessa strada di «Carica Cartella»
    //           (importaCartellaScelta), compreso il percorso vero sul disco che serve al Cestino di
    //           Windows: il processo principale lo riceve quando concede il permesso di lettura e
    //           scrittura, come per il selettore. Per questo la finestra di registrazione si apre
    //           PRIMA di chiedere il permesso. Senza permesso di scrittura i .txt non si potrebbero
    //           salvare: allora non si importa niente e si manda l'utente su «Carica Cartella».
    // ENGLISH: FOLDER DROPPED on the window: it opens along the same road as "Load Folder"
    //          (importaCartellaScelta), real disk path included, which the Windows Recycle Bin needs:
    //          the main process receives it when it grants read and write permission, as for the
    //          picker. That is why the recording window opens BEFORE the permission is asked. With no
    //          write permission the .txt files could not be saved: then nothing is imported and the
    //          user is sent to "Load Folder".
    const apriCartellaTrascinata = async (handle: any) => {
        // ITALIANO: come "Carica Cartella": non mentre un'altra cartella si sta aprendo.
        // ENGLISH: as "Load Folder": not while another folder is being opened.
        if (aperturaCartellaRef.current) { showNotification(t.folderOpenBusy, 'info'); return; }
        aperturaCartellaRef.current = true;
        try {
            const api = (window as any).electronAPI;
            try { await api?.beginFolderPick?.(); } catch (_) { /* fuori da Electron non esiste */ }
            let permesso = 'granted';
            try {
                if (typeof handle.requestPermission === 'function') permesso = await handle.requestPermission({ mode: 'readwrite' });
            } catch (_) { permesso = 'denied'; }
            if (permesso !== 'granted') {
                try { await api?.takePickedFolderPath?.([]); } catch (_) { /* ignore */ }
                showNotification(t.dropFolderNoAccess, 'error');
                return;
            }
            try {
                await importaCartellaScelta(handle, api, true);
            } catch (err) {
                try { await api?.takePickedFolderPath?.([]); } catch (_) { /* ignore */ }
                console.error('[Import] Cartella trascinata non leggibile / dropped folder unreadable:', err);
                showNotification(t.folderReadError, 'error');
            }
        } finally {
            aperturaCartellaRef.current = false;
        }
    };

    const handleDroppedFiles = useCallback(async (fileList: FileList, maniglie?: Promise<any>[]) => {
        // ITALIANO: con l'editor dei file di tag (z 320) o la finestra della API key (z 400) aperti il
        //           riepilogo dell'importazione (z 300) si apriva SOTTO: il rilascio sembrava ignorato
        //           e un secondo rilascio sostituiva in silenzio quello in attesa. Si dice di chiudere
        //           prima la finestra (il messaggio sta sopra tutto).
        // ENGLISH: with the Tag file editor (z 320) or the API key dialog (z 400) open the import
        //          summary (z 300) opened UNDER it: the drop looked ignored and a second drop silently
        //          replaced the pending one. The user is told to close that window first (the message
        //          sits above everything).
        // ITALIANO: lo stesso con la spiegazione «?» delle Impostazioni (z 450, anche quella del server
        //           MCP che si apre da sola), con «Salvare prima di chiudere?» (z 500) e con «Sovrascrivere?»
        //           (`sopra`, z 510). Le altre conferme no: stanno alla stessa altezza del riepilogo, che si vede.
        // ENGLISH: the same with the Settings "?" explanation (z 450, also the MCP server one that
        //          opens by itself), with "Save before closing?" (z 500) and with "Overwrite?" (`sopra`, z 510).
        //          Not the other confirms: they sit at the summary's own height, and it shows.
        if (isTagEditorOpen || isApiKeyDialogOpen || aiuto || saveCloseDialog.isOpen || (confirmDialogRef.current.isOpen && confirmDialogRef.current.sopra)) { showNotification(t.dropCloseWindowFirst, 'info'); return; }
        // ITALIANO: come "Carica Cartella": non mentre si svuota il cestino, si annulla lo svuotamento o si salva.
        // ENGLISH: as "Load Folder": not while the trash is being emptied, the emptying undone or the tags saved.
        if (svuotamentoInCorsoRef.current) { showNotification(t.openWhileEmptying, 'info'); return; }
        if (ripristinoInCorsoRef.current) { showNotification(t.undoEmptyWorking, 'info'); return; }
        if (salvaTxtRef.current.attivo) { showNotification(t.openWhileSaving, 'info'); return; }
        const svuotamentiAllInizio = svuotamentiRef.current;
        const salvatiAllInizio = salvaTxtRef.current.finiti;
        // ITALIANO: una cartella trascinata da sola si apre come con «Carica Cartella»; piu' cartelle,
        //           o una cartella insieme ad altri file, non si indovinano: lo si dice.
        // ENGLISH: a folder dropped on its own opens as with "Load Folder"; several folders, or a
        //          folder together with other files, are not guessed at: the user is told.
        const date = await Promise.all((maniglie || []).map(p => Promise.resolve(p).catch(() => null)));
        // ITALIANO: con il riepilogo di un'importazione aperto (il velo si vede anche sopra) il nuovo ne prendeva
        //           il posto: «Importa» faceva entrare solo il secondo gruppo, senza dirlo. Si guarda dopo
        //           l'attesa qui sopra: il riepilogo puo' essersi aperto nel frattempo.
        // ENGLISH: with an import's summary open (the overlay shows above it too) the new one took its place:
        //          "Import" brought in only the second group, without saying so. It is checked after the wait
        //          above: the summary may have opened meanwhile.
        if (importSummaryRef.current.isOpen) { showNotification(t.dropCloseWindowFirst, 'info'); return; }
        const cartelle = date.filter((h: any) => h && h.kind === 'directory');
        if (cartelle.length > 0) {
            if (cartelle.length > 1 || date.length > 1) { showNotification(t.dropOneFolder, 'info'); return; }
            await apriCartellaTrascinata(cartelle[0]);
            return;
        }
        // ITALIANO: senza i file nascosti del Mac ("._nome"), come "Carica cartella".
        // ENGLISH: without the Mac hidden files ("._name"), as in "Load folder".
        const files = Array.from(fileList || []).filter((f: any) => !fileDiMac(f.name));
        const imgFiles = files.filter(f => eFileImmagine(f));
        if (imgFiles.length === 0) {
            // ITALIANO: una maniglia rifiutata nel programma puo' essere una cartella protetta: il processo
            //           principale lo ha gia' detto (folderProtected), o lo dice fra un attimo (l'ordine dei
            //           due messaggi non e' garantito). Con l'avviso arrivato da poco resta il suo messaggio.
            // ENGLISH: a refused handle in the program may be a protected folder: the main process has
            //          already said so (folderProtected), or says it in a moment (the order of the two
            //          messages is not guaranteed). With the notice just arrived its message stays.
            if (date.some((h: any) => !h) && window.electronAPI?.onFolderRestricted) {
                if (Date.now() - cartellaProtettaOraRef.current > 2000) await new Promise(ok => setTimeout(ok, 300));
                if (Date.now() - cartellaProtettaOraRef.current <= 2000) return;
            }
            showNotification(t.dropOnlyImages, 'info'); return;
        }
        const droppedTxt = files.filter(f => f.name.toLowerCase().endsWith('.txt'));
        // ITALIANO: come "Carica Immagini": una apertura alla volta.
        // ENGLISH: as "Load Images": one opening at a time.
        if (aperturaCartellaRef.current) { showNotification(t.folderOpenBusy, 'info'); return; }
        aperturaCartellaRef.current = true;
        // ITALIANO: foto trascinate da uno .zip aperto in Esplora file (o da un programma di archiviazione):
        //           quelle che arrivano sono copie nella cartella temporanea, cancellate alla chiusura. «Salva
        //           Modifiche» scriveva i .txt li' accanto, diceva che era andato bene, e i tag andavano persi.
        //           Ne basta una per fermare tutto il rilascio: meta' gruppo non si importa in silenzio.
        // ENGLISH: photos dragged from a .zip open in File Explorer (or from an archive program): what arrives
        //          are copies in the temporary folder, deleted on closing. "Save Changes" wrote the .txt files
        //          next to them, said it went well, and the tags were lost. One is enough to stop the whole
        //          drop: half a group is not imported silently.
        const inTemporanea = async () => {
            const api = (window as any).electronAPI;
            if (typeof api?.isInTempFolder !== 'function') return false;
            try { return (await api.isInTempFolder(imgFiles.map(f => api.getPathForFile(f)).filter(Boolean))) === true; } catch (_) { return false; }
        };
        const letti = await inTemporanea().then(si => si ? null : loadSidecarTxtFiles(imgFiles)).finally(() => { aperturaCartellaRef.current = false; });
        if (!letti) { showNotification(t.dropFromTemp, 'error'); return; }
        const { txtFiles: diskTxt, folderOf } = letti;
        if (diskTxt.length > 0 && folderOf) {
            // ITALIANO: si decide foto per foto: il .txt accanto alla foto vince (anche vuoto o illeggibile), le
            //           altre prendono quello trascinato con lo stesso nome, abbinato alla LORO cartella. Prima
            //           bastava un solo .txt accanto a una foto e tutti quelli trascinati si ignoravano, con
            //           l'avviso verde. `daAltrove` = quelle foto con il loro percorso: accanto non hanno niente,
            //           quindi sono da salvare (vedi txtDaAltrove); la chiave del backup resta la stessa. Un .txt
            //           trascinato che e' proprio quello accanto a una foto non va alle omonime di altre cartelle.
            // ENGLISH: it is decided photo by photo: the .txt next to the photo wins (even empty or unreadable), the
            //          others take the dropped one with the same name, paired with THEIR folder. A single .txt next
            //          to one photo used to be enough for all the dropped ones to be ignored, with the green
            //          notice. `daAltrove` = those photos with their path: they have nothing next to them, so they
            //          are unsaved (see txtDaAltrove); the backup key stays the same. A dropped .txt that is the
            //          very one next to a photo does not go to its namesakes in other folders.
            const chiaveDi = makeFolderKeyer(folderOf), nomeDi = makeFolderKeyer(null);
            const accanto = new Set(diskTxt.map(chiaveDi));
            const trascinati = new Map<string, any>();
            for (const f of droppedTxt) {
                folderOf.set(f, cartellaImmagine((window as any).electronAPI.getPathForFile(f) || ''));
                if (!accanto.has(chiaveDi(f))) trascinati.set(nomeDi(f), f);
            }
            const txtFiles = [...diskTxt], abbinati = new Set<string>(), usati = new Set<any>(), daAltrove = new Map<any, string>();
            for (const f of imgFiles) {
                const chiave = chiaveDi(f), txt = trascinati.get(nomeDi(f)), cartella = folderOf.get(f) || '';
                if (accanto.has(chiave) || !txt) continue;
                if (cartella) daAltrove.set(f, cartella);
                if (abbinati.has(chiave)) continue;
                abbinati.add(chiave);
                // ITALIANO: ogni File ha una cartella sola: per le foto omonime di altre cartelle serve una copia.
                // ENGLISH: each File has one folder only: namesake photos in other folders need a copy.
                const suo = usati.has(txt) ? new File([txt], txt.name, { type: txt.type, lastModified: txt.lastModified }) : txt;
                usati.add(txt);
                folderOf.set(suo, cartella);
                txtFiles.push(suo);
            }
            calculateImportSummary(imgFiles, txtFiles, null, folderOf, daAltrove.size > 0 ? daAltrove : null, null, null, svuotamentiAllInizio, salvatiAllInizio);
        } else {
            // ITALIANO: niente sidecar dal disco (browser o nessun .txt accanto): uso quelli trascinati.
            //           I .txt trascinati si abbinano per nome (folderOf resta null), ma la chiave del
            //           backup anti-crash porta comunque il percorso vero della foto quando Electron lo
            //           conosce: col solo nome due serie senza tag con gli stessi nomi si scambiavano le
            //           modifiche, e ritrascinando le stesse foto dopo un salvataggio le chiavi non
            //           combaciavano piu'. E' la stessa chiave del ramo qui sopra.
            // ENGLISH: no disk sidecars (browser or no adjacent .txt): use the dropped ones.
            //          The dropped .txt files pair by name (folderOf stays null), but the crash-backup
            //          key still carries the photo's real path when Electron knows it: with the bare
            //          name two untagged sets with the same names swapped their edits, and dropping the
            //          same photos again after a save no longer matched the keys. It is the same key as
            //          in the branch above.
            const chiavePercorso = new Map<any, string>();
            if (folderOf) for (const f of imgFiles) { const d = folderOf.get(f); if (typeof d === 'string' && d) chiavePercorso.set(f, d); }
            calculateImportSummary(imgFiles, droppedTxt, null, null, chiavePercorso.size > 0 ? chiavePercorso : null, null, null, svuotamentiAllInizio, salvatiAllInizio);
        }
    }, [t, isTagEditorOpen, isApiKeyDialogOpen, aiuto, saveCloseDialog.isOpen]);
    // ITALIANO: riferimento SEMPRE aggiornato al gestore, cosi' i listener globali (sotto) restano
    //           registrati una volta sola ma chiamano sempre la versione corrente.
    // ENGLISH: an always-current ref to the handler, so the global listeners (below) subscribe once
    //          but always call the latest version.
    const dropHandlerRef = useRef(handleDroppedFiles);
    dropHandlerRef.current = handleDroppedFiles;

    // ITALIANO: gestione GLOBALE del trascinamento file. I due preventDefault sono FONDAMENTALI:
    //           senza di essi il rilascio di un file farebbe "navigare" la finestra al file (in
    //           passato questo rompeva l'app). Fa eccezione il rilascio senza file su una casella di
    //           testo: li' il testo lo inserisce il browser. Il contatore dragDepth evita che passare sopra un
    //           elemento figlio spenga l'area di rilascio. Rilasciando, importo i file trascinati.
    // ENGLISH: GLOBAL drag & drop handling. The two preventDefault calls are ESSENTIAL: without them
    //          dropping a file would make the window "navigate" to it (this used to break the app).
    //          The exception is a drop with no files on a text box: there the browser inserts the text.
    //          The dragDepth counter prevents moving over a child element from turning the overlay
    //          off. On drop, I import the dropped files.
    useEffect(() => {
        let dragDepth = 0;
        const hasFiles = (e: DragEvent) => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
        const onDragEnter = (e: DragEvent) => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth++; setIsDragging(true); };
        const onDragOver = (e: DragEvent) => { if (!hasFiles(e)) return; e.preventDefault(); };
        const onDragLeave = (e: DragEvent) => { if (!hasFiles(e)) return; dragDepth = Math.max(0, dragDepth - 1); if (dragDepth === 0) setIsDragging(false); };
        // ITALIANO: trascinamento annullato con Esc: il browser non manda sempre l'ultimo dragleave e il
        //           velo restava a schermo. Durante un trascinamento non arrivano eventi del mouse: il
        //           primo movimento (o clic) dopo vuol dire che e' finito, e il velo si spegne.
        // ENGLISH: drag cancelled with Esc: the browser does not always send the last dragleave and the
        //          overlay stayed on screen. During a drag no mouse events arrive: the first move (or
        //          click) afterwards means it is over, and the overlay turns off.
        const onMouseDopo = () => { if (dragDepth === 0) return; dragDepth = 0; setIsDragging(false); };
        const onDrop = (e: DragEvent) => {
            // ITALIANO: annullare il rilascio impedisce al browser di inserire il testo: un tag trascinato in una casella
            //           spariva senza avviso. Il bersaglio puo' essere un nodo di testo: vale il suo elemento.
            // ENGLISH: cancelling the drop keeps the browser from inserting the text: a tag dragged into a box vanished
            //          with no notice. The target may be a text node: its element counts.
            const bersaglio = e.target as any;
            const casella = bersaglio?.nodeType === 3 ? bersaglio.parentElement : bersaglio;
            const inCasella = casella?.nodeName === 'INPUT' || casella?.nodeName === 'TEXTAREA' || !!casella?.isContentEditable;
            if (hasFiles(e) || !inCasella) e.preventDefault();
            dragDepth = 0;
            setIsDragging(false);
            const dt = e.dataTransfer;
            // ITALIANO: vedi fotoRilasciateFinoRef: vale finche' arrivano le maniglie, piu' un attimo
            //           (l'ordine fra il rifiuto e l'avviso non e' garantito).
            // ENGLISH: see fotoRilasciateFinoRef: it lasts until the handles arrive, plus a moment (the
            //          order of the refusal and the notice is not guaranteed).
            const conFoto = Array.from(dt?.files || []).some(f => !fileDiMac(f.name) && eFileImmagine(f));
            fotoRilasciateFinoRef.current = conFoto ? Infinity : 0;
            // ITALIANO: le maniglie (per riconoscere una cartella) si chiedono SUBITO, dentro l'evento:
            //           finito l'evento, l'elenco del trascinamento non e' piu' leggibile.
            // ENGLISH: the handles (to recognise a folder) are asked for RIGHT AWAY, inside the event:
            //          once the event is over, the drag list can no longer be read.
            const maniglie = Array.from(dt?.items || []).filter(it => it.kind === 'file').map((it: any) => {
                try { return typeof it.getAsFileSystemHandle === 'function' ? Promise.resolve(it.getAsFileSystemHandle()).catch(() => null) : Promise.resolve(null); }
                catch (_) { return Promise.resolve(null); }
            });
            if (conFoto) Promise.all(maniglie).then(() => { fotoRilasciateFinoRef.current = Date.now() + 300; });
            if (dt && ((dt.files && dt.files.length > 0) || maniglie.length > 0)) dropHandlerRef.current(dt.files, maniglie);
        };
        // ITALIANO: un'immagine della pagina (miniatura, logo) trascinata porta il tipo "Files" e i suoi
        //           byte: un clic "sporco" su una miniatura accendeva il velo e la importava. Il programma
        //           non usa trascinamenti interni: quello che parte da un'immagine si annulla subito.
        //           Il testo selezionato nei campi resta trascinabile.
        // ENGLISH: a dragged page image (thumbnail, logo) carries the "Files" type and its bytes: a
        //          "sloppy" click on a thumbnail turned the overlay on and imported it. The program uses
        //          no internal drags: one that starts from an image is cancelled at once. Selected text
        //          in the fields stays draggable.
        const onDragStart = (e: DragEvent) => { if ((e.target as Element | null)?.nodeName === 'IMG') e.preventDefault(); };
        window.addEventListener('dragstart', onDragStart);
        window.addEventListener('dragenter', onDragEnter);
        window.addEventListener('dragover', onDragOver);
        window.addEventListener('dragleave', onDragLeave);
        window.addEventListener('drop', onDrop);
        window.addEventListener('mousemove', onMouseDopo);
        window.addEventListener('pointerdown', onMouseDopo);
        return () => {
            window.removeEventListener('dragstart', onDragStart);
            window.removeEventListener('dragenter', onDragEnter);
            window.removeEventListener('dragover', onDragOver);
            window.removeEventListener('dragleave', onDragLeave);
            window.removeEventListener('drop', onDrop);
            window.removeEventListener('mousemove', onMouseDopo);
            window.removeEventListener('pointerdown', onMouseDopo);
        };
    }, []);

    // ITALIANO: se l'immagine APERTA nel visualizzatore viene modificata ESTERNAMENTE su disco (es.
    //           ritoccata in un altro programma), quando si torna sull'app (focus finestra) la
    //           ri-leggo dal disco e, se e' cambiata (data di modifica diversa), aggiorno
    //           anteprima e immagine piena. Funziona per le foto aperte da CARTELLA (che portano il
    //           loro handle scrivibile); il Lightbox rigenera l'immagine perche' dipende da file.
    //           Lo stesso quando la foto si APRE o ci si arriva con le frecce: ritoccata a visualizzatore
    //           chiuso, il File dell'import non si legge piu' (vedi freshFile.ts) e una foto buona
    //           risultava «file danneggiato».
    // ENGLISH: if the image OPEN in the viewer is changed EXTERNALLY on disk (e.g. retouched in
    //          another app), when the user returns to the app (window focus) I re-read it from disk
    //          and, if it changed (different modified time), refresh the thumbnail and the full image.
    //          Works for photos opened from a FOLDER (which carry their writable handle); the Lightbox
    //          regenerates the image because it depends on file.
    //          The same when the photo is OPENED or reached with the arrows: retouched with the viewer
    //          closed, the import's File can no longer be read (see freshFile.ts) and a good photo was
    //          called a "damaged file".
    // ITALIANO: "sto gia' ricontrollando": tornando sull'app due volte di fila (alt-tab veloce) il
    //           secondo controllo partiva mentre il primo stava ancora leggendo il file, entrambi
    //           vedevano la foto vecchia e la ricaricavano — avviso doppio e anteprima generata due
    //           volte per niente. Con questa guardia il secondo controllo della STESSA foto salta;
    //           un'altra foto (frecce veloci) si controlla comunque.
    // ENGLISH: "already re-checking": returning to the app twice in a row (fast alt-tab) started the
    //          second check while the first was still reading the file, both saw the old photo and
    //          reloaded it — duplicate notification and a thumbnail generated twice for nothing.
    //          With this guard the second check of the SAME photo skips; another photo (fast arrows)
    //          is checked anyway.
    const reloadingRef = useRef<Set<any>>(new Set());

    useEffect(() => {
        const ricontrolla = async () => {
            const id = selectedImageId;
            if (!id) return;
            if (reloadingRef.current.has(id)) return;
            const img = imagesRef.current.find(i => i.id === id);
            if (!img || !img.dirHandle || typeof img.dirHandle.getFileHandle !== 'function') return;
            reloadingRef.current.add(id);
            try {
                const fh = await img.dirHandle.getFileHandle(img.file.name);
                const fresh = await fh.getFile();
                if (fresh.lastModified !== (img.file.lastModified || 0)) {
                    let thumbData: any = null;
                    try { thumbData = await generateThumbnail(fresh); } catch (_) { /* tengo la vecchia anteprima */ }
                    // ITALIANO: NON revoco la vecchia anteprima (potrebbe essere nella cronologia annulla).
                    //           Si liberano tutte e due alla chiusura del progetto (anteprimeProgettoRef).
                    // ENGLISH: do NOT revoke the old thumbnail (it may live in the undo history).
                    //          Both are released when the project closes (anteprimeProgettoRef).
                    if (thumbData?.url) anteprimeProgettoRef.current.add(thumbData.url);
                    // ITALIANO: questo ricarico NON e' un'azione dell'utente: non deve entrare nella
                    //           cronologia. Prima ci finiva, e allora "Annulla" riportava la foto al
                    //           file VECCHIO invece di annullare l'ultima modifica ai tag; peggio, un
                    //           ricarico avvenuto in sottofondo cancellava i "Ripeti" in sospeso.
                    // ENGLISH: this reload is NOT a user action: it must not enter the history. It used
                    //          to, so "Undo" restored the OLD file instead of undoing the last tag edit;
                    //          worse, a background reload discarded any pending "Redo" steps.
                    // ITALIANO: un oggetto nuovo per ogni oggetto vecchio, uno solo: i passi della
                    //           cronologia (e la galleria) che avevano la stessa foto continuano ad
                    //           averla. Prima ogni passo ne riceveva una copia sua, e dopo l'uscita di
                    //           un'altra foto dal disco Ctrl+Z si fermava su passi rimasti identici.
                    // ENGLISH: one new object per old object, only one: the history steps (and the
                    //          gallery) that held the same photo keep sharing it. Every step used to
                    //          get a copy of its own, and once another photo left the disk Ctrl+Z
                    //          stopped on steps that had become identical.
                    const rifatte = new Map<any, any>();
                    const rifai = (i: any) => {
                        if (i.id !== id) return i;
                        // ITALIANO: con il segno dei tag delle trigger della foto da cui nasce (vedi portaSegno): senza,
                        //           un tag uguale alla trigger scritto a mano veniva preso per della trigger.
                        // ENGLISH: with the trigger-tag mark of the photo it comes from (see portaSegno): without it,
                        //          a tag equal to the trigger typed by hand was taken for the trigger's.
                        if (!rifatte.has(i)) rifatte.set(i, portaSegno(i, { ...i, file: fresh, thumb: thumbData?.url || i.thumb, width: thumbData?.width || i.width, height: thumbData?.height || i.height }, tagDelleTriggerRef.current));
                        return rifatte.get(i);
                    };
                    isUndoRedoAction.current = true;
                    setImages(prev => prev.map(rifai));
                    // ITALIANO: il ricarico non e' un'azione annullabile, ma cambia comunque il file
                    //           sottostante. Non bastava saltarne la registrazione: le istantanee gia'
                    //           in cronologia continuavano a contenere il file e l'anteprima VECCHI,
                    //           quindi il primo Annulla dopo un ritocco esterno rimetteva a schermo la
                    //           foto pre-ritocco. Aggiorno l'immagine anche li' dentro, lasciando
                    //           intatti i tag di ogni passo (quelli si' devono restare annullabili).
                    // ENGLISH: the reload is not an undoable action, yet it does change the underlying
                    //          file. Skipping its recording was not enough: the snapshots already in
                    //          history still held the OLD file and thumbnail, so the first Undo after
                    //          an external retouch brought the pre-retouch photo back on screen. I
                    //          refresh the image inside those snapshots too, leaving each step's tags
                    //          untouched (those must stay undoable).
                    setHistory(prev => prev.map(snap => snap.map(rifai)));
                    showNotification(t.imageReloaded, 'info');
                }
            } catch (_) { /* file spostato/illeggibile: ignoro */ }
            finally { reloadingRef.current.delete(id); }
        };
        ricontrolla();
        window.addEventListener('focus', ricontrolla);
        return () => window.removeEventListener('focus', ricontrolla);
    }, [selectedImageId, t]);

    // ITALIANO: ESPORTA / IMPORTA i tag del progetto (punto 16). Il JSON serve a
    //           reimportare tutto in modo pulito in un nuovo progetto; il TXT e' una
    //           lista leggibile. L'import accetta entrambi e AGGIUNGE i tag alla palette
    //           del progetto (senza doppioni).
    // ENGLISH: EXPORT / IMPORT project tags (item 16). JSON re-imports cleanly into a
    //          new project; TXT is a readable list. Import accepts both and ADDS the tags
    //          to the project palette (no duplicates).
    const projectTagsImportRef = useRef<HTMLInputElement>(null);

    const downloadTextFile = (content: string, mime: string, fileName: string) => {
        const blob = new Blob([content], { type: mime });
        const url = URL.createObjectURL(blob);
        try {
            const a = document.createElement('a');
            a.href = url; a.download = fileName;
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
        } finally { URL.revokeObjectURL(url); }
    };

    // ITALIANO: UN SOLO tasto Esporta. Il FORMATO (JSON o TXT) si sceglie nel menu a
    //           tendina "Salva come" della finestra di salvataggio del sistema: scrivo il
    //           contenuto in base all'estensione scelta. Se il browser non ha il selettore
    //           di salvataggio, ripiego sul download in JSON.
    // ENGLISH: A SINGLE Export button. The FORMAT (JSON or TXT) is chosen in the OS save
    //          dialog's "Save as type" dropdown: I write the content based on the chosen
    //          extension. If the browser lacks the save picker, fall back to a JSON download.
    const handleExportProjectTags = async () => {
        // ITALIANO: trigger prima, poi il resto in ordine alfabetico (coerente col resto dell'app)
        // ENGLISH: triggers first, then the rest alphabetical (consistent with the rest of the app)
        const orderedTags = [
            ...globalTriggers.filter(tag => allUniqueTags.includes(tag)),
            ...allUniqueTags.filter(tag => !globalTriggers.includes(tag))
        ];
        if (orderedTags.length === 0) { showNotification(t.noTagsInProject, 'info'); return; }
        const jsonContent = () => JSON.stringify({ app: 'Images Tag Manager for LORAs', type: 'project-tags', version: 1, globalTriggers: [...globalTriggers], tags: orderedTags }, null, 2);
        const txtContent = () => orderedTags.join('\n') + '\n';

        if ('showSaveFilePicker' in window) {
            try {
                const handle = await unSelettoreAllaVolta<any>(() => (window as any).showSaveFilePicker({
                    id: 'itm-tags-export',
                    suggestedName: 'project-tags.json',
                    types: [
                        { description: t.exportFmtJson, accept: { 'application/json': ['.json'] } },
                        { description: t.exportFmtTxt, accept: { 'text/plain': ['.txt'] } },
                    ],
                }));
                const isTxt = String(handle.name || '').toLowerCase().endsWith('.txt');
                const guasto = await scriviFileScelto(handle, isTxt ? txtContent() : jsonContent());
                if (guasto) throw guasto.errore;
                soundManager.chime();
                showNotification(t.projectTagsExported, 'success');
            } catch (err: any) {
                // ITALIANO: qui si SCRIVE: "impossibile salvare il file", non la frase dell'import
                //           ("impossibile leggere il file dei tag"), che mandava a cercare il guasto
                //           dalla parte sbagliata.
                // ENGLISH: this WRITES: "could not save the file", not the import's sentence ("could
                //          not read the tags file"), which sent the user looking on the wrong side.
                if (err && err.name !== 'AbortError') { console.error(err); showNotification(t.tagEditorSaveError, 'error'); }
            }
            return;
        }
        // ITALIANO: riserva per browser senza selettore di salvataggio: scarica in JSON.
        // ENGLISH: fallback for browsers without the save picker: download as JSON.
        downloadTextFile(jsonContent(), 'application/json', 'project-tags.json');
        soundManager.chime();
        showNotification(t.projectTagsExported, 'success');
    };

    const handleImportProjectTags = async (e: any) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            // ITALIANO: stessi limiti di prudenza dei sidecar: un file legittimo di tag pesa pochi KB.
            //           Oltre 1 MB e' sospetto (JSON gigante/ostile) e potrebbe bloccare l'app: lo
            //           rifiuto. Poi limito lunghezza e numero dei tag (vedi pulisciTagProgetto).
            // ENGLISH: same safety caps as the sidecars: a legit tag file weighs a few KB. Over 1 MB is
            //          suspicious (huge/hostile JSON) and could freeze the app: reject it. Then clamp
            //          each tag's length and the total count (see pulisciTagProgetto).
            if (file.size > 1024 * 1024) { showNotification(t.importTagsError, 'error'); return; }
            // ITALIANO: letto come i .txt e l'editor dei file di tag (UTF-8, UTF-16 con BOM): con
            //           file.text() un elenco UTF-16 di PowerShell o del Blocco note entrava come
            //           "o h w x" con l'avviso verde. Un file ANSI lancia e finisce nell'errore di lettura.
            // ENGLISH: read like the .txt files and the tag file editor (UTF-8, UTF-16 with BOM): with
            //          file.text() a UTF-16 list from PowerShell or Notepad came in as "o h w x" with the
            //          green notice. An ANSI file throws and ends in the reading error.
            const text = (await leggiTestoSidecar(file)).trim();
            let tags: unknown[] = [];
            let triggers: unknown[] = [];
            // ITALIANO: anche un semplice elenco JSON ["a","b"] (lo accetta pure l'editor dei file di
            //           tag): prima si leggeva come TXT e nella palette entravano '["a"' e '"b"]'.
            //           Un testo che inizia con "[" ma non e' JSON resta un TXT, salvo un elenco JSON
            //           chiaramente rotto ('["a", "b",]' o tronco): errore, come nell'editor. Prima entravano
            //           '["a"' e '"b"' con l'avviso verde.
            // ENGLISH: a plain JSON list ["a","b"] too (the tag file editor accepts it as well): it
            //          used to be read as TXT and the palette got '["a"' and '"b"]'. A text that
            //          starts with "[" but is not JSON stays a TXT, except a clearly broken JSON list
            //          ('["a", "b",]' or truncated): an error, as in the editor. '["a"' and '"b"' used to
            //          come in with the green notice.
            let elenco: unknown = undefined;
            if (text.startsWith('[')) {
                try { elenco = JSON.parse(text); } catch (err) { if (/^\[\s*["\]]/.test(text)) throw err; }
            }
            // ITALIANO: lo stesso per "{": l'export TXT di un progetto con "{best quality}" comincia
            //           con quella graffa (l'ordine alfabetico la mette prima delle lettere) e non si
            //           reimportava. Si legge come TXT, salvo un JSON chiaramente rotto ('{"tags": [').
            // ENGLISH: the same for "{": the TXT export of a project with "{best quality}" starts with
            //          that brace (alphabetical order puts it before letters) and could not be imported
            //          back. It is read as TXT, except clearly broken JSON ('{"tags": [').
            let oggetto: any = undefined;
            if (text.startsWith('{')) {
                try { oggetto = JSON.parse(text); } catch (err) { if (/^\{\s*["}]/.test(text)) throw err; }
            }
            if (Array.isArray(elenco)) {
                tags = elenco;
            } else if (oggetto !== undefined) {
                const data = oggetto;
                if (Array.isArray(data.tags)) tags = data.tags;
                if (Array.isArray(data.globalTriggers)) triggers = data.globalTriggers;
            } else {
                // ITALIANO: TXT: un tag per riga (accetto anche le virgole come separatore).
                // ENGLISH: TXT: one tag per line (commas are also accepted as separators).
                tags = text.split(/[\r\n,]+/);
            }
            // ITALIANO: i tag sono testo (o numeri). Un elenco di oggetti (tipico di chi esporta
            //           le frequenze, {"tag":"1girl","count":5}) dava il tag "[object Object]" con
            //           l'avviso verde: lo si rifiuta come fa l'editor. Le voci null si saltano
            //           (prima diventavano il tag "null").
            // ENGLISH: tags are text (or numbers). A list of objects (typical of frequency exports,
            //          {"tag":"1girl","count":5}) gave the tag "[object Object]" with the green
            //          notice: it is refused as the editor does. Null entries are skipped (they used
            //          to become the tag "null").
            if ([...tags, ...triggers].some(x => x !== null && typeof x === 'object')) { showNotification(t.importTagsError, 'error'); return; }
            tags = tags.filter(x => x !== null && x !== undefined);
            triggers = triggers.filter(x => x !== null && x !== undefined);
            // ITALIANO: i trigger del file entrano comunque nella palette del progetto. Ogni tag e'
            //           ripulito dai caratteri di controllo e tagliato al limite dei .txt (4000
            //           caratteri: prima 100, e una didascalia in frase tornava monca); in tutto se ne
            //           tengono al massimo 5000. Se qualcosa si accorcia o resta fuori, lo si dice.
            // ENGLISH: the file's triggers also go into the project palette. Each tag is stripped of
            //          control chars and clamped to the .txt cap (4000 chars: it used to be 100, and a
            //          sentence caption came back cut); at most 5000 are kept in total. If anything is
            //          shortened or left out, it is said.
            const { tags: clean, truncated } = pulisciTagProgetto([...tags, ...triggers]);
            if (clean.length === 0) { showNotification(t.importTagsError, 'error'); return; }
            // ITALIANO: entrano solo i tag che il progetto non ha gia', a parte le maiuscole, come nella
            //           casella "aggiungi al progetto": "Smile" non si aggiunge accanto a "smile". L'avviso
            //           conta solo quelli entrati davvero.
            // ENGLISH: only the tags the project does not have yet go in, apart from case, as in the
            //          "add to project" box: "Smile" is not added next to "smile". The notice counts only
            //          the ones that really went in.
            const nuovi = uniqueTagsIgnoringCase(clean).filter(tag => !hasTagIgnoringCase(allUniqueTags, tag));
            if (nuovi.length === 0) { showNotification(t.projectTagsImportNothingNew, 'info'); return; }
            setCustomProjectTags(prev => [...prev, ...nuovi.filter(tag => !hasTagIgnoringCase(prev, tag))]);
            soundManager.chime();
            if (truncated) showNotification(t.projectTagsImportShortened.replace('{n}', String(nuovi.length)), 'info');
            else showNotification(`${t.projectTagsImported} (${nuovi.length})`, 'success');
        } catch (err) {
            showNotification(t.importTagsError, 'error');
        } finally {
            if (projectTagsImportRef.current) projectTagsImportRef.current.value = '';
        }
    };

    const handleResetProject = () => {
        setConfirmDialog({ isOpen: true, title: t.confirmResetTitle, message: t.confirmResetMsg, onConfirm: () => {
            // ITALIANO: un progetto nuovo: i lavori del cestino ancora in corso non lo toccano (vedi progettoGenRef).
            // ENGLISH: a new project: trash jobs still running do not touch it (see progettoGenRef).
            progettoGenRef.current++;
            // ITALIANO: Ferma un eventuale batch AI in corso e svuota il backup automatico dei tag
            // ENGLISH: Stop any running AI batch and clear the automatic tag backup
            aiCancelRequestedRef.current = true;
            setAiCancelRequested(true);
            aiAbortControllerRef.current?.abort();
            // ITALIANO: anche il conto di fine lavoro dell'AI esterna (vedi closeProjectNow).
            // ENGLISH: the external AI's end-of-work count too (see closeProjectNow).
            mcpFineRef.current?.ferma();
            try { localStorage.removeItem('tagBackup'); } catch (_) { /* ignore */ }
            fotoChiuseRef.current.clear();
            releaseThumbnails(images);
            // ITALIANO: anche quelle delle foto chiuse con la X o cancellate per sempre.
            // ENGLISH: also those of the photos closed with the X or deleted for good.
            liberaAnteprimeProgetto();
            // ITALIANO: l'annullamento dello svuotamento appartiene a QUESTO progetto: se sopravvivesse,
            //           il tasto comparirebbe nel progetto successivo e ci infilerebbe le foto di
            //           quello chiuso. Le sue anteprime si liberano come tutte le altre.
            // ENGLISH: undoing the emptying belongs to THIS project: if it survived, the button would
            //          appear in the next project and push the closed project's photos into it.
            //          Its thumbnails are freed like all the others.
            if (ultimoSvuotamento) releaseThumbnails(ultimoSvuotamento.voci.map((v: any) => v.img));
            setUltimoSvuotamento(null);
            setImages([]); setGlobalTriggers([]); setSelectedForBulk([]); setStagedBulkTags([]); setCustomProjectTags([]); setDirHandle(null);
            // ITALIANO: anche le ricerche, come in closeProjectNow.  ENGLISH: the searches too, as in closeProjectNow.
            setTagSearch(''); setBulkSearch('');
            setHistory([]); setHistoryIndex(-1); discoNotoRef.current.clear();
            soundManager.chime(); showNotification(t.successReset, "success");
            setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: () => {}, onCancel: () => {} });
        }, onCancel: () => setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: () => {}, onCancel: () => {} }) });
    };

    // Helper function to order tags with global triggers first
    // ITALIANO: Ordine con cui i tag finiscono nel file .txt: prima le trigger word (nell'ordine
    //           scelto dall'utente, convenzione LoRA), poi TUTTI GLI ALTRI IN ORDINE ALFABETICO.
    //           L'ordinamento alfabetico mancava qui mentre il visualizzatore lo applicava: la
    //           stessa foto produceva due file diversi a seconda del tasto usato per salvarla.
    // ENGLISH: The order tags are written into the .txt: trigger words first (in the user's chosen
    //          order, LoRA convention), then EVERYTHING ELSE ALPHABETICALLY. The alphabetical sort
    //          was missing here while the lightbox applied it, so the same photo produced two
    //          different files depending on which save button was used.
    const getOrderedTagString = (tags: string[]) => {
        const orderedTags = [
            ...globalTriggers.filter(t => tags.includes(t)),
            ...tags.filter(t => !globalTriggers.includes(t)).sort((a, b) => a.localeCompare(b))
        ];
        return orderedTags.length > 0 ? orderedTags.join(', ') + ',' : '';
    };

    // ITALIANO: Funzione per salvare i file (sovrascrive o crea ZIP)
    // ENGLISH: Function to save files (overwrite or create ZIP)
    // ITALIANO: Torna TRUE se il salvataggio e' andato a buon fine, FALSE se e' fallito o
    //           e' stato annullato. Serve a "Salva e chiudi": se il salvataggio non riesce
    //           il progetto NON deve essere chiuso, altrimenti i tag andrebbero persi.
    // ENGLISH: Returns TRUE when the save succeeded, FALSE when it failed or was aborted.
    //          Needed by "Save and close": if saving fails the project must NOT be closed,
    //          otherwise the tags would be lost.
    // ITALIANO: l'avviso del .txt svuotato (Kohya si ferma) dell'ultimo salvataggio, '' se non c'e'.
    //           "Salva e chiudi" lo rimostra dopo la chiusura: c'e' un solo posto per gli avvisi e il
    //           verde "Progetto chiuso", arrivato nello stesso istante, lo copriva sempre.
    // ENGLISH: the emptied-.txt warning (Kohya stops) of the last save, '' when there is none. "Save
    //          and close" shows it again after the close: there is a single slot for notices and the
    //          green "Project closed", arriving in the same instant, always covered it.
    const avvisoSalvataggioRef = useRef('');
    // ITALIANO: le GEMELLE di un .txt appena scritto: le altre foto che finiscono nello stesso .txt
    //           (a.png e a.jpg nella stessa cartella hanno un solo a.txt; la stessa cartella aperta
    //           due volte). Prima restavano con i tag vecchi e
    //           risultavano salvate: salvata a.png con "dog", il Salva dopo, fatto su a.jpg,
    //           riscriveva a.txt senza "dog" con l'avviso verde, e la card di a.png lo mostrava
    //           ancora come salvato. `scritte` = la foto scritta e i tag scritti. Si cercano adesso
    //           (isSameEntry e' asincrono); la funzione che torna le allinea (tag e ricordo del
    //           disco = i tag scritti) e va chiamata subito dopo il setImages che segna la foto
    //           scritta, cosi' i due cambi sono un solo aggiornamento e nessuno dei due e' un passo
    //           della cronologia. Il passo che contiene la foto scritta riceve anche lui la gemella
    //           allineata: un Ctrl+Z dopo non la riporta ai tag vecchi. Una gemella con modifiche
    //           proprie (anche la sola trigger non ancora nel .txt, che dopo l'import la fa
    //           risultare modificata) le tiene sopra il file scritto, con la regola dell'editor dei
    //           file di tag (tagDopoEditor). Prima veniva saltata: il Salva dopo, fatto su di lei,
    //           riscriveva a.txt senza "dog" con l'avviso verde, e a.png si allineava a quel file.
    // ENGLISH: the TWINS of a .txt just written: the other photos that end in the same .txt (a.png
    //          and a.jpg in the same folder have a single a.txt; the same folder opened twice).
    //          They used to keep the old tags and count as saved: with
    //          a.png saved with "dog", the next Save, made on a.jpg, rewrote a.txt without "dog" with
    //          the green notice, and a.png's card still showed it as saved. `scritte` = the photo
    //          written and the tags written. They are looked up now (isSameEntry is async); the
    //          function returned syncs them (tags and disk record = the tags written) and must be
    //          called right after the setImages that marks the written photo, so the two changes are
    //          a single update and neither is a history step. The step holding the written photo
    //          gets the synced twin too: a later Ctrl+Z does not bring it back to the old tags. A
    //          twin with edits of its own (even just the trigger not in the .txt yet, which makes it
    //          count as modified after the import) keeps them on top of the file written, with the
    //          tag file editor's rule (tagDopoEditor). It used to be skipped: the next Save, made on
    //          it, rewrote a.txt without "dog" with the green notice, and a.png synced to that file.
    // ITALIANO: `foto` = la foto com'era al clic su Salva. Svuotata dal cestino mentre si salvava, non e' piu' ne' in
    //           galleria ne' nei passi: prima nessuno cercava le sue gemelle, che restavano coi tag vecchi e
    //           «Nessuna modifica da salvare».
    // ENGLISH: `foto` = the photo as it was at the click on Save. Emptied from the trash while saving, it is no longer in
    //          the gallery nor in the steps: nobody used to look for its twins, which kept the old tags and "No
    //          changes to save".
    const gemelliDelTxt = async (scritte: { id: string; tags: string[]; foto?: { id: string } }[]): Promise<() => void> => {
        const tutte = imagesRef.current;
        const api = (window as any).electronAPI;
        const nomeTxt = (img: any) => sidecarTagFileName(img.file.name).toLowerCase();
        // ITALIANO: per le foto senza cartella, il .txt di arrivo come in performSave (txtDiArrivo).
        //           Una foto con la cartella ha il percorso dato alla scelta (filePath).
        // ENGLISH: for folder-less photos, the target .txt as in performSave (txtDiArrivo).
        //          A photo with a folder has the path given at pick time (filePath).
        const percorsoTxt = (img: any) => {
            if (!api || typeof api.getPathForFile !== 'function') return '';
            const p = String(api.getPathForFile(img.file) || img.filePath || '');
            if (!p) return '';
            const taglio = Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/')) + 1;
            return (p.slice(0, taglio) + sidecarTagFileName(p.slice(taglio))).toLowerCase();
        };
        // ITALIANO: senza cartella, o coppia mista (a.png trascinata, a.jpg da "Carica cartella"): decide
        //           il .txt di arrivo. Prima la coppia mista non era mai "lo stesso .txt", e dopo il Salva
        //           di una delle due l'altra restava coi tag vecchi segnata come salvata.
        // ENGLISH: with no folder, or a mixed pair (a.png dropped, a.jpg from "Load folder"): the target
        //          .txt decides. The mixed pair used to never be "the same .txt", and after one of them was
        //          saved the other kept the old tags, marked as saved.
        const stessoTxt = async (a: any, b: any) => {
            if (!a.dirHandle || !b.dirHandle) {
                const k = percorsoTxt(a);
                return !!k && k === percorsoTxt(b);
            }
            if (a.dirHandle === b.dirHandle) return true;
            try { return typeof a.dirHandle.isSameEntry === 'function' && await a.dirHandle.isSameEntry(b.dirHandle); } catch { return false; }
        };
        const allineate = new Map<string, { prima: any; fonte: any; nuovi: { tags: string[]; originalTags: string[] } }>();
        // ITALIANO: se la foto scritta o la gemella non e' in galleria (chiusa con la X, importazione annullata), i
        //           passi della cronologia li sistema seguiFuoriGalleria.
        // ENGLISH: if the written photo or the twin is not in the gallery (closed with the X, import undone), the
        //          history steps are taken care of by seguiFuoriGalleria.
        const seguite = new Map<string, TxtSeguito>();
        // ITALIANO: un errore qui non deve fermare chi chiama: la foto scritta va segnata comunque.
        // ENGLISH: an error here must not stop the caller: the written photo is marked anyway.
        // ITALIANO: i tag che le gemelle hanno perso solo con la trigger (vedi `usciti` in tagDopoEditor); si cercano una volta sola.
        // ENGLISH: the tags the twins lost only with the trigger (see `usciti` in tagDopoEditor); looked for once.
        let uscite: Map<string, string[]> | null = null;
        const usciteDi = (id: string) => {
            const { passi, indice } = cronologiaRef.current;
            if (!uscite) uscite = usciteConLaTrigger([...passi.slice(0, indice + 1), tutte], [...triggerHistoryRef.current.slice(0, indice + 1), globalTriggersRef.current], new Set(tutte.map((i: any) => i.id)));
            return uscite.get(id);
        };
        try {
            const fuori = fuoriGalleria();
            const idFuori = new Set(fuori.map(i => i.id));
            const insieme = [...tutte, ...fuori];
            const perNome = new Map<string, { foto: any; tags: string[] }[]>();
            for (const s of scritte) {
                const viva = insieme.find(i => i.id === s.id), foto = viva || s.foto;
                if (!foto) continue;
                if (!viva) idFuori.add(s.id);
                const k = nomeTxt(foto);
                perNome.set(k, [...(perNome.get(k) || []), { foto, tags: s.tags }]);
            }
            // ITALIANO: una gemella in arrivo con un import in corso non e' ancora qui: l'import rilegge questi .txt.
            // ENGLISH: a twin on its way in with a running import is not here yet: the import reads these .txt again.
            importInCorsoRef.current.forEach(v => perNome.forEach((_, k) => v.txtScritti?.add(k)));
            const scritteIds = new Set(scritte.map(s => s.id));
            for (const altra of insieme) {
                if (scritteIds.has(altra.id)) continue;
                const candidate = perNome.get(nomeTxt(altra));
                if (!candidate) continue;
                for (const s of candidate) if (await stessoTxt(s.foto, altra)) {
                    if (idFuori.has(altra.id) || idFuori.has(s.foto.id)) seguite.set(altra.id, { tags: s.tags, prima: altra.originalTags || [], fonte: s.foto.id });
                    if (!idFuori.has(altra.id)) allineate.set(altra.id, { prima: altra, fonte: s.foto, nuovi: tagDopoEditor(altra.tags || [], altra.originalTags || [], s.tags, globalTriggersRef.current, altra.baseTxtNonLetto, usciteDi(altra.id)) });
                    break;
                }
            }
        } catch (err) {
            console.error('[Salvataggio] gemelle del .txt non cercate', err);
        }
        // ITALIANO: solo se la gemella e' ancora lo stesso oggetto (nessuna modifica nel frattempo) e,
        //           nella cronologia, solo nei passi che contengono la foto scritta.
        // ENGLISH: only if the twin is still the same object (no edit in the meantime) and, in the
        //          history, only in the steps holding the written photo.
        const allinea = (img: any, presenti?: Set<any>) => {
            const a = allineate.get(img.id);
            if (!a || img !== a.prima || (presenti && !presenti.has(a.fonte))) return img;
            // ITALIANO: con il segno dei tag delle trigger di prima, ristretto ai tag nuovi (vedi portaSegno).
            // ENGLISH: with the earlier trigger-tag mark, narrowed to the new tags (see portaSegno).
            return portaSegno(img, { ...img, tags: [...a.nuovi.tags], originalTags: [...a.nuovi.originalTags] }, tagDelleTriggerRef.current);
        };
        return () => {
            seguiFuoriGalleria(scritte, seguite);
            if (allineate.size === 0) return;
            isUndoRedoAction.current = true;
            setImages(prev => prev.map(img => allinea(img)));
            setHistory(prev => prev.map(passo => {
                const presenti = new Set(passo);
                const nuovo = passo.map(img => allinea(img, presenti));
                return nuovo.some((img, i) => img !== passo[i]) ? nuovo : passo;
            }));
        };
    };
    // ITALIANO: un'altra finestra di conferma ha preso il posto della domanda «Sovrascrivere?» (per esempio
    //           la seconda conferma di «Svuota cestino» su una cartella di rete), o qualcuno l'ha chiusa:
    //           vale come "no". Prima la domanda spariva senza risposta, Salva non finiva mai e isSaving
    //           restava acceso per tutta la sessione. La finestra nuova non si tocca.
    // ENGLISH: another confirm dialog took the place of the "Overwrite?" question (for example the second
    //          confirm of "Empty trash" on a network folder), or someone closed it: it counts as "no". The
    //          question used to vanish unanswered, Save never finished and isSaving stayed on for the
    //          whole session. The new dialog is left alone.
    useEffect(() => {
        const aperta = domandaSovrascritturaRef.current;
        if (!aperta || aperta.dialogo === confirmDialog || aperta.prima === confirmDialog) return;
        domandaSovrascritturaRef.current = null;
        aperta.risolvi(false);
    }, [confirmDialog]);
    // ITALIANO: prima di scrivere i .txt di `foto`, controlla che sul disco ci siano ancora i tag che il
    //           programma conosce (originalTags: letti all'import o scritti da lui, vedi txtCambiatoSulDisco).
    //           Un altro programma (il tagger WD14 di Kohya, il Blocco note, OneDrive) puo' averli riscritti
    //           a programma aperto, e "Salva" li sostituiva in silenzio coi tag del programma, con l'avviso
    //           verde. Se qualcuno e' cambiato lo dice e chiede se sovrascrivere; torna gli id da NON
    //           scrivere (vuoto se non c'e' niente di cambiato o se l'utente sceglie di sovrascrivere). Un
    //           .txt mai letto (txtNonLettoInVigore) non si controlla: lo si sostituisce apposta. La domanda
    //           va sopra la finestra di "Salva e chiudi" (sopra), che altrimenti la nascondeva.
    // ENGLISH: before writing the .txt files of `foto`, checks that the disk still holds the tags the
    //          program knows (originalTags: read at import or written by it, see txtCambiatoSulDisco).
    //          Another program (Kohya's WD14 tagger, Notepad, OneDrive) may have rewritten them while the
    //          program was open, and "Save" silently replaced them with the program's tags, with the green
    //          notice. If any changed it says so and asks whether to overwrite; it returns the ids NOT to
    //          write (empty when nothing changed or the user chooses to overwrite). A .txt never read
    //          (txtNonLettoInVigore) is not checked: it is replaced on purpose. The question goes above
    //          the "Save and close" dialog (sopra), which hid it otherwise.
    // ITALIANO: `avanza(fatte, totale)` = facoltativo, dice quante foto con la cartella sono state rilette
    //           (Salva lo usa per la barra; il visualizzatore no). Si rilegge a gruppi di 6 in parallelo:
    //           prima un file alla volta, con migliaia di foto o una cartella di rete la barra restava
    //           ferma a 0% per decine di secondi. I nomi restano nell'ordine delle foto.
    // ENGLISH: `avanza(fatte, totale)` = optional, tells how many photos with a folder were read back
    //          (Save uses it for the bar; the viewer does not). The re-read goes in groups of 6 in
    //          parallel: it used to be one file at a time, and with thousands of photos or a network
    //          folder the bar stayed at 0% for tens of seconds. The names stay in photo order.
    const confermaSovrascrittura = async (foto: any[], avanza?: (fatte: number, totale: number) => void): Promise<Set<string>> => {
        const cambiate: any[] = [];
        const daControllare = foto.filter(img => !txtNonLettoInVigore(img));
        const conCartella = daControllare.filter(i => i.dirHandle);
        for (let i = 0; i < conCartella.length; i += 6) {
            const gruppo = conCartella.slice(i, i + 6);
            const testi = await Promise.all(gruppo.map(img => testoTxtSulDisco(img.dirHandle, sidecarTagFileName(img.file.name), TXT_MAX_BYTES)));
            gruppo.forEach((img, k) => { const testo = testi[k]; if (testo !== undefined && txtCambiatoSulDisco(testo, img.originalTags || [])) cambiate.push(img); });
            if (avanza) avanza(i + gruppo.length, conCartella.length);
        }
        // ITALIANO: senza cartella ("Carica immagini"): lo stesso canale dell'import, abbinato per .txt di
        //           arrivo (cartella + sidecarTagFileName, come txtDiArrivo in performSave).
        // ENGLISH: with no folder ("Load images"): the same channel as the import, paired by target .txt
        //          (folder + sidecarTagFileName, as txtDiArrivo in performSave).
        const sciolte = daControllare.filter(i => !i.dirHandle);
        const api = (window as any).electronAPI;
        if (sciolte.length > 0 && api && typeof api.readSidecarTags === 'function' && typeof api.getPathForFile === 'function') {
            const chiave = (s: string) => s.replace(/\//g, '\\').toLowerCase();
            const percorsi = sciolte.map(img => String(api.getPathForFile(img.file) || ''));
            try {
                const letti = await api.readSidecarTags(percorsi.filter(Boolean));
                const perTxt = new Map<string, string | false>();
                for (const s of Array.isArray(letti) ? letti : []) {
                    if (!s || typeof s.name !== 'string' || typeof s.dir !== 'string') continue;
                    perTxt.set(chiave(s.dir + (/[\\/]$/.test(s.dir) ? '' : '\\') + s.name), !s.skipped && typeof s.content === 'string' ? s.content : false);
                }
                sciolte.forEach((img, i) => {
                    const p = percorsi[i];
                    if (!p) return;
                    const taglio = Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/')) + 1;
                    const k = chiave(p.slice(0, taglio) + sidecarTagFileName(p.slice(taglio)));
                    if (txtCambiatoSulDisco(perTxt.has(k) ? perTxt.get(k) as string | false : null, img.originalTags || [])) cambiate.push(img);
                });
            } catch (err) {
                // ITALIANO: la rilettura non riesce: si scrive come prima (la scrittura dira' il suo esito).
                // ENGLISH: the read-back fails: write as before (the write will give its own outcome).
                console.error('[Salvataggio] .txt non riletti prima di scrivere', err);
            }
        }
        if (cambiate.length === 0) return new Set();
        // ITALIANO: un'altra finestra di conferma gia' aperta (per esempio «Elimina per sempre», comparsa
        //           mentre si rileggevano i .txt) non si copre: la domanda la sostituiva e lei spariva senza
        //           risposta (lo svuotamento non partiva e il suo riepilogo non arrivava). Vale "no": i .txt
        //           cambiati restano come sono e l'avviso di chi chiama lo dice. Si copre solo un'altra
        //           «Sovrascrivere?» (vedi sotto).
        // ENGLISH: another confirm dialog already open (for example "Delete forever", shown while the .txt
        //          files were read back) is not covered: the question replaced it and it vanished
        //          unanswered (the emptying never started and its summary never came). It counts as "no":
        //          the changed .txt files stay as they are and the caller's notice says so. Only another
        //          "Overwrite?" question is covered (see below).
        const finestraAperta = confirmDialogRef.current;
        const domandaAperta = domandaSovrascritturaRef.current;
        if (finestraAperta && finestraAperta.isOpen && !(domandaAperta && domandaAperta.dialogo === finestraAperta)) return new Set(cambiate.map(img => img.id));
        const nomi = cambiate.map(img => img.file.name);
        const primi = nomi.slice(0, 3).join(', ') + (nomi.length > 3 ? '…' : '');
        // ITALIANO: `avanza` lo passa solo «Salva Modifiche» (vedi sopra): la domanda e' la sua (perSalva).
        // ENGLISH: only "Save Changes" passes `avanza` (see above): the question is its own (perSalva).
        const perSalva = typeof avanza === 'function';
        const sovrascrivi = await new Promise<boolean>(risolviPromessa => {
            // ITALIANO: chiusa la domanda di Salva, una X premuta mentre era aperta non conta piu': la
            //           scrittura che segue (Sovrascrivi, o le altre foto con "no") riceve di nuovo il suo
            //           avviso «aspetta che finisca». Prima chiusuraInScritturaRef restava vero (isSaving passa
            //           da spento ad acceso nello stesso giro, nessun render lo azzera) e una sola X chiudeva.
            // ENGLISH: once Save's question is closed, an X pressed while it was open no longer counts: the
            //          write that follows (Overwrite, or the other photos with "no") gets its own "wait
            //          until it is done" notice again. chiusuraInScritturaRef used to stay true (isSaving goes off and
            //          on in the same batch, no render resets it) and a single X closed.
            const risolvi = (si: boolean) => {
                if (perSalva) chiusuraInScritturaRef.current = false;
                risolviPromessa(si);
            };
            const rispondi = (si: boolean) => {
                domandaSovrascritturaRef.current = null;
                setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: () => {}, onCancel: () => {} });
                risolvi(si);
            };
            const dialogo = {
                isOpen: true,
                sopra: true,
                title: t.saveTxtChangedTitle,
                message: nomi.length === 1 ? t.saveTxtChangedAskOne.replace('{names}', () => primi)
                    : t.saveTxtChangedAskMany.replace('{n}', String(nomi.length)).replace('{names}', () => primi),
                onConfirm: () => rispondi(true),
                onCancel: () => rispondi(false),
            };
            // ITALIANO: una domanda «Sovrascrivere?» gia' aperta (Salva e il visualizzatore insieme) vale "no".
            // ENGLISH: an "Overwrite?" question already open (Save and the viewer together) counts as "no".
            const vecchia = domandaSovrascritturaRef.current;
            domandaSovrascritturaRef.current = { dialogo, prima: confirmDialogRef.current, risolvi, perSalva };
            if (vecchia) vecchia.risolvi(false);
            setConfirmDialog(dialogo);
        });
        return sovrascrivi ? new Set() : new Set(cambiate.map(img => img.id));
    };

    // ITALIANO: `fraseNonScritte` =la frase sulle foto lasciate fuori da handleSaveChanges perche' il
    //           loro .txt non si e' potuto leggere (vedi txtNonLettoInVigore): va nello stesso avviso.
    // ENGLISH: `fraseNonScritte` = the sentence on the photos handleSaveChanges left out because their
    //          .txt could not be read (see txtNonLettoInVigore): it goes into the same notice.
    // ITALIANO: `blocca` = le foto lasciate fuori erano modifiche vere: "Salva e chiudi" non chiude.
    //           Falso quando la frase nomina solo foto che avevano in piu' la sola trigger.
    // ENGLISH: `blocca` = the photos left out were real edits: "Save and close" does not close.
    //          False when the sentence only names photos whose only extra was the trigger.
    // ITALIANO: `inizioBarra` = da dove parte la barra (la rilettura di handleSaveChanges ne ha gia'
    //           riempito una parte): la scrittura la porta da li' a 100%, senza farla tornare a 0.
    // ENGLISH: `inizioBarra` = where the bar starts (handleSaveChanges' re-read already filled part of
    //          it): the write takes it from there to 100%, without sending it back to 0.
    const performSave = async (imagesToSave: any[], fraseNonScritte = '', blocca = !!fraseNonScritte, inizioBarra = 0): Promise<boolean> => {
        // ITALIANO: Ogni immagine viene riscritta nella SUA cartella (img.dirHandle), non in una
        //           cartella globale: con due cartelle aperte insieme i tag finivano nel posto
        //           sbagliato. Le immagini senza cartella (caricate come file singoli) proseguono
        //           verso il salvataggio di emergenza (download).
        // ENGLISH: Each image is written back into ITS OWN folder (img.dirHandle), not a single
        //          global one: with two folders open at once the tags ended up in the wrong place.
        //          Images with no folder (loaded as individual files) fall through to the download
        //          fallback below.
        const withFolder = imagesToSave.filter(img => img.dirHandle);
        const withoutFolder = imagesToSave.filter(img => !img.dirHandle);
        const savedIds = new Set<string>();
        const failedNames: string[] = [];
        // ITALIANO: le foto offerte come download (anteprima del browser): non sono errori, ma
        //           nemmeno salvate. E quante hanno ora un .txt vuoto, che ferma Kohya.
        // ENGLISH: the photos offered as downloads (browser preview): not errors, but not saved
        //          either. And how many now have an empty .txt, which stops Kohya.
        let scaricate = 0;
        let svuotate = 0;
        // ITALIANO: il .txt che c'e' gia', o null se manca: serve a non CREARE un .txt vuoto.
        // ENGLISH: the .txt already there, or null if missing: used to never CREATE an empty .txt.
        const txtEsistente = async (dir: any, nome: string) => {
            try { return await dir.getFileHandle(nome); }
            catch (e: any) { if (e && e.name === 'NotFoundError') return null; throw e; }
        };
        const total = imagesToSave.length;
        let done = 0;
        const bump = (n = 1) => { done += n; if (total > 0) setImportProgress(Math.min(100, inizioBarra + Math.round((done / total) * (100 - inizioBarra)))); };
        // ITALIANO: due copie della stessa foto (la stessa cartella aperta due volte) con tag DIVERSI
        //           finirebbero nello stesso .txt: vinceva l'ultima scritta, e la card dell'altra
        //           mostrava come salvata una modifica che sul disco non c'era piu'. Non si sceglie
        //           in silenzio: nessuna delle due si scrive, restano da salvare e l'avviso dice di
        //           chiuderne una. Due copie con gli stessi tag si salvano come sempre. Lo stesso vale
        //           per due foto diverse con lo stesso nome (a.png e a.jpg): il .txt e' uno, a.txt.
        //           `chiave` dice dove finisce il .txt; `stessoPosto` confronta due chiavi uguali.
        // ENGLISH: two copies of the same photo (the same folder opened twice) with DIFFERENT tags
        //          would end in the same .txt: the last one written won, and the other one's card
        //          showed as saved an edit that was no longer on disk. No silent pick: neither is
        //          written, both stay to be saved and the notice says to close one. Two copies with
        //          the same tags are saved as always. The same goes for two different photos with the
        //          same name (a.png and a.jpg): there is one .txt, a.txt.
        //          `chiave` says where the .txt ends up; `stessoPosto` compares two equal keys.
        const doppie: string[] = [];
        const inConflitto = async (lista: any[], chiave: (img: any) => string, stessoPosto: (a: any, b: any) => Promise<boolean>) => {
            const perChiave = new Map<string, any[][]>();
            for (const img of lista) {
                const k = chiave(img);
                if (!k) continue;
                const gruppi = perChiave.get(k) || [];
                let gruppo: any[] | null = null;
                for (const g of gruppi) if (await stessoPosto(g[0], img)) { gruppo = g; break; }
                if (gruppo) gruppo.push(img); else gruppi.push([img]);
                perChiave.set(k, gruppi);
            }
            const fuori = new Set<string>();
            for (const gruppi of perChiave.values()) for (const g of gruppi) {
                if (g.length > 1 && new Set(g.map(img => getOrderedTagString(img.tags))).size > 1) g.forEach(img => fuori.add(img.id));
            }
            return fuori;
        };
        // ITALIANO: la coppia MISTA: a.png senza cartella (trascinata o "Carica immagini") e a.jpg con
        //           la cartella ("Carica cartella" della stessa cartella) usano lo stesso a.txt, ma i due
        //           controlli qui sotto guardano un gruppo per volta: con tag diversi a.txt si scriveva
        //           due volte, vinceva l'ultima e tutte e due risultavano salvate. Qui le si confronta
        //           col .txt di arrivo ricavato dal percorso (come txtDiArrivo); una foto con la
        //           cartella senza percorso noto (cartella di rete) resta fuori, come prima.
        // ENGLISH: the MIXED pair: a.png with no folder (dropped or "Load images") and a.jpg with the
        //          folder ("Load folder" of the same folder) use the same a.txt, but the two checks
        //          below look at one group at a time: with different tags a.txt was written twice, the
        //          last one won and both counted as saved. Here they are compared by the target .txt
        //          worked out from the path (as txtDiArrivo); a photo with a folder and no known path
        //          (network folder) stays out, as before.
        const doppieMiste = new Set<string>();
        if (withFolder.length > 0 && withoutFolder.length > 0) {
            const apiPercorsi = (window as any).electronAPI;
            const txtDaPercorso = (img: any) => {
                const p = String((apiPercorsi && typeof apiPercorsi.getPathForFile === 'function' ? apiPercorsi.getPathForFile(img.file) : '') || img.filePath || '');
                if (!p) return '';
                const taglio = Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/')) + 1;
                return (p.slice(0, taglio) + sidecarTagFileName(p.slice(taglio))).toLowerCase();
            };
            const perTxt = new Map<string, any[]>();
            for (const img of withFolder) { const k = txtDaPercorso(img); if (k) perTxt.set(k, [...(perTxt.get(k) || []), img]); }
            for (const img of withoutFolder) {
                const k = txtDaPercorso(img);
                for (const altra of (k && perTxt.get(k)) || []) {
                    if (getOrderedTagString(altra.tags) !== getOrderedTagString(img.tags)) { doppieMiste.add(altra.id); doppieMiste.add(img.id); }
                }
            }
        }

        let allineaGemelli: () => void = () => { };
        if (total > 0) { setIsSaving(true); setImportProgress(inizioBarra); }
        try {
            // ITALIANO: 1) Immagini con una cartella scrivibile: ognuna nel SUO handle di cartella.
            //           Ogni file ha il PROPRIO try/catch: una foto che fallisce (bloccata, permessi,
            //           disco pieno) NON ferma le altre. Prima al primo errore si interrompeva tutto,
            //           le foto gia' scritte non risultavano salvate e le successive non erano tentate.
            // ENGLISH: 1) Images with a writable folder: each into ITS OWN folder handle. Every file
            //          has its OWN try/catch: one failing photo (locked, permissions, disk full) does
            //          NOT stop the others. It used to abort at the first error, leaving already-written
            //          photos unmarked and the rest never attempted.
            if (withFolder.length > 0) {
                showNotification(t.processingFiles, "info");
                // ITALIANO: stessa cartella anche da due handle diversi (due "Carica cartella"): isSameEntry.
                // ENGLISH: the same folder even from two different handles (two "Load folder"): isSameEntry.
                const doppieCartella = await inConflitto(withFolder, img => sidecarTagFileName(img.file.name).toLowerCase(), async (a, b) => {
                    if (a.dirHandle === b.dirHandle) return true;
                    try { return typeof a.dirHandle.isSameEntry === 'function' && await a.dirHandle.isSameEntry(b.dirHandle); } catch { return false; }
                });
                const salvataggio = salvataggioInCartellaRef.current;
                salvataggio.attivo = true;
                for (const img of withFolder) {
                    // ITALIANO: seconda X della finestra (vedi salvataggioInCartellaRef): non si comincia un altro file.
                    // ENGLISH: second X of the window (see salvataggioInCartellaRef): no other file is started.
                    if (salvataggio.chiudi) break;
                    if (doppieCartella.has(img.id) || doppieMiste.has(img.id)) { doppie.push(img.file.name); bump(); continue; }
                    try {
                        const tagString = getOrderedTagString(img.tags);
                        // ITALIANO: lo stesso .txt che l'import rilegge e Kohya usa (vedi sidecarTagFileName).
                        // ENGLISH: the same .txt the import reads back and Kohya uses (see sidecarTagFileName).
                        const fileName = sidecarTagFileName(img.file.name);
                        // ITALIANO: la foto dev'essere ancora nella sua cartella: cancellata o rinominata da
                        //           Esplora file a programma aperto, il suo .txt nasceva orfano (o col nome
                        //           vecchio) sotto "salvato con successo". Cosi' finisce fra le non salvate.
                        //           Come il ramo Electron delle foto sciolte, che controlla l'immagine sul disco.
                        // ENGLISH: the photo must still be in its folder: deleted or renamed in File Explorer
                        //          with the program open, its .txt was born orphaned (or with the old name)
                        //          under "saved successfully". This way it lands among the unsaved ones. Like
                        //          the Electron branch of the loose photos, which checks the image on disk.
                        try { await img.dirHandle.getFileHandle(img.file.name); }
                        catch (e: any) { if (e && e.name === 'NotFoundError') throw e; }
                        // ITALIANO: una foto senza tag non riceve un .txt NUOVO e vuoto: Kohya si
                        //           ferma su un .txt vuoto ("caption file is empty"), non su uno che
                        //           manca (come nell'esportazione). Quello che c'era si svuota davvero.
                        // ENGLISH: a photo with no tags does not get a NEW empty .txt: Kohya stops on
                        //          an empty .txt ("caption file is empty"), not on a missing one (as
                        //          in the export). One that was there is really emptied.
                        const giaSulDisco = await txtEsistente(img.dirHandle, fileName);
                        const fileHandle = giaSulDisco || (tagString === '' ? null : await img.dirHandle.getFileHandle(fileName, { create: true }));
                        if (fileHandle) {
                            let writable: any = null;
                            try {
                                writable = await fileHandle.createWritable();
                                await writable.write(tagString);
                                await writable.close();
                            } catch (errScrittura) {
                                // ITALIANO: create: true crea SUBITO il file da 0 byte, e abort() butta solo il file di
                                //           scambio: il .txt nato adesso restava vuoto accanto alla foto (vedi qui sopra
                                //           perche' ferma Kohya). Si toglie solo quello, e solo se e' davvero vuoto.
                                // ENGLISH: create: true creates the 0-byte file AT ONCE, and abort() throws away only the
                                //          swap file: the .txt just born stayed empty next to the photo (see above why it
                                //          stops Kohya). Only that one is removed, and only when it really is empty.
                                if (writable) { try { await writable.abort(); } catch (_) { } }
                                if (!giaSulDisco) {
                                    try { if ((await fileHandle.getFile()).size === 0) await fileHandle.remove(); } catch (_) { }
                                }
                                throw errScrittura;
                            }
                            if (tagString === '') svuotate++;
                        }
                        savedIds.add(img.id);
                    } catch (err) {
                        console.error('[Salvataggio] impossibile scrivere', img.file.name, err);
                        failedNames.push(img.file.name);
                    }
                    bump();
                }
                // ITALIANO: la seconda X aspettava la fine del file: ora la finestra si chiude. Le foto restano
                //           da salvare e le loro modifiche sono gia' nel backup (vedi allaChiusura).
                // ENGLISH: the second X was waiting for the file to end: the window closes now. The photos stay to be
                //          saved and their edits are already in the backup (see allaChiusura).
                salvataggio.attivo = false;
                if (salvataggio.chiudi) {
                    const chiudi = salvataggio.chiudi;
                    salvataggio.chiudi = null;
                    chiudi();
                    return false;
                }
            }

            // ITALIANO: 2) Immagini senza cartella (caricate con "Carica immagini"): in Electron scrivo
            //           il .txt SUL POSTO accanto all'immagine vera, con esito REALE per ogni file.
            //           Prima degradavano a un download del browser che in Electron apre una finestra
            //           "Salva con nome" annullabile, ma la funzione dava per "salvato" senza sapere se
            //           il file fosse stato scritto: annullare bastava a perdere i tag (e "Salva e
            //           chiudi" cancellava il backup). Ora l'esito e' vero.
            // ENGLISH: 2) Images without a folder (loaded via "Load images"): in Electron write the
            //          .txt IN PLACE next to the real image, with a REAL per-file outcome. They used to
            //          degrade to a browser download which in Electron pops a cancellable "Save as"
            //          dialog, yet the function reported "saved" without knowing whether the file was
            //          written: cancelling was enough to lose the tags (and "Save and close" cleared the
            //          backup). Now the outcome is real.
            const api = (window as any).electronAPI;
            // ITALIANO: le foto senza cartella di una coppia mista con tag diversi non si scrivono (vedi doppieMiste).
            // ENGLISH: the folder-less photos of a mixed pair with different tags are not written (see doppieMiste).
            withoutFolder.forEach(img => { if (doppieMiste.has(img.id)) { doppie.push(img.file.name); bump(); } });
            let remaining = withoutFolder.filter(img => !doppieMiste.has(img.id));
            if (remaining.length > 0 && api && typeof api.getPathForFile === 'function' && typeof api.writeSidecarTags === 'function') {
                showNotification(t.processingFiles, "info");
                // ITALIANO: la chiave e' il .txt di arrivo (cartella + sidecarTagFileName, come nel processo
                //           principale), senza maiuscole come Windows: la stessa foto caricata due volte,
                //           ma anche a.png e a.jpg, finiscono nello stesso a.txt. Prima contava il percorso
                //           dell'immagine: a.png e a.jpg con tag diversi si scrivevano tutte e due nello
                //           stesso a.txt, vinceva l'ultima, e risultavano salvate tutte e due.
                // ENGLISH: the key is the target .txt (folder + sidecarTagFileName, as in the main process),
                //          case-insensitive like Windows: the same photo loaded twice, but also a.png and
                //          a.jpg, end in the same a.txt. It used to be the image path: a.png and a.jpg with
                //          different tags were both written into the same a.txt, the last one won, and both
                //          counted as saved.
                const txtDiArrivo = (img: any) => {
                    const p = String(api.getPathForFile(img.file) || '');
                    if (!p) return '';
                    const taglio = Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/')) + 1;
                    return (p.slice(0, taglio) + sidecarTagFileName(p.slice(taglio))).toLowerCase();
                };
                const doppiePercorso = await inConflitto(remaining, txtDiArrivo, async () => true);
                remaining.forEach(img => { if (doppiePercorso.has(img.id)) doppie.push(img.file.name); });
                bump(doppiePercorso.size);
                remaining = remaining.filter(img => !doppiePercorso.has(img.id));
                const items = remaining.map(img => ({ imagePath: api.getPathForFile(img.file) || '', content: getOrderedTagString(img.tags) }));
                try {
                    const res = await api.writeSidecarTags(items);
                    const flags: boolean[] = Array.isArray(res && res.results) ? res.results : [];
                    remaining.forEach((img, i) => { if (flags[i]) savedIds.add(img.id); else failedNames.push(img.file.name); });
                    // ITALIANO: il processo principale non crea un .txt vuoto nuovo: si e' svuotato
                    //           solo quello di una foto che sul disco aveva dei tag.
                    // ENGLISH: the main process does not create a new empty .txt: only the one of a
                    //          photo that had tags on disk was emptied.
                    svuotate += remaining.filter((img, i) => flags[i] && img.tags.length === 0 && (img.originalTags || []).length > 0).length;
                } catch (err) {
                    console.error('[Salvataggio] scrittura sidecar fallita', err);
                    remaining.forEach(img => failedNames.push(img.file.name));
                }
                bump(remaining.length);
                remaining = [];
            }

            // ITALIANO: 3) Vero ripiego BROWSER (fuori da Electron): un download e' un'ESPORTAZIONE, non
            //           un salvataggio verificato. NON le segno come salvate (originalTags resta) e le
            //           conto come NON riuscite, cosi' "Salva e chiudi" non chiude e non cancella il
            //           backup su file che potrebbero non essere mai stati scritti.
            // ENGLISH: 3) True BROWSER fallback (outside Electron): a download is an EXPORT, not a
            //          verified save. I do NOT mark them saved (originalTags stays) and count them as
            //          NOT succeeded, so "Save and close" won't close nor clear the backup on files that
            //          may never have been written.
            if (remaining.length > 0) {
                showNotification(t.infoSaveFallback, "info");
                for (const img of remaining) {
                    const tagString = getOrderedTagString(img.tags);
                    const blob = new Blob([tagString], { type: 'text/plain' });
                    const url = URL.createObjectURL(blob);
                    try {
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = buildTagFileName(img.file.name);
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                    } finally {
                        URL.revokeObjectURL(url);
                    }
                    bump();
                    // ITALIANO: respiro fra un download e l'altro, il browser non li accetta a raffica
                    // ENGLISH: breathing room between downloads, the browser rejects rapid-fire ones
                    await new Promise(r => setTimeout(r, 300));
                }
                // ITALIANO: contate a parte: offerte come download, non fallite (vedi il messaggio).
                // ENGLISH: counted apart: offered as downloads, not failed (see the message).
                scaricate += remaining.length;
                remaining = [];
            }

            // ITALIANO: le gemelle seguono il .txt scritto, con sopra le loro modifiche (vedi gemelliDelTxt). Si cercano
            //           qui, prima che si riaccenda "Salva": con molte cartelle dagli stessi nomi il confronto passa il
            //           mezzo secondo, le foto scritte non erano ancora segnate e un altro Salva chiedeva
            //           "Sovrascrivere?" per i file appena scritti dal programma.
            // ENGLISH: the twins follow the .txt written, with their own edits on top (see gemelliDelTxt). They are looked
            //          for here, before "Save" comes back on: with many folders using the same names the comparison takes
            //          over half a second, the written photos were not marked yet and another Save asked "Overwrite?"
            //          for the files the program had just written.
            if (savedIds.size > 0) allineaGemelli = await gemelliDelTxt(imagesToSave.filter(s => savedIds.has(s.id)).map(s => ({ id: s.id, tags: s.tags, foto: s })));
        } finally {
            setTimeout(() => { setIsSaving(false); setImportProgress(0); }, 500);
        }

        // ITALIANO: segno come salvati SOLO i file davvero scritti, coi tag dello SNAPSHOT (non quelli
        //           attuali): un tag aggiunto durante il salvataggio non risulta gia' salvato.
        // ENGLISH: mark as saved ONLY the files really written, with the SNAPSHOT tags (not the live
        //          ones): a tag added while saving is not counted as already saved.
        if (savedIds.size > 0) {
            // ITALIANO: segnare i file come salvati non e' un'azione dell'utente: non diventa un
            //           passo della cronologia (Ctrl+Z non tocca originalTags, vedi
            //           withLiveOriginalTags). Prima lo era: il primo Ctrl+Z dopo "Salva" diceva
            //           "Azione annullata" senza cambiare niente, e un salvataggio dopo un Ctrl+Z
            //           cancellava i passi da rifare.
            // ENGLISH: marking the files as saved is not a user action: it does not become a history
            //          step (Ctrl+Z does not touch originalTags, see withLiveOriginalTags). It used to
            //          be one: the first Ctrl+Z after "Save" said "Action undone" without changing
            //          anything, and a save after a Ctrl+Z wiped the steps to redo.
            isUndoRedoAction.current = true;
            setImages(prev => prev.map(img => {
                if (!savedIds.has(img.id)) return img;
                const snap = imagesToSave.find(s => s.id === img.id);
                return snap ? { ...img, originalTags: [...snap.tags] } : img;
            }));
            allineaGemelli();
        }

        // ITALIANO: qualcosa non e' stato salvato (o e' stato solo offerto come download): si torna
        //           FALSE, cosi' "Salva e chiudi" NON chiude e NON cancella il backup anti-crash.
        //           Il messaggio e' fatto di frasi intere: niente salvato, salvate N su M (coi primi
        //           nomi), offerte come download. Prima erano pezzi incollati ("Salvataggio
        //           parziale: 0/5 — non salvate: ..."), "parziale" anche con niente salvato, e i
        //           download dell'anteprima risultavano un errore.
        // ENGLISH: something was not saved (or was only offered as a download): return FALSE, so
        //          "Save and close" does NOT close nor clear the crash backup. The message is made of
        //          whole sentences: nothing saved, N of M saved (with the first names), offered as
        //          downloads. It used to be glued pieces ("Partial save: 0/5 — failed: ..."),
        //          "partial" even with nothing saved, and the preview's downloads showed as an error.
        const primi = failedNames.slice(0, 3).join(', ') + (failedNames.length > 3 ? '…' : '');
        const frasi: string[] = [];
        if (failedNames.length > 0) {
            frasi.push(savedIds.size === 0
                ? t.saveNoneSaved.replace('{names}', () => primi)
                : t.saveSomeFailed.replace('{saved}', String(savedIds.size)).replace('{total}', String(total)).replace('{names}', () => primi));
        }
        // ITALIANO: le copie doppie non scritte (vedi inConflitto), un nome per foto.
        // ENGLISH: the duplicate copies not written (see inConflitto), one name per photo.
        if (doppie.length > 0) {
            const nomi = [...new Set(doppie)];
            frasi.push(t.saveSameFileTwice.replace('{names}', () => nomi.slice(0, 3).join(', ') + (nomi.length > 3 ? '…' : '')));
        }
        if (scaricate > 0) frasi.push(scaricate === 1 ? t.saveDownloadedOne : t.saveDownloadedMany.replace('{n}', String(scaricate)));
        // ITALIANO: con delle foto lasciate fuori (fraseNonScritte) non si dice "salvate con
        //           successo" per poi dire che una non lo e': si dice quanti file sono stati scritti.
        // ENGLISH: with photos left out (fraseNonScritte) it does not say "saved successfully" and
        //          then that one was not: it says how many files were written.
        if (frasi.length === 0) frasi.push(fraseNonScritte ? t.saveWrittenCount.replace('{n}', String(savedIds.size)) : t.successSaveChanges);
        // ITALIANO: un .txt svuotato ferma Kohya: lo si dice, senza bloccare niente.
        // ENGLISH: an emptied .txt stops Kohya: say so, without blocking anything.
        const fraseSvuotate = svuotate === 0 ? '' : svuotate === 1 ? t.saveEmptyCaptionOne : t.saveEmptyCaptionMany.replace('{n}', String(svuotate));
        if (fraseSvuotate) frasi.push(fraseSvuotate);
        // ITALIANO: "Salva e chiudi" la rimostra dopo "Progetto chiuso" (vedi avvisoSalvataggioRef),
        //           insieme alla frase sulle foto lasciate fuori: prima "Progetto chiuso" la copriva e
        //           non si sapeva che a quei .txt la trigger non era arrivata.
        // ENGLISH: "Save and close" shows it again after "Project closed" (see avvisoSalvataggioRef),
        //          together with the sentence on the photos left out: "Project closed" used to cover it
        //          and nobody knew the trigger had not reached those .txt files.
        avvisoSalvataggioRef.current = [fraseSvuotate, fraseNonScritte].filter(Boolean).join(' ');
        if (fraseNonScritte) frasi.push(fraseNonScritte);
        const riuscito = failedNames.length === 0 && scaricate === 0 && doppie.length === 0 && !blocca;
        if (riuscito) soundManager.chime();
        showNotification(frasi.join(' '), (failedNames.length > 0 || doppie.length > 0) ? "error" : (scaricate > 0 || svuotate > 0 || fraseNonScritte) ? "info" : "success");
        return riuscito;
    };

    // ITALIANO: Salva solo le immagini che hanno subito modifiche
    // ENGLISH: Save only the images that have undergone changes
    // ITALIANO: Torna TRUE se non c'era nulla da salvare o se il salvataggio e' riuscito.
    // ENGLISH: Returns TRUE when there was nothing to save or the save succeeded.
    const handleSaveChanges = async (): Promise<boolean> => {
        // ITALIANO: un salvataggio singolo non ha ancora finito (vedi scrittureSingoleRef). FALSE: "Salva e chiudi" non chiude.
        // ENGLISH: a single save has not finished yet (see scrittureSingoleRef). FALSE: "Save and close" does not close.
        if (salvataggioSingoloInCorso()) { showNotification(t.saveWaitForWrite, 'info'); return false; }
        // ITALIANO: NON salvo le foto nel cestino: i loro .txt non vanno scritti su disco (l'utente le
        //           ha escluse dal dataset). Salvo solo le foto attive con modifiche.
        // ENGLISH: do NOT save trashed photos: their .txt must not be written to disk (the user
        //          excluded them from the dataset). Save only active photos with changes.
        // ITALIANO: una foto col .txt non letto all'import conta come modificata solo per i tag messi
        //           apposta su di lei, non per una trigger (vedi fotoDaSalvare); anche allora Salva la
        //           lascia fuori (vedi nonScritte qui sotto): il suo .txt lo sostituiscono solo il
        //           visualizzatore e l'editor dei file di tag.
        // ENGLISH: a photo whose .txt was not read at import counts as modified only for the tags put
        //          on it on purpose, not for a trigger (see fotoDaSalvare); even then Save leaves it out
        //          (see nonScritte below): only the viewer and the tag file editor replace its .txt.
        const modifiedImages = images.filter(img => !img.isTrashed && fotoDaSalvare(img, globalTriggers));
        // ITALIANO: le foto col .txt non letto che hanno in piu' solo la trigger: non contano come da
        //           salvare (fotoDaSalvare) e non si scrivono, ma prima "Salva" diceva "salvate con
        //           successo" senza dire che a loro la trigger non e' arrivata (visto dal vivo).
        // ENGLISH: the photos with an unread .txt whose only extra is the trigger: they do not count as
        //          to be saved (fotoDaSalvare) and are not written, but "Save" used to say "saved
        //          successfully" without saying the trigger did not reach them (seen live).
        const soloTrigger = images.filter(img => !img.isTrashed && txtNonLettoInVigore(img) && !modifiedImages.includes(img)
            && JSON.stringify(img.tags || []) !== JSON.stringify(img.originalTags || [])).map(img => img.file.name);
        if (modifiedImages.length === 0 && soloTrigger.length === 0) { showNotification(t.noChanges, "info"); return true; }
        // ITALIANO: una foto il cui .txt non si e' potuto leggere all'import non si scrive: cosa contiene
        //           non si sa, e un tag aggiunto a tutte, un Incolla o l'AI lo sostituivano coi soli tag
        //           nuovi (vedi txtNonLettoInVigore). Resta da salvare, l'avviso la nomina, e si torna
        //           FALSE: "Salva e chiudi" non chiude. Per sostituirlo apposta: il visualizzatore.
        // ENGLISH: a photo whose .txt could not be read at import is not written: its content is
        //          unknown, and a tag added to all photos, a Paste or the AI replaced it with the new
        //          tags alone (see txtNonLettoInVigore). It stays unsaved, the notice names it, and
        //          FALSE is returned: "Save and close" does not close. To replace it on purpose: the viewer.
        const modificheNonScritte = modifiedImages.filter(img => txtNonLettoInVigore(img)).map(img => img.file.name);
        const nonScritte = [...modificheNonScritte, ...soloTrigger];
        let daScrivere = modifiedImages.filter(img => !txtNonLettoInVigore(img));
        const primi = nonScritte.slice(0, 3).join(', ') + (nonScritte.length > 3 ? '…' : '');
        // ITALIANO: un .txt cambiato sul disco dopo l'apertura (un altro programma): si chiede se
        //           sovrascriverlo (vedi confermaSovrascrittura). Con "no" la foto non si scrive, resta da
        //           salvare, l'avviso la nomina e si torna FALSE: "Salva e chiudi" non chiude. Mentre si
        //           rileggono i .txt e si aspetta la risposta i tasti di scrittura restano spenti (isSaving).
        // ENGLISH: a .txt changed on disk after opening (another program): the user is asked whether to
        //          overwrite it (see confermaSovrascrittura). With "no" the photo is not written, stays
        //          unsaved, the notice names it and FALSE is returned: "Save and close" does not close.
        //          While the .txt files are read back and the answer awaited the write buttons stay off (isSaving).
        // ITALIANO: la rilettura occupa la prima meta' della barra (`barra`), la scrittura il resto (performSave).
        // ENGLISH: the re-read takes the first half of the bar (`barra`), the write the rest (performSave).
        let escluse = new Set<string>();
        let barra = 0;
        if (daScrivere.length > 0) {
            setIsSaving(true); setImportProgress(0); salvaTxtRef.current.attivo = true;
            try { escluse = await confermaSovrascrittura(daScrivere, (fatte, totale) => { barra = Math.round((fatte / totale) * 50); setImportProgress(barra); }); }
            finally { setIsSaving(false); salvaTxtRef.current.attivo = false; }
        }
        const cambiateFuori = daScrivere.filter(img => escluse.has(img.id)).map(img => img.file.name);
        daScrivere = daScrivere.filter(img => !escluse.has(img.id));
        const primiCambiati = cambiateFuori.slice(0, 3).join(', ') + (cambiateFuori.length > 3 ? '…' : '');
        const fraseNonScritte = [
            nonScritte.length === 0 ? ''
                : nonScritte.length === 1 ? t.saveUnreadTxtOne.replace('{names}', () => primi)
                : t.saveUnreadTxtMany.replace('{n}', String(nonScritte.length)).replace('{names}', () => primi),
            cambiateFuori.length === 0 ? ''
                : cambiateFuori.length === 1 ? t.saveTxtChangedOne.replace('{names}', () => primiCambiati)
                : t.saveTxtChangedMany.replace('{n}', String(cambiateFuori.length)).replace('{names}', () => primiCambiati),
        ].filter(Boolean).join(' ');
        const blocca = modificheNonScritte.length > 0 || cambiateFuori.length > 0;
        // ITALIANO: anche qui "Salva e chiudi" rimostra la frase dopo "Progetto chiuso" (vedi avvisoSalvataggioRef).
        // ENGLISH: here too "Save and close" shows the sentence again after "Project closed" (see avvisoSalvataggioRef).
        if (daScrivere.length === 0) { avvisoSalvataggioRef.current = fraseNonScritte; showNotification(fraseNonScritte, "info"); return !blocca; }
        // ITALIANO: comunque vada la scrittura, le aperture ripartono (vedi salvaTxtRef).
        // ENGLISH: however the write goes, the openings start again (see salvaTxtRef).
        salvaTxtRef.current.attivo = true;
        try { return await performSave(daScrivere, fraseNonScritte, blocca, barra); }
        finally { salvaTxtRef.current.attivo = false; salvaTxtRef.current.finiti++; }
    };

    // ITALIANO: Esporta i tag di tutte le immagini del progetto
    // ENGLISH: Export tags for all images in the project
    // ITALIANO: Crea un unico .zip con un .txt per immagine. La barra di avanzamento segue la
    //           compressione, cosi' su dataset grandi si vede che il programma sta lavorando.
    // ENGLISH: Builds a single .zip holding one .txt per image. The progress bar follows the
    //          compression, so on large datasets it is visible that the app is working.
    // ITALIANO: Peso in parole. Serve per far vedere in anticipo quanto pesera' l'archivio:
    //           la differenza fra le due strade e' fra i KB e i GB, e va vista PRIMA di premere.
    // ENGLISH: Human-readable size, shown before starting: the gap between the two roads is
    //          KB against GB, and it has to be visible BEFORE the button is pressed.
    // ITALIANO: in inglese, cinese e giapponese i decimali si scrivono col punto (2.5 GB), nelle altre
    //           lingue con la virgola (2,5 GB).
    // ENGLISH: in English, Chinese and Japanese decimals take a point (2.5 GB), in the other
    //          languages a comma (2,5 GB).
    const formatoPeso = (byte: number): string => {
        if (byte < 1024) return byte + ' B';
        const unita = ['KB', 'MB', 'GB', 'TB'];
        let v = byte / 1024;
        let i = 0;
        while (v >= 1024 && i < unita.length - 1) { v /= 1024; i++; }
        const virgola = (lang === 'en' || lang === 'zh' || lang === 'ja') ? '.' : ',';
        return (v < 10 ? v.toFixed(1) : Math.round(v).toString()).replace('.', virgola) + ' ' + unita[i];
    };

    // ITALIANO: `fraseNonLette` = la frase sulle foto lasciate fuori da handleExportAll perche' il
    //           loro .txt non si e' potuto leggere all'import ('' se nessuna): va nell'avviso finale.
    // ENGLISH: `fraseNonLette` = the sentence on the photos handleExportAll left out because their
    //          .txt could not be read at import ('' if none): it goes into the final notice.
    const exportAllAsZip = async (imagesToExport: any[], conImmagini: boolean, rinomina: boolean, fraseNonLette = ''): Promise<boolean> => {
        setIsSaving(true); setImportProgress(0);
        // ITALIANO: la finestra si sta chiudendo per la seconda X (vedi esportazioneSuDiscoRef): nessun avviso d'errore.
        // ENGLISH: the window is closing because of the second X (see esportazioneSuDiscoRef): no error notice.
        let chiusaDallaX = false;
        try {
            showNotification(t.zipProcessing, "info");
            // ITALIANO: l'elenco delle voci dell'archivio, in ordine. Qui non si legge niente: ogni
            //           foto si legge solo quando tocca a lei, a pezzi, mentre si scrive (scriviZip).
            // ENGLISH: the list of the archive's entries, in order. Nothing is read here: each photo
            //          is read only when its turn comes, in chunks, while writing (scriviZip).
            const voci: VoceZip[] = [];
            // ITALIANO: la foto si rilegge dalla SUA cartella quando tocca a lei. Il file preso
            //           all'import e' un'istantanea: se nel frattempo la foto e' stata ritoccata in un
            //           altro programma, Chromium rifiuta di leggerlo (NotReadableError) e tutta
            //           l'esportazione finiva con un generico "Errore durante la creazione dello ZIP".
            //           Riletta cosi', nell'archivio va la versione di adesso. Senza cartella ("Carica
            //           immagini") o se la foto non c'e' piu', resta l'istantanea: se non si legge,
            //           l'avviso dice quale foto (zipPhotoUnreadable).
            // ENGLISH: the photo is re-read from ITS folder when its turn comes. The file taken at
            //          import is a snapshot: if meanwhile the photo was retouched in another program,
            //          Chromium refuses to read it (NotReadableError) and the whole export ended with a
            //          generic "Error creating ZIP". Re-read this way, the archive gets today's version.
            //          With no folder ("Load images") or if the photo is gone, the snapshot stays: if it
            //          cannot be read, the notice says which photo (zipPhotoUnreadable).
            const fotoAggiornata = (img: any) => (): Promise<Blob> => fileDiAdesso(img);
            // ITALIANO: due foto con lo STESSO nome in sottocartelle diverse (tipico dei dataset LoRA:
            //           10_viso\img.png e 20_corpo\img.png) davano lo stesso nome nell'archivio, e
            //           l'omonimo SOVRASCRIVEVA l'altro: uno dei due .txt spariva in silenzio. Ora, se il nome e'
            //           gia' occupato, distinguo il file con la sua sottocartella (es. "10_viso/img.txt")
            //           o, se serve, con un suffisso numerico; nessun .txt viene piu' perso, e avviso.
            // ENGLISH: two photos with the SAME name in different subfolders (typical LoRA layout:
            //          10_face\img.png and 20_body\img.png) produced the same archive entry name, and
            //          the namesake OVERWROTE the other: one of the two .txt vanished silently. Now,
            //          if the name is already taken, I disambiguate the file with its subfolder (e.g.
            //          "10_face/img.txt") or, if needed, a numeric suffix; no .txt is lost, and I warn.
            // ITALIANO: i nomi si confrontano senza badare alle maiuscole: per Windows A.txt e a.txt
            //           sono lo stesso file, ed estraendo uno prendeva il posto dell'altro (e Kohya
            //           abbinava la foto ai tag sbagliati). Il nome nell'archivio resta com'e'.
            // ENGLISH: names are compared ignoring capitals: to Windows A.txt and a.txt are the same
            //          file, and on extraction one replaced the other (and Kohya paired the photo with
            //          the wrong tags). The name in the archive stays as it is.
            const usedNames = new Set<string>();
            const occupato = (n: string) => usedNames.has(n.toLowerCase());
            // ITALIANO: per ogni nome preso, il nome della cartella della foto che l'ha preso.
            // ENGLISH: for every name taken, the folder name of the photo that took it.
            const cartellaDelNome = new Map<string, string>();
            let collisionCount = 0;
            // ITALIANO: rinominando, il nome e' il posto in fila: 0001, 0002... Le cifre sono
            //           almeno quattro (e' la convenzione dei dataset LoRA) e diventano di piu'
            //           solo se le foto sono piu' di 9999, cosi' i nomi restano in ordine anche
            //           per chi li guarda in una cartella. Cosi' i nomi doppi non esistono proprio.
            // ENGLISH: when renaming, the name is the position in line: 0001, 0002... At least
            //          four digits (the LoRA dataset convention), more only past 9999 photos, so
            //          the names still sort correctly in a folder listing. Duplicate names simply
            //          cannot happen this way.
            const cifre = Math.max(4, String(imagesToExport.length).length);
            let progressivo = 0;
            // ITALIANO: quante foto entrano senza .txt perche' non hanno tag: l'avviso finale lo dice,
            //           altrimenti si addestrerebbero senza descrizione senza che nessuno lo sappia.
            // ENGLISH: how many photos go in without a .txt because they have no tags: the final
            //          notice says so, otherwise they would train without a caption unnoticed.
            let senzaTag = 0;
            // ITALIANO: foto di piu' cartelle aperte una dopo l'altra (10_face, poi 20_body): ognuna e'
            //           alla radice della sua scelta (cartellaRel ""), quindi finivano tutte mescolate
            //           alla radice tranne gli omonimi. Con piu' cartelle scelte ogni foto alla radice
            //           della sua va sotto il nome della sua (cartellaImport); una foto che ha gia' una
            //           sottocartella (char_anna/10_anna) la tiene come primo livello, 10_anna/a.png:
            //           sd-scripts salta char_anna/10_anna. Con una sola l'archivio resta com'era.
            // ENGLISH: photos of several folders opened one after the other (10_face, then 20_body):
            //          each sits at the root of its pick (cartellaRel ""), so they all ended mixed at
            //          the root except the namesakes. With several picked folders each photo at the
            //          root of its pick goes under its folder's name (cartellaImport); a photo that
            //          already has a subfolder (char_anna/10_anna) keeps it as the first level,
            //          10_anna/a.png: sd-scripts skips char_anna/10_anna. With one, as before.
            // ITALIANO: le scelte si contano per apertura (lottoImport), non per nome: char_anna\10_face
            //           e char_bea\10_face hanno lo stesso nome e sembravano una sola, e l'archivio usciva
            //           piatto. Ogni apertura ha il suo nome nell'archivio: la seconda con lo stesso nome
            //           (anche con maiuscole diverse, per Windows e' la stessa cartella) prende un
            //           suffisso che lascia il prefisso N_ di sd-scripts: 10_face_2.
            // ENGLISH: picks are counted per opening (lottoImport), not by name: char_anna\10_face and
            //          char_bea\10_face share the name and looked like one, and the archive came out
            //          flat. Every opening gets its own name in the archive: the second with the same
            //          name (even with different capitals, to Windows it is the same folder) gets a
            //          suffix that keeps sd-scripts' N_ prefix: 10_face_2.
            const sceltaDi = (img: any) => String(img.lottoImport || '') + '\u0000' + String(img.cartellaImport || '');
            // ITALIANO: una foto senza scelta propria ma con lo STESSO oggetto cartella di una foto aperta con
            //           "Carica Cartella" (una foto del cestino collegata alla cartella riaperta, poi
            //           ripristinata) va dove va quella sua "sorella": prima finiva alla radice dell'archivio
            //           appena c'erano due cartelle aperte, e sd-scripts non la leggeva.
            // ENGLISH: a photo with no pick of its own but with the SAME folder object as a photo opened with
            //          "Load Folder" (a trash photo linked to the reopened folder, then restored) goes where
            //          that "sister" goes: it used to end at the archive root as soon as two folders were
            //          open, and sd-scripts did not read it.
            // ITALIANO: riaprendo una cartella l'oggetto e' NUOVO: la foto collegata puo' avere un oggetto
            //           diverso da quello delle sorelle gia' aperte. Si riconosce con isSameEntry.
            // ENGLISH: reopening a folder makes a NEW object: the linked photo can have an object different
            //          from the one of the sisters already open. It is recognised with isSameEntry.
            const sorelle = new Map<any, any>();
            imagesToExport.forEach((img) => { if (img.cartellaImport && img.dirHandle && !sorelle.has(img.dirHandle)) sorelle.set(img.dirHandle, img); });
            const sorellaDi = new Map<any, any>();
            for (const img of imagesToExport) {
                if (img.cartellaImport || !img.dirHandle || sorellaDi.has(img.dirHandle)) continue;
                let trovata = sorelle.get(img.dirHandle) || null;
                if (!trovata && typeof img.dirHandle.isSameEntry === 'function') {
                    for (const [cartella, sorella] of sorelle) {
                        try { if (await img.dirHandle.isSameEntry(cartella)) { trovata = sorella; break; } } catch (_) { /* nel dubbio non la segue / when in doubt it does not follow */ }
                    }
                }
                sorellaDi.set(img.dirHandle, trovata);
            }
            const postoDi = (img: any) => (!img.cartellaImport && img.dirHandle && sorellaDi.get(img.dirHandle)) || img;
            // ITALIANO: una scelta e' una cartella Kohya se il nome e' N_nome E ha foto proprie alla sua radice:
            //           una cartella madre col nome che comincia con una data o un numero (2024_05_anna,
            //           01_anna) contiene solo sottocartelle, e le sue 10_anna devono salire al primo livello.
            // ENGLISH: a pick is a Kohya folder when its name is N_name AND it has photos of its own at its root:
            //          a parent folder whose name starts with a date or a number (2024_05_anna, 01_anna) holds
            //          only subfolders, and its 10_anna folders must go up to the first level.
            // ITALIANO: si contano tutte le foto del progetto, anche quelle nel cestino: con l'unica foto alla
            //           radice di 10_anna nel cestino la cartella sembrava una madre e le sue sottocartelle
            //           salivano al primo livello.
            // ENGLISH: every photo of the project counts, trashed ones too: with 10_anna's only root photo in
            //          the trash the folder looked like a parent and its subfolders went up to the first level.
            const scelteConFotoProprie = new Set<string>();
            [...images, ...imagesToExport].forEach((img) => { const p = postoDi(img); if (p.cartellaImport && !String(p.cartellaRel || '').split(/[\\/]/).some(x => x && x !== '.' && x !== '..')) scelteConFotoProprie.add(sceltaDi(p)); });
            const nomiScelte = new Map<string, string>();
            const nomiPresi = new Set<string>();
            imagesToExport.forEach((img) => {
                const nomeScelta = String(img.cartellaImport || '');
                if (!nomeScelta || nomiScelte.has(sceltaDi(img))) return;
                const base = sanitizeFileName(nomeScelta, '_');
                let nome = base;
                for (let n = 2; nomiPresi.has(nome.toLowerCase()); n++) nome = `${base}_${n}`;
                nomiPresi.add(nome.toLowerCase());
                nomiScelte.set(sceltaDi(img), nome);
            });
            const piuCartelle = nomiScelte.size > 1;
            // ITALIANO: con una sola cartella aperta l'archivio E' quella cartella: un prefisso col suo
            //           nome creerebbe 10_face/10_face/ una volta estratto.
            // ENGLISH: with a single folder opened the archive IS that folder: a prefix with its name
            //          would make 10_face/10_face/ once extracted.
            const sceltaUnica = piuCartelle ? undefined : imagesToExport.find(i => i.cartellaImport);
            const nomeSceltaUnica = sceltaUnica ? sanitizeFileName(String(sceltaUnica.cartellaImport)).toLowerCase() : '';
            imagesToExport.forEach((img) => {
                // ITALIANO: una foto senza tag (solo con "Tag e immagini") entra SENZA .txt: un .txt
                //           vuoto fa fermare l'addestramento di Kohya ("caption file is empty"), uno
                //           che manca no. Il suo nome resta comunque occupato, come per le altre.
                // ENGLISH: an untagged photo (only with "Tags and images") goes in WITHOUT a .txt: an
                //          empty .txt stops Kohya's training ("caption file is empty"), a missing one
                //          does not. Its name stays taken all the same, as for the others.
                const conTag = Array.isArray(img.tags) && img.tags.length > 0;
                if (conImmagini && !conTag) senzaTag++;
                // ITALIANO: la foto torna nella sua sottocartella (cartellaRel, da "Carica cartella"):
                //           10_face/a.txt, 20_body/b.txt. Prima finiva tutto alla radice tranne gli
                //           omonimi, e sd-scripts (train_data_dir) legge solo le cartelle N_nome: le
                //           foto alla radice restavano fuori e i numeri di ripetizioni sparivano. Ogni
                //           pezzo si ripulisce; "", "." e ".." si saltano, cosi' niente esce dall'archivio.
                // ENGLISH: the photo goes back into its subfolder (cartellaRel, from "Load folder"):
                //          10_face/a.txt, 20_body/b.txt. Everything used to land at the root except the
                //          namesakes, and sd-scripts (train_data_dir) only reads N_name folders: the
                //          root photos were left out and the repeat counts vanished. Every part is
                //          cleaned; "", "." and ".." are skipped, so nothing escapes the archive.
                const posto = postoDi(img);
                const pezziRel = String(posto.cartellaRel || '').split(/[\\/]/).filter(p => p && p !== '.' && p !== '..');
                // ITALIANO: sale al primo livello solo una sottocartella Kohya (N_nome) di una cartella madre
                //           che NON e' a sua volta N_nome (char_anna/10_anna). Ogni altra (10_face/old,
                //           anna/closeup, 10_anna/2024_05_mare) resta sotto il nome della sua scelta: prima
                //           old/x.txt si staccava da 10_face, due closeup/ si mescolavano, e una sottocartella
                //           con una data dentro 10_anna saliva e sd-scripts la leggeva con 2024 ripetizioni.
                // ENGLISH: only a Kohya subfolder (N_name) of a parent folder that is NOT itself N_name
                //          (char_anna/10_anna) goes up to the first level. Any other one (10_face/old,
                //          anna/closeup, 10_anna/2024_05_mare) stays under its pick's name: old/x.txt used to
                //          come off 10_face, two closeup/ folders got mixed, and a dated subfolder inside
                //          10_anna went up and sd-scripts read it with 2024 repeats.
                // ITALIANO: un nome che comincia con una data (2024_05_mare, 20240501_mare) non e' N_nome:
                //           nessuno addestra con 2024 ripetizioni, e la cartella sarebbe salita lo stesso.
                // ENGLISH: a name starting with a date (2024_05_mare, 20240501_mare) is not N_name: nobody
                //          trains with 2024 repeats, and the folder would have gone up all the same.
                const nomeKohya = (nome: string) => /^\d+_/.test(nome) && !/^(\d{4}_\d{1,2}(_|$)|\d{8}_)/.test(nome);
                const sceltaKohya = nomeKohya(String(posto.cartellaImport || '')) && scelteConFotoProprie.has(sceltaDi(posto));
                const tieniScelta = piuCartelle && (sceltaKohya || !(pezziRel.length > 0 && nomeKohya(pezziRel[0])));
                const sotto = [tieniScelta ? String(nomiScelte.get(sceltaDi(posto)) || '') : '', ...pezziRel]
                    .filter(p => p && p !== '.' && p !== '..').map(p => sanitizeFileName(p, '_')).join('/');
                // ITALIANO: rinominando, vale lo stesso: il numero (unico in tutto l'archivio, quindi
                //           niente nomi doppi) sta nella sottocartella della foto, 10_face/0001.png.
                //           Prima l'archivio usciva piatto e le cartelle N_nome sparivano in silenzio.
                // ENGLISH: when renaming the same holds: the number (unique across the archive, so
                //          no duplicate names) sits in the photo's subfolder, 10_face/0001.png.
                //          The archive used to come out flat and the N_name folders vanished silently.
                if (rinomina) {
                    progressivo++;
                    const numero = (sotto ? sotto + '/' : '') + String(progressivo).padStart(cifre, '0');
                    const nf = String(img.file.name || '');
                    const pt = nf.lastIndexOf('.');
                    if (conTag) voci.push({ nome: numero + '.txt', dati: getOrderedTagString(img.tags) });
                    voci.push({ nome: numero + (pt > 0 ? nf.slice(pt) : ''), dati: fotoAggiornata(img), etichetta: nf });
                    return;
                }
                // ITALIANO: il .txt dell'archivio si chiama come quello che l'import abbina alla foto
                //           (sidecarTagFileName): estratto accanto a "photo..v2.png" deve essere
                //           "photo..v2.txt", non il nome ripulito "photo.v2.txt", che non si abbinava.
                // ENGLISH: the archive's .txt is named like the one the import pairs with the photo
                //          (sidecarTagFileName): extracted next to "photo..v2.png" it must be
                //          "photo..v2.txt", not the cleaned "photo.v2.txt", which did not pair.
                const baseName =(sotto ? sotto + '/' : '') + sidecarTagFileName(img.file.name);
                let name = baseName;
                if (occupato(name)) {
                    // ITALIANO: l'avviso conta i file rinominati: con le immagini sono due (la foto e il suo .txt).
                    // ENGLISH: the notice counts the renamed files: with images they are two (the photo and its .txt).
                    collisionCount += (conTag ? 1 : 0) + (conImmagini ? 1 : 0);
                    // ITALIANO: con la sottocartella gia' nel nome resta il suffisso numerico.
                    // ENGLISH: with the subfolder already in the name, the numeric suffix remains.
                    // ITALIANO: il nome della cartella serve solo se chi ha preso il nome viene da una
                    //           cartella con un ALTRO nome. a.png e a.jpg della stessa cartella (un solo
                    //           a.txt sul disco) finivano in 10_face/a.png, una cartella nuova col nome
                    //           di quella che e' gia' la radice dell'archivio: resta il suffisso.
                    // ENGLISH: the folder name helps only if whoever took the name comes from a folder
                    //          with ANOTHER name. a.png and a.jpg of the same folder (one a.txt on disk)
                    //          ended up in 10_face/a.png, a new folder named after the one that already
                    //          is the archive's root: the suffix remains.
                    const dir = (!sotto && img.dirHandle && typeof img.dirHandle.name === 'string') ? sanitizeFileName(img.dirHandle.name) : '';
                    if (dir && dir.toLowerCase() !== (cartellaDelNome.get(baseName.toLowerCase()) || '').toLowerCase() && dir.toLowerCase() !== nomeSceltaUnica && !occupato(`${dir}/${baseName}`)) {
                        name = `${dir}/${baseName}`;
                    } else {
                        const dot = baseName.lastIndexOf('.');
                        const stem = dot > 0 ? baseName.slice(0, dot) : baseName;
                        const ext = dot > 0 ? baseName.slice(dot) : '';
                        let n = 2;
                        while (occupato(`${stem} (${n})${ext}`)) n++;
                        name = `${stem} (${n})${ext}`;
                    }
                }
                usedNames.add(name.toLowerCase());
                cartellaDelNome.set(name.toLowerCase(), (img.dirHandle && typeof img.dirHandle.name === 'string') ? sanitizeFileName(img.dirHandle.name) : '');
                if (conTag) voci.push({ nome: name, dati: getOrderedTagString(img.tags) });
                if (conImmagini) {
                    // ITALIANO: la foto prende lo STESSO nome del suo .txt, estensione a parte. Cosi'
                    //           la coppia resta abbinata anche nei casi risolti qui sopra, dove il
                    //           nome e' stato cambiato per non sovrascrivere un omonimo: se il .txt
                    //           e' diventato "10_viso/img.txt", la foto diventa "10_viso/img.png".
                    // ENGLISH: the photo takes the SAME name as its .txt, extension aside. That keeps
                    //          the pair together even in the cases resolved above, where the name was
                    //          changed to avoid overwriting a namesake: if the .txt became
                    //          "10_face/img.txt", the photo becomes "10_face/img.png".
                    const nomeFoto = String(img.file.name || '');
                    const punto = nomeFoto.lastIndexOf('.');
                    const estensione = punto > 0 ? nomeFoto.slice(punto) : '';
                    voci.push({ nome: name.slice(0, -4) + estensione, dati: fotoAggiornata(img), etichetta: nomeFoto });
                }
            });
            // ITALIANO: SCRITTURA A PEZZI, DIRETTAMENTE SUL DISCO. Con le foto un dataset da qualche
            //           migliaio di immagini fa dieci e passa GB: non deve passare dalla memoria.
            //           Prima c'era JSZip, che la promessa non la manteneva: leggeva SUBITO ogni foto
            //           per intero (mentre la finestra di salvataggio era ancora aperta) e le teneva
            //           tutte fino alla fine; la pausa sul flusso frenava solo l'uscita, e la finestra
            //           moriva lo stesso. Ora scriviZip legge ogni foto solo quando tocca a lei, un
            //           pezzo per volta, e aspetta che il pezzo sia sul disco prima di leggere il
            //           successivo; oltre i 4 GB scrive lo ZIP64, che JSZip non sapeva fare.
            //           Nessuna compressione: JPEG e PNG sono gia' compressi, comprimerli costa
            //           minuti e guadagna quasi zero (ed e' quello che il codice faceva gia' prima).
            // ENGLISH: CHUNKED WRITE, STRAIGHT TO DISK. With photos, a dataset of a few thousand images
            //          makes ten-plus GB: it must not go through memory. JSZip used to be here, and it
            //          did not keep that promise: it read every photo WHOLE right away (while the save
            //          dialog was still open) and kept them all to the end; the pause on the stream
            //          only slowed the output, and the window died anyway. Now scriviZip reads each
            //          photo only when its turn comes, one chunk at a time, and waits for the chunk to
            //          be on disk before reading the next; past 4 GB it writes ZIP64, which JSZip could
            //          not do. No compression: JPEG and PNG are already compressed, so compressing
            //          them costs minutes for almost nothing (as the code already did).
            const nomeSuggerito = conImmagini ? 'dataset.zip' : 'tags_all.zip';
            // ITALIANO: avanzamento sui byte: quelli dei .txt e delle foto, noti in anticipo.
            // ENGLISH: progress over bytes: those of the .txt and of the photos, known in advance.
            const totale = voci.reduce((n, v) => n + (typeof v.dati === 'string' ? v.dati.length : 0), 0)
                + (conImmagini ? imagesToExport.reduce((n, img) => n + (img.file && img.file.size ? img.file.size : 0), 0) : 0);
            let fatto = 0;
            let ultimo = -1;
            const avanzamento = (n: number) => {
                fatto += n;
                const percento = Math.min(100, Math.round((fatto / Math.max(1, totale)) * 100));
                if (percento !== ultimo) { ultimo = percento; setImportProgress(percento); }
            };
            const salvaSuDisco = 'showSaveFilePicker' in window;
            if (salvaSuDisco) {
                const handle = await (window as any).showSaveFilePicker({
                    id: 'itm-zip-export',
                    suggestedName: nomeSuggerito,
                    types: [{ description: 'ZIP', accept: { 'application/zip': ['.zip'] } }],
                });
                let writable: any = null;
                esportazioneSuDiscoRef.current = true;
                try {
                    writable = await handle.createWritable();
                    // ITALIANO: dopo la seconda X ogni pezzo si rifiuta: scriviZip si ferma e la pulizia qui sotto gira.
                    // ENGLISH: after the second X every chunk is refused: scriviZip stops and the clean-up below runs.
                    await scriviZip(voci, { write: (pezzo) => { if (interruzioneEsportazioneRef.current) throw new Error('window closing'); return writable.write(pezzo); } }, { onAvanzamento: avanzamento });
                    // ITALIANO: anche close() sta qui dentro: su Windows lo spostamento del file di scambio
                    //           sul file scelto puo' fallire (un altro programma o l'antivirus lo tiene
                    //           aperto), e il dataset.zip da 0 byte restava perche' la pulizia sotto non
                    //           girava. abort() dopo un close() fallito puo' fallire a sua volta: si ignora.
                    // ENGLISH: close() is in here too: on Windows moving the swap file onto the chosen file
                    //          can fail (another program or the antivirus keeps it open), and the 0-byte
                    //          dataset.zip stayed because the clean-up below did not run. abort() after a
                    //          failed close() may fail in turn: it is ignored.
                    await writable.close();
                } catch (errScrittura) {
                    // ITALIANO: si butta via, NON si chiude: close() SALVEREBBE il pezzo scritto
                    //           fin qui, e resterebbe sul disco un dataset.zip troncato che
                    //           sembra buono. abort() butta solo il file di scambio: il file scelto
                    //           l'ha gia' creato (o svuotato) la finestra «Salva», e restava un
                    //           dataset.zip da 0 byte mentre l'avviso dice «non e' stato creato».
                    //           Lo si toglie, ma solo se e' davvero vuoto.
                    // ENGLISH: discard it, do NOT close: close() would SAVE the part written so
                    //          far, leaving a truncated dataset.zip on disk that looks fine.
                    //          abort() throws away only the swap file: the "Save" dialog already
                    //          created (or emptied) the chosen file, and a 0-byte dataset.zip was
                    //          left while the notice says "was not created". It is removed, but
                    //          only when it really is empty.
                    if (writable) { try { await writable.abort(); } catch (_) { } }
                    try {
                        const rimasto = typeof handle.getFile === 'function' ? await handle.getFile() : null;
                        if (rimasto && rimasto.size === 0 && typeof handle.remove === 'function') await handle.remove();
                    } catch (_) { }
                    throw errScrittura;
                } finally {
                    // ITALIANO: scrittura finita, fermata o fallita: se la seconda X aspettava, ora la finestra si chiude.
                    // ENGLISH: write over, stopped or failed: if the second X was waiting, the window now closes.
                    esportazioneSuDiscoRef.current = false;
                    const interruzione = interruzioneEsportazioneRef.current;
                    if (interruzione) {
                        clearTimeout(interruzione.timer);
                        interruzioneEsportazioneRef.current = null;
                        chiusaDallaX = true;
                        permettiChiusuraRef.current = true;
                        window.close();
                    }
                }
            } else {
                // ITALIANO: riserva per i browser senza finestra di salvataggio: l'archivio si
                //           raccoglie in memoria e si scarica (qui non c'e' un file su cui scrivere).
                // ENGLISH: fallback for browsers with no save picker: the archive is gathered in
                //          memory and downloaded (there is no file to write into here).
                const pezzi: Uint8Array[] = [];
                await scriviZip(voci, { write: async (pezzo) => { pezzi.push(pezzo); } }, { onAvanzamento: avanzamento });
                const blob = new Blob(pezzi as BlobPart[], { type: 'application/zip' });
                const url = URL.createObjectURL(blob);
                try {
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = nomeSuggerito;
                    document.body.appendChild(a); a.click(); document.body.removeChild(a);
                } finally {
                    URL.revokeObjectURL(url);
                }
            }
            soundManager.chime();
            // ITALIANO: se c'erano nomi doppi lo dico: i file sono TUTTI nell'archivio (rinominati),
            //           cosi' l'utente sa perche' alcuni .txt hanno un nome diverso dalla loro foto.
            // ENGLISH: if there were duplicate names I say so: all files ARE in the archive (renamed),
            //          so the user knows why some .txt have a different name than their photo.
            // ITALIANO: e le foto senza tag, con una frase intera giusta anche per 1.
            // ENGLISH: and the untagged photos, in a whole sentence that is right for 1 too.
            const avvisoSenzaTag = senzaTag === 0 ? ''
                : ' ' + (senzaTag === 1 ? t.zipUntaggedOne : t.zipUntaggedMany.replace('{n}', String(senzaTag)));
            // ITALIANO: e le foto lasciate fuori perche' il loro .txt non si e' letto (vedi handleExportAll).
            // ENGLISH: and the photos left out because their .txt was not read (see handleExportAll).
            const avvisoNonLette = fraseNonLette ? ' ' + fraseNonLette : '';
            if (collisionCount > 0) {
                showNotification(`${t.zipSuccess}${avvisoSenzaTag}${avvisoNonLette} — ${t.zipNameCollisionWarn.replace('{n}', String(collisionCount))}`, "info");
            } else if (senzaTag > 0 || avvisoNonLette) {
                showNotification(t.zipSuccess + avvisoSenzaTag + avvisoNonLette, "info");
            } else {
                showNotification(t.zipSuccess, "success");
            }
            return true;
        } catch (err: any) {
            // ITALIANO: chiudere la finestra di salvataggio non e' un errore: non si dice niente.
            // ENGLISH: dismissing the save dialog is not an error: stay quiet.
            if (err && err.name === 'AbortError') return false;
            if (chiusaDallaX) return false;
            console.error(err);
            // ITALIANO: una foto che non si legge si nomina, con cosa fare; il resto resta generico.
            // ENGLISH: a photo that cannot be read is named, with what to do; the rest stays generic.
            if (err && err.name === ERRORE_LETTURA_ZIP) showNotification(t.zipPhotoUnreadable.replace('{name}', () => String(err.voce || '')), "error");
            else showNotification(t.zipError, "error");
            return false;
        } finally {
            setTimeout(() => { setIsSaving(false); setImportProgress(0); }, 500);
        }
    };

    // ITALIANO: "Esporta tutti" crea SEMPRE un unico archivio .zip (niente piu' file singoli).
    // ENGLISH: "Export all" ALWAYS creates a single .zip archive (no more one-file-per-image).
    const handleExportAll = () => {
        // ITALIANO: `!img.isTrashed` — le foto messe nel cestino sono state SCARTATE dal dataset:
        //           i loro .txt non devono finire nell'archivio esportato. Mancava, ed era l'unico
        //           punto del codice che non filtrava le cestinate (il salvataggio, la galleria e
        //           le statistiche lo fanno tutti).
        // ENGLISH: `!img.isTrashed` — photos in the trash were DISCARDED from the dataset: their
        //          .txt must not land in the exported archive. This guard was missing here, the one
        //          spot that did not filter the trash (save, gallery and stats all do).
        // ITALIANO: due elenchi. "Solo i tag" prende le foto CON tag (una foto senza tag non ha un
        //           .txt da mettere); "Tag e immagini" prende TUTTE le foto attive. Prima anche lui
        //           prendeva solo quelle con tag: le foto ancora senza tag sparivano dal dataset
        //           esportato, con "archivio creato" come unico messaggio, e se nessuna aveva tag
        //           l'esportazione si rifiutava del tutto.
        // ENGLISH: two lists. "Tags only" takes the photos WITH tags (an untagged photo has no .txt
        //          to put in); "Tags and images" takes ALL active photos. It used to take only the
        //          tagged ones too: the still-untagged photos vanished from the exported dataset,
        //          with "archive created" as the only message, and if none had tags the export
        //          refused altogether.
        // ITALIANO: in fila come nella galleria ("Ordina per"): e' l'ordine che "Rinomina in
        //           sequenza" promette per 0001, 0002... Prima restava quello in memoria (A-Z
        //           dall'import, con in fondo le foto tornate annullando lo svuotamento del cestino).
        // ENGLISH: lined up as in the gallery ("Sort by"): the order "Rename in sequence" promises
        //          for 0001, 0002... It used to stay the in-memory one (A-Z from the import, with the
        //          photos brought back by undoing the trash emptying at the end).
        // ITALIANO: un salvataggio o un'esportazione sta gia' scrivendo: la barra di avanzamento e'
        //           sua, e una seconda operazione la nasconderebbe a meta' (il tasto e' disattivato).
        // ENGLISH: a save or an export is already writing: the progress bar belongs to it, and a
        //          second operation would hide it halfway (the button is disabled).
        if (isSaving) return;
        // ITALIANO: una foto il cui .txt non si e' potuto leggere all'import (vedi txtNonLettoInVigore)
        //           resta fuori, immagine e .txt: in memoria ha solo le trigger di allora, non i suoi
        //           tag veri. Entrava con la sola trigger come didascalia (estratto nella cartella, quel
        //           .txt sostituiva il vero) o senza .txt come "senza tag", sotto un avviso di successo.
        //           L'avviso finale la nomina (fraseNonLette), come fa "Salva Modifiche".
        // ENGLISH: a photo whose .txt could not be read at import (see txtNonLettoInVigore) stays out,
        //          image and .txt: in memory it has only that time's triggers, not its real tags. It went
        //          in with the trigger alone as its caption (extracted into the folder, that .txt replaced
        //          the real one) or with no .txt as "untagged", under a success notice. The final notice
        //          names it (fraseNonLette), as "Save Changes" does.
        const nonCestinate = images.filter(img => !img.isTrashed);
        const nonLette = nonCestinate.filter(img => txtNonLettoInVigore(img)).map(img => img.file.name);
        const primiNonLette = nonLette.slice(0, 3).join(', ') + (nonLette.length > 3 ? '…' : '');
        const fraseNonLette = nonLette.length === 0 ? ''
            : nonLette.length === 1 ? t.exportUnreadTxtOne.replace('{names}', () => primiNonLette)
            : t.exportUnreadTxtMany.replace('{n}', String(nonLette.length)).replace('{names}', () => primiNonLette);
        const attive = applySort(nonCestinate.filter(img => !txtNonLettoInVigore(img)), sortOrder);
        const imagesWithTags = attive.filter(img => img.tags && img.tags.length > 0);

        if (attive.length === 0) {
            return showNotification(fraseNonLette || t.errorNoTagsToExport, "info");
        }

        // ITALIANO: si chiede PRIMA cosa mettere dentro, con numero di file e peso delle due
        //           strade gia' calcolati: la differenza fra le due e' fra KB e GB.
        // ENGLISH: ask FIRST what goes in, with the file count and size of both roads already
        //          worked out: the gap between them is KB against GB.
        const pesoTag = imagesWithTags.reduce((n, img) => n + new Blob([getOrderedTagString(img.tags)]).size, 0);
        const pesoFoto = attive.reduce((n, img) => n + (img.file && img.file.size ? img.file.size : 0), 0);
        setExportChoice({
            imgs: imagesWithTags,
            tutte: attive,
            fraseNonLette,
            riepilogo: {
                soloTag: { file: imagesWithTags.length, peso: formatoPeso(pesoTag) },
                conImmagini: { file: imagesWithTags.length + attive.length, peso: formatoPeso(pesoTag + pesoFoto) },
            },
        });
    };

    // ITALIANO: "Esporta" nella finestra di scelta: ogni strada col suo elenco (vedi handleExportAll).
    //           "Solo i tag" senza nessuna foto con tag non ha niente da mettere: lo si dice.
    // ENGLISH: "Export" in the choice dialog: each road with its own list (see handleExportAll).
    //          "Tags only" with no tagged photo has nothing to put in: say so.
    // ITALIANO: gli elenchi si rifanno dalle foto di adesso, con le regole di handleExportAll: con la
    //           finestra aperta "Tagga tutte con AI" o un'AI via MCP continuano a mettere tag, e le foto
    //           del primo clic uscivano senza .txt (con l'avviso "foto senza tag", ormai falso).
    // ENGLISH: the lists are rebuilt from the photos of now, with handleExportAll's rules: with the
    //          dialog open "Tag all with AI" or an AI through MCP keep adding tags, and the first click's
    //          photos came out without a .txt (under the "untagged photos" notice, false by then).
    const avviaExport = (conImmagini: boolean, rinomina: boolean) => {
        const scelta = exportChoice;
        setExportChoice(null);
        if (!scelta) return undefined;
        const tutte = applySort(images.filter(img => !img.isTrashed && !txtNonLettoInVigore(img)), sortOrder);
        const lista = conImmagini ? tutte : tutte.filter(img => img.tags && img.tags.length > 0);
        const fraseNonLette = String(scelta.fraseNonLette || '');
        if (!lista || lista.length === 0) { showNotification(fraseNonLette ? t.errorNoTagsToExport + ' ' + fraseNonLette : t.errorNoTagsToExport, "info"); return undefined; }
        return exportAllAsZip(lista, conImmagini, rinomina, fraseNonLette);
    };

    // ITALIANO: useCallback (dip. solo dalle trigger word): identita' stabile mentre si modificano i
    //           tag, cosi' passandolo alle card della galleria non le fa ridisegnare tutte.
    // ENGLISH: useCallback (deps only the trigger words): stable identity while editing tags, so
    //          passing it to the gallery cards does not force them all to re-render.
    const updateImageTags = useCallback((id: string, newTags: string[]) => {
        // ITALIANO: Deduplica alla fonte — incollando "sunset, sunset" o simili non si creano tag
        //           doppi (che finirebbero nel .txt esportato e darebbero due pillole con la stessa key React).
        // ENGLISH: Dedupe at the source — pasting "sunset, sunset" etc. must not create duplicate tags
        //          (they would end up in the exported .txt and render two pills with the same React key).
        // ITALIANO: anche "smile" e "Smile" sono doppioni: resta la grafia che c'era gia', o quella
        //           della trigger word (vedi tagCase). Nessun tag viene messo in minuscolo.
        // ENGLISH: "smile" and "Smile" are duplicates too: the spelling already there stays, or the
        //          trigger word's (see tagCase). No tag is lowercased.
        // ITALIANO: le trigger di adesso, non quelle di questo render: «Tagga tutte con AI» e il tag AI di una foto
        //           tengono la funzione del clic per tutta la loro durata, e se intanto «ohwx» diventava «OHWX»
        //           le foto taggate dopo tornavano alla grafia vecchia: nel .txt la trigger finiva in mezzo.
        // ENGLISH: the current triggers, not this render's: "Auto-tag all with AI" and a photo's AI tagging keep the
        //          click's function for their whole duration, and if meanwhile "ohwx" became "OHWX" the photos
        //          tagged afterwards went back to the old spelling: in the .txt the trigger ended up in the middle.
        const triggerAdesso = globalTriggersRef.current;
        const uniqueTags = uniqueTagsIgnoringCase(newTags, triggerAdesso);
        // ITALIANO: Ordine dei tag: prima le trigger word (nell'ordine impostato dall'utente,
        //           convenzione LoRA), poi tutti gli altri in ORDINE ALFABETICO. Vale ovunque,
        //           perche' questo e' l'unico punto in cui i tag di un'immagine vengono scritti.
        // ENGLISH: Tag order: trigger words first (in the user's configured order, LoRA
        //          convention), then everything else ALPHABETICALLY. Applies everywhere, since
        //          this is the single place an image's tags are written.
        const orderedTags = [
            ...triggerAdesso.filter(tag => uniqueTags.includes(tag)),
            ...uniqueTags.filter(tag => !triggerAdesso.includes(tag)).sort((a, b) => a.localeCompare(b))
        ];
        setImages(prev => prev.map(img => img.id === id ? { ...img, tags: orderedTags } : img));
        // ITALIANO: imagesRef si aggiorna subito, come nel percorso MCP: "Salva e chiudi" lo legge appena
        //           finita la scrittura dei .txt, prima del render, e un risultato dell'AI arrivato proprio
        //           allora non si vedeva: il progetto si chiudeva e quei tag si perdevano.
        // ENGLISH: imagesRef is updated at once, as in the MCP path: "Save and close" reads it as soon as
        //          the .txt writing ends, before the render, and an AI result arriving right then was not
        //          seen: the project closed and those tags were lost.
        imagesRef.current = imagesRef.current.map(img => img.id === id ? { ...img, tags: orderedTags } : img);
    }, [globalTriggers]);
    // ITALIANO: il visualizzatore ha scritto il .txt: come in performSave, non e' un passo della cronologia,
    //           e le gemelle seguono il .txt scritto, con sopra le loro modifiche (vedi gemelliDelTxt).
    // ENGLISH: the viewer wrote the .txt: as in performSave, it is not a history step, and the twins
    //          follow the .txt written, with their own edits on top (see gemelliDelTxt).
    const updateOriginalTags = async (id: string, newTags: string[]) => { const allineaGemelli = await gemelliDelTxt([{ id, tags: [...newTags] }]); isUndoRedoAction.current = true; setImages(prev => prev.map(img => img.id === id ? { ...img, originalTags: [...newTags] } : img)); allineaGemelli(); };
    const toggleImageSelection = useCallback((id: string) => setSelectedForBulk(p => p.includes(id) ? p.filter(i => i !== id) : [...p, id]), []);

    // ITALIANO: clic su una miniatura: se c'e' gia' una selezione multipla la aggiunge/toglie,
    //           altrimenti apre la foto. Legge la selezione da un REF, cosi' resta stabile e non fa
    //           ridisegnare tutte le card memorizzate ad ogni cambio di selezione.
    // ENGLISH: click on a thumbnail: if a multi-selection is in progress add/remove it, otherwise
    //          open the photo. Reads the selection from a REF, so it stays stable and does not force
    //          every memoized card to re-render on each selection change.
    const handleCardClick = useCallback((id: string) => {
        if (selectedForBulkRef.current.length > 0) {
            setSelectedForBulk(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
            soundManager.click();
        } else {
            setSelectedImageId(id);
        }
    }, []);

    // ITALIANO: Copia/incolla dei tag direttamente dalle MINIATURE (stesso "appunti"
    //           del visualizzatore). Copia = mette i tag della foto negli appunti;
    //           Incolla = li AGGIUNGE a un'altra foto senza doppioni.
    // ENGLISH: Copy/paste tags straight from the THUMBNAILS (same clipboard as the
    //          viewer). Copy = puts the photo's tags in the clipboard; Paste = ADDS
    //          them to another photo without duplicates.
    const handleCopyThumbTags = useCallback((img: any) => {
        if (!img.tags || img.tags.length === 0) { showNotification(t.noTagsToCopy, 'info'); return; }
        setCopiedTags([...img.tags]);
        showNotification(`${t.tagsCopiedNotif} (${img.tags.length})`, 'success');
        soundManager.click();
    }, [t]);
    const handlePasteThumbTags = useCallback((img: any) => {
        if (!copiedTags || copiedTags.length === 0) return;
        // ITALIANO: la foto ha gia' tutti i tag copiati (a parte le maiuscole): non si dice "incollati".
        // ENGLISH: the photo already has every copied tag (apart from case): do not say "pasted".
        if (countNewTagsIgnoringCase(img.tags || [], copiedTags) === 0) { showNotification(t.tagsPasteNothingNew, 'info'); return; }
        updateImageTags(img.id, [...new Set([...(img.tags || []), ...copiedTags])]);
        showNotification(t.tagsPastedNotif, 'success');
        soundManager.pop();
    }, [copiedTags, updateImageTags, t]);

    // ITALIANO: Seleziona TUTTE le foto visibili; se sono gia' tutte selezionate, le deseleziona.
    //           Agisce SOLO sulle visibili: le eventuali selezioni nascoste dalla ricerca restano
    //           intatte, esattamente come fa "Inverti selezione". Prima il tasto sostituiva l'intera
    //           selezione (o la svuotava del tutto), quindi con un filtro attivo bastava un clic per
    //           perdere senza preavviso decine di foto scelte a mano e non piu' visibili.
    // ENGLISH: Select ALL visible photos; if they are all already selected, deselect them. It acts
    //          ONLY on the visible ones: any selection hidden by the search stays untouched, exactly
    //          like "Invert selection". The button used to replace the whole selection (or empty it),
    //          so with a filter active one click silently dropped dozens of hand-picked photos that
    //          were no longer visible.
    const toggleSelectAll = () => {
        const visibleIds = displayedImages.map(img => img.id);
        const allSelected = visibleIds.length > 0 && visibleIds.every(id => selectedForBulkSet.has(id));
        setSelectedForBulk(prev => {
            const visibleSet = new Set(visibleIds);
            const hiddenSelected = prev.filter(id => !visibleSet.has(id));
            return allSelected ? hiddenSelected : [...hiddenSelected, ...visibleIds];
        });
        soundManager.pop();
    };

    // ITALIANO: INVERTE la selezione sulle immagini VISIBILI (quelle mostrate/filtrate): quelle
    //           selezionate si deselezionano e viceversa. Utile dopo una ricerca per tag.
    // ENGLISH: INVERTS the selection over the VISIBLE images (those shown/filtered): selected ones
    //          get deselected and vice versa. Handy after a tag search.
    const invertSelection = () => {
        const visibleIds = displayedImages.map(img => img.id);
        setSelectedForBulk(prev => {
            const prevSet = new Set(prev);
            // ITALIANO: tengo eventuali selezioni non visibili (fuori dal filtro) e inverto le visibili.
            // ENGLISH: keep any non-visible selections (outside the filter) and invert the visible ones.
            const hiddenSelected = prev.filter(id => !visibleIds.includes(id));
            const invertedVisible = visibleIds.filter(id => !prevSet.has(id));
            return [...hiddenSelected, ...invertedVisible];
        });
        soundManager.pop();
    };

    // ITALIANO: Chiude il PROGETTO ATTUALE: toglie tutte le foto E cancella tutti i tag,
    //           riportando l'app come appena aperta. Se ci sono modifiche non salvate lo
    //           segnala prima. Non tocca i file su disco (le foto e i .txt restano dove sono).
    // ENGLISH: Closes the CURRENT PROJECT: removes all photos AND clears all tags, bringing
    //          the app back to its just-opened state. Warns first if there are unsaved
    //          changes. Does not touch files on disk (photos and .txt stay where they are).
    // ITALIANO: Chiusura vera e propria. Separata perche' la usano entrambe le strade:
    //           la conferma semplice (niente da salvare) e la finestra a tre scelte.
    // ENGLISH: The actual close. Split out because both paths use it: the simple
    //          confirmation (nothing to save) and the three-choice dialog.
    const closeProjectNow = () => {
        // ITALIANO: un progetto nuovo: i lavori del cestino ancora in corso non lo toccano (vedi progettoGenRef).
        // ENGLISH: a new project: trash jobs still running do not touch it (see progettoGenRef).
        progettoGenRef.current++;
        // ITALIANO: ferma un eventuale batch AI in corso, poi azzera TUTTO
        // ENGLISH: stop any running AI batch, then clear EVERYTHING
        aiCancelRequestedRef.current = true;
        setAiCancelRequested(true);
        aiAbortControllerRef.current?.abort();
        // ITALIANO: e il conto di fine lavoro dell'AI esterna (server MCP): senza, a progetto chiuso il
        //           semaforo restava giallo fino a 30 s e poi suonava il segnale di fine lavoro. Una
        //           chiamata dell'AI arrivata dopo lo fa ripartire da sola.
        // ENGLISH: and the external AI's end-of-work count (MCP server): without it, with the project
        //          closed the light stayed yellow up to 30 s and then the end-of-work chime played. An AI
        //          call arriving afterwards restarts it by itself.
        mcpFineRef.current?.ferma();
        // ITALIANO: dal backup anti-crash escono le cartelle di questo progetto, non quelle mai
        //           riaperte dopo un crash (vedi backupDopoChiusura). Prima si cancellava tutto.
        // ENGLISH: this project's folders leave the crash backup, not those never reopened after a
        //          crash (see backupDopoChiusura). Everything used to be removed.
        backupDopoChiusura(localStorage, imagesRef.current, fotoChiuseRef.current.values());
        fotoChiuseRef.current.clear();
        // ITALIANO: libera le anteprime, altrimenti restano in memoria per tutta la sessione
        //           (con 2000 foto sono centinaia di MB che non tornano piu' indietro).
        // ENGLISH: free the thumbnails, otherwise they stay in memory for the whole session
        //          (with 2000 photos that is hundreds of MB that never come back).
        releaseThumbnails(images);
        // ITALIANO: anche quelle delle foto chiuse con la X o cancellate per sempre, che
        //           nell'elenco non ci sono piu'.
        // ENGLISH: also those of the photos closed with the X or deleted for good, which are no
        //          longer in the list.
        liberaAnteprimeProgetto();
        // ITALIANO: l'annullamento dello svuotamento appartiene a QUESTO progetto: se sopravvivesse,
        //           il tasto comparirebbe nel progetto successivo e ci infilerebbe le foto di
        //           quello chiuso. Le sue anteprime si liberano come tutte le altre.
        // ENGLISH: undoing the emptying belongs to THIS project: if it survived, the button would
        //          appear in the next project and push the closed project's photos into it.
        //          Its thumbnails are freed like all the others.
        if (ultimoSvuotamento) releaseThumbnails(ultimoSvuotamento.voci.map((v: any) => v.img));
        setUltimoSvuotamento(null);
        // ITALIANO: la galleria vuota e' un passo della cronologia: con "Salva e chiudi" il salvataggio ha
        //           appena acceso questa bandierina, il passo non si registrava e nel progetto dopo Ctrl+Z
        //           non annullava l'importazione.
        // ENGLISH: the empty gallery is a history step: with "Save and close" the save has just turned this
        //          flag on, the step was not recorded and in the next project Ctrl+Z did not undo the import.
        isUndoRedoAction.current = false;
        setImages([]);
        setGlobalTriggers([]);
        setSelectedForBulk([]);
        setStagedBulkTags([]);
        setCustomProjectTags([]);
        setDirHandle(null);
        setSelectedImageId(null);
        setCopiedTags(null);
        // ITALIANO: anche le ricerche: con la parola rimasta nella casella la cartella aperta dopo
        //           compariva filtrata, anche vuota ("0 / 40").
        // ENGLISH: the searches too: with the word left in the box the folder opened next showed
        //          filtered, even empty ("0 / 40").
        setTagSearch('');
        setBulkSearch('');
        // ITALIANO: azzera anche la cronologia: senza questo, dopo aver chiuso il progetto un
        //           Ctrl+Z riportava indietro tutte le foto ma ormai scollegate dalla cartella,
        //           e i salvataggi successivi non toccavano piu' i file originali.
        // ENGLISH: also clear the undo history: without this, after closing the project a Ctrl+Z
        //          brought every photo back but detached from its folder, so later saves no longer
        //          touched the original files.
        setHistory([]);
        setHistoryIndex(-1);
        discoNotoRef.current.clear();
        soundManager.chime();
        showNotification(t.closeAllDone, 'success');
    };

    const handleCloseProject = () => {
        if (images.length === 0) return;
        // ITALIANO: stessa regola di handleSaveChanges: le foto nel cestino non si salvano, quindi
        //           non contano. Prima contavano qui e non li': "ci sono modifiche non salvate",
        //           poi "Salva e chiudi" rispondeva "Nessuna modifica da salvare."
        // ENGLISH: same rule as handleSaveChanges: trashed photos are never saved, so they do not
        //          count. They used to count here and not there: "there are unsaved changes",
        //          then "Save and close" answered "No changes to save."
        const hasUnsaved = images.some(img => !img.isTrashed && fotoDaSalvare(img, globalTriggers));

        // ITALIANO: Con modifiche non salvate si sceglie fra TRE strade: salvare e chiudere,
        //           chiudere buttando via le modifiche, oppure annullare.
        // ENGLISH: With unsaved changes the user picks between THREE paths: save and close,
        //          close discarding the changes, or cancel.
        if (hasUnsaved) {
            setSaveCloseDialog({ isOpen: true, isSaving: false });
            return;
        }

        // ITALIANO: Niente da salvare: basta la conferma semplice di sempre.
        // ENGLISH: Nothing to save: the usual simple confirmation is enough.
        setConfirmDialog({
            isOpen: true,
            title: t.closeAllTitle,
            message: t.closeAllMsg,
            onConfirm: () => {
                // ITALIANO: mentre la conferma era aperta un'AI ("Tagga tutte con AI" o via MCP) puo' aver
                //           cambiato dei tag: chiudere li buttava senza chiedere di salvarli. Si passa alla
                //           finestra a tre scelte.
                // ENGLISH: while the confirmation was open an AI ("AI tag all" or over MCP) may have changed
                //          some tags: closing threw them away without asking to save them. The
                //          three-choice dialog takes over.
                if (imagesRef.current.some(img => !img.isTrashed && fotoDaSalvare(img, globalTriggersRef.current))) {
                    setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: () => {}, onCancel: () => {} });
                    setSaveCloseDialog({ isOpen: true, isSaving: false });
                    showNotification(t.closeNewChangesMeanwhile, 'info');
                    return;
                }
                closeProjectNow();
                setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: () => {}, onCancel: () => {} });
            },
            onCancel: () => setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: () => {}, onCancel: () => {} })
        });
    };

    // ITALIANO: Tasto VERDE "Salva e chiudi". Se il salvataggio fallisce (es. cartella non
    //           piu' accessibile) il progetto NON viene chiuso e la finestra resta aperta,
    //           cosi' non si perdono i tag: l'errore lo segnala gia' performSave.
    // ENGLISH: GREEN "Save and close" button. If saving fails (e.g. folder no longer
    //          reachable) the project is NOT closed and the dialog stays open, so no tags
    //          are lost: performSave already reports the error.
    const handleSaveAndCloseProject = async () => {
        // ITALIANO: un'esportazione sta ancora scrivendo: un salvataggio adesso le spegnerebbe la
        //           barra a meta' (vedi isSavingRef). La finestra resta aperta e si riprova dopo.
        // ENGLISH: an export is still writing: a save now would switch its bar off halfway (see
        //          isSavingRef). The dialog stays open and the user tries again later.
        if (isSavingRef.current) {
            showNotification(t.saveWaitForWrite, 'info');
            return;
        }
        // ITALIANO: una finestra di conferma rimasta aperta sotto questa (per esempio «Svuota cestino?», poi la
        //           X della finestra: la finestra a tre scelte, z-[500], la copre) si annulla prima di salvare,
        //           come col suo Annulla. Restava nascosta: Salva non chiedeva «Sovrascrivere?» per non coprirla
        //           (vedi confermaSovrascrittura), i .txt cambiati da fuori valevano "no" e la finestra non si
        //           chiudeva. La domanda «Sovrascrivere?» del visualizzatore (sopra) si vede gia' e resta.
        // ENGLISH: a confirm dialog left open under this one (for example "Empty trash?", then the window's X:
        //          the three-choice dialog, z-[500], covers it) is cancelled before saving, as its Cancel does.
        //          It stayed hidden: Save did not ask "Overwrite?" so as not to cover it (see
        //          confermaSovrascrittura), the .txt files changed from outside counted as "no" and the dialog
        //          did not close. The viewer's "Overwrite?" question (sopra) is already in view and stays.
        const nascosta = confirmDialogRef.current;
        if (nascosta && nascosta.isOpen && !nascosta.sopra) nascosta.onCancel();
        setSaveCloseDialog({ isOpen: true, isSaving: true });
        avvisoSalvataggioRef.current = '';
        let saved = false;
        try {
            saved = await handleSaveChanges();
        } catch (err) {
            // ITALIANO: senza questo, un errore imprevisto lasciava la finestra con i tre tasti
            //           disabilitati per sempre, bloccando l'app sopra il progetto.
            // ENGLISH: without this, an unexpected error left the dialog with all three buttons
            //          disabled forever, freezing the app on top of the project.
            console.error('[Chiudi progetto] salvataggio fallito:', err);
            showNotification(t.errorSaveGen || t.dirError, 'error');
            saved = false;
        }
        if (!saved) {
            setSaveCloseDialog({ isOpen: true, isSaving: false });
            return;
        }
        // ITALIANO: mentre i .txt si scrivevano un'AI ("Tagga tutte con AI" o via MCP) puo' aver cambiato
        //           altri tag: Salva ha scritto le foto com'erano al clic (`images`), e chiudere adesso
        //           buttava i tag arrivati dopo, con "Modifiche salvate con successo!" a schermo. Conta
        //           solo una foto con tag diversi da quelli del clic: imagesRef si aggiorna dopo il
        //           render, e le foto appena salvate possono avere li' ancora l'originalTags vecchio.
        // ENGLISH: while the .txt files were being written an AI ("AI tag all" or over MCP) may have
        //          changed other tags: Save wrote the photos as they were at the click (`images`), and
        //          closing now threw away the tags that came later, with "Changes saved successfully!"
        //          on screen. Only a photo whose tags differ from the click's counts: imagesRef updates
        //          after the render, and the photos just saved may still carry the old originalTags there.
        const alClic = new Map(images.map(img => [img.id, img]));
        const cambiateDopo = imagesRef.current.some(img => {
            if (img.isTrashed || !fotoDaSalvare(img, globalTriggersRef.current)) return false;
            const prima = alClic.get(img.id);
            return !prima || JSON.stringify(prima.tags || []) !== JSON.stringify(img.tags || []);
        });
        if (cambiateDopo) {
            setSaveCloseDialog({ isOpen: true, isSaving: false });
            // ITALIANO: dopo un punto a larghezza piena (cinese, giapponese) niente spazio fra le due frasi.
            // ENGLISH: after a full-width full stop (Chinese, Japanese) no space between the two sentences.
            const fraseChiusura = t.closeNewChangesMeanwhile;
            const avvisoSalvataggio = avvisoSalvataggioRef.current;
            showNotification(avvisoSalvataggio ? fraseChiusura + (/[。！？]$/.test(fraseChiusura) ? '' : ' ') + avvisoSalvataggio : fraseChiusura, 'info');
            return;
        }
        setSaveCloseDialog({ isOpen: false, isSaving: false });
        closeProjectNow();
        // ITALIANO: il salvataggio ha svuotato dei .txt: l'avviso resta a schermo invece di "Progetto
        //           chiuso" (vedi avvisoSalvataggioRef). Il progetto chiuso si vede gia'.
        // ENGLISH: the save emptied some .txt files: the warning stays on screen instead of "Project
        //          closed" (see avvisoSalvataggioRef). The closed project is already in view.
        if (avvisoSalvataggioRef.current) showNotification(avvisoSalvataggioRef.current, 'info');
        chiudiFinestraSeRichiesto();
    };

    // ITALIANO: "Chiudi senza salvare" e Annulla della finestra a tre scelte. Annulla dimentica anche
    //           che la domanda era nata dalla X: la finestra resta aperta.
    // ENGLISH: "Close without saving" and Cancel of the three-choice dialog. Cancel also forgets that
    //          the question came from the X: the window stays open.
    const handleDiscardAndClose = () => {
        // ITALIANO: una conferma rimasta aperta sotto questa finestra (per esempio «Elimina per sempre») parla del
        //           progetto che si chiude: si chiude con lui (vedi handleSaveAndCloseProject). Restava a schermo e il
        //           suo tasto non faceva niente. La domanda «Sovrascrivere?» (sopra) aspetta una risposta e resta.
        // ENGLISH: a confirmation left open under this dialog (for example "Delete for good") is about the project
        //          being closed: it closes with it (see handleSaveAndCloseProject). It stayed on screen and its button
        //          did nothing. The "Overwrite?" question (sopra) waits for an answer and stays.
        const nascosta = confirmDialogRef.current;
        if (nascosta && nascosta.isOpen && !nascosta.sopra) setConfirmDialog(prev => ({ ...prev, isOpen: false }));
        setSaveCloseDialog({ isOpen: false, isSaving: false });
        closeProjectNow();
        chiudiFinestraSeRichiesto();
    };

    const handleCancelClose = () => {
        chiusuraFinestraRef.current = false;
        setSaveCloseDialog({ isOpen: false, isSaving: false });
    };

    // ITALIANO: Tagga la singola immagine via Gemini API
    // ENGLISH: Tag a single image via Gemini API
    const handleAITagSingle = useCallback(async (imageId: string): Promise<number> => {
        if (!aiEnabled) return 0;
        if (!geminiApiKey) { setIsApiKeyDialogOpen(true); return 0; }
        const img = images.find(i => i.id === imageId);
        if (!img) return 0;
        setIsAIBusy(true);
        // ITALIANO: l'AI spenta o la chiave tolta o cambiata mentre Google risponde fermano la richiesta:
        //           il risultato si scarta in silenzio, come fa "Tagga tutte". Prima i tag arrivavano lo
        //           stesso, con il suono e il verde "Tag generati: N".
        // ENGLISH: the AI turned off or the key removed or changed while Google answers stop the request:
        //          the result is dropped silently, as "Auto-tag all" does. The tags used to arrive anyway,
        //          with the chime and the green "Tags generated: N".
        const controller = new AbortController();
        aiSingolaControllerRef.current = controller;
        const fermata = () => controller.signal.aborted || !aiEnabledRef.current || geminiApiKeyRef.current !== geminiApiKey;
        try {
            // ITALIANO: la foto intera, non img.file: il servizio la rilegge dalla sua cartella (vedi fileDiAdesso).
            // ENGLISH: the whole photo, not img.file: the service re-reads it from its folder (see fileDiAdesso).
            const tags = await getGeminiTags(img, {
                apiKey: geminiApiKey,
                modelName: aiModel,
                maxTags: aiMaxTags,
                customPrompt: aiCustomPrompt,
                signal: controller.signal,
            });
            if (fermata()) {
                console.log('[AI] single: AI turned off or key removed/changed during the request, result discarded');
                return 0;
            }
            // ITALIANO: Merge sui tag LIVE (via imagesRef), non sullo snapshot pre-richiesta:
            //           i tag modificati a mano durante l'attesa non vengono persi
            // ENGLISH: Merge against LIVE tags (via imagesRef), not the pre-request snapshot:
            //          tags edited manually while waiting are not lost
            const live = imagesRef.current.find(i => i.id === imageId);
            // ITALIANO: la foto non c'e' piu' (chiusa con la X, "Chiudi progetto", Reset) mentre Google
            //           rispondeva: il risultato si scarta, come fa "Tagga tutte" (removedMidRequest).
            //           Prima comparivano il suono e il verde "Tag generati: N" senza nessun tag messo.
            // ENGLISH: the photo is gone (closed with the X, "Close project", Reset) while Google was
            //          answering: the result is dropped, as "Auto-tag all" does (removedMidRequest).
            //          The chime and the green "Tags generated: N" used to appear with no tag applied.
            if (!live) {
                console.log('[AI] single: photo removed during the request, result discarded');
                return 0;
            }
            const baseTags: string[] = live.tags;
            const merged = [...new Set([...baseTags, ...tags])];
            // ITALIANO: si contano solo i tag che la foto riceve davvero (vedi countNewTagsIgnoringCase).
            // ENGLISH: only the tags the photo really gets are counted (see countNewTagsIgnoringCase).
            const added = countNewTagsIgnoringCase(baseTags, tags);
            // ITALIANO: solo tag gia' presenti: la foto non si tocca (updateImageTags ne cambierebbe l'ordine e
            //           risulterebbe da salvare).
            // ENGLISH: only tags already there: the photo is left alone (updateImageTags would change their order
            //          and it would count as unsaved).
            if (added > 0) updateImageTags(imageId, merged);
            soundManager.chime();
            showNotification(t.aiTagsGenerated.replace('{n}', String(added)), 'success');
            return added;
        } catch (e: any) {
            if (fermata()) {
                console.log('[AI] single: request stopped (AI turned off or key removed/changed)');
                return 0;
            }
            console.error('AI tag failed', e);
            const { kind, quotaGiorno, creditoFinito, progetto, daVerificare } = classifyGeminiError(e);
            if (kind === 'invalid_key') setIsApiKeyDialogOpen(true);
            // ITALIANO: `invalid_key` e' il caso piu' frequente di tutti — la chiave sbagliata o
            //           scaduta — ed era l'unico che cadeva sul messaggio grezzo di Google, sempre
            //           in inglese, in tutte e 9 le lingue. La traduzione esisteva gia' (`aiKeyInvalid`,
            //           usata nella finestra della chiave): mancava solo qui.
            // ENGLISH: `invalid_key` is the most common case of all - a wrong or expired key - and it
            //          was the only one falling through to Google's raw message, always in English, in
            //          all 9 languages. The translation already existed (`aiKeyInvalid`, used in the
            //          key dialog): it was simply never used here.
            const friendly = kind === 'invalid_key'
                ? (t.aiKeyInvalid || 'API key not valid')
                // ITALIANO: API Gemini spenta, progetto sospeso o da verificare: non e' la fatturazione (`progetto`).
                // ENGLISH: Gemini API turned off, project suspended or to be verified: it is not billing (`progetto`).
                : kind === 'billing_required'
                ? (daVerificare ? t.aiProjectToVerify : progetto ? t.aiProjectRefused : (t.aiBillingRequired || 'This model requires billing enabled on your Google Cloud project.'))
                : kind === 'rate_limit'
                ? (creditoFinito ? t.aiCreditExhausted : quotaGiorno ? t.aiDailyQuota : (t.aiRateLimit || 'Rate limit exceeded. Wait a moment or upgrade tier.'))
                : kind === 'model_unavailable'
                ? (t.aiModelUnavailable || 'Model unavailable for your account.')
                // ITALIANO: Google sovraccarico e foto rifiutata dal filtro: frasi tradotte, non il
                //           JSON grezzo di Google (e niente suono o messaggio verde di successo).
                // ENGLISH: Google overloaded and photo refused by the filter: translated sentences,
                //          not Google's raw JSON (and no success chime or green message).
                : kind === 'busy'
                ? t.aiServerBusy
                : kind === 'blocked'
                ? t.aiResponseBlocked
                // ITALIANO: tutto il resto (rete assente, attesa scaduta, una richiesta che Google non
                //           accetta) mostrava il testo grezzo, in inglese in tutte le lingue: ora una
                //           frase tradotta. Una foto che non si puo' mandare (vuota, oltre 20 MB, in un
                //           formato illeggibile) lo dice. Il testo vero resta nella console (sopra).
                // ENGLISH: everything else (no network, timeout, a request Google does not accept)
                //          showed the raw text, in English in every language: now a translated
                //          sentence. A photo that cannot be sent (empty, over 20 MB, in an unreadable
                //          format) says so. The real text stays in the console (above).
                // ITALIANO: dati nascosti che non si sanno togliere (la foto non parte, decisione del
                //           16/10/2026) e foto che non si legge piu' hanno una frase loro.
                // ENGLISH: hidden data that cannot be removed (the photo is not sent) and a photo that
                //          can no longer be read have their own sentence.
                : e?.geminiKind === 'photo'
                ? (e?.motivoFoto === 'metadati' ? t.aiPhotoHiddenData : e?.motivoFoto === 'illeggibile' ? t.aiPhotoUnreadable : t.aiPhotoNotSupported)
                : t.aiRequestFailed;
            showNotification(`${t.aiError || 'AI Error'}: ${friendly}`, 'error');
            // ITALIANO: il modello non esiste piu': invece di lasciare l'AI rotta finche'
            //           qualcuno non va a cambiarla a mano, si cerca subito il sostituto.
            // ENGLISH: the model is gone: rather than leaving the AI broken until someone goes
            //          and changes it by hand, look for the replacement right away.
            if (kind === 'model_unavailable') setRiparaModello({ modello: aiModel });
            return 0;
        } finally {
            if (aiSingolaControllerRef.current === controller) aiSingolaControllerRef.current = null;
            setIsAIBusy(false);
        }
    }, [aiEnabled, geminiApiKey, aiModel, aiMaxTags, aiCustomPrompt, images, t, updateImageTags]);

    // ITALIANO: Richiesta di annullamento del bulk tagging — viene letta dai cicli e dagli sleep.
    //           Aggiorna sia il ref (per il loop async) che lo state (per re-render del pulsante).
    // ENGLISH: Cancel request for bulk tagging — read by loops and sleeps.
    //          Updates both the ref (for the async loop) and state (to re-render the button).
    const handleCancelAITagging = useCallback(() => {
        aiCancelRequestedRef.current = true;
        setAiCancelRequested(true);
        // ITALIANO: Abortisce anche l'eventuale richiesta HTTP in volo (altrimenti su rete bloccata si resterebbe appesi)
        // ENGLISH: Also aborts any in-flight HTTP request (otherwise a stalled connection would hang forever)
        aiAbortControllerRef.current?.abort();
    }, []);

    // ITALIANO: Tagga tutte le immagini con throttle adattivo (mira aiRpm) + retry su rate-limit.
    //           Supporta skip immagini già taggate e annullamento via aiCancelRequestedRef.
    // ENGLISH: Tag every image with adaptive throttle (targets aiRpm) + retry on rate-limit.
    //          Supports skipping already-tagged images and cancel via aiCancelRequestedRef.
    const handleAITagAll = useCallback(async () => {
        if (!aiEnabled || images.length === 0 || isGlobalAITagging) return;
        if (!geminiApiKey) { setIsApiKeyDialogOpen(true); return; }
        aiCancelRequestedRef.current = false;
        setAiCancelRequested(false);
        // ITALIANO: il progetto del lotto: Chiudi progetto e Reset lo cambiano (vedi la fine).
        // ENGLISH: the batch's project: Close project and Reset change it (see the end).
        const progetto = progettoGenRef.current;
        // ITALIANO: Controller per abortire le richieste HTTP in volo quando l'utente annulla
        // ENGLISH: Controller to abort in-flight HTTP requests when the user cancels
        aiAbortControllerRef.current = new AbortController();
        const batchSignal = aiAbortControllerRef.current.signal;
        const lotto = ++aiLottoRef.current;
        // ITALIANO: si parte dalle sole foto in galleria. Quelle gia' nel cestino dell'app (scartate dal
        //           dataset) contavano nel totale della barra e fra le "Saltate" del riepilogo, anche
        //           con "Salta foto gia' taggate" spento. Una foto messa nel cestino DURANTE il lavoro
        //           resta contata fra le saltate (vedi sotto).
        // ENGLISH: start from the gallery photos only. Those already in the app's trash (dropped from
        //          the dataset) counted in the bar's total and among the summary's "Skipped", even
        //          with "Skip already tagged photos" off. A photo moved to the trash DURING the run
        //          still counts as skipped (see below).
        const daTaggare = images.filter(img => !img.isTrashed);
        setIsGlobalAITagging(true);
        setGlobalAIProgress({ done: 0, total: daTaggare.length, ok: 0, errors: 0, skipped: 0 });
        // ITALIANO: Intervallo minimo tra le richieste in base alla RPM target dell'utente
        // ENGLISH: Minimum interval between requests based on user's target RPM
        const minIntervalMs = Math.max(1000, Math.floor(60000 / Math.max(1, aiRpm)));
        // ITALIANO: Sleep cancellabile — un timer solo, chiuso subito dal segnale di annullamento (chi mette
        //           aiCancelRequestedRef a true chiama sempre anche abort()). Era una catena di timer da 200ms, e a
        //           finestra nascosta da piu' di 5 minuti Chromium sveglia le catene una volta al minuto: a 5
        //           foto al minuto il lotto scendeva a una.
        // ENGLISH: Cancellable sleep — a single timer, closed at once by the cancel signal (whoever sets
        //          aiCancelRequestedRef to true always calls abort() too). It was a chain of 200ms timers, and with
        //          the window hidden for over 5 minutes Chromium wakes chains once a minute: at 5 photos a
        //          minute the batch dropped to one.
        const cancellableSleep = (ms: number): Promise<void> => new Promise(resolve => {
            if (ms <= 0 || aiCancelRequestedRef.current || batchSignal.aborted) { resolve(); return; }
            const fine = () => { clearTimeout(timer); batchSignal.removeEventListener('abort', fine); resolve(); };
            const timer = setTimeout(fine, ms);
            batchSignal.addEventListener('abort', fine);
        });
        let totalTagsAdded = 0;
        let okCount = 0;
        let errorCount = 0;
        let skippedCount = 0;
        // ITALIANO: foto non mandate perche' i loro dati nascosti non si sanno togliere: il riepilogo lo dice.
        // ENGLISH: photos not sent because their hidden data cannot be removed: the summary says so.
        let nonPulibiliCount = 0;
        // ITALIANO: e quelle che non si leggono piu' dal disco (chiavetta staccata), e quelle vuote, oltre i 20 MB
        //           o in un formato che non si legge: prima il riepilogo diceva solo «Non riuscite: N».
        // ENGLISH: and those that can no longer be read from the disk (USB stick unplugged), and those empty, over
        //          20 MB or in an unreadable format: the summary used to say only "Failed: N".
        let illeggibiliCount = 0;
        let nonValideCount = 0;
        let fatalAbort = false;
        let cancelled = false;
        // ITALIANO: foto di fila che non sono riuscite a raggiungere Google (vedi sotto).
        // ENGLISH: photos in a row that could not reach Google (see below).
        let reteConsecutivi = 0;
        // ITALIANO: foto di fila che, anche dopo i tentativi, hanno trovato Google sovraccarico o
        //           oltre il limite al minuto (vedi sotto).
        // ENGLISH: photos in a row that, even after the retries, found Google overloaded or past
        //          the per-minute limit (see below).
        // ITALIANO: il conto tiene anche le attese scadute fra una risposta «sovraccarico» e l'altra: contate a parte
        //           si azzeravano a vicenda, e con gli errori misti il lotto non si fermava mai.
        // ENGLISH: the count also keeps the timeouts between one "overloaded" answer and another: counted apart they
        //          reset each other, and with mixed errors the run never stopped.
        let googleConsecutivi = 0;
        // ITALIANO: foto non riuscite per colpa di Google (sovraccarico, troppe richieste, nessuna risposta): il riepilogo lo dice.
        // ENGLISH: photos that failed because of Google (overloaded, too many requests, no answer): the summary says so.
        let googleCount = 0;
        // ITALIANO: foto senza tag perche' il filtro di Google le ha rifiutate o la risposta non si leggeva: il riepilogo lo dice.
        // ENGLISH: photos with no tags because Google's filter refused them or the answer could not be read: the summary says so.
        let bloccateCount = 0;
        // ITALIANO: foto la cui richiesta Google non ha accettato (errore 400: un modello che non legge le immagini,
        //           o una foto che non sa elaborare): prima il riepilogo diceva solo «Non riuscite: N».
        // ENGLISH: photos whose request Google did not accept (error 400: a model that does not read images, or a
        //          photo it cannot process): the summary used to say only "Failed: N".
        let rifiutateCount = 0;
        // ITALIANO: la chiave salvata durante il lotto non e' piu' quella con cui e' partito (o e'
        //           stata tolta): ci si ferma come un annullamento, come il controllo del modello e la
        //           prova dei modelli. Prima le foto rimaste partivano con la chiave VECCHIA.
        // ENGLISH: the key saved during the batch is no longer the one it started with (or it was
        //          removed): stop like a cancel, as the model check and the model test do. The
        //          remaining photos used to go out with the OLD key.
        const chiaveCambiata = () => geminiApiKeyRef.current !== geminiApiKey;
        // ITALIANO: la foto non e' piu' nel progetto, o e' nel cestino.  ENGLISH: the photo is no longer in the project, or is in the trash.
        const fotoTolta = (id: string) => { const viva = imagesRef.current.find(im => im.id === id); return !viva || viva.isTrashed; };
        try {
            for (let i = 0; i < daTaggare.length; i++) {
                if (aiCancelRequestedRef.current || chiaveCambiata()) { cancelled = true; break; }
                // ITALIANO: Lo snapshot fornisce solo l'ID; lo stato VIVO arriva da imagesRef —
                //           così skip e merge vedono le modifiche fatte dall'utente durante il batch
                // ENGLISH: The snapshot only provides the ID; LIVE state comes from imagesRef —
                //          so skip and merge see edits the user made during the batch
                const snapshotItem = daTaggare[i];
                const current = snapshotItem ? imagesRef.current.find(im => im.id === snapshotItem.id) : null;
                if (!current || current.isTrashed) {
                    // ITALIANO: Eliminata o nel cestino nel frattempo: non sprecare quota
                    // ENGLISH: Deleted or trashed meanwhile: don't waste quota
                    skippedCount++;
                    setGlobalAIProgress({ done: i + 1, total: daTaggare.length, ok: okCount, errors: errorCount, skipped: skippedCount });
                    continue;
                }
                // ITALIANO: Skip se richiesto e l'immagine ha già almeno un tag (stato live). Le
                //           trigger word non contano (vedi hasTagsBeyondTriggers): con una trigger
                //           impostata ogni foto risultava taggata e non ne partiva nessuna.
                // ENGLISH: Skip if requested and the image already has at least one tag (live state).
                //          Trigger words do not count (see hasTagsBeyondTriggers): with a trigger set
                //          every photo looked tagged and none was sent.
                // ITALIANO: una foto il cui .txt non si e' potuto leggere all'import ha dei tag su disco,
                //           anche se qui sembra senza (vedi txtNonLettoInVigore): si salta anche lei.
                // ENGLISH: a photo whose .txt could not be read at import has tags on disk, even if it
                //          looks untagged here (see txtNonLettoInVigore): it is skipped too.
                if (aiSkipTagged && ((Array.isArray(current.tags) && hasTagsBeyondTriggers(current.tags, globalTriggersRef.current)) || txtNonLettoInVigore(current))) {
                    skippedCount++;
                    console.log(`[AI] ${i + 1}/${daTaggare.length} ${current.file.name}: skipped (already tagged)`);
                    setGlobalAIProgress({ done: i + 1, total: daTaggare.length, ok: okCount, errors: errorCount, skipped: skippedCount });
                    continue;
                }

                const requestStart = Date.now();
                let success = false;
                // ITALIANO: la foto e' stata chiusa mentre la sua richiesta era in volo: si conta fra
                //           le saltate, come quella chiusa prima. Prima si contava fra le "taggate".
                // ENGLISH: the photo was closed while its request was in flight: it counts as skipped,
                //          like one closed before. It used to count as "tagged".
                let removedMidRequest = false;
                let erroreRete = false;
                let erroreOccupato = false;
                let erroreFoto = false;
                // ITALIANO: tolta dal progetto senza che Google abbia dato una vera risposta (vedi i conti in fondo).
                // ENGLISH: removed from the project with no real answer from Google (see the counts at the end).
                let toltaSenzaRisposta = false;
                // ITALIANO: per questa foto non e' partita nessuna richiesta (vedi l'attesa in fondo).
                // ENGLISH: no request left for this photo (see the wait at the end).
                let maiMandata = false;
                // ITALIANO: Retry su rate-limit, max 2 tentativi extra con attesa progressiva
                // ENGLISH: Retry on rate-limit, max 2 extra attempts with progressive wait
                for (let attempt = 0; attempt < 3; attempt++) {
                    if (aiCancelRequestedRef.current || chiaveCambiata()) { cancelled = true; break; }
                    // ITALIANO: chiusa o messa nel cestino durante l'attesa (15 e 45 secondi): non si rimanda a
                    //           Google e conta fra le saltate, come quella tolta prima della sua richiesta.
                    // ENGLISH: closed or trashed during the wait (15 and 45 seconds): it is not sent to Google
                    //          again and counts as skipped, like one removed before its request.
                    if (attempt > 0 && fotoTolta(current.id)) { removedMidRequest = true; toltaSenzaRisposta = true; break; }
                    try {
                        const tags = await getGeminiTags(current, {
                            apiKey: geminiApiKey,
                            modelName: aiModel,
                            maxTags: aiMaxTags,
                            customPrompt: aiCustomPrompt,
                            signal: batchSignal,
                        });
                        // ITALIANO: Merge sui tag LIVE letti ORA — le modifiche manuali fatte
                        //           durante la richiesta (secondi) non vengono sovrascritte
                        // ENGLISH: Merge against LIVE tags read NOW — manual edits made during
                        //          the request (seconds) are not overwritten
                        const liveNow = imagesRef.current.find(im => im.id === current.id);
                        if (!liveNow) {
                            // ITALIANO: Rimossa durante la richiesta: ignora il risultato
                            // ENGLISH: Removed during the request: discard the result
                            console.log(`[AI] ${i + 1}/${daTaggare.length} ${current.file.name}: removed mid-batch, result discarded`);
                            removedMidRequest = true;
                            break;
                        }
                        const baseTags: string[] = Array.isArray(liveNow.tags) ? liveNow.tags : [];
                        const merged = [...new Set([...baseTags, ...tags])];
                        // ITALIANO: solo tag gia' presenti: la foto non si tocca (come in handleAITagSingle).
                        // ENGLISH: only tags already there: the photo is left alone (as in handleAITagSingle).
                        const nuovi = countNewTagsIgnoringCase(baseTags, tags);
                        totalTagsAdded += nuovi;
                        if (nuovi > 0) updateImageTags(current.id, merged);
                        success = true;
                        console.log(`[AI] ${i + 1}/${daTaggare.length} ${current.file.name}: ${tags.length} tags`);
                        break;
                    } catch (err: any) {
                        // ITALIANO: Se l'errore deriva dall'annullamento (abort), esci subito senza contarlo come errore
                        // ENGLISH: If the error comes from cancellation (abort), exit immediately without counting it as an error
                        // ITALIANO: anche con la chiave cambiata intanto: un "chiave non valida" della vecchia,
                        //           gia' sostituita, non riapre la finestra della chiave.
                        // ENGLISH: also with the key changed meanwhile: an "invalid key" from the old one,
                        //          already replaced, does not reopen the key dialog.
                        if (aiCancelRequestedRef.current || chiaveCambiata()) { cancelled = true; break; }
                        const { kind, message, quotaGiorno, creditoFinito, progetto, daVerificare } = classifyGeminiError(err);
                        console.warn(`[AI] ${i + 1}/${daTaggare.length} ${current.file.name} (attempt ${attempt + 1}): ${kind} — ${message}`);
                        // ITALIANO: tolta mentre la richiesta poi fallita era in volo: saltata, non «non riuscita», e
                        //           nessuna frase parla di lei. Un errore che ferma tutto lo ferma comunque (sotto).
                        // ENGLISH: removed while the request that then failed was in flight: skipped, not "failed", and
                        //          no sentence talks about it. An error that stops everything still does (below).
                        const tolta = fotoTolta(current.id);
                        if (!tolta && err?.geminiKind === 'photo' && err?.motivoFoto === 'metadati') nonPulibiliCount++;
                        if (!tolta && kind === 'blocked') bloccateCount++;
                        if (kind === 'invalid_key') {
                            // ITALIANO: si apre la finestra della chiave, ma senza una riga di
                            //           spiegazione la taggatura in blocco si fermava in silenzio e
                            //           non era detto che si capisse perche'.
                            // ENGLISH: the key dialog opens, but with no line of explanation the bulk
                            //          tagging just stopped in silence and the reason was not obvious.
                            showNotification(`${t.aiError || 'AI Error'}: ${t.aiKeyInvalid || 'API key not valid'}`, 'error');
                            setIsApiKeyDialogOpen(true);
                            fatalAbort = true;
                            break;
                        }
                        if (kind === 'billing_required' || kind === 'model_unavailable') {
                            const friendly = kind === 'billing_required'
                                ? (daVerificare ? t.aiProjectToVerify : progetto ? t.aiProjectRefused : (t.aiBillingRequired || 'Model requires billing on your Google Cloud project.'))
                                : (t.aiModelUnavailable || 'Model unavailable for your account.');
                            showNotification(`${t.aiError || 'AI Error'}: ${friendly}`, 'error');
                            // ITALIANO: la riparazione automatica era collegata solo al tagging di
                            //           una foto: qui, nel caso normale, non partiva mai.
                            // ENGLISH: the automatic repair was wired only to single-photo tagging:
                            //          here, in the normal case, it never started.
                            if (kind === 'model_unavailable') setRiparaModello({ modello: aiModel });
                            fatalAbort = true;
                            break;
                        }
                        // ITALIANO: la quota del GIORNO e' finita: riprovare fra 15 e 45 secondi
                        //           non serve, e ogni foto rimasta costava un minuto e tre richieste a
                        //           vuoto, per ore, con un riepilogo che non diceva il perche'. Ci si
                        //           ferma subito e lo si dice. Le foto gia' taggate restano.
                        // ENGLISH: the DAILY quota is used up: retrying in 15 and 45 seconds is
                        //          pointless, and every remaining photo cost a minute and three wasted
                        //          requests, for hours, with a summary that never said why. Stop at
                        //          once and say so. The photos already tagged stay tagged.
                        // ITALIANO: lo stesso con il credito Google finito o il tetto di spesa raggiunto.
                        // ENGLISH: the same with the Google credit used up or the spending cap reached.
                        if (kind === 'rate_limit' && (quotaGiorno || creditoFinito)) {
                            showNotification(`${t.aiError || 'AI Error'}: ${creditoFinito ? t.aiCreditExhausted : t.aiDailyQuota}`, 'error');
                            fatalAbort = true;
                            break;
                        }
                        // ITALIANO: il rifiuto del filtro e un errore con uno stato HTTP sono risposte vere di Google.
                        // ENGLISH: the filter's refusal and an error with an HTTP status are real answers from Google.
                        if (tolta) { removedMidRequest = true; toltaSenzaRisposta = kind !== 'blocked' && !(kind === 'unknown' && typeof err?.status === 'number'); break; }
                        // ITALIANO: Google sovraccarico (503/500) passa da solo: si riprova come per il
                        //           limite di frequenza. Una foto rifiutata ('blocked') invece no.
                        // ENGLISH: Google overloaded (503/500) passes on its own: retry as for the rate
                        //          limit. A refused photo ('blocked') does not.
                        if ((kind === 'rate_limit' || kind === 'busy') && attempt < 2) {
                            // ITALIANO: Backoff progressivo: 15s, 45s — cancellabile
                            // ENGLISH: Progressive backoff: 15s, 45s — cancellable
                            const backoff = attempt === 0 ? 15000 : 45000;
                            console.warn(`[AI] Rate limit, retry in ${backoff / 1000}s...`);
                            await cancellableSleep(backoff);
                            if (aiCancelRequestedRef.current) { cancelled = true; break; }
                            continue;
                        }
                        // ITALIANO: Errore non-fatale o ultimo tentativo fallito → segna come errore e prosegui.
                        //           Un errore senza nome e senza stato HTTP (rete assente, attesa
                        //           scaduta) vuol dire che Google non si e' raggiunto: non una foto
                        //           che non si puo' mandare, ne' una risposta di Google.
                        // ENGLISH: Non-fatal error or last attempt failed → record error and continue.
                        //          An unnamed error with no HTTP status (no network, timeout) means
                        //          Google was not reached: not a photo that cannot be sent, nor an
                        //          answer from Google.
                        if (kind === 'unknown' && err?.geminiKind !== 'photo') {
                            if (typeof err?.status === 'number') rifiutateCount++;
                            else erroreRete = true;
                        }
                        if (err?.geminiKind === 'photo') {
                            erroreFoto = true;
                            maiMandata = attempt === 0;
                            if (err.motivoFoto === 'illeggibile') illeggibiliCount++;
                            else if (!err.motivoFoto) nonValideCount++;
                        }
                        // ITALIANO: anche l'ultimo tentativo ha trovato Google sovraccarico o oltre
                        //           il limite al minuto (la quota del giorno si e' gia' fermata sopra).
                        // ENGLISH: the last attempt too found Google overloaded or past the
                        //          per-minute limit (the daily quota already stopped above).
                        if (kind === 'rate_limit' || kind === 'busy') erroreOccupato = true;
                        break;
                    }
                }

                if (fatalAbort || cancelled) break;
                if (removedMidRequest) skippedCount++;
                else if (success) okCount++;
                else { errorCount++; if (erroreRete || erroreOccupato) googleCount++; }
                setGlobalAIProgress({ done: i + 1, total: daTaggare.length, ok: okCount, errors: errorCount, skipped: skippedCount });
                // ITALIANO: senza rete ogni foto falliva lo stesso, una dopo l'altra (con una
                //           connessione bloccata 90 secondi l'una, per ore), e alla fine il riepilogo
                //           diceva solo "Non riuscite: 300". Dopo tre foto di fila che non raggiungono
                //           Google ci si ferma e lo si dice. Le foto gia' taggate restano.
                // ENGLISH: with no network every photo failed anyway, one after the other (on a
                //          stalled connection 90 seconds each, for hours), and in the end the summary
                //          only said "Failed: 300". After three photos in a row that do not reach
                //          Google the run stops and says so. The photos already tagged stay.
                // ITALIANO: una foto che non si puo' mandare (erroreFoto) si ferma prima di chiamare Google: non
                //           dice niente su di lui, quindi lascia i due conti come sono. Prima li azzerava, e con
                //           una foto cosi' ogni tre il lotto senza rete non si fermava mai. Lo stesso per una foto
                //           chiusa o cestinata mentre Google non risponde (toltaSenzaRisposta).
                // ENGLISH: a photo that cannot be sent (erroreFoto) stops before calling Google: it says nothing
                //          about it, so it leaves both counts as they are. It used to reset them, and with one
                //          such photo in three the batch with no network never stopped. The same for a photo
                //          closed or trashed while Google does not answer (toltaSenzaRisposta).
                if (!erroreFoto && !toltaSenzaRisposta) reteConsecutivi = erroreRete && !success && !removedMidRequest ? reteConsecutivi + 1 : 0;
                if (reteConsecutivi >= 3) {
                    showNotification(`${t.aiError || 'AI Error'}: ${t.aiNetworkStopped}`, 'error');
                    fatalAbort = true;
                    break;
                }
                // ITALIANO: lo stesso quando Google risponde, ma sempre "sovraccarico" (503) o "troppe
                //           richieste" (429 al minuto): ogni foto costava tre richieste e un minuto
                //           di attese, per ore, e il riepilogo diceva solo "Non riuscite: 300". Dopo
                //           tre foto di fila cosi' ci si ferma e si dice di riprovare piu' tardi. Con gli
                //           errori misti la causa detta e' quella dell'ultimo: la rete puo' essere caduta dopo.
                // ENGLISH: the same when Google does answer, but always "overloaded" (503) or "too
                //          many requests" (per-minute 429): every photo cost three requests and a
                //          minute of waits, for hours, and the summary only said "Failed: 300". After
                //          three such photos in a row the run stops and says to try again later. With
                //          mixed errors the cause given is the last one's: the network may have dropped since.
                if (!erroreFoto && !toltaSenzaRisposta) googleConsecutivi = (erroreOccupato || erroreRete) && !success && !removedMidRequest ? googleConsecutivi + 1 : 0;
                if (googleConsecutivi >= 3) {
                    showNotification(`${t.aiError || 'AI Error'}: ${erroreRete ? t.aiNetworkStopped : t.aiBusyStopped}`, 'error');
                    fatalAbort = true;
                    break;
                }

                // ITALIANO: Throttle adattivo — aspetta solo se la richiesta è stata più veloce del minimo
                // ENGLISH: Adaptive throttle — only wait if the request was faster than the minimum
                // ITALIANO: dopo una foto mai mandata niente attesa: serve a non superare le richieste al
                //           minuto, e quella dopo l'ultima foto mandata e' gia' passata. Con la chiavetta
                //           staccata il lotto aspettava a vuoto anche oltre 20 minuti.
                // ENGLISH: no wait after a photo never sent: it is there not to exceed the requests per
                //          minute, and the one after the last photo sent has already gone by. With the USB
                //          stick unplugged the batch waited for nothing, even over 20 minutes.
                if (!maiMandata && i < daTaggare.length - 1) {
                    const elapsed = Date.now() - requestStart;
                    const waitMs = Math.max(0, minIntervalMs - elapsed);
                    if (waitMs > 0) await cancellableSleep(waitMs);
                }
            }
            // ITALIANO: fermato da Chiudi progetto o Reset: niente suono ne' riepilogo. Prima il
            //           riepilogo "annullato... Tag aggiunti: N" copriva subito "Progetto chiuso" (un
            //           solo posto per gli avvisi), parlando di tag di un progetto ormai chiuso.
            // ENGLISH: stopped by Close project or Reset: no chime and no summary. The "cancelled...
            //          Tags added: N" summary used to cover "Project closed" at once (a single notice
            //          slot), talking about tags of a project already closed.
            if (progetto !== progettoGenRef.current) return;
            // ITALIANO: fermato da una chiave TOLTA: nemmeno. Il riepilogo arrivava un decimo di secondo dopo
            //           l'avviso della chiave ("API key rimossa", o l'errore "verra' caricata di nuovo al
            //           prossimo avvio") e lo copriva prima che si potesse leggere. Con una chiave CAMBIATA
            //           invece il riepilogo "annullato" resta: e' l'unica frase che dice che il lotto si e'
            //           fermato, e arriva dopo la richiesta in volo, non sopra "chiave salvata".
            // ENGLISH: stopped by a REMOVED key: not either. The summary came a tenth of a second after the
            //          key notice ("API key removed", or the error "it will be loaded again at the next
            //          start") and covered it before it could be read. With a CHANGED key the "cancelled"
            //          summary stays instead: it is the only sentence saying the batch stopped, and it comes
            //          after the request in flight, not over "key saved".
            if (cancelled && chiaveCambiata() && !geminiApiKeyRef.current) return;
            soundManager.chime();
            const successType: 'success' | 'info' | 'error' = cancelled
                ? 'info'
                : errorCount === 0 ? 'success' : (okCount > 0 ? 'info' : 'error');
            // ITALIANO: una frase intera, "finito" OPPURE "annullato", con i numeri dopo i due punti
            //           (si legge giusta anche con 1). Prima si incollavano pezzi e simboli, e un
            //           tagging annullato diceva "Annullato · Completato! · ✓ 2 · ✗ 0 · ...".
            //           Dopo un errore grave (chiave, fatturazione, modello) il riepilogo non si
            //           mostra: prendeva il posto del messaggio d'errore appena comparso, in verde.
            // ENGLISH: one whole sentence, "finished" OR "cancelled", with the numbers after the
            //          colon (it reads right with 1 too). Pieces and symbols used to be glued, and a
            //          cancelled run said "Cancelled · Completed! · ✓ 2 · ✗ 0 · ...". After a fatal
            //          error (key, billing, model) the summary is not shown: it used to replace the
            //          error message that had just appeared, in green.
            const modello = cancelled
                ? (t.aiBatchCancelled || 'AI tagging cancelled. Photos tagged: {ok}. Failed: {err}. Skipped: {skip}. Tags added: {n}.')
                : (t.aiBatchDone || 'AI tagging finished. Photos tagged: {ok}. Failed: {err}. Skipped: {skip}. Tags added: {n}.');
            const base = modello.replace('{ok}', String(okCount)).replace('{err}', String(errorCount)).replace('{skip}', String(skippedCount)).replace('{n}', String(totalTagsAdded));
            // ITALIANO: dopo un punto a larghezza piena (cinese, giapponese) niente spazio fra le due frasi.
            // ENGLISH: after a full-width full stop (Chinese, Japanese) no space between the two sentences.
            const spazio = /[。！？]$/.test(base) ? '' : ' ';
            const summary = base
                + (googleCount > 0 ? spazio + t.aiBatchGoogle.replace('{n}', String(googleCount)) : '')
                + (bloccateCount > 0 ? spazio + t.aiBatchBlocked.replace('{n}', String(bloccateCount)) : '')
                + (rifiutateCount > 0 ? spazio + t.aiBatchRefused.replace('{n}', String(rifiutateCount)) : '')
                + (illeggibiliCount > 0 ? spazio + t.aiBatchUnreadable.replace('{n}', String(illeggibiliCount)) : '')
                + (nonValideCount > 0 ? spazio + t.aiBatchNotSupported.replace('{n}', String(nonValideCount)) : '')
                + (nonPulibiliCount > 0 ? spazio + (nonPulibiliCount === 1 ? t.aiBatchHiddenDataOne : t.aiBatchHiddenData.replace('{n}', String(nonPulibiliCount))) : '');
            // ITALIANO: fermato da una chiave CAMBIATA: il riepilogo arriva 3 secondi dopo, per lasciar leggere
            //           "chiave salvata", e non copre un errore ancora a schermo (per esempio "la chiave vale
            //           solo per questa sessione"), come fa gia' l'avviso delle modifiche via MCP.
            // ENGLISH: stopped by a CHANGED key: the summary comes 3 seconds later, to let "key saved" be
            //          read, and does not cover an error still on screen (for example "the key is only valid
            //          for this session"), as the MCP edit notice already does.
            if (!fatalAbort && cancelled && chiaveCambiata()) {
                setTimeout(() => {
                    if (progetto !== progettoGenRef.current || lotto !== aiLottoRef.current) return;
                    setToast(prev => (prev.show && prev.type === 'error' ? prev : { show: true, message: summary, type: successType, id: Date.now() }));
                }, 3000);
            } else if (!fatalAbort) showNotification(summary, successType);
        } finally {
            aiCancelRequestedRef.current = false;
            setAiCancelRequested(false);
            setIsGlobalAITagging(false);
            aiAbortControllerRef.current = null;
        }
    }, [aiEnabled, geminiApiKey, aiModel, aiMaxTags, aiCustomPrompt, aiRpm, aiSkipTagged, images, isGlobalAITagging, t, updateImageTags]);

    // ITALIANO: Verifica la API key chiedendo l'elenco dei modelli, NON una risposta a un
    //           modello preciso: cosi' una chiave buona resta buona anche il giorno che
    //           Google chiude il modello di riserva. Vedi verifyGeminiApiKey.
    // ENGLISH: Verify the API key by asking for the model list, NOT for an answer from one
    //          specific model: a good key stays good even the day Google retires the
    //          fallback model. See verifyGeminiApiKey.
    const handleVerifyApiKey = useCallback(async () => {
        const key = tempApiKey.trim();
        if (!key) { setApiKeyError(t.aiKeyEmpty || 'Please enter a key'); return; }
        setIsVerifyingApiKey(true);
        setApiKeyError('');
        try {
            const result = await verifyGeminiApiKey(key);
            if (result.ok) {
                // ITALIANO: la stessa chiave che il programma ha gia' (riproposta dalla finestra dopo
                //           un "chiave NON salvata"): lo stato non cambia e l'effetto che la salva non
                //           riparte, quindi si salva qui e si dice "salvata" solo se e' vero.
                // ENGLISH: the same key the app already holds (offered again by the dialog after a
                //          "key NOT saved"): the state does not change and the saving effect does not
                //          run again, so it is saved here and "saved" is said only when true.
                if (key === geminiApiKeyRef.current) {
                    let salvata = false;
                    try { salvata = await setSecret('geminiApiKey', key); } catch (err) { console.error('Failed to persist API key', err); }
                    setIsApiKeyDialogOpen(false);
                    if (!salvata) {
                        showNotification(t.apiKeyNotSaved, 'error');
                        return;
                    }
                    soundManager.chime();
                    showNotification(t.aiKeySaved || 'API Key verified and saved', 'success');
                    return;
                }
                setGeminiApiKey(key);
                setIsApiKeyDialogOpen(false);
                soundManager.chime();
                showNotification(t.aiKeySaved || 'API Key verified and saved', 'success');
            } else {
                // ITALIANO: la chiave sbagliata e' il primo caso, con la sua frase tradotta. Prima
                //           cadeva sul testo grezzo del servizio: i primi 200 caratteri della risposta
                //           JSON di Google, o l'inglese fisso "too short" premendo Invio con una
                //           chiave corta. Anche gli errori sconosciuti (rete assente, attesa scaduta,
                //           una richiesta che Google non accetta) hanno una frase tradotta: il loro
                //           testo grezzo va solo nella console.
                // ENGLISH: a wrong key is the first case, with its translated sentence. It used to
                //          fall to the service's raw text: the first 200 characters of Google's JSON
                //          answer, or the fixed English "too short" when pressing Enter with a short
                //          key. Unknown errors (no network, timeout, a request Google does not accept)
                //          get a translated sentence too: their raw text goes to the console only.
                if (result.errorKind === 'unknown') console.warn('[AI] Verifica della chiave non riuscita:', result.error);
                // ITALIANO: `forseNuova` = Google ha risposto 401: puo' essere una chiave buona creata
                //           da meno di un minuto, e la frase dice di aspettare e riprovare.
                // ENGLISH: `forseNuova` = Google answered 401: it may be a good key created less than
                //          a minute ago, and the sentence says to wait and try again.
                const friendly = result.errorKind === 'invalid_key'
                    ? (result.forseNuova ? t.aiKeyMaybeNew : (t.aiKeyInvalid || 'API Key invalid'))
                    : result.errorKind === 'billing_required'
                    ? (result.daVerificare ? t.aiProjectToVerify : result.progetto ? t.aiProjectRefused : (t.aiBillingRequired || 'Billing required on your Google Cloud project.'))
                    : result.errorKind === 'rate_limit'
                    ? (t.aiRateLimit || 'Rate limit (key valid but throttled).')
                    : result.errorKind === 'busy'
                    ? t.aiServerBusy
                    : result.errorKind === 'model_unavailable'
                    ? (t.aiModelUnavailable || 'Model unavailable for your account.')
                    : t.aiRequestFailed;
                setApiKeyError(friendly);
            }
        } catch (e: any) {
            console.warn('[AI] Verifica della chiave non riuscita:', e);
            setApiKeyError(t.aiRequestFailed);
        } finally {
            setIsVerifyingApiKey(false);
        }
    }, [tempApiKey, t]);
    
    const applyBulkTags = () => {
        // ITALIANO: applico i tag SOLO alle foto selezionate e NON cestinate. La guardia !isTrashed
        //           e' una seconda rete: anche se un id cestinato restasse per errore nella
        //           selezione, non gli si scrivono tag (e quindi non finiscono nel suo .txt).
        // ENGLISH: apply tags ONLY to selected and NON-trashed photos. The !isTrashed guard is a
        //          safety net: even if a trashed id lingered in the selection, no tags are written
        //          to it (so none reach its .txt).
        // ITALIANO: si contano solo i tag che almeno una foto riceve davvero e le foto che cambiano
        //           davvero (a parte le maiuscole, come countNewTagsIgnoringCase). Prima si contavano
        //           i tag messi nel pannello e tutte le foto selezionate: 5 foto che avevano gia'
        //           "1girl" davano "Tag aggiunti: 1. Foto interessate: 5." senza che cambiasse niente.
        // ENGLISH: only the tags at least one photo really gets and the photos that really change
        //          are counted (apart from case, as countNewTagsIgnoringCase). The staged tags and all
        //          the selected photos used to be counted: 5 photos already holding "1girl" gave "Tags
        //          added: 1. Photos affected: 5." with nothing changed.
        // ITALIANO: anche il testo rimasto nella casella senza Invio, diviso come con Invio: prima
        //           arrivavano solo le pillole segnate, il pannello si chiudeva e quel testo spariva
        //           senza avviso.
        // ENGLISH: the text left in the box without Enter too, split as with Enter: only the marked
        //          pills used to arrive, the panel closed and that text vanished with no notice.
        const casella = bulkAddInputRef.current;
        const scritti = splitTagInput(casella ? casella.value : '');
        if (casella) casella.value = '';
        const daAggiungere = [...stagedBulkTags, ...scritti.filter(tag => !hasTagIgnoringCase(stagedBulkTags, tag))];
        const daCambiare = new Set<string>();
        const tagNuovi = new Set<string>();
        for (const img of images) {
            if (!selectedForBulk.includes(img.id) || img.isTrashed) continue;
            const mancanti = daAggiungere.filter(tag => countNewTagsIgnoringCase(img.tags, [tag]) > 0);
            if (mancanti.length === 0) continue;
            daCambiare.add(img.id);
            for (const tag of mancanti) tagNuovi.add(tag.toLowerCase());
        }
        if (daCambiare.size === 0) {
            // ITALIANO: niente da aggiungere: nessun passo vuoto nella cronologia, nessun suono di
            //           successo, e il pannello si chiude come sempre.
            // ENGLISH: nothing to add: no empty step in the history, no success chime, and the panel
            //          closes as always.
            showNotification(t.bulkTagsNothingNew, 'info');
            setStagedBulkTags([]);
            setSelectedForBulk([]);
            return;
        }
        setImages(prev => prev.map(img => {
            if (daCambiare.has(img.id) && !img.isTrashed) {
                const combinedTags = uniqueTagsIgnoringCase([...img.tags, ...daAggiungere], globalTriggers);
                // ITALIANO: stesso ordine di tutto il resto: trigger prima, poi alfabetico
                // ENGLISH: same order as everywhere else: triggers first, then alphabetical
                const orderedTags = [
                    ...globalTriggers.filter(t => combinedTags.includes(t)),
                    ...combinedTags.filter(t => !globalTriggers.includes(t)).sort((a, b) => a.localeCompare(b))
                ];
                return { ...img, tags: orderedTags };
            }
            return img;
        }));
        soundManager.chime();
        showNotification(t.bulkTagsAdded.replace('{tags}', String(tagNuovi.size)).replace('{images}', String(daCambiare.size)), "success");
        setStagedBulkTags([]);
        // ITALIANO: finito il lavoro si deselezionano le immagini, e cosi' il pannello si chiude
        //           da solo (compare solo quando c'e' almeno un'immagine selezionata). Prima
        //           restava aperto con le foto ancora selezionate, e al clic successivo i tag
        //           venivano riapplicati alle stesse immagini senza accorgersene.
        // ENGLISH: once done the images are deselected, which closes the panel by itself (it only
        //          shows while at least one image is selected). It used to stay open with the
        //          photos still selected, so the next click silently re-applied tags to them.
        setSelectedForBulk([]);
    };

    const currentIndex = lightboxImages.findIndex(img => img.id === selectedImageId);
    const handleNext = () => { if (currentIndex < lightboxImages.length - 1) { setSlideDirection('left'); setSelectedImageId(lightboxImages[currentIndex + 1].id); } };
    const handlePrev = () => { if (currentIndex > 0) { setSlideDirection('right'); setSelectedImageId(lightboxImages[currentIndex - 1].id); } };

    // ITALIANO: `scelte` = il riquadro voluto, costruito su `base`. Il riquadro (TagInput) e la X dell'elenco dei
    //           tag passano la lista intera presa dal LORO render, quindi `base` di serie e' il riquadro di questo
    //           render; il gestore MCP passa il riquadro di adesso da cui ha costruito la sua.
    // ENGLISH: `scelte` = the wanted box, built on `base`. The box (TagInput) and the X of the tag list pass the
    //          whole list taken from THEIR render, so `base` defaults to this render's box; the MCP handler passes
    //          the current box it built its own from.
    const handleGlobalTagsChange = (scelte: string[], base: string[] = globalTriggers) => {
        // ITALIANO: il riquadro di ADESSO dal ref, non dalla copia di questo render: anche un'AI esterna
        //           cambia il riquadro da qui (add_trigger_words e remove_trigger_words, vedi il gestore MCP),
        //           e piu' chiamate arrivano prima che il programma ridisegni. Con la copia del render una
        //           trigger aggiunta e tolta subito dopo restava sulle foto, fuori dal riquadro.
        // ENGLISH: the CURRENT box from the ref, not from this render's copy: an external AI changes the
        //          box from here too (add_trigger_words and remove_trigger_words, see the MCP handler), and
        //          several calls arrive before the program redraws. With the render's copy a trigger added
        //          and removed right after stayed on the photos, out of the box.
        const triggerAdesso = globalTriggersRef.current;
        // ITALIANO: se il riquadro e' cambiato dopo `base` (l'AI ha messo o tolto una trigger prima che il
        //           riquadro si ridisegnasse) conta solo quello che e' cambiato fra `base` e `scelte`, applicato al
        //           riquadro di adesso. Prima la lista intera del riquadro disegnato prima vinceva: scrivere «sks»
        //           toglieva da tutte le foto la trigger appena messa dall'AI, e l'AI aveva avuto risposta che c'era.
        //           Una parola gia' nel riquadro con altre maiuscole non si aggiunge una seconda volta.
        // ENGLISH: if the box changed after `base` (the AI added or removed a trigger before the box was redrawn)
        //          only what changed between `base` and `scelte` counts, applied to the current box. The whole list
        //          of the box drawn before used to win: typing "sks" removed from every photo the trigger the AI
        //          had just set, and the AI had been told it was there. A word already in the box with another
        //          case is not added a second time.
        const stessa = (a: string[], b: string[]) => a.length === b.length && a.every((t, i) => t === b[i]);
        const minuscola = (t: string) => t.toLowerCase();
        const newGlobalTags = stessa(base, triggerAdesso) ? scelte : [
            ...triggerAdesso.filter(t => scelte.includes(t) || !base.includes(t)),
            ...uniqueTagsIgnoringCase(scelte.filter(t => !base.includes(t) && !triggerAdesso.some(x => minuscola(x) === minuscola(t)))),
        ];
        if (!stessa(base, triggerAdesso) && stessa(newGlobalTags, triggerAdesso)) return;
        const added = newGlobalTags.filter(t => !triggerAdesso.includes(t));
        const removed = triggerAdesso.filter(t => !newGlobalTags.includes(t));
        globalTriggersRef.current = newGlobalTags;
        setGlobalTriggers(newGlobalTags);
        // ITALIANO: i tag di una foto con le trigger cambiate; `trigger` = il riquadro dopo il cambio,
        //           `togli` = i tag che escono dalla foto (di solito le trigger tolte).
        // ENGLISH: a photo's tags with the triggers changed; `trigger` = the box after the change,
        //          `togli` = the tags that leave the photo (usually the removed triggers).
        const conTrigger = (tags: string[], trigger: string[], togli: string[] = removed) => {
            let updatedTags = [...tags];
            added.forEach(tag => { if (!updatedTags.includes(tag)) updatedTags.unshift(tag); });
            togli.forEach(tag => { updatedTags = updatedTags.filter(t => t !== tag); });
            // ITALIANO: la trigger "OHWX" su una foto che ha "ohwx" non diventa un secondo tag.
            // ENGLISH: the trigger "OHWX" on a photo that has "ohwx" does not become a second tag.
            updatedTags = uniqueTagsIgnoringCase(updatedTags, trigger);
            return [
                ...trigger.filter(t => updatedTags.includes(t)),
                ...updatedTags.filter(t => !trigger.includes(t))
            ];
        };
        // ITALIANO: le foto di adesso (imagesRef), non quelle del render: il gestore MCP chiama da un render di
        //           prima, dopo aver aspettato un disegno.
        // ENGLISH: the current photos (imagesRef), not the render's: the MCP handler calls from an earlier
        //          render, after waiting for a redraw.
        if (imagesRef.current.length > 0) {
            // ITALIANO: anche imagesRef SUBITO, come le modifiche dell'AI esterna: la sua chiamata dopo (un
            //           add_tags gia' in coda) deve vedere la trigger sulle foto, o la riscriverebbe via.
            // ENGLISH: imagesRef AT ONCE too, like the external AI's changes: its next call (an add_tags
            //          already queued) must see the trigger on the photos, or it would write it away.
            imagesRef.current = imagesRef.current.map(img => ({ ...img, tags: conTrigger(img.tags, newGlobalTags) }));
            setImages(prev => prev.map(img => ({ ...img, tags: conTrigger(img.tags, newGlobalTags) })));
            return;
        }
        // ITALIANO: a galleria vuota niente passo (sarebbe vuoto e taglierebbe i passi da rifare), ma il
        //           cambio vale per tutti i passi, come per l'elenco dei tag del progetto: le trigger
        //           aggiunte entrano nel riquadro e nelle foto di ogni passo, quelle tolte ne escono.
        //           Prima Ctrl+Shift+Z (o Ctrl+Z) verso un passo con foto rimetteva il riquadro salvato
        //           li', e una trigger scritta o tolta a galleria vuota tornava com'era senza avviso.
        //           Le foto che non cambiano restano lo STESSO oggetto.
        // ENGLISH: with an empty gallery no step (it would be empty and cut the steps to redo), but the
        //          change holds for every step, as for the project tag list: the added triggers go into
        //          the box and the photos of each step, the removed ones leave them. Ctrl+Shift+Z (or
        //          Ctrl+Z) to a step with photos used to put back the box saved there, and a trigger
        //          typed or removed with an empty gallery went back to how it was with no notice.
        //          Photos that do not change stay the SAME object.
        // ITALIANO: il riquadro di ogni passo senza badare alle maiuscole, come l'elenco dei tag del
        //           progetto: «Foo» tolta e «foo» scritta finivano tutte e due nel riquadro di un passo, e
        //           Ctrl+Z mostrava ["Foo","foo"]. Di ogni trigger resta la grafia che il passo aveva gia'.
        // ENGLISH: each step's box regardless of case, like the project tag list: "Foo" removed and
        //          "foo" typed both ended up in a step's box, and Ctrl+Z showed ["Foo","foo"]. Each
        //          trigger keeps the spelling the step already had.
        if (added.length === 0 && removed.length === 0) return;
        const triggerPrima = triggerHistoryRef.current;
        const triggerPassi = triggerPrima.map(delPasso =>
            uniqueTagsIgnoringCase([...delPasso.filter(t => !hasTagIgnoringCase(removed, t)), ...added]));
        triggerHistoryRef.current = triggerPassi;
        // ITALIANO: una trigger tolta esce dalle foto di un passo solo dove era li' COME TRIGGER: messa
        //           dalla trigger (all'import, scritta dopo, o a galleria vuota) e non gia' nel .txt della
        //           foto o messa come tag normale. Questo cambio non e' un passo e Ctrl+Z non lo disfa: prima
        //           un tag uguale gia' nel .txt (o scritto a mano) spariva da ogni passo senza rimedio.
        //           Quali tag di ogni foto di ogni passo ha messo una trigger lo dice segnaTagDelleTrigger,
        //           calcolato sui passi COM'ERANO prima di questo cambio; poi le foto nuove si segnano qui:
        //           restano della trigger i suoi tag di prima meno quelli tolti, piu' le trigger aggiunte
        //           che la foto non aveva. Prima l'origine si ricavava a ritroso dal passo prima, e una
        //           trigger scritta a galleria vuota (che compare anche nei passi di prima) faceva credere
        //           della trigger il tag uguale scritto a mano dopo; e dopo un salvataggio, in una
        //           cronologia di oltre 50 passi, originalTags conteneva gia' la trigger e non usciva quasi
        //           da nessun passo.
        // ENGLISH: a removed trigger leaves a step's photos only where it was there AS A TRIGGER: put by
        //          the trigger (at import, typed later, or with an empty gallery) and not already in the
        //          photo's .txt or added as an ordinary tag. This change is no step and Ctrl+Z does not
        //          undo it: an equal tag already in the .txt (or typed by hand) used to vanish from every
        //          step with no remedy.
        //          Which tags of each photo of each step a trigger put there is told by
        //          segnaTagDelleTrigger, worked out on the steps AS THEY WERE before this change; then the
        //          new photos are marked here: the trigger keeps its earlier tags minus the removed ones,
        //          plus the added triggers the photo did not have. The origin used to be worked out
        //          backwards from the previous step, and a trigger typed with an empty gallery (which shows
        //          up in the earlier steps too) made the equal tag typed by hand later look like the
        //          trigger's; and after a save, in a history over 50 steps, originalTags already held the
        //          trigger and it left almost no step.
        setHistory(prev => {
            const segnati = tagDelleTriggerRef.current;
            segnaTagDelleTrigger(prev, triggerPrima, triggerAdesso, segnati, txtAllImportRef.current);
            const segniUguali = new Map<string, string[]>();
            // ITALIANO: il tag che la foto aveva gia' resta anche tolta la trigger, ma lei l'aveva messo davanti con la sua
            //           grafia: con «cat, SKS, dog» nel .txt tornava «sks, cat, dog» e tutte le foto erano da salvare. Ora
            //           riprende la grafia e il posto di prima (tagPrimaDellaTriggerRef); gli altri tag tengono il loro ordine.
            //           Una foto modificata nel frattempo e' un oggetto nuovo: vale il ricordo del passo prima (`ricordi`).
            //           Se intanto il .txt e' stato riscritto con la trigger davanti, il tag resta com'e' sul disco.
            //           Il ricordo vale finche' nel riquadro del passo c'e' ancora una delle sue `parole`; se no si rifa' con i
            //           tag di adesso. Guardare solo se il riquadro era vuoto non bastava: con un'altra trigger gia' li' la foto
            //           riprendeva posto e grafia di un passo piu' vecchio, da salvare. E un ricordo dice com'era QUELLA
            //           versione della foto: a una modificata dopo, dal ricordo del passo prima arrivano solo posto e grafia
            //           delle parole ancora vive; per il resto valgono i suoi tag. Con due trigger scritte a galleria vuota, una
            //           prima e una dopo la modifica, la foto salvata tornava con i tag del passo vecchio.
            // ENGLISH: the tag the photo already had stays once the trigger is removed, but the trigger had put it in front
            //          with its own spelling: with "cat, SKS, dog" in the .txt it came back "sks, cat, dog" and every photo had
            //          to be saved. Now it takes back its earlier spelling and place (tagPrimaDellaTriggerRef); the other tags
            //          keep their order. A photo edited meanwhile is a new object: the record of the step before holds
            //          (`ricordi`). If meanwhile the .txt was rewritten with the trigger in front, the tag stays as on disk.
            //          The record holds while the step's box still has one of its `parole`; otherwise it is made again with
            //          the current tags. Checking only for an empty box was not enough: with another trigger already there the
            //          photo took back the place and spelling of an older step, unsaved. And a record tells what THAT version
            //          of the photo was like: one edited later only gets, from the step before, the place and spelling of
            //          the words still alive; for the rest its own tags hold. With two triggers typed with an empty gallery,
            //          one before and one after the edit, the saved photo came back with the older step's tags.
            const primaDellaTrigger = tagPrimaDellaTriggerRef.current;
            const ricordi = new Map<string, { tags: string[]; disco: unknown; parole: string[] }>();
            const stessoDisco = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
            // ITALIANO: `elenco` con la parola `x` di `allora` rimessa com'era li' (grafia e posto, dopo le trigger del riquadro).
            // ENGLISH: `elenco` with `allora`'s word `x` put back as it was there (spelling and place, after the box's triggers).
            const rimetti = (elenco: string[], x: string, allora: string[], riquadro: string[]) => {
                if (!hasTagIgnoringCase(elenco, x)) return elenco;
                const senza = elenco.filter(y => !hasTagIgnoringCase([x], y));
                const davanti = [...riquadro, ...allora.slice(0, allora.indexOf(x))];
                const posto = senza.reduce((n, y, k) => (hasTagIgnoringCase(davanti, y) ? k + 1 : n), 0);
                return [...senza.slice(0, posto), x, ...senza.slice(posto)];
            };
            return prev.map((passo, i) => {
                const trigger = triggerPassi[i] || newGlobalTags;
                const riquadroPrima = triggerPrima[i] || triggerAdesso;
                return passo.map(img => {
                    const disco = discoNotoRef.current.get(img.id);
                    const suo = primaDellaTrigger.get(img);
                    let ricordo = suo || ricordi.get(img.id);
                    if (added.length > 0) {
                        const vive = ricordo ? ricordo.parole.filter(x => hasTagIgnoringCase(riquadroPrima, x)) : [];
                        const vecchi = !suo && ricordo && stessoDisco(ricordo.disco, disco) ? ricordo.tags : [];
                        ricordo = suo && vive.length > 0 ? { ...suo, parole: [...vive, ...added] }
                            : { tags: vecchi.filter(x => hasTagIgnoringCase(vive, x)).reduce((elenco, x) => rimetti(elenco, x, vecchi, riquadroPrima), img.tags as string[]), disco, parole: [...vive, ...added] };
                        primaDellaTrigger.set(img, ricordo);
                    }
                    if (ricordo) ricordi.set(img.id, ricordo);
                    // ITALIANO: i tag tolti con la grafia della foto (conTrigger li toglie cosi' come sono).
                    // ENGLISH: the removed tags with the photo's spelling (conTrigger removes them as they are).
                    const segno = segnati.get(img) || [];
                    const dellaTrigger = segno.length === 0 ? segno
                        : img.tags.filter(t => hasTagIgnoringCase(removed, t) && hasTagIgnoringCase(segno, t));
                    const allora = ricordo && removed.length > 0 && stessoDisco(ricordo.disco, disco) ? ricordo.tags : [];
                    const tags = allora.filter(x => hasTagIgnoringCase(removed, x) && hasTagIgnoringCase(riquadroPrima, x)
                        && !hasTagIgnoringCase(trigger, x) && !hasTagIgnoringCase(dellaTrigger, x)).reduce((elenco: string[], x) => rimetti(elenco, x, allora, trigger), conTrigger(img.tags, trigger, dellaTrigger));
                    if (tags.length === img.tags.length && tags.every((t, k) => t === img.tags[k])) return img;
                    const restano = img.tags.filter(t => !dellaTrigger.includes(t));
                    const nuova = { ...img, tags };
                    if (ricordo) primaDellaTrigger.set(nuova, ricordo);
                    // ITALIANO: segni uguali condividono lo stesso array (migliaia di foto per 50 passi).
                    // ENGLISH: equal marks share the same array (thousands of photos times 50 steps).
                    const resta = dellaTrigger.length === 0 ? segno : segno.filter(t => !hasTagIgnoringCase(dellaTrigger, t));
                    const messe = added.filter(t => !hasTagIgnoringCase(restano, t));
                    const nuovoSegno = messe.length === 0 ? resta : [...resta, ...messe];
                    const chiave = nuovoSegno.join('\u0000');
                    if (!segniUguali.has(chiave)) segniUguali.set(chiave, nuovoSegno);
                    segnati.set(nuova, segniUguali.get(chiave) as string[]);
                    return nuova;
                });
            });
        });
    };

    useEffect(() => { soundManager.enabled = soundEnabled; }, [soundEnabled]);

    // ITALIANO: La domanda arriva DOPO la scelta della lingua, mai insieme: due finestre
    //           sovrapposte al primo avvio sono un muro. Se la lingua non e' ancora stata
    //           scelta l'effetto non fa nulla e ripassa quando cambia showLangPicker.
    // ENGLISH: The question comes AFTER the language choice, never alongside it: two stacked
    //          dialogs on a first run are a wall. If the language has not been picked yet the
    //          effect does nothing and runs again when showLangPicker changes.
    useEffect(() => {
        // ITALIANO: tutte le uscite restituiscono la stessa pulizia. Con uscite anticipate "nude"
        //           il controllo dei tipi si lamenta che non tutti i rami restituiscono un valore.
        // ENGLISH: every exit returns the same cleanup. With bare early returns the type check
        //          complains that not all code paths return a value.
        let vivo = true;
        const pulisci = () => { vivo = false; };
        if (!apiElectron || typeof apiElectron.checkForUpdate !== 'function') return pulisci;
        if (showLangPicker) return pulisci;
        if (updateCheckChoice === null) { setUpdateAskOpen(true); return pulisci; }
        if (updateCheckChoice !== 'on') return pulisci;
        (async () => {
            try {
                const esito = await apiElectron.checkForUpdate();
                if (vivo && esito && esito.versione) setUpdateFound(esito);
            } catch (_) { /* senza rete non si dice niente / stays quiet when offline */ }
        })();
        return pulisci;
    }, [updateCheckChoice, showLangPicker]);

    // ITALIANO: Registra la risposta. Un solo punto che scrive, cosi' lo stato in memoria e
    //           quello su disco non possono divergere.
    // ENGLISH: Records the answer. A single writing point, so the in-memory state and the
    //          stored one cannot drift apart.
    const rispondiAggiornamenti = useCallback((scelta: 'on' | 'off') => {
        try { localStorage.setItem('updateCheck', scelta); } catch (_) { /* ignore */ }
        setUpdateCheckChoice(scelta);
        setUpdateAskOpen(false);
    }, []);
    useEffect(() => {
        const initAudio = () => { soundManager.init(); document.removeEventListener('click', initAudio); };
        document.addEventListener('click', initAudio);
        return () => document.removeEventListener('click', initAudio);
    }, []);
    useEffect(() => {
        function handleClickOutside(event: any) {
            if (aiutoRef.current && aiutoRef.current.contains(event.target)) return;
            if (settingsRef.current && !settingsRef.current.contains(event.target)) setIsSettingsOpen(false);
            if (mcpFinestraRef.current && !mcpFinestraRef.current.contains(event.target)) setMcpFinestraAperta(false);
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // ITALIANO: Quanto resta su la schermata di caricamento = il MAGGIORE fra due tempi:
    //             - un minimo di 3 secondi, cosi' non lampeggia via quando l'app e' gia' pronta;
    //             - il tempo che serve davvero a caricare, se e' piu' lungo.
    //           Finche' l'app non e' pronta la barra si ferma al 95%: arriva al 100% solo quando
    //           c'e' davvero tutto, cosi' non dice il falso.
    //           Prima la barra avanzava a scatti casuali e spariva in poco piu' di un secondo,
    //           senza alcun legame con il caricamento reale.
    // ENGLISH: How long the loading screen stays = the LONGER of two times:
    //            - a 3 second minimum, so it does not flash past when the app is already ready;
    //            - the time loading actually takes, when that is longer.
    //          Until the app is ready the bar stops at 95%: it only reaches 100% once everything
    //          really is there, so it never tells a lie.
    //          It used to advance in random jumps and vanish in barely over a second, with no
    //          connection to the real loading at all.
    const SPLASH_MIN_MS = 3000;
    const appPronta = paginaCaricata && chiaveApiCaricata;
    // ITALIANO: il momento di inizio sta in un ref, NON in una variabile dentro l'effetto. L'effetto
    //           dipende da appPronta e quindi si ri-crea quando l'app diventa pronta: se il tempo di
    //           inizio ripartiva da li', la barra tornava visibilmente a 0% e lo splash restava altri
    //           3 secondi interi. Col ref l'inizio e' fissato una volta sola, al lancio.
    // ENGLISH: the start time lives in a ref, NOT in a variable inside the effect. The effect depends
    //          on appPronta and so re-creates when the app turns ready: if the start time restarted
    //          there, the bar visibly fell back to 0% and the splash stayed a further full 3 seconds.
    //          With the ref the start is fixed once, at launch.
    const splashInizioRef = useRef<number | null>(null);
    useEffect(() => {
        if (!showSplash) return undefined;
        // ITALIANO: al PRIMO avvio la scelta lingua (z sopra) copre il caricamento. Se il conto dei
        //           3s partisse dal lancio, aspettando sul picker il caricamento finirebbe dietro e
        //           non si vedrebbe piu'. Quindi finche' il picker e' aperto il caricamento resta in
        //           attesa: il conto parte solo alla sua chiusura.
        // ENGLISH: on FIRST launch the language picker (higher z) covers the splash. If the 3s count
        //          started at launch, lingering on the picker would spend the splash behind it and it
        //          would never show. So while the picker is open the splash waits: the count starts
        //          only when the picker closes.
        if (showLangPicker) return undefined;
        if (splashInizioRef.current === null) splashInizioRef.current = Date.now();
        const interval = setInterval(() => {
            const trascorso = Date.now() - (splashInizioRef.current || Date.now());
            const perTempo = Math.min(100, (trascorso / SPLASH_MIN_MS) * 100);
            setSplashProgress(appPronta ? perTempo : Math.min(95, perTempo));
            if (trascorso >= SPLASH_MIN_MS && appPronta) {
                setSplashProgress(100);
                clearInterval(interval);
                setShowSplash(false);
            }
        }, 50);
        return () => clearInterval(interval);
    }, [showSplash, appPronta, showLangPicker]);

    return (
        <div className={`h-screen transition-colors duration-500 overflow-hidden w-full ${isDarkMode ? 'dark' : ''}`}>
            {/* ITALIANO: Scelta lingua al PRIMO avvio — sta sopra a tutto (anche allo splash).
                          Usa i nomi nelle lingue native: niente immagini remote, funziona offline. */}
            {/* ENGLISH: FIRST-run language picker — sits above everything (splash included).
                         Uses native language names: no remote images, works offline. */}
            {showLangPicker && (
                <div className={`fixed inset-0 z-[10000] flex items-center justify-center p-6 transition-colors duration-500 ${isDarkMode ? 'bg-violet-950' : 'bg-violet-50'}`}>
                    <div className={`relative w-full max-w-xl p-8 ${isDarkMode ? 'bg-gray-900/70 border-gray-700/50' : 'bg-white/80 border-gray-200'} backdrop-blur-xl border shadow-2xl rounded-3xl flex flex-col gap-7 animate-in fade-in zoom-in duration-500`}>
                        <div className="flex flex-col items-center gap-3 text-center">
                            <img src="./logo.png" alt="" className="w-16 h-16 object-contain drop-shadow-md" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                            <h1 className={`text-2xl font-bold bg-clip-text text-transparent ${isDarkMode ? 'bg-gradient-to-r from-white to-gray-300' : 'bg-gradient-to-r from-gray-900 to-gray-600'}`}>Images Tag Manager for LORAs</h1>
                            <p className={`text-[10px] uppercase tracking-widest font-semibold ${isDarkMode ? 'text-violet-400' : 'text-violet-600'}`}>{tPending.langPickerTitle}</p>
                        </div>
                        <div className="grid grid-cols-3 gap-2.5">
                            {APP_LANGUAGES.map((l) => (
                                <button
                                    key={l.code}
                                    onClick={() => { setPendingLang(l.code); soundManager.pop(); }}
                                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all active:scale-95 [will-change:transform] [backface-visibility:hidden] [transform:translateZ(0)] ${pendingLang === l.code
                                        ? 'bg-gradient-to-r from-violet-500 to-purple-600 text-white border-transparent shadow-[0_0_16px_2px_rgba(139,92,246,0.45)] [mask-image:linear-gradient(to_right,transparent,black_1.5px,black_calc(100%-1.5px),transparent)]'
                                        : (isDarkMode ? 'bg-violet-900/40 border-violet-800/50 text-gray-300 hover:bg-violet-800/50 hover:border-violet-500/50' : 'bg-white/70 border-gray-200 text-gray-700 hover:bg-violet-50 hover:border-violet-300')}`}
                                >
                                    <img src={flagUri(l.flag)} alt="" className="w-5 h-5 rounded-full object-cover shadow-sm shrink-0" />
                                    <span className="truncate">{l.label}</span>
                                </button>
                            ))}
                        </div>
                        {/* ITALIANO: Conferma esplicita — l'etichetta è già nella lingua selezionata.
                            ENGLISH: Explicit confirmation — the label is already in the selected language. */}
                        <button
                            onClick={() => {
                                setLang(pendingLang);
                                try { localStorage.setItem('langChosen', '1'); } catch (_) { /* ignore */ }
                                setShowLangPicker(false);
                                soundManager.chime();
                            }}
                            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 text-white font-bold shadow-lg transition-all active:scale-95"
                        >
                            <Check size={18} />
                            {tPending.confirm}
                        </button>
                        <p className={`text-[11px] text-center ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`}>
                            {tPending.langPickerHint}
                        </p>
                    </div>
                </div>
            )}
            {/* ITALIANO: Schermata di caricamento con la STESSA veste della scelta lingua: sfondo
                          viola sfumato e finestra centrale sfocata con bordo e angoli tondi.
                          Prima era una pagina piatta senza finestra. */}
            {/* ENGLISH: Loading screen wearing the SAME look as the language picker: purple gradient
                         background and a centred blurred card with border and rounded corners.
                         It used to be a flat page with no card. */}
            {showSplash && (
                <div className={`fixed inset-0 z-[9999] flex items-center justify-center p-6 transition-colors duration-500 ${isDarkMode ? 'bg-violet-950' : 'bg-violet-50'}`}>
                    {/* ITALIANO: Riquadro sullo stile della schermata di avvio di Windows: tinta piena
                                  in sfumatura, angoli da 16px e nessun bordo (il bordo si vedeva come
                                  un filo chiaro). Tutta la tavolozza e' sul VIOLA: niente toni che
                                  tirano all'azzurro. */}
                    {/* ENGLISH: Card in the style of the Windows startup screen: a solid gradient, 16px
                                 corners and no border (a border showed as a light hairline). The whole
                                 palette stays VIOLET: no tones drifting towards light blue. */}
                    <div className={`relative w-full max-w-xl p-10 overflow-hidden shadow-2xl rounded-2xl flex flex-col items-center gap-6 animate-in fade-in zoom-in duration-500 ${isDarkMode
                        ? 'bg-gradient-to-br from-violet-950 to-violet-900'
                        : 'bg-gradient-to-br from-white to-violet-50'}`}>
                        {/* ITALIANO: il logo "respira" come nella schermata di Windows (vedi .logo-pulse) */}
                        {/* ENGLISH: the logo "breathes" like on the Windows screen (see .logo-pulse) */}
                        <div className="relative flex items-center justify-center">
                            <img src="./logo.png" alt="Logo" className="logo-pulse w-28 h-28 object-contain relative z-10" onError={(e) => { e.currentTarget.src = './icon.png'; e.currentTarget.onerror = (e2) => { const target = (e2 as Event).currentTarget as HTMLImageElement | null; if (target) target.style.display = 'none'; const fallback = document.getElementById('fallback-splash-logo'); if (fallback) fallback.classList.remove('hidden'); } }} />
                            <div id="fallback-splash-logo" className={`logo-pulse p-6 rounded-3xl hidden relative z-10 ${isDarkMode ? 'bg-violet-500/10 shadow-[0_0_40px_rgba(139,92,246,0.25)]' : 'bg-violet-50 shadow-xl'}`}>
                                <Tag size={72} className="text-violet-400" strokeWidth={1.5} />
                            </div>
                        </div>
                        <div className="text-center">
                            <h1 className={`text-3xl font-black tracking-tight bg-clip-text text-transparent ${isDarkMode ? 'bg-gradient-to-r from-white to-violet-300' : 'bg-gradient-to-r from-gray-900 to-violet-600'}`}>
                                {t.appTitle}
                            </h1>
                            {/* ITALIANO: niente sottotitolo "For LORAs": il titolo lo contiene gia'
                                          ("Images Tag Manager for LORAs"), era scritto due volte. */}
                            {/* ENGLISH: no "For LORAs" subtitle: the title already contains it
                                         ("Images Tag Manager for LORAs"), it was written twice. */}
                            <p className={`mt-3 text-xs font-semibold tracking-wide ${isDarkMode ? 'text-violet-300' : 'text-violet-500'}`}>
                                v{appVersion}
                            </p>
                        </div>
                        <div className={`w-64 h-1.5 rounded-full overflow-hidden ${isDarkMode ? 'bg-violet-950' : 'bg-violet-100'}`}>
                            <div
                                className="h-full bg-violet-500 transition-all duration-100 ease-out"
                                style={{ width: `${splashProgress}%` }}
                            />
                        </div>
                        {/* ITALIANO: qui c'era la nota sull'antivirus. Tolta su richiesta: la schermata di
                                      avvio dura pochi secondi e quel testo la appesantiva. L'avviso resta
                                      dove c'e' il tempo di leggerlo, cioe' nella pagina di benvenuto
                                      dell'installer (build/lang-strings.nsh, AV_NOTICE_TEXT). */}
                        {/* ENGLISH: the antivirus note used to be here. Removed on request: the startup
                                     screen only lasts a few seconds and that text weighed it down. The
                                     notice stays where there is time to read it, i.e. the installer's
                                     welcome page (build/lang-strings.nsh, AV_NOTICE_TEXT). */}
                        {/* ITALIANO: Il copyright sta in una fascia a se', attaccata al fondo della finestra:
                                      i margini negativi la fanno arrivare fino ai bordi e gli angoli bassi
                                      seguono quelli della finestra. Viola PIU' SCURO del riquadro, cosi' si
                                      stacca senza introdurre azzurro. Apre il profilo GitHub. */}
                        {/* ENGLISH: The copyright sits in its own strip welded to the bottom of the card:
                                     negative margins carry it to the edges and its bottom corners follow the
                                     card's. A DARKER violet than the card, so it separates without bringing
                                     any light blue in. It opens the GitHub profile. */}
                        <button
                            onClick={() => {
                                const api = (window as any).electronAPI;
                                if (api && typeof api.openExternal === 'function') api.openExternal(GITHUB_PROFILE);
                                else window.open(GITHUB_PROFILE, '_blank', 'noopener');
                            }}
                            title="github.com/xXIlRizzoXx"
                            className={`self-stretch -mx-10 -mb-10 mt-2 px-10 py-3 rounded-b-2xl text-xs font-semibold tracking-wide transition-colors ${isDarkMode
                                ? 'bg-violet-950 text-violet-200 hover:bg-violet-900 hover:text-white'
                                : 'bg-violet-200 text-violet-900 hover:bg-violet-300'}`}
                        >
                            © xXIlRizzoXx
                        </button>
                    </div>
                </div>
            )}
            
            {toast.show && <Toast id={toast.id} message={toast.message} type={toast.type} inVisualizzatore={!!selectedImageId} sopraPannelloRidotto={sceltaInBlocco && bulkPanelRidotto} sopraPannelloAperto={sceltaInBlocco && !bulkPanelRidotto} onClose={() => setToast(prev => ({ ...prev, show: false }))} />}
            {/* ITALIANO: Finestre di dialogo per conferme e riepilogo importazione */}
            {/* ENGLISH: Dialog boxes for confirmations and import summary */}
            <ExportChoiceDialog
                isOpen={!!exportChoice}
                riepilogo={exportChoice ? exportChoice.riepilogo : null}
                t={t}
                isDarkMode={isDarkMode}
                onCancel={() => setExportChoice(null)}
                onConfirm={avviaExport}
            />
            <UpdateDialog
                isOpen={updateAskOpen}
                title={t.updateAskTitle}
                message={t.updateAskMsg}
                confirmLabel={t.updateAskYes}
                cancelLabel={t.updateAskNo}
                onConfirm={() => rispondiAggiornamenti('on')}
                onCancel={() => rispondiAggiornamenti('off')}
                isDarkMode={isDarkMode}
            />
            <UpdateDialog
                isOpen={!!updateFound}
                title={t.updateFoundTitle}
                message={t.updateFoundMsg.replace('{current}', appVersion).replace('{latest}', updateFound ? updateFound.versione : '')}
                confirmLabel={t.updateOpenPage}
                cancelLabel={t.updateLater}
                onConfirm={() => {
                    if (updateFound && apiElectron && typeof apiElectron.openExternal === 'function') apiElectron.openExternal(updateFound.pagina);
                    setUpdateFound(null);
                }}
                onCancel={() => setUpdateFound(null)}
                isDarkMode={isDarkMode}
            />
            <CustomConfirmDialog isOpen={confirmDialog.isOpen} title={confirmDialog.title} message={confirmDialog.message} onConfirm={confirmDialog.onConfirm} onCancel={confirmDialog.onCancel} sopra={!!confirmDialog.sopra} t={t} isDarkMode={isDarkMode} />
            {/* ITALIANO: area di RILASCIO che appare mentre si trascinano file sopra la finestra. */}
            {/* ENGLISH: DROP overlay shown while files are dragged over the window. */}
            {isDragging && (
                <div className="fixed inset-0 z-[400] flex items-center justify-center bg-indigo-950/70 backdrop-blur-sm pointer-events-none animate-in fade-in">
                    <div className="flex flex-col items-center gap-4 px-12 py-10 rounded-3xl border-4 border-dashed border-indigo-400 bg-indigo-900/40 shadow-2xl">
                        <ImageIcon size={56} className="text-indigo-300" />
                        <p className="text-xl font-bold text-white">{t.dropImagesHere}</p>
                        <p className="text-sm text-indigo-200">{t.dropReleaseHint}</p>
                    </div>
                </div>
            )}

            <TagFileEditor
                isOpen={isTagEditorOpen}
                onClose={() => setIsTagEditorOpen(false)}
                t={t}
                isDarkMode={isDarkMode}
                lang={lang}
                showNotification={showNotification}
                onFileSaved={handleTagEditorSaved}
                onDirtyChange={segnaEditorSporco}
                scritturaInCorso={scritturaInCorso}
                iniziaScrittura={iniziaScritturaSingola}
                projectTags={allUniqueTags}
                onImportTagsToProject={(tagsFromEditor: string[]) => {
                    // ITALIANO: i tag aperti/importati nell'editor entrano anche nella palette del
                    //           progetto (riquadro di selezione in blocco), senza doppioni a parte le
                    //           maiuscole, come nella casella "aggiungi al progetto".
                    // ENGLISH: tags opened/imported in the editor also enter the project palette
                    //          (bulk-selection panel), without duplicates apart from case, as in the
                    //          "add to project" box.
                    const puliti = uniqueTagsIgnoringCase(tagsFromEditor.map(s => String(s).trim()).filter(Boolean)).filter(tag => !hasTagIgnoringCase(allUniqueTags, tag));
                    if (puliti.length > 0) setCustomProjectTags(prev => [...prev, ...puliti.filter(tag => !hasTagIgnoringCase(prev, tag))]);
                }}
            />
            <SaveBeforeCloseDialog
                isOpen={saveCloseDialog.isOpen}
                isSaving={saveCloseDialog.isSaving}
                // ITALIANO: dalla X della finestra si chiude il PROGRAMMA, non solo il progetto: lo dicono
                //           titolo e testo (prima diceva "Chiudere il progetto attuale?", visto dal vivo).
                // ENGLISH: from the window's X the PROGRAM closes, not just the project: title and text say so
                //          (it used to say "Close the current project?", seen live).
                title={chiusuraFinestraRef.current ? t.closeAppTitle : t.closeAllTitle}
                message={chiusuraFinestraRef.current ? t.closeAppUnsavedMsg : t.closeAllUnsavedMsg}
                onSave={handleSaveAndCloseProject}
                onDiscard={handleDiscardAndClose}
                onCancel={handleCancelClose}
                t={t}
                isDarkMode={isDarkMode}
            />
            {/* ITALIANO: `coperto` = le finestre che stanno sopra il riepilogo, le stesse di handleDroppedFiles. */}
            {/* ENGLISH: `coperto` = the dialogs that sit above the summary, the same as in handleDroppedFiles. */}
            <ImportSummaryDialog isOpen={importSummary.isOpen} summary={importSummary.summary} coperto={isTagEditorOpen || isApiKeyDialogOpen || !!aiuto || saveCloseDialog.isOpen || (confirmDialog.isOpen && !!confirmDialog.sopra)} lang={lang} onConfirm={confermaImport} onCancel={() => { setImportSummary({ isOpen: false, summary: null, pendingData: null }); if (folderInputRef.current) folderInputRef.current.value = ''; }} t={t} isDarkMode={isDarkMode} />

            {/* ITALIANO: Dialog inserimento / verifica API Key Gemini */}
            {/* ENGLISH: Gemini API Key entry / verification dialog */}
            {isApiKeyDialogOpen && (
                <div className={`fixed inset-0 z-[400] flex items-center justify-center p-4 ${isDarkMode ? 'bg-black/80' : 'bg-gray-900/50'} backdrop-blur-sm animate-in fade-in`}>
                    <div className={`w-full max-w-md p-6 rounded-3xl shadow-2xl border ${isDarkMode ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'} flex flex-col gap-4`}>
                        <div className="flex items-center gap-3 mb-1">
                            <div className="p-2 bg-purple-100 dark:bg-purple-900/30 text-purple-500 rounded-xl">
                                <KeyRound size={24} />
                            </div>
                            <h2 className={`text-xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{t.apiKeyTitle || 'API Key Gemini'}</h2>
                        </div>
                        <p className={`text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>{t.apiKeyDesc || 'Per usare Gemini è necessaria una API key gratuita di Google AI Studio.'}</p>
                        <div className={`p-3 rounded-xl text-xs ${isDarkMode ? 'bg-gray-800 text-gray-400' : 'bg-gray-50 text-gray-500'}`}>
                            <p className="mb-2"><strong>{t.apiKeyHowTo || 'Come ottenerla:'}</strong></p>
                            <ol className="list-decimal pl-4 space-y-1">
                                <li><a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="text-indigo-500 hover:underline">{t.apiKeyStep1 || 'Vai su Google AI Studio'}</a></li>
                                <li>{t.apiKeyStep2 || 'Accedi col tuo account Google'}</li>
                                <li>{t.apiKeyStep3 || 'Clicca su "Create API key"'}</li>
                                <li>{t.apiKeyStep4 || 'Copia e incolla qui sotto'}</li>
                            </ol>
                        </div>
                        <input
                            type="password"
                            value={tempApiKey}
                            onChange={(e) => { setTempApiKey(e.target.value); setApiKeyError(''); }}
                            onKeyDown={(e) => { if (e.key === 'Enter' && !isVerifyingApiKey) handleVerifyApiKey(); }}
                            placeholder={t.apiKeyPlaceholder || 'Incolla qui la tua API Key...'}
                            autoComplete="off"
                            spellCheck={false}
                            className={`w-full px-4 py-3 rounded-xl border outline-none focus:ring-2 focus:ring-indigo-500 ${isDarkMode ? 'bg-gray-800 border-gray-700 text-white' : 'bg-white border-gray-300 text-gray-900'}`}
                        />
                        {apiKeyError && (
                            <div className={`text-xs rounded-lg px-3 py-2 ${isDarkMode ? 'bg-red-900/30 text-red-400 border border-red-800/50' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                                {apiKeyError}
                            </div>
                        )}
                        <div className="flex justify-end gap-3 mt-1">
                            <button
                                onClick={() => { fermaClicDiSeguito(); setIsApiKeyDialogOpen(false); if (!geminiApiKey) setAiEnabled(false); }}
                                disabled={isVerifyingApiKey}
                                className={`px-4 py-2 rounded-xl font-medium transition-colors ${isDarkMode ? 'bg-gray-800 hover:bg-gray-700 text-gray-300' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'}`}
                            >
                                {t.cancel || 'Annulla'}
                            </button>
                            <button
                                onClick={handleVerifyApiKey}
                                disabled={isVerifyingApiKey || tempApiKey.trim().length < 20}
                                className="px-4 py-2 rounded-xl font-medium bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white transition-colors shadow-md flex items-center gap-2"
                            >
                                {isVerifyingApiKey && <Loader2 size={14} className="animate-spin" />}
                                {isVerifyingApiKey ? (t.aiKeyVerifying || 'Verifica in corso…') : (t.apiKeySaveButton || 'Verifica e salva')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <input type="file" {...{webkitdirectory: "true", directory: "true"} as any} multiple ref={folderInputRef} className="hidden" onChange={handleFolderUploadFallback} />
            {/* ITALIANO: Selettore per singole immagini + relativi .txt (punto 12) */}
            {/* ENGLISH: Picker for individual images + their .txt files (item 12) */}
            {/* ITALIANO: accept solo immagini = nel selettore i file di testo NON si vedono */}
            {/* ENGLISH: images-only accept = text files are NOT shown in the picker */}
            <input type="file" accept="image/*,.heic,.heif" multiple ref={imagesInputRef} className="hidden" onChange={handleImagesUpload} />

            {/* ITALIANO: la finestra con la spiegazione di una sezione delle Impostazioni (tasto "?").
                          Si chiude con Chiudi, con Esc o cliccando fuori; il pannello resta aperto.
                ENGLISH: the window with the explanation of a Settings section ("?" button). It closes
                         with Close, Esc or a click outside; the panel stays open.
                ITALIANO: il clic fuori chiude al rilascio (useChiusuraSfondo), non alla pressione: l'ascolto sul
                          documento guarda la pressione, e deve trovare la finestra ancora montata, se no chiuderebbe
                          anche Impostazioni e la finestrella MCP.
                ENGLISH: the click outside closes on release (useChiusuraSfondo), not on press: the document listener
                         looks at the press, and must find the window still mounted, or it would close Settings and
                         the MCP window too. */}
            {aiuto && (
                <div ref={aiutoRef} role="dialog" aria-modal="true" aria-labelledby="aiuto-titolo"
                    {...chiusuraSfondoAiuto}
                    onClickCapture={ignoraAperturaAiuto}
                    className={`fixed inset-0 z-[450] flex items-center justify-center p-4 md:p-6 ${isDarkMode ? 'bg-black/70' : 'bg-gray-900/40'} backdrop-blur-sm animate-in fade-in`}>
                    <div className={`w-full max-w-lg max-h-[85vh] flex flex-col rounded-2xl shadow-2xl border overflow-hidden ${isDarkMode ? 'bg-gray-900 border-gray-700 text-gray-200' : 'bg-white border-gray-200 text-gray-800'}`}>
                        <div className={`flex items-center justify-between gap-3 px-5 py-3 border-b ${isDarkMode ? 'border-gray-800' : 'border-gray-100'}`}>
                            <h3 id="aiuto-titolo" className="text-sm font-bold">{testiAiuto[aiuto].titolo}</h3>
                            <button onClick={() => { fermaClicDiSeguito(); setAiuto(null); }} title={t.close} aria-label={t.close}
                                className={`p-1 rounded-lg ${isDarkMode ? 'hover:bg-gray-800 text-gray-400' : 'hover:bg-gray-100 text-gray-500'}`}><X size={16} /></button>
                        </div>
                        <div className="flex flex-col gap-3 px-5 py-4 overflow-y-auto text-[13px] leading-relaxed">
                            {testiAiuto[aiuto].testi.filter(Boolean).map((testo, i) => <p key={i}>{testo}</p>)}
                            {aiuto === 'claudeDesktop' && guidaClaude()}
                        </div>
                        <div className={`flex justify-end px-5 py-3 border-t ${isDarkMode ? 'border-gray-800' : 'border-gray-100'}`}>
                            <button onClick={() => { fermaClicDiSeguito(); setAiuto(null); }} autoFocus
                                className="px-4 py-1.5 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white">{t.close}</button>
                        </div>
                    </div>
                </div>
            )}

            {isTrashOpen && (
                <div className={`fixed inset-0 z-[120] flex items-center justify-center p-4 md:p-6 ${isDarkMode ? 'bg-black/80' : 'bg-gray-900/50'} backdrop-blur-sm animate-in fade-in`}>
                    <div className={`w-full max-w-5xl h-[80vh] flex flex-col rounded-3xl shadow-2xl overflow-hidden border ${isDarkMode ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'}`}>
                        <div className={`p-4 md:p-6 border-b flex justify-between items-center ${isDarkMode ? 'border-gray-800 bg-gray-800/50' : 'border-gray-100 bg-gray-50/50'}`}>
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-red-100 dark:bg-red-900/30 text-red-500 rounded-xl">
                                    <Trash2 size={24} />
                                </div>
                                <div>
                                    <h2 className={`text-xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{t.trash}</h2>
                                    <p className={`text-sm ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>{t.trashCount.replace('{n}', String(trashedImages.length))}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                {ultimoSvuotamento && (
                                    <button
                                        onClick={annullaSvuotamento}
                                        disabled={ripristinoInCorso || isEmptyingTrash}
                                        title={t.undoEmptyHint}
                                        className={`flex items-center gap-2 px-4 py-2 ${isDarkMode ? 'bg-gray-800 hover:bg-gray-700 text-gray-200 border-gray-700' : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200'} border rounded-xl font-medium transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed`}
                                    >
                                        {ripristinoInCorso ? <Loader2 size={18} className="animate-spin" /> : <Undo2 size={18} />}
                                        <span className="hidden sm:inline">{t.undoEmptyTrash}</span>
                                    </button>
                                )}
                                {trashedImages.length > 0 && (
                                    <>
                                        <button
                                            onClick={() => { fermaClicDiSeguito(); handleRestoreAll(); }}
                                            disabled={isEmptyingTrash || ripristinoInCorso}
                                            className={`flex items-center gap-2 px-4 py-2 ${isDarkMode ? 'bg-gray-800 hover:bg-gray-700 text-gray-200 border-gray-700' : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200'} border rounded-xl font-medium transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed`}
                                        >
                                            <RefreshCw size={18} />
                                            <span className="hidden sm:inline">{t.restoreAll}</span>
                                        </button>
                                        <button 
                                            onClick={() => {
                                                setConfirmDialog({
                                                    isOpen: true,
                                                    title: t.emptyTrash,
                                                    message: t.confirmEmptyTrash,
                                                    onConfirm: handleEmptyTrash,
                                                    onCancel: () => setConfirmDialog(prev => ({ ...prev, isOpen: false }))
                                                });
                                            }}
                                            disabled={isEmptyingTrash || ripristinoInCorso}
                                            className="flex items-center gap-2 px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-xl font-medium transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            <Trash size={18} />
                                            <span className="hidden sm:inline">{t.emptyTrash}</span>
                                        </button>
                                    </>
                                )}
                                <button onClick={() => { fermaClicDiSeguito(); setIsTrashOpen(false); }} className={`p-2 rounded-xl transition-colors ${isDarkMode ? 'hover:bg-gray-800 text-gray-400' : 'hover:bg-gray-100 text-gray-500'}`}>
                                    <X size={24} />
                                </button>
                            </div>
                        </div>
                        
                        <div className={`flex-1 flex flex-col min-h-0 ${isDarkMode ? 'bg-gray-900' : 'bg-gray-50'}`}>
                            {/* ITALIANO: Dove stanno DAVVERO questi file. Il cestino dell'app e' solo una lista: le
                                foto restano nella cartella dell'utente finche' non si svuota, e allora escono di li'
                                e vanno nel Cestino di Windows. L'app non lo diceva da nessuna parte, e in tre altre
                                finestre rassicura invece che "i file su disco non vengono toccati": chi legge quelle
                                arriva qui convinto che nemmeno questo tasto tocchi niente. Detto PRIMA di premere,
                                non dentro la finestra di conferma che si legge di fretta.
                                ENGLISH: where these files REALLY are. The app's trash is just a list: the photos stay
                                in the user's folder until it is emptied, and only then do they leave it for the
                                Windows Recycle Bin. The app said this nowhere, while three other dialogs promise that
                                "files on disk are not touched" - whoever read those arrives here sure that this
                                button touches nothing either. Said BEFORE the click, not inside the confirm box
                                that gets skimmed. */}
                            {trashedImages.length > 0 && (
                                <div className={`px-4 py-2.5 border-b flex items-start gap-2 shrink-0 text-xs ${isDarkMode ? 'border-gray-800 bg-amber-500/10 text-amber-300' : 'border-gray-200 bg-amber-50 text-amber-800'}`}>
                                    <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                                    <span>{t.trashInfo}</span>
                                </div>
                            )}
                            {trashedImages.length > 0 && (
                                <div className={`p-4 border-b flex flex-col sm:flex-row justify-between items-center gap-4 shrink-0 ${isDarkMode ? 'border-gray-800 bg-gray-900/50' : 'border-gray-200 bg-white/50'}`}>
                                    <div className="flex items-center gap-2">
                                        <ArrowDownUp size={16} className={isDarkMode ? 'text-gray-400' : 'text-gray-500'} />
                                        <select value={trashSortOrder} onChange={(e) => setTrashSortOrder(e.target.value)} className={`text-sm rounded-lg border-none focus:ring-0 cursor-pointer font-medium ${isDarkMode ? 'bg-transparent text-gray-300' : 'bg-transparent text-gray-700'}`}>
                                            <option value="name-asc" className={isDarkMode ? 'bg-gray-800' : 'bg-white'}>{t.sortNameAsc}</option>
                                            <option value="name-desc" className={isDarkMode ? 'bg-gray-800' : 'bg-white'}>{t.sortNameDesc}</option>
                                            <option value="date-asc" className={isDarkMode ? 'bg-gray-800' : 'bg-white'}>{t.sortDateAsc}</option>
                                            <option value="date-desc" className={isDarkMode ? 'bg-gray-800' : 'bg-white'}>{t.sortDateDesc}</option>
                                        </select>
                                    </div>
                                    <div className={`flex items-center gap-3 px-4 py-2 rounded-xl border shadow-sm ${isDarkMode ? 'bg-gray-800/50 border-gray-700/50' : 'bg-white border-gray-200'}`}>
                                        <ZoomOut size={14} className="text-gray-400" />
                                        <input type="range" min="150" max="400" value={trashImageWidth} onChange={(e) => setTrashImageWidth(Number(e.target.value))} className="w-24 md:w-32 h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-700 accent-indigo-500" />
                                        <ZoomIn size={14} className="text-gray-400" />
                                    </div>
                                </div>
                            )}
                            <div className="flex-1 overflow-y-auto p-4 md:p-6 relative">
                                {trashedImages.length === 0 ? (
                                    <div className="h-full flex flex-col items-center justify-center text-center">
                                        <div className={`w-24 h-24 rounded-full flex items-center justify-center mb-6 ${isDarkMode ? 'bg-gray-800 text-gray-600' : 'bg-gray-100 text-gray-300'}`}>
                                            <Trash2 size={48} />
                                        </div>
                                        <h3 className={`text-xl font-bold mb-2 ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>{t.trashEmpty}</h3>
                                        {ultimoSvuotamento && (
                                            <>
                                                <p className={`text-sm max-w-md leading-relaxed mb-5 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>{t.undoEmptyHint}</p>
                                                <button
                                                    onClick={annullaSvuotamento}
                                                    disabled={ripristinoInCorso || isEmptyingTrash}
                                                    className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-medium transition-all shadow-md shadow-indigo-500/20 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                                                >
                                                    {ripristinoInCorso ? <Loader2 size={18} className="animate-spin" /> : <Undo2 size={18} />}
                                                    {ripristinoInCorso ? t.undoEmptyWorking : t.undoEmptyTrash}
                                                </button>
                                            </>
                                        )}
                                    </div>
                                ) : (
                                    <div className="grid gap-4 md:gap-6 transition-all duration-300 items-start" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${trashImageWidth}px, 1fr))` }}>
                                        {sortedTrashedImages.map(img => (
                                            <div key={img.id} className={`group ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all border flex flex-col h-full`}>
                                                <div className={`relative ${isDarkMode ? 'bg-gray-900' : 'bg-gray-50'} overflow-hidden shrink-0 flex justify-center items-center ${viewMode === 'square' ? 'aspect-square' : ''}`} style={viewMode === 'original' ? { height: 'auto', minHeight: '120px' } : {}}>
                                                    {senzaAnteprima(img)
                                                        ? <AnteprimaNonDisponibile img={img} isDarkMode={isDarkMode} t={t} />
                                                        : <img src={img.thumb} alt="Trash preview" loading="lazy" className={`w-full ${viewMode === 'square' ? 'h-full object-cover' : 'h-auto object-contain'} opacity-70`} />}
                                                    
                                                    {qualityWarningText(t, img.width, img.height, lang) !== null && (
                                                        <div className="absolute top-2 right-2 z-30" title={qualityWarningText(t, img.width, img.height, lang) || undefined}>
                                                            <div className="p-1.5 bg-yellow-500 text-white rounded-lg shadow-md cursor-help">
                                                                <AlertTriangle size={16} strokeWidth={2.5} />
                                                            </div>
                                                        </div>
                                                    )}
                                                    
                                                    <button onClick={() => handleRestore(img.id)} disabled={isEmptyingTrash} className="absolute top-2 left-2 p-1.5 bg-black/50 hover:bg-green-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all z-20 disabled:cursor-not-allowed" title={t.restore}><RefreshCw size={14} /></button>
                                                    <button onClick={() => {
                                                        setConfirmDialog({
                                                            isOpen: true,
                                                            title: t.deletePermanently,
                                                            message: t.confirmDelete,
                                                            onConfirm: () => {
                                                                handleDeletePermanently(img.id);
                                                                setConfirmDialog(prev => ({ ...prev, isOpen: false }));
                                                            },
                                                            onCancel: () => setConfirmDialog(prev => ({ ...prev, isOpen: false }))
                                                        });
                                                    }} disabled={isEmptyingTrash} className={`absolute top-2 ${qualityWarningText(t, img.width, img.height, lang) !== null ? 'right-10' : 'right-2'} p-1.5 bg-black/50 hover:bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all z-20 disabled:cursor-not-allowed`} title={t.deletePermanently}><X size={14} /></button>
                                                </div>
                                                <div className={`p-3 flex-1 flex flex-col ${isDarkMode ? 'bg-gray-800' : 'bg-white'}`}>
                                                    <div className={`flex-1 rounded-xl border p-1 ${isDarkMode ? 'bg-gray-900/30 border-gray-700/50' : 'bg-gray-50 border-gray-100'}`}>
                                                        <TagInput lang={lang} tags={img.tags} setTags={() => {}} placeholder="" maxHeight={viewMode === 'original' ? 'flex-1 h-full max-h-none' : 'max-h-[180px]'} readOnly={true} isDarkMode={isDarkMode} />
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {selectedImageId && (
                <Lightbox
                    globalTriggers={globalTriggers}
                    image={lightboxImages.find(img => img.id === selectedImageId)}
                    onClose={() => setSelectedImageId(null)}
                    updateTags={updateImageTags}
                    allTags={allUniqueTags}
                    addProjectTag={(tag: string) => { if (!hasTagIgnoringCase(allUniqueTags, tag)) setCustomProjectTags(prev => hasTagIgnoringCase(prev, tag) ? prev : [...prev, tag]); }}
                    t={t}
                    onNext={handleNext}
                    onPrev={handlePrev}
                    hasNext={(lightboxImages.length - 1) > currentIndex}
                    hasPrev={currentIndex > 0}
                    slideDirection={slideDirection}
                    showNotification={showNotification}
                    updateOriginalTags={updateOriginalTags}
                    confermaSovrascrittura={confermaSovrascrittura}
                    scritturaInCorso={scritturaInCorso}
                    iniziaScrittura={iniziaScritturaSingola}
                    dirHandle={lightboxImages.find(img => img.id === selectedImageId)?.dirHandle || null}
                    isDarkMode={isDarkMode}
                    onMoveToTrash={handleTrashFromLightbox}
                    imageIndex={currentIndex}
                    imageCount={lightboxImages.length}
                    copiedTags={copiedTags}
                    onCopyTags={(tags: string[]) => { setCopiedTags([...tags]); showNotification(t.tagsCopiedNotif, 'success'); }}
                    lang={lang}
                    aiEnabled={aiEnabled}
                    aiBusy={isAIBusy}
                    onAITagSingle={handleAITagSingle}
                    tastiBloccati={isTagEditorOpen || confirmDialog.isOpen || saveCloseDialog.isOpen || importSummary.isOpen || isApiKeyDialogOpen || isStatsOpen || !!exportChoice || updateAskOpen || !!updateFound || !!aiuto}
                />
            )}

            {/* ITALIANO: sfondo generale dell'app: un unico viola pieno, uguale su tutti i lati.
                          Prima era una sfumatura diagonale (grigio-osso a sinistra, slate-azzurro a
                          destra) e ai margini dell'app si vedevano due lineette di colore diverso. */}
            {/* ENGLISH: overall app background: a single solid violet, identical on every side. It
                         used to be a diagonal gradient (bone-gray on the left, slate-blue on the
                         right) and two differently-coloured lines showed in the app's margins. */}
            <div className={`fixed inset-0 z-0 transition-colors duration-500 ${isDarkMode ? 'bg-violet-950' : 'bg-violet-50'}`}></div>

            {/* ITALIANO: Rientro UGUALE su tutti i lati (p-4/p-6) e nessun tetto di larghezza,
                          così su schermi larghi la finestra interna non lascia grandi fasce ai lati.
                ENGLISH: EQUAL inset on every side (p-4/p-6) and no width cap, so on wide screens
                         the inner window doesn't leave big empty bands left and right. */}
            <div className="relative z-10 w-full p-4 md:p-6 mx-auto h-full">
                <div className={`${isDarkMode ? 'bg-gray-900/70 border-gray-700/50' : 'bg-white/80 border-gray-200'} backdrop-blur-xl border shadow-2xl rounded-3xl overflow-hidden transition-all duration-500 flex flex-col relative h-full max-h-[calc(100vh-2rem)] md:max-h-[calc(100vh-3rem)]`}>
                    
                    {/* ITALIANO: z-[160] sopra il pannello in blocco (z-[150]): le tendine Impostazioni e MCP stanno nel livello
                                  dell'intestazione, e con una foto selezionata il pannello copriva lingua e comandi MCP.
                        ENGLISH: z-[160] above the bulk panel (z-[150]): the Settings and MCP drop-downs live in the header's
                                 layer, and with a photo selected the panel covered language and MCP commands. */}
                    <div className={`border-b ${isDarkMode ? 'border-gray-800/50 bg-black/20' : 'border-gray-200 bg-gray-50/50'} p-4 md:p-5 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0 z-[160]`}>
                        <div className="flex-1 flex justify-start w-full md:w-auto">
                        </div>
                        <div className="flex-1 flex justify-center items-center gap-3 w-full md:w-auto">
                            <div className="hidden sm:block relative">
                                <img src="./logo.png" alt="Logo" className="w-12 h-12 object-contain drop-shadow-md" onError={(e) => { e.currentTarget.src = './icon.png'; e.currentTarget.onerror = (e2) => { const target = (e2 as Event).currentTarget as HTMLImageElement | null; if (target) target.style.display = 'none'; const fallback = document.getElementById('fallback-header-logo'); if (fallback) fallback.classList.remove('hidden'); } }} />
                                <div id="fallback-header-logo" className="p-2 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg shadow-md hidden"><Tag className="text-white" size={20} /></div>
                            </div>
                            <h1 className={`text-lg md:text-xl font-bold bg-clip-text text-transparent ${isDarkMode ? 'bg-gradient-to-r from-white to-gray-300' : 'bg-gradient-to-r from-gray-900 to-gray-600'} whitespace-nowrap`}>{t.appTitle}</h1>
                        </div>
                        <div className="flex-1 flex justify-end w-full md:w-auto gap-2">
                            {/* ITALIANO: semaforo del server MCP, solo con il server acceso nelle Impostazioni: verde se
                                          un'AI si e' gia' collegata, giallo con un'AI al lavoro, rosso se nessuna AI si e' ancora
                                          collegata, triangolo rosso se acceso ma non partito. Il clic apre
                                          una finestrella con lo stato e i dati da dare alle AI esterne.
                                ENGLISH: MCP server light, only with the server switched on in Settings: green once an AI
                                         has connected, yellow with an AI at work, red while no AI has connected yet, red triangle
                                         if on but not started. A click opens a small window
                                         with the state and the details to give to external AIs. */}
                            {window.electronAPI?.mcp && mcpStato?.acceso && (() => {
                                // ITALIANO: il triangolo solo se il server non gira; un salvataggio fallito con il server attivo
                                //           non cambia la luce (l'errore lo dice la finestrella).
                                // ENGLISH: the triangle only if the server is not running; a failed save with the server
                                //          active does not change the light (the small window tells the error).
                                // ITALIANO: acceso ma non ancora attivo, senza errori, vuol dire che sta partendo: grigio.
                                // ENGLISH: on but not active yet, with no error, means it is starting: grey.
                                // ITALIANO: attivo ma nessuna AI col codice giusto si e' ancora fatta viva: rosso ("attesa").
                                //           Il guasto vero si distingue col triangolo al posto del pallino.
                                // ENGLISH: active but no AI with the right token has shown up yet: red ("attesa"). The
                                //          real fault is told apart by the triangle in place of the dot.
                                const stato = mcpStato.errore === 'porta' || mcpStato.errore === 'avvio' ? 'errore' : !mcpStato.attivo ? 'partenza' : mcpAlLavoro ? 'lavoro' : !mcpStato.ultimoContatto ? 'attesa' : 'ascolto';
                                // ITALIANO: un'estensione di Claude Desktop vecchia si dice nel titolo e con un segno sul pulsante,
                                //           senza cambiare il colore: il verde resta solo per il contatto di un'AI.
                                // ENGLISH: an old Claude Desktop extension is told in the title and with a mark on the button,
                                //          without changing the colour: green stays only for an AI's contact.
                                const testo = { errore: t.mcpLightError, partenza: t.mcpTitle, lavoro: t.mcpLightBusy, attesa: t.mcpLightWaiting, ascolto: t.mcpLightOn }[stato] + (ponteVecchio ? ` · ${t.mcpBridgeOldShort}` : '');
                                const luce = { errore: '', partenza: 'bg-gray-400', lavoro: 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)] animate-pulse', attesa: 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]', ascolto: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]' }[stato];
                                return (
                                    <div className="relative" ref={mcpFinestraRef}>
                                        <button
                                            data-mcp-luce={stato}
                                            title={testo}
                                            aria-label={testo}
                                            aria-expanded={mcpFinestraAperta}
                                            onClick={() => {
                                                // ITALIANO: aprendo si rilegge lo stato del server. ENGLISH: opening reads the server state again.
                                                if (!mcpFinestraAperta) window.electronAPI?.mcp?.getStatus().then(setMcpStato).catch(() => { });
                                                setMcpFinestraAperta(v => !v);
                                            }}
                                            className={`flex items-center gap-2 p-2 md:px-3 md:py-2 rounded-xl ${isDarkMode ? 'bg-gray-800/50 hover:bg-gray-700 border-gray-700/50 text-gray-300' : 'bg-white hover:bg-gray-50 border-gray-200 text-gray-600'} border shadow-sm transition-colors focus:outline-none`}
                                        >
                                            {stato === 'errore'
                                                ? <AlertTriangle size={14} strokeWidth={2.5} className="shrink-0 text-red-500" />
                                                : <span className={`w-3 h-3 rounded-full shrink-0 ${luce}`} />}
                                            <span className="font-semibold text-sm hidden sm:inline-block">MCP</span>
                                            {ponteVecchio && <AlertTriangle data-mcp-luce-ponte size={12} strokeWidth={2.5} className="shrink-0 text-amber-500" />}
                                        </button>
                                        {mcpFinestraAperta && (
                                            <div data-mcp-finestra className={`absolute right-0 mt-2 w-80 max-h-[calc(100vh-8.5rem)] overflow-y-auto overscroll-contain ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} rounded-2xl shadow-xl border p-4 z-50 animate-in fade-in slide-in-from-top-2`}>
                                                <div className={`flex items-center gap-2 text-sm font-medium mb-1 ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    <Plug size={16} className="text-emerald-500"/>
                                                    {t.mcpTitle}
                                                </div>
                                                {/* ITALIANO: "in ascolto" e gli errori precisi li scrive gia' datiMcp; qui solo l'AI al lavoro.
                                                    ENGLISH: "listening" and the precise errors are already written by datiMcp; here only the AI at work. */}
                                                {stato === 'lavoro' && (
                                                    <p className={`text-[11px] leading-snug ${isDarkMode ? 'text-amber-400' : 'text-amber-700'}`}>{t.mcpLightBusy}</p>
                                                )}
                                                <div className={`flex flex-col gap-2 mt-2 text-[10px] ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                                                    {datiMcp()}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}
                            <button onClick={() => setIsTrashOpen(true)} className={`flex items-center gap-2 p-2 md:px-3 md:py-2 rounded-xl ${isDarkMode ? 'bg-gray-800/50 hover:bg-gray-700 border-gray-700/50 text-gray-300' : 'bg-white hover:bg-gray-50 border-gray-200 text-gray-600'} border shadow-sm transition-colors focus:outline-none`}>
                                <span className="font-semibold text-sm hidden sm:inline-block">{t.trash}</span>
                                <div className="relative">
                                    <Trash2 size={20} />
                                    {trashedImages.length > 0 && (
                                        <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] font-bold w-4 h-4 flex items-center justify-center rounded-full">
                                            {trashedImages.length}
                                        </span>
                                    )}
                                </div>
                            </button>
                            <div className="relative" ref={settingsRef}>
                                <button onClick={() => setIsSettingsOpen(!isSettingsOpen)} className={`flex items-center gap-2 p-2 md:px-3 md:py-2 rounded-xl ${isDarkMode ? 'bg-gray-800/50 hover:bg-gray-700 border-gray-700/50 text-gray-300' : 'bg-white hover:bg-gray-50 border-gray-200 text-gray-600'} border shadow-sm transition-colors focus:outline-none`}><span className="font-semibold text-sm hidden sm:inline-block">{t.settings}</span><Settings size={20} className={isSettingsOpen ? "rotate-45 transition-transform duration-300" : "transition-transform duration-300"} /></button>
                                
                                {isSettingsOpen && <div className={`absolute right-0 mt-2 w-80 max-h-[calc(100vh-13rem)] md:max-h-[calc(100vh-8.5rem)] overflow-y-auto overscroll-contain ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} rounded-2xl shadow-xl border p-4 z-50 animate-in fade-in slide-in-from-top-2`}>
                                    <h3 className={`text-xs font-semibold ${isDarkMode ? 'text-gray-400' : 'text-gray-500'} uppercase mb-4 tracking-wider`}>{t.settings}</h3>
                                    <div className="flex flex-col gap-4">
                                        <div className="flex items-center justify-between">
                                            <div className={`flex items-center gap-2 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'} font-medium`}>{soundEnabled ? <Volume2 size={16} className="text-indigo-500"/> : <VolumeX size={16} className={isDarkMode ? 'text-gray-400' : 'text-gray-400'}/>} {t.uiSounds}</div>
                                            <AppleToggle checked={soundEnabled} onChange={setSoundEnabled} colorClass="bg-indigo-500" />
                                        </div>
                                        {apiElectron && typeof apiElectron.checkForUpdate === 'function' && (
                                            <div className="flex flex-col gap-1">
                                                <div className="flex items-center justify-between">
                                                    <div className={`flex items-center gap-2 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'} font-medium`}>{t.updateCheckLabel}{tastoAiuto('aggiornamenti')}</div>
                                                    <AppleToggle checked={updateCheckChoice === 'on'} onChange={(v: boolean) => rispondiAggiornamenti(v ? 'on' : 'off')} colorClass="bg-indigo-500" />
                                                </div>
                                            </div>
                                        )}
                                        <div className={`w-full h-px ${isDarkMode ? 'bg-gray-700/50' : 'bg-gray-100'}`}></div>
                                        <div className="flex items-center justify-between">
                                            <div className={`flex items-center gap-2 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'} font-medium`}>{isDarkMode ? <Moon size={16} className="text-purple-400"/> : <Sun size={16} className="text-amber-500"/>} {t.theme}</div>
                                            <AppleToggle checked={isDarkMode} onChange={setIsDarkMode} colorClass="bg-indigo-500" iconOn={<Moon size={10}/>} iconOff={<Sun size={10}/>} />
                                        </div>
                                        <div className={`w-full h-px ${isDarkMode ? 'bg-gray-700/50' : 'bg-gray-100'}`}></div>
                                        {/* ITALIANO: Il tasto "Statistiche progetto" e' stato tolto da qui: ora sta sulla pagina principale (riquadro destro). */}
                                        {/* ENGLISH: The "Project statistics" button was removed from here: it now lives on the main page (right panel). */}
                                        {/* ITALIANO: Sezione strumenti AI cloud (Gemini) */}
                                        {/* ENGLISH: Cloud AI tools section (Gemini) */}
                                        <div className="flex flex-col gap-2">
                                            <div className="flex items-center justify-between">
                                                <div className={`flex items-center gap-2 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'} font-medium`}>
                                                    <Sparkles size={16} className="text-purple-500"/>
                                                    {t.aiSettings || 'AI Tools'}
                                                    {/* ITALIANO: Badge che segnala la funzione AI come sperimentale (beta) — ENGLISH: Badge marking the AI feature as experimental (beta) */}
                                                    <span
                                                        title={t.aiBetaHint || 'Experimental feature — may change or give imperfect results.'}
                                                        className={`px-1.5 py-0.5 rounded-full text-[8px] font-bold uppercase tracking-wider leading-none ${isDarkMode ? 'bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/30' : 'bg-amber-100 text-amber-700 ring-1 ring-amber-200'}`}
                                                    >
                                                        {t.aiBeta || 'Beta'}
                                                    </span>
                                                    {tastoAiuto('ai')}
                                                </div>
                                                {/* ITALIANO: spegnere l'AI ferma anche la taggatura in blocco in corso, come Annulla: prima le foto continuavano a partire verso Google con l'AI "spenta" */}
                                                {/* ENGLISH: switching the AI off also stops the running bulk tagging, like Cancel: photos used to keep going to Google with the AI "off" */}
                                                <AppleToggle checked={aiEnabled} onChange={(v: boolean) => { setAiEnabled(v); if (!v && aiAbortControllerRef.current) handleCancelAITagging(); if (!v) aiSingolaControllerRef.current?.abort(); if (v && !geminiApiKey) setIsApiKeyDialogOpen(true); }} colorClass="bg-purple-500" />
                                            </div>
                                            {aiEnabled && (
                                                <div className={`flex flex-col gap-2.5 p-2 rounded-xl text-[10px] ${isDarkMode ? 'bg-gray-900/60 text-gray-400' : 'bg-purple-50/60 text-gray-600'}`}>
                                                    <p className={`flex items-start gap-1.5 leading-relaxed px-1 ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                                                        <Globe size={11} className="shrink-0 mt-0.5 text-purple-400" />
                                                        <span>{t.aiCloudInfo || ''}</span>
                                                    </p>
                                                    <div className={schedaAi}>
                                                        <div className={titoloSchedaAi}><KeyRound size={12} />{t.aiKeyLabel || 'API Key Gemini'}</div>
                                                        <div className="flex items-center gap-1">
                                                            <button
                                                                onClick={() => setIsApiKeyDialogOpen(true)}
                                                                className={`flex-1 flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg text-[10.5px] font-mono transition-colors border ${isDarkMode ? 'bg-gray-900/70 border-gray-700 text-gray-200 hover:border-purple-500/60' : 'bg-gray-50 border-gray-200 text-gray-700 hover:border-purple-300'}`}
                                                            >
                                                                <span className="truncate">{geminiApiKey ? `${'•'.repeat(8)}${geminiApiKey.slice(-4)}` : (t.aiKeyMissing || 'Click to enter your key')}</span>
                                                                <KeyRound size={11} className="shrink-0" />
                                                            </button>
                                                            {geminiApiKey && (
                                                                <button
                                                                    onClick={() => {
                                                                        setConfirmDialog({
                                                                            isOpen: true,
                                                                            title: t.aiKeyClearTitle || 'Cancella API Key',
                                                                            message: t.aiKeyClearMsg || 'Vuoi davvero rimuovere la API key salvata?',
                                                                            onConfirm: async () => {
                                                                                setConfirmDialog(prev => ({ ...prev, isOpen: false }));
                                                                                await handleClearApiKey();
                                                                            },
                                                                            onCancel: () => setConfirmDialog(prev => ({ ...prev, isOpen: false })),
                                                                        });
                                                                    }}
                                                                    className={`p-1.5 rounded-md transition-colors ${isDarkMode ? 'text-red-400 hover:bg-red-900/40' : 'text-red-500 hover:bg-red-50'}`}
                                                                    title={t.aiKeyClear || 'Rimuovi'}
                                                                >
                                                                    <X size={11} />
                                                                </button>
                                                            )}
                                                        </div>
                                                        {/* ITALIANO: Pulsante guida espandibile */}
                                                        {/* ENGLISH: Expandable guide button */}
                                                        <button
                                                            onClick={() => setIsApiKeyGuideOpen(v => !v)}
                                                            className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg text-[10px] font-semibold transition-colors ${isDarkMode ? 'text-indigo-300 hover:bg-indigo-900/40' : 'text-indigo-700 hover:bg-indigo-50'}`}
                                                        >
                                                            <span className="flex items-center gap-1.5">
                                                                <BookOpen size={11} />
                                                                {t.aiKeyGuideToggle || 'Come ottenere una API key'}
                                                            </span>
                                                            {isApiKeyGuideOpen ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                                                        </button>
                                                        {isApiKeyGuideOpen && (
                                                            <div className={`mt-1 p-3 rounded-md text-[10.5px] leading-relaxed flex flex-col gap-2 ${isDarkMode ? 'bg-gray-900/80 text-gray-300 border border-gray-700' : 'bg-white text-gray-700 border border-gray-200'}`}>
                                                                <p className="font-bold text-[11px]">{t.aiKeyGuideIntro || 'La key è gratis. Servono ~30 secondi:'}</p>
                                                                <ol className="list-decimal pl-4 space-y-2">
                                                                    <li>
                                                                        <span className="font-medium">{t.aiKeyGuideStep1Title || 'Apri Google AI Studio'}</span>
                                                                        <p className="opacity-80 mt-0.5">{t.aiKeyGuideStep1Desc || 'Clicca il link qui sotto, il sito si aprirà nel browser predefinito.'}</p>
                                                                        <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className={`inline-flex items-center gap-1 mt-1 px-2 py-1 rounded text-[10px] font-bold ${isDarkMode ? 'bg-indigo-700 text-white hover:bg-indigo-600' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}>
                                                                            <ExternalLink size={10} /> aistudio.google.com/app/apikey
                                                                        </a>
                                                                    </li>
                                                                    <li>
                                                                        <span className="font-medium">{t.aiKeyGuideStep2Title || 'Accedi col tuo account Google'}</span>
                                                                        <p className="opacity-80 mt-0.5">{t.aiKeyGuideStep2Desc || 'Va bene un qualsiasi account Gmail (anche personale). Accetta i termini se richiesto.'}</p>
                                                                    </li>
                                                                    <li>
                                                                        <span className="font-medium">{t.aiKeyGuideStep3Title || 'Clicca "Create API key" o "Get API key"'}</span>
                                                                        <p className="opacity-80 mt-0.5">{t.aiKeyGuideStep3Desc || "Il pulsante blu in alto a destra. Se chiede di scegliere un progetto, lascia quello suggerito di default."}</p>
                                                                    </li>
                                                                    <li>
                                                                        <span className="font-medium">{t.aiKeyGuideStep4Title || 'Copia la stringa generata'}</span>
                                                                        <p className="opacity-80 mt-0.5">{t.aiKeyGuideStep4Desc || 'È una lunga sequenza di lettere, numeri e simboli. Usa l\'icona di copia accanto alla key, così la prendi tutta.'}</p>
                                                                    </li>
                                                                    <li>
                                                                        <span className="font-medium">{t.aiKeyGuideStep5Title || 'Incollala qui'}</span>
                                                                        <p className="opacity-80 mt-0.5">{t.aiKeyGuideStep5Desc || 'Clicca il campo "API Key Gemini" sopra, incolla, conferma. L\'app la verifica e la salva cifrata.'}</p>
                                                                    </li>
                                                                </ol>
                                                                <div className={`mt-1 p-2 rounded text-[10px] flex items-start gap-1.5 ${isDarkMode ? 'bg-emerald-900/30 text-emerald-300 border border-emerald-800/50' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                                                                    <Check size={11} className="shrink-0 mt-0.5" />
                                                                    <span><strong>{t.aiKeyGuideFreeTitle || 'È gratis'}</strong> — {t.aiKeyGuideFreeBody || 'Il piano gratuito ha un limite di richieste al minuto e uno al giorno: li decide Google, cambiano con il modello e si vedono in AI Studio. Per tante foto possono servire più giorni: finita la quota di oggi, si riprende domani. Con il piano gratuito Google può usare le foto inviate e le risposte per migliorare i suoi prodotti, e dei revisori umani possono vederle: non mandare foto private. Nello Spazio economico europeo, in Svizzera e nel Regno Unito, invece, Google non le usa per migliorare i suoi prodotti.'}</span>
                                                                </div>
                                                                <div className={`p-2 rounded text-[10px] flex items-start gap-1.5 ${isDarkMode ? 'bg-amber-900/30 text-amber-300 border border-amber-800/50' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                                                                    <AlertTriangle size={11} className="shrink-0 mt-0.5" />
                                                                    <span><strong>{t.aiKeyGuideRecoverTitle || 'L\'hai persa?'}</strong> {t.aiKeyGuideRecoverBody || 'Apri di nuovo aistudio.google.com/app/apikey: troverai tutte le tue key (puoi crearne di nuove o eliminare le vecchie).'}</span>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className={schedaAi}>
                                                        <div className={titoloSchedaAi}><Sparkles size={12} />{t.aiModelLabel || 'Modello'}<span className="ml-auto">{tastoAiuto('modello')}</span></div>
                                                        <select
                                                            value={aiModelloFissato ? aiModel : '__auto__'}
                                                            onChange={(e) => {
                                                                const scelto = e.target.value;
                                                                if (scelto === '__auto__') {
                                                                    setAiModelloFissato(false);
                                                                    if (geminiApiKey) controllaModello(false, true, false);
                                                                } else {
                                                                    sceltaManualeRef.current += 1;
                                                                    ultimaSceltaRef.current = scelto;
                                                                    setAiModel(scelto);
                                                                    setAiModelloFissato(true);
                                                                }
                                                            }}
                                                            className={`w-full text-[11px] font-medium rounded-lg border px-2.5 py-2 outline-none cursor-pointer transition-colors focus:ring-2 focus:ring-purple-500 ${isDarkMode ? 'bg-gray-900/70 border-gray-700 text-gray-100 hover:border-purple-500/60' : 'bg-gray-50 border-gray-200 text-gray-800 hover:border-purple-300'}`}
                                                        >
                                                            <option value="__auto__">{t.aiModelAutomatic.replace('{a}', aiModel)}</option>
                                                            {/* ITALIANO: dopo "Prova i modelli recenti" la tendina mostra i modelli VERI della
                                                                          chiave, a gruppi secondo l'esito; quelli senza accesso o non
                                                                          adatti si vedono ma non si scelgono (resta sceglibile solo se e'
                                                                          gia' quello in uso, altrimenti la tendina resterebbe vuota).
                                                                ENGLISH: after "Test recent models" the dropdown shows the key's REAL models,
                                                                         grouped by outcome; those with no access or not suitable are
                                                                         shown but cannot be picked (unless already in use, or the
                                                                         dropdown would sit blank). */}
                                                            {modelliInTendina && GRUPPI_MODELLI.map(g => {
                                                                const voci = modelliInTendina.filter(m => (m.stato ?? 'daProvare') === g.stato);
                                                                if (voci.length === 0) return null;
                                                                return (
                                                                    <optgroup key={g.stato} label={t[g.etichetta]}>
                                                                        {voci.map(m => (
                                                                            <option key={m.id} value={m.id} disabled={g.spento && m.id !== aiModel}>
                                                                                {modelliInTendina.filter(x => x.label === m.label).length > 1 ? m.id : m.label}
                                                                            </option>
                                                                        ))}
                                                                    </optgroup>
                                                                );
                                                            })}
                                                            {modelliInTendina && !modelliInTendina.some(m => m.id === aiModel) && (
                                                                <option value={aiModel}>{aiModel}</option>
                                                            )}
                                                            {!modelliProvati && elencoModelli.map(m => {
                                                                // ITALIANO: 'unknown' (flash-lite, senza versione): nessun simbolo, invece di
                                                                //           promettere un piano gratuito che il modello puo' non avere.
                                                                // ENGLISH: 'unknown' (flash-lite, no version): no badge, rather than promising
                                                                //          a free tier the model may not have.
                                                                const tierBadge = m.tier === 'free' ? ' ✓' : m.tier === 'limited' ? ' ◐' : m.tier === 'paid' ? ' $' : '';
                                                                return (
                                                                    <option key={m.id} value={m.id}>
                                                                        {m.label}{tierBadge}{m.recommended ? ' ★' : ''}
                                                                    </option>
                                                                );
                                                            })}
                                                        </select>
                                                        {(statoModelloInUso === 'senzaAccesso' || statoModelloInUso === 'nonAdatto') && (
                                                            <div className={`text-[10px] rounded-md px-2 py-1.5 mt-1 flex items-start gap-1.5 ${isDarkMode ? 'bg-red-900/30 text-red-300 border border-red-800/50' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                                                                <AlertTriangle size={11} className="shrink-0 mt-0.5" />
                                                                <span>{t.aiModelNotWorkingWarning}</span>
                                                            </div>
                                                        )}
                                                        {getModelTier(aiModel) === 'limited' && (statoModelloInUso === undefined || statoModelloInUso === 'utilizzabile' || statoModelloInUso === 'occupato') && (
                                                            <div className={`text-[10px] rounded-md px-2 py-1.5 mt-1 flex items-start gap-1.5 ${isDarkMode ? 'bg-blue-900/30 text-blue-300 border border-blue-800/50' : 'bg-blue-50 text-blue-700 border border-blue-200'}`}>
                                                                <AlertTriangle size={11} className="shrink-0 mt-0.5" />
                                                                <span>{t.aiModelLimitedWarning || 'Free tier limitato (rate limit più bassi). Per uso intenso serve billing attivo.'}</span>
                                                            </div>
                                                        )}
                                                        {(statoModelloInUso === 'aPagamento' || (statoModelloInUso === undefined && getModelTier(aiModel) === 'paid')) && (
                                                            <div className={`text-[10px] rounded-md px-2 py-1.5 mt-1 flex items-start gap-1.5 ${isDarkMode ? 'bg-amber-900/30 text-amber-300 border border-amber-800/50' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                                                                <AlertTriangle size={11} className="shrink-0 mt-0.5" />
                                                                <span>{t.aiModelPaidWarning || 'Questo modello richiede billing attivo sul tuo progetto Google Cloud (no free tier).'}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                    <button
                                                        onClick={() => setAiAvanzate(v => !v)}
                                                        aria-expanded={aiAvanzate || provaModelliStato !== null || controlloModelloInCorso}
                                                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${isDarkMode ? 'text-purple-300 hover:bg-gray-800/70' : 'text-purple-700 hover:bg-purple-50'}`}
                                                    >
                                                        <span>{t.aiAdvanced}</span>
                                                        {(aiAvanzate || provaModelliStato !== null || controlloModelloInCorso) ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                                                    </button>
                                                    {(aiAvanzate || provaModelliStato !== null || controlloModelloInCorso) && (<>
                                                    {/* ITALIANO: il pulsante "Avanzate" sta sopra a TUTTO quello che apre: prima i controlli dei modelli
                                                                  (erano dentro la scheda Modello, sopra il pulsante), poi Come tagga.
                                                        ENGLISH: the "Advanced" button sits above EVERYTHING it opens: first the model checks (they
                                                                 were inside the Model card, above the button), then How it tags. */}
                                                    <div className={schedaAi}>
                                                        <div className={titoloSchedaAi}><RefreshCw size={12} />{t.aiCardModelChecks}</div>
                                                        <div className={`flex flex-col gap-0.5 text-[10px] ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                                                            <span>
                                                                {modelloControllatoIl > 0
                                                                    ? t.aiModelCheckedOn.replace('{quando}', new Date(modelloControllatoIl).toLocaleDateString(lang))
                                                                    : t.aiModelCheckedNever}
                                                            </span>
                                                            {(provaModelliStato || (modelliProvati && modelliChiave)) && (
                                                                <span className={`leading-snug ${provaModelliStato ? (isDarkMode ? 'text-purple-300 font-medium' : 'text-purple-700 font-medium') : ''}`}>
                                                                    {provaModelliStato
                                                                        ? (provaModelliStato.totale === 0
                                                                            ? t.aiProbeListing
                                                                            : t.aiProbeProgress.replace('{n}', String(provaModelliStato.fatti)).replace('{tot}', String(provaModelliStato.totale)))
                                                                        : modelliProvati && modelliChiave
                                                                            ? t.aiProbeSummary
                                                                                .replace('{quando}', new Date(modelliChiave.il).toLocaleDateString(lang))
                                                                                .replace('{ok}', String(modelliProvati.filter(m => m.stato === 'utilizzabile').length))
                                                                                .replace('{pag}', String(modelliProvati.filter(m => m.stato === 'aPagamento').length))
                                                                                .replace('{no}', String(modelliProvati.filter(m => m.stato === 'senzaAccesso').length))
                                                                                .replace('{na}', String(modelliProvati.filter(m => m.stato === 'nonAdatto').length))
                                                                                .replace('{occ}', String(modelliProvati.filter(m => m.stato === 'occupato').length))
                                                                                .replace('{np}', String(modelliProvati.filter(m => !m.stato).length))
                                                                            : ''}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="grid grid-cols-1 gap-1.5">
                                                            <button
                                                                onClick={() => controllaModello(false, true)}
                                                                disabled={controlloModelloInCorso || provaModelliStato !== null || !geminiApiKey}
                                                                className={pulsanteSchedaAi}
                                                            >
                                                                {controlloModelloInCorso ? <Loader2 size={11} className="animate-spin shrink-0" /> : <RefreshCw size={11} className="shrink-0" />}
                                                                <span>{t.aiModelCheckNow}</span>
                                                            </button>
                                                            <button
                                                                onClick={() => (provaModelliStato ? provaModelliRef.current?.abort() : provaModelliChiave())}
                                                                disabled={!provaModelliStato && (controlloModelloInCorso || !geminiApiKey || !improntaChiave)}
                                                                className={pulsanteSchedaAi}
                                                            >
                                                                {provaModelliStato ? <Loader2 size={11} className="animate-spin shrink-0" /> : <Wand2 size={11} className="shrink-0" />}
                                                                <span>{provaModelliStato ? t.aiProbeStop : t.aiProbeAll}</span>
                                                            </button>
                                                        </div>
                                                    </div>
                                                    <div className={schedaAi}>
                                                        <div className={titoloSchedaAi}><Wand2 size={12} />{t.aiCardTagging}<span className="ml-auto">{tastoAiuto('tagga')}</span></div>
                                                    <div className="flex flex-col gap-1">
                                                        <label className="flex items-center justify-between font-medium text-[11px]">
                                                            <span>{t.aiMaxTags || 'Max tags'}</span>
                                                            <span className={`font-bold tabular-nums text-[10px] px-1.5 py-0.5 rounded-md ${isDarkMode ? 'bg-purple-900/50 text-purple-200' : 'bg-purple-100 text-purple-700'}`}>{aiMaxTags}</span>
                                                        </label>
                                                        <input
                                                            type="range"
                                                            min={1} max={80} step={1}
                                                            value={aiMaxTags}
                                                            onChange={(e) => setAiMaxTags(parseInt(e.target.value, 10))}
                                                            className="w-full h-1.5 bg-gray-300 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                                                        />
                                                    </div>
                                                    <div className="flex flex-col gap-1">
                                                        <label className="flex items-center justify-between font-medium text-[11px]">
                                                            <span>{t.aiRpmLabel || 'Velocità (req/min)'}</span>
                                                            <span className={`font-bold tabular-nums text-[10px] px-1.5 py-0.5 rounded-md ${isDarkMode ? 'bg-purple-900/50 text-purple-200' : 'bg-purple-100 text-purple-700'}`}>{aiRpm}</span>
                                                        </label>
                                                        <input
                                                            type="range"
                                                            min={5} max={60} step={1}
                                                            value={aiRpm}
                                                            onChange={(e) => setAiRpm(parseInt(e.target.value, 10))}
                                                            className="w-full h-1.5 bg-gray-300 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                                                        />
                                                    </div>
                                                    <div className={`flex items-center justify-between gap-3 px-2 py-1.5 rounded-md ${isDarkMode ? 'bg-gray-800/50' : 'bg-gray-100/70'}`}>
                                                        <span className="font-medium text-[11px] min-w-0">{t.aiSkipTagged || 'Salta foto già taggate'}</span>
                                                        <AppleToggle checked={aiSkipTagged} onChange={(v: boolean) => setAiSkipTagged(v)} colorClass="bg-purple-500" />
                                                    </div>
                                                    <div className="flex flex-col gap-1">
                                                        <label className="font-medium text-[11px]">{t.aiCustomPromptLabel || 'Prompt personalizzato (opzionale)'}</label>
                                                        <textarea
                                                            value={aiCustomPrompt}
                                                            onChange={(e) => setAiCustomPrompt(e.target.value)}
                                                            maxLength={500}
                                                            placeholder={t.aiCustomPromptPlaceholder || "Es. focalizzati su vestiti e ambientazione, niente NSFW…"}
                                                            className={`w-full text-[11px] rounded-md border px-2 py-1.5 outline-none focus:ring-2 focus:ring-purple-500 min-h-[60px] resize-none ${isDarkMode ? 'bg-gray-800 border-gray-700 text-gray-200 placeholder-gray-600' : 'bg-white border-gray-300 text-gray-800 placeholder-gray-400'}`}
                                                        />
                                                    </div>
                                                    </div>
                                                    </>)}
                                                </div>
                                            )}
                                        </div>
                                        <div className={`w-full h-px ${isDarkMode ? 'bg-gray-700/50' : 'bg-gray-100'}`}></div>
                                        {/* ITALIANO: Server MCP per le AI esterne: spento di serie, solo nel programma installato.
                                            ENGLISH: MCP server for external AIs: off by default, only in the installed program. */}
                                        <div className="flex flex-col gap-2">
                                            <div className="flex items-center justify-between">
                                                <div className={`flex items-center gap-2 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'} font-medium`}>
                                                    <Plug size={16} className="text-emerald-500"/>
                                                    {t.mcpTitle}
                                                    {tastoAiuto('mcp')}
                                                </div>
                                                {window.electronAPI?.mcp && (
                                                    <AppleToggle checked={!!mcpStato?.acceso} onChange={(v: boolean) => {
                                                        cambiaMcp(v);
                                                        // ITALIANO: la prima volta che lo si accende la spiegazione si apre da sola: dice
                                                        //           anche che un'AI in cloud manda le foto ai suoi server.
                                                        // ENGLISH: the first time it is switched on the explanation opens by itself: it
                                                        //          also says a cloud AI sends the photos to its own servers.
                                                        if (v) { try { if (localStorage.getItem('mcpSpiegazioneVista') !== '1') { localStorage.setItem('mcpSpiegazioneVista', '1'); setAiuto('mcp'); } } catch (_) { setAiuto('mcp'); } }
                                                    }} colorClass="bg-emerald-500" />
                                                )}
                                            </div>
                                            {(!window.electronAPI?.mcp || !!mcpStato?.errore || !!(mcpStato?.acceso && mcpStato.attivo)) && (
                                            <div className={`flex flex-col gap-2 p-2.5 rounded-xl text-[10px] border ${isDarkMode ? 'bg-gray-800/50 border-gray-700/70 text-gray-400' : 'bg-white border-emerald-100 shadow-sm text-gray-600'}`}>
                                                {datiMcp()}
                                            </div>
                                            )}
                                        </div>
                                        <div className={`w-full h-px ${isDarkMode ? 'bg-gray-700/50' : 'bg-gray-100'}`}></div>
                                        <div className="flex items-center justify-between">
                                            <div className={`flex items-center gap-2 text-sm ${isDarkMode ? 'text-gray-300' : 'text-gray-700'} font-medium`}>
                                                <Globe size={16} className="text-blue-500"/>
                                                {t.language}
                                            </div>
                                            <div className="relative group">
                                                <div className={`flex items-center gap-2 px-2 py-1 rounded-lg border cursor-pointer ${isDarkMode ? 'bg-gray-700 border-gray-600 text-gray-200' : 'bg-gray-50 border-gray-200 text-gray-700'}`}>
                                                    <img src={flagUriForLang(lang)} alt={lang} className="w-5 h-5 rounded-full object-cover" />
                                                    <span className="text-xs font-medium uppercase">{lang}</span>
                                                </div>
                                                <div className={`absolute right-0 bottom-full w-36 py-1 rounded-xl border shadow-xl overflow-hidden z-50 hidden group-hover:block ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
                                                    {APP_LANGUAGES.map((l) => (
                                                        <div 
                                                            key={l.code} 
                                                            onClick={() => setLang(l.code)}
                                                            className={`flex items-center gap-3 px-3 py-2 cursor-pointer transition-colors ${lang === l.code ? (isDarkMode ? 'bg-indigo-900/30 text-indigo-400' : 'bg-indigo-50 text-indigo-600') : (isDarkMode ? 'hover:bg-gray-700 text-gray-300' : 'hover:bg-gray-50 text-gray-700')}`}
                                                        >
                                                            <img src={flagUri(l.flag)} alt={l.label} className="w-5 h-5 rounded-full object-cover shadow-sm" />
                                                            <span className="text-xs font-medium">{l.label}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                        <div className={`w-full h-px ${isDarkMode ? 'bg-gray-700/50' : 'bg-gray-100'} my-1`}></div>
                                        <div className="flex flex-col items-center gap-1">
                                            <span className={`text-[10px] ${isDarkMode ? 'text-gray-400' : 'text-gray-600'} font-semibold tracking-widest uppercase`}>{t.versionLabel} {appVersion}</span>
                                            <span className="text-[9px] text-gray-500 font-medium italic">{t.copyrightLabel} xXIlRizzoXx</span>
                                        </div>
                                    </div>
                                </div>}
                            </div>
                        </div>
                    </div>

                    <div className={`transition-all duration-500 ease-in-out overflow-hidden flex justify-center shrink-0 ${isDarkMode ? 'bg-gray-800/20 border-gray-800/50' : 'bg-gray-100/50 border-gray-200'} ${(isImporting || isSaving) ? 'max-h-32 opacity-100 border-b' : 'max-h-0 opacity-0'}`}>
                        {/* ITALIANO: piena larghezza con lo stesso rientro (p-4 md:p-5) della riga comandi,
                                      cosi' la barra di avanzamento arriva agli stessi bordi dei due riquadri. */}
                        {/* ENGLISH: full width with the command row's inset (p-4 md:p-5), so the progress bar
                                     reaches the same edges as the two side boxes. */}
                        <div className="w-full p-4 md:p-5">
                            <div className={`p-4 rounded-2xl flex items-center gap-4 shadow-inner border ${isDarkMode ? 'bg-indigo-900/30 border-indigo-700/50' : 'bg-white border-indigo-200'}`}>
                                <div className="w-6 h-6 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin shrink-0"></div>
                                <div className="flex-1">
                                    <div className="flex justify-between items-center mb-1.5">
                                        <span className={`text-sm font-semibold ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>{importProgress === 100 ? t.completed : (isSaving ? t.savingInProgress : t.processingFiles)}</span>
                                        <span className="text-sm font-bold text-indigo-500">{importProgress}%</span>
                                    </div>
                                    <div className={`w-full rounded-full h-2 overflow-hidden shadow-sm ${isDarkMode ? 'bg-gray-800' : 'bg-gray-100'}`}>
                                        <div className="bg-indigo-500 h-full rounded-full transition-all duration-200" style={{width: `${importProgress}%`}}></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ITALIANO: dai 1536 px (2xl) i tre riquadri stanno su una riga e si allungano tutti alla STESSA
                                  altezza (2xl:items-stretch). Fra 1024 e 1535 px (lg, xl) non ci stanno (i pulsanti dei lati
                                  vogliono 420 px in tedesco, francese, spagnolo e russo): sinistro e destro
                                  stanno affiancati e quello centrale va sotto, a tutta larghezza (prima, a 1024 px,
                                  quello centrale restava largo 46 px e i pulsanti uscivano dal bordo). */}
                    {/* ENGLISH: from 1536 px (2xl) the three panels sit on one row and all stretch to the SAME
                                 height (2xl:items-stretch). Between 1024 and 1535 px (lg, xl) they do not fit (the side
                                 buttons need 420 px in German, French, Spanish and Russian): left and
                                 right sit side by side and the middle one goes below, full width (before, at 1024 px
                                 the middle one was 46 px wide and the buttons ran out of it). */}
                    <div className={`p-4 md:p-5 flex flex-col lg:grid lg:grid-cols-2 2xl:flex 2xl:flex-row 2xl:items-stretch gap-6 lg:gap-4 2xl:gap-6 border-b ${isDarkMode ? 'border-gray-800/50 bg-gray-800/20' : 'border-gray-200 bg-gray-100/30'} shrink-0`}>
                        
                        <div className={`w-full 2xl:w-[420px] flex flex-col gap-3 shrink-0 ${isDarkMode ? 'bg-gray-900/50 border-gray-700/50' : 'bg-white border-gray-200'} p-4 rounded-2xl border shadow-inner`}>
                            {/* ITALIANO: "Carica Cartella" e "Carica immagini" affiancati, stesso colore (blu). */}
                            {/* ENGLISH: "Load Folder" and "Load images" side by side, same colour (blue). */}
                            <div className="flex gap-2">
                                <button onClick={handleLoadFolderClick} className={`flex-1 h-[42px] flex justify-center items-center gap-2 px-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl shadow-md font-semibold transition-all active:scale-95 whitespace-nowrap text-sm`}>
                                    <Folder size={16} />
                                    <span>{t.loadFolder}</span>
                                </button>
                                <button onClick={handleLoadImagesClick} className={`flex-1 h-[42px] flex justify-center items-center gap-2 px-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl shadow-md font-semibold transition-all active:scale-95 whitespace-nowrap text-sm`}>
                                    <ImageIcon size={16} />
                                    <span>{t.loadImages}</span>
                                </button>
                            </div>
                            {/* ITALIANO: Chiude il progetto attuale (foto + tag), come app appena aperta — arancione */}
                            {/* ENGLISH: Closes the current project (photos + tags), like a freshly opened app — orange */}
                            {/* ITALIANO: spento anche mentre si scrive (isSaving), come Salva ed Esporta: "Salva e
                                chiudi" spegneva a meta' la barra di un'esportazione in corso.
                                ENGLISH: also off while writing (isSaving), like Save and Export: "Save and
                                close" switched off the bar of a running export halfway. */}
                            <button onClick={handleCloseProject} disabled={images.length === 0 || isSaving} className={`w-full h-[42px] flex justify-center items-center gap-2 px-4 rounded-xl shadow-md font-semibold transition-all active:scale-95 whitespace-nowrap text-sm ${(images.length === 0 || isSaving) ? (isDarkMode ? 'bg-gray-800 text-gray-500 cursor-not-allowed' : 'bg-gray-100 text-gray-400 cursor-not-allowed') : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white'}`} title={t.closeAllImages}>
                                <X size={16} />
                                <span>{t.closeAllImages}</span>
                            </button>
                            <button onClick={handleResetProject} className={`w-full h-[42px] flex justify-center items-center gap-2 px-4 bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 text-white rounded-xl shadow-md font-semibold transition-all active:scale-95 whitespace-nowrap text-sm`}>
                                <Trash size={16} />
                                <span>{t.resetProject}</span>
                            </button>
                        </div>
                        
                        {/* ITALIANO: Sezione centrale racchiusa in un riquadro con lo STESSO stile dei due
                                      pannelli laterali (bg, bordo, angoli, ombra interna). */}
                        {/* ENGLISH: Centre section wrapped in a panel with the SAME style as the two side
                                     panels (bg, border, rounding, inner shadow). */}
                        <div className={`flex-1 w-full flex flex-col gap-3 min-w-0 lg:col-span-2 lg:order-last 2xl:order-none lg:flex-row lg:items-start 2xl:flex-col 2xl:items-stretch ${isDarkMode ? 'bg-gray-900/50 border-gray-700/50' : 'bg-white border-gray-200'} p-4 rounded-2xl border shadow-inner`}>
                            {/* ITALIANO: Input per le trigger words globali */}
                            {/* ENGLISH: Input for global trigger words */}
                            <div className="w-full lg:flex-1 lg:min-w-0 2xl:flex-none">
                                {/* ITALIANO: cap a 120px (con scorrimento interno) cosi' la sezione centrale non
                                              diventa mai piu' alta dei due riquadri laterali: la barra comandi resta bilanciata. */}
                                {/* ENGLISH: capped at 120px (scrolls inside) so the centre section never grows taller
                                             than the two side panels: the command bar stays balanced. */}
                                <TagInput lang={lang} tags={globalTriggers} setTags={handleGlobalTagsChange} placeholder={t.globalTriggersPlaceholder} isGlobal={true} maxHeight="max-h-[120px]" isDarkMode={isDarkMode} />
                            </div>

                            {/* ITALIANO: Toolbar Tag Suggeriti + Auto-Tag AI (se abilitato) */}
                            {/* ENGLISH: Toolbar with Suggested Tags + AI Auto-Tag (if enabled) */}
                            <div className={`lg:w-[380px] lg:shrink-0 2xl:w-auto p-2 rounded-xl border ${isDarkMode ? 'bg-gray-950/40 border-gray-700/40' : 'bg-gray-50 border-gray-100'} flex flex-col gap-2 w-full`}>
                                <div className="flex items-center justify-center gap-3 flex-wrap">
                                    {aiEnabled && (
                                        <button
                                            onClick={handleAITagAll}
                                            disabled={isGlobalAITagging || images.length === 0}
                                            className={`flex items-center justify-center gap-2 px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${isGlobalAITagging || images.length === 0 ? (isDarkMode ? 'bg-gray-800 text-gray-500 cursor-not-allowed' : 'bg-gray-100 text-gray-400 cursor-not-allowed') : 'bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white shadow-md active:scale-95'}`}
                                        >
                                            {isGlobalAITagging ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
                                            {isGlobalAITagging ? `${globalAIProgress.done}/${globalAIProgress.total}` : (t.aiAutoTagAll || 'Auto-tag all with AI')}
                                        </button>
                                    )}
                                    {/* ITALIANO: Annulla resta finche' la taggatura gira, anche con l'AI appena spenta */}
                                    {/* ENGLISH: Cancel stays while the tagging runs, even with the AI just switched off */}
                                    {isGlobalAITagging && (
                                        <button
                                            onClick={handleCancelAITagging}
                                            disabled={aiCancelRequested}
                                            title={t.aiCancel || t.cancel || 'Cancel'}
                                            className={`flex items-center justify-center gap-2 px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${aiCancelRequested ? (isDarkMode ? 'bg-gray-800 text-gray-500 cursor-not-allowed' : 'bg-gray-100 text-gray-400 cursor-not-allowed') : 'bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 text-white shadow-md active:scale-95'}`}
                                        >
                                            <X size={14} />
                                            {aiCancelRequested ? (t.aiCancelling || 'Cancelling…') : (t.aiCancel || t.cancel || 'Cancel')}
                                        </button>
                                    )}
                                    <button
                                        onClick={() => setIsTagSuggestionsOpen(!isTagSuggestionsOpen)}
                                        className={`flex items-center justify-center gap-2 px-4 py-1.5 rounded-lg text-xs font-bold transition-all bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white shadow-md active:scale-95`}
                                    >
                                        <Tags size={14} />
                                        {t.suggestedTags}
                                    </button>
                                </div>
                                {isGlobalAITagging && (() => {
                                    // ITALIANO: parole, non simboli (✗, ⊘) che nessuna lingua spiegava: come nel riepilogo finale.
                                    // ENGLISH: words, not symbols (✗, ⊘) no language explained: as in the final summary.
                                    const errSuffix = globalAIProgress.errors > 0 ? ` · ${t.aiProgressFailed.replace('{n}', String(globalAIProgress.errors))}` : '';
                                    const skipSuffix = globalAIProgress.skipped > 0 ? ` · ${t.aiProgressSkipped.replace('{n}', String(globalAIProgress.skipped))}` : '';
                                    const label = `${t.aiTaggingInProgress || 'Tagging…'} ${globalAIProgress.done}/${globalAIProgress.total}${errSuffix}${skipSuffix}`;
                                    const pct = globalAIProgress.total > 0 ? Math.round((globalAIProgress.done / globalAIProgress.total) * 100) : 0;
                                    return (
                                        <div className="w-full flex flex-col gap-1 px-2 pb-1">
                                            <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-wider">
                                                <span className={isDarkMode ? 'text-purple-400' : 'text-purple-600'}>{label}</span>
                                                <span className={isDarkMode ? 'text-purple-400' : 'text-purple-600'}>{pct}%</span>
                                            </div>
                                            <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDarkMode ? 'bg-gray-800' : 'bg-gray-200'}`}>
                                                <div
                                                    className="h-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-300"
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>
                        
                        <div className={`w-full 2xl:w-[420px] flex flex-col gap-3 shrink-0 ${isDarkMode ? 'bg-gray-900/50 border-gray-700/50' : 'bg-white border-gray-200'} p-4 rounded-2xl border shadow-inner`}>
                            <div className="flex gap-2">
                                {/* ITALIANO: Pulsante per visualizzare tutti i tag del progetto */}
                                {/* ENGLISH: Button to view all project tags */}
                                <button
                                    onClick={() => setIsGlobalTagManagerOpen(true)}
                                    className="w-full h-[42px] flex justify-center items-center gap-2 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 text-white rounded-xl shadow-md font-semibold transition-all active:scale-95 whitespace-nowrap text-sm"
                                >
                                    <Tag size={16} />
                                    <span>{t.allTagsButton}</span>
                                </button>
                            </div>
                            {/* ITALIANO: Statistiche del progetto — sulla pagina principale, sotto "Visualizza tutti i tag" */}
                            {/* ENGLISH: Project statistics — on the main page, below "View all project tags" */}
                            {/* ITALIANO: Editor di tag — sempre disponibile, anche senza foto aperte:
                                          serve proprio a lavorare sui file di tag da soli. */}
                            {/* ENGLISH: Tag editor — always available, even with no photos open: its whole
                                         point is working on tag files on their own. */}
                            <div className="flex gap-2">
                                <button onClick={() => { setIsStatsOpen(true); soundManager.pop(); }} disabled={images.length === 0} className={`flex-1 h-[42px] flex justify-center items-center gap-2 px-3 rounded-xl shadow-md font-semibold transition-all active:scale-95 whitespace-nowrap text-sm ${images.length === 0 ? (isDarkMode ? 'bg-gray-800 text-gray-500 cursor-not-allowed' : 'bg-gray-100 text-gray-400 cursor-not-allowed') : 'bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 text-white'}`} title={t.projectStats}>
                                    <BarChart3 size={16} />
                                    <span>{t.projectStats}</span>
                                </button>
                                <button onClick={() => { setIsTagEditorOpen(true); soundManager.pop(); }} className="flex-1 h-[42px] flex justify-center items-center gap-2 px-3 rounded-xl shadow-md font-semibold transition-all active:scale-95 whitespace-nowrap text-sm bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white" title={t.tagEditor}>
                                    <Tags size={16} />
                                    <span>{t.tagEditor}</span>
                                </button>
                            </div>
                            {/* ITALIANO: Stessa struttura della riga sopra (due tasti flex-1 con gap-2), cosi'
                                          i quattro tasti piccoli hanno tutti la STESSA larghezza. L'etichetta
                                          "ZIP" sotto e' stata tolta: ora il formato e' scritto nel tasto stesso. */}
                            {/* ENGLISH: Same structure as the row above (two flex-1 buttons with gap-2), so the
                                         four small buttons all share the SAME width. The "ZIP" caption below is
                                         gone: the format is now written on the button itself. */}
                            <div className="flex gap-2">
                                <button onClick={handleSaveChanges} disabled={images.length === 0 || isSaving} className="flex-1 h-[42px] flex justify-center items-center gap-2 px-3 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 disabled:from-gray-700 disabled:to-gray-700 disabled:text-gray-400 text-white rounded-xl shadow-md font-semibold transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap text-sm">
                                    <Save size={16} />
                                    <span className="hidden sm:inline">{t.saveChanges}</span>
                                    <span className="sm:hidden">{t.saveShort}</span>
                                </button>
                                {/* ITALIANO: il tasto diceva "Esporta tutti" e l'archivio conteneva solo i .txt:
                                    chi lo premeva si aspettava il dataset intero, foto comprese, e doveva aprire
                                    lo zip per scoprire che dentro c'erano le sole didascalie. Ora il nome dice
                                    cosa esce e il suggerimento dice cosa NON esce.
                                    ENGLISH: the button said "Export All" while the archive held only the .txt
                                    files: people expected the whole dataset, images included, and had to open the
                                    zip to find out it was captions only. The name now says what comes out, and
                                    the tooltip says what does not. */}
                                <button onClick={handleExportAll} title={t.exportAllTip} disabled={images.length === 0 || isSaving} className="flex-1 h-[42px] flex justify-center items-center gap-2 px-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 disabled:from-gray-700 disabled:to-gray-700 disabled:text-gray-400 text-white rounded-xl shadow-md font-semibold transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap text-sm">
                                    <SaveAll size={16} />
                                    <span className="hidden sm:inline">{t.exportAllTxt}</span>
                                    <span className="sm:hidden">{t.exportShort}</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* ITALIANO: barra degli strumenti RESPONSIVE. Su schermo largo (xl) resta divisa in
                                  tre colonne uguali come sempre: conteggio+ricerca a sinistra, tipo di
                                  vista al centro, ordinamento+zoom a destra. Sotto quella larghezza le
                                  tre colonne NON si schiacciano piu' una sull'altra: la prima prende
                                  una riga tutta sua e le altre due si dividono la riga sotto. Prima la
                                  riga era rigida (niente "a capo") e restringendo la finestra gli
                                  elementi finivano uno sopra l'altro. */}
                    {/* ENGLISH: RESPONSIVE toolbar. On wide screens (xl) it keeps the usual three equal
                                 columns: count+search left, view mode centre, sort+zoom right. Below
                                 that width the three columns no longer crush into each other: the first
                                 takes a full row of its own and the other two share the row below. The
                                 row used to be rigid (no wrapping) and narrowing the window made the
                                 elements overlap. */}
                    <div className={`px-6 py-2.5 ${isDarkMode ? 'bg-gray-800/40 border-gray-800/50' : 'bg-gray-50 border-gray-200'} border-b flex flex-wrap justify-between items-center gap-x-4 gap-y-2 shrink-0`}>
                        <div className={`basis-full xl:basis-auto flex flex-wrap items-center gap-2 text-sm font-medium min-w-0 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                            {/* ITALIANO: conteggio — se c'e' una ricerca per tag mostro "filtrate / totali" */}
                            {/* ENGLISH: count — if a tag search is active I show "filtered / total" */}
                            <div className="flex items-center gap-2 shrink-0"><ImageIcon size={16} /><span className="whitespace-nowrap">{tagSearch.trim() ? `${displayedImages.length} / ${fotoAttive}` : `${fotoAttive} ${fotoAttive === 1 ? t.imgOpenedSingle : t.imgOpenedPlural}`}</span></div>
                            {/* ITALIANO: ricerca per TAG — filtra le immagini mostrate (uno o piu' tag separati da virgola) */}
                            {/* ENGLISH: TAG search — filters the shown images (one or more comma-separated tags) */}
                            <div className="relative flex-1 min-w-[150px] max-w-xs">
                                <Search size={14} className={`absolute left-2.5 top-1/2 -translate-y-1/2 ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`} />
                                <input
                                    type="text"
                                    value={tagSearch}
                                    onChange={e => setTagSearch(e.target.value)}
                                    placeholder={t.tagSearchPlaceholder}
                                    className={`w-full border rounded-lg pl-8 pr-7 py-1 text-xs outline-none focus:ring-2 focus:ring-indigo-500 ${isDarkMode ? 'bg-gray-800 border-gray-700 text-gray-200 placeholder-gray-500' : 'bg-white border-gray-200 text-gray-700 placeholder-gray-400'}`}
                                />
                                {tagSearch && <button onClick={() => setTagSearch('')} title={t.cancel} className={`absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 ${isDarkMode ? 'text-gray-500 hover:text-gray-300' : 'text-gray-400 hover:text-gray-600'}`}><X size={12} /></button>}
                            </div>
                            {/* ITALIANO: Seleziona / deseleziona + INVERTI le foto visibili (filtrate) */}
                            {/* ENGLISH: Select / deselect + INVERT the visible (filtered) photos */}
                            {displayedImages.length > 0 && (() => {
                                // ITALIANO: gira a ogni disegno: con l'insieme e' una ricerca per foto, non una scansione della selezione.
                                // ENGLISH: runs on every render: with the set it is one lookup per photo, not a scan of the selection.
                                const allSelected = displayedImages.every(img => selectedForBulkSet.has(img.id));
                                return (
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <button onClick={toggleSelectAll} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all border ${allSelected ? 'bg-indigo-500 border-indigo-500 text-white' : (isDarkMode ? 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50')}`}>
                                            <Check size={13} />
                                            {allSelected ? (t.deselectAll || 'Deseleziona tutte') : (t.selectAll || 'Seleziona tutte')}
                                        </button>
                                        <button onClick={invertSelection} title={t.invertSelection} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all border ${isDarkMode ? 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                                            <Ungroup size={13} />
                                            <span className="hidden lg:inline">{t.invertSelection}</span>
                                        </button>
                                    </div>
                                );
                            })()}
                        </div>
                        {/* ITALIANO: shrink-0: questo gruppo NON deve poter essere schiacciato. Prima era
                                      flex-1 e con justify-center, quando lo spazio non bastava (parole lunghe:
                                      russo, tedesco) il contenuto sbordava SIMMETRICAMENTE dai due lati, finendo
                                      sotto "Ordina per" e persino fuori dal bordo sinistro della finestra.
                                      Non potendosi stringere, e' il flex-wrap della riga a mandarlo a capo. */}
                        {/* ENGLISH: shrink-0: this group must NOT be squeezable. It used to be flex-1 and, with
                                     justify-center, whenever space ran short (long words: Russian, German) the
                                     content overflowed SYMMETRICALLY on both sides, landing under "Sort by" and
                                     even past the window's left edge. Since it cannot shrink, the row's
                                     flex-wrap moves it to its own line instead. */}
                        <div className="shrink-0 flex justify-center">
                            <div className={`flex items-center ${isDarkMode ? 'bg-gray-900' : 'bg-gray-100'} p-1 rounded-lg shadow-inner`}>
                                <button onClick={() => setViewMode('square')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${viewMode === 'square' ? (isDarkMode ? 'bg-gray-700 text-indigo-400 shadow-sm' : 'bg-white text-indigo-600 shadow-sm') : (isDarkMode ? 'text-gray-400 hover:text-gray-200' : 'text-gray-500 hover:text-gray-700')}`}><LayoutGrid size={14} /> {t.square}</button>
                                <button onClick={() => setViewMode('original')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${viewMode === 'original' ? (isDarkMode ? 'bg-gray-700 text-indigo-400 shadow-sm' : 'bg-white text-indigo-600 shadow-sm') : (isDarkMode ? 'text-gray-400 hover:text-gray-200' : 'text-gray-500 hover:text-gray-700')}`}><Grid3X3 size={14} /> {t.original}</button>
                            </div>
                        </div>
                        {/* ITALIANO: questa colonna invece DEVE potersi stringere: cosi' il suo flex-wrap
                                      interno manda lo zoom sotto l'ordinamento prima che la riga trabocchi.
                                      Con shrink-0 restava larga quanto il suo contenuto e rubava lo spazio. */}
                        {/* ENGLISH: this column MUST be able to shrink: that way its inner flex-wrap moves
                                     the zoom below the sort control before the row overflows. With shrink-0
                                     it stayed at its content width and hogged the space. */}
                        <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 min-w-0">
                            <div className="flex items-center gap-2 min-w-0">
                                <span className={`text-[10px] uppercase font-bold tracking-wider ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`}>{t.sortBy}:</span>
                                <select 
                                    value={sortOrder} 
                                    onChange={(e) => setSortOrder(e.target.value as any)}
                                    className={`text-xs font-semibold px-2 py-1.5 rounded-lg outline-none transition-all cursor-pointer ${isDarkMode ? 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'} border shadow-sm`}
                                >
                                    <option value="name-asc">{t.sortNameAsc}</option>
                                    <option value="name-desc">{t.sortNameDesc}</option>
                                    <option value="date-desc">{t.sortDateDesc}</option>
                                    <option value="date-asc">{t.sortDateAsc}</option>
                                </select>
                            </div>
                            <span className={`hidden sm:inline-block text-xs font-medium ${isDarkMode ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wide`}>{t.zoom}</span>
                            <div className={`flex items-center gap-2 ${isDarkMode ? 'bg-gray-900 border-gray-700' : 'bg-gray-100 border-gray-200'} px-3 py-1 rounded-full border shadow-inner`}>
                                <ZoomOut size={14} className="text-gray-400" />
                                <input type="range" min="150" max="500" step="10" value={imageWidth} onChange={(e) => setImageWidth(Number(e.target.value))} className="w-20 md:w-32 h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500" />
                                <ZoomIn size={14} className="text-gray-400" />
                            </div>
                        </div>
                    </div>

                    <div ref={zonaFotoRef} className="flex-1 flex flex-row overflow-hidden relative">
                        <div className={`p-4 md:p-6 ${isDarkMode ? 'bg-black/20' : 'bg-gray-200/40'} flex-1 overflow-y-auto min-h-0 relative`}>
                            {images.length === 0 ? <div className={`flex flex-col items-center justify-center h-full ${isDarkMode ? 'opacity-60' : 'opacity-100'}`}><ImageIcon size={64} className={`${isDarkMode ? 'text-gray-600' : 'text-gray-400'} mb-4`} /><p className={`text-lg font-bold ${isDarkMode ? 'text-gray-400' : 'text-gray-700'}`}>{t.noImagesTitle}</p><p className={`text-sm ${isDarkMode ? 'text-gray-500' : 'text-gray-600'} mt-2 font-bold`}>{t.noImagesDesc}</p></div> :
                            // ITALIANO: col pannello di selezione aperto lascio SOTTO (pb-[52vh]) spazio per scorrere
                            //           TUTTE le card sopra il pannello: prima le ultime restavano coperte e non si
                            //           riusciva a scrivere/toccare i loro tag. Ridotto, basta molto meno (pb-20).
                            // ENGLISH: with the selection panel open I leave space BELOW (pb-[52vh]) to scroll ALL
                            //          cards above the panel: the last ones used to stay covered and unusable. When it is
                            //          reduced much less is enough (pb-20).
                            <div className={`grid gap-4 md:gap-6 transition-all duration-300 items-start relative z-0 ${selectedForBulk.length === 0 ? 'pb-2' : bulkPanelRidotto ? 'pb-20' : 'pb-[52vh]'}`} style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${imageWidth}px, 1fr))`, ['--card-h' as any]: viewMode === 'square' ? `${imageWidth + 180}px` : '320px' }}>
                                {displayedImages.map((img) => (
                                    <GalleryCard
                                        key={img.id}
                                        img={img}
                                        isDarkMode={isDarkMode}
                                        viewMode={viewMode}
                                        lang={lang}
                                        t={t}
                                        isSelected={selectedForBulkSet.has(img.id)}
                                        copiedCount={copiedTags?.length || 0}
                                        onCardClick={handleCardClick}
                                        onSelectToggle={toggleImageSelection}
                                        onTrash={handleMoveToTrash}
                                        onClose={handleCloseImage}
                                        onCopy={handleCopyThumbTags}
                                        onPaste={handlePasteThumbTags}
                                        onUpdateTags={updateImageTags}
                                    />
                                ))}
                            </div>}
                        </div>
                        <TagSuggestionsPanel 
                            isOpen={isTagSuggestionsOpen} 
                            onClose={() => setIsTagSuggestionsOpen(false)} 
                            onTagClick={handleSuggestedTagClick} 
                            lang={lang} 
                            isDarkMode={isDarkMode} 
                            t={t} 
                            selectedTags={stagedBulkTags}
                        />
                    </div>

                    {selectedForBulk.length > 0 && (
                        <div className={`absolute ${bulkPanelRidotto ? 'bottom-2 max-w-lg p-2' : 'bottom-6 max-w-6xl p-4'} left-0 right-0 mx-auto w-[95%] backdrop-blur-xl border z-[150] shadow-2xl animate-in slide-in-from-bottom-12 flex flex-col gap-3 max-h-[46vh] rounded-2xl ring-1 ring-black/5 ${isDarkMode ? 'bg-gray-900/95 border-gray-700' : 'bg-white/95 border-gray-200'}`}>
                            <div className="w-full flex flex-col gap-3 h-full min-h-0">
                                <div className="flex justify-between items-center gap-3 shrink-0"><div className="flex items-center gap-3 min-w-0"><div className={`p-1.5 rounded-lg ${isDarkMode ? 'bg-indigo-900/50 text-indigo-400' : 'bg-indigo-100 text-indigo-600'}`}><Grid3X3 size={18} /></div><div><h3 className={`text-sm font-bold leading-tight ${isDarkMode ? 'text-gray-200' : 'text-gray-800'}`}>{t.bulkPanelTitle.replace('{n}', String(selectedForBulk.length))}</h3></div></div><div className="flex items-center gap-2 shrink-0">
                                    {/* ITALIANO: ridotto, il pulsante dice a parole cosa fa e quanti tag aspettano Conferma. */}
                                    {/* ENGLISH: when reduced, the button says in words what it does and how many tags await Confirm. */}
                                    <button onClick={() => { fermaClicDiSeguito(); setBulkPanelRidotto(prev => !prev); }} title={bulkPanelRidotto ? t.bulkPanelOpen : t.bulkPanelReduce} aria-label={bulkPanelRidotto ? t.bulkPanelOpen : t.bulkPanelReduce} aria-expanded={!bulkPanelRidotto} className={`rounded-full border transition-all shadow-sm shrink-0 flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${bulkPanelRidotto ? 'px-3 py-1 bg-indigo-600 border-indigo-600 hover:bg-indigo-500 text-white' : `p-1.5 hover:bg-indigo-500 hover:border-indigo-500 hover:text-white ${isDarkMode ? 'border-gray-600 text-gray-400' : 'border-gray-300 text-gray-500'}`}`}>
                                        {bulkPanelRidotto ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                        {bulkPanelRidotto && <span>{t.bulkPanelOpen}</span>}
                                        {bulkPanelRidotto && stagedBulkTags.length > 0 && <span className="flex items-center gap-0.5"><Check size={12} strokeWidth={3} />{stagedBulkTags.length}</span>}
                                    </button>
                                    {/* ITALIANO: i pulsanti che chiudono il pannello: il secondo clic di un doppio clic cadeva sulla scheda sotto
                                                  (vedi fermaClicDiSeguito).
                                        ENGLISH: the buttons that close the panel: the second click of a double click landed on the card underneath
                                                 (see fermaClicDiSeguito). */}
                                    <button onClick={() => { fermaClicDiSeguito(); setSelectedForBulk([]); setStagedBulkTags([]); }} className={`p-1.5 rounded-full border hover:bg-red-500 hover:border-red-500 hover:text-white transition-all shadow-sm shrink-0 ${isDarkMode ? 'border-gray-600 text-gray-400' : 'border-gray-300 text-gray-500'}`}><X size={14} /></button></div></div>
                                <div className={bulkPanelRidotto ? 'hidden' : 'contents'}>
                                {hiddenSelectedCount > 0 && (
                                    <div className={`shrink-0 flex items-start gap-2 px-3 py-2 rounded-lg border text-xs leading-snug ${isDarkMode ? 'bg-amber-900/30 border-amber-700/60 text-amber-200' : 'bg-amber-50 border-amber-300 text-amber-800'}`}>
                                        <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                                        <span>{t.bulkHiddenWarn.replace('{n}', String(hiddenSelectedCount))}</span>
                                    </div>
                                )}
                                {/* ITALIANO: riga responsive — a sinistra scrivi un tag NUOVO (Invio) da applicare alle
                                              foto selezionate; a destra un motore di RICERCA che filtra le pillole sotto. */}
                                {/* ENGLISH: responsive row — left: type a NEW tag (Enter) to apply to the selected
                                             photos; right: a SEARCH box that filters the pills below. */}
                                <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                                    <input
                                        ref={bulkAddInputRef}
                                        type="text"
                                        onPaste={incollaElencoTag}
                                        onDrop={rilasciaElencoTag}
                                        placeholder={t.bulkAddPlaceholder}
                                        className={`flex-1 min-w-0 border rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 ${isDarkMode ? 'bg-gray-800 border-gray-600 text-gray-200 placeholder-gray-500' : 'bg-white border-gray-300 text-gray-800 placeholder-gray-400'}`}
                                        onKeyDown={(e: any) => {
                                            if (e.key === 'Enter' || e.key === ',') {
                                                e.preventDefault();
                                                // ITALIANO: un elenco incollato diventa un tag per voce (vedi splitTagInput).
                                                // ENGLISH: a pasted list becomes one tag per item (see splitTagInput).
                                                const nuovi = splitTagInput(e.target.value);
                                                if (nuovi.length > 0) {
                                                    setStagedBulkTags(prev => [...prev, ...nuovi.filter(tag => !hasTagIgnoringCase(prev, tag))]);
                                                    e.target.value = '';
                                                    soundManager.pop();
                                                }
                                            }
                                        }}
                                    />
                                    <div className="relative sm:w-72 shrink-0">
                                        <Search size={15} className={`absolute left-2.5 top-1/2 -translate-y-1/2 ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`} />
                                        <input
                                            type="text"
                                            value={bulkSearch}
                                            onChange={e => setBulkSearch(e.target.value)}
                                            placeholder={t.bulkSearchPlaceholder}
                                            className={`w-full border rounded-lg pl-8 pr-7 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500 ${isDarkMode ? 'bg-gray-800 border-gray-600 text-gray-200 placeholder-gray-500' : 'bg-white border-gray-300 text-gray-800 placeholder-gray-400'}`}
                                        />
                                        {bulkSearch && <button onClick={() => setBulkSearch('')} className={`absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 ${isDarkMode ? 'text-gray-500 hover:text-gray-300' : 'text-gray-400 hover:text-gray-600'}`}><X size={13} /></button>}
                                    </div>
                                </div>
                                <div className={`flex-1 min-h-0 overflow-y-auto flex flex-wrap content-start gap-3.5 lightbox-scroll p-[10px] border-y ${isDarkMode ? 'border-gray-800' : 'border-gray-200'}`} style={{ scrollbarGutter: 'stable' }}>
                                    {(() => {
                                        const q = perCercare(bulkSearch);
                                        const displayTags = [...new Set([...allUniqueTags, ...stagedBulkTags])]
                                            .filter(tag => !q || perCercare(tag).includes(q))
                                            .sort((a, b) => a.localeCompare(b));
                                        // ITALIANO: PRESTAZIONI — l'insieme dei tag presenti su almeno una foto selezionata si
                                        //           calcola UNA volta sola (ricerca istantanea in un Set), non per ogni pillola.
                                        // ENGLISH: PERF — the set of tags present on at least one selected photo is computed
                                        //           ONCE (instant Set lookup), not per pill.
                                        const selectedIdSet = new Set(selectedForBulk);
                                        const tagsOnSelected = new Set<string>();
                                        for (const im of images) {
                                            if (!selectedIdSet.has(im.id)) continue;
                                            for (const tg of im.tags) tagsOnSelected.add(tg);
                                        }
                                        return displayTags.length === 0 ? <p className="text-xs text-gray-500 italic py-2 w-full text-center">{q ? t.statsNoTagsMatch : t.noTagsInProject}</p> : displayTags.map(tag => {
                                            const category = getTagCategory(tag);
                                            const colorClass = getCategoryColor(category, isDarkMode);
                                            const activeColorClass = getActiveCategoryColor(category);
                                            const isStaged = stagedBulkTags.includes(tag);
                                            const isPartiallySelected = tagsOnSelected.has(tag);

                                            // ITALIANO: TRE stati ben distinti (vedi legenda sotto):
                                            //   1) DA AGGIUNGERE (staged): pieno acceso + anello + spunta.
                                            //   2) GIA' SU ALCUNE: contorno tratteggiato, sfondo trasparente.
                                            //   3) DISPONIBILE: pieno tenue.
                                            // ENGLISH: THREE clearly distinct states (see legend below):
                                            //   1) TO ADD (staged): vivid fill + ring + check.
                                            //   2) ON SOME: dashed outline, transparent bg.
                                            //   3) AVAILABLE: soft fill.
                                            let buttonClass = '';
                                            if (isStaged) {
                                                buttonClass = `${activeColorClass} scale-105 font-bold ring-2 ring-offset-1 ${isDarkMode ? 'ring-white/50 ring-offset-gray-900' : 'ring-black/20 ring-offset-white'}`;
                                            } else if (isPartiallySelected) {
                                                const textColorMatch = colorClass.match(/text-[a-z]+-\d+/);
                                                const textColor = textColorMatch ? textColorMatch[0] : (isDarkMode ? 'text-gray-300' : 'text-gray-600');
                                                const borderColor = textColor.replace('text-', 'border-');
                                                buttonClass = `bg-transparent border-2 border-dashed ${textColor} ${borderColor} ${isDarkMode ? 'hover:bg-gray-800/50' : 'hover:bg-gray-100'} opacity-90`;
                                            } else {
                                                buttonClass = `${colorClass} border border-transparent hover:brightness-110 shadow-sm`;
                                            }

                                            return (
                                                <button key={tag} onClick={() => setStagedBulkTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag])} className={`px-2.5 py-1 rounded-full text-xs transition-all flex items-center gap-1 ${buttonClass}`}>
                                                    {category === 'nsfw' && <span className={`font-bold text-[9px] px-1 rounded-sm ${isStaged ? 'bg-white text-red-500' : 'bg-red-500 text-white'}`}>+18</span>}
                                                    {isStaged && <Check size={12} strokeWidth={3} />}
                                                    {tag}
                                                </button>
                                            );
                                        });
                                    })()}
                                </div>
                                {/* ITALIANO: LEGENDA degli stati delle pillole (non solo il tratteggiato). */}
                                {/* ENGLISH: LEGEND of the pill states (not just the dashed one). */}
                                {/* ITALIANO: riga finale — a SINISTRA "Elimina selezionate" (stesso aspetto di
                                              "Resetta Progetto", cosi' si riconosce subito come azione forte), a
                                              DESTRA la legenda dei tre stati delle pillole. Il tasto sposta nel
                                              CESTINO dell'app: e' reversibile, le foto si ripristinano e nessun
                                              file viene toccato su disco finche' non si svuota il cestino. */}
                                {/* ENGLISH: final row — LEFT "Delete selected" (same look as "Reset project", so it
                                             reads at once as a strong action), RIGHT the legend of the three pill
                                             states. The button moves photos to the app's TRASH: reversible, they can
                                             be restored, and no file on disk is touched until the trash is emptied. */}
                                <div className="shrink-0 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                                    <button onClick={() => { fermaClicDiSeguito(); handleMoveSelectedToTrash(); }} title={t.moveToTrash} className={`${bulkPanelBtn} bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 text-white`}>
                                        <Trash size={15} />
                                        <span>{t.deleteSelected}</span>
                                    </button>
                                    <div className={`flex flex-wrap items-center justify-end gap-x-4 gap-y-1.5 text-[10px] ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                                    <span className="font-bold uppercase tracking-wide">{t.legendTitle}</span>
                                    <span className="flex items-center gap-1.5">
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-0.5 bg-gradient-to-r from-indigo-500 to-purple-600 text-white ring-2 ring-offset-1 ${isDarkMode ? 'ring-white/50 ring-offset-gray-900' : 'ring-black/20 ring-offset-white'}`}><Check size={10} strokeWidth={3} />tag</span>
                                        {t.legendStaged}
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] bg-transparent border-2 border-dashed ${isDarkMode ? 'text-gray-300 border-gray-500' : 'text-gray-600 border-gray-400'}`}>tag</span>
                                        {t.legendOnSome}
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] shadow-sm ${isDarkMode ? 'bg-blue-900/30 text-blue-400' : 'bg-blue-100 text-blue-700'}`}>tag</span>
                                        {t.legendAvailable}
                                    </span>
                                    </div>
                                </div>
                                {stagedBulkTags.length > 0 && (
                                    <div className="flex justify-end items-center gap-2 shrink-0 animate-in slide-in-from-right-4">
                                        <button onClick={() => setStagedBulkTags([])} className={`${bulkPanelBtn} ${isDarkMode ? 'bg-gradient-to-r from-gray-700 to-gray-600 hover:from-gray-600 hover:to-gray-500 text-gray-100' : 'bg-gradient-to-r from-gray-200 to-gray-300 hover:from-gray-300 hover:to-gray-400 text-gray-800'}`}>
                                            <X size={15} />
                                            <span>{t.cancel}</span>
                                        </button>
                                        <button onClick={() => { fermaClicDiSeguito(); applyBulkTags(); }} className={`${bulkPanelBtn} bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white`}>
                                            <Check size={15} />
                                            <span>{t.confirm}</span>
                                        </button>
                                    </div>
                                )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {isGlobalTagManagerOpen && (
                <div className="fixed inset-0 z-[200] flex justify-end bg-black/60 backdrop-blur-sm animate-in fade-in" {...chiusuraSfondoTag} onClickCapture={ignoraAperturaTag}>
                    <div className={`w-96 max-w-[90vw] h-full ${isDarkMode ? 'bg-gray-800' : 'bg-white'} shadow-2xl flex flex-col animate-in slide-in-from-right-4`} onClick={e => e.stopPropagation()}>
                        <div className={`p-5 border-b ${isDarkMode ? 'border-gray-700 bg-gray-900' : 'border-gray-200 bg-gray-100'} flex justify-between items-center shrink-0`}>
                            <h2 className={`text-lg font-bold ${isDarkMode ? 'text-gray-200' : 'text-gray-800'} flex items-center gap-2`}><Tag size={20} className="text-indigo-500"/> {t.projectTagManager}</h2>
                            <button onClick={() => { fermaClicDiSeguito(); setIsGlobalTagManagerOpen(false); }} className={`hover:bg-red-500 hover:text-white rounded-full p-1.5 transition-colors ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}><X size={16} /></button>
                        </div>
                        <div className={`p-4 border-b ${isDarkMode ? 'border-gray-700 bg-gray-800' : 'border-gray-200 bg-white'} shrink-0 flex flex-col gap-3`}>
                             <input
                                type="text"
                                onPaste={incollaElencoTag}
                                onDrop={rilasciaElencoTag}
                                placeholder={t.addTagToProject}
                                onKeyDown={(e: any) => {
                                    if (e.key === 'Enter' || e.key === ',') {
                                        e.preventDefault();
                                        // ITALIANO: un elenco incollato diventa un tag per voce (vedi splitTagInput).
                                        // ENGLISH: a pasted list becomes one tag per item (see splitTagInput).
                                        const nuovi = splitTagInput(e.target.value).filter(tag => !hasTagIgnoringCase(allUniqueTags, tag));
                                        if (nuovi.length > 0) {
                                            setCustomProjectTags(prev => [...prev, ...nuovi.filter(tag => !hasTagIgnoringCase(prev, tag))]);
                                            e.target.value = '';
                                            soundManager.pop();
                                        // ITALIANO: ci sono gia': la virgola svuota la casella (vedi handleKeyDown in ui.tsx).
                                        // ENGLISH: already there: the comma empties the box (see handleKeyDown in ui.tsx).
                                        } else if (e.key === ',') e.target.value = '';
                                    }
                                }}
                                className={`w-full border rounded-lg px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500 shadow-inner ${isDarkMode ? 'bg-gray-900 border-gray-600 text-gray-100' : 'bg-gray-50 border-gray-300 text-gray-800'}`}
                            />
                            
                            <div className="flex gap-2">
                                <button 
                                    onClick={handleDeleteAllTags}
                                    disabled={allUniqueTags.length === 0}
                                    className={`${tagPanelBtn} bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700`}
                                >
                                    <Trash size={14} />
                                    {t.deleteAllTags}
                                </button>
                                <button
                                    onClick={handleCleanUnusedTags}
                                    disabled={allUniqueTags.length === 0}
                                    className={`${tagPanelBtn} bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600`}
                                >
                                    <RefreshCw size={14} />
                                    {t.cleanUnusedTags}
                                </button>
                            </div>
                            {/* ITALIANO: UN tasto Esporta (formato scelto nella finestra di salvataggio) + UN tasto Importa.
                                          Etichette su due righe per spiegare meglio cosa fanno. */}
                            {/* ENGLISH: ONE Export button (format chosen in the save dialog) + ONE Import button.
                                         Two-line labels to explain them better. */}
                            <div className="flex gap-2">
                                <button onClick={handleExportProjectTags} disabled={allUniqueTags.length === 0} title={t.exportProjectTags} className={`${tagPanelBtn} flex-col gap-0.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700`}>
                                    <span className="flex items-center gap-1.5 text-xs font-bold"><Upload size={14} /> {t.exportProjectTags}</span>
                                    <span className="text-[9px] font-medium opacity-70 leading-none">{t.exportProjectTagsHint}</span>
                                </button>
                                <button onClick={() => projectTagsImportRef.current?.click()} title={t.importProjectTags} className={`${tagPanelBtn} flex-col gap-0.5 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700`}>
                                    <span className="flex items-center gap-1.5 text-xs font-bold"><Download size={14} /> {t.importProjectTags}</span>
                                    <span className="text-[9px] font-medium opacity-70 leading-none">{t.importProjectTagsHint}</span>
                                </button>
                                <input type="file" accept=".json,.txt,application/json,text/plain" ref={projectTagsImportRef} className="hidden" onChange={handleImportProjectTags} />
                            </div>
                        </div>
                        <div className={`flex-1 p-4 overflow-y-auto flex flex-wrap content-start gap-3.5 lightbox-scroll ${isDarkMode ? 'bg-gray-900/50' : 'bg-gray-50'}`} style={{ scrollbarGutter: 'stable' }}>
                             {allUniqueTags.length === 0 ? <p className={`text-sm italic w-full text-center mt-4 ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`}>{t.noTagsInProject}</p> :
                             allUniqueTags.map(tag => {
                                const category = getTagCategory(tag);
                                const colorClass = getActiveCategoryColor(category);

                                return (
                                <span key={tag} className={`px-2.5 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 ${colorClass}`}>
                                    {category === 'nsfw' && <span className="font-bold text-[9px] bg-white text-red-500 px-1 rounded-sm">+18</span>}
                                    {tag}
                                    <button onClick={() => handleDeleteTagFromProject(tag)} className="hover:bg-red-500 hover:text-white rounded-full p-0.5 transition-colors focus:outline-none text-white/70 hover:text-white">
                                        <X size={10} />
                                    </button>
                                </span>
                             )})}
                        </div>
                    </div>
                </div>
            )}

            {isStatsOpen && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in" {...chiusuraSfondoStatistiche} onClickCapture={ignoraAperturaStatistiche}>
                    <div className={`w-[90vw] max-w-5xl max-h-[90vh] ${isDarkMode ? 'bg-gray-800' : 'bg-white'} rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95`} onClick={e => e.stopPropagation()}>
                        <div className={`p-6 border-b ${isDarkMode ? 'border-gray-700 bg-gray-900' : 'border-gray-200 bg-gray-50'} flex justify-between items-center shrink-0`}>
                            <h2 className={`text-xl font-bold ${isDarkMode ? 'text-gray-200' : 'text-gray-800'} flex items-center gap-2`}><PieChart size={24} className="text-indigo-500"/> {t.projectStats}</h2>
                            <button onClick={() => { fermaClicDiSeguito(); setIsStatsOpen(false); }} className={`hover:bg-red-500 hover:text-white rounded-full p-2 transition-colors ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}><X size={20} /></button>
                        </div>
                        
                        <div className={`flex-1 overflow-y-auto p-6 ${isDarkMode ? 'bg-gray-800' : 'bg-white'}`}>
                            {(() => {
                                // ITALIANO: le statistiche contano SOLO le foto attive, non quelle nel
                                //           cestino. Prima leggevano l'elenco grezzo `images` (che tiene
                                //           anche le cestinate): "Totale immagini", "Senza tag", media e
                                //           conteggi includevano foto gia' buttate, e l'utente cercava
                                //           foto senza tag che nella galleria non esistevano piu'.
                                // ENGLISH: statistics count ONLY active photos, not trashed ones. They
                                //          used to read the raw `images` list (which keeps trashed
                                //          entries): "Total images", "Untagged", the average and the
                                //          counts all included already-discarded photos.
                                const statsImages = images.filter(img => !img.isTrashed);
                                const statsUniqueTags = [...new Set([...statsImages.flatMap(img => img.tags), ...customProjectTags])].sort((a, b) => a.localeCompare(b));
                                const totalImages = statsImages.length;
                                const totalTags = statsUniqueTags.length;
                                // ITALIANO: "con tag" = almeno un tag che NON e' una trigger word, come per "Salta
                                //           foto gia' taggate": con una trigger impostata ogni foto la porta, e il
                                //           pannello diceva "Immagini senza tag 0" anche con foto senza descrizione.
                                // ENGLISH: "tagged" = at least one tag that is NOT a trigger word, as for "Skip
                                //          already-tagged photos": with a trigger set every photo carries it, and
                                //          the panel said "Untagged images 0" even with undescribed photos.
                                const taggedImages = statsImages.filter(img => Array.isArray(img.tags) && hasTagsBeyondTriggers(img.tags, globalTriggers)).length;
                                const taggedPercentage = totalImages > 0 ? Math.round((taggedImages / totalImages) * 100) : 0;

                                const categoryCounts: Record<string, number> = {};
                                statsUniqueTags.forEach(tag => {
                                    const cat = getTagCategory(tag);
                                    categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
                                });
                                // ITALIANO: nelle fette si mostra il NOME della categoria nella lingua scelta
                                //           (prima compariva l'identificativo grezzo, es. "face_details").
                                // ENGLISH: slices show the category NAME in the chosen language (the raw id,
                                //          e.g. "face_details", used to be displayed instead).
                                const pieData = Object.entries(categoryCounts).map(([name, value]) => ({ name: translateCategory(name, lang, t), value }));
                                const COLORS = ['#8884d8', '#82ca9d', '#ffc658', '#ff8042', '#0088FE', '#00C49F', '#FFBB28'];

                                // ITALIANO: una Map, non un oggetto: un tag «constructor», «toString» o «__proto__»
                                //           trovava nell'oggetto la funzione ereditata e i conti diventavano testo (NaN).
                                // ENGLISH: a Map, not an object: a tag "constructor", "toString" or "__proto__" found
                                //          the inherited function in the object and the counts became text (NaN).
                                const tagUsage = new Map<string, number>();
                                statsImages.forEach(img => {
                                    img.tags.forEach((tag: string) => {
                                        tagUsage.set(tag, (tagUsage.get(tag) || 0) + 1);
                                    });
                                });
                                const barData = Array.from(tagUsage.entries())
                                    .sort((a, b) => b[1] - a[1])
                                    .slice(0, 10)
                                    .map(([name, value]) => ({ name, value }));

                                // ITALIANO: metriche extra per le statistiche avanzate
                                // ENGLISH: extra metrics for the advanced statistics
                                const untaggedImages = totalImages - taggedImages;
                                const usageValues = Array.from(tagUsage.values());
                                const totalTagInstances = usageValues.reduce((a, b) => a + b, 0);
                                // ITALIANO: decimali come in formatoPeso: punto in inglese, cinese e giapponese, virgola altrove.
                                // ENGLISH: decimals as in formatoPeso: a point in English, Chinese and Japanese, a comma elsewhere.
                                const avgTagsPerImage = totalImages > 0 ? (totalTagInstances / totalImages).toFixed(1).replace('.', (lang === 'en' || lang === 'zh' || lang === 'ja') ? '.' : ',') : '0';
                                const singletonCount = usageValues.filter(c => c === 1).length;
                                const maxUsage = usageValues.length > 0 ? Math.max(...usageValues) : 0;

                                // ITALIANO: senza gli spazi ai bordi, come le altre ricerche: «smile » non trovava «smile».
                                // ENGLISH: without the spaces at the ends, like the other searches: "smile " did not find "smile".
                                const cercaStat = perCercare(deferredStatsSearch);
                                // ITALIANO: lista COMPLETA dei tag (anche quelli mai usati = 0), filtrata e ordinata
                                // ENGLISH: FULL tag list (including never-used ones = 0), filtered and sorted
                                const fullTagList = statsUniqueTags
                                    .map(tag => ({ tag, count: tagUsage.get(tag) || 0 }))
                                    .filter(x => perCercare(x.tag).includes(cercaStat))
                                    .sort((a, b) => statsSort === 'name'
                                        ? a.tag.localeCompare(b.tag)
                                        : (b.count - a.count) || a.tag.localeCompare(b.tag));

                                return (
                                    <div className="flex flex-col gap-8">
                                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                                            <div className={`p-4 rounded-xl border ${isDarkMode ? 'bg-gray-700/50 border-gray-600' : 'bg-indigo-50 border-indigo-100'} flex flex-col gap-1`}>
                                                <div className="flex items-center gap-2"><div className="p-1.5 bg-indigo-500 rounded-lg text-white"><ImageIcon size={16} /></div></div>
                                                <p className={`text-2xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{totalImages}</p>
                                                <p className={`text-[11px] font-medium leading-tight ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>{t.statsTotalImages}</p>
                                            </div>
                                            <div className={`p-4 rounded-xl border ${isDarkMode ? 'bg-gray-700/50 border-gray-600' : 'bg-purple-50 border-purple-100'} flex flex-col gap-1`}>
                                                <div className="flex items-center gap-2"><div className="p-1.5 bg-purple-500 rounded-lg text-white"><Tag size={16} /></div></div>
                                                <p className={`text-2xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{totalTags}</p>
                                                <p className={`text-[11px] font-medium leading-tight ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>{t.statsTotalTags}</p>
                                            </div>
                                            <div className={`p-4 rounded-xl border ${isDarkMode ? 'bg-gray-700/50 border-gray-600' : 'bg-emerald-50 border-emerald-100'} flex flex-col gap-1`}>
                                                <div className="flex items-center gap-2"><div className="p-1.5 bg-emerald-500 rounded-lg text-white"><Check size={16} /></div></div>
                                                <p className={`text-2xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{taggedImages} <span className="text-xs font-normal opacity-70">({taggedPercentage}%)</span></p>
                                                <p className={`text-[11px] font-medium leading-tight ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>{t.statsTaggedImages}</p>
                                            </div>
                                            <div className={`p-4 rounded-xl border ${isDarkMode ? 'bg-gray-700/50 border-gray-600' : 'bg-amber-50 border-amber-100'} flex flex-col gap-1`}>
                                                <div className="flex items-center gap-2"><div className="p-1.5 bg-amber-500 rounded-lg text-white"><AlertTriangle size={16} /></div></div>
                                                <p className={`text-2xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{untaggedImages}</p>
                                                <p className={`text-[11px] font-medium leading-tight ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>{t.statsUntaggedImages}</p>
                                            </div>
                                            <div className={`p-4 rounded-xl border ${isDarkMode ? 'bg-gray-700/50 border-gray-600' : 'bg-cyan-50 border-cyan-100'} flex flex-col gap-1`}>
                                                <div className="flex items-center gap-2"><div className="p-1.5 bg-cyan-500 rounded-lg text-white"><BarChart3 size={16} /></div></div>
                                                <p className={`text-2xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{avgTagsPerImage}</p>
                                                <p className={`text-[11px] font-medium leading-tight ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>{t.statsAvgTagsPerImage}</p>
                                            </div>
                                            <div className={`p-4 rounded-xl border ${isDarkMode ? 'bg-gray-700/50 border-gray-600' : 'bg-rose-50 border-rose-100'} flex flex-col gap-1`}>
                                                <div className="flex items-center gap-2"><div className="p-1.5 bg-rose-500 rounded-lg text-white"><Sparkles size={16} /></div></div>
                                                <p className={`text-2xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>{singletonCount}</p>
                                                <p className={`text-[11px] font-medium leading-tight ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>{t.statsSingletonTags}</p>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                            <div className={`p-6 rounded-2xl border ${isDarkMode ? 'bg-gray-900/50 border-gray-700' : 'bg-white border-gray-200'} shadow-sm`}>
                                                <h3 className={`text-lg font-bold mb-6 ${isDarkMode ? 'text-gray-200' : 'text-gray-800'} flex items-center gap-2`}><PieChart size={20} /> {t.statsCategoryDistribution}</h3>
                                                <div className="h-64 w-full">
                                                    <ResponsiveContainer width="100%" height="100%">
                                                        <RechartsPieChart>
                                                            <Pie
                                                                data={pieData}
                                                                cx="50%"
                                                                cy="50%"
                                                                labelLine={false}
                                                                outerRadius={80}
                                                                fill="#8884d8"
                                                                dataKey="value"
                                                                /* ITALIANO: etichette disegnate a mano per poterne scegliere il COLORE:
                                                                   di serie Recharts le scrive scure, illeggibili sul tema scuro. */
                                                                /* ENGLISH: hand-drawn labels so their COLOUR can be set: by default
                                                                   Recharts writes them dark, unreadable on the dark theme. */
                                                                label={(props: any) => {
                                                                    const { cx, cy, midAngle, outerRadius, name, percent } = props;
                                                                    const RAD = Math.PI / 180;
                                                                    const r = outerRadius + 18;
                                                                    const x = cx + r * Math.cos(-midAngle * RAD);
                                                                    const y = cy + r * Math.sin(-midAngle * RAD);
                                                                    return (
                                                                        <text
                                                                            x={x} y={y}
                                                                            fill={isDarkMode ? '#e5e7eb' : '#374151'}
                                                                            fontSize={11}
                                                                            textAnchor={x > cx ? 'start' : 'end'}
                                                                            dominantBaseline="central"
                                                                        >
                                                                            {`${name} ${(percent * 100).toFixed(0)}%`}
                                                                        </text>
                                                                    );
                                                                }}
                                                            >
                                                                {pieData.map((_, index) => (
                                                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                                                ))}
                                                            </Pie>
                                                            {/* ITALIANO: contentStyle colora solo il riquadro. Il titolo e i valori dentro
                                                                la nuvoletta hanno un colore PROPRIO, che Recharts lascia scuro: sul tema
                                                                scuro restavano illeggibili. Servono anche labelStyle e itemStyle. */}
                                                            {/* ENGLISH: contentStyle only colours the box. The label and the values inside
                                                                the tooltip carry their OWN colour, which Recharts leaves dark, so they were
                                                                unreadable on the dark theme. labelStyle and itemStyle are needed too. */}
                                                            <Tooltip
                                                                contentStyle={{ backgroundColor: isDarkMode ? '#1f2937' : '#fff', borderColor: isDarkMode ? '#374151' : '#e5e7eb', borderRadius: 10 }}
                                                                labelStyle={{ color: isDarkMode ? '#f3f4f6' : '#111827', fontWeight: 600 }}
                                                                itemStyle={{ color: isDarkMode ? '#e5e7eb' : '#374151' }}
                                                            />
                                                        </RechartsPieChart>
                                                    </ResponsiveContainer>
                                                </div>
                                            </div>

                                            <div className={`p-6 rounded-2xl border ${isDarkMode ? 'bg-gray-900/50 border-gray-700' : 'bg-white border-gray-200'} shadow-sm`}>
                                                <h3 className={`text-lg font-bold mb-6 ${isDarkMode ? 'text-gray-200' : 'text-gray-800'} flex items-center gap-2`}><BarChart3 size={20} /> {t.statsTopTags}</h3>
                                                <div className="h-64 w-full">
                                                    <ResponsiveContainer width="100%" height="100%">
                                                        <RechartsBarChart data={barData} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                                                            <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? '#374151' : '#e5e7eb'} horizontal={false} />
                                                            <XAxis type="number" stroke={isDarkMode ? '#9ca3af' : '#4b5563'} />
                                                            <YAxis dataKey="name" type="category" width={100} stroke={isDarkMode ? '#9ca3af' : '#4b5563'} tick={{ fontSize: 11 }} />
                                                            <Tooltip
                                                                cursor={{ fill: isDarkMode ? '#374151' : '#f3f4f6' }}
                                                                contentStyle={{ backgroundColor: isDarkMode ? '#1f2937' : '#fff', borderColor: isDarkMode ? '#374151' : '#e5e7eb', borderRadius: 10 }}
                                                                labelStyle={{ color: isDarkMode ? '#f3f4f6' : '#111827', fontWeight: 600 }}
                                                                itemStyle={{ color: isDarkMode ? '#e5e7eb' : '#374151' }}
                                                            />
                                                            <Bar dataKey="value" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={20} />
                                                        </RechartsBarChart>
                                                    </ResponsiveContainer>
                                                </div>
                                            </div>
                                        </div>

                                        {/* ITALIANO: Lista COMPLETA e scorrevole di TUTTI i tag del progetto, con ricerca,
                                                      ordinamento (per frequenza o A-Z), conteggio d'uso e barra di frequenza. */}
                                        {/* ENGLISH: FULL scrollable list of ALL project tags, with search, sorting
                                                     (by frequency or A-Z), usage count and a frequency bar. */}
                                        <div className={`p-6 rounded-2xl border ${isDarkMode ? 'bg-gray-900/50 border-gray-700' : 'bg-white border-gray-200'} shadow-sm`}>
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                                                <h3 className={`text-lg font-bold ${isDarkMode ? 'text-gray-200' : 'text-gray-800'} flex items-center gap-2`}>
                                                    <Tags size={20} className="text-indigo-500" /> {t.statsAllTags} <span className="text-sm font-normal opacity-60">({fullTagList.length})</span>
                                                </h3>
                                                <div className="flex items-center gap-2">
                                                    <input type="text" value={statsSearch} onChange={e => setStatsSearch(e.target.value)} placeholder={t.statsSearchTag}
                                                        className={`w-40 px-3 py-1.5 text-sm rounded-lg border outline-none focus:ring-2 focus:ring-indigo-500 ${isDarkMode ? 'bg-gray-800 border-gray-600 text-gray-200' : 'bg-gray-50 border-gray-300 text-gray-800'}`} />
                                                    <div className={`flex rounded-lg overflow-hidden border shrink-0 ${isDarkMode ? 'border-gray-600' : 'border-gray-300'}`}>
                                                        <button onClick={() => setStatsSort('count')} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${statsSort === 'count' ? 'bg-indigo-500 text-white' : (isDarkMode ? 'bg-gray-800 text-gray-300 hover:bg-gray-700' : 'bg-gray-50 text-gray-600 hover:bg-gray-100')}`}>{t.statsSortCount}</button>
                                                        <button onClick={() => setStatsSort('name')} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${statsSort === 'name' ? 'bg-indigo-500 text-white' : (isDarkMode ? 'bg-gray-800 text-gray-300 hover:bg-gray-700' : 'bg-gray-50 text-gray-600 hover:bg-gray-100')}`}>{t.statsSortName}</button>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="max-h-80 overflow-y-auto lightbox-scroll pr-1 flex flex-col gap-1.5" style={{ scrollbarGutter: 'stable' }}>
                                                {fullTagList.length === 0 ? (
                                                    <p className="text-sm text-gray-500 italic text-center py-6">{cercaStat ? t.statsNoTagsMatch : t.noTagsInProject}</p>
                                                ) : fullTagList.map(({ tag, count }) => {
                                                    const category = getTagCategory(tag);
                                                    const pct = maxUsage > 0 ? (count / maxUsage) * 100 : 0;
                                                    const imgPct = totalImages > 0 ? Math.round((count / totalImages) * 100) : 0;
                                                    const traduzione = translateTag(tag, lang);
                                                    return (
                                                        // ITALIANO: content-visibility:auto — il browser NON disegna le righe fuori
                                                        //           dallo schermo finche' non le scorri. Con decine di migliaia di tag
                                                        //           la lista resta scorrevole tutta (nessuna funzione tolta), ma pesa
                                                        //           come poche righe. contain-intrinsic-size tiene giusta la barra di
                                                        //           scorrimento riservando l'altezza stimata di ogni riga.
                                                        // ENGLISH: content-visibility:auto — the browser does NOT paint off-screen rows
                                                        //          until you scroll to them. With tens of thousands of tags the whole
                                                        //          list is still scrollable (no feature removed) but costs like a few
                                                        //          rows. contain-intrinsic-size keeps the scrollbar correct by reserving
                                                        //          each row's estimated height.
                                                        <div key={tag} className="flex items-center gap-3 group/riga" style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 28px' }}>
                                                            <span className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold max-w-[42%] truncate flex items-center ${getCategoryColor(category, isDarkMode)}`} title={traduzione ? `${tag} — ${traduzione}` : tag}>
                                                                {category === 'nsfw' && <span className="font-bold text-[8px] px-1 rounded-sm mr-0.5 bg-red-500 text-white shrink-0">+18</span>}
                                                                <span className="truncate">{tag}</span>
                                                            </span>
                                                            {/* ITALIANO: copia il singolo tag negli appunti (compare passandoci sopra) */}
                                                            {/* ENGLISH: copies the single tag to the clipboard (appears on hover) */}
                                                            <button
                                                                onClick={() => {
                                                                    // ITALIANO: se gli appunti rifiutano (o mancano) lo si dice con la frase sugli appunti.
                                                                    // ENGLISH: if the clipboard refuses (or is missing) the clipboard sentence says so.
                                                                    Promise.resolve().then(() => navigator.clipboard.writeText(tag))
                                                                        .then(() => { soundManager.pop(); showNotification(`${t.statsTagCopied}: ${tag}`, 'success'); })
                                                                        .catch(() => showNotification(t.mcpCopyFailed, 'error'));
                                                                }}
                                                                title={t.statsCopyTag}
                                                                className={`shrink-0 p-1 rounded-md opacity-0 group-hover/riga:opacity-100 transition-all ${isDarkMode ? 'text-gray-400 hover:text-white hover:bg-gray-700' : 'text-gray-400 hover:text-gray-900 hover:bg-gray-200'}`}
                                                            >
                                                                <Copy size={12} />
                                                            </button>
                                                            <div className={`flex-1 h-2.5 rounded-full overflow-hidden ${isDarkMode ? 'bg-gray-800' : 'bg-gray-100'}`}>
                                                                <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                                                            </div>
                                                            <span className={`shrink-0 text-xs font-bold tabular-nums w-10 text-right ${count === 0 ? 'opacity-40' : ''} ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>{count}</span>
                                                            <span className={`shrink-0 text-[10px] tabular-nums w-9 text-right ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`}>{imgPct}%</span>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

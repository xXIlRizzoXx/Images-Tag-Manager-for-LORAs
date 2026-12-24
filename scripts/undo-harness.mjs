/* ITALIANO: BANCO DI PROVA DI Ctrl+Z / Ctrl+Shift+Z (cronologia, salvataggio, visualizzatore)
   Ritaglia da src/App.tsx i testi VERI dell'effetto che registra la cronologia, di handleUndo e
   handleRedo, del salvataggio (performSave, handleSaveChanges, il "Salva file .txt" del
   visualizzatore e la sincronizzazione dell'editor di tag), della chiusura del progetto e del clic
   su un tag suggerito, del riquadro delle trigger word (handleGlobalTagsChange) e dell'effetto che
   ripulisce la selezione in blocco, li compila con esbuild e li esegue con i testi veri di
   src/constants.ts.
   Al posto di React c'e' un piccolo stato che si comporta come lui nelle cose che contano qui:
   - ogni "render" crea funzioni NUOVE che vedono lo stato di QUEL momento;
   - gli aggiornamenti non si applicano subito ma tutti insieme poco dopo (in un microtask); dopo
     ogni gruppo girano subito gli effetti di disegno (useLayoutEffect: imagesRef), mentre gli
     effetti passivi (useEffect: la cronologia, l'effetto con dipendenze [selectedImageId, images]
     se il sorgente ce l'ha, e gli altri) girano DOPO, come fa React 19 per gli aggiornamenti che non
     vengono da un clic o da un tasto: in un compito a parte, o all'inizio del gruppo dopo se arriva
     prima. Chi aspettava in un microtask riparte prima di loro. Fra loro girano nell'ordine in cui
     stanno in App.tsx, ognuno solo se una sua dipendenza e' cambiata (un effetto che il codice di
     prima non aveva semplicemente non gira).
   - gli aggiornamenti chiesti DA un effetto passivo (l'effetto dell'elenco dei tag del progetto che
     chiede un passo con setImages) si disegnano in un compito dopo, non in un microtask: React 19 li
     disegna con priorita' normale in un compito dello scheduler, quando chi aspettava in un microtask
     e' gia' ripartito.
   Il disco e' finto: ogni cartella annota cosa ci viene scritto. Nessuna finestra, nessun file
   toccato, nessuna rete. Non e' una prova: run-tests.mjs lancia solo i file test-*.mjs.

   ENGLISH: TEST BENCH FOR Ctrl+Z / Ctrl+Shift+Z (history, saving, viewer)
   Cuts the REAL text of the effect that records the history, of handleUndo and handleRedo, of the
   saving (performSave, handleSaveChanges, the viewer's "Save .txt file" and the tag editor sync),
   of the project close, of the click on a suggested tag, of the trigger word box
   (handleGlobalTagsChange) and of the effect that cleans the bulk selection out of src/App.tsx,
   compiles it with esbuild and runs it with the real strings of src/constants.ts. Instead of React there is a
   small state that behaves like it in what matters here:
   - every "render" creates NEW functions that see the state of THAT moment;
   - updates are not applied at once but all together a moment later (in a microtask); after every
     batch the layout effects (useLayoutEffect: imagesRef) run at once, while the passive effects
     (useEffect: the history, the effect with dependencies [selectedImageId, images] if the source
     has it, and the others) run LATER, as React 19 does for the updates that do not come from a
     click or a key: in a task of their own, or at the start of the next batch if that comes first.
     Whoever waited in a microtask resumes before them. Among themselves they run in their App.tsx
     order, each only if one of its dependencies changed (an effect the previous code did not have
     simply does not run).
   - the updates asked FROM a passive effect (the project tag list effect asking for a step with
     setImages) are drawn in a later task, not in a microtask: React 19 draws them at normal priority
     in a scheduler task, when whoever waited in a microtask has already resumed.
   The disk is fake: every folder records what is written into it. No window, no file touched, no
   network. Not a test: run-tests.mjs only runs test-*.mjs files. */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => {
    const uscita = await esbuild.build({
        entryPoints: [path.join(radice, rel)],
        bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
    });
    return import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));
};
export const lingue = (await carica('src/constants.ts')).translations;
export const t = lingue.en;
const P = await carica('src/utils/pathUtils.ts');
const H = await carica('src/utils/historyUtils.ts');
const S = await carica('src/utils/sidecarTags.ts');
const C = await carica('src/utils/tagCase.ts');
const G = await carica('src/utils/closeGuard.ts');
export const cronologia = H;

const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
export const sorgenteApp = sorgente;

// ITALIANO: un pezzo vero, dalla sua intestazione fino alla riga che lo chiude.
// ENGLISH: a real piece, from its header down to the line that closes it.
const ritaglia = (intestazione, chiusura = /\r?\n    \};\r?\n/g) => {
    const inizio = sorgente.indexOf(intestazione);
    if (inizio < 0) return '';
    chiusura.lastIndex = inizio + intestazione.length;
    const fine = chiusura.exec(sorgente);
    return fine ? sorgente.slice(inizio, fine.index + fine[0].length) : '';
};
// ITALIANO: un effetto anonimo, trovato dalla riga delle sue dipendenze.
// ENGLISH: an anonymous effect, found from the line holding its dependencies.
const effetto = (rigaDipendenze, daRiga = null) => {
    const iFine = daRiga ? sorgente.indexOf(rigaDipendenze, sorgente.indexOf(daRiga)) : sorgente.indexOf(rigaDipendenze);
    if (iFine < 0) return '';
    const iUso = sorgente.lastIndexOf('    useEffect(() => {', iFine);
    if (iUso < 0) return '';
    return sorgente.slice(iUso + '    useEffect('.length, iFine + '    }'.length);
};

const FINE_CALLBACK = /\r?\n    \}, \[history, historyIndex, t\]\);\r?\n/g;
const PEZZI = {
    handleUndo: ritaglia('    const handleUndo = useCallback(', FINE_CALLBACK),
    handleRedo: ritaglia('    const handleRedo = useCallback(', FINE_CALLBACK),
    getOrderedTagString: ritaglia('    const getOrderedTagString = '),
    performSave: ritaglia('    const performSave = async '),
    handleSaveChanges: ritaglia('    const handleSaveChanges = async '),
    handleCloseProject: ritaglia('    const handleCloseProject = () => {'),
    updateOriginalTags: ritaglia('    const updateOriginalTags = ', /\r?\n/g),
    handleTagEditorSaved: ritaglia('    const handleTagEditorSaved = async '),
    handleSuggestedTagClick: ritaglia('    const handleSuggestedTagClick = '),
    handleGlobalTagsChange: ritaglia('    const handleGlobalTagsChange = ('),
    // ITALIANO: le azioni sull'elenco dei tag del progetto («Visualizza tutti i tag»).
    // ENGLISH: the actions on the project tag list ("View all tags").
    handleDeleteAllTags: ritaglia('    const handleDeleteAllTags = () => {'),
    handleCleanUnusedTags: ritaglia('    const handleCleanUnusedTags = () => {'),
    handleDeleteTagFromProject: ritaglia('    const handleDeleteTagFromProject = ('),
};
for (const [nome, testo] of Object.entries(PEZZI)) {
    if (!testo) { console.log(`NO  ${nome} non trovato in src/App.tsx`); process.exit(1); }
}
const testoCronologia = effetto('    }, [images]);', '        if (isUndoRedoAction.current) {');
if (!testoCronologia) { console.log('NO  l\'effetto della cronologia non trovato in src/App.tsx'); process.exit(1); }
const visualizzatore = effetto('    }, [selectedImageId, images]);');
export const haEffettoVisualizzatore = Boolean(visualizzatore);
// ITALIANO: l'effetto che ricorda cosa c'e' su disco (discoNotoRef): il codice di prima non lo
//           aveva, e allora non gira.
// ENGLISH: the effect that remembers what is on disk (discoNotoRef): the previous code did not
//          have it, and then it does not run.
const RIGA_DISCO = '        images.forEach((foto: any) => discoNotoRef.current.set(';
const disco = sorgente.includes(RIGA_DISCO) ? effetto('    }, [images]);', RIGA_DISCO) : '';
// ITALIANO: l'effetto che ricorda i tag del .txt letto all'import (txtAllImportRef): il codice di prima
//           non lo aveva, e allora non gira.
// ENGLISH: the effect that remembers the tags of the .txt read at import (txtAllImportRef): the
//          previous code did not have it, and then it does not run.
const RIGA_TXT_IMPORT = '        images.forEach((foto: any) => { if (!txtAllImportRef.current.has(';
const txtImport = sorgente.includes(RIGA_TXT_IMPORT) ? effetto('    }, [images]);', RIGA_TXT_IMPORT) : '';
// ITALIANO: l'effetto che toglie dalla selezione in blocco le foto uscite o nel cestino: il codice
//           di prima non lo aveva, e allora non gira.
// ENGLISH: the effect that drops from the bulk selection the photos gone or in the trash: the
//          previous code did not have it, and then it does not run.
const RIGA_SELEZIONE = '            const fotoNelProgetto = new Set(';
const selezione = sorgente.includes(RIGA_SELEZIONE) ? effetto('    }, [images]);', RIGA_SELEZIONE) : '';

// ITALIANO: le gemelle dello stesso .txt (gemelliDelTxt), usate da performSave e updateOriginalTags:
//           il codice di prima non le aveva, e allora non c'e'.
// ENGLISH: the twins of the same .txt (gemelliDelTxt), used by performSave and updateOriginalTags:
//          the previous code did not have it, and then it is not there.
const gemelli = ritaglia('    const gemelliDelTxt = async ');
// ITALIANO: il controllo dei .txt cambiati sul disco prima di scriverli (confermaSovrascrittura), usato
//           da handleSaveChanges e dal visualizzatore: il codice di prima non l'aveva, e allora non c'e'.
// ENGLISH: the check of the .txt files changed on disk before writing them (confermaSovrascrittura), used
//          by handleSaveChanges and the viewer: the previous code did not have it, and then it is not there.
const conferma = ritaglia('    const confermaSovrascrittura = async ');
export const haConfermaSovrascrittura = Boolean(conferma);
// ITALIANO: i tre tasti della finestra a tre scelte («Salva e chiudi», «Chiudi senza salvare», «Annulla»).
// ENGLISH: the three buttons of the three-choice dialog ("Save and close", "Close without saving", "Cancel").
const treScelte = ['    const handleSaveAndCloseProject = async ', '    const handleDiscardAndClose = () => {', '    const handleCancelClose = () => {'].map(r => ritaglia(r));
export const haTreScelte = treScelte.every(Boolean);
// ITALIANO: le foto che stanno solo nei passi della cronologia (fuoriGalleria) e come seguono un .txt scritto
//           (seguiFuoriGalleria): il codice di prima non le aveva, e allora non ci sono.
// ENGLISH: the photos that are only in the history steps (fuoriGalleria) and how they follow a .txt written
//          (seguiFuoriGalleria): the previous code did not have them, and then they are not there.
const fuoriGalleria = [ritaglia('    const fuoriGalleria = ', /\r?\n    \};\r?\n/g), ritaglia('    const seguiFuoriGalleria = ')];
const testi = [...Object.values(PEZZI), ...fuoriGalleria, gemelli, conferma, ...(haTreScelte ? treScelte : []), 'const effettoCronologia = ' + testoCronologia + ';'];
if (visualizzatore) testi.push('const effettoVisualizzatore = ' + visualizzatore + ';');
testi.push('const effettoDisco = ' + (disco || '() => { }') + ';');
testi.push('const effettoTxtImport = ' + (txtImport || '() => { }') + ';');
testi.push('const effettoSelezione = ' + (selezione || '() => { }') + ';');
// ITALIANO: l'effetto che fa un passo della cronologia quando cambia solo l'elenco dei tag del progetto:
//           il codice di prima non lo aveva, e allora non gira.
// ENGLISH: the effect that makes a history step when only the project tag list changes: the
//          previous code did not have it, and then it does not run.
const elencoEffetto = effetto('    }, [customProjectTags]);');
testi.push('const effettoElenco = ' + (elencoEffetto || '() => { }') + ';');
// ITALIANO: l'effetto che chiude con "no" la domanda «Sovrascrivere?» quando un'altra finestra di conferma
//           prende il suo posto: il codice di prima non lo aveva, e allora non gira.
// ENGLISH: the effect that answers "no" to the "Overwrite?" question when another confirm dialog takes
//          its place: the previous code did not have it, and then it does not run.
const domandaEffetto = effetto('    }, [confirmDialog]);');
testi.push('const effettoDomanda = ' + (domandaEffetto || '() => { }') + ';');
// ITALIANO: l'attesa del disegno (aspettaDisegno) e l'effetto che la chiude a ogni disegno, usati dal gestore
//           MCP per fare di ogni cambio delle trigger un passo suo: il codice di prima non li aveva, e allora
//           non ci sono.
// ENGLISH: the wait for the redraw (aspettaDisegno) and the effect that ends it at every redraw, used by the
//          MCP handler to make every trigger change a step of its own: the previous code did not have them,
//          and then they are not there.
// ITALIANO: nella forma di adesso (async, ripete l'attesa finche' l'effetto dell'elenco ha chiesto un passo) o in quella
//           di prima (una Promise sola).
// ENGLISH: in the current form (async, it repeats the wait while the list effect has asked for a step) or in the
//          previous one (a single Promise).
const attesaDisegno = ritaglia('    const aspettaDisegno = async () => {')
    || ritaglia('    const aspettaDisegno = () => new Promise<void>(ok => {', /\r?\n    \}\);\r?\n/g);
export const haAttesaDisegno = Boolean(attesaDisegno);
// ITALIANO: l'effetto che chiude l'attesa puo' essere di disegno (useLayoutEffect, come nel codice di prima) o
//           passivo (useEffect): il banco lo fa girare come dice il sorgente.
// ENGLISH: the effect that ends the wait can be a layout effect (useLayoutEffect, as in the previous code) or a
//          passive one (useEffect): the bench runs it the way the source says.
const iGiroDisegno = sorgente.indexOf(', [giroDisegno]);');
const iDisegnoLayout = iGiroDisegno < 0 ? -1 : sorgente.lastIndexOf('    useLayoutEffect(', iGiroDisegno);
const iDisegnoPassivo = iGiroDisegno < 0 ? -1 : sorgente.lastIndexOf('    useEffect(', iGiroDisegno);
export const disegnoNelLayout = iDisegnoLayout > iDisegnoPassivo;
const disegnoEffetto = iGiroDisegno < 0 ? '' : sorgente.slice(Math.max(iDisegnoLayout, iDisegnoPassivo)
    + (disegnoNelLayout ? '    useLayoutEffect(' : '    useEffect(').length, iGiroDisegno);
if (attesaDisegno) testi.push(attesaDisegno);
// ITALIANO: il segno di un salvataggio singolo in corso (visualizzatore, editor dei file di tag). Il codice di prima non lo aveva.
// ENGLISH: the mark of a single save in progress (viewer, tag file editor). The previous code did not have it.
const scritturaSingola = ['scritturaInCorso', 'iniziaScritturaSingola', 'salvataggioSingoloInCorso'].map(n => [n, ritaglia(`    const ${n} = `)]).filter(([, testo]) => testo);
testi.push(...scritturaSingola.map(([, testo]) => testo));
testi.push('const effettoDisegno = ' + (disegnoEffetto || '() => { }') + ';');
// ITALIANO: gli effetti passivi (useEffect) del banco, nell'ordine in cui stanno in App.tsx (la riga delle loro
//           dipendenze): React li fa girare in quest'ordine, ognuno solo se una sua dipendenza e' cambiata.
//           `cambia(prima, dopo)` guarda lo stato prima e dopo il gruppo di aggiornamenti.
// ENGLISH: the bench's passive effects (useEffect), in their App.tsx order (the line of their dependencies):
//          React runs them in this order, each only if one of its dependencies changed. `cambia(prima, dopo)`
//          looks at the state before and after the batch of updates.
const doveEffetto = (rigaDipendenze, daRiga = null) => (daRiga ? sorgente.indexOf(rigaDipendenze, sorgente.indexOf(daRiga)) : sorgente.indexOf(rigaDipendenze));
const cambiano = (...chiavi) => (prima, dopo) => chiavi.some(k => prima[k] !== dopo[k]);
const PASSIVI = [
    ['effettoCronologia', testoCronologia, doveEffetto('    }, [images]);', '        if (isUndoRedoAction.current) {'), cambiano('images')],
    ['effettoElenco', elencoEffetto, doveEffetto('    }, [customProjectTags]);'), cambiano('customProjectTags')],
    ['effettoDisegno', disegnoNelLayout ? '' : disegnoEffetto, iGiroDisegno, cambiano('giroDisegno')],
    ['effettoDisco', disco, doveEffetto('    }, [images]);', RIGA_DISCO), cambiano('images')],
    ['effettoTxtImport', txtImport, doveEffetto('    }, [images]);', RIGA_TXT_IMPORT), cambiano('images')],
    ['effettoVisualizzatore', visualizzatore, doveEffetto('    }, [selectedImageId, images]);'), cambiano('selectedImageId', 'images')],
    ['effettoSelezione', selezione, doveEffetto('    }, [images]);', RIGA_SELEZIONE), cambiano('images')],
    ['effettoDomanda', domandaEffetto, doveEffetto('    }, [confirmDialog]);'), cambiano('confirmDialog')],
].filter(([, testo]) => testo).sort((a, b) => a[2] - b[2]).map(([nome, , , cambia]) => ({ nome, cambia }));
const NOMI = ['images', 'history', 'historyIndex', 'selectedImageId', 'selectedForBulk', 'stagedBulkTags', 'globalTriggers',
    'setImages', 'setHistory', 'setHistoryIndex', 'setToast', 'setSelectedImageId', 'setStagedBulkTags',
    'setSaveCloseDialog', 'setConfirmDialog', 'setIsSaving', 'setImportProgress',
    'showNotification', 'updateImageTags', 'closeProjectNow', 't', 'soundManager', 'imagesRef', 'isUndoRedoAction',
    'sidecarTagFileName', 'buildTagFileName', 'purgeIdsFromHistory', 'withLiveOriginalTags', 'nearestDifferentStep', 'discoNotoRef', 'tagDopoEditor',
    'setSelectedForBulk', 'setGlobalTriggers', 'globalTriggersRef', 'triggerHistoryRef', 'uniqueTagsIgnoringCase',
    'useCallback', 'window', 'document', 'URL', 'Blob', 'console', 'fotoDaSalvare', 'txtNonLettoInVigore', 'avvisoSalvataggioRef', 'salvataggioInCartellaRef',
    'testoTxtSulDisco', 'txtCambiatoSulDisco', 'TXT_MAX_BYTES',
    // ITALIANO: l'elenco dei tag del progetto e i suoi ricordi per passo (Ctrl+Z lo rimette).
    // ENGLISH: the project tag list and its per-step records (Ctrl+Z puts it back).
    'setCustomProjectTags', 'customProjectTags', 'customProjectTagsRef', 'customTagsHistoryRef', 'elencoRegistratoRef',
    // ITALIANO: la domanda «Sovrascrivere?» aperta e la finestra di conferma di adesso.
    // ENGLISH: the open "Overwrite?" question and the current confirm dialog.
    'domandaSovrascritturaRef', 'confirmDialog', 'confirmDialogRef',
    // ITALIANO: la X gia' premuta durante una scrittura (vedi il beforeunload di App.tsx).
    // ENGLISH: the X already pressed during a write (see App.tsx's beforeunload).
    'chiusuraInScritturaRef',
    // ITALIANO: per la finestra a tre scelte: una scrittura in corso, la richiesta di chiudere la finestra.
    // ENGLISH: for the three-choice dialog: a write in progress, the request to close the window.
    'isSavingRef', 'chiudiFinestraSeRichiesto', 'chiusuraFinestraRef',
    // ITALIANO: il confronto senza maiuscole dell'elenco dei tag del progetto (vedi tagCase).
    // ENGLISH: the case-insensitive comparison of the project tag list (see tagCase).
    'hasTagIgnoringCase',
    // ITALIANO: per togliere una trigger a galleria vuota solo dove era li' come trigger: i tag del .txt letto
    //           all'import, i tag messi dalle trigger (vedi segnaTagDelleTrigger in historyUtils).
    // ENGLISH: to remove a trigger with an empty gallery only where it was there as a trigger: the tags of the
    //          .txt read at import, the tags put by the triggers (see segnaTagDelleTrigger in historyUtils).
    'segnaTagDelleTrigger', 'txtAllImportRef', 'tagDelleTriggerRef',
    // ITALIANO: e i tag di prima di una trigger scritta a galleria vuota (il codice di prima non li aveva).
    // ENGLISH: and the tags from before a trigger typed with an empty gallery (the previous code did not have them).
    'tagPrimaDellaTriggerRef',
    // ITALIANO: e quella che segna le foto di un passo nuovo quando entra nella cronologia.
    // ENGLISH: and the one that marks the photos of a new step as it comes into the history.
    'segnaPassoNuovo',
    // ITALIANO: e quella che porta il segno nelle foto copiate dentro la cronologia (le gemelle allineate al Salva).
    // ENGLISH: and the one that carries the mark into photos copied inside the history (the twins synced on Save).
    'portaSegno',
    // ITALIANO: l'attesa del disegno: chi aspetta e il contatore dei disegni chiesti.
    // ENGLISH: the wait for the redraw: who is waiting and the counter of the requested redraws.
    'attesaDisegnoRef', 'setGiroDisegno',
    // ITALIANO: il passo chiesto dall'effetto dell'elenco e non ancora registrato (il codice di prima non lo aveva).
    // ENGLISH: the step asked by the list effect and not recorded yet (the previous code did not have it).
    'passoElencoChiestoRef',
    // ITALIANO: per le foto fuori dalla galleria: i passi all'ultimo disegno e le due regole di historyUtils.
    //           parseSidecarText serve all'editor dei file di tag per le foto senza cartella.
    // ENGLISH: for the photos out of the gallery: the steps at the last redraw and the two rules of historyUtils.
    //          parseSidecarText serves the tag file editor for the photos with no folder.
    'cronologiaRef', 'usciteConLaTrigger', 'fotoNeiPassi', 'seguiTxtNeiPassi', 'parseSidecarText',
    // ITALIANO: i .txt che un salvataggio singolo sta scrivendo.  ENGLISH: the .txt files a single save is writing.
    'scrittureSingoleRef',
    // ITALIANO: le trigger entrate nel riquadro fino a ogni passo (vedi App.tsx).
    // ENGLISH: the triggers that entered the box up to every step (see App.tsx).
    'triggerEntrateRef'];
const codice = (await esbuild.transform(testi.join('\n'), { loader: 'ts' })).code;
const fabbrica = new Function(...NOMI, codice + '\nconst salvaTxtRef = { current: { attivo: false, finiti: 0 } }, importInCorsoRef = { current: [] };\nreturn { ' + [...Object.keys(PEZZI), 'effettoCronologia', 'effettoDisco', 'effettoTxtImport', 'effettoSelezione', 'effettoElenco', 'effettoDomanda',
    'effettoDisegno', ...scritturaSingola.map(([n]) => n), ...(attesaDisegno ? ['aspettaDisegno'] : []), ...(visualizzatore ? ['effettoVisualizzatore'] : []), ...(conferma ? ['confermaSovrascrittura'] : []),
    ...(haTreScelte ? ['handleSaveAndCloseProject', 'handleDiscardAndClose', 'handleCancelClose'] : [])].join(', ') + ' };');

// ITALIANO: la ricarica di una foto ritoccata fuori (l'effetto su [selectedImageId, t] di App.tsx): il
//           testo VERO da `const rifatte` fino al messaggio «immagine ricaricata», con i suoi
//           setImages e setHistory. Senza, `ricarica` non c'e'.
// ENGLISH: the reload of a photo retouched elsewhere (App.tsx's effect on [selectedImageId, t]): the
//          REAL text from `const rifatte` down to the "image reloaded" message, with its setImages
//          and setHistory. Without it, `ricarica` is not there.
const iRicarica = sorgente.indexOf('                    const rifatte = new Map<any, any>();');
const iRicaricaFine = iRicarica < 0 ? -1 : sorgente.indexOf('                    showNotification(t.imageReloaded', iRicarica);
const testoRicarica = iRicaricaFine < 0 ? '' : sorgente.slice(iRicarica, iRicaricaFine);
export const haRicarica = Boolean(testoRicarica);
const fabbricaRicarica = testoRicarica ? new Function('id', 'fresh', 'thumbData', 'isUndoRedoAction', 'setImages', 'setHistory',
    'tagDelleTriggerRef', ...Object.keys(H), (await esbuild.transform(testoRicarica, { loader: 'ts' })).code) : null;

/* ITALIANO: una cartella finta: `scritti` = nome del file -> ultimo contenuto scritto.
   ENGLISH: a fake folder: `scritti` = file name -> last content written. */
export const cartellaFinta = () => {
    const c = { name: 'dataset', scritti: new Map() };
    c.getFileHandle = async (nome) => ({
        nome,
        createWritable: async () => ({ write: async (s) => { c.scritti.set(nome, String(s)); }, close: async () => { } }),
    });
    return c;
};

/* ITALIANO: una foto finta con i suoi tag, uguali a quelli nel .txt su disco.
   ENGLISH: a fake photo with its tags, the same as the ones in the .txt on disk. */
export const foto = (id, tags, cartella = null) => ({
    id, file: { name: id + '.png' }, thumb: 'blob:finto/' + id, tags: [...tags], originalTags: [...tags],
    isTrashed: false, dirHandle: cartella, width: 1024, height: 1024,
});

/* ITALIANO: l'app finta. Si monta vuota, come quella vera, e poi importa `immagini`: il primo passo
   della cronologia e' la galleria vuota, il secondo l'import. render() da' le funzioni vere viste
   dallo stato di adesso; notifiche, finestre e aggiornamenti registrano quello che l'utente vede.
   ENGLISH: the fake app. It mounts empty, like the real one, then imports `immagini`: the first
   history step is the empty gallery, the second one the import. render() gives the real functions
   as seen from the current state; notifiche, finestre and aggiornamenti record what the user sees. */
// ITALIANO: `finestra` = l'oggetto window visto dal codice (per esempio con un electronAPI finto).
// ENGLISH: `finestra` = the window object the code sees (for example with a fake electronAPI).
// ITALIANO: `elenco` = l'elenco dei tag del progetto all'avvio.  ENGLISH: `elenco` = the project tag list at start.
export const creaApp = (immagini, { trigger = [], finestra = {}, elenco = [] } = {}) => {
    const stato = {
        images: [], history: [], historyIndex: -1, selectedImageId: null, selectedForBulk: [], stagedBulkTags: [],
        globalTriggers: trigger, saveCloseDialog: { isOpen: false }, confirmDialog: { isOpen: false }, customProjectTags: elenco,
        giroDisegno: 0,
    };
    // ITALIANO: `eventi` = in ordine, i valori dati a setIsSaving ('salvando') e a setImportProgress ('barra').
    // ENGLISH: `eventi` = in order, the values given to setIsSaving ('salvando') and setImportProgress ('barra').
    // ITALIANO: `progettiChiusi` / `finestreChiuse` = quante volte si e' chiuso il progetto (closeProjectNow) e
    //           si e' chiesto di chiudere la finestra (chiudiFinestraSeRichiesto).
    // ENGLISH: `progettiChiusi` / `finestreChiuse` = how many times the project was closed (closeProjectNow)
    //          and closing the window was requested (chiudiFinestraSeRichiesto).
    const r = { stato, notifiche: [], tagSuFotoAperta: [], eventi: [], progettiChiusi: 0, finestreChiuse: 0 };
    const refs = { imagesRef: { current: [] }, isUndoRedoAction: { current: false }, discoNotoRef: { current: new Map() },
        globalTriggersRef: { current: trigger }, triggerHistoryRef: { current: [] }, triggerEntrateRef: { current: [] },
        customProjectTagsRef: { current: elenco }, customTagsHistoryRef: { current: [] }, elencoRegistratoRef: { current: elenco },
        domandaSovrascritturaRef: { current: null }, confirmDialogRef: { current: stato.confirmDialog }, chiusuraInScritturaRef: { current: false },
        isSavingRef: { current: false }, chiusuraFinestraRef: { current: false },
        txtAllImportRef: { current: new Map() }, tagDelleTriggerRef: { current: new WeakMap() }, tagPrimaDellaTriggerRef: { current: new WeakMap() }, attesaDisegnoRef: { current: [] },
        scrittureSingoleRef: { current: [] }, salvataggioInCartellaRef: { current: { attivo: false, chiudi: null } },
        passoElencoChiestoRef: { current: false }, cronologiaRef: { current: { passi: [], indice: -1 } } };
    r.refs = refs;
    const coda = [];
    let programmato = false;
    const quieto = { log() { }, warn() { }, error() { } };
    const url = { createObjectURL: () => 'blob:finto/download', revokeObjectURL() { } };
    // ITALIANO: gli effetti passivi dell'ultimo gruppo, se non sono ancora girati. React 19 li fa girare in un
    //           compito a parte dello scheduler (subito solo per gli aggiornamenti di un clic o di un tasto), e
    //           comunque prima di disegnare il gruppo dopo: chi aspettava in un microtask (un `await` chiuso da un
    //           effetto di disegno) riparte prima di loro.
    // ENGLISH: the passive effects of the last batch, if they have not run yet. React 19 runs them in a separate
    //          scheduler task (at once only for the updates of a click or a key), and anyway before drawing the
    //          next batch: whoever waited in a microtask (an `await` ended by a layout effect) resumes before them.
    let passiviDaFare = null;
    // ITALIANO: `neiPassivi` e' acceso mentre girano gli effetti passivi: quello che chiedono si disegna in un compito
    //           dopo (setTimeout), come in React 19, e non nel microtask di chi aspettava. Prima il banco lo disegnava in
    //           un microtask messo in coda prima di chi aspettava: il passo chiesto dall'effetto dell'elenco veniva
    //           registrato da solo, mentre in React finiva nello stesso disegno della trigger (revisione 10).
    // ENGLISH: `neiPassivi` is on while the passive effects run: what they ask for is drawn in a later task
    //          (setTimeout), as in React 19, not in the microtask of whoever waited. The bench used to draw it in a
    //          microtask queued before whoever waited: the step asked by the list effect was recorded alone, while
    //          in React it ended up in the same redraw as the trigger (review 10).
    let neiPassivi = false;
    const giraPassivi = () => {
        const f = passiviDaFare; passiviDaFare = null;
        if (f) { neiPassivi = true; try { f(); } finally { neiPassivi = false; } }
    };
    const scarica = () => {
        programmato = false;
        while (coda.length) {
            // ITALIANO: come React prima di un disegno nuovo: gli effetti passivi rimasti del disegno di prima.
            // ENGLISH: as React before a new redraw: the passive effects left over from the redraw before.
            giraPassivi();
            const prima = { ...stato };
            for (const [k, v] of coda.splice(0)) stato[k] = typeof v === 'function' ? v(stato[k]) : v;
            const disegno = render();
            // ITALIANO: gli effetti di disegno (useLayoutEffect) subito, dentro il disegno.
            // ENGLISH: the layout effects (useLayoutEffect) at once, inside the redraw.
            if (stato.images !== prima.images) refs.imagesRef.current = stato.images;
            if (disegnoNelLayout && stato.giroDisegno !== prima.giroDisegno) disegno.effettoDisegno();
            // ITALIANO: gli effetti passivi dopo, con i valori di questo disegno, tutti insieme e nel loro ordine.
            // ENGLISH: the passive effects later, with this redraw's values, all together and in their order.
            const daFare = PASSIVI.filter(e => e.cambia(prima, stato));
            if (daFare.length) {
                const questi = () => daFare.forEach(e => disegno[e.nome]());
                passiviDaFare = questi;
                setTimeout(() => { if (passiviDaFare === questi) giraPassivi(); }, 0);
            }
        }
    };
    const imposta = (chiave) => (v) => {
        coda.push([chiave, v]);
        if (!programmato) { programmato = true; if (neiPassivi) setTimeout(scarica, 0); else queueMicrotask(scarica); }
    };
    // ITALIANO: come in App.tsx, a ogni render globalTriggersRef (e customProjectTagsRef, confirmDialogRef) prende il
    //           valore dello stato: lo stesso ref, visto anche da una funzione di un render precedente ancora in attesa.
    // ENGLISH: as in App.tsx, on every render globalTriggersRef (and customProjectTagsRef, confirmDialogRef) takes the
    //          state's value: the same ref, seen also by a function of an earlier render still waiting.
    const render = () => (refs.globalTriggersRef.current = stato.globalTriggers, refs.customProjectTagsRef.current = stato.customProjectTags,
        refs.confirmDialogRef.current = stato.confirmDialog, refs.cronologiaRef.current = { passi: stato.history, indice: stato.historyIndex }, fabbrica(
        stato.images, stato.history, stato.historyIndex, stato.selectedImageId, stato.selectedForBulk, stato.stagedBulkTags, stato.globalTriggers,
        imposta('images'), imposta('history'), imposta('historyIndex'), () => { }, imposta('selectedImageId'), imposta('stagedBulkTags'),
        imposta('saveCloseDialog'), imposta('confirmDialog'), (v) => r.eventi.push(['salvando', v]), (v) => r.eventi.push(['barra', v]),
        (m, tipo = 'info') => r.notifiche.push([m, tipo]),
        (id, tags) => r.tagSuFotoAperta.push([id, tags]),
        () => { r.progettiChiusi++; }, t, { pop() { }, chime() { }, click() { } }, refs.imagesRef, refs.isUndoRedoAction,
        P.sidecarTagFileName, P.buildTagFileName, H.purgeIdsFromHistory, H.withLiveOriginalTags, H.nearestDifferentStep, refs.discoNotoRef, S.tagDopoEditor,
        imposta('selectedForBulk'), imposta('globalTriggers'), refs.globalTriggersRef, refs.triggerHistoryRef, C.uniqueTagsIgnoringCase,
        (f) => f, finestra, { createElement: () => ({ click() { } }), body: { appendChild() { }, removeChild() { } } }, url, Blob, quieto, G.fotoDaSalvare, S.txtNonLettoInVigore, { current: '' }, refs.salvataggioInCartellaRef,
        S.testoTxtSulDisco, S.txtCambiatoSulDisco, 1024 * 1024,
        imposta('customProjectTags'), stato.customProjectTags, refs.customProjectTagsRef, refs.customTagsHistoryRef, refs.elencoRegistratoRef,
        refs.domandaSovrascritturaRef, stato.confirmDialog, refs.confirmDialogRef, refs.chiusuraInScritturaRef,
        // ITALIANO: come chiudiFinestraSeRichiesto: si chiude la finestra solo se la domanda era nata dalla X.
        // ENGLISH: like chiudiFinestraSeRichiesto: the window closes only if the question came from the X.
        refs.isSavingRef, () => { if (!refs.chiusuraFinestraRef.current) return; refs.chiusuraFinestraRef.current = false; r.finestreChiuse++; },
        refs.chiusuraFinestraRef, C.hasTagIgnoringCase,
        H.segnaTagDelleTrigger, refs.txtAllImportRef, refs.tagDelleTriggerRef, refs.tagPrimaDellaTriggerRef, H.segnaPassoNuovo, H.portaSegno,
        refs.attesaDisegnoRef, imposta('giroDisegno'), refs.passoElencoChiestoRef,
        refs.cronologiaRef, H.usciteConLaTrigger || (() => new Map()), H.fotoNeiPassi, H.seguiTxtNeiPassi, S.parseSidecarText, refs.scrittureSingoleRef, refs.triggerEntrateRef));
    // ITALIANO: il montaggio (galleria vuota), poi l'import.
    // ENGLISH: the mount (empty gallery), then the import.
    render().effettoCronologia();
    r.render = render;
    // ITALIANO: lascia passare `giri` compiti, e poi altri finche' restano aggiornamenti o effetti passivi da far
    //           girare: ogni effetto rimandato costa un compito, e un effetto puo' chiederne un altro.
    // ENGLISH: lets `giri` tasks go by, then more while updates or passive effects are still to run: every
    //          deferred effect costs a task, and an effect can ask for another one.
    r.attendi = async (giri = 5) => {
        for (let i = 0; i < giri; i++) await new Promise(ok => setTimeout(ok, 0));
        for (let i = 0; i < 100 && (coda.length || passiviDaFare); i++) await new Promise(ok => setTimeout(ok, 0));
    };
    // ITALIANO: un'azione dell'utente sulle foto: passa da setImages come nell'app.
    // ENGLISH: a user action on the photos: it goes through setImages as in the app.
    r.modifica = (f) => imposta('images')(f);
    r.apri = (id) => imposta('selectedImageId')(id);
    r.seleziona = (ids) => imposta('selectedForBulk')(ids);
    r.importa = () => imposta('images')(immagini);
    r.fotoCon = (id) => stato.images.find(i => i.id === id);
    // ITALIANO: un tag scritto nella casella «aggiungi al progetto» (cambia solo l'elenco).
    // ENGLISH: a tag typed in the "add to project" box (changes only the list).
    r.aggiungiAlProgetto = (tag) => imposta('customProjectTags')((prev) => [...prev, tag]);
    // ITALIANO: un'altra parte del programma apre (o cambia) la finestra di conferma, come
    //           chiediEliminazioneDefinitiva; `v` puo' essere un oggetto o una funzione (prev => ...).
    // ENGLISH: another part of the program opens (or changes) the confirm dialog, like
    //          chiediEliminazioneDefinitiva; `v` can be an object or a function (prev => ...).
    r.altraDomanda = (v) => imposta('confirmDialog')(v);
    // ITALIANO: la foto `id` ritoccata fuori e ricaricata al ritorno nella finestra (file e anteprima nuovi).
    // ENGLISH: photo `id` retouched elsewhere and reloaded on coming back to the window (new file and thumbnail).
    r.ricarica = (id) => fabbricaRicarica(id, { name: id + '.png', ritoccata: true }, { url: 'blob:nuovo/' + id, width: 1024, height: 1024 },
        refs.isUndoRedoAction, imposta('images'), imposta('history'), refs.tagDelleTriggerRef, ...Object.values(H));
    return r;
};

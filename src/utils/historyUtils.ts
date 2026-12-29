/******************************************************************************
*******************************************************************************
**                                                                            **
**  ITALIANO: CRONOLOGIA DI Ctrl+Z / Ctrl+Shift+Z                             **
**  Regola pura, senza React. Sta fuori da App.tsx perche' le prove la        **
**  possano eseguire da sola.                                                 **
**                                                                            **
**  ENGLISH: Ctrl+Z / Ctrl+Shift+Z HISTORY                                    **
**  Pure rule, no React. It lives outside App.tsx so the tests can run it     **
**  on its own.                                                               **
**                                                                            **
*******************************************************************************
*******************************************************************************/

import { hasTagIgnoringCase, uniqueTagsIgnoringCase } from './tagCase';
import { tagDopoEditor } from './sidecarTags';

// ITALIANO: Toglie da OGNI passo della cronologia le foto con questi id. Si usa quando i loro file
//   hanno lasciato il disco (Cestino di Windows o cancellazione definitiva): prima la cronologia
//   conservava la fotografia di un momento prima, e un Ctrl+Z le rimetteva nel cestino dell'app
//   mentre i file non c'erano piu'. Il numero dei passi non cambia, quindi l'indice del passo
//   attuale resta valido; la cronologia di partenza non viene toccata.
// ENGLISH: Removes the photos with these ids from EVERY step of the history. Used when their files
//   have left the disk (Windows Recycle Bin or permanent delete): the history used to keep the
//   snapshot from a moment before, and one Ctrl+Z put them back in the app's trash while the files
//   were gone. The number of steps does not change, so the index of the current step stays valid;
//   the history passed in is left untouched.
export const purgeIdsFromHistory = <T extends { id: string }>(history: T[][], ids: Set<string>): T[][] =>
    history.map(passo => passo.filter(foto => !ids.has(foto.id)));

// ITALIANO: Il contrario di purgeIdsFromHistory, per "Annulla lo svuotamento": le foto i cui file
//   sono tornati dal Cestino di Windows si aggiungono in fondo a OGNI passo che non le ha, cosi'
//   il loro ritorno non e' un passo da annullare. Prima lo era: un Ctrl+Z subito dopo le toglieva
//   dall'app mentre i file erano di nuovo nella cartella, e una foto il cui .txt non era tornato
//   perdeva anche i tag che c'erano solo in memoria. Il passo vuoto della galleria di prima
//   dell'import resta vuoto. Il numero dei passi non cambia; la cronologia passata non si tocca.
// ENGLISH: The opposite of purgeIdsFromHistory, for "Undo the emptying": the photos whose files came
//   back from the Windows Recycle Bin are appended to EVERY step that lacks them, so their return
//   is not a step to undo. It used to be: a Ctrl+Z right after took them out of the app while the
//   files were back in the folder, and a photo whose .txt had not come back also lost the tags
//   that existed only in memory. The empty step of the gallery before the import stays empty. The
//   number of steps does not change; the history passed in is left untouched.
// ITALIANO: `indiceAttuale` = il passo che e' a schermo. Quando c'e', i passi vuoti dal secondo in poi
//   ricevono le foto anche loro: sono vuoti solo perche' lo svuotamento ne ha tolto TUTTE le foto
//   del progetto. Senza, ogni passo restava vuoto, le foto tornate non entravano in nessuno e, dopo
//   "Ripristina tutto", un Ctrl+Z svuotava la galleria mentre i loro file erano di nuovo nella
//   cartella. Il primo passo (la galleria vuota di prima dell'import) resta vuoto, e un Ctrl+Z fin
//   li' toglie le foto come sempre quando si annulla l'import.
// ENGLISH: `indiceAttuale` = the step on screen. When given, the empty steps from the second one on
//   receive the photos too: they are empty only because the emptying took out EVERY photo of the
//   project. Without it, every step stayed empty, the returned photos entered none and, after
//   "Restore all", a Ctrl+Z emptied the gallery while their files were back in the folder. The first
//   step (the empty gallery before the import) stays empty, and a Ctrl+Z back to it takes the photos
//   out as undoing the import always does.
// ITALIANO: se lo svuotamento ha tolto TUTTE le foto del progetto, ogni passo e' vuoto: anche il
//   primo riceve le foto tornate. Altrimenti i passi con le foto erano tutti uguali, Ctrl+Z li
//   saltava e arrivava alla galleria vuota: un solo Ctrl+Z subito dopo "Annulla lo svuotamento"
//   toglieva dall'app tutte le foto appena tornate (e i tag che c'erano solo in memoria).
// ENGLISH: if the emptying took out EVERY photo of the project, every step is empty: the first one
//   receives the returned photos too. Otherwise the steps with the photos were all equal, Ctrl+Z
//   skipped them and reached the empty gallery: a single Ctrl+Z right after "Undo the emptying"
//   took every photo just returned out of the app (and the tags that existed only in memory).
// ITALIANO: anche i passi DOPO quello a schermo: fatto un Ctrl+Z fra lo svuotamento e il suo annullamento, i
//   passi «da rifare» restavano vuoti, e Ctrl+Shift+Z toglieva dalla galleria e dal cestino le foto appena
//   tornate. I passi vuoti vengono da foto chiuse, cestinate o svuotate, e con un'altra foto in galleria le
//   foto tornate entravano gia' anche in quelli.
// ENGLISH: the steps AFTER the one on screen too: with a Ctrl+Z between the emptying and its undoing, the steps
//   "to redo" stayed empty, and Ctrl+Shift+Z took the photos just returned out of the gallery and the trash.
//   Empty steps come from photos closed, trashed or emptied, and with another photo in the gallery the returned
//   photos already entered those too.
export const addPhotosToHistory = <T extends { id: string }>(history: T[][], photos: T[], indiceAttuale = -1): T[][] => {
    const tuttiVuoti = history.every(passo => passo.length === 0);
    return history.map((passo, indice) => {
        if (passo.length === 0 && !tuttiVuoti && !(indice > 0 && indiceAttuale >= 0)) return passo;
        const presenti = new Set(passo.map(foto => foto.id));
        const mancanti = photos.filter(foto => !presenti.has(foto.id));
        return mancanti.length > 0 ? [...passo, ...mancanti] : passo;
    });
};

// ITALIANO: Il passo dove porta Ctrl+Z (verso -1) o Ctrl+Shift+Z (verso +1): il piu' vicino che sia
//   DIVERSO da quello attuale, -1 se non ce n'e'. Due passi sono uguali quando hanno le stesse foto,
//   nello stesso posto (vedi sotto). Serve dopo purgeIdsFromHistory: il passo "A nel cestino",
//   tolta A, diventa identico a quello di prima, e un Ctrl+Z ci si fermava mostrando "Azione
//   annullata" senza cambiare niente (uno per ogni foto cestinata e poi svuotata).
// ENGLISH: The step Ctrl+Z (direction -1) or Ctrl+Shift+Z (direction +1) leads to: the nearest one
//   that is DIFFERENT from the current one, -1 if there is none. Two steps are equal when they hold
//   the same photos in the same place (see below). Needed after purgeIdsFromHistory: the step
//   "A in the trash", once A is removed, becomes identical to the one before, and a Ctrl+Z stopped
//   there showing "Action undone" without changing anything (one per photo trashed then emptied).
// ITALIANO: Due foto "uguali" sono quelle che Ctrl+Z mostrerebbe uguali: lo stesso oggetto, oppure
//   gli stessi campi con gli stessi valori, i tag confrontati uno per uno e originalTags ignorato
//   (lo rimette withLiveOriginalTags dal ricordo del disco). "Salva", il visualizzatore e l'editor
//   dei file di tag rifanno l'oggetto con il nuovo originalTags senza un passo nuovo: dopo
//   "modifica B, Salva, cestina A, Svuota cestino" i due passi restavano "diversi" per il solo
//   oggetto, e il primo Ctrl+Z diceva "Azione annullata" senza cambiare niente.
// ENGLISH: Two photos are "equal" when Ctrl+Z would show them the same: the same object, or the
//   same fields with the same values, the tags compared one by one and originalTags ignored
//   (withLiveOriginalTags puts it back from the disk record). "Save", the viewer and the tag file
//   editor rebuild the object with the new originalTags without a new step: after "edit B, Save,
//   trash A, Empty trash" the two steps stayed "different" only by the object, and the first
//   Ctrl+Z said "Action undone" without changing anything.
const stessaFotoASchermo = (a: any, b: any): boolean => {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    const campi = Object.keys(a).filter(k => k !== 'originalTags');
    if (campi.length !== Object.keys(b).filter(k => k !== 'originalTags').length) return false;
    return campi.every(k => Object.prototype.hasOwnProperty.call(b, k) && (a[k] === b[k]
        || (k === 'tags' && Array.isArray(a[k]) && Array.isArray(b[k]) && a[k].length === b[k].length
            && a[k].every((tg: unknown, i: number) => tg === b[k][i]))));
};
// ITALIANO: `trigger` = il riquadro delle trigger di ogni passo e quello a schermo adesso. Ctrl+Z
//   rimette anche il riquadro del passo (se il passo ha foto), quindi un passo con le stesse foto ma
//   un riquadro diverso NON e' uguale: scrivere una trigger che le foto hanno gia' (dataset
//   riaperto) cambia solo il riquadro, e quel passo veniva saltato insieme alla modifica di prima.
// ENGLISH: `trigger` = each step's trigger box and the one on screen now. Ctrl+Z also puts the step's
//   box back (if the step has photos), so a step with the same photos but a different box is NOT
//   equal: typing a trigger the photos already have (reopened dataset) changes only the box, and that
//   step was skipped together with the edit before it.
const stesseTrigger = (a: string[], b: string[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);
// ITALIANO: `elenco` = lo stesso per l'elenco dei tag del progetto («Visualizza tutti i tag»), che
//   Ctrl+Z ora rimette come le trigger: la X su un tag che nessuna foto ha cambia solo l'elenco, e
//   quel passo veniva saltato insieme alla modifica di prima (che Ctrl+Z annullava al suo posto).
// ENGLISH: `elenco` = the same for the project tag list ("View all tags"), which Ctrl+Z now puts back
//   like the triggers: the X on a tag no photo has changes only the list, and that step was skipped
//   together with the edit before it (which Ctrl+Z undid instead).
export const nearestDifferentStep = <T>(history: T[][], index: number, direction: 1 | -1,
    trigger?: { passi: (string[] | undefined)[]; attuali: string[] },
    elenco?: { passi: (string[] | undefined)[]; attuali: string[] }): number => {
    const attuale = history[index] || [];
    const uguale = (passo: T[], j: number) => {
        if (passo.length !== attuale.length || !passo.every((foto, k) => stessaFotoASchermo(foto, attuale[k]))) return false;
        const delPasso = trigger?.passi[j];
        if (delPasso && passo.length > 0 && !stesseTrigger(delPasso, trigger!.attuali)) return false;
        const elencoDelPasso = elenco?.passi[j];
        return !elencoDelPasso || passo.length === 0 || stesseTrigger(elencoDelPasso, elenco!.attuali);
    };
    for (let j = index + direction; j >= 0 && j < history.length; j += direction) {
        if (!uguale(history[j], j)) return j;
    }
    return -1;
};

// ITALIANO: Il passo della cronologia da rimettere a schermo con Ctrl+Z / Ctrl+Shift+Z, ma con il
//   ricordo di cosa c'e' su disco (originalTags) preso da `suDisco`: id -> l'ultimo originalTags
//   noto, tenuto da App.tsx FUORI dalla cronologia (discoNotoRef). originalTags non e' una
//   modifica dell'utente: e' il contenuto del .txt, e un Ctrl+Z non disfa un file gia' scritto.
//   Prima tornava anche lui indietro: dopo "Salva" e due Ctrl+Z la foto mostrava i tag vecchi ma
//   risultava "uguale al disco", quindi Salva rispondeva "Nessuna modifica da salvare." e Chiudi
//   progetto non avvisava, mentre il .txt conteneva ancora i tag annullati. Il ricordo veniva
//   dalle sole foto in galleria, quindi una foto che in quel momento non c'era (Ctrl+Z oltre
//   l'import e poi Ctrl+Shift+Z, o chiusa con la X e riportata da Ctrl+Z) tornava con il valore
//   del suo passo, fermo all'import: lo stesso errore. Una foto che `suDisco` non conosce tiene il
//   valore del suo passo. Le foto che non cambiano restano lo STESSO oggetto, cosi' le card della
//   galleria non si ridisegnano per niente.
// ENGLISH: The history step to put back on screen with Ctrl+Z / Ctrl+Shift+Z, but with the record
//   of what is on disk (originalTags) taken from `suDisco`: id -> the last known originalTags, kept
//   by App.tsx OUTSIDE the history (discoNotoRef). originalTags is not a user edit: it is the
//   content of the .txt, and a Ctrl+Z does not undo a file already written. It used to roll back
//   too: after "Save" and two Ctrl+Z the photo showed the old tags yet counted as "same as disk",
//   so Save answered "No changes to save." and Close project gave no warning, while the .txt still
//   held the undone tags. The record came from the gallery's photos only, so a photo that was not
//   there at that moment (Ctrl+Z past the import then Ctrl+Shift+Z, or closed with the X and
//   brought back by Ctrl+Z) came back with its step's value, stuck at the import: the same fault.
//   A photo `suDisco` does not know keeps its step's value. Photos that do not change stay the
//   SAME object, so the gallery cards are not redrawn for nothing.
// ITALIANO: `segnati` (i segni dei tag delle trigger, vedi segnaTagDelleTrigger): la copia prende il segno
//   della foto del passo (portaSegno), perche' non deve restare in galleria una foto senza segno. Una
//   copia senza segno, rimessa poi nei passi da «Annulla lo svuotamento» (Ctrl+Z, Salva, Ctrl+Shift+Z,
//   Svuota cestino), veniva confrontata con il .txt dell'import e un tag uguale alla trigger scritto a
//   mano era preso per della trigger: togliendo la trigger a galleria vuota spariva.
// ENGLISH: `segnati` (the trigger-tag marks, see segnaTagDelleTrigger): the copy takes the mark of the
//   step's photo (portaSegno), because no photo may stay in the gallery without a mark. An unmarked copy,
//   later put back into the steps by "Undo the emptying" (Ctrl+Z, Save, Ctrl+Shift+Z, Empty trash), was
//   checked against the import's .txt and a tag equal to the trigger typed by hand was taken for the
//   trigger's: removing the trigger with an empty gallery made it vanish.
export const withLiveOriginalTags = <T extends { id: string; tags?: string[]; originalTags?: unknown }>(step: T[], suDisco: Map<string, unknown>,
    segnati?: WeakMap<object, string[]>): T[] =>
    step.map(foto => {
        if (!suDisco.has(foto.id) || suDisco.get(foto.id) === foto.originalTags) return foto;
        const copia = { ...foto, originalTags: suDisco.get(foto.id) };
        if (segnati) portaSegno(foto as T & { tags: string[] }, copia as T & { tags: string[] }, segnati);
        return copia;
    });

// ITALIANO: Tutte le foto che stanno nei passi della cronologia, una volta per id, con la versione dell'ultimo
//   passo che la contiene. Serve a trovare quelle che adesso non sono in galleria ma che Ctrl+Z o
//   Ctrl+Shift+Z possono riportare. Il risultato si ricorda finche' la cronologia e' la stessa: «Svuota
//   cestino» lo chiede per ogni foto, e 50 passi con migliaia di foto sono tanti.
// ENGLISH: All the photos in the history steps, once per id, with the version of the last step that holds
//   it. It serves to find those that are not in the gallery now but that Ctrl+Z or Ctrl+Shift+Z can bring
//   back. The result is remembered while the history is the same: "Empty trash" asks for it for every
//   photo, and 50 steps with thousands of photos are a lot.
const fotoDeiPassi = new WeakMap<object, Map<string, any>>();
export const fotoNeiPassi = <T extends { id: string }>(passi: T[][]): Map<string, T> => {
    let trovate = fotoDeiPassi.get(passi);
    if (!trovate) {
        trovate = new Map<string, T>();
        for (let k = passi.length - 1; k >= 0; k--) for (const foto of passi[k]) if (!trovate.has(foto.id)) trovate.set(foto.id, foto);
        fotoDeiPassi.set(passi, trovate);
    }
    return trovate;
};

// ITALIANO: Le foto fuori dalla galleria il cui .txt l'ha riscritto qualcun altro (la gemella con lo stesso
//   .txt, l'editor dei file di tag), dentro i passi della cronologia: `seguite` = id -> i tag scritti, il
//   ricordo del disco di prima (`prima`) e, se c'e', l'id della foto che ha scritto (`fonte`). In ogni passo
//   la foto prende i tag che la fonte ha li' (cosi' le gemelle restano d'accordo passo per passo), o quelli
//   scritti se la fonte non c'e', con sopra le modifiche sue (tagDopoEditor). Prima tornava coi tag vecchi e il
//   Salva dopo li riscriveva sopra il file. I passi e le foto che non cambiano restano gli stessi oggetti; la
//   copia porta il segno dei tag delle trigger (portaSegno). `riquadri` = il riquadro delle trigger di ogni passo
//   (dove manca vale `triggers`): con quello di adesso in tutti, corretta «OHWX» in «ohwx», Ctrl+Z rimetteva
//   «OHWX» nel riquadro ma non su questa foto, e Salva scriveva la trigger in mezzo ai tag.
// ENGLISH: The photos out of the gallery whose .txt someone else rewrote (the twin with the same .txt, the tag
//   file editor), inside the history steps: `seguite` = id -> the tags written, the earlier record of the disk
//   (`prima`) and, if any, the id of the photo that wrote (`fonte`). In every step the photo takes the tags the
//   source has there (so the twins agree step by step), or those written if the source is not there, with its
//   own edits on top (tagDopoEditor). It used to come back with the old tags and the next Save wrote them over
//   the file. Steps and photos that do not change stay the same objects; the copy carries the trigger-tag mark
//   (portaSegno). `riquadri` = every step's trigger box (where missing, `triggers` applies): with the current one
//   in all of them, after correcting "OHWX" into "ohwx" Ctrl+Z put "OHWX" back in the box but not on this photo,
//   and Save wrote the trigger in the middle of the tags.
export type TxtSeguito = { tags: string[]; prima: string[]; fonte?: string };
export const seguiTxtNeiPassi = <T extends { id: string; tags: string[]; originalTags?: unknown; baseTxtNonLetto?: string[] }>(passi: T[][],
    seguite: Map<string, TxtSeguito>, triggers: string[], segnati: WeakMap<object, string[]>, riquadri: string[][] = []): T[][] =>
    passi.map((passo, i) => {
        if (!passo.some(foto => seguite.has(foto.id))) return passo;
        const tagDi = new Map(passo.map(foto => [foto.id, foto.tags]));
        return passo.map(foto => {
            const s = seguite.get(foto.id);
            if (!s) return foto;
            const scritti = (s.fonte !== undefined && tagDi.get(s.fonte)) || s.tags;
            const tags = tagDopoEditor(foto.tags, s.prima, scritti, riquadri[i] || triggers, foto.baseTxtNonLetto).tags;
            return JSON.stringify(tags) === JSON.stringify(foto.tags) ? foto : portaSegno(foto, { ...foto, tags, originalTags: [...s.tags] }, segnati);
        });
    });

// ITALIANO: Per ogni foto di ogni passo della cronologia, i tag che ci ha messo una TRIGGER WORD (e
//   non l'utente a mano o il .txt della foto). Serve a togliere una trigger a galleria vuota: esce
//   dai passi solo dove era li' come trigger (decisione del 23/11/2026). Il risultato va in
//   `segnati` (oggetto della foto -> i suoi tag delle trigger, con la grafia della foto), lo stesso
//   per tutta la sessione: le foto che non cambiano da un passo all'altro sono lo stesso oggetto e
//   hanno un segno solo, e una foto gia' segnata non si ricalcola. Chi cambia i passi senza farne
//   uno nuovo (la trigger scritta o tolta a galleria vuota) prima chiama questa funzione sui passi
//   com'erano, poi segna da se' le foto nuove: rifatto dopo, il calcolo sbaglierebbe, perche' la
//   trigger scritta a galleria vuota compare anche nei passi di prima. Ogni passo nuovo e' gia'
//   segnato quando entra (segnaPassoNuovo), e chi copia una foto dentro i passi le porta il segno
//   (portaSegno): qui restano da segnare solo le copie di una foto che un segno non l'aveva.
//   Le foto non ancora segnate, passo per passo in ordine: e' della trigger un tag che sta nel
//   riquadro delle trigger di quel passo (`triggerPassi`, allo stesso indice) e
//   - se la foto aveva quel tag anche l'ultima volta che c'era, vale quello che era li';
//   - se no, se la trigger era gia' nel riquadro quella volta, l'ha scritto l'utente: non e' suo;
//   - se no (la foto entra ora, o la trigger e' appena arrivata nel riquadro) e' suo solo se non
//     c'era nel .txt letto all'import (`txtAllImport`, id -> i tag di quel .txt, tenuto fuori dalla
//     cronologia come il ricordo del disco). Non originalTags del passo: dopo un salvataggio
//     contiene la trigger scritta dal programma, e in una cronologia lunga (oltre 50 passi) il
//     passo dell'import non c'e' piu'. Una foto che `txtAllImport` non conosce usa originalTags.
//   Senza badare alle maiuscole (hasTagIgnoringCase), come il resto del programma.
// ENGLISH: For every photo of every history step, the tags a TRIGGER WORD put there (not the user
//   by hand, nor the photo's .txt). It serves to remove a trigger with an empty gallery: it leaves
//   the steps only where it was there as a trigger (decision of 23/11/2026). The result goes into
//   `segnati` (photo object -> its trigger tags, with the photo's spelling), the same for the whole
//   session: photos that do not change from one step to the next are the same object and have one
//   mark, and a photo already marked is not worked out again. Whoever changes the steps without
//   making a new one (the trigger typed or removed with an empty gallery) first calls this function
//   on the steps as they were, then marks the new photos itself: done afterwards the reckoning would
//   go wrong, because a trigger typed with an empty gallery shows up in the earlier steps too. Every
//   new step is already marked when it comes in (segnaPassoNuovo), and whoever copies a photo inside
//   the steps carries its mark over (portaSegno): what is left to mark here is only the copies of a
//   photo that had no mark.
//   Photos not marked yet, step by step in order: a tag belongs to the trigger if it is in that
//   step's trigger box (`triggerPassi`, at the same index) and
//   - if the photo had that tag the last time it was there too, what it was there holds;
//   - if not, if the trigger was already in the box that time, the user typed it: not the trigger's;
//   - if not (the photo comes in now, or the trigger has just entered the box) it is the trigger's
//     only if it was not in the .txt read at import (`txtAllImport`, id -> the tags of that .txt,
//     kept outside the history like the record of the disk). Not the step's originalTags: after a
//     save it holds the trigger written by the program, and in a long history (over 50 steps) the
//     import step is gone. A photo `txtAllImport` does not know uses originalTags.
//   Regardless of case (hasTagIgnoringCase), like the rest of the program.
const NESSUN_TAG: string[] = [];
export const segnaTagDelleTrigger = <T extends { id: string; tags: string[]; originalTags?: unknown }>(
    history: T[][], triggerPassi: string[][], triggerDiRiserva: string[],
    segnati: WeakMap<object, string[]>, txtAllImport: Map<string, unknown>): void => {
    const ultimaVolta = new Map<string, { foto: T; trigger: string[] }>();
    const uguali = new Map<string, string[]>();
    history.forEach((passo, i) => {
        const trigger = triggerPassi[i] || triggerDiRiserva;
        passo.forEach(foto => {
            const prima = ultimaVolta.get(foto.id);
            // ITALIANO: senza trigger nel riquadro di quel passo nessun tag e' di una trigger.
            // ENGLISH: with no trigger in that step's box no tag belongs to a trigger.
            if (trigger.length === 0 && !segnati.has(foto)) segnati.set(foto, NESSUN_TAG);
            if (!segnati.has(foto)) {
                const segnoPrima = prima ? segnati.get(prima.foto) || NESSUN_TAG : NESSUN_TAG;
                const letto = txtAllImport.has(foto.id) ? txtAllImport.get(foto.id) : foto.originalTags;
                const txt = Array.isArray(letto) ? letto as string[] : NESSUN_TAG;
                const tags = Array.isArray(foto.tags) ? foto.tags : NESSUN_TAG;
                // ITALIANO: con lo stesso riquadro di quella volta (il caso comune) le regole qui sotto si
                //           riducono a «restano della trigger i suoi tag di prima»: si fa prima.
                // ENGLISH: with the same box as that time (the common case) the rules below come down to
                //          "the trigger keeps its earlier tags": it is quicker.
                const stessoRiquadro = !!prima && (prima.trigger === trigger
                    || (prima.trigger.length === trigger.length && prima.trigger.every((t, k) => t === trigger[k])));
                const suoi = prima && stessoRiquadro
                    ?(segnoPrima.length === 0 ? NESSUN_TAG : tags.filter(t => hasTagIgnoringCase(segnoPrima, t)))
                    : tags.filter(t => hasTagIgnoringCase(trigger, t)
                    && (prima && hasTagIgnoringCase(prima.foto.tags || NESSUN_TAG, t) ? hasTagIgnoringCase(segnoPrima, t)
                        : prima && hasTagIgnoringCase(prima.trigger, t) ? false
                            : !hasTagIgnoringCase(txt, t)));
                // ITALIANO: segni uguali sono lo stesso array (meno memoria con migliaia di foto per 50 passi).
                // ENGLISH: equal marks are the same array (less memory with thousands of photos times 50 steps).
                const chiave = suoi.join('\u0000');
                if (!uguali.has(chiave)) uguali.set(chiave, suoi.length === 0 ? NESSUN_TAG : suoi);
                segnati.set(foto, uguali.get(chiave) as string[]);
            }
            ultimaVolta.set(foto.id, { foto, trigger });
        });
    });
};

// ITALIANO: Segna le foto di un passo NUOVO della cronologia nel momento in cui entra (l'effetto della
//   cronologia in App.tsx), con le regole di segnaTagDelleTrigger, guardando solo il passo prima
//   (`passoPrima`, con il suo riquadro `triggerPrima`). Cosi' l'origine di un tag si decide quando
//   il tag nasce, e non dipende dai passi che il limite dei 50 taglia via: prima si calcolava solo
//   al cambio della trigger a galleria vuota, sui passi rimasti, e oltre 50 passi un tag scritto a
//   mano veniva confrontato con il .txt dell'import e preso per della trigger.
//   Costa poco: le foto che non cambiano sono lo stesso oggetto, gia' segnato; il passo prima si
//   scorre solo se nel passo nuovo c'e' una foto da segnare, e solo per quelle foto.
// ENGLISH: Marks the photos of a NEW history step at the moment it comes in (the history effect in
//   App.tsx), with the rules of segnaTagDelleTrigger, looking only at the step before (`passoPrima`,
//   with its box `triggerPrima`). This way the origin of a tag is decided when the tag is born, and
//   does not depend on the steps the 50-step limit cuts away: it used to be worked out only when the
//   trigger changed with an empty gallery, on the steps left, and past 50 steps a tag typed by hand
//   was checked against the import's .txt and taken for the trigger's.
//   It costs little: photos that do not change are the same object, already marked; the step before
//   is scanned only if the new step has a photo to mark, and only for those photos.
export const segnaPassoNuovo = <T extends { id: string; tags: string[]; originalTags?: unknown }>(
    passoPrima: T[] | undefined, triggerPrima: string[], passo: T[], trigger: string[],
    segnati: WeakMap<object, string[]>, txtAllImport: Map<string, unknown>): void => {
    const daSegnare = passo.filter(foto => !segnati.has(foto));
    if (daSegnare.length === 0) return;
    const ids = new Set(daSegnare.map(foto => foto.id));
    const prima = (passoPrima || []).filter(foto => ids.has(foto.id));
    segnaTagDelleTrigger([prima, daSegnare], [triggerPrima, trigger], trigger, segnati, txtAllImport);
};

// ITALIANO: Chi copia una foto dentro la cronologia SENZA farne un passo nuovo (la ricarica di una foto
//   ritoccata fuori, la cartella ricollegata, le gemelle dello stesso .txt allineate al Salva, le foto
//   rimesse da «Annulla lo svuotamento»), e chi fa in galleria una copia di una foto dei passi (Ctrl+Z e
//   Ctrl+Shift+Z, vedi withLiveOriginalTags) passa qui la copia: prende il segno dell'oggetto da cui nasce
//   (vedi segnaTagDelleTrigger), ristretto ai tag che la copia ha ancora, con la grafia della copia.
//   Senza segno la copia veniva confrontata con il .txt dell'import (alla modifica dopo, o nei passi
//   rimasti oltre i 50) e un tag uguale alla trigger scritto a mano era preso per della trigger:
//   togliendo la trigger a galleria vuota spariva. Una foto da cui si copia senza segno lascia la
//   copia senza segno (vale la regola di sempre). Restituisce la copia.
// ENGLISH: Whoever copies a photo inside the history WITHOUT making a new step (the reload of a photo
//   retouched elsewhere, the relinked folder, the twins of the same .txt synced on Save, the photos put
//   back by "Undo the emptying"), and whoever makes in the gallery a copy of a photo of the steps (Ctrl+Z
//   and Ctrl+Shift+Z, see withLiveOriginalTags) passes the copy here: it takes the mark of the object it comes from
//   (see segnaTagDelleTrigger), narrowed to the tags the copy still has, with the copy's spelling.
//   Without a mark the copy was checked against the import's .txt (at the next edit, or in the steps
//   left past 50) and a tag equal to the trigger typed by hand was taken for the trigger's: removing
//   the trigger with an empty gallery made it vanish. A source photo with no mark leaves the copy with
//   no mark (the usual rule applies). Returns the copy.
export const portaSegno = <T extends { tags: string[] }>(da: T, copia: T, segnati: WeakMap<object, string[]>): T => {
    if (copia === da || segnati.has(copia)) return copia;
    const segno = segnati.get(da);
    if (!segno) return copia;
    if (segno.length === 0 || copia.tags === da.tags) { segnati.set(copia, segno); return copia; }
    const tags = Array.isArray(copia.tags) ? copia.tags : NESSUN_TAG;
    const suoi = tags.filter(t => hasTagIgnoringCase(segno, t));
    // ITALIANO: lo stesso segno resta lo stesso array (meno memoria).  ENGLISH: the same mark stays the same array (less memory).
    segnati.set(copia, suoi.length === segno.length && suoi.every((t, k) => t === segno[k]) ? segno
        : suoi.length === 0 ? NESSUN_TAG : suoi);
    return copia;
};

// ITALIANO: La foto con le trigger del riquadro `a`, partendo da quelle del riquadro `da` con cui i suoi tag
//   erano d'accordo. Serve ad «Annulla lo svuotamento»: la foto torna con i tag del momento dello
//   svuotamento, ma intanto il riquadro puo' essere cambiato (tornava senza la trigger nuova, o con la
//   vecchia come tag qualsiasi, e risultava salvata), e ogni passo della cronologia in cui rientra ha il suo
//   (Ctrl+Z toglieva la trigger dal riquadro e dalle altre foto ma non da lei). Conta solo la DIFFERENZA fra
//   i due: una trigger tolta a mano da questa foto non torna. Quelle aggiunte vanno davanti; quelle tolte
//   escono se le ha messe una trigger (il segno di segnaTagDelleTrigger): il ritorno non e' un passo e
//   Ctrl+Z non ridarebbe un tag scritto a mano o gia' nel .txt, la regola della trigger tolta a galleria vuota.
//   Quelle in `sempre` escono in ogni caso: le ha tolte un passo della cronologia, con altre foto in galleria,
//   e Ctrl+Z le ridà anche a questa foto. Prima, in un dataset riaperto (ohwx gia' nei .txt), cambiando ohwx
//   in sks lei sola tornava con tutte e due. Escono anche se non erano in `da`: la trigger puo' essere entrata
//   nel riquadro dopo lo svuotamento. originalTags non cambia: la foto risulta da salvare. Se i tag non cambiano torna lo
//   STESSO oggetto; se no la copia ha gia' il suo segno.
// ENGLISH: The photo with the triggers of the box `a`, starting from those of the box `da` its tags agreed
//   with. It serves "Undo the emptying": the photo comes back with the tags of the moment of the emptying,
//   but meanwhile the box may have changed (it came back without the new trigger, or with the old one as an
//   ordinary tag, and counted as saved), and every history step it re-enters has its own (Ctrl+Z took the
//   trigger off the box and the other photos but not off this one). Only the DIFFERENCE between the two
//   counts: a trigger removed from this photo by hand does not come back. The added ones go first; the
//   removed ones leave if a trigger put them there (the mark of segnaTagDelleTrigger): the return is no step
//   and Ctrl+Z would not give back a tag typed by hand or already in the .txt, the rule of the trigger removed
//   with an empty gallery. Those in `sempre` leave in any case: a history step removed them, with other photos
//   in the gallery, and Ctrl+Z gives them back to this photo too. In a reopened dataset (ohwx already in the
//   .txt files), changing ohwx into sks, this one alone used to come back with both. They leave even if they were not in `da`:
//   the trigger may have entered the box after the emptying. originalTags does not change: the photo counts as unsaved. If the
//   tags do not change the SAME object comes back; otherwise the copy already has its mark.
export const conRiquadroTrigger = <T extends { id: string; tags: string[]; originalTags?: unknown }>(
    foto: T, da: string[], a: string[], segnati: WeakMap<object, string[]>, txtAllImport: Map<string, unknown>, sempre: string[] = NESSUN_TAG): T => {
    const esce = (t: string) => hasTagIgnoringCase(sempre, t) && !hasTagIgnoringCase(a, t);
    if (stesseTrigger(da, a) && !foto.tags.some(esce)) return foto;
    if (!segnati.has(foto)) segnaTagDelleTrigger([[foto]], [da], da, segnati, txtAllImport);
    const segno = segnati.get(foto) || NESSUN_TAG;
    const restano = foto.tags.filter(t => !esce(t) && (hasTagIgnoringCase(a, t) || !hasTagIgnoringCase(da, t) || !hasTagIgnoringCase(segno, t)));
    const messe = a.filter(t => !hasTagIgnoringCase(da, t) && !hasTagIgnoringCase(restano, t));
    const uniti = uniqueTagsIgnoringCase([...messe, ...restano], a);
    const tags = [...a.filter(t => uniti.includes(t)), ...uniti.filter(t => !a.includes(t))];
    if (stesseTrigger(tags, foto.tags)) return foto;
    const copia = { ...foto, tags };
    segnati.set(copia, tags.filter(t => hasTagIgnoringCase(segno, t) || hasTagIgnoringCase(messe, t)));
    return copia;
};

// ITALIANO: Per ogni foto di `ids`, i tag che aveva e che sono usciti INSIEME alla trigger uguale (tolta dal riquadro), non
//   tolti a mano da quella foto. Serve quando due foto usano lo stesso .txt: salvata l'altra con quel tag riscritto a
//   mano, questa lo riprende (vedi `usciti` in tagDopoEditor); uno tolto a mano resta tolto. Prima i due casi erano uguali:
//   la foto restava senza, da salvare, e il Salva dopo cancellava il tag dal .txt e da tutte e due. `passi` in ordine,
//   l'ultimo e' lo stato di adesso; `riquadri` = il riquadro delle trigger di ognuno. Vale l'ultima uscita di ogni tag.
// ENGLISH: For every photo in `ids`, the tags it had and that left TOGETHER with the equal trigger (removed from the box),
//   not removed by hand from that photo. It serves when two photos use the same .txt: once the other is saved with that
//   tag typed again by hand, this one takes it back (see `usciti` in tagDopoEditor); one removed by hand stays removed.
//   The two cases used to be alike: the photo stayed without it, unsaved, and the next Save deleted the tag from the .txt
//   and from both. `passi` in order, the last one is the state of now; `riquadri` = each one's trigger box. Each tag's last
//   exit counts.
export const usciteConLaTrigger = <T extends { id: string; tags: string[] }>(passi: T[][], riquadri: (string[] | undefined)[], ids: Set<string>): Map<string, string[]> => {
    const uscite = new Map<string, string[]>();
    const ultima = new Map<string, { tags: string[]; riquadro: string[] }>();
    passi.forEach((passo, k) => {
        const riquadro = riquadri[k] || NESSUN_TAG;
        for (const foto of passo) {
            if (!ids.has(foto.id)) continue;
            const prima = ultima.get(foto.id);
            ultima.set(foto.id, { tags: foto.tags, riquadro });
            if (!prima || prima.tags === foto.tags) continue;
            const via = prima.tags.filter(t => !hasTagIgnoringCase(foto.tags, t));
            const con = via.filter(t => hasTagIgnoringCase(prima.riquadro, t) && !hasTagIgnoringCase(riquadro, t));
            const gia = uscite.get(foto.id);
            if (!gia && con.length === 0) continue;
            uscite.set(foto.id, [...(gia || NESSUN_TAG).filter(t => !hasTagIgnoringCase(foto.tags, t) && !hasTagIgnoringCase(via, t)), ...con]);
        }
    });
    return uscite;
};

// ITALIANO: Per ogni foto di `ids`, i tag che aveva gia' in TUTTI i passi prima che una trigger uguale entrasse nel
//   riquadro (`riquadri` = quello di ogni passo): il dataset riaperto con ohwx nei .txt. Togliere la trigger li
//   porta via, ma nei passi prima ci sono ancora: «Annulla lo svuotamento» li rimette solo li'. Se in uno di quei
//   passi il tag manca (tolto a mano, o scritto a mano a meta') non c'e': dopo lo svuotamento non si sa piu' in
//   quale passo, e un tag tolto a mano non deve tornare.
// ENGLISH: For every photo of `ids`, the tags it already had in ALL the steps before an equal trigger entered the
//   box (`riquadri` = the one of every step): the dataset reopened with ohwx in the .txt files. Removing the trigger
//   takes them away, but in the steps before they are still there: "Undo the emptying" puts them back only there. If
//   the tag is missing in one of those steps (removed by hand, or typed by hand halfway) it is not included: after
//   the emptying nobody knows any more in which step, and a tag removed by hand must not come back.
export const triggerTolteNeiPassi = <T extends { id: string; tags: string[] }>(passi: T[][], riquadri: (string[] | undefined)[], ids: Set<string>): Map<string, string[]> => {
    const trovate = new Map<string, string[]>();
    for (const x of uniqueTagsIgnoringCase(passi.flatMap((passo, k) => (passo.length > 0 ? riquadri[k] || NESSUN_TAG : NESSUN_TAG)))) {
        const entra = passi.findIndex((passo, k) => passo.length > 0 && hasTagIgnoringCase(riquadri[k] || NESSUN_TAG, x));
        const sempre = new Map<string, string | undefined>();
        passi.slice(0, entra).forEach(passo => passo.forEach(foto => {
            if (!ids.has(foto.id) || (sempre.has(foto.id) && sempre.get(foto.id) === undefined)) return;
            sempre.set(foto.id, foto.tags.find(t => hasTagIgnoringCase([x], t)));
        }));
        sempre.forEach((tag, id) => { if (tag !== undefined) trovate.set(id, [...(trovate.get(id) || NESSUN_TAG), tag]); });
    }
    return trovate;
};

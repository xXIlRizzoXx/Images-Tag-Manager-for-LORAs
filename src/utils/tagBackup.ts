/******************************************************************************
*******************************************************************************
**                                                                            **
**  ITALIANO: BACKUP ANTI-CRASH DEI TAG (localStorage 'tagBackup')            **
**  Regole pure, senza React: cosa entra nel backup, a quale cartella         **
**  appartiene, e quando una voce si puo' rimettere sopra i .txt letti.       **
**  Stanno fuori da App.tsx perche' le prove le possano eseguire da sole.     **
**                                                                            **
**  ENGLISH: CRASH BACKUP OF THE TAGS (localStorage 'tagBackup')              **
**  Pure rules, no React: what goes into the backup, which folder it          **
**  belongs to, and when an entry may be put back over the .txt just read.    **
**  They live outside App.tsx so the tests can run them on their own.         **
**                                                                            **
*******************************************************************************
*******************************************************************************/

import { parseSidecarText, fotoDaSalvare, tagDiImport, txtNonLettoInVigore, TXT_MAX_TAGS_PER_FILE, TXT_TAG_MAX_CHARS } from './sidecarTags';
import { uniqueTagsIgnoringCase } from './tagCase';

// ITALIANO: separatore fra cartella e nome nelle chiavi del backup (vedi makeBackupKeyer in App.tsx).
// ENGLISH: separator between folder and name in the backup keys (see makeBackupKeyer in App.tsx).
export const BACKUP_KEY_SEP = '\x1f';

// ITALIANO: "Impronta" di una cartella: nome + quante immagini + la prima e l'ultima in ordine
//           alfabetico. Serve a riconoscere che il backup anti-crash appartiene DAVVERO alla
//           cartella che si sta aprendo. Col solo nome, due dataset chiamati entrambi "dataset"
//           risultavano lo stesso progetto.
// ENGLISH: A folder "fingerprint": name + how many images + the alphabetically first and last
//          one. It tells whether the crash backup REALLY belongs to the folder being opened.
//          With the name alone, two datasets both called "dataset" looked like the same project.
export const folderSignature = (folderName: string, fileNames: string[]): string => {
    const sorted = [...fileNames].sort();
    return `${folderName}|${sorted.length}|${sorted[0] || ''}|${sorted[sorted.length - 1] || ''}`;
};

// ITALIANO: Impronta dei tag che una foto ha SU DISCO (i suoi originalTags), letti come li
//           rileggerebbe l'import: senza ordine, senza doppioni. Ogni voce del backup se la porta
//           dietro: se alla riapertura il .txt non ha piu' quei tag, e' cambiato DOPO il backup
//           (un altro programma, Blocco note, una copia della cartella con altri tag) e la voce non
//           si applica: vince il disco, che e' piu' recente. Decide il contenuto e non la data del
//           file, che su un disco di rete o in una copia non e' affidabile.
// ENGLISH: Fingerprint of the tags a photo has ON DISK (its originalTags), read the way the import
//          would read them back: no order, no duplicates. Every backup entry carries it: if on
//          reopening the .txt no longer holds those tags, it changed AFTER the backup (another
//          program, Notepad, a copy of the folder with other tags) and the entry is not applied:
//          the disk wins, being newer. The content decides, not the file date, which is not
//          reliable on a network drive or in a copy.
export const improntaTag = (tags: string[]): string => {
    const lista = parseSidecarText(tags.join(',')).tags.sort();
    const testo = lista.join('\n');
    let h = 0x811c9dc5;
    for (let i = 0; i < testo.length; i++) {
        h ^= testo.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return lista.length + ':' + h.toString(36);
};

// ITALIANO: l'impronta che la voce di una foto si porta dietro. Per un .txt mai letto (txtNonLettoInVigore) gli
//   originalTags sono solo le trigger attive all'import, che non restano dopo un riavvio: si scrive l'impronta
//   di nessun tag. Prima, riaprendo la cartella con un riquadro diverso, la modifica veniva scartata e l'avviso
//   diceva che il file era cambiato.
// ENGLISH: the fingerprint a photo's entry carries. For a .txt never read (txtNonLettoInVigore) originalTags are
//   only the triggers active at import, which do not last after a restart: the fingerprint of no tags is written.
//   Reopening the folder with a different box used to drop the edit, and the notice said the file had changed.
const baseDellaFoto = (img: any): string => improntaTag(txtNonLettoInVigore(img) ? [] : (img.originalTags || []));

// ITALIANO: una foto CHIUSA con la "x" sulla scheda: tolta dalla vista, ma il file e' ancora su
//           disco, quindi conta ancora nell'impronta della sua cartella.
// ENGLISH: a photo CLOSED with the "x" on its card: out of view, but the file is still on disk, so
//          it still counts in its folder's fingerprint.
// ITALIANO: `foto` = la foto com'era alla chiusura: serve a txtUsatoDaAltre (un .txt condiviso con una
//   foto chiusa, che Ctrl+Z puo' riportare, non va via). Il backup legge solo gli altri campi.
// ENGLISH: `foto` = the photo as it was when closed: used by txtUsatoDaAltre (a .txt shared with a
//   closed photo, which Ctrl+Z can bring back, does not leave). The backup reads only the other fields.
export type FotoChiusa = { id: string; name: string; lotto: string; cartella: string; foto?: unknown };

// ITALIANO: `da` = la prima voce che ha portato questa modifica (lotto + BACKUP_KEY_SEP + chiave), quando non e'
//   questa. La stessa modifica puo' stare in piu' sorgenti (la sottocartella e la cartella madre, vedi
//   costruisciBackup): con `da`, decisa in una esce anche dalle altre. Col solo nome, tag e `base` due
//   dataset con una «10_a» uguale si sarebbero cancellati a vicenda; il lotto e' casuale per ogni import.
// ENGLISH: `da` = the first entry that carried this edit (batch + BACKUP_KEY_SEP + key), when it is not this one.
//   The same edit can sit in several sources (the subfolder and the parent folder, see costruisciBackup):
//   with `da`, once decided in one it leaves the others too. By name, tags and `base` alone two datasets
//   with an equal "10_a" would have deleted each other's; the batch is random for every import.
type VoceBackup = { tags: string[]; base: string; da?: string };

// ITALIANO: una foto della cartella gia' aperta in un ALTRO lotto quando il lotto e' entrato (vedi
//   aperteImpronta in confermaImport): `id` = la foto aperta ('' se non si conosce), `chiave` = la
//   chiave di backup che quel file ha in QUESTA cartella.
// ENGLISH: a photo of the folder already open in ANOTHER batch when the batch came in (see
//   aperteImpronta in confermaImport): `id` = the open photo ('' when unknown), `chiave` = the backup
//   key that file has in THIS folder.
export type FotoAltrove = { id: string; nome: string; chiave: string };

// ITALIANO: una sorgente del backup = le voci di una cartella. `visto` = l'ultima volta che l'hanno
//   scritta le foto in memoria (la data generale `ts` non serve: ogni scrittura la rinnova); `lotto`
//   = l'import che l'ha scritta (lottoImport). Tutti e due mancano nei backup scritti prima.
// ENGLISH: a backup source = one folder's entries. `visto` = the last time the photos in memory
//   wrote it (the top-level `ts` cannot be used: every write refreshes it); `lotto` = the import that
//   wrote it (lottoImport). Both are missing in backups written earlier.
type SorgenteBackup = { signature: string; data: Record<string, VoceBackup>; visto?: number; lotto?: string };

// ITALIANO: quanto vive la sorgente di una cartella non riaperta: 14 giorni dall'ultima volta che e'
//   stata scritta. Prima non scadeva mai: settimane dopo un crash un'altra cartella con lo stesso
//   nome, gli stessi nomi di file e nessun tag (le chiavi e la `base` sono le stesse) riceveva la
//   vecchia modifica come "recuperata", e "Salva" la scriveva nel suo .txt.
// ENGLISH: how long the source of a folder not reopened lives: 14 days from the last time it was
//   written. It used to never expire: weeks after a crash another folder with the same name, the
//   same file names and no tags (same keys and same `base`) received the old edit as "recovered",
//   and "Save" wrote it into its .txt.
export const DURATA_SORGENTE_MS = 14 * 24 * 60 * 60 * 1000;
const scaduta = (s: any, ora: number): boolean => typeof s.visto === 'number' && ora - s.visto > DURATA_SORGENTE_MS;

// ITALIANO: Cosa scrivere nel backup. Null = niente da tenere: il backup va cancellato.
//   1) Dentro ci sono SOLO le foto con modifiche non salvate (tag diversi da originalTags, la
//      stessa prova di "Salva modifiche"). Prima c'erano TUTTE, e il backup restava anche dopo una
//      chiusura normale con tutto salvato: se poi i .txt cambiavano fuori dal programma, alla
//      riapertura i tag vecchi tornavano sopra quelli nuovi e il primo salvataggio li scriveva su
//      disco. Ora, finito di salvare, il backup sparisce da solo. Le foto nel cestino non entrano:
//      il loro .txt non si scrive.
//   2) Un'impronta PER OGNI IMPORT (un "lotto": una cartella aperta), non una sola per tutta la
//      lista. Prima si calcolava sulla lista in memoria col nome dell'ultima cartella aperta:
//      bastava chiudere UNA foto con la "x", aprire una seconda cartella o aggiungere foto con
//      "Carica immagini", e il backup non combaciava piu' con nessuna cartella: dopo un crash le
//      modifiche non salvate andavano perse in silenzio. L'impronta conta le foto ancora su disco,
//      come le trovera' l'import: quelle in memoria (anche nel cestino, che restano su disco finche'
//      non si svuota) piu' quelle chiuse. Le foto senza cartella ("Carica immagini",
//      trascinamento, ripiego del browser) fanno un lotto come gli altri, col nome di cartella
//      vuoto: prima restavano fuori e dopo un crash le loro modifiche andavano perse, mentre il
//      README promette il recupero per tutte. Le riconosce la stessa impronta (numero, prima e
//      ultima foto); in Electron la chiave di ogni foto porta anche il suo percorso vero (anche
//      trascinandole senza nessun .txt accanto), e ogni voce l'impronta dei tag su disco (`base`),
//      quindi non possono finire su un'altra serie. Una foto la cui chiave non ha la cartella (nel
//      browser, dove il percorso non si conosce) resta fuori: la `base` di due serie senza tag e'
//      la stessa, e i nomi da soli non le distinguono.
//      Vanno riaperte allo stesso modo e tutte insieme, come erano state caricate.
//   3) Due lotti con la STESSA impronta e le stesse chiavi (la stessa cartella aperta due volte, o due
//      copie identiche nei nomi) non si possono distinguere alla riapertura: si lasciano fuori
//      entrambi, perche' i tag dell'uno potrebbero finire sull'altro. E' il lato sicuro, ed e' quello
//      che succedeva gia' prima con due cartelle aperte. Con la stessa impronta ma chiavi tutte diverse
//      (0001.png... sciolte da due cartelle, o due "img" con 10_anna e 10_bea) la rilettura li
//      distingue (vedi backupDellImport) e si scrivono tutti e due: prima bastava aprire il secondo per
//      cancellare in silenzio il backup del primo. Un lotto di sole foto chiuse con la "x" (nessuna
//      foto in vista) non e' un gemello: non ha niente da scrivere, e la sua cartella riaperta e'
//      l'unica copia in vista. Prima lo era, e da quel momento nessuna modifica entrava piu' nel
//      backup.
//   4) `precedente` = il backup gia' salvato. Le sue sorgenti di cartelle che NON sono aperte in
//      memoria restano: dopo un crash appartengono a cartelle non ancora riaperte. Prima, riaprendo
//      la prima cartella, il backup si riscriveva con quella sola e le altre perdevano le modifiche;
//      aprendo per prima una cartella senza modifiche si cancellava tutto. Una sorgente di una
//      cartella aperta lascia il posto a quella in memoria (salvata, modificata o gemella). Chiudi
//      progetto toglie solo quelle delle cartelle in memoria (vedi backupDopoChiusura in
//      closeGuard.ts); le toglie tutte solo Reset. Una sorgente non riaperta scade dopo
//      DURATA_SORGENTE_MS.
// ENGLISH: What to write into the backup. Null = nothing to keep: the backup must be removed.
//   1) It holds ONLY the photos with unsaved edits (tags different from originalTags, the same test
//      "Save changes" uses). It used to hold ALL of them, and it survived a normal quit with
//      everything saved: if the .txt files then changed outside the program, reopening put the old
//      tags back over the new ones and the first save wrote them to disk. Now, once everything is
//      saved, the backup goes away by itself. Trashed photos stay out: their .txt is not written.
//   2) One fingerprint PER IMPORT (a "batch": one opened folder), not one for the whole list. It
//      used to be computed on the in-memory list with the last opened folder's name: closing ONE
//      photo with the "x", opening a second folder or adding photos with "Load images" was enough
//      for the backup to match no folder at all: after a crash the unsaved edits were lost
//      silently. The fingerprint counts the photos still on disk, the way the import will find
//      them: those in memory (trashed ones too, they stay on disk until the trash is emptied) plus
//      the closed ones. Photos with no folder ("Load images", drag and drop, the browser fallback)
//      make a batch like any other, with an empty folder name: they used to stay out and after a
//      crash their edits were lost, while the README promises recovery for all of them. The same
//      fingerprint recognises them (count, first and last photo); in Electron each photo's key also
//      carries its real path (when dropped with no .txt beside them too), and each entry the
//      fingerprint of the tags on disk (`base`), so they cannot land on another set. A photo whose
//      key has no folder (in the browser, where the path is unknown) stays out: two untagged sets
//      share the same `base`, and the names alone cannot tell them apart.
//      They must be reopened the same way and all together, as loaded.
//   3) Two batches with the SAME fingerprint and the same keys (the same folder opened twice, or two
//      copies with the same names) cannot be told apart on reopening: both are left out, since one's
//      tags could land on the other. That is the safe side, and it is what already happened before
//      with two folders open. With the same fingerprint but all different keys (loose 0001.png... from
//      two folders, or two "img" with 10_anna and 10_bea) reading tells them apart (see
//      backupDellImport) and both are written: opening the second one used to be enough to silently
//      delete the first one's backup. A batch made only of photos closed with the "x" (no photo in view) is not a
//      twin: it has nothing to write, and its reopened folder is the only copy in view. It used to
//      be one, and from then on no edit reached the backup any more.
//   4) `precedente` = the backup already stored. Its sources for folders NOT open in memory stay:
//      after a crash they belong to folders not reopened yet. Reopening the first folder used to
//      rewrite the backup with that one alone and the others lost their edits; opening a folder with
//      no edits first deleted everything. A source of an open folder gives way to the one in memory
//      (saved, edited or twin). Close project removes only those of the folders in memory (see
//      backupDopoChiusura in closeGuard.ts); only Reset removes them all. A source not reopened
//      expires after DURATA_SORGENTE_MS.
// ITALIANO: `voceSospesa` di una foto (messa da confermaImport, solo in memoria) = la sua voce di una copia vecchia, che
//   l'import non ha potuto rimettere perche' la foto era nel cestino del programma: nessuno l'ha ripresa ne' scartata, e la
//   sorgente di «Carica cartella» che la portava cade (il lotto nuovo ha la stessa impronta). La porta la foto: finche' resta
//   in sospeso (vedi voceInSospeso) entra in tutti i lotti di quella foto, aperta, nel cestino o chiusa con la X, e un'altra
//   sessione la propone di nuovo. Riaprendo la cartella in questa sessione no: la sorgente e' quella viva. Prima spariva.
// ENGLISH: a photo's `voceSospesa` (set by confermaImport, in memory only) = its entry from an old backup, which the import
//   could not put back because the photo was in the program's trash: nobody took it back or discarded it, and the
//   "Load folder" source carrying it falls (the new batch has the same fingerprint). The photo carries it: while it is
//   pending (see voceInSospeso) it goes into all of that photo's batches, whether open, in the trash or closed with the X,
//   and another session offers it again. Not reopening the folder in this session: the source is the live one. It used to vanish.
// ITALIANO: `triggers` = le trigger word attive, per la regola di fotoDaSalvare: una foto col .txt non
//   letto all'import non entra per una sola trigger. Le trigger non restano da una sessione all'altra:
//   ripresa dal backup, quella trigger diventava un tag suo e "Salva" la scriveva sopra il file vero.
// ENGLISH: `triggers` = the active trigger words, for fotoDaSalvare's rule: a photo whose .txt was not
//   read at import does not enter for a trigger alone. Triggers do not last from one session to the
//   next: taken back from the backup, that trigger became a tag of its own and "Save" wrote it over the
//   real file.
// ITALIANO: `lottiSessione` = i lotti di import entrati in memoria in questa sessione (vedi
//   scriviBackupSubito e sorgentiDaTenere); null = nessuno noto, come prima. Contiene anche cio' che un
//   import ha deciso (confermaImport): il lotto di una sorgente vecchia gia' recuperata, che esce intera,
//   le voci scartate (lotto + BACKUP_KEY_SEP + chiave, come `da` in VoceBackup), che escono da ogni sorgente,
//   e quelle recuperate da una sorgente che resta per le altre voci (lotto + DUE BACKUP_KEY_SEP + chiave), che
//   escono solo da quella.
// ENGLISH: `lottiSessione` = the import batches that entered memory in this session (see
//   scriviBackupSubito and sorgentiDaTenere); null = none known, as before. It also holds what an import
//   decided (confermaImport): the batch of an old source already recovered, which leaves whole, the
//   discarded entries (batch + BACKUP_KEY_SEP + key, as `da` in VoceBackup), which leave every source, and
//   those recovered from a source that stays for its other entries (batch + TWO BACKUP_KEY_SEP + key), which
//   leave that one only.
export const costruisciBackup = (images: any[], chiuse: Iterable<FotoChiusa>, cartellaCorrente: string, precedente: string | null = null, triggers: string[] = [], lottiSessione: Set<string> | null = null): { folder: string; sources: SorgenteBackup[] } | null => {
    const ora = Date.now();
    const lotti = new Map<string, { cartella: string; nomi: string[]; chiavi: Set<string>; data: Record<string, VoceBackup>; voci: number; vivi: number; extra: Map<string, FotoAltrove>; ultimoElenco: unknown }>();
    const lottoDi = (lotto: string, cartella: string) => {
        let l = lotti.get(lotto);
        if (!l) { l = { cartella: '', nomi: [], chiavi: new Set(), data: {}, voci: 0, vivi: 0, extra: new Map(), ultimoElenco: null }; lotti.set(lotto, l); }
        if (cartella) l.cartella = cartella;
        return l;
    };
    // ITALIANO: `aperteImpronta` (vedi confermaImport) = le foto della stessa cartella gia' aperte in un ALTRO
    //   lotto quando questo e' entrato (per esempio a.png caricata prima da sola): contano nella sua
    //   impronta, che cosi' e' quella della cartella intera come la trovera' una riapertura normale. Prima
    //   l'impronta contava solo le foto del lotto, e dopo un crash le sue modifiche non tornavano. Un nome
    //   conta solo finche' quella foto e' in memoria in un altro lotto (aperta, nel cestino o chiusa).
    // ENGLISH: `aperteImpronta` (see confermaImport) = the photos of the same folder already open in ANOTHER
    //   batch when this one came in (for example a.png loaded alone first): they count in its fingerprint,
    //   which so is the whole folder's as a normal reopening will find it. The fingerprint used to count
    //   only the batch's photos, and after a crash its edits did not come back. A name counts only while
    //   that photo is in memory in another batch (open, trashed or closed).
    // ITALIANO: le foto si riconoscono dall'id e dalla chiave in questa cartella (`aperteImpronta`), non dal
    //   solo nome: con 0001.png in 10_face e in 20_body i due nomi uguali di 10_face venivano scartati
    //   (l'impronta diventava "ds|2|..." invece di "ds|4|...") e dopo un crash non tornava niente.
    // ENGLISH: the photos are recognised by id and by their key in this folder (`aperteImpronta`), not by
    //   name alone: with 0001.png in 10_face and in 20_body the two same names of 10_face were dropped
    //   (the fingerprint became "ds|2|..." instead of "ds|4|...") and after a crash nothing came back.
    const lottiDelNome = new Map<string, Set<string>>();
    const lottoDellId = new Map<string, string>();
    const segna = (nome: string, lotto: string, foto: any, id: string) => {
        let s = lottiDelNome.get(nome);
        if (!s) { s = new Set(); lottiDelNome.set(nome, s); }
        s.add(lotto);
        if (id && !lottoDellId.has(id)) lottoDellId.set(id, lotto);
        if (foto && Array.isArray(foto.aperteImpronta)) {
            const l = lotti.get(lotto);
            // ITALIANO: tutte le foto di un import portano lo STESSO elenco: ripassarlo subito riscrive le stesse
            //   voci, quindi si salta. Prima si ripercorreva per ogni foto: con 2000 foto aperte e altre 2000 nuove
            //   la finestra si bloccava per secondi a ogni copia. Si ricorda solo l'ultimo: con elenchi diversi
            //   nello stesso lotto (A, B, A) continua a valere l'ultimo incontrato.
            // ENGLISH: all the photos of an import carry THE SAME list: going through it again right away writes
            //   the same entries, so it is skipped. It used to be gone through for every photo: with 2000 photos
            //   open and 2000 new ones the window froze for seconds at every copy. Only the last one is
            //   remembered: with different lists in the same batch (A, B, A) the last one met still holds.
            if (!l || l.ultimoElenco === foto.aperteImpronta) return;
            l.ultimoElenco = foto.aperteImpronta;
            for (const v of foto.aperteImpronta) {
                if (!v || typeof v.nome !== 'string' || !v.nome || typeof v.chiave !== 'string') continue;
                const id = typeof v.id === 'string' ? v.id : '';
                l.extra.set(id ? 'id' + BACKUP_KEY_SEP + id : 'chiave' + BACKUP_KEY_SEP + v.chiave, { id, nome: v.nome, chiave: v.chiave });
            }
        }
    };
    const fotoDellId = new Map<string, any>();
    const sospesaDi = (img: any): VoceBackup | null => {
        const v = img && img.voceSospesa;
        if (!v || !voceInSospeso(v, img, triggers) || (v.da && lottiSessione !== null && lottiSessione.has(v.da))) return null;
        return img.isTrashed ? v : { ...v, tags: ripresiSuFotoAperta(v, img, triggers) || v.tags };
    };
    // ITALIANO: quelle delle foto chiuse con la X (la X non le nomina), per id.  ENGLISH: those of the photos closed with the X (which does not mention them), by id.
    const sospeseChiuse = new Map<string, VoceBackup>();
    // ITALIANO: le modifiche recuperate dal backup (`origineCopia`) che la foto non ha piu' da salvare: salvate,
    //           tolte a mano, o perse chiudendo la foto con la X. Finche' sono da salvare restano in ogni
    //           sorgente, per un altro crollo.
    // ENGLISH: the edits recovered from the backup (`origineCopia`) the photo no longer has to save: saved,
    //          removed by hand, or lost by closing the photo with the X. While still to save they stay in every
    //          source, for another crash.
    const finite = new Set<string>();
    // ITALIANO: quelle ancora da salvare, con i tag di adesso: vanno anche nelle sorgenti che restano (vedi sorgentiDaTenere).
    // ENGLISH: those still to save, with the current tags: they go into the sources that stay too (see sorgentiDaTenere).
    const vive = new Map<string, VoceBackup>();
    const presenti = new Set<string>();
    const chiaviPresenti = new Set<string>();
    const fotoDellaChiave = new Map<string, any>();
    for (const img of images) {
        presenti.add(img.id);
        const chiaveNelLotto = String(img.lottoImport || '') + BACKUP_KEY_SEP + (img.backupKey || (BACKUP_KEY_SEP + img.file.name));
        chiaviPresenti.add(chiaveNelLotto);
        fotoDellaChiave.set(chiaveNelLotto, img);
        const l = lottoDi(String(img.lottoImport || ''), String(img.cartellaImport || ''));
        l.nomi.push(img.file.name);
        l.chiavi.add(img.backupKey || (BACKUP_KEY_SEP + img.file.name));
        segna(img.file.name, String(img.lottoImport || ''), img, String(img.id));
        fotoDellId.set(String(img.id), img);
        l.vivi++;
        const sospesa = img.backupKey && !img.backupKey.startsWith(BACKUP_KEY_SEP) ? sospesaDi(img) : null;
        if (sospesa) {
            l.data[img.backupKey] = sospesa; l.voci++;
            if (!img.isTrashed && img.origineCopia) finite.add(String(img.origineCopia));
            continue;
        }
        if (img.isTrashed) continue;
        if (!fotoDaSalvare(img, triggers)) { if (img.origineCopia) finite.add(String(img.origineCopia)); continue; }
        // ITALIANO: chiave cartella+nome assegnata all'import (vedi makeBackupKeyer): due foto
        //           omonime in sottocartelle diverse restano separate.
        // ENGLISH: folder+name key assigned at import (see makeBackupKeyer): two same-named photos
        //          in different subfolders stay separate.
        // ITALIANO: una chiave senza cartella (solo il nome: nel browser, dove il percorso non si
        //           conosce) non entra: due serie con gli stessi nomi e senza tag avrebbero la stessa
        //           impronta, le stesse chiavi e la stessa `base`, e le modifiche dell'una finirebbero
        //           sull'altra.
        // ENGLISH: a key with no folder (the name alone: in the browser, where the path is unknown)
        //          stays out: two untagged sets with the same names would have the same fingerprint,
        //          the same keys and the same `base`, and one's edits would land on the other.
        const chiave = img.backupKey || (BACKUP_KEY_SEP + img.file.name);
        if (chiave.startsWith(BACKUP_KEY_SEP)) continue;
        l.data[chiave] = { tags: img.tags, base: baseDellaFoto(img), ...(img.origineCopia ? { da: String(img.origineCopia) } : {}) };
        if (img.origineCopia) vive.set(String(img.origineCopia), l.data[chiave]);
        l.voci++;
    }
    // ITALIANO: `soloChiuse` = le chiavi (con il lotto) che nel lotto ci sono solo come foto chiuse con la X: contano
    //           nell'impronta, ma la loro voce in una sorgente vecchia non l'ha ripresa ne' scartata nessuno (vedi sotto).
    // ENGLISH: `soloChiuse` = the keys (with the batch) that are in the batch only as photos closed with the X: they count
    //          in the fingerprint, but nobody took back or discarded their entry in an old source (see below).
    const soloChiuse = new Set<string>();
    // ITALIANO: una foto chiusa e poi riportata con Ctrl+Z e' di nuovo in `images`: si conta una volta.
    // ENGLISH: a photo closed and then brought back with Ctrl+Z is in `images` again: counted once.
    // ITALIANO: lo stesso per una foto chiusa e poi ripresa riaprendo la sua cartella: la copia
    //           riaperta ha un id nuovo ma la stessa chiave (cartella + nome) nello stesso lotto, che
    //           l'import riusa. Prima contava due volte: l'impronta diventava "img|4|..." per una
    //           cartella di 3 foto, e dopo un crash nessuna modifica non salvata di quella cartella
    //           tornava.
    // ENGLISH: the same for a photo closed and then taken back by reopening its folder: the reopened
    //          copy has a new id but the same key (folder + name) in the same batch, which the import
    //          reuses. It used to count twice: the fingerprint became "img|4|..." for a folder of 3
    //          photos, and after a crash no unsaved edit of that folder came back.
    for (const c of chiuse) {
        if (presenti.has(c.id)) continue;
        const fotoChiusa: any = c.foto;
        // ITALIANO: la X ha detto che le modifiche non salvate andavano perse: quella recuperata esce anche dalle altre
        //           sorgenti (la sottocartella o la madre). Prima restava li' e tornava in un'altra sessione.
        // ENGLISH: the X said the unsaved edits would be lost: the recovered one leaves the other sources too (the
        //          subfolder or the parent). It used to stay there and come back in another session.
        if (fotoChiusa && fotoChiusa.origineCopia && !vive.has(String(fotoChiusa.origineCopia))) finite.add(String(fotoChiusa.origineCopia));
        const chiaveChiusa = (fotoChiusa && typeof fotoChiusa.backupKey === 'string' && fotoChiusa.backupKey) || (BACKUP_KEY_SEP + c.name);
        const chiaveCompleta = String(c.lotto || '') + BACKUP_KEY_SEP + chiaveChiusa;
        if (chiaviPresenti.has(chiaveCompleta)) {
            // ITALIANO: le foto di una cartella madre aperta prima ricordano questa foto con l'id VECCHIO
            //           (`aperteImpronta`): lo si collega al suo lotto e alla copia ripresa. Prima l'impronta della
            //           madre contava una foto in meno, e dopo un crash le sue modifiche non tornavano. Solo per
            //           le chiavi con la cartella (vedi sotto).
            // ENGLISH: the photos of a parent folder opened earlier remember this photo with its OLD id
            //          (`aperteImpronta`): it is linked to its batch and to the copy taken back. The parent's
            //          fingerprint used to count one photo less, and after a crash its edits did not come back.
            //          Only for keys with the folder (see below).
            if (!chiaveChiusa.startsWith(BACKUP_KEY_SEP)) {
                lottoDellId.set(String(c.id), String(c.lotto || ''));
                const ripresa = fotoDellaChiave.get(chiaveCompleta);
                if (ripresa) fotoDellId.set(String(c.id), ripresa);
            }
            continue;
        }
        const lc = lottoDi(String(c.lotto || ''), String(c.cartella || ''));
        lc.nomi.push(c.name);
        lc.chiavi.add(chiaveChiusa);
        const sospesa = chiaveChiusa.startsWith(BACKUP_KEY_SEP) ? null : sospesaDi(fotoChiusa);
        if (sospesa) { lc.data[chiaveChiusa] = sospesa; lc.voci++; sospeseChiuse.set(String(c.id), sospesa); }
        soloChiuse.add(chiaveCompleta);
        segna(c.name, String(c.lotto || ''), fotoChiusa, String(c.id));
        // ITALIANO: una foto chiusa, ripresa riaprendo la cartella e chiusa di nuovo lascia fra le
        //           chiuse due voci (id vecchio e id nuovo) con lo stesso lotto e la stessa chiave: e'
        //           lo stesso file e si conta una volta. Solo per le chiavi con la cartella: senza
        //           (nel browser) due foto omonime di sottocartelle diverse avrebbero la stessa chiave.
        // ENGLISH: a photo closed, taken back by reopening the folder and closed again leaves two
        //          closed entries (old id and new id) with the same batch and key: it is the same file
        //          and counts once. Only for keys with the folder: without it (in the browser) two
        //          same-named photos of different subfolders would share the key.
        if (!chiaveChiusa.startsWith(BACKUP_KEY_SEP)) chiaviPresenti.add(chiaveCompleta);
    }
    // ITALIANO: le cartelle (la parte della chiave prima del nome) delle foto in memoria, aperte o chiuse:
    //           vedi sorgentiDaTenere. Si toglie prima il lotto davanti alla chiave.
    // ENGLISH: the folders (the key part before the name) of the photos in memory, open or closed: see
    //          sorgentiDaTenere. The batch in front of the key is removed first.
    const cartelleInMemoria = new Set<string>([...chiaviPresenti].map(k => cartellaDellaChiave(k.slice(k.indexOf(BACKUP_KEY_SEP) + 1))));
    const aperte = new Set<string>();
    const conFirma: { firma: string; lotto: string; data: Record<string, VoceBackup>; voci: number; vivi: number; chiavi: Set<string>; forme: Set<string> }[] = [];
    for (const [lotto, l] of lotti) {
        // ITALIANO: una foto gia' aperta altrove conta finche' quella foto (per id) e' in memoria in un altro
        //   lotto, e non se il lotto ha gia' lo STESSO file (la stessa chiave in questa cartella): una foto
        //   sciolta chiusa con la X e ripresa riaprendo la cartella conta una volta. Senza id (foto ancora
        //   in arrivo) vale la regola di prima, per nome.
        // ENGLISH: a photo already open elsewhere counts while that photo (by id) is in memory in another
        //   batch, and not when the batch already holds the SAME file (the same key in this folder): a loose
        //   photo closed with the X and taken back by reopening the folder counts once. With no id (a photo
        //   still on its way in) the earlier rule by name applies.
        const propri = l.extra.size > 0 ? new Set(l.nomi) : null;
        const chiaviAltrove = new Set<string>();
        const altrove = propri ? [...l.extra.values()].filter(v => {
            if (l.chiavi.has(v.chiave)) return false;
            if (v.id) { const suo = lottoDellId.get(v.id); return suo !== undefined && suo !== lotto; }
            return !propri.has(v.nome) && [...(lottiDelNome.get(v.nome) || [])].some(x => x !== lotto);
        // ITALIANO: una foto chiusa e ripresa puo' esserci due volte (id vecchio e id nuovo) con la stessa
        //   chiave: conta una volta. Dopo il filtro, che toglie gli id non piu' in memoria; le chiavi senza
        //   cartella (nel browser) possono essere di due foto omonime, e restano.
        // ENGLISH: a photo closed and taken back can be there twice (old id and new id) with the same key: it
        //   counts once. After the filter, which removes the ids no longer in memory; keys with no folder (in
        //   the browser) can belong to two same-named photos, and stay.
        }).filter(v => {
            if (v.chiave.startsWith(BACKUP_KEY_SEP)) return true;
            if (chiaviAltrove.has(v.chiave)) return false;
            chiaviAltrove.add(v.chiave);
            return true;
        }) : [];
        // ITALIANO: la modifica non salvata di una foto aperta altrove entra ANCHE in questo lotto, con la
        //   chiave che ha in questa cartella: una riapertura normale della cartella intera la trova. Prima
        //   restava solo nella sorgente del suo lotto (la sottocartella o le foto sciolte), che la
        //   riapertura della cartella madre non vede. Resta anche li': riaprendo quella da sola torna.
        // ENGLISH: the unsaved edit of a photo open elsewhere goes into this batch TOO, with the key it has
        //   in this folder: a normal reopening of the whole folder finds it. It used to stay only in its own
        //   batch's source (the subfolder or the loose photos), which reopening the parent folder does not
        //   see. It stays there too: reopening that one alone brings it back.
        for (const v of altrove) {
            const img = v.id ? fotoDellId.get(v.id) : undefined;
            const sospesa = v.chiave.startsWith(BACKUP_KEY_SEP) ? null : img ? sospesaDi(img) : sospeseChiuse.get(v.id);
            if (sospesa) { l.data[v.chiave] = sospesa; l.voci++; continue; }
            if (!img || img.isTrashed || v.chiave.startsWith(BACKUP_KEY_SEP) || !fotoDaSalvare(img, triggers)) continue;
            const suo = String(img.lottoImport || '');
            const da = img.origineCopia ? String(img.origineCopia) : suo && img.backupKey ? suo + BACKUP_KEY_SEP + img.backupKey : '';
            l.data[v.chiave] = { tags: img.tags, base: baseDellaFoto(img), ...(da ? { da } : {}) };
            l.voci++;
        }
        const firma = folderSignature(l.cartella, [...l.nomi, ...altrove.map(v => v.nome)]);
        aperte.add(firma);
        const chiavi = new Set([...l.chiavi, ...altrove.map(v => v.chiave)]);
        // ITALIANO: `forme` = le chiavi con cui la riapertura cerca le sue foto: anche quella col solo nome della
        //           sottocartella (vedi chiaveFogliaOf in App.tsx).
        // ENGLISH: `forme` = the keys the reopening looks its photos up with: the one with the subfolder's name
        //          alone too (see chiaveFogliaOf in App.tsx).
        const forme = new Set([...chiavi, ...[...chiavi].map(k => k.slice(cartellaDellaChiave(k).lastIndexOf('/') + 1))]);
        conFirma.push({ firma, lotto, data: l.data, voci: l.voci, vivi: l.vivi, chiavi, forme });
    }
    // ITALIANO: anche le cartelle che le foto gia' aperte altrove hanno in questi lotti (10_b aperta da sola e poi
    //   ds: «ds/10_b»). Senza, dopo un crash la sorgente vecchia di ds con le sole foto di 10_b restava accanto a
    //   quella nuova con la stessa impronta, e al crash dopo, con due sorgenti uguali, non tornava niente.
    // ENGLISH: the folders the photos already open elsewhere have in these batches too (10_b opened alone and then
    //   ds: "ds/10_b"). Without them, after a crash ds's old source with 10_b's photos only stayed beside the new
    //   one with the same fingerprint, and at the next crash, with two equal sources, nothing came back.
    for (const l of conFirma) for (const k of l.chiavi) cartelleInMemoria.add(cartellaDellaChiave(k));
    const gemelli = (a: { chiavi: Set<string>; forme: Set<string> }, b: { chiavi: Set<string>; forme: Set<string> }) =>
        [...a.chiavi].some(k => b.forme.has(k)) || [...b.chiavi].some(k => a.forme.has(k));
    const sources: SorgenteBackup[] = conFirma
        .filter(l => l.voci > 0 && l.vivi > 0 && !conFirma.some(x => x !== l && x.vivi > 0 && x.firma === l.firma && gemelli(x, l)))
        .map(l => ({ signature: l.firma, data: l.data, visto: ora, ...(l.lotto ? { lotto: l.lotto } : {}) }));
    // ITALIANO: senza le foto chiuse con la X: con 1-2-3 nella copia e la 2 modificata, 1-2 aperte, la X sulla 2 e poi 1-3,
    //   l'impronta tornava quella di 1-2-3 e la modifica della 2, mai annunciata, spariva. Se era stata ripresa o scartata
    //   esce lo stesso (`finite`, `lottiSessione`).
    // ENGLISH: without the photos closed with the X: with 1-2-3 in the backup and 2 edited, 1-2 open, the X on 2 and then
    //   1-3, the fingerprint became 1-2-3's again and the edit of 2, never announced, vanished. When it had been taken back
    //   or discarded it leaves all the same (`finite`, `lottiSessione`).
    const conFirmaAperte = conFirma.map(l => ({ firma: l.firma, forme: new Set([...l.forme].filter(k => !soloChiuse.has(l.lotto + BACKUP_KEY_SEP + k))) }));
    sources.unshift(...sorgentiDaTenere(precedente, aperte, new Set([...lotti.keys()].filter(Boolean)), ora, new Set([...(lottiSessione || []), ...finite]), cartelleInMemoria, vive, conFirmaAperte));
    return sources.length > 0 ? { folder: cartellaCorrente, sources } : null;
};

// ITALIANO: le sorgenti del backup salvato che appartengono a cartelle non aperte in memoria (vedi
//   il punto 4 qui sopra). Si tengono solo le voci scritte da questa versione (con `base`, che
//   alla riapertura protegge da un .txt cambiato nel frattempo); il formato precedente, a impronta
//   unica, non si porta avanti, come gia' prima. Cade anche una sorgente scritta da un import
//   ancora in memoria (`lotto`): ora la scrivono le sue foto (per esempio una cartella la cui
//   impronta e' cambiata perche' si e' svuotato il cestino). Prima cadeva ogni voce la cui CHIAVE
//   era di una foto in memoria: con "Carica cartella" la chiave e' solo nome della cartella + nome
//   del file, e due cartelle chiamate "img" con i soliti 0001.png... si cancellavano a vicenda le
//   modifiche da recuperare. Cade anche una sorgente scaduta (DURATA_SORGENTE_MS); una senza
//   `visto` (scritta prima di questa regola) comincia a contare da adesso.
// ENGLISH: the stored backup's sources that belong to folders not open in memory (see point 4
//   above). Only entries written by this version are kept (with `base`, which on reopening guards
//   against a .txt changed meanwhile); the previous single-fingerprint format is not carried
//   forward, as before. A source written by an import still in memory (`lotto`) is dropped too: its
//   photos write it now (for example a folder whose fingerprint changed because the trash was
//   emptied). Every entry whose KEY belonged to a photo in memory used to be dropped: with "Load
//   folder" the key is only the folder name + the file name, and two folders called "img" with the
//   usual 0001.png... deleted each other's edits to recover. An expired source is dropped too
//   (DURATA_SORGENTE_MS); one with no `visto` (written before this rule) starts counting now.
// ITALIANO: cade anche una sorgente scritta da un import di QUESTA sessione (`lottiSessione`) che in
//   memoria non c'e' piu': le sue foto le ha tolte l'utente (Ctrl+Z oltre l'import), non un crash.
//   Prima restava, e alla riapertura della cartella tornavano come "recuperate" le modifiche
//   annullate, o la trigger di allora come tag di ogni foto. Le sorgenti di sessioni precedenti (il
//   recupero dopo un crash) non sono fra questi lotti e restano.
// ENGLISH: a source written by an import of THIS session (`lottiSessione`) that is no longer in
//   memory is dropped too: its photos were removed by the user (Ctrl+Z past the import), not by a
//   crash. It used to stay, and on reopening the folder the undone edits came back as "recovered",
//   or that time's trigger as a tag on every photo. The sources of earlier sessions (the recovery
//   after a crash) are not among these batches and stay.
// ITALIANO: una sorgente con l'impronta di una cartella aperta cade solo se almeno una sua chiave e'
//   della cartella di una foto in memoria (`cartelleInMemoria`). Foto sciolte con gli stessi nomi
//   (1.png...3.png) prese da un'altra cartella hanno la stessa impronta ma chiavi col loro percorso:
//   prima, aprirle cancellava in silenzio le modifiche da recuperare della cartella vera. Due cartelle
//   "img" aperte con "Carica cartella" hanno chiavi relative uguali e restano come prima. null = come
//   prima (cade per impronta).
// ENGLISH: a source with the fingerprint of an open folder is dropped only when at least one of its
//   keys is in the folder of a photo in memory (`cartelleInMemoria`). Loose photos with the same names
//   (1.png...3.png) taken from another folder share the fingerprint but have keys with their own path:
//   opening them used to silently delete the real folder's edits to recover. Two "img" folders opened
//   with "Load folder" have the same relative keys and stay as before. null = as before (dropped by
//   fingerprint).
// ITALIANO: `vive` = le modifiche recuperate in questa sessione e ancora da salvare, con i tag di adesso (per `da`):
//   la sorgente che resta prende quei tag. Prima teneva la versione del primo crollo: aprendo ds dopo aver
//   recuperato e cambiato ancora da 10_a, dopo un altro crollo tornava la vecchia senza avviso, e scartandola
//   spariva anche la nuova. Se la versione cambia si rinnova `visto`: il riepilogo ne mostra la data, e chi
//   scarta sa di quale parla.
// ENGLISH: `vive` = the edits recovered in this session and still to save, with the current tags (by `da`): the
//   source that stays takes those tags. It used to keep the first crash's version: opening ds after recovering
//   and changing again from 10_a, after another crash the old one came back without a word, and discarding it
//   removed the new one too. When the version changes `visto` is renewed: the summary shows its date, and
//   whoever discards knows which one it is about.
// ITALIANO: `conFirma` = i lotti in memoria con la loro impronta e le chiavi delle loro
//   foto aperte (`forme`). Per le foto sciolte (impronta senza cartella, comincia con «|») la chiave porta il percorso vero, quindi
//   si sa quali foto della sorgente sono aperte: escono solo le loro voci. 1-3-4 e 1-2-4 hanno la stessa impronta: prima,
//   dopo un crollo di 1-3-4, aprire 1-2-4 toglieva anche la modifica della 3, mai aperta, senza dirlo. Con «Carica
//   cartella» la chiave e' relativa e non lo dice: la sorgente cade intera, come prima.
// ENGLISH: `conFirma` = the batches in memory with their fingerprint and their open photos' keys (`forme`). For loose photos (a
//   fingerprint with no folder, starting with "|") the key carries the real path, so it is known which of the source's
//   photos are open: only their entries leave. 1-3-4 and 1-2-4 share the fingerprint: after a crash of 1-3-4, opening
//   1-2-4 used to remove the edit of 3 too, never opened, without saying so. With "Load folder" the key is relative and
//   does not tell: the source is dropped whole, as before.
const cartellaDellaChiave = (chiave: string): string => {
    const i = chiave.lastIndexOf(BACKUP_KEY_SEP);
    return i < 0 ? '' : chiave.slice(0, i);
};
// ITALIANO: la modifica di una voce, com'e' scritta in `da` ('' per una sorgente senza lotto, scritta prima).
// ENGLISH: an entry's edit, as written in `da` ('' for a source with no batch, written earlier).
const origineDellaVoce = (s: any, chiave: string, v: any): string =>
    (v && typeof v.da === 'string' && v.da) || (typeof s.lotto === 'string' && s.lotto ? s.lotto + BACKUP_KEY_SEP + chiave : '');
const sorgentiDaTenere = (precedente: string | null, aperte: Set<string>, lottiAperti: Set<string>, ora: number, lottiSessione: Set<string> | null = null, cartelleInMemoria: Set<string> | null = null, vive: Map<string, VoceBackup> | null = null, conFirma: { firma: string; forme: Set<string> }[] = []): SorgenteBackup[] => {
    if (!precedente) return [];
    let parsed: any = null;
    try { parsed = JSON.parse(precedente); } catch (_) { return []; }
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.sources)) return [];
    const tenute: SorgenteBackup[] = [];
    for (const s of parsed.sources) {
        if (!s || typeof s.signature !== 'string' || !s.data || typeof s.data !== 'object') continue;
        const giaAperta = aperte.has(s.signature) && (cartelleInMemoria === null || Object.keys(s.data).some(k => cartelleInMemoria.has(cartellaDellaChiave(k))));
        if (giaAperta && !s.signature.startsWith('|')) continue;
        const lottiUguali = giaAperta ? conFirma.filter(l => l.firma === s.signature) : [];
        if (typeof s.lotto === 'string' && (lottiAperti.has(s.lotto) || (lottiSessione !== null && lottiSessione.has(s.lotto)))) continue;
        if (scaduta(s, ora)) continue;
        const data: Record<string, VoceBackup> = {};
        let visto = typeof s.visto === 'number' ? s.visto : ora;
        for (const [chiave, v] of Object.entries(s.data as Record<string, any>)) {
            if (chiave.startsWith(BACKUP_KEY_SEP) || lottiUguali.some(l => l.forme.has(chiave))) continue;
            // ITALIANO: la stessa modifica, gia' scartata o salvata altrove (vedi `da` in VoceBackup).
            // ENGLISH: the same edit, already discarded or saved elsewhere (see `da` in VoceBackup).
            const origine = origineDellaVoce(s, chiave, v);
            if (lottiSessione !== null && (lottiSessione.has(origine) || lottiSessione.has(s.lotto + BACKUP_KEY_SEP + BACKUP_KEY_SEP + chiave))) continue;
            const viva = vive && v && Array.isArray(v.tags) ? vive.get(origine) : undefined;
            if (viva) {
                data[chiave] = viva;
                if (JSON.stringify(viva.tags) !== JSON.stringify(v.tags)) visto = ora;
            } else if (v && Array.isArray(v.tags) && typeof v.base === 'string') data[chiave] = { tags: v.tags, base: v.base, ...(typeof v.da === 'string' && v.da ? { da: v.da } : {}) };
        }
        if (Object.keys(data).length > 0) {
            tenute.push({ signature: s.signature, data, visto, ...(typeof s.lotto === 'string' && s.lotto ? { lotto: s.lotto } : {}) });
        }
    }
    return tenute;
};

// ITALIANO: le sorgenti da cui un import con questa impronta riprende le sue voci: di norma una; con piu' d'una niente
//   ([]), perche' non si sa quale vale. Per le foto sciolte (impronta che comincia con «|») se ne possono avere due (1-3-4
//   crollata, poi 1-2-4 crollata anche lei, vedi sorgentiDaTenere): valgono tutte se nessuna foto e' in due di loro. Quella
//   di un lotto ancora in memoria (`lottiInMemoria`) e' la copia viva di questa sessione e non conta.
// ENGLISH: the sources an import with this fingerprint takes its entries back from: normally one; with more than one
//   nothing ([]), since it is unknown which one holds. For loose photos (a fingerprint starting with "|") there can be two
//   (1-3-4 crashed, then 1-2-4 crashed too, see sorgentiDaTenere): they all count when no photo is in two of them. The
//   one of a batch still in memory (`lottiInMemoria`) is this session's live backup and does not count.
const sorgentiDellImport = (sources: any[], importSignature: string, chiaviImport: Iterable<string> | null, lottiInMemoria: Set<string> | null): any[] => {
    // ITALIANO: una sorgente scaduta (vedi DURATA_SORGENTE_MS) non si applica, anche se il backup
    //           non e' stato riscritto da allora.
    // ENGLISH: an expired source (see DURATA_SORGENTE_MS) is not applied, even if the backup has
    //          not been rewritten since.
    const ora = Date.now();
    const mie = chiaviImport ? new Set(chiaviImport) : null;
    const uguali = sources.filter((s: any) => s && typeof s.signature === 'string' && s.signature === importSignature && s.data && typeof s.data === 'object'
        && !scaduta(s, ora) && (mie === null || Object.keys(s.data).some(k => mie.has(k))));
    if (uguali.length < 2) return uguali;
    if (!importSignature.startsWith('|')) return [];
    const vecchie = uguali.filter((s: any) => !(lottiInMemoria && typeof s.lotto === 'string' && lottiInMemoria.has(s.lotto)));
    const chiavi = vecchie.flatMap((s: any) => Object.keys(s.data));
    return new Set(chiavi).size === chiavi.length ? vecchie : [];
};

// ITALIANO: Le voci del backup che appartengono alla cartella che si sta importando, o null.
//   Si applica SOLO se l'IMPRONTA coincide: col solo nome della cartella, siccome i dataset LoRA
//   si chiamano quasi tutti uguale ("dataset", "img"), i tag di un progetto potevano essere
//   ripristinati su un altro e poi scritti su disco. Legge anche il formato della versione
//   precedente (una sola impronta, `signature` + `data`); i backup ancora piu' vecchi, senza
//   impronta, non si applicano, che e' il lato sicuro. Un import senza cartella ("Carica
//   immagini", trascinamento) ha il nome vuoto nell'impronta: combacia solo con un altro import
//   senza cartella delle stesse foto, mai con una cartella scelta, e viceversa.
// ENGLISH: The backup entries belonging to the folder being imported, or null.
//   Applied ONLY when the FINGERPRINT matches: with the folder name alone, since LoRA datasets are
//   nearly all named the same ("dataset", "img"), one project's tags could be restored onto another
//   and then written to disk. It also reads the previous version's format (a single fingerprint,
//   `signature` + `data`); even older backups, with no fingerprint, are not applied, which is the
//   safe side. An import with no folder ("Load images", drag and drop) has an empty name in its
//   fingerprint: it only matches another folder-less import of the same photos, never a picked
//   folder, and the other way round.
// ITALIANO: `chiaviImport` = le chiavi di backup delle foto che si importano (cartella + nome, e le forme
//   delle versioni precedenti): conta solo una sorgente che ne ha almeno una. Due serie di foto sciolte
//   con gli stessi nomi hanno la stessa impronta: senza le chiavi il riepilogo annunciava un recupero
//   che non avveniva, e due sorgenti uguali nell'impronta non si recuperavano piu'. null = come prima.
// ENGLISH: `chiaviImport` = the backup keys of the photos being imported (folder + name, and the earlier
//   versions' forms): only a source holding at least one of them counts. Two loose sets with the same
//   names share the fingerprint: without the keys the summary announced a recovery that did not happen,
//   and two sources with the same fingerprint could no longer be recovered. null = as before.
// ITALIANO: `lotto` = l'import che ha scritto la sorgente, se lo dice (vedi SorgenteBackup): se e' ancora in
//   memoria la sorgente e' il backup vivo di questa sessione, non qualcosa da recuperare (vedi confermaImport).
// ENGLISH: `lotto` = the import that wrote the source, when it says so (see SorgenteBackup): when it is still in
//   memory the source is this session's live backup, not something to recover (see confermaImport).
// ITALIANO: `lotti` = tutti i lotti, quando le voci vengono da piu' sorgenti (vedi sorgentiDellImport, anche per
//   `lottiInMemoria`); allora `visto` e' il piu' recente.
// ENGLISH: `lotti` = all the batches, when the entries come from several sources (see sorgentiDellImport, for
//   `lottiInMemoria` too); then `visto` is the latest one.
export const backupDellImport = (grezzo: string | null, importFolder: string, importSignature: string, chiaviImport: Iterable<string> | null = null, lottiInMemoria: Set<string> | null = null): { voci: Record<string, any>; ts: number | null; visto?: number; lotto?: string; lotti?: string[] } | null => {
    if (!grezzo) return null;
    let parsed: any = null;
    try { parsed = JSON.parse(grezzo); } catch (_) { return null; }
    if (!parsed || typeof parsed !== 'object') return null;
    const ts = typeof parsed.ts === 'number' ? parsed.ts : null;
    if (Array.isArray(parsed.sources)) {
        const uguali = sorgentiDellImport(parsed.sources, importSignature, chiaviImport, lottiInMemoria);
        if (uguali.length === 0) return null;
        // ITALIANO: le voci con la chiave senza cartella (scritte prima che restassero fuori, vedi
        //           costruisciBackup) non si applicano: potrebbero essere di un'altra serie.
        // ENGLISH: entries with a folder-less key (written before they were left out, see
        //          costruisciBackup) are not applied: they could belong to another set.
        const voci: Record<string, any> = {};
        for (const s of uguali) for (const [chiave, v] of Object.entries(s.data as Record<string, any>)) {
            if (chiave.startsWith(BACKUP_KEY_SEP)) continue;
            // ITALIANO: ogni voce dice quale modifica e' (vedi `da` in VoceBackup): la foto che la riprende la porta con se'.
            // ENGLISH: every entry says which edit it is (see `da` in VoceBackup): the photo taking it back carries it.
            const da = origineDellaVoce(s, chiave, v);
            voci[chiave] = da && v && typeof v === 'object' ? { ...v, da } : v;
        }
        const visti = uguali.map((s: any) => s.visto).filter((x: any) => typeof x === 'number');
        const lotti = uguali.map((s: any) => s.lotto).filter((x: any) => typeof x === 'string' && x);
        return { voci, ts, ...(visti.length > 0 ? { visto: Math.max(...visti) } : {}), ...(lotti.length > 0 ? { lotto: lotti[0] } : {}), ...(lotti.length > 1 ? { lotti } : {}) };
    }
    // ITALIANO: il formato precedente vale solo per una cartella scelta, come allora.
    // ENGLISH: the previous format only applies to a picked folder, as back then.
    const firma = typeof parsed.signature === 'string' ? parsed.signature : '';
    if (importFolder !== '' && firma !== '' && firma === importSignature && parsed.data && typeof parsed.data === 'object') return { voci: parsed.data, ts };
    return null;
};

// ITALIANO: cosa c'e' da recuperare per l'import che sta per partire (quante foto e di quando), o null.
//   Lo usa il riepilogo dell'importazione per chiedere prima di applicare il backup: stessa impronta
//   di processImportData (nome della cartella scelta + nomi delle immagini).
// ENGLISH: what there is to recover for the import about to start (how many photos and from when), or
//   null. The import summary uses it to ask before applying the backup: same fingerprint as
//   processImportData (picked folder's name + image names).
// ITALIANO: `chiaviImport` come in backupDellImport: si contano solo le voci di queste foto.
// ENGLISH: `chiaviImport` as in backupDellImport: only these photos' entries are counted.
// ITALIANO: `lottiInMemoria` = i lotti delle foto in memoria (lottoImport): una sorgente scritta da uno di
//   loro e' il backup VIVO di questa sessione, non qualcosa da recuperare, con la stessa regola di
//   confermaImport. Prima il riepilogo di una cartella riaperta con modifiche non salvate mostrava la
//   casella del recupero e diceva che senza la spunta venivano scartate, ma «Importa» non recuperava e non
//   scartava niente. I lotti sono casuali per sessione: il recupero vero dopo un crash non cambia. null = come prima.
// ENGLISH: `lottiInMemoria` = the batches of the photos in memory (lottoImport): a source written by one of
//   them is THIS session's LIVE backup, not something to recover, with the same rule as confermaImport. The
//   summary of a folder reopened with unsaved edits used to show the recovery box and say that unticked they
//   were discarded, but "Import" recovered and discarded nothing. Batches are random per session: the real
//   recovery after a crash does not change. null = as before.
export const recuperoDellImport = (grezzo: string | null, cartellaScelta: { name?: string } | null, immagini: Array<{ name: string }>, chiaviImport: Iterable<string> | null = null, lottiInMemoria: Set<string> | null = null): { n: number; ts: number | null } | null => {
    try {
        const nome = cartellaScelta && cartellaScelta.name ? String(cartellaScelta.name) : '';
        const mie = chiaviImport ? new Set(chiaviImport) : null;
        const b = backupDellImport(grezzo, nome, folderSignature(nome, immagini.map(f => f.name)), mie, lottiInMemoria);
        if (b && lottiInMemoria && typeof b.lotto === 'string' && lottiInMemoria.has(b.lotto)) return null;
        const n = b ? Object.keys(b.voci).filter(k => mie === null || mie.has(k)).length : 0;
        // ITALIANO: la data della SORGENTE di questa cartella (visto), non quella generale del backup, che
        //           ogni scrittura rinnova (aprire un'altra cartella la faceva diventare "adesso").
        // ENGLISH: the date of THIS folder's SOURCE (visto), not the backup's overall one, which every
        //          write renews (opening another folder made it "now").
        return b && n > 0 ? { n, ts: typeof b.visto === 'number' ? b.visto : b.ts } : null;
    } catch (_) {
        return null;
    }
};

// ITALIANO: il backup senza la sorgente che backupDellImport darebbe per questa impronta e queste chiavi (stesse
//   regole): null = non resta nessuna sorgente (il backup va tolto); lo stesso `grezzo` = niente da togliere.
//   Serve quando le foto della cartella sono TUTTE gia' aperte in altri lotti (vedi confermaImport): non nasce
//   nessun lotto con l'impronta della cartella, quindi la sorgente vecchia resterebbe fino alla scadenza e
//   ogni riapertura la annuncerebbe di nuovo, anche dopo averla recuperata o scartata.
// ENGLISH: the backup without the source backupDellImport would give for this fingerprint and these keys (same
//   rules): null = no source is left (the backup must be removed); the same `grezzo` = nothing to remove.
//   Used when the folder's photos are ALL already open in other batches (see confermaImport): no batch with the
//   folder's fingerprint comes in, so the old source would stay until it expires and every reopening would
//   announce it again, even after it was recovered or discarded.
// ITALIANO: `daTenere` = le chiavi delle voci che restano nella sorgente (le foto della cartella ancora in arrivo
//   da un import in corso: contano come gia' aperte ma non si considerano). Togliendo la sorgente intera le loro
//   modifiche non salvate si perdevano in silenzio; ora la sorgente resta con le sole loro voci, ed esce intera
//   solo se non ne ha nessuna. null = la sorgente intera.
// ENGLISH: `daTenere` = the keys of the entries that stay in the source (the folder's photos still coming in from
//   a running import: they count as already open but are not considered). Removing the whole source silently
//   lost their unsaved edits; now the source stays with their entries only, and leaves whole only when it has
//   none of them. null = the whole source.
// ITALIANO: `lottiInMemoria` come in backupDellImport, che puo' riprendere da piu' sorgenti: escono tutte quelle.
// ENGLISH: `lottiInMemoria` as in backupDellImport, which can take back from several sources: all of those leave.
export const senzaSorgenteDellImport = (grezzo: string | null, importSignature: string, chiaviImport: Iterable<string>, daTenere: Iterable<string> | null = null, lottiInMemoria: Set<string> | null = null): string | null => {
    if (!grezzo) return grezzo;
    let parsed: any = null;
    try { parsed = JSON.parse(grezzo); } catch (_) { return grezzo; }
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.sources)) return grezzo;
    const uguali = sorgentiDellImport(parsed.sources, importSignature, chiaviImport, lottiInMemoria);
    if (uguali.length === 0) return grezzo;
    const tenere = new Set(daTenere || []);
    const restano = parsed.sources.flatMap((s: any) => {
        if (!uguali.includes(s)) return [s];
        const voci = Object.entries(s.data as Record<string, any>).filter(([chiave]) => tenere.has(chiave) && !chiave.startsWith(BACKUP_KEY_SEP));
        return voci.length > 0 ? [{ ...s, data: Object.fromEntries(voci) }] : [];
    });
    return restano.length > 0 ? JSON.stringify({ ...parsed, sources: restano }) : null;
};

// ITALIANO: I tag da rimettere su una foto appena importata, o null = restano quelli del .txt.
//   Una voce scritta da questa versione porta l'impronta dei tag su disco di quel momento (`base`):
//   se il .txt ora e' diverso, e' cambiato dopo il backup e vince lui. Le voci della versione
//   precedente non ce l'hanno (e quel backup conteneva TUTTE le foto, anche quelle senza
//   modifiche): per quelle decide la data del .txt, e se e' stato riscritto dopo il backup (2
//   secondi di tolleranza per i dischi FAT e di rete) vince il .txt.
// ENGLISH: The tags to put back on a freshly imported photo, or null = the .txt's own stay.
//   An entry written by this version carries the fingerprint of the tags on disk at that time
//   (`base`): if the .txt is now different, it changed after the backup and it wins. The previous
//   version's entries lack it (and that backup held ALL photos, unedited ones too): for those the
//   .txt's date decides, and if it was rewritten after the backup (2 seconds of slack for FAT and
//   network drives) the .txt wins.
// ITALIANO: La versione precedente leggeva al massimo 100 caratteri per tag e 200 tag per file, e il
//   suo backup aveva i tag gia' tagliati. Una didascalia piu' lunga tornava tagliata, contata come
//   modifica, e il primo "Salva modifiche" scriveva su disco la frase monca. Per le sue voci un tag
//   di 100 caratteri che e' l'inizio di un tag piu' lungo del .txt si rimette INTERO: se era
//   l'unica differenza la voce non si applica, se c'era una modifica vera torna con la frase intera.
//   Con piu' di 200 tag nel .txt la versione precedente non li vedeva tutti: vince il .txt.
// ENGLISH: The previous version read at most 100 characters per tag and 200 tags per file, and its
//   backup held the tags already cut. A longer caption came back cut, counted as an edit, and the
//   first "Save changes" wrote the truncated sentence to disk. For its entries a 100-character tag
//   that is the start of a longer tag in the .txt is put back WHOLE: if that was the only difference
//   the entry is not applied, if there was a real edit it comes back with the whole sentence. With
//   more than 200 tags in the .txt the previous version did not see them all: the .txt wins.
const VECCHIO_MAX_CARATTERI = 100;
const VECCHIO_MAX_TAG = 200;

// ITALIANO: `txtNonLetto` = il .txt c'e' ma non si e' potuto leggere: originalTags sono le trigger attive adesso, e
//   vale l'impronta di nessun tag (vedi baseDellaFoto). Vale anche quella delle trigger: la scriveva la 2.0.4.
// ENGLISH: `txtNonLetto` = the .txt exists but could not be read: originalTags are the triggers active now, and
//   the fingerprint of no tags counts (see baseDellaFoto). The triggers' one counts too: 2.0.4 wrote it.
export const tagDaRipristinare = (entry: any, orderedTags: string[], originalTags: string[], globalTriggers: string[], sidecarMtime?: number, backupTs?: number | null, txtNonLetto = false): string[] | null => {
    if (!entry || !Array.isArray(entry.tags)) return null;
    const vecchiaVersione = typeof entry.base !== 'string';
    if (!vecchiaVersione) {
        if (entry.base !== improntaTag(originalTags) && !(txtNonLetto && entry.base === improntaTag([]))) return null;
    } else if (typeof backupTs === 'number' && typeof sidecarMtime === 'number' && sidecarMtime > backupTs + 2000) {
        return null;
    } else if (originalTags.length > VECCHIO_MAX_TAG) {
        return null;
    }
    let letti = (entry.tags as unknown[]).filter((x): x is string => typeof x === 'string');
    if (vecchiaVersione) {
        letti = [...new Set(letti.flatMap(x => {
            if (x.length !== VECCHIO_MAX_CARATTERI) return [x];
            const interi = originalTags.filter(d => d.length > VECCHIO_MAX_CARATTERI && d.slice(0, VECCHIO_MAX_CARATTERI) === x);
            return interi.length > 0 ? interi : [x];
        }))];
    }
    const backupTags = letti
        .map(x => x.slice(0, TXT_TAG_MAX_CHARS))
        .slice(0, TXT_MAX_TAGS_PER_FILE);
    // ITALIANO: le trigger attive all'import vanno TUTTE davanti, come sulle foto senza backup
    //           (tagDiImport), una volta sola e con la grafia del riquadro. Prima restavano solo
    //           quelle gia' nel backup: con la trigger scritta prima di riaprire la cartella, le foto
    //           recuperate la perdevano e "Salva" scriveva i loro .txt senza. Il confronto si fa sulla
    //           lista unita: un backup uguale al disco, a parte la trigger, non e' un recupero.
    // ENGLISH: the triggers active at import ALL go first, as on photos with no backup
    //          (tagDiImport), once and with the box's spelling. Only those already in the backup
    //          used to stay: with the trigger typed before reopening the folder, the recovered photos
    //          lost it and "Save" wrote their .txt without it. The comparison uses the merged list: a
    //          backup equal to the disk, apart from the trigger, is not a recovery.
    const unite = uniqueTagsIgnoringCase([...globalTriggers, ...backupTags], globalTriggers);
    const differs = JSON.stringify([...unite].sort()) !== JSON.stringify([...orderedTags].sort());
    // ITALIANO: una lista vuota non si applica solo nelle voci della versione precedente, dove voleva
    //           dire "foto senza tag" (quel backup aveva TUTTE le foto). In questa versione il backup
    //           ha solo le foto con modifiche: la lista vuota e' una foto a cui l'utente ha tolto tutti
    //           i tag, e torna come le altre. Prima tornava coi vecchi tag senza una parola.
    // ENGLISH: an empty list is not applied only in the previous version's entries, where it meant
    //          "untagged photo" (that backup held EVERY photo). In this version the backup holds only
    //          the edited photos: an empty list is a photo the user removed every tag from, and it
    //          comes back like the others. It used to come back with its old tags without a word.
    if (!differs || (vecchiaVersione && backupTags.length === 0)) return null;
    return unite;
};

// ITALIANO: tagDaRipristinare ha detto null: la modifica della voce e' comunque gia' a schermo, portata dalle
//   trigger attive, e non e' nel .txt? Dopo un crash si riscrive la trigger nel riquadro e poi si riapre la
//   cartella: le foto hanno gia' i tag del backup e restano da salvare, quindi contano come recuperate. Prima
//   l'avviso le diceva «come nel loro file di tag, che contiene gia' quelle modifiche», e chi si fidava non
//   salvava. Vale se la voce ha un tag che il .txt non ha, o gli stessi tag con la trigger portata davanti.
//   No se il .txt e' cambiato dopo il backup, o se la modifica era aver TOLTO la trigger (il riquadro la rimette).
//   La lista dell'import vuota passata a tagDaRipristinare da' i tag della voce valida, con le sue regole.
// ENGLISH: tagDaRipristinare said null: is the entry's edit on screen all the same, brought by the active
//   triggers, and not in the .txt? After a crash the trigger is typed in the box again and then the folder is
//   reopened: the photos already have the backup's tags and are still to be saved, so they count as recovered.
//   The notice used to call them "as in their tag file, which already holds those changes", and whoever trusted
//   it did not save. True when the entry has a tag the .txt lacks, or the same tags with the trigger moved to the
//   front. Not when the .txt changed after the backup, or the edit was having REMOVED the trigger (the box puts
//   it back). The empty import list handed to tagDaRipristinare gives the valid entry's tags, with its rules.
export const recuperataConLeTrigger = (entry: any, orderedTags: string[], originalTags: string[], globalTriggers: string[], sidecarMtime?: number, backupTs?: number | null, txtNonLetto = false): boolean => {
    const disco = tagDiImport([], originalTags).tags;
    if (JSON.stringify(orderedTags) === JSON.stringify(disco)) return false;
    const voce = tagDaRipristinare(entry, [], originalTags, [], sidecarMtime, backupTs, txtNonLetto);
    if (!voce) return false;
    if (voce.some(x => !disco.includes(x))) return true;
    const unite = tagDaRipristinare(entry, [], originalTags, globalTriggers, sidecarMtime, backupTs, txtNonLetto);
    return voce.length === disco.length && JSON.stringify(voce) !== JSON.stringify(disco) && JSON.stringify(unite) === JSON.stringify(orderedTags);
};

// ITALIANO: I tag da rimettere su una foto GIA' APERTA in un altro lotto quando si apre la cartella che la
//   contiene (vedi aperteImpronta in App.tsx), o null = la foto resta com'e'. La voce torna solo se la foto
//   non e' nel cestino, il suo .txt e' stato letto (niente baseTxtNonLetto), non ha modifiche sue (i suoi tag
//   sono quelli del .txt piu' le trigger) e tagDaRipristinare la accetta. Una sola regola per il conteggio
//   del riepilogo (confermaImport) e per il ripristino (processImportData): prima il riepilogo contava
//   anche le voci di foto gia' recuperate, e annunciava piu' foto di quelle che poi tornavano.
// ENGLISH: The tags to put back on a photo ALREADY OPEN in another batch when the folder holding it is
//   opened (see aperteImpronta in App.tsx), or null = the photo stays as it is. The entry comes back only
//   when the photo is not in the trash, its .txt was read (no baseTxtNonLetto), it has no edits of its own
//   (its tags are the .txt's plus the triggers) and tagDaRipristinare accepts it. One rule for the summary's
//   count (confermaImport) and for the restore (processImportData): the summary used to count the entries
//   of photos already recovered too, and announced more photos than came back.
export const ripresiSuFotoAperta = (entry: any, img: { tags: string[]; originalTags?: string[]; isTrashed?: boolean; baseTxtNonLetto?: unknown } | null | undefined, triggerAttive: string[]): string[] | null => {
    if (!img || img.isTrashed || img.baseTxtNonLetto || !Array.isArray(img.tags)) return null;
    const dalTxt = img.originalTags || [];
    const comeDalTxt = tagDiImport(triggerAttive, dalTxt).tags;
    if (JSON.stringify([...img.tags].sort()) !== JSON.stringify([...comeDalTxt].sort())) return null;
    return tagDaRipristinare(entry, img.tags, dalTxt, triggerAttive);
};

// ITALIANO: LA REGOLA DELLE VOCI IN SOSPESO, una sola per tutti i rami dell'import e per la scrittura del backup: la modifica
//   rimasta da un crollo esce dalla copia solo se la foto l'ha ripresa, se l'utente l'ha scartata, salvata o annullata, o se
//   sulla foto c'e' una modifica fatta a mano, che vale lei. Per una foto nel cestino del programma niente di tutto questo e'
//   successo: la voce resta, se potrebbe ancora tornare (il .txt non e' cambiato, e la foto ha i suoi tag di prima, con o senza
//   le trigger attive). Chi l'ha scartata lo sa chi chiama (lottiSessione).
// ENGLISH: THE RULE OF PENDING ENTRIES, one for all the import branches and for writing the backup: the edit left by a crash leaves
//   the backup only if the photo took it back, if the user discarded, saved or undid it, or if the photo has an edit made by
//   hand, which wins. For a photo in the program's trash none of this happened: the entry stays, if it could still come back
//   (the .txt did not change, and the photo has its earlier tags, with or without the active triggers). Whether it was
//   discarded is known to the caller (lottiSessione).
export const voceInSospeso = (entry: any, img: any, triggerAttive: string[]): boolean => {
    if (!entry || typeof entry.base !== 'string' || !img || !Array.isArray(img.tags)) return false;
    if (entry.da && String(img.origineCopia || '') === String(entry.da)) return false;
    const dalTxt = img.originalTags || [];
    const uguali = (a: string[], b: string[]) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
    if (!uguali(img.tags, dalTxt) && !uguali(img.tags, tagDiImport(triggerAttive, dalTxt).tags)) return false;
    return tagDaRipristinare(entry, dalTxt, dalTxt, [], undefined, null, txtNonLettoInVigore(img)) !== null;
};

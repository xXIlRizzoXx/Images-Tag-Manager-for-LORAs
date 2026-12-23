// ITALIANO: GLI STRUMENTI MCP, DAL LATO DELLA FINESTRA.
//   Il server MCP (electron/mcp-server.src.mjs) non ha le foto: gira ogni domanda di un'AI
//   esterna alla finestra, e qui si risponde con i dati che l'app ha in memoria. Le modifiche ai
//   tag passano dalla stessa strada di quelle fatte a mano: entrano nella cronologia (Ctrl+Z) e
//   restano "da salvare" finche' l'utente non preme Salva Modifiche. Non c'e' niente che scriva
//   sul disco (decisione del proprietario, 15/10/2026).
//   Le trigger word le cambiano solo add_trigger_words e remove_trigger_words, per la stessa strada
//   del riquadro «Trigger Words Globali» (ctx.applicaTrigger); i tag delle foto no.
//   Le regole sono quelle di sempre: trigger word prima e mai tolte da qui, poi ordine
//   alfabetico; tag che differiscono solo per le maiuscole uniti tenendo la grafia gia' presente;
//   una virgola dentro un tag lo divide in due (nel .txt la virgola separa i tag).
// ENGLISH: THE MCP TOOLS, ON THE WINDOW'S SIDE.
//   The MCP server holds no photos: it forwards every question from an external AI to the window,
//   and here the answer comes from what the app holds in memory. Tag changes go the same way as
//   hand-made ones: they enter the history (Ctrl+Z) and stay "unsaved" until the user presses
//   Save Changes. Nothing here writes to disk (owner's decision, 15/10/2026). Only
//   add_trigger_words and remove_trigger_words change the trigger words, the same way as the "Global
//   Trigger Words" box (ctx.applicaTrigger); the photo tag tools do not. The usual rules
//   apply: trigger words first and never removed from here, then alphabetical; tags differing only
//   in case merged, keeping the spelling already there; a comma inside a tag splits it in two (in
//   the .txt the comma separates tags).
import { uniqueTagsIgnoringCase } from './tagCase';
import { txtNonLettoInVigore, TXT_TAG_MAX_CHARS } from './sidecarTags';

export type FotoMcp = {
    id: string;
    file?: { name?: string } | null;
    tags: string[];
    originalTags?: string[];
    baseTxtNonLetto?: string[];
    isTrashed?: boolean;
    cartellaImport?: string;
    cartellaRel?: string;
};
export type ContestoMcp = {
    foto: () => FotoMcp[];
    trigger: () => string[];
    // ITALIANO: scrive i nuovi tag (gia' puliti e ordinati) delle foto indicate, nel programma.
    // ENGLISH: writes the new tags (already cleaned and ordered) of the given photos, in the program.
    applica: (nuovi: Map<string, string[]>) => void;
    // ITALIANO: mette il riquadro «Trigger Words Globali» a `nuove`, per la stessa strada di quando lo
    //           cambia l'utente (handleGlobalTagsChange in App.tsx), e torna gli id delle foto aperte
    //           cambiate e quante foto nel cestino sono cambiate (il riquadro cambia anche quelle).
    // ENGLISH: sets the "Global Trigger Words" box to `nuove`, the same way as when the user changes it
    //          (handleGlobalTagsChange in App.tsx), and returns the ids of the open photos that changed
    //          and how many photos in the trash changed (the box changes those too).
    applicaTrigger?: (nuove: string[]) => { cambiate: string[]; cestino: number };
    immagine: (id: string) => Promise<{ data: string; mimeType: string } | null>;
};
export type RispostaMcp = {
    risultato?: unknown;
    errore?: string;
    immagine?: { data: string; mimeType: string };
    info?: unknown;
    // ITALIANO: quante foto hanno cambiato tag (per l'avviso nella finestra).
    // ENGLISH: how many photos changed tags (for the notice in the window).
    cambiate?: number;
};

// ITALIANO: stesso tetto dei .txt: una didascalia in frase (Flux/SDXL) resta intera.
// ENGLISH: same cap as the .txt files: a sentence caption (Flux/SDXL) stays whole.
const TAG_MAX = TXT_TAG_MAX_CHARS;
const LIMITE_STANDARD = 100;
const LIMITE_MAX = 500;
const NOTA_SALVA = 'Changed in the program only, not saved to disk yet: the user reviews them and presses "Save Changes".';
// ITALIANO: per set_tags, add_tags e remove_tags quando nessuna foto cambia (tag gia' presente, id sbagliato,
//           trigger word): NOTA_SALVA diceva di una modifica mai fatta. Parla solo di questa chiamata: altre
//           modifiche possono essere ancora da salvare.
// ENGLISH: for set_tags, add_tags and remove_tags when no photo changes (tag already there, wrong id, trigger
//          word): NOTA_SALVA told of a change never made. It speaks of this call only: other changes may
//          still be unsaved.
const NOTA_TAG_INVARIATI = 'Nothing changed: no photo had to change (see unchanged, not_found and trigger_words_kept). This call is not an undo step and added nothing to save: do not suggest "Save Changes" or Ctrl+Z for it.';
// ITALIANO: senza foto caricate il cambio non e' un passo della cronologia: Ctrl+Z non lo annulla (come
//           quando l'utente cambia il riquadro a galleria vuota). Con solo foto nel cestino invece si',
//           e il riquadro cambia anche loro. Le note dicono «loaded» (caricate), come README, guida e
//           descrizioni: «open» nel programma vuol dire fuori dal cestino, e con solo foto nel cestino
//           Ctrl+Z annulla il cambio (vedi NOTA_TRIGGER_SOLO_CESTINO).
// ENGLISH: with no photo loaded the change is no history step: Ctrl+Z does not undo it (as when the user
//          changes the box with an empty gallery). With only photos in the trash it is, and the box
//          changes them too. The notes say "loaded", like the README, the guide and the descriptions:
//          "open" in the program means out of the trash, and with only photos in the trash Ctrl+Z
//          undoes the change (see NOTA_TRIGGER_SOLO_CESTINO).
const NOTA_TRIGGER_SENZA_FOTO = 'No photo is loaded: the trigger words are in the box now and will be put first on the photos loaded later. With no photo loaded at all this is not an undo step: Ctrl+Z does not take it back; remove_trigger_words (or the box) does.';
const NOTA_TRIGGER_TOLTE_SENZA_FOTO = 'No photo is loaded: the trigger words were removed from the box. With no photo loaded at all this is not an undo step: Ctrl+Z does not bring them back; add_trigger_words (or the box) does.';
const NOTA_TRIGGER_SOLO_CESTINO = 'No photo is open, only photos in the trash: as when the user changes the box, the change reaches them too (trashed_photos_changed counts them) and the user can undo it with Ctrl+Z. Nothing is saved to disk.';
const NOTA_TRIGGER_CESTINO = ' The photos in the trash changed too (trashed_photos_changed), as when the user changes the box.';
// ITALIANO: le note che dicono il vero anche quando cambia poco o niente. Senza cambio la chiamata non e' un
//           passo: la nota lo dice e non dice cosa farebbe Ctrl+Z, che dipende da cosa c'e' prima (niente
//           senza cronologia, l'azione di prima dell'utente, o un add_tags dell'AI). Se cambia solo il
//           riquadro (nessuna foto aveva da cambiare) il passo c'e', ma trashed_photos_changed no.
// ENGLISH: the notes that tell the truth even when little or nothing changes. With no change the call is no
//          step: the note says so and does not say what Ctrl+Z would do, which depends on what came before
//          (nothing with no history, the user's earlier action, or an add_tags of the AI). If only the box
//          changes (no photo had to change) the step is there, but trashed_photos_changed is not.
const NOTA_TRIGGER_GIA_PRESENTI = 'Nothing changed: the box already had these trigger words (already_present). This call is not an undo step: there is nothing to undo for it, so do not suggest Ctrl+Z for it.';
const NOTA_TRIGGER_NON_TROVATE = 'Nothing changed: none of these words was in the box (not_found). This call is not an undo step: there is nothing to undo for it, so do not suggest Ctrl+Z for it.';
const NOTA_TRIGGER_SOLO_RIQUADRO = 'Only the box changed: no photo, open or in the trash, had to change (they already had these words, or did not have them). The user can undo it with Ctrl+Z. Nothing is saved to disk.';
const NOTA_TRIGGER_CESTINO_SENZA_APERTE = 'No open photo had to change, only photos in the trash: as when the user changes the box, the change reaches them too (trashed_photos_changed counts them) and the user can undo it with Ctrl+Z. Nothing is saved to disk.';
const NOTA_TXT_NON_LETTO = ' The .txt of the photos in txt_unreadable could not be read when they were opened: "Save Changes" does not write them, so as not to cover the real file.';

export const pulisciTag = (tags: unknown): string[] => {
    if (!Array.isArray(tags)) return [];
    const fuori: string[] = [];
    for (const t of tags) {
        for (const pezzo of String(t ?? '').split(',')) {
            const pulito = pezzo.replace(/\s+/g, ' ').trim().slice(0, TAG_MAX);
            if (pulito) fuori.push(pulito);
        }
    }
    return fuori;
};

export const ordinaTag = (tags: string[], trigger: string[]): string[] => {
    const unici = uniqueTagsIgnoringCase(tags, trigger);
    return [
        ...trigger.filter(t => unici.includes(t)),
        ...unici.filter(t => !trigger.includes(t)).sort((a, b) => a.localeCompare(b)),
    ];
};

const stessi = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
// ITALIANO: stessi tag (grafia esatta) in qualunque ordine. L'import tiene l'ordine del .txt, ordinaTag no:
//           un riordino senza altre differenze non e' una modifica (niente avviso, cronologia, "da salvare").
// ENGLISH: same tags (exact spelling) in any order. Import keeps the .txt order, ordinaTag does not: a
//          reorder with no other difference is not a change (no notice, history step, "unsaved").
const stessiSenzaOrdine = (a: string[], b: string[]) => stessi([...a].sort(), [...b].sort());
// ITALIANO: toLowerCase e non toLocaleLowerCase, come chiave in tagCase.ts: con Windows in turco o azero
//           la I maiuscola diventerebbe una i senza punto e "Indoor" non sarebbe piu' "indoor".
// ENGLISH: toLowerCase, not toLocaleLowerCase, like chiave in tagCase.ts: with Windows in Turkish or
//          Azeri the capital I would become a dotless i and "Indoor" would no longer be "indoor".
const minuscolo = (s: string) => s.toLowerCase();
// ITALIANO: per confrontare un tag dell'AI con uno della foto o del riquadro non contano nemmeno gli spazi interni:
//           pulisciTag li riduce a uno, mentre un .txt con «long  hair» (due spazi, o lo spazio unificatore del
//           web) si tiene com'e'. Prima l'AI non trovava e non toglieva il tag appena letto, e add_tags ne metteva
//           un quasi doppione. Solo per confrontare: la grafia presente non cambia (la uniforma set_tags). Non per
//           haTag, che deve distinguere le grafie.
// ENGLISH: to compare a tag of the AI with one of the photo or of the box inner spaces do not count either:
//          pulisciTag reduces them to one, while a .txt with "long  hair" (two spaces, or the web's no-break
//          space) is kept as it is. The AI could not find nor remove the tag it had just read, and add_tags put
//          in a near duplicate. For comparing only: the spelling there does not change (set_tags evens it out).
//          Not for haTag, which must tell the spellings apart.
const chiaveTag = (s: string) => minuscolo(s.replace(/\s+/g, ' ').trim());
// ITALIANO: i tag chiesti dall'AI a list_photos, remove_tags e remove_trigger_words, ognuno come domanda «e' questo?». Un tag scritto con
//           spazi strani («long  hair») vale solo per quella grafia: e' un quasi doppione letto in list_project_tags,
//           e con chiaveTag toglierlo portava via anche «long hair», pure dalle foto che avevano solo quello. Senza
//           ripiego, cosi' ripetere la chiamata non fa danni. Con spazi normali vale per tutte le grafie.
// ENGLISH: the tags the AI asks list_photos, remove_tags and remove_trigger_words for, each as a question "is it this one?". A tag written
//          with odd spaces ("long  hair") stands for that spelling only: it is a near duplicate read in
//          list_project_tags, and with chiaveTag removing it took away "long hair" too, even from the photos that had
//          only that one. No fallback, so repeating the call does no harm. With plain spaces it stands for every spelling.
const paroleChieste = (tags: unknown): string[] => (Array.isArray(tags) ? tags : [])
    .flatMap(t => String(t ?? '').split(',')).map(p => p.trim()).filter(Boolean);
const tagChiesti = (tags: unknown): ((tag: string) => boolean)[] => paroleChieste(tags)
    .map(p => {
        if (p !== p.replace(/\s+/g, ' ')) return (tag: string) => minuscolo(tag) === minuscolo(p);
        const chiave = chiaveTag(p.slice(0, TAG_MAX));
        return (tag: string) => chiaveTag(tag) === chiave;
    });
// ITALIANO: cosa ha cambiato l'AI in una foto, chiamata dopo chiamata, per l'avviso "non ancora salvati"
//           (vedi mcpCambiateRef in App.tsx): i tag messi e quelli tolti, con la grafia esatta. Un tag che
//           l'AI mette e poi toglie (o il contrario) resta come la prima volta: cosi' vale anche dopo
//           Ctrl+Z su una sola delle due chiamate. `davanti` = le coppie [a, b] in cui l'AI ha portato a davanti a
//           b senza mettere ne' togliere tag: una trigger che la foto aveva gia', ma non in testa.
// ENGLISH: what the AI changed in a photo, call after call, for the "not saved yet" notice (see
//          mcpCambiateRef in App.tsx): the tags put in and those taken out, with the exact spelling. A tag
//          the AI puts in and then takes out (or the other way round) stays as the first time: so it holds
//          after a Ctrl+Z on only one of the two calls too. `davanti` = the pairs [a, b] where the AI moved a
//          ahead of b without putting in or taking out tags: a trigger the photo had already, but not first.
export type ModificaAi = { messi: string[]; tolti: string[]; davanti: [string, string][] };
const haTag = (lista: string[], tag: string) => lista.some(x => minuscolo(x) === minuscolo(tag));
const primaDi = (lista: string[], a: string, b: string) => { const i = lista.indexOf(a); return i >= 0 && i < lista.indexOf(b); };
const passatiDavanti = (prima: string[], ai: string[]): [string, string][] => {
    if (!stessiSenzaOrdine(prima, ai)) return [];
    const posto = ai.map(tg => prima.indexOf(tg));
    return ai.flatMap((a, i) => ai.slice(i + 1).filter((_, k) => posto[i + 1 + k] < posto[i]).map((b): [string, string] => [a, b]));
};
export const aggiungiModificaAi = ({ messi, tolti, davanti }: ModificaAi, prima: string[], ai: string[]): ModificaAi => ({
    messi: [...messi, ...ai.filter(tg => !prima.includes(tg) && !messi.includes(tg) && !tolti.includes(tg))],
    tolti: [...tolti, ...prima.filter(tg => !ai.includes(tg) && !tolti.includes(tg) && !haTag(messi, tg))],
    davanti: [...davanti, ...passatiDavanti(prima, ai).filter(([a, b]) => !davanti.some(c => c.includes(a) && c.includes(b)))],
});
// ITALIANO: la parte di quella modifica che c'e' ancora nei tag di adesso (Ctrl+Z puo' averla tolta) e, con
//           `salvati` (l'originalTags nuovo), che non e' gia' nel .txt. Un tag di cui l'AI ha cambiato solo
//           la grafia si riconosce dalla grafia esatta.
// ENGLISH: the part of that change still in the current tags (Ctrl+Z may have removed it) and, with `salvati`
//          (the new originalTags), not in the .txt yet. A tag whose spelling only was changed by the AI is
//          told by its exact spelling.
export const modificaAiRimasta = ({ messi, tolti, davanti }: ModificaAi, tags: string[], salvati: string[] | null = null): ModificaAi => {
    const messiOra = messi.filter(tg => (haTag(tolti, tg)
        ? tags.includes(tg) && !(salvati && salvati.includes(tg))
        : haTag(tags, tg) && !(salvati && haTag(salvati, tg))));
    return {
        messi: messiOra,
        tolti: tolti.filter(tg => haTag(messiOra, tg) || (!tags.includes(tg) && (!salvati || salvati.includes(tg)))),
        davanti: davanti.filter(([a, b]) => primaDi(tags, a, b) && (!salvati || primaDi(salvati, b, a))),
    };
};
const nomeDi = (f: FotoMcp) => String((f.file && f.file.name) || f.id);
const cartellaDi = (f: FotoMcp) => [f.cartellaImport, f.cartellaRel].filter(Boolean).join('/');
const intero = (v: unknown, base: number, min: number, max: number) => {
    const n = typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : base;
    return Math.min(max, Math.max(min, n));
};
const elencoId = (v: unknown): string[] => (Array.isArray(v) ? v.map(x => String(x ?? '')).filter(Boolean) : []);

export const eseguiStrumentoMcp = async (strumento: string, argomenti: Record<string, unknown>, ctx: ContestoMcp): Promise<RispostaMcp> => {
    const args = argomenti && typeof argomenti === 'object' ? argomenti : {};
    const visibili = ctx.foto().filter(f => !f.isTrashed);
    const trigger = ctx.trigger();
    const perId = new Map(visibili.map(f => [f.id, f] as const));
    // ITALIANO: la trigger del riquadro che corrisponde a `p`: prima quella con gli stessi spazi, poi senza badarci.
    // ENGLISH: the box's trigger matching `p`: first the one with the same spaces, then regardless of them.
    const nelRiquadro = (p: string) => trigger.find(t => minuscolo(t) === minuscolo(p)) ?? trigger.find(t => chiaveTag(t) === chiaveTag(p));

    if (strumento === 'list_photos') {
        const richiesti = tagChiesti(args.tags);
        const soloSenza = args.untagged_only === true;
        const scelte = visibili.filter(f => {
            if (richiesti.some(eQuesto => !f.tags.some(eQuesto))) return false;
            // ITALIANO: "senza tag" = nessun tag oltre alle trigger word (che hanno tutte). Una foto il cui
            //           .txt non si e' potuto leggere all'import non conta come senza tag, come per "Salta foto
            //           gia' taggate": Salva non ci scrive sopra, quindi il lavoro dell'AI andrebbe perso.
            // ENGLISH: "untagged" = no tag besides the trigger words (which all photos have). A photo whose
            //          .txt could not be read at import does not count as untagged, as for "Skip already-tagged
            //          photos": Save does not write over it, so the AI's work would be lost.
            if (soloSenza && (txtNonLettoInVigore(f) || f.tags.some(t => !trigger.includes(t)))) return false;
            return true;
        });
        const offset = intero(args.offset, 0, 0, Number.MAX_SAFE_INTEGER);
        const limit = intero(args.limit, LIMITE_STANDARD, 1, LIMITE_MAX);
        return {
            risultato: {
                total: scelte.length,
                offset,
                photos: scelte.slice(offset, offset + limit).map(f => ({
                    id: f.id,
                    name: nomeDi(f),
                    folder: cartellaDi(f),
                    tags: f.tags,
                    unsaved: !stessi(f.tags, f.originalTags || []),
                    // ITALIANO: il campo c'e' solo per le foto col .txt non letto: Salva non le scrive.
                    // ENGLISH: the field is there only for photos whose .txt was not read: Save does not write them.
                    ...(txtNonLettoInVigore(f) ? { txt_unreadable: true } : {}),
                })),
                trigger_words: trigger,
            },
        };
    }

    if (strumento === 'list_project_tags') {
        const conteggi = new Map<string, number>();
        for (const f of visibili) for (const t of f.tags) conteggi.set(t, (conteggi.get(t) || 0) + 1);
        return {
            risultato: {
                photos: visibili.length,
                trigger_words: trigger,
                tags: [...conteggi.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([tag, count]) => ({ tag, count })),
            },
        };
    }

    if (strumento === 'get_photo') {
        const f = perId.get(String(args.id ?? ''));
        if (!f) return { errore: `No open photo has id "${String(args.id ?? '')}". Use list_photos to get the ids.` };
        const info = { id: f.id, name: nomeDi(f), folder: cartellaDi(f), tags: f.tags };
        let immagine: { data: string; mimeType: string } | null = null;
        try { immagine = await ctx.immagine(f.id); } catch (_) { immagine = null; }
        if (!immagine) return { errore: `The photo "${nomeDi(f)}" cannot be shown (format not supported, such as TIFF or HEIC, or file no longer readable). Its tags: ${f.tags.join(', ') || '(none)'}.` };
        return { immagine, info };
    }

    if (strumento === 'set_tags' || strumento === 'add_tags' || strumento === 'remove_tags') {
        // ITALIANO: senza doppioni: con ["a","a"] la risposta contava due foto ("unchanged" 1, not_found ripetuto).
        // ENGLISH: without duplicates: with ["a","a"] the answer counted two photos ("unchanged" 1, repeated not_found).
        const ids = [...new Set(strumento === 'set_tags' ? elencoId([args.id]) : elencoId(args.ids))];
        // ITALIANO: una trigger del riquadro prende la grafia del riquadro, o la foto avrebbe «my  trigger» e «my trigger».
        // ENGLISH: a trigger of the box takes the box's spelling, or the photo would have "my  trigger" and "my trigger".
        const tags = pulisciTag(args.tags).map(tg => nelRiquadro(tg) ?? tg);
        if (ids.length === 0) return { errore: 'No photo id given.' };
        if (strumento !== 'set_tags' && tags.length === 0) return { errore: 'No tag given.' };
        const nonTrovate = ids.filter(id => !perId.has(id));
        const chiesti = tagChiesti(args.tags);
        const nuovi = new Map<string, string[]>();
        const triggerNonTolte = new Set<string>();
        for (const id of ids) {
            const f = perId.get(id);
            if (!f || nuovi.has(id)) continue;
            let prossimi: string[];
            if (strumento === 'set_tags') {
                // ITALIANO: le trigger word che la foto ha restano anche se l'AI non le ripete.
                // ENGLISH: the trigger words the photo has stay even if the AI does not repeat them.
                prossimi = [...f.tags.filter(t => trigger.includes(t)), ...tags];
            } else if (strumento === 'add_tags') {
                const presenti = new Set(f.tags.map(chiaveTag));
                prossimi = [...f.tags, ...tags.filter(tg => !presenti.has(chiaveTag(tg)))];
            } else {
                const via = new Set(tags.map(chiaveTag));
                prossimi = f.tags.filter(t => {
                    // ITALIANO: una trigger resta e la risposta lo dice, con qualunque spazio l'AI l'abbia scritta.
                    // ENGLISH: a trigger stays and the answer says so, whatever spaces the AI wrote it with.
                    if (trigger.includes(t)) { if (via.has(chiaveTag(t))) triggerNonTolte.add(t); return true; }
                    return !chiesti.some(eQuesto => eQuesto(t));
                });
            }
            const ordinati = ordinaTag(prossimi, trigger);
            if (!stessiSenzaOrdine(ordinati, f.tags)) nuovi.set(id, ordinati);
        }
        // ITALIANO: la modifica resta fatta (il visualizzatore la puo' salvare apposta), ma l'AI deve sapere
        //           che per queste foto "Salva Modifiche" non scrive il .txt, che non si era potuto leggere.
        // ENGLISH: the change is still made (the viewer can save it on purpose), but the AI must know that
        //          for these photos "Save Changes" does not write the .txt, which could not be read.
        const txtNonLetti = [...nuovi.keys()].filter(id => txtNonLettoInVigore(perId.get(id)!));
        if (nuovi.size > 0) ctx.applica(nuovi);
        return {
            cambiate: nuovi.size,
            risultato: {
                changed: nuovi.size,
                unchanged: ids.length - nonTrovate.length - nuovi.size,
                ...(nonTrovate.length ? { not_found: nonTrovate } : {}),
                ...(triggerNonTolte.size ? { trigger_words_kept: [...triggerNonTolte] } : {}),
                ...(strumento === 'set_tags' && nuovi.size ? { tags: nuovi.get(ids[0]) } : {}),
                ...(txtNonLetti.length ? { txt_unreadable: txtNonLetti } : {}),
                note: nuovi.size === 0 ? NOTA_TAG_INVARIATI : NOTA_SALVA + (txtNonLetti.length ? NOTA_TXT_NON_LETTO : ''),
            },
        };
    }

    if (strumento === 'add_trigger_words' || strumento === 'remove_trigger_words') {
        // ITALIANO: come il riquadro: una virgola separa due trigger (come incollarle), le maiuscole non
        //           contano e resta la grafia gia' nel riquadro (o la prima scritta). Solo il riquadro cambia
        //           qui: le foto le cambia applicaTrigger, come quando la trigger si scrive a mano.
        // ENGLISH: like the box: a comma separates two triggers (like pasting them), case does not count
        //          and the spelling already in the box stays (or the first one written). Only the box changes
        //          here: applicaTrigger changes the photos, as when the trigger is typed by hand.
        const parole = uniqueTagsIgnoringCase(pulisciTag(args.words));
        if (parole.length === 0) return { errore: 'No trigger word given.' };
        if (!ctx.applicaTrigger) return { errore: 'This version of Images Tag Manager cannot change the trigger words.' };
        const aggiungi = strumento === 'add_trigger_words';
        // ITALIANO: con spazi normali tutte le grafie della stessa trigger: togliendone una sola l'altra resterebbe nel
        //           riquadro. Per togliere, una parola con spazi strani («ohwx  man») vale solo per quella grafia (vedi
        //           tagChiesti): prima usciva anche «ohwx man», dal riquadro e da ogni foto. Si parte da args.words
        //           perche' pulisciTag riduce gia' gli spazi, e not_found dice la parola com'e' stata chiesta.
        // ENGLISH: with plain spaces every spelling of the same trigger: removing just one would leave the other in the
        //          box. To remove, a word with odd spaces ("ohwx  man") stands for that spelling only (see tagChiesti):
        //          "ohwx man" used to leave too, from the box and from every photo. It starts from args.words because
        //          pulisciTag already reduces the spaces, and not_found gives the word as it was asked.
        const daTogliere = aggiungi ? [] : uniqueTagsIgnoringCase(paroleChieste(args.words)).map(parola => ({ parola, trovate: trigger.filter(tagChiesti([parola])[0]) }));
        const toccate = aggiungi
            ? parole.flatMap(p => trigger.filter(t => chiaveTag(t) === chiaveTag(p)))
            : [...new Set(daTogliere.flatMap(d => d.trovate))];
        const mancanti = aggiungi
            ? parole.filter(p => nelRiquadro(p) === undefined)
            : daTogliere.filter(d => d.trovate.length === 0).map(d => d.parola);
        const nuove = aggiungi
            ? [...trigger, ...mancanti]
            : trigger.filter(t => !toccate.includes(t));
        // ITALIANO: le foto aperte da contare e quelle nel cestino cambiate: il riquadro cambia anche quelle
        //           nel cestino, e allora c'e' anche un passo di Ctrl+Z; senza nessuna foto, no.
        // ENGLISH: the open photos to count and the trashed ones that changed: the box changes the photos in
        //          the trash too, and then there is a Ctrl+Z step too; with no photo at all, there is not.
        const nessunaFoto = ctx.foto().length === 0;
        const esito = nuove.length !== trigger.length ? ctx.applicaTrigger(nuove) : { cambiate: [], cestino: 0 };
        // ITALIANO: come add_tags: per queste foto "Salva Modifiche" non scrive il .txt, che non si era potuto leggere.
        // ENGLISH: like add_tags: for these photos "Save Changes" does not write the .txt, which could not be read.
        const txtNonLetti = esito.cambiate.filter(id => perId.has(id) && txtNonLettoInVigore(perId.get(id)!));
        // ITALIANO: la nota secondo quello che e' cambiato davvero: niente; il riquadro senza nessuna foto; solo il
        //           riquadro; le sole foto nel cestino; le foto aperte (e quelle nel cestino, se cambiate anche loro).
        // ENGLISH: the note after what really changed: nothing; the box with no photo at all; only the box; only
        //          the photos in the trash; the open photos (and the trashed ones, if they changed too).
        const nota = nuove.length === trigger.length ? (aggiungi ? NOTA_TRIGGER_GIA_PRESENTI : NOTA_TRIGGER_NON_TROVATE)
            : nessunaFoto ? (aggiungi ? NOTA_TRIGGER_SENZA_FOTO : NOTA_TRIGGER_TOLTE_SENZA_FOTO)
                : esito.cambiate.length === 0 && esito.cestino === 0 ? NOTA_TRIGGER_SOLO_RIQUADRO
                    : esito.cambiate.length === 0 ? (visibili.length === 0 ? NOTA_TRIGGER_SOLO_CESTINO : NOTA_TRIGGER_CESTINO_SENZA_APERTE)
                        : NOTA_SALVA + (esito.cestino ? NOTA_TRIGGER_CESTINO : '') + (txtNonLetti.length ? NOTA_TXT_NON_LETTO : '');
        return {
            cambiate: esito.cambiate.length,
            risultato: {
                trigger_words: ctx.trigger(),
                ...(aggiungi
                    ? { added: mancanti, ...(toccate.length ? { already_present: toccate } : {}) }
                    : { removed: toccate, ...(mancanti.length ? { not_found: mancanti } : {}) }),
                photos_changed: esito.cambiate.length,
                ...(esito.cestino ? { trashed_photos_changed: esito.cestino } : {}),
                ...(txtNonLetti.length ? { txt_unreadable: txtNonLetti } : {}),
                note: nota,
            },
        };
    }

    return { errore: `Unknown tool "${strumento}".` };
};

// ITALIANO: la foto per l'AI esterna: ridisegnata su una tela (lato massimo 1024 px, JPEG), cosi'
//           NON porta con se' i dati nascosti del file (GPS, autore, numero di serie). Chromium
//           raddrizza la foto secondo l'orientamento EXIF prima di disegnarla. null se il formato
//           non si puo' leggere (TIFF, HEIC) o il file non c'e' piu'.
// ENGLISH: the photo for the external AI: redrawn on a canvas (longest side 1024 px, JPEG), so it
//          does NOT carry the file's hidden data (GPS, author, serial number). Chromium turns the
//          photo upright from its EXIF orientation before drawing. null when the format cannot be
//          read (TIFF, HEIC) or the file is gone.
export const fotoPerMcp = async (file: Blob | null | undefined, lato: number = 1024): Promise<{ data: string; mimeType: string } | null> => {
    if (!file || typeof createImageBitmap !== 'function' || typeof document === 'undefined') return null;
    let bitmap: ImageBitmap;
    try { bitmap = await createImageBitmap(file); } catch (_) { return null; }
    try {
        const scala = Math.min(1, lato / Math.max(bitmap.width, bitmap.height, 1));
        const w = Math.max(1, Math.round(bitmap.width * scala));
        const h = Math.max(1, Math.round(bitmap.height * scala));
        const tela = document.createElement('canvas');
        tela.width = w;
        tela.height = h;
        const c = tela.getContext('2d');
        if (!c) return null;
        c.fillStyle = '#ffffff';
        c.fillRect(0, 0, w, h);
        c.drawImage(bitmap, 0, 0, w, h);
        const blob = await new Promise<Blob | null>(fatto => tela.toBlob(fatto, 'image/jpeg', 0.85));
        if (!blob) return null;
        const byte = new Uint8Array(await blob.arrayBuffer());
        let binario = '';
        for (let i = 0; i < byte.length; i += 0x8000) binario += String.fromCharCode(...byte.subarray(i, i + 0x8000));
        return { data: btoa(binario), mimeType: 'image/jpeg' };
    } catch (_) {
        return null;
    } finally {
        try { bitmap.close(); } catch (_) { }
    }
};

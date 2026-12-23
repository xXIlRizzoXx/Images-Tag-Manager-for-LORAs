/******************************************************************************
*******************************************************************************
**                                                                            **
**  ITALIANO: DATI NASCOSTI DI UNA FOTO, TOLTI PRIMA DELL'INVIO A GOOGLE      **
**  Una foto del telefono porta con se' la posizione GPS, il numero di serie  **
**  della fotocamera, il nome dell'autore e la storia delle modifiche. Per    **
**  i tag servono solo i pixel: qui si toglie il resto, senza toccare i       **
**  pixel di JPEG, PNG, WebP e HEIC. Regola pura, senza React: le prove la    **
**  possono eseguire da sola.                                                 **
**                                                                            **
**  COSE NOTE: un PNG a tavolozza con la trasparenza (tRNS) piu' lunga della  **
**  tavolozza. libpng (quella di Chrome, e con ogni probabilita' di Google)   **
**  la ignorava tutta e disegnava la foto opaca; ora si taglia ai colori      **
**  della tavolozza (decisione del 23/11/2026) e libpng la usa: la foto parte **
**  con le zone trasparenti che Pillow vedeva gia'.                           **
**  JPEG: i byte in coda ai dati compressi (prima di EOI o di un RSTn, fra    **
**  due scansioni) non partono; in un JPEG aritmetico o senza perdita, con    **
**  l'altezza scritta dopo (DNL), senza tabelle di Huffman, con le ripartenze **
**  rotte o oltre il tetto di lavoro partono ancora, come prima.              **
**                                                                            **
**  ENGLISH: A PHOTO'S HIDDEN DATA, REMOVED BEFORE IT IS SENT TO GOOGLE       **
**  A phone photo carries its GPS position, the camera's serial number, the   **
**  author's name and its editing history. Tagging needs only the pixels:    **
**  the rest is removed here, without touching the pixels of JPEG, PNG, WebP  **
**  and HEIC. Pure rule, no React: the tests can run it on its own.           **
**                                                                            **
**  KNOWN ISSUES: a palette PNG whose transparency (tRNS) is longer than the  **
**  palette. libpng (Chrome's, and in all likelihood Google's) ignored it all **
**  and drew the photo opaque; now it is cut to the palette colours (decision **
**  of 23/11/2026) and libpng uses it: the photo goes with the transparent    **
**  areas Pillow already saw.                                                 **
**  JPEG: the bytes at the end of the compressed data (before EOI or an RSTn, **
**  between two scans) are not sent; in an arithmetic or lossless JPEG, with  **
**  the height written later (DNL), without Huffman tables, with broken       **
**  restarts or over the work cap they still go, as before.                   **
**                                                                            **
*******************************************************************************
*******************************************************************************/

export type ImageFormat = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/heic';

// ITALIANO: il formato si riconosce dai primi byte, non dal nome o dal tipo dichiarato: una foto
//           .png che in realta' e' un JPEG si pulisce come JPEG. null = un formato che questa
//           regola non sa pulire byte per byte (GIF, BMP, AVIF, TIFF, ICO, SVG...).
// ENGLISH: the format is recognised from the first bytes, not from the name or the declared type:
//          a .png photo that is really a JPEG is cleaned as a JPEG. null = a format this rule
//          cannot clean byte by byte (GIF, BMP, AVIF, TIFF, ICO, SVG...).
export const detectImageFormat = (b: Uint8Array): ImageFormat | null => {
    if (b.length >= 3 && b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return 'image/jpeg';
    if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47
        && b[4] === 0x0D && b[5] === 0x0A && b[6] === 0x1A && b[7] === 0x0A) return 'image/png';
    if (b.length >= 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'image/webp';
    if (isHeic(b)) return 'image/heic';
    return null;
};

// ITALIANO: HEIC (le foto dell'iPhone) e AVIF hanno la stessa struttura a scatole; si distinguono
//           dalle "marche" della prima scatola (ftyp). Solo le marche HEVC sono HEIC: un AVIF
//           (o un file con tutte e due le marche) resta null e si ridisegna come PNG.
// ENGLISH: HEIC (iPhone photos) and AVIF share the same box structure; they are told apart by the
//          "brands" of the first box (ftyp). Only the HEVC brands are HEIC: an AVIF (or a file with
//          both kinds of brand) stays null and is redrawn as PNG.
const HEVC_BRANDS = new Set(['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx']);
const AV1_BRANDS = new Set(['avif', 'avis']);
const isHeic = (b: Uint8Array): boolean => {
    if (b.length < 16 || ascii(b, 4, 4) !== 'ftyp') return false;
    const size = be32(b, 0);
    if (size < 16 || size > b.length) return false;
    const brands = [ascii(b, 8, 4)];
    for (let i = 16; i + 4 <= size; i += 4) brands.push(ascii(b, i, 4));
    return brands.some(x => HEVC_BRANDS.has(x)) && !brands.some(x => AV1_BRANDS.has(x));
};

const be32 = (b: Uint8Array, at: number): number =>
    b[at] * 0x1000000 + ((b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]);

const ascii = (b: Uint8Array, at: number, len: number): string => {
    let s = '';
    for (let i = at; i < at + len && i < b.length; i++) s += String.fromCharCode(b[i]);
    return s;
};

const malformed = (): Error => new Error('Unsupported file type');
// ITALIANO: il file si legge, ma i suoi dati nascosti stanno in un posto che qui non si sa
//           azzerare: la foto non parte (decisione del 16/10/2026), e l'errore lo dice
//           con un segno suo, cosi' l'app spiega il motivo invece di "formato illeggibile".
// ENGLISH: the file reads fine, but its hidden data sits somewhere that cannot be zeroed here: the
//          photo is not sent, and the error says so with its own mark, so the app explains why
//          instead of "unreadable format".
export const METADATI_NON_PULIBILI = 'hidden-data-not-removable';
const nonPulibile = (): Error => Object.assign(new Error('Hidden data cannot be removed'), { code: METADATI_NON_PULIBILI });

// ITALIANO: l'orientamento e' l'unico dato dell'Exif che cambia COME si vede la foto: una foto del
//           telefono tenuto in verticale e' spesso salvata di lato con "ruota di 90 gradi". Si
//           legge da IFD0 e si rimette in un Exif minimo che contiene solo quello, in JPEG, PNG
//           (eXIf) e WebP (EXIF). `tiff` = dove comincia l'Exif vero, dopo "Exif\0\0" se c'e'.
// ENGLISH: orientation is the only Exif datum that changes HOW the photo looks: a photo taken with
//          the phone upright is often stored sideways with "rotate by 90 degrees". It is read from
//          IFD0 and put back in a minimal Exif that holds nothing else, in JPEG, PNG (eXIf) and
//          WebP (EXIF). `tiff` = where the Exif proper starts, after "Exif\0\0" when it is there.
const readExifOrientation = (b: Uint8Array, tiff: number, end: number): number | null => {
    if (end - tiff < 8) return null;
    const little = b[tiff] === 0x49 && b[tiff + 1] === 0x49;
    const big = b[tiff] === 0x4D && b[tiff + 1] === 0x4D;
    if (!little && !big) return null;
    const u16 = (at: number) => little ? b[at] | (b[at + 1] << 8) : (b[at] << 8) | b[at + 1];
    const u32 = (at: number) => little
        ? (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16)) + b[at + 3] * 0x1000000
        : b[at] * 0x1000000 + ((b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]);
    if (u16(tiff + 2) !== 42) return null;
    const ifd = tiff + u32(tiff + 4);
    if (ifd + 2 > end) return null;
    const count = u16(ifd);
    for (let k = 0; k < count; k++) {
        const e = ifd + 2 + k * 12;
        if (e + 12 > end) return null;
        if (u16(e) === 0x0112 && u16(e + 2) === 3) {
            const v = u16(e + 8);
            return v >= 2 && v <= 8 ? v : null;
        }
    }
    return null;
};

// ITALIANO: la misura scritta in testa a un profilo colore ICC, o -1 se non e' un profilo che si usa
//           (meno di 132 byte, senza la firma 'acsp', misura fuori dai byte che ci sono). Chi lo usa
//           (skcms in Chromium, libpng) non legge niente dopo la misura: li' puo' viaggiare un testo.
// ENGLISH: the size written at the top of an ICC colour profile, or -1 if it is not a usable profile
//          (under 132 bytes, without the 'acsp' signature, size outside the bytes present). Whoever
//          uses it (skcms in Chromium, libpng) reads nothing after the size: a text can travel there.
const iccMisura = (p: Uint8Array): number => {
    if (p.length < 132 || ascii(p, 36, 4) !== 'acsp') return -1;
    const misura = be32(p, 0);
    return misura >= 132 && misura <= p.length ? misura : -1;
};

const minimalExif = (orientation: number): number[] => [
    0x4D, 0x4D, 0x00, 0x2A, 0x00, 0x00, 0x00, 0x08, // "MM", 42, IFD0 a 8 / at 8
    0x00, 0x01,                                     // una voce / one entry
    0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, orientation, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00,                         // nessun altro IFD / no next IFD
];
const minimalExifSegment = (orientation: number): number[] => [
    0xFF, 0xE1, 0x00, 0x22,
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00,             // "Exif\0\0"
    ...minimalExif(orientation),
];
// ITALIANO: l'Exif minimo di una parte eXIf (PNG) o EXIF (WebP), o null se la foto e' gia' dritta o l'Exif
//           non si legge. Li' "Exif\0\0" non ci dovrebbe essere, ma alcuni programmi lo scrivono.
// ENGLISH: the minimal Exif for an eXIf (PNG) or EXIF (WebP) part, or null when the photo is already
//          upright or the Exif cannot be read. "Exif\0\0" should not be there, but some programs write it.
const exifDiParte = (b: Uint8Array, da: number, a: number): Uint8Array | null => {
    const o = readExifOrientation(b, a - da >= 6 && ascii(b, da, 6) === 'Exif\0\0' ? da + 6 : da, a);
    return o === null ? null : new Uint8Array(minimalExif(o));
};

// ITALIANO: copia di un segmento con i soli primi `campi` byte dopo la lunghezza, che viene riscritta;
//           `zeri` = da dove azzerare (le misure della miniatura JFIF). Il file di partenza non cambia.
// ENGLISH: copy of a segment with only the first `campi` bytes after the length, which is rewritten;
//          `zeri` = where to start zeroing (the JFIF thumbnail size). The source file is not changed.
const soliCampi = (b: Uint8Array, i: number, campi: number, zeri = campi + 4): Uint8Array => {
    const s = b.slice(i, i + 4 + campi);
    s[2] = 0; s[3] = campi + 2;
    s.fill(0, zeri);
    return s;
};

// ITALIANO: il profilo colore di un JPEG sta in uno o piu' APP2 "ICC_PROFILE\0", ognuno con il suo numero
//           d'ordine e il totale (2 byte) prima del suo pezzo di profilo. libjpeg-turbo e Chromium
//           leggono solo quelli prima della prima scansione e li uniscono in ordine di numero; se i
//           numeri non tornano il profilo non si usa: libjpeg-turbo (jpeg_read_icc_profile) lo scarta
//           se un numero e' 0 o oltre il totale, se i totali non sono uguali, se un numero e' doppio o
//           manca, o se tutti i pezzi sono vuoti; Chromium (Skia) negli stessi casi. Allora, come nel
//           PNG, non parte nessun APP2 del profilo; lo stesso se il profilo unito non e' un profilo che
//           si usa (vedi iccMisura). Dopo la misura scritta del profilo non si legge niente: i byte in
//           piu' non partono. Gli APP2 tutti dopo la misura non partono e negli altri il totale scritto
//           diventa il numero dell'ultimo che resta: un APP2 con la sola intestazione farebbe scartare
//           il profilo a Chromium, che salta i pezzi vuoti e poi lo trova incompleto. Un APP2 vuoto
//           prima della fine del profilo resta com'e' (libjpeg-turbo lo usa, Skia no, come prima).
// ENGLISH: a JPEG's colour profile lies in one or more "ICC_PROFILE\0" APP2 segments, each with its
//          sequence number and the total (2 bytes) before its piece of the profile. libjpeg-turbo and
//          Chromium read only those before the first scan and join them in number order; if the
//          numbers do not add up the profile is not used: libjpeg-turbo (jpeg_read_icc_profile) drops
//          it if a number is 0 or beyond the total, if the totals are not equal, if a number is doubled
//          or missing, or if all the pieces are empty; Chromium (Skia) in the same cases. Then, as in
//          PNG, no APP2 of the profile is sent; the same if the joined profile is not a usable one (see
//          iccMisura). Nothing is read after the profile's written size: the extra bytes are not sent.
//          The APP2 segments entirely after the size are not sent and in the others the written total
//          becomes the number of the last one kept: an APP2 with only its header would make Chromium
//          drop the profile, since it skips empty pieces and then finds it incomplete. An empty APP2
//          before the end of the profile stays as it is (libjpeg-turbo uses it, Skia does not, as before).
type IccJpeg = { at: number; i: number; end: number };
const NIENTE = new Uint8Array(0);
const jpegIcc = (b: Uint8Array, out: Uint8Array[], pezzi: IccJpeg[]): void => {
    if (pezzi.length === 0) return;
    const via = (): void => { for (const p of pezzi) out[p.at] = NIENTE; };
    const quanti = b[pezzi[0].i + 17];
    const ordine: IccJpeg[] = [];
    for (const p of pezzi) {
        const n = b[p.i + 16];
        if (b[p.i + 17] !== quanti || n === 0 || n > quanti || ordine[n]) return via();
        ordine[n] = p;
    }
    for (let n = 1; n <= quanti; n++) if (!ordine[n]) return via();
    const misura = iccMisura(concat(ordine.slice(1).map(p => b.subarray(p.i + 18, p.end))));
    if (misura < 0) return via();
    // ITALIANO: l'ultimo APP2 che contiene byte prima della misura (non e' mai vuoto).
    // ENGLISH: the last APP2 holding bytes before the size (it is never empty).
    let ultimo = 0;
    for (let n = 1, at = 0; n <= quanti; n++) {
        if (at < misura) ultimo = n;
        at += ordine[n].end - ordine[n].i - 18;
    }
    let at = 0;
    for (let n = 1; n <= quanti; n++) {
        const p = ordine[n], lun = p.end - p.i - 18;
        if (n > ultimo) { out[p.at] = NIENTE; continue; }
        const tieni = Math.min(lun, misura - at);
        if (tieni < lun || ultimo < quanti) {
            const s = b.slice(p.i, p.i + 18 + tieni);
            s[2] = (16 + tieni) >> 8; s[3] = (16 + tieni) & 0xFF;
            s[17] = ultimo;
            out[p.at] = s;
        }
        at += lun;
    }
};

// ITALIANO: JPEG. Restano APP0 solo se JFIF, il profilo colore (APP2 ICC_PROFILE, fino alla sua misura:
//           vedi jpegIcc), APP14 solo se Adobe
//           (serve a decodificare i colori) e le parti dell'immagine; via APP1 (Exif, XMP), gli altri
//           APPn (Photoshop/IPTC, C2PA, dati dei produttori), i commenti, anche fra una scansione e
//           l'altra di un JPEG progressivo, e il DNL (chi disegna lo ignora). Di JFIF e Adobe partono
//           solo i campi che chi disegna legge (14 e 12 byte): la miniatura del JFIF (pixel non
//           compressi, magari della foto prima del ritaglio) e i byte in coda non partono. Quello
//           che segue la fine dell'immagine (foto secondarie, video delle "foto in movimento", dati
//           dei produttori) non si manda. Dei dati compressi parte solo quello che chi disegna legge
//           (vedi jpegScansione).
// ENGLISH: JPEG. Kept: APP0 only if JFIF, the colour profile (APP2 ICC_PROFILE, up to its size: see
//          jpegIcc), APP14 only if Adobe
//          (needed to decode the colours) and the parts of the image; removed: APP1 (Exif, XMP), the
//          other APPn (Photoshop/IPTC, C2PA, maker data), comments, also between the scans of a
//          progressive JPEG, and DNL (the decoder ignores it). Of JFIF and Adobe only the fields the
//          decoder reads go (14 and 12 bytes): the JFIF thumbnail (uncompressed pixels, maybe of the
//          photo before cropping) and any trailing bytes are not sent. What follows the end of the
//          image (secondary pictures, the video of "motion photos", maker data) is not sent. Of the
//          compressed data only what the decoder reads goes (see jpegScansione).
// ITALIANO: i marcatori riservati o di estensione (JPG 0xC8, DHP 0xDE, EXP 0xDF, JPG0-13 0xF0-0xFD,
//           RES 0x02-0xBF) e un secondo SOI: libjpeg-turbo (quella di Chromium) si ferma con un errore
//           su ognuno, quindi nessuno li vede disegnati. Possono pero' portare un testo: la foto non
//           parte (come un file rovinato) invece di mandarli interi.
// ENGLISH: reserved or extension markers (JPG 0xC8, DHP 0xDE, EXP 0xDF, JPG0-13 0xF0-0xFD, RES
//          0x02-0xBF) and a second SOI: libjpeg-turbo (Chromium's) stops with an error on each of them,
//          so nobody sees such a file drawn. They can carry a text though: the photo is not sent (like
//          a damaged file) instead of sending them whole.
const jpegMarcatoreRifiutato = (m: number): boolean =>
    m === 0xD8 || m === 0xC8 || m === 0xDE || m === 0xDF || (m >= 0xF0 && m <= 0xFD) || (m >= 0x02 && m <= 0xBF);
const stripJpeg = (b: Uint8Array): Uint8Array => {
    const out: Uint8Array[] = [b.subarray(0, 2)];
    let i = 2;
    let orientationDone = false;
    let scansione = false;             // prima scansione (SOS) gia' vista / first scan (SOS) already seen
    const icc: IccJpeg[] = [];
    const lettura = nuovaLetturaJpeg();
    while (true) {
        // ITALIANO: byte di troppo fra due parti: Chromium li salta, qui si saltano e non partono.
        // ENGLISH: extra bytes between two parts: Chromium skips them, here they are skipped and not sent.
        while (i < b.length && b[i] !== 0xFF) i++;
        if (i >= b.length) throw malformed();
        while (i + 1 < b.length && b[i + 1] === 0xFF) i++; // byte di riempimento / fill bytes
        if (i + 1 >= b.length) throw malformed();
        const m = b[i + 1];
        if (m === 0xD9) { out.push(b.subarray(i, i + 2)); break; }
        if ((m >= 0xD0 && m <= 0xD7) || m === 0x01) { out.push(b.subarray(i, i + 2)); i += 2; continue; }
        // ITALIANO: FF 00 fuori dai dati compressi non e' un marcatore: libjpeg lo scarta con i byte che
        //           seguono fino al prossimo FF. Prima veniva letto come una parte con la sua lunghezza
        //           e partiva intero; ora si salta come gli altri byte di troppo.
        // ENGLISH: FF 00 outside the compressed data is not a marker: libjpeg discards it with the bytes
        //          that follow up to the next FF. It used to be read as a part with its own length and
        //          sent whole; now it is skipped like the other extra bytes.
        if (m === 0x00) { i += 2; continue; }
        if (jpegMarcatoreRifiutato(m)) throw malformed();
        if (i + 4 > b.length) throw malformed();
        const len = (b[i + 2] << 8) | b[i + 3];
        const end = i + 2 + len;
        if (len < 2 || end > b.length) throw malformed();
        const isApp = m >= 0xE0 && m <= 0xEF;
        if (m === 0xE1) {
            if (!orientationDone && ascii(b, i + 4, 6) === 'Exif\0\0') {
                orientationDone = true;
                const o = readExifOrientation(b, i + 10, end);
                if (o !== null) out.push(new Uint8Array(minimalExifSegment(o)));
            }
        } else if (m === 0xE2) {
            // ITALIANO: un pezzo di profilo dopo la prima scansione, o senza numero e totale, nessuno lo legge.
            // ENGLISH: a profile piece after the first scan, or without number and total, is read by nobody.
            if (!scansione && len >= 16 && ascii(b, i + 4, 12) === 'ICC_PROFILE\0') { icc.push({ at: out.length, i, end }); out.push(b.subarray(i, end)); }
        } else if (m === 0xE0) {
            // ITALIANO: solo JFIF; via JFXX (miniatura), CIFF (proprietario e numero di serie), AVI1...
            //           Del JFIF una copia di 16 byte con la miniatura 0x0; uno piu' corto parte com'e'.
            // ENGLISH: JFIF only; JFXX (thumbnail), CIFF (owner and serial number), AVI1... removed.
            //          Of JFIF a 16-byte copy with a 0x0 thumbnail; a shorter one goes as it is.
            if (ascii(b, i + 4, 5) === 'JFIF\0') out.push(len >= 16 ? soliCampi(b, i, 14, 16) : b.subarray(i, end));
        } else if (m === 0xEE) {
            if (ascii(b, i + 4, 5) === 'Adobe') out.push(len >= 14 ? soliCampi(b, i, 12) : b.subarray(i, end));
        } else if (m === 0xFE || m === 0xDC || isApp) {
            // via / removed
        } else {
            out.push(b.subarray(i, end));
        }
        if (lettura.attiva) { try { jpegParte(lettura, b, m, i, end); } catch { lettura.attiva = false; } }
        i = end;
        if (m === 0xDA) {
            scansione = true;
            // ITALIANO: dati compressi: FF 00 e FF D0..D7 ne fanno parte, ogni altro FF xx e' il
            //           prossimo marcatore. Ne parte solo quello che chi disegna usa (jpegScansione);
            //           se non si sa leggere, tutto come prima. Se il file finisce qui (JPEG troncato)
            //           si manda cosi'.
            // ENGLISH: compressed data: FF 00 and FF D0..D7 belong to it, any other FF xx is the
            //          next marker. Only what the decoder uses goes (jpegScansione); if it cannot be
            //          read, all of it as before. If the file ends here (truncated JPEG) it is sent
            //          as it is.
            let j = i;
            while (j + 1 < b.length) {
                if (b[j] === 0xFF) {
                    const n = b[j + 1];
                    if (n === 0x00 || (n >= 0xD0 && n <= 0xD7)) { j += 2; continue; }
                    if (n === 0xFF) { j++; continue; }
                    break;
                }
                j++;
            }
            const fino = j + 1 >= b.length ? b.length : j;
            let tratti: number[] | null = null;
            if (lettura.attiva) { try { tratti = jpegScansione(lettura, b, i - len - 2, i, fino); } catch { lettura.attiva = false; } }
            if (tratti) for (let k = 0; k < tratti.length; k += 2) out.push(b.subarray(tratti[k], tratti[k + 1]));
            else out.push(b.subarray(i, fino));
            // ITALIANO: JPEG senza EOI con tutti i blocchi letti: il resto non parte e si chiude con EOI,
            //           come chi disegna fa da se' (prima partiva senza, con il resto del file).
            // ENGLISH: JPEG without EOI with all the blocks read: the rest is not sent and EOI closes it,
            //          as the decoder does on its own (it used to go without, with the rest of the file).
            if (fino === b.length) { if (tratti) out.push(FINE_JPEG); break; }
            i = j;
        }
    }
    jpegIcc(b, out, icc);
    return concat(out);
};

// =============================================================================================
// ITALIANO: DOVE FINISCONO DAVVERO I DATI COMPRESSI DI UN JPEG
//           I dati compressi di una scansione non hanno una misura scritta: chi disegna
//           (libjpeg-turbo, quella di Chromium) legge i codici di Huffman finche' non ha tutti i
//           blocchi della scansione (o dell'intervallo prima di una ripartenza RSTn) e poi salta,
//           senza errori, i byte che restano fino al marcatore dopo. Li' puo' viaggiare un testo:
//           prima di EOI, prima di un RSTn, fra due scansioni di un progressivo, o in fondo a un
//           JPEG senza EOI. Qui le scansioni si leggono davvero, come fa libjpeg-turbo, senza
//           ricostruire i pixel: base ed estesa (SOF0, SOF1) e progressiva (SOF2, anche il
//           raffinamento), con le ripartenze. Quello che resta dopo l'ultimo blocco non parte; le
//           foto normali partono identiche byte per byte (qualche vecchio programma lascia un byte
//           00 prima di EOI: chi disegna lo salta, qui non parte). Se qualcosa non torna (tabella mancante o
//           sbagliata, codice non valido, dati che finiscono prima dei blocchi, ripartenza mancante
//           o fuori posto, codifica aritmetica o senza perdita, altezza scritta dopo con DNL, foto
//           oltre il tetto di lavoro) da li' in poi si copia come prima: tutto fino al marcatore dopo.
// ENGLISH: WHERE A JPEG'S COMPRESSED DATA REALLY ENDS
//          A scan's compressed data has no written size: the decoder (libjpeg-turbo, Chromium's)
//          reads the Huffman codes until it has all the blocks of the scan (or of the interval
//          before a restart RSTn) and then skips, with no error, the bytes left up to the next
//          marker. A text can travel there: before EOI, before an RSTn, between two scans of a
//          progressive JPEG, or at the end of a JPEG without EOI. Here the scans are really read,
//          as libjpeg-turbo does, without rebuilding the pixels: baseline and extended (SOF0,
//          SOF1) and progressive (SOF2, refinement included), with the restarts. What is left
//          after the last block is not sent; normal photos go byte for byte identical (some old
//          programs leave a 00 byte before EOI: the decoder skips it, here it is not sent). If anything
//          does not add up (missing or wrong table, invalid code, data ending before the blocks,
//          missing or misplaced restart, arithmetic or lossless coding, height written later with
//          DNL, photo over the work cap) from there on it is copied as before: all up to the next
//          marker.
// =============================================================================================

// ITALIANO: il segno "da qui non si sa leggere: si copia come prima".
// ENGLISH: the mark "this cannot be read from here on: copy as before".
const NON_SO = { nonSo: true };
// ITALIANO: tetto al lavoro (blocchi letti in tutte le scansioni, circa 300 megapixel in 4:2:0 con
//           dieci scansioni) e alla memoria dello stato del raffinamento (8 byte per blocco).
// ENGLISH: cap on the work (blocks read in all the scans, about 300 megapixels in 4:2:0 with ten
//          scans) and on the memory of the refinement state (8 bytes per block).
const LAVORO_JPEG = 1 << 25;
const BLOCCHI_STATO_JPEG = 1 << 22;
const FINE_JPEG = new Uint8Array([0xFF, 0xD9]);

type JpegHuff = { veloce: Int32Array; max: Int32Array; scarto: Int32Array; valori: Uint8Array };
type JpegComp = { id: number; h: number; v: number; bw: number; bh: number; nonZero: Uint32Array | null };
type JpegLettura = {
    attiva: boolean;                    // false = si copia come prima / copy as before
    sof: number;                        // 0 = nessun SOF ancora / no SOF yet
    x: number; y: number; hmax: number; vmax: number;
    comps: JpegComp[];
    tabelle: (Uint8Array | null)[];     // DHT: 0-3 DC, 4-7 AC (16 conteggi + simboli / 16 counts + symbols)
    ri: number;                         // DRI: blocchi MCU fra due ripartenze / MCUs between two restarts
    lavoro: number;
};
const nuovaLetturaJpeg = (): JpegLettura => ({
    attiva: true, sof: 0, x: 0, y: 0, hmax: 1, vmax: 1, comps: [], tabelle: new Array(8).fill(null), ri: 0, lavoro: 0,
});

// ITALIANO: tabella di Huffman di una DHT, con i controlli di libjpeg-turbo (jpeg_make_d_derived_tbl):
//           un codice tutto a 1 o un codice che non ci sta nella sua lunghezza fanno fermare chi
//           disegna; un simbolo DC oltre 15 anche. Tabella veloce a 9 bit: (lunghezza << 8) | simbolo.
// ENGLISH: Huffman table of a DHT, with libjpeg-turbo's checks (jpeg_make_d_derived_tbl): an all-ones
//          code or a code that does not fit its length make the decoder stop; a DC symbol over 15
//          too. 9-bit fast table: (length << 8) | symbol.
const tabellaJpeg = (t: Uint8Array, dc: boolean): JpegHuff => {
    const valori = t.subarray(16);
    const max = new Int32Array(17).fill(-1), scarto = new Int32Array(17), veloce = new Int32Array(512);
    let codice = 0, k = 0;
    for (let l = 1; l <= 16; l++) {
        const c = t[l - 1];
        scarto[l] = k - codice;
        for (let j = 0; j < c; j++, k++, codice++) {
            if (l <= 9) { const da = codice << (9 - l); veloce.fill((l << 8) | valori[k], da, da + (1 << (9 - l))); }
        }
        if (c && codice >= 1 << l) throw NON_SO;
        if (c) max[l] = codice - 1;
        codice <<= 1;
    }
    if (dc) for (const s of valori) if (s > 15) throw NON_SO;
    return { veloce, max, scarto, valori };
};

// ITALIANO: lettore di bit dal piu' significativo, come libjpeg: FF 00 e' un byte FF (anche dopo altri
//           FF); un FF seguito da altro e' un marcatore e i dati finiscono li'. `fini` = dove finisce,
//           nel file, ognuno degli ultimi byte caricati (il loro 00 compreso).
// ENGLISH: bit reader, most significant bit first, as libjpeg: FF 00 is an FF byte (also after other
//          FFs); an FF followed by anything else is a marker and the data ends there. `fini` = where
//          each of the last bytes loaded ends in the file (its 00 included).
class LettoreJpeg {
    d: Uint8Array; p: number; lim: number; buf = 0; n = 0; caricati = 0; finiti = false;
    fini = new Int32Array(8);
    constructor(d: Uint8Array, da: number, lim: number) { this.d = d; this.p = da; this.lim = lim; }
    carica(): void {
        while (this.n <= 23 && !this.finiti) {
            if (this.p >= this.lim) { this.finiti = true; break; }
            const c = this.d[this.p];
            let dopo = this.p + 1;
            if (c === 0xFF) {
                while (dopo < this.lim && this.d[dopo] === 0xFF) dopo++;
                if (dopo >= this.lim || this.d[dopo] !== 0) { this.finiti = true; break; }
                dopo++;
            }
            this.p = dopo;
            this.buf = ((this.buf & ((1 << this.n) - 1)) << 8) | c;
            this.n += 8;
            this.fini[this.caricati++ & 7] = dopo;
        }
    }
    bits(k: number): number {
        if (k === 0) return 0;
        if (this.n < k) { this.carica(); if (this.n < k) throw NON_SO; }
        this.n -= k;
        return (this.buf >>> this.n) & ((1 << k) - 1);
    }
    salta(k: number): void { while (k > 16) { this.bits(16); k -= 16; } this.bits(k); }
    simbolo(h: JpegHuff): number {
        if (this.n < 9) this.carica();
        const e = this.n >= 9 ? h.veloce[(this.buf >>> (this.n - 9)) & 511] : h.veloce[(this.buf << (9 - this.n)) & 511];
        if (e && e >> 8 <= this.n) { this.n -= e >> 8; return e & 255; }
        let codice = 0;
        for (let l = 1; l <= 16; l++) {
            codice = (codice << 1) | this.bits(1);
            if (codice <= h.max[l]) return h.valori[codice + h.scarto[l]];
        }
        throw NON_SO;
    }
    // ITALIANO: dove finisce, nel file, l'ultimo byte di cui si e' usato almeno un bit (`da` se nessuno).
    // ENGLISH: where the last byte with at least one bit used ends in the file (`da` if none).
    fine(da: number): number {
        const usati = this.caricati * 8 - this.n;
        return usati === 0 ? da : this.fini[(((usati + 7) >> 3) - 1) & 7];
    }
}

const bitAccesi = (x: number): number => {
    x = x - ((x >>> 1) & 0x55555555);
    x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
    return Math.imul((x + (x >>> 4)) & 0x0F0F0F0F, 0x01010101) >>> 24;
};
// ITALIANO: i bit da `da` ad `a` (compresi) di una parola di 32 bit.
// ENGLISH: bits `da` to `a` (included) of a 32-bit word.
const tratto32 = (da: number, a: number): number => da > a ? 0 : (a >= 31 ? -1 : (1 << (a + 1)) - 1) & ~((1 << da) - 1);

// ITALIANO: le parti che servono a leggere le scansioni: DHT, DRI, SOF. Le altre non cambiano niente.
// ENGLISH: the parts needed to read the scans: DHT, DRI, SOF. The others change nothing.
const jpegParte = (st: JpegLettura, b: Uint8Array, m: number, i: number, end: number): void => {
    if (m === 0xC4) {
        let p = i + 4;
        while (p < end) {
            if (p + 17 > end || b[p] >> 4 > 1 || (b[p] & 15) > 3) throw NON_SO;
            let quanti = 0;
            for (let l = 1; l <= 16; l++) quanti += b[p + l];
            if (quanti > 256 || p + 17 + quanti > end) throw NON_SO;
            st.tabelle[(b[p] >> 4) * 4 + (b[p] & 15)] = b.slice(p + 1, p + 17 + quanti);
            p += 17 + quanti;
        }
    } else if (m === 0xDD) {
        if (end - i !== 6) throw NON_SO;
        st.ri = (b[i + 4] << 8) | b[i + 5];
    } else if (m === 0xCC || (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8)) {
        // ITALIANO: solo Huffman base, esteso e progressivo, e un solo SOF.
        // ENGLISH: only Huffman baseline, extended and progressive, and a single SOF.
        if (st.sof || m > 0xC2) throw NON_SO;
        if (end - i < 10) throw NON_SO;
        const nf = b[i + 9];
        if (nf < 1 || nf > 4 || end - i !== 10 + 3 * nf) throw NON_SO;
        st.y = (b[i + 5] << 8) | b[i + 6];
        st.x = (b[i + 7] << 8) | b[i + 8];
        if (!st.x || !st.y) throw NON_SO;
        for (let k = 0; k < nf; k++) {
            const id = b[i + 10 + 3 * k], h = b[i + 11 + 3 * k] >> 4, v = b[i + 11 + 3 * k] & 15;
            if (h < 1 || h > 4 || v < 1 || v > 4 || st.comps.some(c => c.id === id)) throw NON_SO;
            st.comps.push({ id, h, v, bw: 0, bh: 0, nonZero: null });
            st.hmax = Math.max(st.hmax, h); st.vmax = Math.max(st.vmax, v);
        }
        for (const c of st.comps) {
            c.bw = Math.ceil(st.x * c.h / (st.hmax * 8));
            c.bh = Math.ceil(st.y * c.v / (st.vmax * 8));
        }
        st.sof = m;
    }
};

// ITALIANO: legge una scansione (intestazione SOS in `testa`, dati da `da` fino a `fino`, il marcatore
//           dopo o la fine del file) e restituisce i tratti del file da mandare: i dati usati di ogni
//           intervallo e i suoi RSTn. Lancia NON_SO se qualcosa non torna.
// ENGLISH: reads one scan (SOS header at `testa`, data from `da` up to `fino`, the next marker or the
//          end of the file) and returns the stretches of the file to send: the data used by each
//          interval and its RSTn. Throws NON_SO if anything does not add up.
const jpegScansione = (st: JpegLettura, b: Uint8Array, testa: number, da: number, fino: number): number[] => {
    const ns = b[testa + 4];
    if (!st.sof || ns < 1 || ns > 4 || da - testa !== 8 + 2 * ns) throw NON_SO;
    const prog = st.sof === 0xC2;
    const ss = b[da - 3], se = b[da - 2], ah = b[da - 1] >> 4, al = b[da - 1] & 15;
    if (prog) {
        if (ss === 0 ? se !== 0 : se < ss || se > 63 || ns !== 1) throw NON_SO;
        if ((ah !== 0 && al !== ah - 1) || al > 13) throw NON_SO;
    } else if (ss !== 0 || se !== 63 || ah !== 0 || al !== 0) throw NON_SO;
    const tavola = (n: number, dc: boolean): JpegHuff => {
        const t = n < 4 ? st.tabelle[(dc ? 0 : 4) + n] : null;
        if (!t) throw NON_SO;
        return tabellaJpeg(t, dc);
    };
    const comps: JpegComp[] = [], dc: JpegHuff[] = [], ac: JpegHuff[] = [];
    let perMcu = 0;
    for (let k = 0; k < ns; k++) {
        const c = st.comps.find(x => x.id === b[testa + 5 + 2 * k]);
        if (!c || comps.includes(c)) throw NON_SO;
        comps.push(c);
        const t = b[testa + 6 + 2 * k];
        if (ss === 0 && ah === 0) dc.push(tavola(t >> 4, true));
        if (se > 0) ac.push(tavola(t & 15, false));
        perMcu += ns === 1 ? 1 : c.h * c.v;
    }
    if (perMcu > 10) throw NON_SO;
    const totale = ns === 1 ? comps[0].bw * comps[0].bh : Math.ceil(st.x / (8 * st.hmax)) * Math.ceil(st.y / (8 * st.vmax));
    st.lavoro += totale * perMcu;
    if (st.lavoro > LAVORO_JPEG) throw NON_SO;
    // ITALIANO: progressivo, coefficienti AC: quali sono gia' diversi da zero in ogni blocco (64 bit),
    //           perche' il raffinamento legge un bit di correzione per ognuno di loro.
    // ENGLISH: progressive, AC coefficients: which are already non-zero in each block (64 bits),
    //          since the refinement reads one correction bit for each of them.
    let nz: Uint32Array | null = null;
    if (prog && ss > 0) {
        const c = comps[0];
        if (c.bw * c.bh > BLOCCHI_STATO_JPEG) throw NON_SO;
        if (!c.nonZero) c.nonZero = new Uint32Array(c.bw * c.bh * 2);
        nz = c.nonZero;
    }
    const tratti: number[] = [];
    const tieni = (x: number, y: number): void => {
        if (tratti.length && tratti[tratti.length - 1] === x) tratti[tratti.length - 1] = y;
        else if (y > x) tratti.push(x, y);
    };
    let inizio = da, fatti = 0, intervallo = 0;
    while (true) {
        const r = new LettoreJpeg(b, inizio, fino);
        const finoA = st.ri > 0 ? Math.min(totale, fatti + st.ri) : totale;
        let eobrun = 0;
        for (; fatti < finoA; fatti++) {
            if (!prog) {
                // ITALIANO: base: per ogni blocco il DC e poi gli AC fino a EOB, come decode_mcu di libjpeg.
                // ENGLISH: baseline: for each block the DC and then the ACs up to EOB, as libjpeg's decode_mcu.
                for (let q = 0; q < ns; q++) {
                    const c = comps[q], n = ns === 1 ? 1 : c.h * c.v;
                    for (let blocco = 0; blocco < n; blocco++) {
                        r.bits(r.simbolo(dc[q]));
                        for (let k = 1; k < 64; k++) {
                            const rs = r.simbolo(ac[q]), s = rs & 15;
                            if (s) { k += rs >> 4; r.bits(s); }
                            else { if (rs !== 0xF0) break; k += 15; }
                        }
                    }
                }
            } else if (ss === 0) {
                // ITALIANO: progressivo, DC: primo passaggio (codice + bit) o raffinamento (un bit).
                // ENGLISH: progressive, DC: first pass (code + bits) or refinement (one bit).
                for (let q = 0; q < ns; q++) {
                    const n = ns === 1 ? 1 : comps[q].h * comps[q].v;
                    for (let blocco = 0; blocco < n; blocco++) r.bits(ah === 0 ? r.simbolo(dc[q]) : 1);
                }
            } else if (ah === 0) {
                // ITALIANO: progressivo, AC primo passaggio (decode_mcu_AC_first), con le serie di EOB.
                // ENGLISH: progressive, AC first pass (decode_mcu_AC_first), with the EOB runs.
                if (eobrun > 0) { eobrun--; continue; }
                for (let k = ss; k <= se; k++) {
                    const rs = r.simbolo(ac[0]), run = rs >> 4, s = rs & 15;
                    if (s) {
                        k += run;
                        if (k > se) throw NON_SO;
                        r.bits(s);
                        nz![2 * fatti + (k >> 5)] |= 1 << (k & 31);
                    } else if (run === 15) k += 15;
                    else { eobrun = (1 << run) + r.bits(run) - 1; break; }
                }
            } else {
                // ITALIANO: progressivo, AC raffinamento (decode_mcu_AC_refine): un bit di correzione
                //           per ogni coefficiente gia' diverso da zero che si attraversa.
                // ENGLISH: progressive, AC refinement (decode_mcu_AC_refine): one correction bit for
                //          each already non-zero coefficient crossed.
                let k = ss;
                if (eobrun === 0) {
                    for (; k <= se; k++) {
                        const rs = r.simbolo(ac[0]), s = rs & 15;
                        let run = rs >> 4;
                        if (s) { if (s !== 1) throw NON_SO; r.bits(1); }
                        else if (run !== 15) { eobrun = (1 << run) + r.bits(run); break; }
                        do {
                            if ((nz![2 * fatti + (k >> 5)] >>> (k & 31)) & 1) r.bits(1);
                            else if (--run < 0) break;
                            k++;
                        } while (k <= se);
                        if (s) {
                            if (k > se) throw NON_SO;
                            nz![2 * fatti + (k >> 5)] |= 1 << (k & 31);
                        }
                    }
                }
                if (eobrun > 0) {
                    r.salta(bitAccesi(nz![2 * fatti] & tratto32(k, Math.min(se, 31)))
                        + bitAccesi(nz![2 * fatti + 1] & tratto32(Math.max(k, 32) - 32, se - 32)));
                    eobrun--;
                }
            }
        }
        const usata = r.fine(inizio);
        tieni(inizio, usata);
        if (fatti >= totale) return tratti;
        // ITALIANO: il prossimo marcatore, come next_marker di libjpeg (FF 00 non lo e'): deve essere
        //           la ripartenza col numero giusto.
        // ENGLISH: the next marker, as libjpeg's next_marker (FF 00 is not one): it must be the restart
        //          with the right number.
        let q = usata, m = -1;
        while (q < fino) {
            if (b[q] !== 0xFF) { q++; continue; }
            let w = q + 1;
            while (w < b.length && b[w] === 0xFF) w++;
            if (w >= b.length) break;
            if (b[w] === 0x00) { q = w + 1; continue; }
            m = b[w]; q = w;
            break;
        }
        if (m !== (0xD0 | (intervallo & 7))) throw NON_SO;
        tieni(q - 1, q + 1);
        inizio = q + 1;
        intervallo++;
    }
};

// =============================================================================================
// ITALIANO: DOVE FINISCONO DAVVERO I DATI DELL'IMMAGINE
//           I pixel di PNG e WebP sono flussi compressi senza una misura scritta in testa: chi
//           disegna legge il flusso fino alla sua fine e ignora i byte che restano nella parte (o le
//           parti IDAT dopo la fine), dove puo' quindi viaggiare un testo. Qui il flusso si legge
//           davvero, come fanno zlib (PNG) e libwebp (WebP), senza ricostruire i pixel, per sapere
//           quanti byte usa chi disegna; quello che resta non parte. Un flusso dei pixel rovinato (o una
//           VP8 tagliata) fa fermare chi disegna: la foto non parte. Un flusso zlib o VP8L che finisce
//           con il file (copia interrotta) parte intero: ogni suo byte e' un dato compresso.
// ENGLISH: WHERE THE PICTURE DATA REALLY ENDS
//          The pixels of PNG and WebP are compressed streams with no size written at the top: the
//          decoder reads the stream up to its end and ignores the bytes left in the part (or the IDAT
//          parts after the end), where a text can therefore travel. Here the stream is really read,
//          as zlib (PNG) and libwebp (WebP) do, without rebuilding the pixels, to know how many bytes
//          the decoder uses; what is left is not sent. A damaged pixel stream (or a cut VP8) makes the
//          decoder stop: the photo is not sent. A zlib or VP8L stream that ends with the file (cut-off
//          copy) is sent whole: each of its bytes is compressed data.
// =============================================================================================

// ITALIANO: il segno "i dati sono finiti prima della fine del flusso".
// ENGLISH: the mark "the data ended before the end of the stream".
const FINITI = { finiti: true };

// ITALIANO: lettore di bit dal meno significativo (deflate e VP8L leggono cosi').
// ENGLISH: bit reader, least significant bit first (deflate and VP8L read this way).
class LettoreBit {
    d: Uint8Array; p: number; inizio: number; fine: number; buf = 0; n = 0;
    constructor(d: Uint8Array, da: number, a: number) { this.d = d; this.p = da; this.inizio = da; this.fine = a; }
    carica(k: number): boolean {
        while (this.n < k) {
            if (this.p >= this.fine) return false;
            this.buf |= this.d[this.p++] << this.n;
            this.n += 8;
        }
        return true;
    }
    leggi(k: number): number {
        if (k === 0) return 0;
        if (!this.carica(k)) throw FINITI;
        const v = this.buf & ((1 << k) - 1);
        this.buf >>>= k;
        this.n -= k;
        return v;
    }
    // ITALIANO: al byte intero successivo (deflate, blocchi non compressi); i byte gia' caricati tornano indietro.
    // ENGLISH: to the next whole byte (deflate, stored blocks); the bytes already loaded go back.
    allinea(): void { this.buf >>>= this.n & 7; this.n -= this.n & 7; this.p -= this.n >> 3; this.buf = 0; this.n = 0; }
    usati(): number { return (this.p - this.inizio) * 8 - this.n; }
}

// ITALIANO: codice di Huffman canonico dalle lunghezze (come deflate e VP8L). `modo`: 'deflate' ammette,
//           come zlib, un codice incompleto solo se ha un unico simbolo lungo 1, o nessun simbolo;
//           'lunghezze' (il codice delle lunghezze di deflate) mai; 'vp8l' (libwebp) un unico simbolo
//           di qualunque lunghezza diventa un codice da 0 bit, gli altri devono essere completi.
//           null = codice non valido (chi disegna si ferma).
// ENGLISH: canonical Huffman code from the lengths (as deflate and VP8L). `modo`: 'deflate' accepts, as
//          zlib, an incomplete code only with a single symbol of length 1, or no symbol; 'lunghezze'
//          (deflate's code-length code) never; 'vp8l' (libwebp) a single symbol of any length becomes a
//          0-bit code, the others must be complete. null = invalid code (the decoder stops).
// ITALIANO: la tabella veloce ha 2^bit voci, con bit = la lunghezza massima del codice (al piu' 9): un
//           codice di 1 bit ne ha 2, non 512. `soloControllo` = si controlla soltanto che il codice
//           sia valido, senza costruire niente (i gruppi di codici VP8L che nessuna zona usa).
// ENGLISH: the fast table has 2^bits entries, with bits = the longest code length (at most 9): a 1-bit
//          code has 2, not 512. `soloControllo` = only check that the code is valid, building nothing
//          (the VP8L code groups no area uses).
type Huffman = { veloce: Int32Array; conta: Int32Array; simboli: Int32Array; max: number; bits: number; unico: number };
const VELOCE = 9;
const NESSUNA = new Int32Array(0);
const costruisciHuffman = (lun: ArrayLike<number>, n: number, modo: 'deflate' | 'lunghezze' | 'vp8l', soloControllo = false): Huffman | null => {
    const conta = new Int32Array(16);
    let quanti = 0, ultimo = -1, max = 0;
    for (let s = 0; s < n; s++) {
        const l = lun[s];
        if (!l) continue;
        if (l > 15) return null;
        conta[l]++; quanti++; ultimo = s;
        if (l > max) max = l;
    }
    if (quanti === 0) return modo === 'deflate' ? { veloce: NESSUNA, conta, simboli: NESSUNA, max: 0, bits: 0, unico: -1 } : null;
    if (modo === 'vp8l' && quanti === 1) return { veloce: NESSUNA, conta, simboli: NESSUNA, max: 0, bits: 0, unico: ultimo };
    let resto = 1;
    for (let l = 1; l <= 15; l++) { resto = resto * 2 - conta[l]; if (resto < 0) return null; }
    if (resto > 0 && !(modo === 'deflate' && max === 1)) return null;
    if (soloControllo) return { veloce: NESSUNA, conta, simboli: NESSUNA, max, bits: 0, unico: -1 };
    const inizio = new Int32Array(16);
    for (let l = 1; l < 15; l++) inizio[l + 1] = inizio[l] + conta[l];
    const simboli = new Int32Array(quanti);
    for (let s = 0; s < n; s++) if (lun[s]) simboli[inizio[lun[s]]++] = s;
    const bits = Math.min(max, VELOCE);
    const veloce = new Int32Array(1 << bits).fill(-1);
    let codice = 0, k = 0;
    for (let l = 1; l <= max; l++) {
        for (let j = 0; j < conta[l]; j++, k++, codice++) {
            if (l > bits) continue;
            let inv = 0;
            for (let b = 0; b < l; b++) inv |= ((codice >> b) & 1) << (l - 1 - b);
            for (let x = inv; x < (1 << bits); x += 1 << l) veloce[x] = (simboli[k] << 4) | l;
        }
        codice <<= 1;
    }
    return { veloce, conta, simboli, max, bits, unico: -1 };
};
const simbolo = (r: LettoreBit, h: Huffman): number => {
    if (h.max === 0) { if (h.unico >= 0) return h.unico; throw malformed(); }
    if (r.carica(h.bits)) {
        const e = h.veloce[r.buf & ((1 << h.bits) - 1)];
        if (e >= 0) { r.buf >>>= e & 15; r.n -= e & 15; return e >> 4; }
    }
    // ITALIANO: codice lungo, o pochi bit rimasti: un bit alla volta.
    // ENGLISH: long code, or few bits left: one bit at a time.
    let codice = 0, primo = 0, indice = 0;
    for (let l = 1; l <= 15; l++) {
        codice |= r.leggi(1);
        const c = h.conta[l];
        if (codice - c < primo) return h.simboli[indice + codice - primo];
        indice += c; primo += c; primo <<= 1; codice <<= 1;
    }
    throw malformed();
};

// ---------------------------------------------------------------------------------------------
// zlib (PNG: IDAT, fdAT, iCCP)
// ---------------------------------------------------------------------------------------------
const LUN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LUN_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const ORDINE_LUNGHEZZE = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
let huffmanFissi: [Huffman, Huffman] | null = null;
const fissi = (): [Huffman, Huffman] => {
    if (!huffmanFissi) {
        const l = new Uint8Array(288);
        l.fill(8, 0, 144); l.fill(9, 144, 256); l.fill(7, 256, 280); l.fill(8, 280, 288);
        huffmanFissi = [costruisciHuffman(l, 288, 'deflate')!, costruisciHuffman(new Uint8Array(32).fill(5), 32, 'deflate')!];
    }
    return huffmanFissi;
};
// ITALIANO: legge un flusso zlib. fine = byte usati (con il controllo finale di 4 byte), -1 se i dati
//           finiscono prima della fine del flusso; uscita = byte decompressi. Piu' di `limite` byte
//           decompressi: chi disegna non li usa, ma qui non si sanno togliere (la foto non parte).
//           Con `conDati` restituisce anche i byte decompressi (il profilo colore, piccolo).
// ENGLISH: reads a zlib stream. fine = bytes used (with the final 4-byte check), -1 if the data ends
//          before the end of the stream; uscita = decompressed bytes. More than `limite` decompressed
//          bytes: the decoder does not use them, but they cannot be removed here (the photo is not
//          sent). With `conDati` it also returns the decompressed bytes (the colour profile, small).
type Zlib = { fine: number; uscita: number; dati: Uint8Array | null };
const leggiZlib = (d: Uint8Array, limite: number, conDati: boolean): Zlib => {
    const r = new LettoreBit(d, 0, d.length);
    let uscita = 0;
    let dati: Uint8Array | null = conDati ? new Uint8Array(4096) : null;
    const spazio = (k: number) => {
        if (uscita + k > limite) throw nonPulibile();
        if (dati && uscita + k > dati.length) { const x = new Uint8Array(Math.max(dati.length * 2, uscita + k)); x.set(dati); dati = x; }
    };
    try {
        if (d.length < 2) throw FINITI;
        const cmf = d[0], flg = d[1];
        if ((cmf & 15) !== 8 || cmf >> 4 > 7 || ((cmf << 8) | flg) % 31 !== 0 || (flg & 0x20)) throw malformed();
        r.p = 2;
        let ultimo = 0;
        do {
            ultimo = r.leggi(1);
            const tipo = r.leggi(2);
            if (tipo === 0) {
                r.allinea();
                if (r.p + 4 > r.fine) throw FINITI;
                const len = d[r.p] | (d[r.p + 1] << 8);
                if (len !== (~(d[r.p + 2] | (d[r.p + 3] << 8)) & 0xFFFF)) throw malformed();
                r.p += 4;
                const ci = Math.min(len, r.fine - r.p);
                spazio(ci);
                if (dati) dati.set(d.subarray(r.p, r.p + ci), uscita);
                uscita += ci; r.p += ci;
                if (ci < len) throw FINITI;
            } else if (tipo === 1 || tipo === 2) {
                let lit: Huffman, dist: Huffman;
                if (tipo === 1) [lit, dist] = fissi();
                else {
                    const hlit = r.leggi(5) + 257, hdist = r.leggi(5) + 1, hclen = r.leggi(4) + 4;
                    if (hlit > 286 || hdist > 30) throw malformed();
                    const cl = new Uint8Array(19);
                    for (let k = 0; k < hclen; k++) cl[ORDINE_LUNGHEZZE[k]] = r.leggi(3);
                    const hcl = costruisciHuffman(cl, 19, 'lunghezze');
                    if (!hcl) throw malformed();
                    const lun = new Uint8Array(hlit + hdist);
                    for (let k = 0; k < hlit + hdist;) {
                        const s = simbolo(r, hcl);
                        if (s < 16) { lun[k++] = s; continue; }
                        let v = 0, rip: number;
                        if (s === 16) { if (k === 0) throw malformed(); v = lun[k - 1]; rip = 3 + r.leggi(2); }
                        else if (s === 17) rip = 3 + r.leggi(3);
                        else rip = 11 + r.leggi(7);
                        if (k + rip > hlit + hdist) throw malformed();
                        lun.fill(v, k, k + rip); k += rip;
                    }
                    if (lun[256] === 0) throw malformed();
                    const l = costruisciHuffman(lun.subarray(0, hlit), hlit, 'deflate');
                    const dd = costruisciHuffman(lun.subarray(hlit), hdist, 'deflate');
                    if (!l || !dd) throw malformed();
                    lit = l; dist = dd;
                }
                while (true) {
                    const s = simbolo(r, lit);
                    if (s < 256) { spazio(1); if (dati) dati[uscita] = s; uscita++; continue; }
                    if (s === 256) break;
                    if (s > 285) throw malformed();
                    const len = LUN_BASE[s - 257] + r.leggi(LUN_EXTRA[s - 257]);
                    const ds = simbolo(r, dist);
                    if (ds > 29) throw malformed();
                    const dd = DIST_BASE[ds] + r.leggi(DIST_EXTRA[ds]);
                    if (dd > uscita) throw malformed();
                    spazio(len);
                    if (dati) for (let k = 0; k < len; k++) dati[uscita + k] = dati[uscita + k - dd];
                    uscita += len;
                }
            } else throw malformed();
        } while (!ultimo);
        r.allinea();
        return { fine: Math.min(r.p + 4, d.length), uscita, dati: dati ? dati.subarray(0, uscita) : null };
    } catch (e) {
        if (e === FINITI) return { fine: -1, uscita, dati: dati ? dati.subarray(0, uscita) : null };
        throw e;
    }
};
// ITALIANO: un flusso zlib nuovo con i byte non compressi (blocchi "stored"): per il profilo colore
//           da cui si e' tolto qualcosa. Piu' grande, ma chi disegna legge gli stessi byte.
// ENGLISH: a new zlib stream with the bytes uncompressed ("stored" blocks): for the colour profile
//          something was removed from. Bigger, but the decoder reads the same bytes.
const zlibSenzaCompressione = (d: Uint8Array): Uint8Array => {
    const blocchi = Math.max(1, Math.ceil(d.length / 65535));
    const out = new Uint8Array(2 + blocchi * 5 + d.length + 4);
    out[0] = 0x78; out[1] = 0x01;
    let at = 2, a = 1, b = 0;
    for (let k = 0; k < blocchi; k++) {
        const pezzo = d.subarray(k * 65535, Math.min(d.length, (k + 1) * 65535));
        out[at++] = k === blocchi - 1 ? 1 : 0;
        out[at++] = pezzo.length & 0xFF; out[at++] = pezzo.length >> 8;
        out[at++] = ~pezzo.length & 0xFF; out[at++] = (~pezzo.length >> 8) & 0xFF;
        out.set(pezzo, at); at += pezzo.length;
    }
    for (let k = 0; k < d.length; k++) { a = (a + d[k]) % 65521; b = (b + a) % 65521; }
    const adler = (b * 65536 + a) >>> 0;
    out[at] = adler >>> 24; out[at + 1] = (adler >>> 16) & 0xFF; out[at + 2] = (adler >>> 8) & 0xFF; out[at + 3] = adler & 0xFF;
    return out;
};

// ---------------------------------------------------------------------------------------------
// VP8L (WebP senza perdita, e l'alfa compressa di ALPH) / VP8L (lossless WebP, and ALPH's compressed alpha)
// ---------------------------------------------------------------------------------------------
// ITALIANO: si segue libwebp 1.6 (vp8l_dec.c): trasformazioni, cache dei colori, codici di Huffman
//           (anche per zone, con la loro immagine), poi un simbolo per ogni pixel. Dei pixel serve
//           solo il conto, tranne nell'immagine delle zone, che dice quale codice usare.
// ENGLISH: libwebp 1.6 (vp8l_dec.c) is followed: transforms, colour cache, Huffman codes (also per
//          area, with their image), then a symbol for each pixel. Of the pixels only the count is
//          needed, except in the area image, which says which code to use.
const VP8L_ORDINE = [17, 18, 0, 1, 2, 3, 4, 5, 16, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
// ITALIANO: le distanze brevi in due dimensioni (kCodeToPlane): decine = righe, unita' = 8 - colonne.
// ENGLISH: the short two-dimensional distances (kCodeToPlane): tens = rows, units = 8 - columns.
const VP8L_PIANO = [
    0x18, 0x07, 0x17, 0x19, 0x28, 0x06, 0x27, 0x29, 0x16, 0x1a, 0x26, 0x2a, 0x38, 0x05, 0x37, 0x39, 0x15, 0x1b, 0x36, 0x3a,
    0x25, 0x2b, 0x48, 0x04, 0x47, 0x49, 0x14, 0x1c, 0x35, 0x3b, 0x46, 0x4a, 0x24, 0x2c, 0x58, 0x45, 0x4b, 0x34, 0x3c, 0x03,
    0x57, 0x59, 0x13, 0x1d, 0x56, 0x5a, 0x23, 0x2d, 0x44, 0x4c, 0x55, 0x5b, 0x33, 0x3d, 0x68, 0x02, 0x67, 0x69, 0x12, 0x1e,
    0x66, 0x6a, 0x22, 0x2e, 0x54, 0x5c, 0x43, 0x4d, 0x65, 0x6b, 0x32, 0x3e, 0x78, 0x01, 0x77, 0x79, 0x53, 0x5d, 0x11, 0x1f,
    0x64, 0x6c, 0x42, 0x4e, 0x76, 0x7a, 0x21, 0x2f, 0x75, 0x7b, 0x31, 0x3f, 0x63, 0x6d, 0x52, 0x5e, 0x00, 0x74, 0x7c, 0x41,
    0x4f, 0x10, 0x20, 0x62, 0x6e, 0x30, 0x73, 0x7d, 0x51, 0x5f, 0x40, 0x72, 0x7e, 0x61, 0x6f, 0x50, 0x71, 0x7f, 0x60, 0x70,
];
// ITALIANO: TETTO AL LAVORO. Pochi byte di VP8L possono descrivere un'immagine di 16384 x 16384 pixel
//           (o tanti fotogrammi cosi') con codici che non leggono bit, o 65536 gruppi di codici: la
//           lettura teneva occupata la finestra per secondi o minuti, o centinaia di MB di memoria.
//           Ora i tratti di pixel che non leggono bit si saltano in un colpo, e il lavoro di tutta la
//           foto (simboli degli alfabeti letti, voci delle tabelle, pixel letti uno per uno o a
//           tratti, pixel delle immagini di servizio, contati PRIMA di crearle) ha un tetto che cresce
//           con il file: 2^24 piu' 32 per byte, al piu' 2^27. Oltre, la foto non parte (dati nascosti
//           che non si sanno togliere). Le foto vere restano sotto: un WebP senza perdita di 6000 x 4000
//           (9 MB) ne usa il 13%, uno animato di 23 MB fra il 26 e il 33% (meno di 2 per byte), uno di
//           16383 x 16383 quasi tutto di un colore lo 0,8%. Le tabelle dei codici di un'immagine hanno
//           un tetto loro (2^23 voci, 32 MB; le foto vere ne usano al piu' 135000).
// ENGLISH: WORK CAP. A few VP8L bytes can describe a 16384 x 16384 pixel image (or many such frames)
//          with codes that read no bits, or 65536 code groups: reading them kept the window busy for
//          seconds or minutes, or took hundreds of MB of memory. Now the pixel runs that read no bits
//          are skipped at once, and the work of the whole photo (alphabet symbols read, table entries,
//          pixels read one by one or in runs, pixels of the service images, counted BEFORE they are
//          created) has a cap that grows with the file: 2^24 plus 32 per byte, at most 2^27. Beyond it
//          the photo is not sent (hidden data that cannot be removed). Real photos stay below: a 6000 x
//          4000 lossless WebP (9 MB) uses 13% of it, a 23 MB animated one 26 to 33% (under 2 per byte),
//          a 16383 x 16383 one almost all of one colour 0.8%. The code tables of one image have a cap
//          of their own (2^23 entries, 32 MB; real photos use at most 135000).
const VP8L_LAVORO_MAX = 1 << 27;
const VP8L_LAVORO_BASE = 1 << 24;
const VP8L_LAVORO_PER_BYTE = 32;
const VP8L_VOCI_MAX = 1 << 23;
let vp8lFatto = 0, vp8lTetto = VP8L_LAVORO_MAX;
const vp8lLavoro = (n: number): void => { vp8lFatto += n; if (vp8lFatto > vp8lTetto) throw nonPulibile(); };
const sottocampione = (n: number, bits: number): number => Math.floor((n + (1 << bits) - 1) / (1 << bits));
const vp8lCopia = (r: LettoreBit, s: number): number => {
    if (s < 4) return s + 1;
    const e = (s - 2) >> 1;
    return ((2 + (s & 1)) << e) + r.leggi(e) + 1;
};
// ITALIANO: un codice "semplice" (uno o due simboli lunghi 1) si costruisce subito, senza le lunghezze
//           di tutto l'alfabeto: e' il caso di migliaia di gruppi di codici in pochi byte.
// ENGLISH: a "simple" code (one or two symbols of length 1) is built at once, without the lengths of the
//          whole alphabet: the case of thousands of code groups in a few bytes.
const vp8lSemplice = (simboli: number[]): Huffman | null => {
    const conta = new Int32Array(16);
    if (simboli.length === 0) return null;
    if (simboli.length === 1) return { veloce: NESSUNA, conta, simboli: NESSUNA, max: 0, bits: 0, unico: simboli[0] };
    conta[1] = 2;
    const [a, z] = simboli[0] < simboli[1] ? simboli : [simboli[1], simboli[0]];
    return { veloce: Int32Array.of((a << 4) | 1, (z << 4) | 1), conta, simboli: Int32Array.of(a, z), max: 1, bits: 1, unico: -1 };
};
const vp8lCodice = (r: LettoreBit, alfabeto: number, tieni: boolean): Huffman => {
    if (r.leggi(1)) {
        vp8lLavoro(1);
        const quanti = r.leggi(1) + 1;
        const s0 = r.leggi(r.leggi(1) === 0 ? 1 : 8);
        const s1 = quanti === 2 ? r.leggi(8) : -1;
        const simboli = [s0, s1].filter((s, k) => s >= 0 && s < alfabeto && (k === 0 || s !== s0));
        const h = vp8lSemplice(simboli);
        if (!h) throw malformed();
        return h;
    }
    vp8lLavoro(alfabeto);
    const lun = new Uint8Array(alfabeto);
    {
        const cl = new Uint8Array(19);
        const n = r.leggi(4) + 4;
        for (let k = 0; k < n; k++) cl[VP8L_ORDINE[k]] = r.leggi(3);
        const hcl = costruisciHuffman(cl, 19, 'vp8l');
        if (!hcl) throw malformed();
        let max = alfabeto;
        if (r.leggi(1)) { max = 2 + r.leggi(2 + 2 * r.leggi(3)); if (max > alfabeto) throw malformed(); }
        let prec = 8;
        for (let s = 0; s < alfabeto;) {
            if (max-- === 0) break;
            const c = simbolo(r, hcl);
            if (c < 16) { lun[s++] = c; if (c) prec = c; continue; }
            let rip = c === 16 ? 3 + r.leggi(2) : c === 17 ? 3 + r.leggi(3) : 11 + r.leggi(7);
            if (s + rip > alfabeto) throw malformed();
            const v = c === 16 ? prec : 0;
            while (rip-- > 0) lun[s++] = v;
        }
    }
    const h = costruisciHuffman(lun, alfabeto, 'vp8l', !tieni);
    if (!h) throw malformed();
    return h;
};
// ITALIANO: un'immagine VP8L (livello 0 = l'immagine vera, con trasformazioni e codici per zone; le
//           altre sono immagini di servizio, di cui si restituiscono i valori).
// ENGLISH: a VP8L image (level 0 = the real image, with transforms and per-area codes; the others are
//          service images, whose values are returned).
const vp8lImmagine = (r: LettoreBit, w: number, h: number, livello0: boolean): Uint32Array | null => {
    let lx = w;
    if (livello0) {
        let viste = 0;
        while (r.leggi(1)) {
            const t = r.leggi(2);
            if (viste & (1 << t)) throw malformed();
            viste |= 1 << t;
            if (t === 0 || t === 1) { const bits = r.leggi(3) + 2; vp8lImmagine(r, sottocampione(lx, bits), sottocampione(h, bits), false); }
            else if (t === 3) {
                const colori = r.leggi(8) + 1;
                vp8lImmagine(r, colori, 1, false);
                lx = sottocampione(lx, colori > 16 ? 0 : colori > 4 ? 1 : colori > 2 ? 2 : 3);
            }
        }
    }
    let cache = 0;
    if (r.leggi(1)) { cache = r.leggi(4); if (cache < 1 || cache > 11) throw malformed(); }
    let zone: Uint32Array | null = null, precisione = 0, zx = 0, gruppi = 1;
    if (livello0 && r.leggi(1)) {
        precisione = r.leggi(3) + 2;
        zx = sottocampione(lx, precisione);
        zone = vp8lImmagine(r, zx, sottocampione(h, precisione), false)!;
        for (let k = 0; k < zone.length; k++) { zone[k] = (zone[k] >>> 8) & 0xFFFF; if (zone[k] + 1 > gruppi) gruppi = zone[k] + 1; }
    }
    // ITALIANO: come libwebp, i codici di un gruppo che nessuna zona usa si leggono e si controllano, ma
    //           le loro tabelle non si costruiscono; quelle dei gruppi usati hanno un tetto (VP8L_VOCI_MAX).
    // ENGLISH: as libwebp does, the codes of a group no area uses are read and checked, but their tables
    //          are not built; those of the used groups have a cap (VP8L_VOCI_MAX).
    const usati = new Uint8Array(gruppi);
    if (zone) for (let k = 0; k < zone.length; k++) usati[zone[k]] = 1;
    else usati[0] = 1;
    const verdi = 280 + (cache ? 1 << cache : 0);
    const codici: Huffman[][] = new Array(gruppi);
    // ITALIANO: per ogni gruppo, il pixel che i suoi codici danno senza leggere nemmeno un bit (tutti a
    //           un solo simbolo, di colore o della cache), o -1.
    // ENGLISH: for each group, the pixel its codes give without reading a single bit (all with a single
    //          symbol, a colour or a cache one), or -1.
    const fissi = new Float64Array(gruppi).fill(-1);
    let voci = 0;
    for (let g = 0; g < gruppi; g++) {
        const tieni = usati[g] === 1;
        const c = [vp8lCodice(r, verdi, tieni), vp8lCodice(r, 256, tieni), vp8lCodice(r, 256, tieni), vp8lCodice(r, 256, tieni), vp8lCodice(r, 40, tieni)];
        if (!tieni) continue;
        for (const x of c) voci += x.veloce.length + x.simboli.length;
        if (voci > VP8L_VOCI_MAX) throw nonPulibile();
        codici[g] = c;
        if (c[0].max === 0 && c[0].unico < 256 && c[1].max === 0 && c[2].max === 0 && c[3].max === 0)
            fissi[g] = ((c[3].unico << 24) | (c[1].unico << 16) | (c[0].unico << 8) | c[2].unico) >>> 0;
        else if (c[0].max === 0 && c[0].unico >= 280 && livello0) fissi[g] = 0;
    }
    vp8lLavoro(voci);
    const totale = lx * h;
    if (!livello0) vp8lLavoro(totale);
    const valori = livello0 ? null : new Uint32Array(totale);
    const tabella = valori && cache ? new Uint32Array(1 << cache) : null;
    let pos = 0, x = 0, y = 0, inseriti = 0;
    while (pos < totale) {
        vp8lLavoro(1);
        const gi = zone ? zone[(y >> precisione) * zx + (x >> precisione)] : 0;
        // ITALIANO: un tratto di pixel che non legge bit (una zona tutta di un colore, anche enorme): si
        //           salta in un colpo, fino alla fine della zona nella riga (o dell'immagine, senza zone).
        // ENGLISH: a run of pixels that reads no bits (an area all of one colour, even a huge one): it is
        //          skipped at once, up to the end of the area in the row (or of the image, without areas).
        const fisso = fissi[gi];
        if (fisso >= 0) {
            const tratto = zone ? Math.min(lx, ((x >> precisione) + 1) << precisione) - x : totale - pos;
            if (valori) valori.fill(fisso, pos, pos + tratto);
            pos += tratto; x += tratto;
            if (x >= lx) { x = 0; y++; }
            continue;
        }
        const g = codici[gi];
        const c = simbolo(r, g[0]);
        if (c < 256 || c >= 280) {
            if (c < 256) {
                const rosso = simbolo(r, g[1]), blu = simbolo(r, g[2]), alfa = simbolo(r, g[3]);
                if (valori) valori[pos] = ((alfa << 24) | (rosso << 16) | (c << 8) | blu) >>> 0;
            } else if (valori && tabella) {
                for (; inseriti < pos; inseriti++) tabella[Math.imul(valori[inseriti], 0x1E35A7BD) >>> (32 - cache)] = valori[inseriti];
                valori[pos] = tabella[c - 280];
            }
            pos++;
            if (++x >= lx) { x = 0; y++; }
        } else {
            const lung = vp8lCopia(r, c - 256);
            const codiceDist = vp8lCopia(r, simbolo(r, g[4]));
            let dist: number;
            if (codiceDist > 120) dist = codiceDist - 120;
            else { const v = VP8L_PIANO[codiceDist - 1]; dist = Math.max(1, (v >> 4) * lx + 8 - (v & 15)); }
            if (dist > pos || totale - pos < lung) throw malformed();
            if (valori) for (let k = 0; k < lung; k++) valori[pos + k] = valori[pos + k - dist];
            pos += lung; x += lung;
            while (x >= lx) { x -= lx; y++; }
        }
    }
    return valori;
};
// ITALIANO: byte usati da un flusso VP8L (con l'intestazione di 5 byte, o senza per l'alfa di ALPH);
//           -1 se i dati finiscono prima (si tiene tutto).
// ENGLISH: bytes used by a VP8L stream (with the 5-byte header, or without for ALPH's alpha); -1 if
//          the data ends before (everything is kept).
const vp8lUsati = (b: Uint8Array, da: number, a: number, alfa: { w: number; h: number } | null): number => {
    const r = new LettoreBit(b, da, a);
    try {
        let w: number, h: number;
        if (alfa) ({ w, h } = alfa);
        else {
            if (r.leggi(8) !== 0x2F) throw malformed();
            w = r.leggi(14) + 1; h = r.leggi(14) + 1; r.leggi(1);
            if (r.leggi(3) !== 0) throw malformed();
        }
        vp8lImmagine(r, w, h, true);
        return Math.ceil(r.usati() / 8);
    } catch (e) {
        if (e === FINITI) return -1;
        throw e;
    }
};

// ---------------------------------------------------------------------------------------------
// VP8 (WebP con perdita) / VP8 (lossy WebP)
// ---------------------------------------------------------------------------------------------
// ITALIANO: il flusso VP8 e' fatto di parti: la prima (modi di ogni blocco) con la sua misura scritta in
//           testa, poi quelle dei coefficienti, di cui l'ultima arriva fino alla fine della parte del
//           file. Dentro ognuna libwebp legge con un decodificatore aritmetico solo i byte che gli
//           servono: per saperlo si rifanno le sue stesse letture (vp8_dec.c, tree_dec.c,
//           bit_reader_inl_utils.h), senza ricostruire i pixel. Le probabilita' di partenza sono
//           quelle di RFC 6386 (13.5 e 13.4) e di 11.5 (modi dei blocchi 4x4).
// ENGLISH: the VP8 stream is made of partitions: the first (the modes of each block) with its size
//          written at the top, then the coefficient ones, the last of which runs to the end of the
//          file part. Inside each one libwebp reads with an arithmetic decoder only the bytes it needs:
//          to know them its own reads are repeated (vp8_dec.c, tree_dec.c, bit_reader_inl_utils.h),
//          without rebuilding the pixels. The starting probabilities are those of RFC 6386 (13.5 and
//          13.4) and of 11.5 (4x4 block modes).
const VP8_AGGIORNA = '////////////////////////////////////////////sPb////////////f8fz///////////n9/f////////////T8///////////q/v7///////////3///////////////b+///////////v/f7///////////7//v////////////j+///////////7//7///////////////////////////3+///////////7/v7///////////7//v////////////79//7////////6//7//v////////7/////////////////////////////////////////////////////////2f/////////////h/PH9///+/////+r68fr9//3+//////7////////////f/v7//////////+79/v7///////////j+///////////5/v////////////////////////////3////////////3/v////////////////////////////3+///////////8//////////////////////////////7+///////////9//////////////////////////////79///////////6//////////////7/////////////////////////////////////////////////////////uvv6///////////q+/T+//////////v78/3+//7///////3+///////////s/f7///////////v9/f7+//////////7+///////////+/v7///////////////////////////7////////////+/v////////////7////////////////////////////+////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////+P/////////////6/vz+//////////j++f3///////////39///////////2/f3///////////z++/7+//////////78///////////4/v3///////////3//v7///////////v+///////////1+/7///////////39/v////////////v9///////////8/f7////////////+//////////////z////////////5//7//////////////v/////////////9///////////6///////////////////////////////////////////+////////////////////////////';
const VP8_PARTENZA = 'gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA/Yj+/+TbgICAgIC9gfL/49X/24CAgGp+4/zW0f//gICAAWL4/+zi//+AgIC1he7+3er/moCAgE6GyvfGtP/bgICAAbn5//P/gICAgIC4lvf/7OCAgICAgE1u2P/s5oCAgICAAWX7//H/gICAgICqi/H87NH//4CAgCV0xPPk////gICAAcz+//X/gICAgIDPoPr/7oCAgICAgGZn5//Tq4CAgICAAZj8//D/gICAgICxh/P/6uGAgICAgFCB0//C4ICAgICAAQH/gICAgICAgID2Af+AgICAgICAgP+AgICAgICAgICAxiPt38G7oqCRmz6DLcbdrLDcnfzdAUQvktCVp92i/9+AAZXx/93g//+AgIC4jer93tz/x4CAgFFjtfKwvvnK//+AAYHo/dbF8sT//4BjedL6ycb/yoCAgBdbo/Kqu/fS//+AAcj2/+r/gICAgIBtsvH/5/X//4CAgCyCyf3NwP//gICAAYTv+9vR/6WAgIBeiOH72r7//4CAgBZkrvW6of/HgICAAbb5/+jrgICAgIB8j/H/4+qAgICAgCNNtfvB0//NgICAAZ33/+zn//+AgIB5jev/4eP//4CAgC1jvPvD2f/ggICAAQH7/9X/gICAgIDLAfj//4CAgICAgIkBsf/g/4CAgICA/Qn4+8/Q/8CAgICvDeDzwbn5xv//gEkRq92hs+yn/+qAAV/3/dS3//+AgIDvWvT609H//4CAgJtNw/i8w///gICAARjv+9rb/82AgIDJM9v/xLqAgICAgEUuvu/J2v/kgICAAb/7//+AgICAgIDfpfn/1f+AgICAgI18+P//gICAgICAARD4//+AgICAgIC+JOb/7P+AgICAgJUB/4CAgICAgICAAeL/gICAgICAgID3wP+AgICAgICAgPCA/4CAgICAgICAAYb8//+AgICAgIDVPvr//4CAgICAgDdd/4CAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAyhjV67q/3KDwr/9+Jrboqbjkrv+7gD0uituXsvCq/9iAAXDm+se/95///4CmbeT809f/roCAgCdNouistPWy//+AATTc9sbH+dz//4B8Sr/zt8H63f//gBhHgtuaqvO2//+AAbbh+dvw/+CAgICVluL82M3/q4CAgBxsqvK3wv7f//+AAVHm/MzL/8CAgIB7ZtH3vMT/6YCAgBRfmfOkrf/LgICAAd74/9jVgICAgICor/b8683//4CAgC901//T1P//gICAAXns/dTW//+AgICNVNX8ycr/24CAgCpQoPCiuf/NgICAAQH/gICAgICAgID0Af+AgICAgICAgO4B/4CAgICAgICA';
const VP8_MODI4 = '53gwWXNxeJhwmLNAfqp2LkZfr0WPUFVSSJtnODoKq9q9EQ2YchoRoyzDFQqteRhQwxo+LEBVkEcKJqvVkCIaqi43E4igIc5HPxQIcnLQDAniUSgLYLZUHRAkhrdZiWJlaqWUSLtkgp1vIEtQQmanY0o+KOqAKTUJsvGNGghrSisakkmmMRedQSZpoDM0H3OAaE8MG9n/VxEHV0RHLHIzD7oXLykObra3FRHCQi0ZZsW9FxIWWFiTliouLcTNK2G3dVUmI7M9JzXIVxoVK+irOCIzaHJmHV1NJxxVqzqlWmJAIhZ0zhciK6ZJazYgGjMBUSsfRBlqFkCrJOFyIhMVZoS8EEx8PhJOX1U5MjAzwWUjn9dvWS5vPJQfrNvkFRJvcHFNVbP/JnhyKCoBxPXRChltWCsdjKbVJSuaPT8em0MtRAHRZFAIK5oBMxpHjk5OEP+AIsWrKSgFZtO3BAHdMzIRqNHAFxlSih8kqxumJizlQ1c6qVJzGjuzPztatDumXUmaKCgVdI/RIievLw8QtyLfMS23LhEhtwZiDyC3OS4WGIABNhElQSBJcxyAF4DNKAMJczPAEgbfVyUJcztNQBUvaDcs2gk2NYLiQFpGzSgpFxo5NjlwuAUpJqbVHiIahZh0CiCGJxM13RpyIEn/HwlB6gIPAXZJSyAMM8D/oCszWB8jQ2ZVN7pVOBUXbzvNLSXANyZGfElmASJifWIqWGhVda9SX1Q1WYBkcWUtS097LzOAUasBOREFR2Y5NSkxJiENeTlJGgFVKQpDik1uWi9ycxUCCmb/phcGZR0QClWAZcQaORIKZmbVIhQrdRQPJKOARAEaZj1HJSI1H/PARTxHJkl3HN4lRC2AIgEvC/WrPhETRpJVNz5GJSslmmSjVaABPwlciBxAIMlVSw8JCUD/uHcQVgYcBUD/GfgBOAgRhIn/N3SAOg8UUoc5GnkopDIfiZqFGSPaM2csg4N7HwaeVihAh5TgLbeAFhoRg/CaDgHRLRAVW0DeBwHFOBUnmzyKF2bVUwwNNsD/RC8cVRpVVYCAIJKrEgsHP5CrBAT2IxsKkq6rDBqAvlAjY7RQfjYtVX4vV7AzKRQgZUuAi3aSdIBVOCkPsOxVJQk+Rx4Rd3b/ERKKZSY8ijdGKxqOkiQTHqv/YRsUii09PtsBUbxAICkUdZeOFBWjcBMMPcOAMAQY';
const VP8_BANDE = [0, 1, 2, 3, 6, 4, 5, 6, 6, 6, 6, 6, 6, 6, 6, 7, 0];
const VP8_CATEGORIE = [[173, 148, 140], [176, 155, 140, 135], [180, 157, 141, 134, 130], [254, 254, 243, 230, 196, 177, 153, 140, 133, 130, 129]];
let vp8Tabelle: [Uint8Array, Uint8Array, Uint8Array] | null = null;
const daBase64 = (s: string): Uint8Array => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const tabelleVp8 = (): [Uint8Array, Uint8Array, Uint8Array] =>
    (vp8Tabelle ??= [daBase64(VP8_AGGIORNA), daBase64(VP8_PARTENZA), daBase64(VP8_MODI4)]);
// ITALIANO: il decodificatore aritmetico di libwebp, un byte alla volta (come alla fine dei dati).
// ENGLISH: libwebp's arithmetic decoder, one byte at a time (as at the end of the data).
class LettoreVp8 {
    d: Uint8Array; p: number; fine: number; valore = 0; ampiezza = 254; bits = -8; finito = false;
    constructor(d: Uint8Array, da: number, a: number) { this.d = d; this.p = da; this.fine = a; this.carica(); }
    carica(): void {
        if (this.p < this.fine) { this.bits += 8; this.valore = this.d[this.p++] | (this.valore << 8); }
        else if (!this.finito) { this.valore <<= 8; this.bits += 8; this.finito = true; }
        else this.bits = 0;
    }
    bit(prob: number): number {
        let ampiezza = this.ampiezza;
        if (this.bits < 0) this.carica();
        const pos = this.bits;
        const taglio = (ampiezza * prob) >>> 8;
        const bit = (this.valore >>> pos) > taglio ? 1 : 0;
        if (bit) { ampiezza -= taglio; this.valore -= (taglio + 1) << pos; } else ampiezza = taglio + 1;
        const spost = 7 ^ (31 - Math.clz32(ampiezza));
        this.bits -= spost;
        this.ampiezza = (ampiezza << spost) - 1;
        return bit;
    }
    segno(): void {
        if (this.bits < 0) this.carica();
        const pos = this.bits;
        const taglio = this.ampiezza >>> 1;
        const meno = (this.valore >>> pos) > taglio ? -1 : 0;
        this.bits -= 1;
        this.ampiezza = (this.ampiezza + meno) | 1;
        if (meno) this.valore -= (taglio + 1) << pos;
    }
    valori(n: number): number { let v = 0; while (n-- > 0) v |= this.bit(0x80) << n; return v; }
    conSegno(n: number): void { this.valori(n); this.valori(1); }
}
// ITALIANO: le parti del flusso VP8 (inizio, fine scritta, byte usati da libwebp). Errore se libwebp
//           si fermerebbe (dati finiti prima, intestazione sbagliata).
// ENGLISH: the partitions of the VP8 stream (start, written end, bytes used by libwebp). Error if
//          libwebp would stop (data ended early, wrong header).
const vp8Parti = (b: Uint8Array, da: number, a: number): { inizio: number; fine: number; usati: number }[] => {
    if (a - da < 10) throw malformed();
    const testa = b[da] | (b[da + 1] << 8) | (b[da + 2] << 16);
    if ((testa & 1) || ((testa >> 1) & 7) > 3 || !((testa >> 4) & 1)) throw malformed();
    if (b[da + 3] !== 0x9D || b[da + 4] !== 0x01 || b[da + 5] !== 0x2A) throw malformed();
    const w = (b[da + 6] | (b[da + 7] << 8)) & 0x3FFF, h = (b[da + 8] | (b[da + 9] << 8)) & 0x3FFF;
    const lun0 = testa >>> 5;
    const inizio0 = da + 10;
    if (w === 0 || h === 0 || inizio0 + lun0 > a) throw malformed();
    const [AGG, PART, MODI] = tabelleVp8();
    const br = new LettoreVp8(b, inizio0, inizio0 + lun0);
    br.valori(2); // spazio colore, limiti / colour space, clamping
    let mappa = 0;
    const probSeg = [255, 255, 255];
    if (br.valori(1)) {
        mappa = br.valori(1);
        if (br.valori(1)) {
            br.valori(1);
            for (let s = 0; s < 4; s++) if (br.valori(1)) br.conSegno(7);
            for (let s = 0; s < 4; s++) if (br.valori(1)) br.conSegno(6);
        }
        if (mappa) for (let s = 0; s < 3; s++) probSeg[s] = br.valori(1) ? br.valori(8) : 255;
    }
    br.valori(1); br.valori(6); br.valori(3);
    if (br.valori(1) && br.valori(1)) for (let k = 0; k < 8; k++) if (br.valori(1)) br.conSegno(6);
    if (br.finito) throw malformed();
    const np = 1 << br.valori(2);
    const dopo0 = inizio0 + lun0;
    let resto = a - dopo0 - 3 * (np - 1);
    if (resto < 0) throw malformed();
    const parti: { inizio: number; fine: number; usati: number }[] = [{ inizio: inizio0, fine: dopo0, usati: 0 }];
    let p = dopo0 + 3 * (np - 1);
    for (let k = 0; k < np - 1; k++) {
        const q = dopo0 + 3 * k;
        const n = Math.min(b[q] | (b[q + 1] << 8) | (b[q + 2] << 16), resto);
        parti.push({ inizio: p, fine: p + n, usati: 0 });
        p += n; resto -= n;
    }
    if (p >= a) throw malformed();
    parti.push({ inizio: p, fine: a, usati: 0 });
    br.valori(7);
    for (let k = 0; k < 5; k++) if (br.valori(1)) br.conSegno(4);
    br.valori(1);
    const prob = new Uint8Array(1056);
    for (let k = 0; k < 1056; k++) prob[k] = br.bit(AGG[k]) ? br.valori(8) : PART[k];
    const saltoUsato = br.valori(1);
    const probSalto = saltoUsato ? br.valori(8) : 0;
    const lettori = parti.slice(1).map(x => new LettoreVp8(b, x.inizio, x.fine));
    const mbw = (w + 15) >> 4, mbh = (h + 15) >> 4;
    const modiSopra = new Uint8Array(4 * mbw), modiSinistra = new Uint8Array(4);
    const nzSopra = new Uint8Array(mbw), nzDcSopra = new Uint8Array(mbw);
    let nzSinistra = 0, nzDcSinistra = 0;
    const salti = new Uint8Array(mbw), blocchi4 = new Uint8Array(mbw);
    const base = (t: number, n: number, ctx: number) => ((t * 8 + VP8_BANDE[n]) * 3 + ctx) * 11;
    const coefficienti = (tr: LettoreVp8, t: number, ctx: number, n: number): number => {
        let q = base(t, n, ctx);
        for (; n < 16; ++n) {
            if (!tr.bit(prob[q])) return n;
            while (!tr.bit(prob[q + 1])) { ++n; q = base(t, n, 0); if (n === 16) return 16; }
            if (!tr.bit(prob[q + 2])) q = base(t, n + 1, 1);
            else {
                if (!tr.bit(prob[q + 3])) { if (tr.bit(prob[q + 4])) tr.bit(prob[q + 5]); }
                else if (!tr.bit(prob[q + 6])) { if (!tr.bit(prob[q + 7])) tr.bit(159); else { tr.bit(165); tr.bit(145); } }
                else { const b1 = tr.bit(prob[q + 8]); const b0 = tr.bit(prob[q + 9 + b1]); for (const pr of VP8_CATEGORIE[2 * b1 + b0]) tr.bit(pr); }
                q = base(t, n + 1, 2);
            }
            tr.segno();
        }
        return 16;
    };
    for (let y = 0; y < mbh; y++) {
        for (let x = 0; x < mbw; x++) {
            if (mappa) { if (!br.bit(probSeg[0])) br.bit(probSeg[1]); else br.bit(probSeg[2]); }
            salti[x] = saltoUsato ? br.bit(probSalto) : 0;
            blocchi4[x] = br.bit(145) ? 0 : 1;
            if (!blocchi4[x]) {
                const m = br.bit(156) ? (br.bit(128) ? 1 : 3) : (br.bit(163) ? 2 : 0);
                modiSopra.fill(m, 4 * x, 4 * x + 4); modiSinistra.fill(m);
            } else {
                for (let yy = 0; yy < 4; yy++) {
                    let m = modiSinistra[yy];
                    for (let xx = 0; xx < 4; xx++) {
                        const o = (modiSopra[4 * x + xx] * 10 + m) * 9;
                        m = !br.bit(MODI[o]) ? 0 : !br.bit(MODI[o + 1]) ? 1 : !br.bit(MODI[o + 2]) ? 2
                            : !br.bit(MODI[o + 3]) ? (!br.bit(MODI[o + 4]) ? 3 : (!br.bit(MODI[o + 5]) ? 4 : 5))
                                : (!br.bit(MODI[o + 6]) ? 6 : (!br.bit(MODI[o + 7]) ? 7 : (!br.bit(MODI[o + 8]) ? 8 : 9)));
                        modiSopra[4 * x + xx] = m;
                    }
                    modiSinistra[yy] = m;
                }
            }
            if (br.bit(142) && br.bit(114)) br.bit(183);
        }
        if (br.finito) throw malformed();
        const tr = lettori[y & (np - 1)];
        for (let x = 0; x < mbw; x++) {
            if (salti[x]) {
                nzSinistra = nzSopra[x] = 0;
                if (!blocchi4[x]) nzDcSinistra = nzDcSopra[x] = 0;
            } else {
                let primo: number, t: number;
                if (!blocchi4[x]) {
                    const nz = coefficienti(tr, 1, nzDcSopra[x] + nzDcSinistra, 0);
                    nzDcSopra[x] = nzDcSinistra = nz > 0 ? 1 : 0;
                    primo = 1; t = 0;
                } else { primo = 0; t = 3; }
                let tnz = nzSopra[x] & 0x0F, lnz = nzSinistra & 0x0F;
                for (let yy = 0; yy < 4; yy++) {
                    let l = lnz & 1;
                    for (let xx = 0; xx < 4; xx++) {
                        l = coefficienti(tr, t, l + (tnz & 1), primo) > primo ? 1 : 0;
                        tnz = ((tnz >> 1) | (l << 7)) & 0xFF;
                    }
                    tnz >>= 4;
                    lnz = ((lnz >> 1) | (l << 7)) & 0xFF;
                }
                let fuoriT = tnz, fuoriL = lnz >> 4;
                for (let ch = 0; ch < 4; ch += 2) {
                    tnz = (nzSopra[x] >> (4 + ch)) & 0xFF; lnz = (nzSinistra >> (4 + ch)) & 0xFF;
                    for (let yy = 0; yy < 2; yy++) {
                        let l = lnz & 1;
                        for (let xx = 0; xx < 2; xx++) {
                            l = coefficienti(tr, 2, l + (tnz & 1), 0) > 0 ? 1 : 0;
                            tnz = ((tnz >> 1) | (l << 3)) & 0xFF;
                        }
                        tnz >>= 2;
                        lnz = ((lnz >> 1) | (l << 5)) & 0xFF;
                    }
                    fuoriT |= (tnz << 4) << ch;
                    fuoriL |= (lnz & 0xF0) << ch;
                }
                nzSopra[x] = fuoriT & 0xFF; nzSinistra = fuoriL & 0xFF;
            }
            if (tr.finito) throw malformed();
        }
        nzSinistra = 0; nzDcSinistra = 0; modiSinistra.fill(0);
    }
    parti[0].usati = br.p - parti[0].inizio;
    lettori.forEach((l, k) => { parti[k + 1].usati = l.p - parti[k + 1].inizio; });
    return parti;
};

// ITALIANO: PNG. Restano le parti che servono a disegnare la foto (quelle obbligatorie e quelle
//           di colore, trasparenza, dimensione dei pixel e animazione APNG); via testi (tEXt, zTXt,
//           iTXt: autore, programma, a volte percorsi), eXIf (se ne rimette una col solo
//           orientamento, se la foto va girata: vedi exifDiParte), data (tIME), C2PA, parti private, le
//           tavolozze suggerite sPLT e l'istogramma hIST (chi disegna non li usa, e sPLT ha un nome
//           libero).
//           Delle parti tenute parte solo quello che chi disegna legge davvero (le regole di libpng,
//           quella di Chromium): PLTE solo nelle foto a tavolozza (colore 3) e al massimo con i colori
//           che la profondita' permette (nelle altre e' solo "suggerita", o vietata); tRNS, bKGD, sBIT
//           e le parti a misura fissa solo con la loro misura giusta (con un'altra libpng le ignora);
//           tRNS mai nelle foto con il canale alfa e, a tavolozza, solo dopo la PLTE e tagliata ai
//           colori tenuti (decisione del 23/11/2026). Attenzione: una tRNS piu' lunga della tavolozza
//           libpng (Chrome, e con ogni probabilita' Google) la ignora tutta e disegna la foto opaca,
//           Pillow invece la usa; tagliata, la usa anche libpng: una foto che prima Google vedeva
//           opaca ora parte con le zone trasparenti (e' fra le cose note in testa al file); acTL, fcTL e
//           fdAT solo in un APNG vero (acTL prima del primo IDAT); IEND sempre vuota.
//           Dei pixel (la serie di IDAT, le fdAT di ogni fotogramma) partono solo i byte fino alla
//           fine del flusso zlib: i byte dopo, nella stessa parte o in un IDAT in piu', e un IDAT
//           separato dalla serie da un'altra parte non partono. Un flusso che decomprime piu' byte di
//           quelli dell'immagine (chi disegna ignora il resto) non si sa accorciare: la foto non parte.
//           Del profilo colore (iCCP) parte solo il profilo: il nome, libero, diventa "ICC Profile";
//           i byte dopo il flusso o dopo la misura del profilo non partono; un profilo che libpng non
//           userebbe (rovinato, troppo grande, senza la firma 'acsp') non parte. I testi DENTRO il
//           profilo (descrizione, copyright, modello del monitor) partono come sono.
//           Una IHDR che non e' la prima o non e' lunga 13, una parte "critica" sconosciuta
//           (iniziale maiuscola), una seconda PLTE o un flusso di pixel rovinato fanno fermare
//           libpng: la foto non parte.
// ENGLISH: PNG. Kept: the parts needed to draw the photo (the mandatory ones and those for colour,
//          transparency, pixel size and APNG animation); removed: text (tEXt, zTXt, iTXt: author,
//          software, sometimes paths), eXIf (one with the orientation alone is put back, if the photo is
//          to be rotated: see exifDiParte), date (tIME), C2PA, private parts, the suggested
//          palettes sPLT and the histogram hIST (the decoder does not use them, and sPLT has a free
//          name).
//          Of the kept parts only what the decoder really reads goes (libpng's rules, Chromium's
//          decoder): PLTE only in palette photos (colour type 3) and with at most the colours the
//          bit depth allows (elsewhere it is only "suggested", or forbidden); tRNS, bKGD, sBIT and
//          the fixed-size parts only with their right size (with another one libpng ignores them);
//          tRNS never in photos with an alpha channel and, with a palette, only after PLTE and cut to
//          the kept colours (decision of 23/11/2026). Beware: a tRNS longer than the palette is ignored
//          as a whole by libpng (Chrome, and in all likelihood Google), which draws the photo opaque,
//          while Pillow uses it; once cut, libpng uses it too: a photo Google used to see opaque now
//          goes with its transparent areas (it is among the known issues at the top of the file); acTL, fcTL and
//          fdAT only in a real APNG (acTL before the first IDAT); IEND always empty.
//          Of the pixels (the IDAT run, the fdAT parts of each frame) only the bytes up to the end of
//          the zlib stream go: the bytes after it, in the same part or in an extra IDAT, and an IDAT
//          separated from the run by another part are not sent. A stream that decompresses to more
//          bytes than the image has (the decoder ignores the rest) cannot be shortened: the photo is
//          not sent.
//          Of the colour profile (iCCP) only the profile goes: its free name becomes "ICC Profile";
//          the bytes after the stream or after the profile size are not sent; a profile libpng would
//          not use (damaged, too big, without the 'acsp' signature) is not sent. The texts INSIDE the
//          profile (description, copyright, monitor model) go as they are.
//          An IHDR that is not the first part or not 13 bytes long, an unknown "critical" part
//          (capital initial), a second PLTE or a damaged pixel stream make libpng stop: the photo is
//          not sent.
const PNG_KEEP = new Set(['tRNS', 'cHRM', 'gAMA', 'iCCP', 'sBIT', 'sRGB', 'cICP', 'mDCV', 'cLLI', 'bKGD', 'pHYs',
    'acTL', 'fcTL', 'fdAT']);
// ITALIANO: misure fisse; per sBIT, bKGD e tRNS la misura dipende dal tipo di colore (0, 2, 3, 4, 6).
// ENGLISH: fixed sizes; for sBIT, bKGD and tRNS the size depends on the colour type (0, 2, 3, 4, 6).
const PNG_MISURE: Record<string, number> = { cHRM: 32, gAMA: 4, sRGB: 1, pHYs: 9, cICP: 4, mDCV: 24, cLLI: 8, acTL: 8, fcTL: 26 };
const PNG_MISURE_SBIT: Record<number, number> = { 0: 1, 2: 3, 3: 3, 4: 2, 6: 4 };
const PNG_MISURE_BKGD: Record<number, number> = { 0: 2, 2: 6, 3: 1, 4: 2, 6: 6 };
const PNG_MISURE_TRNS: Record<number, number> = { 0: 2, 2: 6 };
const PNG_CANALI: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const PNG_CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
        t[n] = c >>> 0;
    }
    return t;
})();
// ITALIANO: una parte PNG nuova (lunghezza, tipo, dati, CRC giusto), per le parti accorciate.
// ENGLISH: a new PNG part (length, type, data, right CRC), for the shortened parts.
const pngParte = (type: string, data: Uint8Array): Uint8Array => {
    const n = data.length;
    const s = new Uint8Array(12 + n);
    s[0] = (n >>> 24) & 0xFF; s[1] = (n >>> 16) & 0xFF; s[2] = (n >>> 8) & 0xFF; s[3] = n & 0xFF;
    for (let k = 0; k < 4; k++) s[4 + k] = type.charCodeAt(k);
    s.set(data, 8);
    let c = 0xFFFFFFFF;
    for (let k = 4; k < 8 + n; k++) c = PNG_CRC[(c ^ s[k]) & 0xFF] ^ (c >>> 8);
    c = (c ^ 0xFFFFFFFF) >>> 0;
    s[8 + n] = (c >>> 24) & 0xFF; s[9 + n] = (c >>> 16) & 0xFF; s[10 + n] = (c >>> 8) & 0xFF; s[11 + n] = c & 0xFF;
    return s;
};
// ITALIANO: quanti byte decompressi legge chi disegna per un'immagine w x h (un byte di filtro a riga;
//           interlacciata = le sette passate di Adam7, quelle vuote senza righe).
// ENGLISH: how many decompressed bytes the decoder reads for a w x h image (one filter byte per row;
//          interlaced = the seven Adam7 passes, the empty ones without rows).
const ADAM7 = [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]];
const pngByteAttesi = (w: number, h: number, bitPixel: number, interlacciata: boolean): number => {
    const riga = (n: number) => 1 + Math.ceil(n * bitPixel / 8);
    if (!interlacciata) return h * riga(w);
    let t = 0;
    for (const [x0, y0, dx, dy] of ADAM7) {
        const pw = w > x0 ? Math.ceil((w - x0) / dx) : 0, ph = h > y0 ? Math.ceil((h - y0) / dy) : 0;
        if (pw && ph) t += ph * riga(pw);
    }
    return t;
};
// ITALIANO: le parti di un flusso di pixel (una serie di IDAT, o le fdAT di un fotogramma con i loro 4
//           byte del numero d'ordine): partono solo fino alla fine del flusso zlib. La parte in cui
//           finisce si accorcia; un IDAT tutto dopo non parte; una fdAT tutta dopo resta col solo
//           numero d'ordine (chi la controlla vuole i numeri di seguito).
// ENGLISH: the parts of a pixel stream (an IDAT run, or the fdAT parts of a frame with their 4-byte
//          sequence number): they go only up to the end of the zlib stream. The part where it ends is
//          shortened; an IDAT entirely after it is not sent; an fdAT entirely after it keeps only its
//          sequence number (whoever checks it wants consecutive numbers).
const pngFlusso = (b: Uint8Array, parti: number[], tipo: 'IDAT' | 'fdAT', attesi: number): Uint8Array[] => {
    const salto = tipo === 'fdAT' ? 4 : 0;
    const lun = parti.map(i => be32(b, i) - salto);
    const { fine } = leggiZlib(concat(parti.map((i, k) => b.subarray(i + 8 + salto, i + 8 + salto + lun[k]))), attesi, false);
    const out: Uint8Array[] = [];
    let at = 0;
    parti.forEach((i, k) => {
        const tieni = fine < 0 ? lun[k] : Math.min(lun[k], Math.max(0, fine - at));
        if (tieni === lun[k]) out.push(b.subarray(i, i + 12 + salto + lun[k]));
        else if (tieni > 0 || salto) out.push(pngParte(tipo, b.subarray(i + 8, i + 8 + salto + tieni)));
        at += lun[k];
    });
    return out;
};
// ITALIANO: la serie di parti dello stesso tipo, complete e una dopo l'altra, che comincia in `i`.
// ENGLISH: the run of complete parts of the same type, one after the other, starting at `i`.
const pngSerie = (b: Uint8Array, i: number, tipo: string, minimo: number): number[] => {
    const serie: number[] = [];
    while (i + 12 <= b.length && ascii(b, i + 4, 4) === tipo) {
        const n = be32(b, i);
        if (n < minimo || i + 12 + n > b.length) break;
        serie.push(i);
        i += 12 + n;
    }
    return serie;
};
const ICC_NOME = 'ICC Profile';
// ITALIANO: il profilo colore (iCCP): nome, 0, metodo 0, profilo compresso. null = libpng non lo
//           userebbe (vedi sopra): non parte.
// ENGLISH: the colour profile (iCCP): name, 0, method 0, compressed profile. null = libpng would not
//          use it (see above): it is not sent.
const pngIccp = (b: Uint8Array, i: number, len: number): Uint8Array | null => {
    const da = i + 8, a = i + 8 + len;
    let z = da;
    while (z < a && z - da < 80 && b[z] !== 0) z++;
    if (z === da || z - da > 79 || z + 2 > a || b[z] !== 0 || b[z + 1] !== 0) return null;
    const flusso = b.subarray(z + 2, a);
    let esito: Zlib;
    try { esito = leggiZlib(flusso, 1 << 24, true); } catch { return null; }
    const profilo = esito.dati!;
    const misura = iccMisura(profilo);
    if (esito.fine < 0 || misura < 0) return null;
    const nuovo = misura < profilo.length ? zlibSenzaCompressione(profilo.subarray(0, misura)) : flusso.subarray(0, esito.fine);
    if (nuovo.length === flusso.length && ascii(b, da, z - da) === ICC_NOME) return b.subarray(i, a + 4);
    const nome = Uint8Array.from(ICC_NOME + '\0\0', c => c.charCodeAt(0));
    return pngParte('iCCP', concat([nome, nuovo]));
};
// ITALIANO: un PNG che finisce prima di IEND (copia interrotta, programma che non lo scrive) e che
//           ha gia' almeno un IDAT completo parte con le sole parti COMPLETE lette fin li', come il
//           JPEG troncato; la parte tagliata non parte mai, perche' non si sa che cosa contiene.
//           Senza un IDAT completo la foto non parte.
// ENGLISH: a PNG that ends before IEND (cut-off copy, a writer that omits it) and already has at
//          least one complete IDAT is sent with only the COMPLETE parts read so far, like the
//          truncated JPEG; the cut part is never sent, since its content is unknown. Without one
//          complete IDAT the photo is not sent.
const stripPng = (b: Uint8Array): Uint8Array => {
    const out: Uint8Array[] = [b.subarray(0, 8)];
    let i = 8;
    let pixel = false;
    let colore = -1;
    let voci = 0;          // colori della tavolozza tenuti / palette colours kept
    let tavolozza = false; // PLTE gia' vista (colore 3) / PLTE already seen (colour type 3)
    let animata = false;   // acTL prima del primo IDAT / acTL before the first IDAT
    let exifVisto = false; // conta solo la prima eXIf, come nel JPEG / only the first eXIf counts, as in JPEG
    let bitPixel = 0, interlacciata = false;
    let attesi = Infinity;          // byte decompressi dell'immagine / decompressed bytes of the image
    let attesiFotogramma = NaN;     // del fotogramma dell'ultima fcTL / of the frame of the last fcTL
    while (true) {
        if (i + 12 > b.length) { if (pixel) break; throw malformed(); }
        const len = b[i] * 0x1000000 + ((b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]);
        const type = ascii(b, i + 4, 4);
        const end = i + 12 + len;
        if (end > b.length) { if (pixel) break; throw malformed(); }
        const critical = type.charCodeAt(0) >= 65 && type.charCodeAt(0) <= 90;
        const intera = b.subarray(i, end);
        // ITALIANO: senza IHDR in testa il tipo di colore resta sconosciuto (-1): PLTE, tRNS, sBIT e bKGD
        //           non partono.
        // ENGLISH: without IHDR at the top the colour type stays unknown (-1): PLTE, tRNS, sBIT and bKGD
        //          are not sent.
        if (type === 'IHDR') {
            if (i !== 8 || len !== 13) throw malformed();
            colore = b[i + 17];
            if (!(colore in PNG_MISURE_SBIT)) throw malformed();
            bitPixel = PNG_CANALI[colore] * b[i + 16];
            interlacciata = b[i + 20] === 1;
            attesi = pngByteAttesi(be32(b, i + 8), be32(b, i + 12), bitPixel, interlacciata);
            out.push(intera);
        } else if (type === 'PLTE') {
            if (colore === 3) {
                if (tavolozza || pixel || len === 0 || len % 3 !== 0 || len > 768) throw malformed();
                tavolozza = true;
                voci = Math.min(len / 3, 1 << Math.min(b[24], 8)); // b[24] = profondita' / bit depth
                out.push(voci * 3 < len ? pngParte('PLTE', b.subarray(i + 8, i + 8 + voci * 3)) : intera);
            }
        } else if (type === 'IDAT') {
            // ITALIANO: solo la prima serie: un IDAT dopo un'altra parte libpng non lo legge piu'.
            // ENGLISH: only the first run: libpng no longer reads an IDAT after another part.
            if (!pixel) {
                const serie = pngSerie(b, i, 'IDAT', 0);
                out.push(...pngFlusso(b, serie, 'IDAT', attesi));
                pixel = true;
                const ultima = serie[serie.length - 1];
                i = ultima + 12 + be32(b, ultima);
                continue;
            }
        } else if (type === 'IEND') {
            out.push(len === 0 ? intera : pngParte('IEND', new Uint8Array(0)));
            break;
        } else if (critical) {
            throw malformed();
        } else if (type === 'iCCP') {
            const parte = pngIccp(b, i, len);
            if (parte) out.push(parte);
        } else if (type === 'eXIf') {
            const exif = exifVisto ? null : exifDiParte(b, i + 8, i + 8 + len);
            exifVisto = true;
            if (exif) out.push(pngParte('eXIf', exif));
        } else if (type === 'fdAT') {
            // ITALIANO: le fdAT di seguito dopo una fcTL sono il flusso del suo fotogramma; altre non si leggono.
            // ENGLISH: the consecutive fdAT parts after an fcTL are the stream of its frame; others are not read.
            if (animata && len >= 4 && !Number.isNaN(attesiFotogramma)) {
                const serie = pngSerie(b, i, 'fdAT', 4);
                out.push(...pngFlusso(b, serie, 'fdAT', attesiFotogramma));
                attesiFotogramma = NaN;
                const ultima = serie[serie.length - 1];
                i = ultima + 12 + be32(b, ultima);
                continue;
            }
        } else if (PNG_KEEP.has(type)) {
            let giusta: boolean;
            if (type === 'tRNS') giusta = colore === 3 ? tavolozza && len >= 1 : PNG_MISURE_TRNS[colore] === len;
            else if (type === 'sBIT') giusta = PNG_MISURE_SBIT[colore] === len;
            else if (type === 'bKGD') giusta = PNG_MISURE_BKGD[colore] === len;
            else if (type === 'acTL') giusta = len === 8 && !pixel && !animata;
            else if (type === 'fcTL') giusta = animata && len === 26;
            else giusta = !(type in PNG_MISURE) || PNG_MISURE[type] === len;
            if (giusta) out.push(type === 'tRNS' && colore === 3 && len > voci ? pngParte('tRNS', b.subarray(i + 8, i + 8 + voci)) : intera);
            if (type === 'acTL' && giusta) animata = true;
            if (type === 'fcTL' && giusta) attesiFotogramma = bitPixel ? pngByteAttesi(be32(b, i + 12), be32(b, i + 16), bitPixel, interlacciata) : Infinity;
        }
        i = end;
    }
    return concat(out);
};

// ITALIANO: WebP. Via le parti EXIF e XMP, ogni parte sconosciuta e i loro segni nell'intestazione
//           VP8X (dell'EXIF si rimette in fondo il solo orientamento, se la foto va girata: vedi
//           exifDiParte); delle altre parte solo quello che chi disegna legge (vedi sotto, prima di stripWebp).
//           Di VP8X partono solo i suoi 10 byte: quelli in piu' chi disegna non li legge.
// ENGLISH: WebP. The EXIF and XMP parts, every unknown part and their flags in the VP8X header go (of
//          the EXIF the orientation alone is put back at the end, if the photo is to be rotated: see
//          exifDiParte); of the others only what the decoder reads goes (see below, before stripWebp).
//          Of VP8X only its 10 bytes go: the decoder does not read any extra ones.
const WEBP_KEEP = new Set(['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ANIM', 'ANMF', 'ICCP']);
// ITALIANO: alcuni programmi contano nella lunghezza RIFF il byte di riempimento dell'ultima parte
//           (lunghezza dispari) senza scriverlo: un solo byte in meno si accetta; se manca un byte
//           di dati la parte resta piu' lunga del file e la foto non parte.
// ENGLISH: some writers count the last part's pad byte (odd length) in the RIFF size without
//          writing it: one missing byte is accepted; if a data byte is missing the part runs past
//          the file and the photo is not sent.
// ITALIANO: delle parti tenute parte solo quello che libwebp (quella di Chromium) legge davvero,
//           provato con libwebp 1.6: in un WebP semplice (prima parte VP8 o VP8L) solo quella prima
//           parte, le altre sono ignorate; ALPH solo in una foto ferma con il segno della trasparenza,
//           la prima, prima della sua VP8 (con VP8L, dopo l'immagine, doppia o senza il segno non si
//           usa, o rende la foto illeggibile); ANIM e ANMF solo con il segno dell'animazione, ANIM con
//           i suoi 6 byte; ICCP solo con il segno del profilo colore. Di ogni immagine (VP8, VP8L,
//           l'alfa di ALPH, anche dentro i fotogrammi ANMF) partono solo i byte che libwebp legge (vedi
//           sopra, "dove finiscono davvero i dati"): l'alfa non compressa con i soli larghezza x
//           altezza byte; nella VP8 i byte non letti in fondo all'ultima parte non partono e quelli
//           in fondo alle altre (che hanno una misura scritta) diventano zeri, salvo i 3 subito dopo
//           quelli letti (vedi webpImmagine). Di un fotogramma ANMF
//           partono l'intestazione, l'alfa e l'immagine, non le parti sconosciute dopo. Un'alfa con un
//           metodo che libwebp non conosce rende la foto illeggibile: la foto non parte. Del profilo
//           colore (ICCP) parte solo il primo (l'unico che Chromium legge) e solo fino alla sua misura
//           scritta (vedi iccMisura). Un profilo che non si usa (senza 'acsp', misura fuori dai suoi
//           byte) non parte, come in JPEG e PNG, e in VP8X si toglie il segno del profilo: libwebp
//           passa i byte dell'ICCP com'e' e Chromium (webp_image_decoder) li da' a skcms, che li
//           scarta, quindi la foto si disegnava gia' come senza profilo.
// ENGLISH: of the kept parts only what libwebp (Chromium's) really reads goes, tested with libwebp 1.6:
//          in a simple WebP (first part VP8 or VP8L) only that first part, the others are ignored;
//          ALPH only in a still photo with the transparency flag, the first one, before its VP8 (with
//          VP8L, after the image, doubled or without the flag it is not used, or it makes the photo
//          unreadable); ANIM and ANMF only with the animation flag, ANIM with its 6 bytes; ICCP only
//          with the colour profile flag. Of each image (VP8, VP8L, ALPH's alpha, also inside the ANMF
//          frames) only the bytes libwebp reads go (see above, "where the picture data really ends"):
//          uncompressed alpha with only width x height bytes; in VP8 the unread bytes at the end of
//          the last partition are not sent and those at the end of the others (which have a written
//          size) become zeros, except the 3 right after those read (see webpImmagine). Of an ANMF frame its header, alpha and image go, not the unknown parts
//          after them. An alpha with a method libwebp does not know makes the photo unreadable: the
//          photo is not sent. Of the colour profile (ICCP) only the first one goes (the only one
//          Chromium reads), and only up to its written size (see iccMisura). A profile that is not
//          usable (no 'acsp', size outside its bytes) is not sent, as in JPEG and PNG, and the profile
//          flag is cleared in VP8X: libwebp passes the ICCP bytes as they are and Chromium
//          (webp_image_decoder) hands them to skcms, which drops them, so the photo was already
//          drawn as without a profile.
const webpParte = (tipo: string, dati: Uint8Array): Uint8Array => {
    const n = dati.length;
    const s = new Uint8Array(8 + n + (n & 1));
    for (let k = 0; k < 4; k++) s[k] = tipo.charCodeAt(k);
    s[4] = n & 0xFF; s[5] = (n >>> 8) & 0xFF; s[6] = (n >>> 16) & 0xFF; s[7] = (n >>> 24) & 0xFF;
    s.set(dati, 8);
    return s;
};
type WebpParte = { type: string; i: number; len: number; end: number };
const webpParti = (b: Uint8Array, da: number, a: number): WebpParte[] => {
    const parti: WebpParte[] = [];
    for (let i = da; i < a;) {
        if (i + 8 > a) throw malformed();
        const type = ascii(b, i, 4);
        const len = (b[i + 4] | (b[i + 5] << 8) | (b[i + 6] << 16)) + b[i + 7] * 0x1000000;
        const end = i + 8 + len + (len & 1);
        if (i + 8 + len > a) throw malformed();
        parti.push({ type, i, len, end });
        i = end;
    }
    return parti;
};
// ITALIANO: l'immagine (VP8 o VP8L) con i soli byte che libwebp legge. Le parti della VP8 lette fino in
//           fondo restano identiche, e un flusso VP8L che finisce con i dati parte intero.
// ENGLISH: the image (VP8 or VP8L) with only the bytes libwebp reads. The VP8 partitions read to the end
//          stay identical, and a VP8L stream that ends with the data goes whole.
const webpImmagine = (b: Uint8Array, x: WebpParte, fineFile: number): Uint8Array => {
    const da = x.i + 8, a = da + x.len;
    const intera = () => b.slice(x.i, Math.min(x.end, fineFile));
    if (x.type === 'VP8L') {
        const usati = vp8lUsati(b, da, a, null);
        return usati < 0 || usati >= x.len ? intera() : webpParte('VP8L', b.subarray(da, da + usati));
    }
    // ITALIANO: di ogni parte restano anche fino a 3 byte dopo quelli letti: il codificatore di libwebp
    //           li scrive chiudendo il flusso aritmetico (provato: da 1 a 3) e altri decodificatori li
    //           leggono in anticipo. Cosi' una foto normale parte identica, e in 3 byte non sta un testo.
    // ENGLISH: of each partition up to 3 bytes after those read stay too: libwebp's encoder writes them
    //          when closing the arithmetic stream (tested: 1 to 3) and other decoders read them ahead.
    //          So a normal photo goes identical, and no text fits in 3 bytes.
    const tenuti = (p: { inizio: number; fine: number; usati: number }) => Math.min(p.fine, p.inizio + p.usati + 3);
    const parti = vp8Parti(b, da, a);
    if (parti.every(p => tenuti(p) >= p.fine)) return intera();
    const dati = b.slice(da, tenuti(parti[parti.length - 1]));
    for (const p of parti.slice(0, -1)) dati.fill(0, tenuti(p) - da, p.fine - da);
    return webpParte('VP8 ', dati);
};
// ITALIANO: larghezza e altezza scritte in testa a una VP8 (servono all'alfa).
// ENGLISH: width and height written at the top of a VP8 (the alpha needs them).
const vp8Misure = (b: Uint8Array, x: WebpParte): { w: number; h: number } => {
    if (x.len < 10) throw malformed();
    return { w: (b[x.i + 14] | (b[x.i + 15] << 8)) & 0x3FFF, h: (b[x.i + 16] | (b[x.i + 17] << 8)) & 0x3FFF };
};
// ITALIANO: ALPH: un byte di intestazione (metodo 0 = alfa non compressa, 1 = flusso VP8L), poi l'alfa.
// ENGLISH: ALPH: one header byte (method 0 = uncompressed alpha, 1 = VP8L stream), then the alpha.
const webpAlfa = (b: Uint8Array, x: WebpParte, misure: { w: number; h: number }, fineFile: number): Uint8Array => {
    if (x.len < 1) return b.slice(x.i, Math.min(x.end, fineFile));
    const testa = b[x.i + 8];
    if ((testa & 3) > 1 || (testa >> 4) > 1) throw malformed();
    const n = (testa & 3) === 0
        ? Math.min(x.len, 1 + misure.w * misure.h)
        : (() => { const u = vp8lUsati(b, x.i + 9, x.i + 8 + x.len, misure); return u < 0 ? x.len : Math.min(x.len, 1 + u); })();
    return n < x.len ? webpParte('ALPH', b.subarray(x.i + 8, x.i + 8 + n)) : b.slice(x.i, Math.min(x.end, fineFile));
};
// ITALIANO: un fotogramma ANMF: 16 byte di intestazione, l'alfa facoltativa, l'immagine; il resto no.
// ENGLISH: an ANMF frame: 16 header bytes, the optional alpha, the image; nothing else.
const webpFotogramma = (b: Uint8Array, x: WebpParte): Uint8Array => {
    if (x.len < 16) throw malformed();
    const sotto = webpParti(b, x.i + 8 + 16, x.i + 8 + x.len);
    const alfa = sotto[0]?.type === 'ALPH' ? sotto[0] : null;
    const img = sotto[alfa ? 1 : 0];
    if (!img || (img.type !== 'VP8 ' && img.type !== 'VP8L') || (alfa && img.type !== 'VP8 ')) throw malformed();
    const fine = x.i + 8 + x.len;
    const pezzi = [b.subarray(x.i + 8, x.i + 24)];
    if (alfa) pezzi.push(webpAlfa(b, alfa, vp8Misure(b, img), fine));
    pezzi.push(webpImmagine(b, img, fine));
    return webpParte('ANMF', concat(pezzi));
};
const stripWebp = (b: Uint8Array): Uint8Array => {
    vp8lFatto = 0;
    vp8lTetto = Math.min(VP8L_LAVORO_MAX, VP8L_LAVORO_BASE + VP8L_LAVORO_PER_BYTE * b.length);
    let riffEnd = 8 + (b[4] | (b[5] << 8) | (b[6] << 16)) + b[7] * 0x1000000;
    if (riffEnd === b.length + 1) riffEnd = b.length;
    if (riffEnd > b.length) throw malformed();
    const parti = webpParti(b, 12, riffEnd);
    const prima = parti[0];
    const semplice = prima !== undefined && (prima.type === 'VP8 ' || prima.type === 'VP8L');
    const flag = prima?.type === 'VP8X' && prima.len >= 1 ? b[prima.i + 8] : 0;
    const animata = (flag & 0x02) !== 0;
    // ITALIANO: il profilo colore e' il primo ICCP, letto solo con il segno del profilo (vedi sopra). Se non
    //           e' un profilo che si usa (iccMisura) non parte; il segno resta solo se parte un ICCP.
    // ENGLISH: the colour profile is the first ICCP, read only with the profile flag (see above). If it is
    //          not a usable profile (iccMisura) it is not sent; the flag stays only if an ICCP goes.
    const icc = (flag & 0x20) !== 0 ? parti.find(y => y.type === 'ICCP') : undefined;
    const misuraIcc = icc ? iccMisura(b.subarray(icc.i + 8, icc.i + 8 + icc.len)) : -1;
    const parteExif = (flag & 0x08) !== 0 ? parti.find(y => y.type === 'EXIF') : undefined;
    const exif = parteExif ? exifDiParte(b, parteExif.i + 8, parteExif.i + 8 + parteExif.len) : null;
    const viaSegni = (exif ? 0 : 0x08) | 0x04 | (misuraIcc < 0 ? 0x20 : 0);
    const out: Uint8Array[] = [];
    let alfaPresa = false;
    let profiloPreso = false;
    let immagine = false;
    for (let k = 0; k < (semplice ? 1 : parti.length); k++) {
        const x = parti[k];
        const { type, i, len, end } = x;
        if (!WEBP_KEEP.has(type)) continue;
        if (type === 'ALPH') {
            const dopo = parti.slice(k + 1).find(y => y.type === 'VP8 ' || y.type === 'VP8L');
            if ((flag & 0x10) === 0 || animata || alfaPresa || immagine || dopo?.type !== 'VP8 ') continue;
            alfaPresa = true;
            out.push(webpAlfa(b, x, vp8Misure(b, dopo), riffEnd));
            continue;
        }
        if ((type === 'ANIM' || type === 'ANMF') && !animata) continue;
        if (type === 'ICCP') {
            if ((flag & 0x20) === 0 || profiloPreso || misuraIcc < 0) continue;
            profiloPreso = true;
            if (misuraIcc < len) { out.push(webpParte('ICCP', b.subarray(i + 8, i + 8 + misuraIcc))); continue; }
        }
        if (type === 'VP8 ' || type === 'VP8L') { immagine = true; out.push(webpImmagine(b, x, riffEnd)); continue; }
        if (type === 'ANMF') { out.push(webpFotogramma(b, x)); continue; }
        if (type === 'ANIM' && len > 6) { out.push(webpParte('ANIM', b.subarray(i + 8, i + 14))); continue; }
        const chunk = type === 'VP8X' && len > 10 ? b.slice(i, i + 18) : b.slice(i, Math.min(end, riffEnd));
        if (type === 'VP8X' && len > 10) { chunk[4] = 10; chunk[5] = 0; chunk[6] = 0; chunk[7] = 0; }
        if (type === 'VP8X' && len >= 1) chunk[8] &= ~viaSegni;
        out.push(chunk);
    }
    if (exif) {
        // ITALIANO: l'ultima parte puo' essere dispari e senza il byte di riempimento (vedi sopra): ora serve.
        // ENGLISH: the last part may be odd and without its pad byte (see above): now it is needed.
        if (concat(out).length & 1) out.push(new Uint8Array(1));
        out.push(webpParte('EXIF', exif));
    }
    const body = concat(out);
    const head = new Uint8Array(12);
    head.set(b.subarray(0, 12));
    const size = body.length + 4;
    head[4] = size & 0xFF; head[5] = (size >>> 8) & 0xFF; head[6] = (size >>> 16) & 0xFF; head[7] = (size >>> 24) & 0xFF;
    return concat([head, body]);
};

// ITALIANO: HEIC. Il file e' fatto di scatole (dimensione, tipo, contenuto) e la foto trova i suoi
//           dati con posizioni assolute nel file: togliere qualcosa sposterebbe tutto. Per questo
//           niente si toglie: si AZZERA al suo posto, e la lunghezza del file resta identica.
//           Azzerati: i dati di ogni elemento che non e' un'immagine (Exif con GPS e numero di
//           serie, XMP, testi), le scatole sconosciute in cima al file e nella 'meta' (uuid, XML,
//           la sequenza 'moov'), che diventano 'free', e le proprieta' private (uuid). Restano
//           immagini, miniature, profilo colore e rotazione (che nelle HEIC non sta nell'Exif).
//           Se qualcosa non torna (posizioni fuori dal file, un dato da azzerare che non si sa
//           trovare) la foto non parte.
// ENGLISH: HEIC. The file is made of boxes (size, type, content) and the picture finds its data
//          through absolute positions in the file: removing anything would shift everything. So
//          nothing is removed: it is ZEROED in place, and the file length stays identical. Zeroed:
//          the data of every item that is not a picture (Exif with GPS and serial number, XMP,
//          text), the unknown boxes at the top of the file and in 'meta' (uuid, XML, the 'moov'
//          sequence), which become 'free', and private properties (uuid). Kept: pictures,
//          thumbnails, colour profile and rotation (which in HEIC is not in the Exif). If anything
//          does not add up (positions outside the file, data to zero that cannot be located) the
//          photo is not sent.
type Box = { type: string; start: number; body: number; end: number };
const readBox = (b: Uint8Array, at: number, limit: number): Box => {
    if (at + 8 > limit) throw malformed();
    let size = be32(b, at);
    let body = at + 8;
    if (size === 1) {
        if (at + 16 > limit) throw malformed();
        size = be32(b, at + 8) * 0x100000000 + be32(b, at + 12);
        body = at + 16;
    } else if (size === 0) {
        size = limit - at;
    }
    const end = at + size;
    if (size < body - at || end > limit) throw malformed();
    return { type: ascii(b, at + 4, 4), start: at, body, end };
};
const childBoxes = (b: Uint8Array, from: number, limit: number): Box[] => {
    const out: Box[] = [];
    for (let i = from; i < limit;) { const x = readBox(b, i, limit); out.push(x); i = x.end; }
    return out;
};
const fieldReader = (b: Uint8Array, from: number, end: number) => {
    let p = from;
    const need = (n: number) => { if (p + n > end) throw malformed(); };
    const u8 = () => { need(1); return b[p++]; };
    const u16 = () => { need(2); const v = (b[p] << 8) | b[p + 1]; p += 2; return v; };
    const u32 = () => { need(4); const v = be32(b, p); p += 4; return v; };
    const uN = (n: number) => {
        if (n === 0) return 0;
        if (n === 4) return u32();
        if (n === 8) { const v = u32() * 0x100000000 + u32(); if (!Number.isSafeInteger(v)) throw malformed(); return v; }
        throw malformed();
    };
    const skip = (n: number) => { need(n); p += n; };
    const four = () => { need(4); const s = ascii(b, p, 4); p += 4; return s; };
    return { u8, u16, u32, uN, skip, four, pos: () => p };
};
const HEIC_PICTURE_ITEMS = new Set(['hvc1', 'grid', 'iden', 'iovl', 'tmap']);
const HEIC_TOP_KEEP = new Set(['ftyp', 'meta', 'mdat', 'free', 'skip']);
const HEIC_META_KEEP = new Set(['hdlr', 'pitm', 'iloc', 'iinf', 'iref', 'iprp', 'idat', 'dinf', 'grpl', 'free', 'skip']);
const HEIC_PROPRIETA_TOLTE = new Set(['uuid', 'udes', 'taic', 'itai', 'altt', 'crtt', 'mdft']);
// ITALIANO: le proprieta' che servono a disegnare la foto. Ogni altra proprieta' si azzera, salvo
//           quelle segnate "indispensabili" nella ipma (un lettore che non le capisce non deve
//           disegnare la foto: sono istruzioni di disegno, non testi).
// ENGLISH: the properties needed to draw the photo. Every other property is zeroed, except those
//          marked "essential" in ipma (a reader that does not understand them must not draw the
//          photo: they are drawing instructions, not texts).
const HEIC_PROPRIETA_TENUTE = new Set(['hvcC', 'lhvC', 'ispe', 'irot', 'imir', 'iscl', 'clap', 'pasp', 'colr', 'pixi', 'cloc', 'auxC', 'clli', 'mdcv', 'cclv', 'amve', 'rloc', 'lsel', 'oinf', 'tols']);
// ITALIANO: scatole in cima al file dove possono restare byte a cui nessuna immagine punta.
// ENGLISH: top-level boxes where bytes no picture points to can remain.
const HEIC_SENZA_RIFERIMENTI = new Set(['mdat', 'free', 'skip']);
const stripHeic = (b: Uint8Array): Uint8Array => {
    const out = b.slice();
    const blank = (x: Box) => { out.set([0x66, 0x72, 0x65, 0x65], x.start + 4); out.fill(0, x.body, x.end); }; // 'free'
    const top = childBoxes(b, 0, b.length);
    const metas = top.filter(x => x.type === 'meta');
    if (metas.length !== 1) throw malformed();
    for (const x of top) if (!HEIC_TOP_KEEP.has(x.type)) blank(x);
    const meta = metas[0];
    const parts = childBoxes(b, meta.body + 4, meta.end); // meta e' una FullBox / meta is a FullBox
    const one = (type: string): Box | undefined => {
        const found = parts.filter(x => x.type === type);
        if (found.length > 1) throw malformed();
        return found[0];
    };
    const hdlr = one('hdlr'), pitm = one('pitm'), iinf = one('iinf'), iloc = one('iloc'), idat = one('idat'), iprp = one('iprp');
    if (!hdlr || !pitm || !iinf || !iloc) throw malformed();
    let r = fieldReader(b, hdlr.body, hdlr.end);
    r.skip(8);
    if (r.four() !== 'pict') throw malformed();
    // ITALIANO: il nome in hdlr (ultimo campo, dopo 12 byte riservati) si azzera al suo posto.
    // ENGLISH: the name in hdlr (last field, after 12 reserved bytes) is zeroed in place.
    if (hdlr.body + 24 < hdlr.end) out.fill(0, hdlr.body + 24, hdlr.end);
    // ITALIANO: le free/skip dentro meta si azzerano piu' sotto, letta la iloc: possono contenere i byte di
    //           un'immagine (metodo 0, posizione assoluta), che restano.
    // ENGLISH: the free/skip boxes inside meta are zeroed further down, once iloc is read: they can hold a
    //          picture's bytes (method 0, absolute position), which stay.
    for (const x of parts) if (!HEIC_META_KEEP.has(x.type)) blank(x);
    // ITALIANO: grpl (gruppi di elementi) non serve a disegnare la foto principale (pitm). Si tiene solo il
    //           gruppo 'altr' (le alternative: chi non sa disegnare un elemento ne sceglie un altro), con i
    //           byte dopo il suo elenco di elementi azzerati; ogni altro gruppo diventa 'free'.
    // ENGLISH: grpl (entity groups) is not needed to draw the primary photo (pitm). Only the 'altr' group
    //          is kept (alternatives: a reader that cannot draw an item picks another one), with the bytes
    //          after its entity list zeroed; every other group becomes 'free'.
    // ITALIANO: una grpl che non si legge (byte in coda, un gruppo con la misura sbagliata) diventa tutta
    //           'free' invece di far scartare la foto: prima di questa pulizia la foto partiva.
    // ENGLISH: a grpl that cannot be read (trailing bytes, a group with a wrong size) becomes a 'free' box as
    //          a whole instead of getting the photo rejected: before this cleaning the photo was sent.
    for (const grpl of parts.filter(x => x.type === 'grpl')) {
        let gruppi: Box[];
        try { gruppi = childBoxes(b, grpl.body, grpl.end); } catch (_) { blank(grpl); continue; }
        for (const g of gruppi) {
            const fine = g.type === 'altr' && g.body + 12 <= g.end ? g.body + 12 + 4 * be32(b, g.body + 8) : Infinity;
            if (fine > g.end) blank(g);
            else out.fill(0, fine, g.end);
        }
    }
    // ITALIANO: la tabella dref: l'indirizzo di una voce url/urn (un percorso o un sito) si azzera;
    //           una voce "in questo stesso file" (flag 1) non ha indirizzo e resta identica.
    // ENGLISH: the dref table: the address of a url/urn entry (a path or a site) is zeroed; an "in
    //          this same file" entry (flag 1) has no address and stays identical.
    // ITALIANO: in dinf c'e' solo la dref: ogni altra scatola (sconosciuta, puo' contenere un indirizzo)
    //           diventa 'free'.
    // ENGLISH: dinf holds only dref: any other box (unknown, it can hold an address) becomes 'free'.
    for (const dinf of parts.filter(x => x.type === 'dinf')) {
        for (const dref of childBoxes(b, dinf.body, dinf.end)) {
            if (dref.type !== 'dref') { blank(dref); continue; }
            for (const v of childBoxes(b, dref.body + 8, dref.end)) {
                if ((v.type === 'url ' || v.type === 'urn ') && v.body + 4 < v.end) out.fill(0, v.body + 4, v.end);
            }
        }
    }
    // ITALIANO: iref: ogni riferimento e' "da, quanti, a..." (16 bit, 32 con la versione 1); i byte dopo
    //           l'ultimo "a" si azzerano. Un riferimento che non si legge resta com'e': la foto parte come
    //           prima (la griglia, dimg, sta qui e serve a disegnare).
    // ENGLISH: iref: every reference is "from, count, to..." (16 bits, 32 with version 1); the bytes after
    //          the last "to" are zeroed. A reference that cannot be read stays as it is: the photo is sent as
    //          before (the grid, dimg, lives here and is needed to draw).
    for (const iref of parts.filter(x => x.type === 'iref')) {
        try {
            const larghi = b[iref.body] !== 0;
            for (const rif of childBoxes(b, iref.body + 4, iref.end)) {
                const q = fieldReader(b, rif.body, rif.end);
                if (larghi) q.u32(); else q.u16();
                const quanti = q.u16();
                for (let k = 0; k < quanti; k++) { if (larghi) q.u32(); else q.u16(); }
                out.fill(0, q.pos(), rif.end);
            }
        } catch (_) { /* ITALIANO: resta com'e' — ENGLISH: stays as it is */ }
    }

    r = fieldReader(b, pitm.body, pitm.end);
    const pitmVersion = r.u8();
    r.skip(3);
    const primary = pitmVersion === 0 ? r.u16() : r.u32();
    // ITALIANO: dopo i campi letti (qui, in iloc e in ipma) non c'e' niente che serva: i byte in coda, dove
    //           puo' restare un testo, si azzerano. Misura e campi restano identici.
    // ENGLISH: after the fields read (here, in iloc and in ipma) nothing needed follows: the trailing bytes,
    //          where a text can stay, are zeroed. Size and fields stay identical.
    out.fill(0, r.pos(), pitm.end);

    // ITALIANO: il tipo di ogni elemento; un elemento senza tipo (infe v0/v1) non e' un'immagine.
    // ENGLISH: the type of every item; an item without a type (infe v0/v1) is not a picture.
    const types = new Map<number, string>();
    r = fieldReader(b, iinf.body, iinf.end);
    const iinfVersion = r.u8();
    r.skip(3);
    r.skip(iinfVersion === 0 ? 2 : 4);
    for (const e of childBoxes(b, r.pos(), iinf.end)) {
        if (e.type !== 'infe') { blank(e); continue; }
        const q = fieldReader(b, e.body, e.end);
        const v = q.u8();
        q.skip(3);
        const id = v === 3 ? q.u32() : q.u16();
        let type = '';
        if (v >= 2) { q.skip(2); type = q.four(); }
        // ITALIANO: il nome dell'elemento (testo libero; in v0/v1 viene dopo i 2 byte della protezione)
        //           diventa spazi della stessa lunghezza: lo zero che lo chiude resta dov'e', quindi i
        //           campi dopo (tipo di contenuto) non si spostano.
        // ENGLISH: the item name (free text; in v0/v1 it follows the 2 protection bytes) becomes spaces
        //          of the same length: its closing zero stays where it is, so the fields after it
        //          (content type) do not move.
        let k = q.pos() + (v >= 2 ? 0 : 2);
        for (; k < e.end && b[k] !== 0; k++) out[k] = 0x20;
        // ITALIANO: un elemento 'uri ' ha dopo il nome il suo indirizzo (item_uri_type, testo libero): si
        //           azzera. Non e' un'immagine: chi disegna la foto non lo legge.
        // ENGLISH: a 'uri ' item has its address after the name (item_uri_type, free text): it is zeroed.
        //          It is not a picture: whoever draws the photo does not read it.
        if (type === 'uri ' && k < e.end) out.fill(0, k + 1, e.end);
        if (types.has(id)) throw malformed();
        types.set(id, type);
    }
    if (!HEIC_PICTURE_ITEMS.has(types.get(primary) ?? '')) throw malformed();

    // ITALIANO: dove stanno i dati di ogni elemento: nel file (metodo 0) o nella scatola idat (1).
    //           Un dato da azzerare in un altro posto, o "fino alla fine" (lunghezza 0), non parte.
    // ENGLISH: where every item's data is: in the file (method 0) or in the idat box (1). Data to
    //          zero anywhere else, or "up to the end" (length 0), is not sent.
    r = fieldReader(b, iloc.body, iloc.end);
    const lv = r.u8();
    r.skip(3);
    if (lv > 2) throw malformed();
    const s1 = r.u8(), s2 = r.u8();
    const offSize = s1 >> 4, lenSize = s1 & 15, baseSize = s2 >> 4, idxSize = lv > 0 ? s2 & 15 : 0;
    const count = lv < 2 ? r.u16() : r.u32();
    // ITALIANO: i tratti del file che appartengono alle immagini (metodo 0). Se un'immagine sta dentro
    //           un altro elemento (metodo 2) non si sa dove sono i suoi byte: allora i tratti senza
    //           riferimenti non si azzerano (la foto deve restare disegnabile).
    // ENGLISH: the file ranges that belong to pictures (method 0). If a picture lies inside another
    //          item (method 2) where its bytes are is unknown: then unreferenced ranges are not zeroed
    //          (the photo must stay drawable).
    // ITALIANO: `tenutiIdat` = lo stesso per i dati delle immagini dentro idat (metodo 1), per esempio la
    //           descrizione di una griglia.
    // ENGLISH: `tenutiIdat` = the same for picture data inside idat (method 1), for example a grid's
    //          description.
    const tenuti: Array<[number, number]> = [];
    const tenutiIdat: Array<[number, number]> = [];
    let tenutiIncerti = false;
    for (let k = 0; k < count; k++) {
        const id = lv < 2 ? r.u16() : r.u32();
        const method = lv > 0 ? r.u16() & 15 : 0;
        const dataRef = r.u16();
        const base = r.uN(baseSize);
        const extents = r.u16();
        const keep = HEIC_PICTURE_ITEMS.has(types.get(id) ?? '');
        for (let x = 0; x < extents; x++) {
            r.uN(idxSize);
            const off = r.uN(offSize);
            const len = r.uN(lenSize);
            if (keep) {
                if (method === 0) tenuti.push([base + off, len === 0 ? b.length : base + off + len]);
                else if (method === 1) { if (idat) tenutiIdat.push([idat.body + base + off, len === 0 ? idat.end : idat.body + base + off + len]); }
                else tenutiIncerti = true;
                continue;
            }
            // ITALIANO: un indice diverso da 0 rimanda alla tabella dref, che di solito dice "in questo
            //           stesso file" (url con flag 1): saltarlo lasciava il GPS nella foto mandata. Qui
            //           non si interpreta la tabella: la foto non parte.
            // ENGLISH: an index other than 0 points into the dref table, which usually says "in this
            //          same file" (url with flag 1): skipping it left the GPS in the photo sent. The
            //          table is not interpreted here: the photo is not sent.
            if (dataRef !== 0) throw nonPulibile();
            if (len === 0) throw malformed();
            let from: number, limit: number;
            if (method === 0) { from = base + off; limit = b.length; }
            else if (method === 1 && idat) { from = idat.body + base + off; limit = idat.end; }
            else throw malformed();
            if (from + len > limit) throw malformed();
            out.fill(0, from, from + len);
        }
    }
    out.fill(0, r.pos(), iloc.end); // la coda dopo le voci (vedi pitm) / the tail after the entries (see pitm)
    // ITALIANO: in mdat (e nelle free/skip in cima) si azzera ogni byte a cui nessuna immagine punta:
    //           per esempio un Exif "tolto" da un programma che ha cancellato solo il riferimento. Lo
    //           stesso in idat, coi tratti delle immagini di metodo 1 e di metodo 0 (posizione assoluta,
    //           che puo' cadere dentro idat).
    // ENGLISH: in mdat (and in the top free/skip boxes) every byte no picture points to is zeroed:
    //          for example an Exif "removed" by a program that deleted only the reference. The same in
    //          idat, with the ranges of the method 1 and method 0 pictures (absolute position, which can
    //          fall inside idat).
    const azzeraFuori = (inizio: number, fine: number, tratti: Array<[number, number]>) => {
        let p = inizio;
        for (const [da, a] of tratti) {
            if (a <= p) continue;
            if (da >= fine) break;
            if (da > p) out.fill(0, p, da);
            p = Math.max(p, a);
        }
        if (p < fine) out.fill(0, p, fine);
    };
    tenuti.sort((p, q) => p[0] - q[0]);
    if (!tenutiIncerti) {
        for (const x of top) if (HEIC_SENZA_RIFERIMENTI.has(x.type)) azzeraFuori(x.body, x.end, tenuti);
        if (idat) azzeraFuori(idat.body, idat.end, [...tenuti, ...tenutiIdat].sort((p, q) => p[0] - q[0]));
    }
    // ITALIANO: le free/skip dentro meta: il loro contenuto non serve a niente e puo' contenere un testo, ma
    //           un'immagine (metodo 0) puo' avere i byte li': si azzera tutto tranne i suoi tratti. Anche con
    //           un'immagine di metodo 2: i byte di un'immagine che sta in un altro elemento sono nei tratti di
    //           quell'elemento (tenuti se e' un'immagine, azzerati comunque sopra se non lo e').
    // ENGLISH: the free/skip boxes inside meta: their content serves nothing and can hold a text, but a
    //          picture (method 0) can have its bytes there: everything but its ranges is zeroed. Also with a
    //          method 2 picture: the bytes of a picture lying in another item are in that item's ranges
    //          (kept if it is a picture, zeroed above anyway if it is not).
    for (const x of parts) if (x.type === 'free' || x.type === 'skip') azzeraFuori(x.body, x.end, tenuti);
    if (iprp) {
        const figli = childBoxes(b, iprp.body, iprp.end);
        // ITALIANO: in iprp servono solo ipco e ipma: ogni altra scatola (di un produttore) diventa 'free'.
        // ENGLISH: in iprp only ipco and ipma are needed: any other (vendor) box becomes 'free'.
        for (const x of figli) if (x.type !== 'ipco' && x.type !== 'ipma') blank(x);
        // ITALIANO: quali proprieta' (indice da 1 dentro ipco) sono segnate indispensabili nella ipma.
        // ENGLISH: which properties (1-based index inside ipco) are marked essential in ipma.
        const indispensabili = new Set<number>();
        for (const x of figli) {
            if (x.type !== 'ipma') continue;
            const m = fieldReader(b, x.body, x.end);
            const mv = m.u8();
            const larghi = (m.u8() << 16 | m.u16()) & 1;
            const voci = m.u32();
            for (let k = 0; k < voci; k++) {
                if (mv < 1) m.u16(); else m.u32();
                const quante = m.u8();
                for (let a = 0; a < quante; a++) {
                    if (larghi) { const v = m.u16(); if (v & 0x8000) indispensabili.add(v & 0x7FFF); }
                    else { const v = m.u8(); if (v & 0x80) indispensabili.add(v & 0x7F); }
                }
            }
            out.fill(0, m.pos(), x.end); // la coda dopo le voci (vedi pitm) / the tail after the entries (see pitm)
        }
        for (const x of figli) {
            if (x.type !== 'ipco') continue;
            // ITALIANO: si tolgono sempre le proprieta' private (uuid), i testi scritti dall'utente (udes,
            //           altt) e gli orari (taic, itai, crtt, mdft); delle altre restano solo quelle per
            //           disegnare e quelle indispensabili. La scatola tolta diventa 'free' della stessa
            //           misura: gli indici della ipma restano validi.
            // ENGLISH: private properties (uuid), user-written texts (udes, altt) and times (taic, itai,
            //          crtt, mdft) are always removed; of the others only the drawing ones and the
            //          essential ones stay. The removed box becomes a 'free' box of the same size: the
            //          ipma indexes stay valid.
            childBoxes(b, x.body, x.end).forEach((p, i) => {
                if (HEIC_PROPRIETA_TOLTE.has(p.type) || (!HEIC_PROPRIETA_TENUTE.has(p.type) && !indispensabili.has(i + 1))) blank(p);
            });
        }
    }
    return out;
};

const concat = (parts: Uint8Array[]): Uint8Array => {
    let n = 0;
    for (const p of parts) n += p.length;
    const out = new Uint8Array(n);
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
};

// ITALIANO: restituisce i byte senza i dati nascosti e il loro formato vero, oppure null se il
//           formato non si sa pulire qui. Un JPEG, PNG, WebP o HEIC rovinato fa errore: non si manda
//           mai il file originale "perche' tanto non si riusciva a pulirlo". Un JPEG o PNG troncato
//           dopo l'inizio dei pixel parte con le parti lette (vedi sopra).
// ENGLISH: returns the bytes without the hidden data and their real format, or null if the format
//          cannot be cleaned here. A damaged JPEG, PNG, WebP or HEIC throws: the original file is never
//          sent "because it could not be cleaned anyway". A JPEG or PNG cut off after the pixels began
//          is sent with the parts read (see above).
export const stripImageMetadata = (bytes: Uint8Array): { bytes: Uint8Array; mimeType: ImageFormat } | null => {
    const format = detectImageFormat(bytes);
    if (format === 'image/jpeg') return { bytes: stripJpeg(bytes), mimeType: format };
    if (format === 'image/png') return { bytes: stripPng(bytes), mimeType: format };
    if (format === 'image/webp') return { bytes: stripWebp(bytes), mimeType: format };
    if (format === 'image/heic') return { bytes: stripHeic(bytes), mimeType: format };
    return null;
};

/* ITALIANO: PROVA DEI DATI NASCOSTI NELLE PARTI «DELL'IMMAGINE» DI JPEG, PNG E WEBP
   La pulizia prima dell'invio a Google teneva intere alcune parti che servono a disegnare la foto,
   ma dentro le quali possono viaggiare una miniatura o un testo che chi disegna ignora: la
   miniatura dentro il blocco JFIF (pixel non compressi, magari della foto prima del ritaglio, lo
   stesso caso per cui JFXX e la miniatura dell'Exif si tolgono gia') e i byte dopo i suoi campi;
   un APP14 che non e' di Adobe e i byte dopo i 12 di quello Adobe; il segmento DNL; nel PNG le
   tavolozze suggerite sPLT e l'istogramma hIST; nel WebP i byte dopo i 10 di VP8X. Ora partono
   solo i campi che chi disegna legge. Le foto normali devono partire identiche byte per byte. In
   fondo il profilo colore di JPEG e WebP, che ora parte solo fino alla sua misura (23/11/2026).
   Gira SENZA rete: si prova la VERA stripImageMetadata di src/utils/imageMetadata.ts, compilata
   con esbuild.
   Uso:  node scripts/test-ai-metadata-image-parts.mjs   (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE HIDDEN DATA IN THE "PICTURE" PARTS OF JPEG, PNG AND WEBP
   The cleaning before sending to Google kept whole some parts needed to draw the photo, inside
   which a thumbnail or a text the decoder ignores can travel: the thumbnail inside the JFIF block
   (uncompressed pixels, maybe of the photo before cropping, the same case for which JFXX and the
   Exif thumbnail are already removed) and the bytes after its fields; an APP14 that is not
   Adobe's and the bytes after the 12 of Adobe's; the DNL segment; in PNG the suggested palettes
   sPLT and the histogram hIST; in WebP the bytes after the 10 of VP8X. Now only the fields the
   decoder reads go. Normal photos must go byte for byte identical. At the end the colour profile
   of JPEG and WebP, which now goes only up to its size (23/11/2026).
   Runs WITHOUT network: the REAL stripImageMetadata of src/utils/imageMetadata.ts is tested,
   compiled with esbuild.
   Usage:  node scripts/test-ai-metadata-image-parts.mjs   (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import zlib from 'node:zlib';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const uscita = await esbuild.build({
    entryPoints: [path.join(radice, 'src/utils/imageMetadata.ts')],
    bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
});
const M = await import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));

let guai = 0, fatti = 0;
const dice = (cosa, ok, dettaglio = '') => {
    fatti++;
    if (!ok) guai++;
    console.log('  ' + (ok ? 'OK  ' : 'NO  ') + cosa + (ok || !dettaglio ? '' : '\n        ' + dettaglio));
};

const B = (...parti) => Buffer.concat(parti.map(p => typeof p === 'string' ? Buffer.from(p, 'latin1') : Buffer.from(p)));
const be16 = n => [(n >> 8) & 0xFF, n & 0xFF];
const be32 = n => [(n >>> 24) & 0xFF, (n >>> 16) & 0xFF, (n >>> 8) & 0xFF, n & 0xFF];
const le32 = n => [n & 0xFF, (n >>> 8) & 0xFF, (n >>> 16) & 0xFF, (n >>> 24) & 0xFF];
const pulisci = (file) => {
    const copia = new Uint8Array(file);
    const r = M.stripImageMetadata(copia);
    return { dati: Buffer.from(r.bytes), mime: r.mimeType, intatto: Buffer.from(copia).equals(file) };
};
const confronta = (cosa, avuto, atteso) => dice(cosa, avuto.equals(atteso), 'atteso ' + atteso.toString('hex') + '\n        avuto  ' + avuto.toString('hex'));
const senza = (cosa, dati, testi) => {
    const restati = testi.filter(s => dati.toString('latin1').includes(s));
    dice(cosa, restati.length === 0, 'restano: ' + restati.join(', '));
};

// =============================================================================
console.log('\n--- JPEG ---');
const seg = (marker, corpo) => B([0xFF, marker], be16(corpo.length + 2), corpo);
// ITALIANO: i 14 byte dei campi JFIF: firma, versione, unita', densita' X e Y, misure della miniatura.
// ENGLISH: the 14 bytes of the JFIF fields: signature, version, units, X and Y density, thumbnail size.
const campiJfif = (xt, yt, versione = [1, 2]) => B('JFIF\0', versione, [1], be16(72), be16(72), [xt, yt]);
const JFIF_NORMALE = seg(0xE0, campiJfif(0, 0, [1, 1]));
const ADOBE = seg(0xEE, B('Adobe', [0, 100, 0, 0, 0, 0, 1]));
const DQT = seg(0xDB, B([0], Array.from({ length: 64 }, (_, i) => i + 1)));
const SOF = seg(0xC0, B([8], be16(16), be16(16), [1, 1, 0x11, 0]));
const DHT = seg(0xC4, B([0], Array(16).fill(0)));
const SOS = seg(0xDA, B([1, 1, 0, 0, 63, 0]));
const DATI = B([0x12, 0x34, 0xFF, 0x00, 0x56, 0xFF, 0xD0, 0x78, 0x9A]);
const EOI = B([0xFF, 0xD9]);
const IMMAGINE = B(DQT, SOF, DHT, SOS, DATI, EOI);
{
    // ITALIANO: miniatura JFIF 4x2 = 24 byte RGB (qui un testo riconoscibile al posto dei pixel), piu' una coda.
    // ENGLISH: JFIF thumbnail 4x2 = 24 RGB bytes (here a recognisable text instead of pixels), plus a tail.
    const MINI = 'JFIF-THUMB-BEFORE-CROP!!';
    const CODA = 'JFIF-TAIL owner=someone';
    const file = B([0xFF, 0xD8], seg(0xE0, B(campiJfif(4, 2), MINI, CODA)), IMMAGINE);
    const r = pulisci(file);
    senza('miniatura dentro il JFIF e coda: non partono', r.dati, [MINI, CODA]);
    confronta('resta un JFIF di 16 byte con gli stessi campi e la miniatura 0x0; il resto identico', r.dati, B([0xFF, 0xD8], seg(0xE0, campiJfif(0, 0)), IMMAGINE));
    dice('il file di partenza non viene toccato', r.intatto);
}
{
    const CODA = 'JFIF-TAIL after the fields';
    const r = pulisci(B([0xFF, 0xD8], seg(0xE0, B(campiJfif(0, 0, [1, 1]), CODA)), IMMAGINE));
    confronta('JFIF senza miniatura ma con byte dopo i campi: resta solo il JFIF di 16 byte', r.dati, B([0xFF, 0xD8], JFIF_NORMALE, IMMAGINE));
}
{
    // ITALIANO: casi vicini che non devono cambiare.
    // ENGLISH: neighbouring cases that must not change.
    const normale = B([0xFF, 0xD8], JFIF_NORMALE, ADOBE, IMMAGINE);
    confronta('JPEG normale (JFIF di 16 byte, Adobe di 12): parte identico', pulisci(normale).dati, normale);
    const corto = B([0xFF, 0xD8], seg(0xE0, B('JFIF\0', [1, 1])), IMMAGINE);
    confronta('JFIF piu\' corto dei suoi campi: parte com\'era prima', pulisci(corto).dati, corto);
    const senzaApp = B([0xFF, 0xD8], IMMAGINE);
    confronta('JPEG senza APP0: parte identico', pulisci(senzaApp).dati, senzaApp);
    const SOF2 = seg(0xC2, B([8], be16(16), be16(16), [1, 1, 0x11, 0]));
    const progressivo = B([0xFF, 0xD8], JFIF_NORMALE, DQT, SOF2, DHT, SOS, DATI, DHT, SOS, DATI, EOI);
    confronta('JPEG progressivo: parte identico', pulisci(progressivo).dati, progressivo);
    const RST = B([0xFF, 0xDD], be16(4), be16(1));
    const conRiavvio = B([0xFF, 0xD8], JFIF_NORMALE, DQT, SOF, DHT, RST, SOS, DATI, EOI);
    confronta('JPEG con l\'intervallo di riavvio (DRI): parte identico', pulisci(conRiavvio).dati, conRiavvio);
}
{
    const NON_ADOBE = 'APP14-NOT-ADOBE note: Via Roma 12';
    const CODA_ADOBE = 'ADOBE-TAIL author';
    const file = B([0xFF, 0xD8], JFIF_NORMALE, seg(0xEE, B(NON_ADOBE)), seg(0xEE, B('Adobe', [0, 100, 0, 0, 0, 0, 1], CODA_ADOBE)), IMMAGINE);
    const r = pulisci(file);
    senza('APP14 che non e\' Adobe e coda di quello Adobe: non partono', r.dati, [NON_ADOBE, CODA_ADOBE]);
    confronta('resta l\'APP14 Adobe con i suoi 12 byte (servono a decodificare i colori)', r.dati, B([0xFF, 0xD8], JFIF_NORMALE, ADOBE, IMMAGINE));
}
{
    const DNL = 'DNL-SEGMENT gps=12.3456,65.4321';
    const r = pulisci(B([0xFF, 0xD8], JFIF_NORMALE, DQT, SOF, DHT, SOS, DATI, seg(0xDC, B(DNL)), EOI));
    senza('segmento DNL (ignorato da chi disegna): non parte', r.dati, [DNL]);
    confronta('senza DNL il resto identico', r.dati, B([0xFF, 0xD8], JFIF_NORMALE, IMMAGINE));
}

// =============================================================================
console.log('\n--- PNG ---');
const chunk = (tipo, corpo) => B(be32(Buffer.from(corpo).length), tipo, corpo, [0, 0, 0, 0]);
const FIRMA = B([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
const IHDR3 = chunk('IHDR', B(be32(1), be32(1), [8, 3, 0, 0, 0]));
const PLTE = chunk('PLTE', B([255, 0, 0, 0, 255, 0]));
const TRNS = chunk('tRNS', B([128, 255]));
const IDAT = chunk('IDAT', B([0x78, 0x9C, 1, 2, 3]));
const IEND = chunk('IEND', B([]));
{
    const SPLT = 'sPLT-entries: seed 123456 model xyz';
    const HIST = 'hIST-free-text';
    const file = B(FIRMA, IHDR3, PLTE, chunk('sPLT', B('pal\0', [8], SPLT)), chunk('hIST', B(HIST)), TRNS, IDAT, IEND);
    const r = pulisci(file);
    senza('sPLT e hIST (non servono a disegnare): non partono', r.dati, [SPLT, HIST]);
    confronta('restano IHDR, PLTE, tRNS, IDAT e IEND identici', r.dati, B(FIRMA, IHDR3, PLTE, TRNS, IDAT, IEND));
    const IHDR6 = chunk('IHDR', B(be32(16), be32(16), [8, 6, 0, 0, 0]));
    const normale = B(FIRMA, IHDR6, chunk('gAMA', B(be32(45455))), chunk('pHYs', B(be32(2835), be32(2835), [1])), chunk('bKGD', B(be16(0), be16(0), be16(0))), IDAT, IEND);
    confronta('PNG normale (gAMA, pHYs, bKGD): parte identico', pulisci(normale).dati, normale);
    const animato = B(FIRMA, IHDR6, chunk('acTL', B(be32(2), be32(0))), chunk('fcTL', B(be32(0), Array(22).fill(0))), IDAT,
        chunk('fcTL', B(be32(1), Array(22).fill(0))), chunk('fdAT', B(be32(2), [0x78, 0x9C, 1])), IEND);
    confronta('PNG animato (acTL, fcTL, fdAT): parte identico', pulisci(animato).dati, animato);
}

// =============================================================================
console.log('\n--- WebP ---');
const wchunk = (tipo, corpo) => { const c = Buffer.from(corpo); return B(tipo, le32(c.length), c, c.length & 1 ? [0] : []); };
const riff = (...chunks) => { const corpo = B('WEBP', ...chunks); return B('RIFF', le32(corpo.length), corpo); };
const campiVp8x = (flag) => B([flag, 0, 0, 0], [15, 0, 0], [15, 0, 0]);
// ITALIANO: immagini vere (libwebp 1.6, 16x16 e 2x2): la pulizia legge davvero i flussi VP8 e VP8L.
// ENGLISH: real images (libwebp 1.6, 16x16 and 2x2): the cleaning really reads the VP8 and VP8L streams.
const hex = (h) => Buffer.from(h, 'hex');
const VP8 = wchunk('VP8 ', hex('d001009d012a1000100002c04c25a400023612dd42320000fef93d64abd32ed889974a9a71f683f45d172352edea437244485561843d0e1314853adfe1d8ef15090554e7db0b123d6084a3ce30bf87cc1eab18340000'));
const VP8_2X2 = wchunk('VP8 ', hex('b001009d012a0200020002c04c25a40002f87438140000feccff80000000'));
const ALFA_16 = hex('01b98ce87f8048db6666e667fe0d1d9e464cc004506bee02'); // ALPH metodo 1 / method 1
// ITALIANO: il profilo colore piu' piccolo che si usa (libpng, skcms): 132 byte di intestazione con la firma
//           'acsp'. Uno finto non parte (nel WebP dalla revisione 2 del 23/11/2026, come in JPEG e PNG).
// ENGLISH: the smallest usable colour profile (libpng, skcms): a 132-byte header with the 'acsp' signature.
//          A fake one is not sent (in WebP since review 2 of 23/11/2026, as in JPEG and PNG).
const PROFILO_MINIMO = (() => { const p = Buffer.alloc(132); p.writeUInt32BE(132, 0); p.write('mntrRGB XYZ ', 12, 'latin1'); p.write('acsp', 36, 'latin1'); return p; })();
{
    const CODA = 'VP8X-TAIL someone';
    const r = pulisci(riff(wchunk('VP8X', B(campiVp8x(0x20 | 0x08), CODA)), VP8, wchunk('EXIF', B('Exif gps'))));
    senza('coda dopo i 10 byte di VP8X ed EXIF: non partono', r.dati, [CODA, 'Exif gps']);
    // ITALIANO: senza ICCP va via anche il segno del profilo: resta solo se parte un ICCP (23/11/2026).
    // ENGLISH: without an ICCP the profile flag goes too: it stays only if an ICCP goes (23/11/2026).
    confronta('resta VP8X di 10 byte (senza i segni EXIF e del profilo assente), VP8 identica, lunghezza RIFF giusta', r.dati, riff(wchunk('VP8X', campiVp8x(0)), VP8));
    const CODA_DISPARI = 'odd-tail';
    const r2 = pulisci(riff(wchunk('VP8X', B(campiVp8x(0x10), CODA_DISPARI, 'x')), wchunk('ALPH', B([0, 9, 9])), VP8));
    confronta('VP8X di lunghezza dispari con la coda: 10 byte, il resto identico', r2.dati, riff(wchunk('VP8X', campiVp8x(0x10)), wchunk('ALPH', B([0, 9, 9])), VP8));
    const normale = riff(wchunk('VP8X', campiVp8x(0x20)), wchunk('ICCP', PROFILO_MINIMO), VP8);
    confronta('WebP normale (VP8X di 10 byte, ICCP): parte identico', pulisci(normale).dati, normale);
    const semplice = riff(VP8);
    confronta('WebP semplice: parte identico', pulisci(semplice).dati, semplice);
}

// =============================================================================
// ITALIANO: GIRO 3, REVISIONE. Le parti che chi disegna non legge (o che lo fanno fermare) e che
//           partivano intere con un testo dentro. Ogni regola ha accanto il caso vicino che deve
//           restare identico. Le regole sono state provate su foto vere con libpng 1.6.57,
//           libjpeg-turbo 3.1 e libwebp 1.6: pixel identici prima e dopo.
// ENGLISH: ROUND 3, REVIEW. The parts the decoder does not read (or that make it stop) and that went
//          whole with a text inside. Every rule has next to it the neighbouring case that must stay
//          identical. The rules were tried on real photos with libpng 1.6.57, libjpeg-turbo 3.1 and
//          libwebp 1.6: identical pixels before and after.
const rifiutata = (cosa, file) => {
    let errore = null;
    try { M.stripImageMetadata(new Uint8Array(file)); } catch (e) { errore = e; }
    dice(cosa, errore !== null && errore.message === 'Unsupported file type', errore ? errore.message : 'la foto partirebbe');
};
const T = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
const crc = (b) => { let c = 0xFFFFFFFF; for (const x of b) c = T[(c ^ x) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const chunkCrc = (tipo, corpo) => { const d = B(corpo); return B(be32(d.length), tipo, d, be32(crc(B(tipo, d)))); };
const SEGRETO = 'SEGRETO prompt: masterpiece, Via Roma 12';

console.log('\n--- JPEG: marcatori riservati e FF 00 fuori dai dati ---');
for (const m of [0xF0, 0xF7, 0xFD, 0xDE, 0xDF, 0xC8, 0x02, 0xBF]) {
    rifiutata(`marcatore riservato 0x${m.toString(16)} con un testo: la foto non parte`, B([0xFF, 0xD8], JFIF_NORMALE, seg(m, B(SEGRETO)), IMMAGINE));
}
rifiutata('un secondo SOI con un testo: la foto non parte', B([0xFF, 0xD8], JFIF_NORMALE, seg(0xD8, B(SEGRETO)), IMMAGINE));
{
    // ITALIANO: prima della correzione FF 00 era letto come una parte con lunghezza: qui il file risultava rovinato.
    // ENGLISH: before the fix FF 00 was read as a part with a length: here the file came out as damaged.
    let r = null;
    try { r = pulisci(B([0xFF, 0xD8], JFIF_NORMALE, [0xFF, 0x00], SEGRETO, IMMAGINE)); } catch (e) { dice('FF 00 fuori dai dati compressi: la foto si pulisce', false, e.message); }
    if (r) {
        senza('FF 00 fuori dai dati compressi, con un testo dopo: non parte', r.dati, [SEGRETO]);
        confronta('senza FF 00 e il testo il resto identico', r.dati, B([0xFF, 0xD8], JFIF_NORMALE, IMMAGINE));
    }
    const DAC = seg(0xCC, B([0x10, 0x01]));
    const conDac = B([0xFF, 0xD8], JFIF_NORMALE, DQT, seg(0xC9, B([8], be16(16), be16(16), [1, 1, 0x11, 0])), DAC, SOS, DATI, EOI);
    confronta('caso vicino: JPEG aritmetico (SOF9, DAC) parte identico', pulisci(conDac).dati, conDac);
    const tem = B([0xFF, 0xD8], JFIF_NORMALE, [0xFF, 0x01], IMMAGINE);
    confronta('caso vicino: il marcatore TEM (0x01, senza lunghezza) parte identico', pulisci(tem).dati, tem);
}

console.log('\n--- PNG: parti dell\'immagine con un testo dentro ---');
const IHDR = (colore, profondita = 8) => chunk('IHDR', B(be32(1), be32(1), [profondita, colore, 0, 0, 0]));
const PLTE_TESTO = chunk('PLTE', B(SEGRETO, 'xx')); // 42 byte = 14 colori / 14 colours
{
    for (const [colore, nome] of [[2, 'a colori pieni'], [6, 'con il canale alfa'], [0, 'in grigio']]) {
        const r = pulisci(B(FIRMA, IHDR(colore), PLTE_TESTO, IDAT, IEND));
        senza(`PLTE in un PNG ${nome} (colore ${colore}): non parte`, r.dati, [SEGRETO]);
        confronta(`  senza PLTE il resto identico (colore ${colore})`, r.dati, B(FIRMA, IHDR(colore), IDAT, IEND));
    }
    const pal1 = chunk('PLTE', B([0, 0, 0, 255, 255, 255]));
    const r = pulisci(B(FIRMA, IHDR(3, 1), chunk('PLTE', B([0, 0, 0, 255, 255, 255], SEGRETO, 'xx')), IDAT, IEND));
    senza('PLTE con piu\' colori di quelli della profondita\' (1 bit = 2): i colori in piu\' non partono', r.dati, [SEGRETO]);
    confronta('  resta la PLTE dei 2 colori, con il CRC giusto', r.dati, B(FIRMA, IHDR(3, 1), chunkCrc('PLTE', B([0, 0, 0, 255, 255, 255])), IDAT, IEND));
    const giusta = B(FIRMA, IHDR(3, 1), pal1, IDAT, IEND);
    confronta('caso vicino: PLTE di 2 colori con 1 bit parte identica', pulisci(giusta).dati, giusta);
    rifiutata('una seconda PLTE in un PNG a tavolozza: la foto non parte', B(FIRMA, IHDR3, PLTE, PLTE_TESTO, IDAT, IEND));
}
{
    const TRNS_TESTO = chunk('tRNS', B(SEGRETO));
    for (const colore of [0, 2, 4, 6]) {
        const r = pulisci(B(FIRMA, IHDR(colore), TRNS_TESTO, IDAT, IEND));
        senza(`tRNS della misura sbagliata (colore ${colore}): non parte`, r.dati, [SEGRETO]);
        confronta(`  senza tRNS il resto identico (colore ${colore})`, r.dati, B(FIRMA, IHDR(colore), IDAT, IEND));
    }
    const grigio = B(FIRMA, IHDR(0), chunk('tRNS', B(be16(7))), IDAT, IEND);
    confronta('caso vicino: tRNS di 2 byte in grigio parte identico', pulisci(grigio).dati, grigio);
    const rgb = B(FIRMA, IHDR(2), chunk('tRNS', B(be16(1), be16(2), be16(3))), IDAT, IEND);
    confronta('caso vicino: tRNS di 6 byte a colori pieni parte identico', pulisci(rgb).dati, rgb);
    // ITALIANO: decisione del 23/11/2026: la tRNS piu' lunga si taglia ai colori della tavolozza.
    // ENGLISH: decision of 23/11/2026: the longer tRNS is cut to the palette colours.
    const r = pulisci(B(FIRMA, IHDR3, PLTE, chunk('tRNS', B([1, 2], SEGRETO)), IDAT, IEND));
    senza('tRNS piu\' lunga della tavolozza: la parte in piu\' non parte', r.dati, [SEGRETO]);
    confronta('  resta la tRNS dei 2 colori, con il CRC giusto', r.dati, B(FIRMA, IHDR3, PLTE, chunkCrc('tRNS', B([1, 2])), IDAT, IEND));
    const prima = pulisci(B(FIRMA, IHDR3, TRNS, PLTE, IDAT, IEND));
    confronta('tRNS prima della PLTE (libpng la ignora): non parte', prima.dati, B(FIRMA, IHDR3, PLTE, IDAT, IEND));
}
{
    const FCTL = chunk('fcTL', B(be32(0), Array(22).fill(0)));
    const r = pulisci(B(FIRMA, IHDR(6), IDAT, FCTL, chunk('fdAT', B(be32(1), SEGRETO)), IEND));
    senza('fcTL e fdAT senza acTL (PNG non animato): non partono', r.dati, [SEGRETO]);
    confronta('  il resto identico', r.dati, B(FIRMA, IHDR(6), IDAT, IEND));
    const tardi = pulisci(B(FIRMA, IHDR(6), IDAT, chunk('acTL', B(be32(2), be32(0))), FCTL, chunk('fdAT', B(be32(1), SEGRETO)), IEND));
    senza('acTL dopo il primo IDAT (l\'animazione non vale): acTL, fcTL e fdAT non partono', tardi.dati, [SEGRETO]);
    confronta('  il resto identico', tardi.dati, B(FIRMA, IHDR(6), IDAT, IEND));
    rifiutata('parte "critica" sconosciuta (XXXX) con un testo: la foto non parte', B(FIRMA, IHDR(2), chunk('XXXX', B(SEGRETO)), IDAT, IEND));
    rifiutata('IHDR di 14 byte: la foto non parte', B(FIRMA, chunk('IHDR', B(be32(1), be32(1), [8, 2, 0, 0, 0], 'x')), IDAT, IEND));
    rifiutata('IHDR che non e\' la prima parte: la foto non parte', B(FIRMA, chunk('gAMA', B(be32(45455))), IHDR(2), IDAT, IEND));
    rifiutata('una seconda IHDR: la foto non parte', B(FIRMA, IHDR(2), IHDR(2), IDAT, IEND));
    // ITALIANO: senza IHDR (come i PNG minimi delle altre prove) la foto parte, ma senza le parti di colore.
    // ENGLISH: without IHDR (like the minimal PNGs of the other tests) the photo goes, but without the colour parts.
    const senzaIhdr = pulisci(B(FIRMA, PLTE_TESTO, chunk('tRNS', B(SEGRETO)), IDAT, IEND));
    confronta('PNG senza IHDR: partono solo IDAT e IEND', senzaIhdr.dati, B(FIRMA, IDAT, IEND));
    const minimo = B(FIRMA, IEND);
    confronta('caso vicino: il PNG minimo (firma + IEND) parte identico', pulisci(minimo).dati, minimo);
    const iend = pulisci(B(FIRMA, IHDR(2), IDAT, chunk('IEND', B(SEGRETO))));
    senza('IEND con dei dati dentro: i dati non partono', iend.dati, [SEGRETO]);
    confronta('  resta una IEND vuota con il CRC giusto', iend.dati, B(FIRMA, IHDR(2), IDAT, B(be32(0), 'IEND', [0xAE, 0x42, 0x60, 0x82])));
}
{
    const r = pulisci(B(FIRMA, IHDR(2), chunk('gAMA', B(be32(45455), SEGRETO)), chunk('bKGD', B(be16(1), be16(2), be16(3), SEGRETO)),
        chunk('sRGB', B([0], SEGRETO)), chunk('pHYs', B(be32(2835), be32(2835), [1], SEGRETO)), chunk('sBIT', B([8, 8, 8], SEGRETO)), IDAT, IEND));
    senza('gAMA, bKGD, sRGB, pHYs e sBIT della misura sbagliata (libpng le ignora): non partono', r.dati, [SEGRETO]);
    confronta('  il resto identico', r.dati, B(FIRMA, IHDR(2), IDAT, IEND));
    const giuste = B(FIRMA, IHDR(2), chunk('gAMA', B(be32(45455))), chunk('cHRM', B(Array(32).fill(1))), chunk('sRGB', B([0])), chunk('sBIT', B([8, 8, 8])),
        chunk('bKGD', B(be16(1), be16(2), be16(3))), chunk('pHYs', B(be32(2835), be32(2835), [1])), chunk('iCCP', B('ICC Profile\0', [0], zlib.deflateSync(PROFILO_MINIMO))), IDAT, IEND);
    confronta('caso vicino: le stesse parti della misura giusta (e iCCP) partono identiche', pulisci(giuste).dati, giuste);
    const pal = B(FIRMA, IHDR3, PLTE, chunk('bKGD', B([1])), chunk('sBIT', B([8, 8, 8])), TRNS, IDAT, IEND);
    confronta('caso vicino: bKGD di 1 byte, sBIT di 3 e tRNS di 2 in un PNG a tavolozza partono identici', pulisci(pal).dati, pal);
}

console.log('\n--- WebP: parti che chi disegna non legge ---');
const VP8L = wchunk('VP8L', B([0x2F, 1, 0, 0, 0]));
{
    const r = pulisci(riff(wchunk('VP8X', campiVp8x(0)), wchunk('ALPH', B([1], SEGRETO)), VP8));
    senza('ALPH senza il segno della trasparenza (libwebp non la usa): non parte', r.dati, [SEGRETO]);
    confronta('  il resto identico', r.dati, riff(wchunk('VP8X', campiVp8x(0)), VP8));
    const conSegno = riff(wchunk('VP8X', campiVp8x(0x10)), wchunk('ALPH', ALFA_16), VP8);
    confronta('caso vicino: ALPH con il segno, prima della VP8, parte identica', pulisci(conSegno).dati, conSegno);
    const ALPH = wchunk('ALPH', B([1], SEGRETO));
    for (const [nome, file, atteso] of [
        ['ALPH prima di una VP8L (ha gia\' la sua trasparenza)', riff(wchunk('VP8X', campiVp8x(0x10)), ALPH, VP8L), riff(wchunk('VP8X', campiVp8x(0x10)), VP8L)],
        ['ALPH dopo la VP8', riff(wchunk('VP8X', campiVp8x(0x10)), VP8, ALPH), riff(wchunk('VP8X', campiVp8x(0x10)), VP8)],
        ['una seconda ALPH', riff(wchunk('VP8X', campiVp8x(0x10)), wchunk('ALPH', ALFA_16), ALPH, VP8), riff(wchunk('VP8X', campiVp8x(0x10)), wchunk('ALPH', ALFA_16), VP8)],
        ['ALPH in un WebP animato (la trasparenza sta nei fotogrammi)', riff(wchunk('VP8X', campiVp8x(0x10 | 0x02)), wchunk('ANIM', B(Array(6).fill(0))), ALPH, wchunk('ANMF', B(Array(16).fill(0), VP8))),
            riff(wchunk('VP8X', campiVp8x(0x10 | 0x02)), wchunk('ANIM', B(Array(6).fill(0))), wchunk('ANMF', B(Array(16).fill(0), VP8)))],
    ]) {
        const x = pulisci(file);
        senza(nome + ': non parte', x.dati, [SEGRETO]);
        confronta('  il resto identico', x.dati, atteso);
    }
    // ITALIANO: tela 2x2: un'ALPH non compressa (metodo 0) usa 1 + 4 byte.
    // ENGLISH: 2x2 canvas: an uncompressed ALPH (method 0) uses 1 + 4 bytes.
    const tela2 = (flag) => B([flag, 0, 0, 0], [1, 0, 0], [1, 0, 0]);
    const raw = pulisci(riff(wchunk('VP8X', tela2(0x10)), wchunk('ALPH', B([0], [9, 8, 7, 6], SEGRETO)), VP8_2X2));
    senza('ALPH non compressa con dei byte dopo larghezza x altezza: i byte in piu\' non partono', raw.dati, [SEGRETO]);
    confronta('  resta l\'ALPH di 1 + 4 byte', raw.dati, riff(wchunk('VP8X', tela2(0x10)), wchunk('ALPH', B([0], [9, 8, 7, 6])), VP8_2X2));
    const rawGiusta = riff(wchunk('VP8X', tela2(0x10)), wchunk('ALPH', B([0], [9, 8, 7, 6])), VP8_2X2);
    confronta('caso vicino: ALPH non compressa della misura giusta parte identica', pulisci(rawGiusta).dati, rawGiusta);
}
{
    const r = pulisci(riff(wchunk('VP8X', campiVp8x(0)), wchunk('ANIM', B(Array(6).fill(0))), wchunk('ANMF', B(SEGRETO)), VP8));
    senza('ANIM e ANMF senza il segno dell\'animazione: non partono', r.dati, [SEGRETO]);
    confronta('  il resto identico', r.dati, riff(wchunk('VP8X', campiVp8x(0)), VP8));
    const ANMF = wchunk('ANMF', B(Array(16).fill(0), VP8));
    const animato = riff(wchunk('VP8X', campiVp8x(0x02)), wchunk('ANIM', B([1, 2, 3, 4, 0, 0])), ANMF, ANMF);
    confronta('caso vicino: WebP animato parte identico', pulisci(animato).dati, animato);
    const lungo = pulisci(riff(wchunk('VP8X', campiVp8x(0x02)), wchunk('ANIM', B([1, 2, 3, 4, 0, 0], SEGRETO)), ANMF));
    senza('ANIM piu\' lunga dei suoi 6 byte: i byte in piu\' non partono', lungo.dati, [SEGRETO]);
    confronta('  resta ANIM di 6 byte, il resto identico', lungo.dati, riff(wchunk('VP8X', campiVp8x(0x02)), wchunk('ANIM', B([1, 2, 3, 4, 0, 0])), ANMF));
    const icc = pulisci(riff(wchunk('VP8X', campiVp8x(0)), wchunk('ICCP', B(SEGRETO)), VP8));
    senza('ICCP senza il segno del profilo colore (non viene letto): non parte', icc.dati, [SEGRETO]);
    confronta('  il resto identico', icc.dati, riff(wchunk('VP8X', campiVp8x(0)), VP8));
    const coda = pulisci(riff(VP8, wchunk('ICCP', B(SEGRETO)), wchunk('ALPH', B(SEGRETO))));
    senza('WebP semplice con altre parti dopo l\'immagine (ignorate): non partono', coda.dati, [SEGRETO]);
    confronta('  resta la sola VP8', coda.dati, riff(VP8));
    const sempliceL = riff(VP8L);
    confronta('caso vicino: WebP semplice senza perdita (VP8L) parte identico', pulisci(sempliceL).dati, sempliceL);
}

// =============================================================================
// ITALIANO: PROFILO COLORE, NIENTE DOPO LA SUA MISURA (revisione del 23/11/2026). Chi usa il profilo
//           (skcms in Chromium, libpng) non legge niente dopo la misura scritta nei suoi primi 4 byte:
//           nel PNG quei byte non partivano gia', nel JPEG (APP2) e nel WebP (ICCP) si'. Nel JPEG il
//           profilo puo' essere diviso in piu' APP2 numerati, uniti in ordine di numero.
// ENGLISH: COLOUR PROFILE, NOTHING AFTER ITS SIZE (review of 23/11/2026). Whoever uses the profile
//          (skcms in Chromium, libpng) reads nothing after the size written in its first 4 bytes: in
//          PNG those bytes were already not sent, in JPEG (APP2) and WebP (ICCP) they were. In JPEG
//          the profile can be split over several numbered APP2 segments, joined in number order.
console.log('\n--- Profilo colore: niente dopo la sua misura (JPEG APP2, WebP ICCP) ---');
{
    const profilo = (n) => { const p = Buffer.alloc(n, 0x41); p.writeUInt32BE(n, 0); p.write('acsp', 36, 'latin1'); return p; };
    const P = profilo(200);
    const app2 = (n, quanti, pezzo) => seg(0xE2, B('ICC_PROFILE\0', [n, quanti], pezzo));
    const jpeg = (...parti) => B([0xFF, 0xD8], JFIF_NORMALE, ...parti, IMMAGINE);

    const normale = jpeg(app2(1, 1, P));
    confronta('caso vicino: JPEG con il profilo della misura giusta parte identico', pulisci(normale).dati, normale);
    const coda = pulisci(jpeg(app2(1, 1, B(P, SEGRETO))));
    senza('JPEG: testo dopo la misura del profilo (un APP2): non parte', coda.dati, [SEGRETO]);
    confronta('  resta l\'APP2 con il solo profilo', coda.dati, normale);

    // ITALIANO: tre APP2 in disordine (2, 1, 3): la misura finisce nel 2, il 3 e' tutto dopo.
    // ENGLISH: three APP2 out of order (2, 1, 3): the size ends in number 2, number 3 is all after it.
    const diviso = pulisci(jpeg(app2(2, 3, B(P.subarray(120), SEGRETO.slice(0, 10))), app2(1, 3, P.subarray(0, 120)), app2(3, 3, B(SEGRETO.slice(10)))));
    senza('JPEG: profilo diviso in tre APP2 in disordine, testo nel secondo e nel terzo: non parte', diviso.dati, [SEGRETO.slice(0, 10), SEGRETO.slice(10)]);
    // ITALIANO: il 3, tutto dopo la misura, non parte e il totale scritto negli altri diventa 2: un APP2
    //           con la sola intestazione farebbe scartare il profilo a Chromium (Skia salta i pezzi vuoti
    //           e poi lo trova incompleto), che invece lo usava (revisione 2 del 23/11/2026).
    // ENGLISH: number 3, all after the size, is not sent and the total written in the others becomes 2: an
    //          APP2 with only its header would make Chromium drop the profile (Skia skips empty pieces and
    //          then finds it incomplete), while it used it (review 2 of 23/11/2026).
    confronta('  restano il 2 accorciato e l\'1, nello stesso ordine, con il totale 2', diviso.dati,
        jpeg(app2(2, 2, P.subarray(120)), app2(1, 2, P.subarray(0, 120))));
    const divisoGiusto = jpeg(app2(1, 2, P.subarray(0, 77)), app2(2, 2, P.subarray(77)));
    confronta('caso vicino: profilo diviso in due APP2 senza niente dopo: parte identico', pulisci(divisoGiusto).dati, divisoGiusto);
    const divisoAlContrario = jpeg(app2(2, 2, P.subarray(77)), app2(1, 2, P.subarray(0, 77)));
    confronta('caso vicino: profilo diviso in due APP2 in ordine inverso senza niente dopo: parte identico', pulisci(divisoAlContrario).dati, divisoAlContrario);
    const vuotoInMezzo = jpeg(app2(1, 3, P.subarray(0, 100)), app2(2, 3, B([])), app2(3, 3, P.subarray(100)));
    confronta('caso vicino: un APP2 vuoto in mezzo (libjpeg-turbo usa il profilo): parte identico', pulisci(vuotoInMezzo).dati, vuotoInMezzo);

    // ITALIANO: NUMERAZIONE ROTTA (revisione 2 del 23/11/2026). libjpeg-turbo (jpeg_read_icc_profile) e
    //           Chromium (Skia) scartano il profilo se un numero e' 0 o oltre il totale, se i totali non
    //           sono uguali, se un numero e' doppio o manca, o se il profilo e' vuoto; prima partiva intero
    //           con il testo in coda. Ora, come nel PNG, non parte nessun APP2 del profilo. Lo stesso per
    //           un profilo senza la firma 'acsp' o con la misura oltre i suoi byte (skcms lo scarta).
    // ENGLISH: BROKEN NUMBERING (review 2 of 23/11/2026). libjpeg-turbo (jpeg_read_icc_profile) and
    //          Chromium (Skia) drop the profile if a number is 0 or beyond the total, if the totals are not
    //          equal, if a number is doubled or missing, or if the profile is empty; it used to go whole
    //          with the tail text. Now, as in PNG, no APP2 of the profile is sent. The same for a profile
    //          without the 'acsp' signature or with its size beyond its bytes (skcms drops it).
    const a = P.subarray(0, 100), b = P.subarray(100);
    const rotti = [
        ['numero doppio', [app2(1, 2, a), app2(1, 2, a), app2(2, 2, B(b, SEGRETO))]],
        ['totali diversi', [app2(1, 2, a), app2(2, 3, B(b, SEGRETO))]],
        ['pezzo mancante', [app2(1, 3, a), app2(3, 3, B(b, SEGRETO))]],
        ['numero 0', [app2(0, 1, B(P, SEGRETO))]],
        ['numero oltre il totale', [app2(2, 1, B(P, SEGRETO))]],
        ['totale 0', [app2(1, 0, B(P, SEGRETO))]],
        ['tutti i pezzi vuoti', [app2(1, 2, B([])), app2(2, 2, B([]))]],
        ['profilo senza la firma acsp', [app2(1, 1, B(SEGRETO))]],
        ['misura scritta oltre i byte del profilo', [app2(1, 1, B(be32(300), P.subarray(4)))]],
    ];
    for (const [cosa, pezzi] of rotti) {
        const r = pulisci(jpeg(...pezzi));
        senza('JPEG, profilo che non si usa (' + cosa + '): non parte', r.dati, [SEGRETO]);
        confronta('  nessun APP2 del profilo, il resto identico', r.dati, jpeg());
    }
    const treTotali = pulisci(jpeg(app2(1, 2, a), app2(2, 3, B(b, SEGRETO)), app2(3, 3, B(SEGRETO))));
    senza('JPEG, totali diversi su tre APP2: non parte nessuno dei tre', treTotali.dati, [SEGRETO]);
    confronta('  il resto identico', treTotali.dati, jpeg());
    const SOF2 = seg(0xC2, B([8], be16(16), be16(16), [1, 1, 0x11, 0]));
    const dopoScansione = pulisci(B([0xFF, 0xD8], JFIF_NORMALE, app2(1, 1, P), DQT, SOF2, DHT, SOS, DATI, app2(1, 1, B(SEGRETO)), DHT, SOS, DATI, EOI));
    senza('JPEG: un APP2 del profilo dopo la prima scansione (nessuno lo legge): non parte', dopoScansione.dati, [SEGRETO]);
    confronta('  il resto identico', dopoScansione.dati, B([0xFF, 0xD8], JFIF_NORMALE, app2(1, 1, P), DQT, SOF2, DHT, SOS, DATI, DHT, SOS, DATI, EOI));

    const conIcc = (...icc) => riff(wchunk('VP8X', campiVp8x(0x20)), ...icc, VP8);
    const webpNormale = conIcc(wchunk('ICCP', P));
    confronta('caso vicino: WebP con il profilo della misura giusta parte identico', pulisci(webpNormale).dati, webpNormale);
    const webpCoda = pulisci(conIcc(wchunk('ICCP', B(P, SEGRETO))));
    senza('WebP: testo dopo la misura del profilo (ICCP): non parte', webpCoda.dati, [SEGRETO]);
    confronta('  resta l\'ICCP con il solo profilo, lunghezza RIFF giusta', webpCoda.dati, webpNormale);
    const P201 = profilo(201);
    confronta('WebP: profilo di misura dispari con la coda: ICCP con il byte di riempimento', pulisci(conIcc(wchunk('ICCP', B(P201, SEGRETO)))).dati, conIcc(wchunk('ICCP', P201)));
    const secondo = pulisci(conIcc(wchunk('ICCP', P), wchunk('ICCP', B(SEGRETO))));
    senza('WebP: un secondo ICCP (Chromium legge solo il primo): non parte', secondo.dati, [SEGRETO]);
    confronta('  resta il primo', secondo.dati, webpNormale);

    // ITALIANO: ICCP CHE NON E' UN PROFILO (revisione 2 del 23/11/2026). libwebp passa i byte dell'ICCP com'e'
    //           e Chromium (webp_image_decoder, ReadColorProfile) li da' a skcms, che scarta un profilo
    //           senza 'acsp' o con la misura fuori dai suoi byte: la foto si disegna come senza profilo.
    //           Prima partiva intero con il testo; ora, come in JPEG e PNG, non parte, e nell'intestazione
    //           VP8X si toglie il segno del profilo (libwebp vuole il segno solo con la parte ICCP).
    // ENGLISH: AN ICCP THAT IS NOT A PROFILE (review 2 of 23/11/2026). libwebp passes the ICCP bytes as they
    //          are and Chromium (webp_image_decoder, ReadColorProfile) hands them to skcms, which drops a
    //          profile without 'acsp' or with its size outside its bytes: the photo is drawn as without a
    //          profile. It used to go whole with the text; now, as in JPEG and PNG, it is not sent, and the
    //          profile flag in the VP8X header is cleared (libwebp wants the flag only with an ICCP part).
    const senzaIcc = riff(wchunk('VP8X', campiVp8x(0)), VP8);
    const finti = [
        ['solo testo, senza la firma acsp', B(SEGRETO)],
        ['misura scritta oltre i byte del profilo', B(be32(300), P.subarray(4), SEGRETO)],
        ['misura scritta sotto i 132 byte', B(be32(100), P.subarray(4), SEGRETO)],
        ['meno di 132 byte, con la firma acsp', B(P.subarray(0, 60), SEGRETO)],
    ];
    for (const [cosa, corpo] of finti) {
        const r = pulisci(conIcc(wchunk('ICCP', corpo)));
        senza('WebP, ICCP che non e\' un profilo (' + cosa + '): non parte', r.dati, [SEGRETO]);
        confronta('  niente ICCP e niente segno del profilo in VP8X, il resto identico', r.dati, senzaIcc);
    }
    const primoFinto = pulisci(conIcc(wchunk('ICCP', B(SEGRETO)), wchunk('ICCP', P)));
    senza('WebP: primo ICCP finto e un secondo vero (Chromium legge solo il primo): non parte nessuno', primoFinto.dati, [SEGRETO]);
    confronta('  niente ICCP e niente segno del profilo', primoFinto.dati, senzaIcc);
    const ALPH = wchunk('ALPH', B([0, 9, 9]));
    const conAlfa = pulisci(riff(wchunk('VP8X', B(campiVp8x(0x20 | 0x10), 'VP8X-TAIL')), wchunk('ICCP', B(SEGRETO)), ALPH, VP8));
    senza('WebP con alfa e coda di VP8X, ICCP finto: non partono', conAlfa.dati, [SEGRETO, 'VP8X-TAIL']);
    confronta('  resta VP8X di 10 byte con il solo segno dell\'alfa, ALPH e VP8 identiche', conAlfa.dati, riff(wchunk('VP8X', campiVp8x(0x10)), ALPH, VP8));
    const ANMF = wchunk('ANMF', B(Array(16).fill(0), VP8));
    const ANIM = wchunk('ANIM', B([1, 2, 3, 4, 0, 0]));
    const animato = pulisci(riff(wchunk('VP8X', campiVp8x(0x20 | 0x02)), wchunk('ICCP', B(SEGRETO)), ANIM, ANMF));
    senza('WebP animato con ICCP finto: non parte', animato.dati, [SEGRETO]);
    confronta('  resta il segno dell\'animazione, ANIM e ANMF identiche', animato.dati, riff(wchunk('VP8X', campiVp8x(0x02)), ANIM, ANMF));
    const veroConAlfa = riff(wchunk('VP8X', campiVp8x(0x20 | 0x10)), wchunk('ICCP', PROFILO_MINIMO), ALPH, VP8);
    confronta('caso vicino: WebP con alfa e un profilo vero di 132 byte parte identico', pulisci(veroConAlfa).dati, veroConAlfa);
    const veroAnimato = riff(wchunk('VP8X', campiVp8x(0x20 | 0x02)), wchunk('ICCP', P201), ANIM, ANMF);
    confronta('caso vicino: WebP animato con un profilo vero di misura dispari parte identico', pulisci(veroAnimato).dati, veroAnimato);
}

console.log(`\n${guai === 0 ? 'TUTTO A POSTO' : 'PROBLEMI: ' + guai} (${fatti} controlli)`);
process.exit(guai === 0 ? 0 : 1);

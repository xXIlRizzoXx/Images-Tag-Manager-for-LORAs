/* ITALIANO: PROVA DEI TESTI NASCOSTI DOPO LA FINE DEI DATI DELL'IMMAGINE (PNG E WEBP)
   I pixel di PNG e WebP sono flussi compressi senza una misura scritta: chi disegna legge il flusso
   fino alla sua fine e ignora quello che resta. La pulizia prima dell'invio a Google mandava interi
   i byte dopo la fine del flusso zlib dentro un IDAT, un IDAT in piu' dopo la fine dei dati, i byte in
   coda a VP8 e VP8L (e all'alfa di ALPH, e dentro i fotogrammi ANMF), il nome libero del profilo iCCP
   e i byte dopo il profilo. Ora il flusso si legge davvero (zlib, VP8, VP8L) e parte solo quello che
   chi disegna usa. Le foto normali partono identiche byte per byte. Qui anche la tRNS di un PNG a
   tavolozza a 4 bit con 256 voci: si taglia ai 16 colori invece di toglierla (decisione del 23/11/2026).
   In fondo il tetto al lavoro e alla memoria della lettura VP8L (revisione del 23/11/2026).
   Che i pixel restino identici per libpng, libwebp e Pillow e' stato provato a parte su foto vere.
   Gira SENZA rete: si prova la VERA stripImageMetadata di src/utils/imageMetadata.ts, compilata
   con esbuild.
   Uso:  node scripts/test-ai-metadata-stream-ends.mjs   (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE TEXTS HIDDEN AFTER THE END OF THE PICTURE DATA (PNG AND WEBP)
   The pixels of PNG and WebP are compressed streams with no written size: the decoder reads the
   stream up to its end and ignores what is left. The cleaning before sending to Google sent whole the
   bytes after the end of the zlib stream inside an IDAT, an extra IDAT after the end of the data, the
   bytes at the end of VP8 and VP8L (and of ALPH's alpha, and inside the ANMF frames), the free name
   of the iCCP profile and the bytes after the profile. Now the stream is really read (zlib, VP8, VP8L)
   and only what the decoder uses goes. Normal photos go byte for byte identical. Here also the tRNS
   of a 4-bit palette PNG with 256 entries: it is cut to the 16 colours instead of being removed
   (decision of 23/11/2026). At the end the work and memory cap of the VP8L reading (review of
   23/11/2026). That the pixels stay identical for libpng, libwebp and Pillow was tested
   separately on real photos.
   Runs WITHOUT network: the REAL stripImageMetadata of src/utils/imageMetadata.ts is tested,
   compiled with esbuild.
   Usage:  node scripts/test-ai-metadata-stream-ends.mjs   (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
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
const be32 = n => [(n >>> 24) & 0xFF, (n >>> 16) & 0xFF, (n >>> 8) & 0xFF, n & 0xFF];
const le32 = n => [n & 0xFF, (n >>> 8) & 0xFF, (n >>> 16) & 0xFF, (n >>> 24) & 0xFF];
const hex = (h) => Buffer.from(h, 'hex');
const SEGRETO = 'SEGRETO prompt: masterpiece, Via Roma 12';
// ITALIANO: pulisce; un errore torna come { errore } (codice o messaggio), cosi' una prova sbagliata non ferma le altre.
// ENGLISH: cleans; an error comes back as { errore } (code or message), so one wrong case does not stop the others.
const pulisci = (file) => {
    try { const r = M.stripImageMetadata(new Uint8Array(file)); return { dati: Buffer.from(r.bytes), errore: null }; }
    catch (e) { return { dati: Buffer.alloc(0), errore: e.code || e.message }; }
};
const identica = (cosa, file) => { const r = pulisci(file); dice(cosa, !r.errore && r.dati.equals(file), r.errore || 'cambiata'); };
const uguale = (cosa, file, atteso) => {
    const r = pulisci(file);
    dice(cosa, !r.errore && r.dati.equals(atteso), r.errore || 'atteso ' + atteso.length + ' byte, avuto ' + r.dati.length);
    return r;
};
const senza = (cosa, file) => {
    const r = pulisci(file);
    dice(cosa, !r.errore && !r.dati.toString('latin1').includes(SEGRETO.slice(0, 12)), r.errore || 'il testo parte ancora');
    return r;
};
const rifiutata = (cosa, file, codice) => { const r = pulisci(file); dice(cosa, r.errore === codice, String(r.errore || 'la foto partirebbe')); };

// =============================================================================
console.log('\n--- PNG: dove finisce il flusso dei pixel ---');
const T = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
const crc = (b) => { let c = 0xFFFFFFFF; for (const x of b) c = T[(c ^ x) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const chunk = (tipo, corpo) => { const d = B(corpo); return B(be32(d.length), tipo, d, be32(crc(B(tipo, d)))); };
const FIRMA = B([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
const IEND = chunk('IEND', B([]));
const IHDR = (w, h, profondita, colore, interlacciata = 0) => chunk('IHDR', B(be32(w), be32(h), [profondita, colore, 0, 0, interlacciata]));
// ITALIANO: un'immagine 4x4 RGB: 4 righe da un byte di filtro + 12 byte.
// ENGLISH: a 4x4 RGB image: 4 rows of one filter byte + 12 bytes.
const GREZZI = Buffer.from(Array.from({ length: 4 * 13 }, (_, k) => (k % 13 === 0 ? 0 : (k * 37) & 0xFF)));
const FLUSSO = zlib.deflateSync(GREZZI);
const IHDR_RGB = IHDR(4, 4, 8, 2);
const NORMALE = B(FIRMA, IHDR_RGB, chunk('IDAT', FLUSSO), IEND);
{
    identica('caso vicino: PNG normale (un IDAT, flusso intero) parte identico', NORMALE);
    identica('caso vicino: lo stesso flusso diviso in tre IDAT parte identico',
        B(FIRMA, IHDR_RGB, chunk('IDAT', FLUSSO.subarray(0, 5)), chunk('IDAT', FLUSSO.subarray(5, 9)), chunk('IDAT', FLUSSO.subarray(9)), IEND));
    const senzaComp = zlib.deflateSync(GREZZI, { level: 0 });
    identica('caso vicino: flusso non compresso (blocchi "stored") parte identico', B(FIRMA, IHDR_RGB, chunk('IDAT', senzaComp), IEND));
    const fissi = zlib.deflateSync(GREZZI, { strategy: zlib.constants.Z_FIXED });
    identica('caso vicino: flusso con i codici fissi parte identico', B(FIRMA, IHDR_RGB, chunk('IDAT', fissi), IEND));

    senza('testo dopo la fine del flusso, dentro l\'IDAT: non parte', B(FIRMA, IHDR_RGB, chunk('IDAT', B(FLUSSO, SEGRETO)), IEND));
    uguale('  resta l\'IDAT con il solo flusso, con il CRC giusto', B(FIRMA, IHDR_RGB, chunk('IDAT', B(FLUSSO, SEGRETO)), IEND), NORMALE);
    uguale('un IDAT in piu\' dopo la fine del flusso: non parte', B(FIRMA, IHDR_RGB, chunk('IDAT', FLUSSO), chunk('IDAT', B(SEGRETO)), IEND), NORMALE);
    uguale('flusso che finisce nel secondo IDAT, con il testo in coda e in un terzo: restano i due IDAT accorciati',
        B(FIRMA, IHDR_RGB, chunk('IDAT', FLUSSO.subarray(0, 7)), chunk('IDAT', B(FLUSSO.subarray(7), SEGRETO.slice(0, 9))), chunk('IDAT', B(SEGRETO.slice(9))), IEND),
        B(FIRMA, IHDR_RGB, chunk('IDAT', FLUSSO.subarray(0, 7)), chunk('IDAT', FLUSSO.subarray(7)), IEND));
    uguale('un IDAT dopo un\'altra parte (libpng non lo legge piu\'): non parte',
        B(FIRMA, IHDR_RGB, chunk('IDAT', FLUSSO), chunk('tEXt', B('a\0b')), chunk('IDAT', B(SEGRETO)), IEND), NORMALE);
    rifiutata('flusso con piu\' byte di quelli dell\'immagine (chi disegna ignora il resto): la foto non parte',
        B(FIRMA, IHDR_RGB, chunk('IDAT', zlib.deflateSync(B(GREZZI, SEGRETO))), IEND), M.METADATI_NON_PULIBILI);
    rifiutata('flusso rovinato (blocco di tipo 3): la foto non parte', B(FIRMA, IHDR_RGB, chunk('IDAT', B([0x78, 0x9C, 0x07, 1, 2, 3])), IEND), 'Unsupported file type');
    rifiutata('intestazione zlib sbagliata: la foto non parte', B(FIRMA, IHDR_RGB, chunk('IDAT', B([0x12, 0x34], FLUSSO.subarray(2))), IEND), 'Unsupported file type');
    const tagliato = B(FIRMA, IHDR_RGB, chunk('IDAT', FLUSSO.subarray(0, FLUSSO.length - 6)), IEND);
    identica('caso vicino: flusso che finisce con i dati (copia interrotta): parte com\'e\'', tagliato);
}
{
    // ITALIANO: interlacciata (Adam7): i byte attesi sono quelli delle sette passate.
    // ENGLISH: interlaced (Adam7): the expected bytes are those of the seven passes.
    const passate = [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]];
    let n = 0;
    for (const [x0, y0, dx, dy] of passate) { const pw = Math.max(0, Math.ceil((5 - x0) / dx)), ph = Math.max(0, Math.ceil((3 - y0) / dy)); if (pw && ph) n += ph * (1 + 3 * pw); }
    const inter = B(FIRMA, IHDR(5, 3, 8, 2, 1), chunk('IDAT', zlib.deflateSync(Buffer.alloc(n, 9))), IEND);
    identica('caso vicino: PNG interlacciato 5x3 parte identico', inter);
    rifiutata('  e con un byte decompresso in piu\': la foto non parte', B(FIRMA, IHDR(5, 3, 8, 2, 1), chunk('IDAT', zlib.deflateSync(Buffer.alloc(n + 1, 9))), IEND), M.METADATI_NON_PULIBILI);
    const bit1 = B(FIRMA, IHDR(9, 2, 1, 0), chunk('IDAT', zlib.deflateSync(Buffer.alloc(2 * 3, 0))), IEND);
    identica('caso vicino: PNG a 1 bit 9x2 (2 byte per riga) parte identico', bit1);
}
{
    // ITALIANO: APNG: le fdAT di un fotogramma (con il numero d'ordine) hanno il loro flusso.
    // ENGLISH: APNG: the fdAT parts of a frame (with the sequence number) have their own stream.
    const fctl = (seq, w, h) => chunk('fcTL', B(be32(seq), be32(w), be32(h), be32(0), be32(0), [0, 1, 0, 10, 0, 0]));
    const fot = zlib.deflateSync(Buffer.alloc(2 * 7, 3)); // 2x2 RGB
    const ACTL = chunk('acTL', B(be32(2), be32(0)));
    const normale = B(FIRMA, IHDR_RGB, ACTL, fctl(0, 4, 4), chunk('IDAT', FLUSSO), fctl(1, 2, 2), chunk('fdAT', B(be32(2), fot)), IEND);
    identica('caso vicino: APNG normale parte identico', normale);
    const r = uguale('APNG: testo in coda alla fdAT e in una fdAT in piu\': restano il flusso e il solo numero d\'ordine',
        B(FIRMA, IHDR_RGB, ACTL, fctl(0, 4, 4), chunk('IDAT', FLUSSO), fctl(1, 2, 2), chunk('fdAT', B(be32(2), fot, SEGRETO)), chunk('fdAT', B(be32(3), SEGRETO)), IEND),
        B(FIRMA, IHDR_RGB, ACTL, fctl(0, 4, 4), chunk('IDAT', FLUSSO), fctl(1, 2, 2), chunk('fdAT', B(be32(2), fot)), chunk('fdAT', B(be32(3))), IEND));
    dice('  il testo non parte', !r.dati.toString('latin1').includes('SEGRETO'));
}
{
    console.log('\n--- PNG: profilo colore (iCCP) ---');
    const profilo = Buffer.alloc(200, 0x41); profilo.writeUInt32BE(200, 0); profilo.write('acsp', 36, 'latin1');
    const compresso = zlib.deflateSync(profilo);
    const giusto = chunk('iCCP', B('ICC Profile\0\0', compresso));
    identica('caso vicino: iCCP con il nome "ICC Profile" parte identica', B(FIRMA, IHDR_RGB, giusto, chunk('IDAT', FLUSSO), IEND));
    const NOME = 'Monitor di Maria Rossi';
    const r = uguale('il nome libero del profilo diventa "ICC Profile"', B(FIRMA, IHDR_RGB, chunk('iCCP', B(NOME, '\0\0', compresso)), chunk('IDAT', FLUSSO), IEND),
        B(FIRMA, IHDR_RGB, giusto, chunk('IDAT', FLUSSO), IEND));
    dice('  il nome non parte', !r.dati.toString('latin1').includes('Maria'));
    uguale('testo dopo il flusso del profilo: non parte', B(FIRMA, IHDR_RGB, chunk('iCCP', B('ICC Profile\0\0', compresso, SEGRETO)), chunk('IDAT', FLUSSO), IEND),
        B(FIRMA, IHDR_RGB, giusto, chunk('IDAT', FLUSSO), IEND));
    uguale('testo compresso dopo la misura del profilo: parte il solo profilo (non compresso)',
        B(FIRMA, IHDR_RGB, chunk('iCCP', B('ICC Profile\0\0', zlib.deflateSync(B(profilo, SEGRETO)))), chunk('IDAT', FLUSSO), IEND),
        B(FIRMA, IHDR_RGB, chunk('iCCP', B('ICC Profile\0\0', zlib.deflateSync(profilo, { level: 0 }))), chunk('IDAT', FLUSSO), IEND));
    uguale('un "profilo" senza la firma acsp (libpng non lo usa): non parte',
        B(FIRMA, IHDR_RGB, chunk('iCCP', B('ICC Profile\0\0', zlib.deflateSync(B(Buffer.alloc(4), SEGRETO, Buffer.alloc(140))))), chunk('IDAT', FLUSSO), IEND), NORMALE);
    uguale('un profilo compresso rovinato: non parte', B(FIRMA, IHDR_RGB, chunk('iCCP', B('ICC Profile\0\0', SEGRETO)), chunk('IDAT', FLUSSO), IEND), NORMALE);
}
{
    console.log('\n--- PNG a tavolozza a 4 bit con 256 voci (decisione del 23/11/2026) ---');
    const plte = Buffer.from(Array.from({ length: 768 }, (_, k) => k & 0xFF));
    const trns = Buffer.from(Array.from({ length: 256 }, (_, k) => 255 - k));
    const pixel = chunk('IDAT', zlib.deflateSync(Buffer.alloc(2 * 2, 0x12)));
    uguale('PLTE e tRNS da 256 voci a 4 bit: restano tutte e due, tagliate a 16 colori',
        B(FIRMA, IHDR(2, 2, 4, 3), chunk('PLTE', plte), chunk('tRNS', trns), pixel, IEND),
        B(FIRMA, IHDR(2, 2, 4, 3), chunk('PLTE', plte.subarray(0, 48)), chunk('tRNS', trns.subarray(0, 16)), pixel, IEND));
    identica('caso vicino: PLTE e tRNS da 16 voci a 4 bit partono identiche',
        B(FIRMA, IHDR(2, 2, 4, 3), chunk('PLTE', plte.subarray(0, 48)), chunk('tRNS', trns.subarray(0, 16)), pixel, IEND));
    identica('caso vicino: tRNS piu\' corta della tavolozza parte identica',
        B(FIRMA, IHDR(2, 2, 4, 3), chunk('PLTE', plte.subarray(0, 48)), chunk('tRNS', trns.subarray(0, 5)), pixel, IEND));
    // ITALIANO: tagliata, libpng (Chrome) la usa mentre prima la ignorava: la foto cambia aspetto per Google.
    //           La decisione resta (23/11/2026), ma deve stare fra le cose note in testa al file.
    // ENGLISH: once cut, libpng (Chrome) uses it while it used to ignore it: the photo looks different to
    //          Google. The decision stays (23/11/2026), but it must be among the known issues at the top.
    const testa = fs.readFileSync(path.join(radice, 'src/utils/imageMetadata.ts'), 'utf8').split('*/')[0].replace(/\*\*|\s+/g, ' ');
    dice('la tRNS tagliata che libpng ora usa e\' fra le cose note in testa al file (italiano e inglese)',
        /COSE NOTE:.*tRNS.*libpng.*opaca/.test(testa) && /KNOWN ISSUES:.*tRNS.*libpng.*opaque/.test(testa));
}

// =============================================================================
console.log('\n--- WebP: dove finiscono VP8, VP8L e l\'alfa ---');
const wchunk = (tipo, corpo) => { const c = B(corpo); return B(tipo, le32(c.length), c, c.length & 1 ? [0] : []); };
const riff = (...chunks) => { const corpo = B('WEBP', ...chunks); return B('RIFF', le32(corpo.length), corpo); };
// ITALIANO: immagini vere fatte da libwebp 1.6 (16x16 e 2x2).
// ENGLISH: real images made by libwebp 1.6 (16x16 and 2x2).
const VP8_16 = hex('d001009d012a1000100002c04c25a400023612dd42320000fef93d64abd32ed889974a9a71f683f45d172352edea437244485561843d0e1314853adfe1d8ef15090554e7db0b123d6084a3ce30bf87cc1eab18340000');
const ALFA_16 = hex('01b98ce87f8048db6666e667fe0d1d9e464cc004506bee02');
const VP8_2 = hex('b001009d012a0200020002c04c25a40002f87438140000feccff80000000');
const VP8L_2 = hex('2f014000001f202448438dec358504642ad15d232420538d6c99f98f3f0554403640992acc22fa1f1f');
const VP8L_16 = hex('2f0fc00300cd7521a2ffb18b88fe07240700a4485175551beeee3cf9591004402004422e24e1f6737777b96baf4e8361dbb661a86cff5f3ccc4edb481224d7f0a79f7f7a8f9f6f47280c88a191462c1a0d017802897f387ae9e31884d0682c860a83208840f09f370a1a8d41c294480028408008021f001509309dd151f99c958b0d1000008348de19806ca9cd39b9dd64b1bbdb0a19a632d15ae84ceb36e8e66fadfcdb026c0b7b87727cdbbb3e68ed756784c9993277cbf311defeaa4b43a919ab977941a031634705b6fd1d5c3d2d8f8ab6cce752a25263a6619af54703a9de2a6d94b95e2dda7474d4986a9ce6b2facae40c25a1ecbf316a54358d9549e03fbfeb51efbd86adc9fe9923b692662e88fab25fedfda7a0b2dbae7eeaf1fbd1ff2fded7f36978bf1bb6bcbcca96f0587063edec8cc9d40d0084d4d0c22de208fc80683299caed021040a288540a1a4480481aa8000942c030062662010c9a0cc254fe13680421907f20');
const VP8X_16 = (flag) => wchunk('VP8X', B([flag, 0, 0, 0], [15, 0, 0], [15, 0, 0]));
{
    for (const [nome, file] of [['VP8 16x16', riff(wchunk('VP8 ', VP8_16))], ['VP8 2x2', riff(wchunk('VP8 ', VP8_2))], ['VP8L 16x16', riff(wchunk('VP8L', VP8L_16))],
        ['VP8L 2x2', riff(wchunk('VP8L', VP8L_2))], ['VP8X con alfa compressa', riff(VP8X_16(0x10), wchunk('ALPH', ALFA_16), wchunk('VP8 ', VP8_16))]]) {
        identica(`caso vicino: WebP normale (${nome}) parte identico`, file);
    }
    const coda = senza('testo in coda alla VP8: non parte', riff(wchunk('VP8 ', B(VP8_16, SEGRETO))));
    dice('  restano la VP8 e al piu\' 3 byte dopo quelli letti', coda.dati.length >= 12 + 8 + VP8_16.length - 3 && coda.dati.length <= 12 + 8 + VP8_16.length + 4
        && coda.dati.subarray(20, 20 + VP8_16.length - 3).equals(VP8_16.subarray(0, VP8_16.length - 3)), coda.dati.length + ' byte');
    uguale('testo in coda alla VP8L: parte la sola VP8L', riff(wchunk('VP8L', B(VP8L_16, SEGRETO))), riff(wchunk('VP8L', VP8L_16)));
    uguale('testo in coda all\'alfa compressa (ALPH): parte la sola alfa', riff(VP8X_16(0x10), wchunk('ALPH', B(ALFA_16, SEGRETO)), wchunk('VP8 ', VP8_16)),
        riff(VP8X_16(0x10), wchunk('ALPH', ALFA_16), wchunk('VP8 ', VP8_16)));
    // ITALIANO: testo dentro la prima parte della VP8 (la sua misura scritta in testa cresce): diventa zeri.
    // ENGLISH: text inside the first VP8 partition (its size written at the top grows): it becomes zeros.
    const testa = VP8_16[0] | (VP8_16[1] << 8) | (VP8_16[2] << 16);
    const lun0 = testa >>> 5, nuova = ((lun0 + SEGRETO.length) << 5) | (testa & 31);
    const dentro = B([nuova & 0xFF, (nuova >> 8) & 0xFF, nuova >> 16], VP8_16.subarray(3, 10 + lun0), SEGRETO, VP8_16.subarray(10 + lun0));
    const z = senza('testo in fondo alla prima parte della VP8: non parte', riff(wchunk('VP8 ', dentro)));
    dice('  la VP8 resta della stessa misura, con zeri al posto del testo (al piu\' 3 byte tenuti)', z.dati.length === 20 + dentro.length
        && z.dati.subarray(20, 20 + 10 + lun0).equals(dentro.subarray(0, 10 + lun0)) && z.dati.subarray(20 + 10 + lun0 + 3, 20 + 10 + lun0 + SEGRETO.length).every(x => x === 0)
        && z.dati.subarray(20 + 10 + lun0 + SEGRETO.length).equals(dentro.subarray(10 + lun0 + SEGRETO.length)));
    rifiutata('VP8 rovinata (codice d\'inizio sbagliato): la foto non parte', riff(wchunk('VP8 ', B(VP8_16.subarray(0, 3), [0, 0, 0], VP8_16.subarray(6)))), 'Unsupported file type');
    rifiutata('VP8L rovinata (firma sbagliata): la foto non parte', riff(wchunk('VP8L', B([0x2E], VP8L_16.subarray(1)))), 'Unsupported file type');
    rifiutata('alfa con un metodo che libwebp non conosce (2): la foto non parte', riff(VP8X_16(0x10), wchunk('ALPH', B([2], SEGRETO)), wchunk('VP8 ', VP8_16)), 'Unsupported file type');
    identica('caso vicino: VP8L che finisce con i dati (copia interrotta) parte com\'e\'', riff(wchunk('VP8L', VP8L_16.subarray(0, 200))));
}
{
    console.log('\n--- WebP animato: dentro i fotogrammi ANMF ---');
    const testaFot = B([0, 0, 0], [0, 0, 0], [1, 0, 0], [1, 0, 0], [100, 0, 0], [0]); // x, y, w-1, h-1, durata / duration, segni / flags
    const ANIM = wchunk('ANIM', B([0, 0, 0, 0, 0, 0]));
    const VP8X_A = wchunk('VP8X', B([0x02 | 0x10, 0, 0, 0], [1, 0, 0], [1, 0, 0]));
    const ALFA_RAW = B([0], [255, 128, 0, 40]);
    const normale = riff(VP8X_A, ANIM, wchunk('ANMF', B(testaFot, wchunk('ALPH', ALFA_RAW), wchunk('VP8 ', VP8_2))), wchunk('ANMF', B(testaFot, wchunk('VP8L', VP8L_2))));
    identica('caso vicino: WebP animato (VP8 con alfa, VP8L) parte identico', normale);
    const conTesto = riff(VP8X_A, ANIM,
        wchunk('ANMF', B(testaFot, wchunk('ALPH', B(ALFA_RAW, SEGRETO)), wchunk('VP8 ', B(VP8_2, SEGRETO)), wchunk('XYZW', SEGRETO))),
        wchunk('ANMF', B(testaFot, wchunk('VP8L', B(VP8L_2, SEGRETO)), wchunk('XMP ', SEGRETO))));
    const r = senza('testo in coda all\'alfa e alle immagini dei fotogrammi e in parti sconosciute: non parte', conTesto);
    dice('  restano intestazione, alfa e immagine di ogni fotogramma', r.dati.includes(B('ALPH', le32(5), ALFA_RAW)) && r.dati.includes(B('VP8L', le32(VP8L_2.length), VP8L_2))
        && r.dati.includes(VP8_2.subarray(0, VP8_2.length - 3)) && !r.dati.includes(B('XYZW')) && !r.dati.includes(B('XMP ')));
    rifiutata('fotogramma ANMF senza immagine: la foto non parte', riff(VP8X_A, ANIM, wchunk('ANMF', B(testaFot, wchunk('XYZW', SEGRETO)))), 'Unsupported file type');
}

// =============================================================================
// ITALIANO: TETTO AL LAVORO DELLA LETTURA VP8L (revisione del 23/11/2026). Flussi VP8L scritti a mano
//           bit per bit: pochi byte che descrivono 16384 x 16384 pixel (anche per tanti fotogrammi) con
//           codici che non leggono bit tenevano occupata la finestra per secondi o minuti; 65536 gruppi
//           di codici occupavano 680 MB. Ora i tratti che non leggono bit si saltano in un colpo, le
//           tabelle si costruiscono solo per i gruppi usati, e oltre un tetto la foto non parte.
//           Che i flussi validi qui sotto siano WebP veri e' stato provato a parte con libwebp 1.6.
// ENGLISH: WORK CAP OF THE VP8L READING (review of 23/11/2026). VP8L streams written by hand bit by
//          bit: a few bytes describing 16384 x 16384 pixels (also for many frames) with codes that read
//          no bits kept the window busy for seconds or minutes; 65536 code groups took 680 MB. Now the
//          runs that read no bits are skipped at once, tables are built only for the used groups, and
//          beyond a cap the photo is not sent. That the valid streams below are real WebP files was
//          tested separately with libwebp 1.6.
console.log('\n--- WebP senza perdita: tetto al lavoro e alla memoria ---');
// ITALIANO: scrittore di bit dal meno significativo, come li legge VP8L.
// ENGLISH: bit writer, least significant bit first, as VP8L reads them.
class Bit {
    constructor() { this.b = []; this.acc = 0; this.n = 0; }
    w(v, k) { for (let i = 0; i < k; i++) { this.acc |= ((v >>> i) & 1) << this.n; if (++this.n === 8) { this.b.push(this.acc); this.acc = 0; this.n = 0; } } return this; }
    // ITALIANO: un codice di Huffman si scrive dal bit piu' alto. / ENGLISH: a Huffman code is written from its top bit.
    codice(v, k) { for (let i = k - 1; i >= 0; i--) this.w((v >>> i) & 1, 1); return this; }
    out() { return Buffer.from(this.n ? [...this.b, this.acc] : this.b); }
}
const testaVp8l = (w, h) => new Bit().w(0x2F, 8).w(w - 1, 14).w(h - 1, 14).w(0, 1).w(0, 3);
// ITALIANO: codice "semplice" di un simbolo (0 bit per pixel) o di due (1 bit).
// ENGLISH: "simple" code of one symbol (0 bits per pixel) or of two (1 bit).
const uno = (bw, s) => s < 2 ? bw.w(1, 1).w(0, 1).w(0, 1).w(s, 1) : bw.w(1, 1).w(0, 1).w(1, 1).w(s, 8);
const due = (bw, a, z) => (a < 2 ? bw.w(1, 1).w(1, 1).w(0, 1).w(a, 1) : bw.w(1, 1).w(1, 1).w(1, 1).w(a, 8)).w(z, 8);
// ITALIANO: codice "normale" con tutti i primi `quanti` simboli lunghi `l` (codice delle lunghezze a un
//           solo simbolo, quindi 0 bit per lunghezza); quanti = 2^l rende il codice completo.
// ENGLISH: "normal" code with all the first `quanti` symbols of length `l` (code-length code with a single
//          symbol, so 0 bits per length); quanti = 2^l makes the code complete.
const ORDINE = [17, 18, 0, 1, 2, 3, 4, 5, 16, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
const pieno = (bw, l, quanti, alfabeto) => {
    const k = ORDINE.indexOf(l);
    bw.w(0, 1).w(k + 1 - 4, 4);
    for (let j = 0; j <= k; j++) bw.w(j === k ? 1 : 0, 3);
    if (quanti === alfabeto) return bw.w(0, 1);
    const bits = Math.max(2, Math.ceil(Math.log2(quanti - 1)) + (Math.ceil(Math.log2(quanti - 1)) % 2));
    return bw.w(1, 1).w((bits - 2) / 2, 3).w(quanti - 2, bits);
};
// ITALIANO: codice "normale" con un solo simbolo s (anche >= 256, che il codice semplice non sa dire),
//           scritto con le corse di zeri (17 e 18) del codice delle lunghezze.
// ENGLISH: "normal" code with a single symbol s (also >= 256, which the simple code cannot express),
//          written with the zero runs (17 and 18) of the code-length code.
const soloLungo = (bw, s, alfabeto) => {
    bw.w(0, 1).w(0, 4).w(2, 3).w(2, 3).w(0, 3).w(1, 3).w(0, 1); // 17 e 18 lunghi 2, 1 lungo 1 / 17 and 18 of length 2, 1 of length 1
    const zeri = (k) => {
        while (k > 0) {
            if (k >= 11) { let r = Math.min(k, 138); if (k - r > 0 && k - r < 3) r -= 3; bw.codice(3, 2).w(r - 11, 7); k -= r; }
            else { bw.codice(2, 2).w(k - 3, 3); k = 0; }
        }
    };
    zeri(s); bw.codice(0, 1); zeri(alfabeto - s - 1);
    return bw;
};
const vp8lFile = (bw) => riff(wchunk('VP8L', bw.out()));
const animato = (n, w, h, flusso) => riff(wchunk('VP8X', B([0x02, 0, 0, 0], le32(w - 1).slice(0, 3), le32(h - 1).slice(0, 3))), wchunk('ANIM', B([0, 0, 0, 0, 0, 0])),
    ...Array.from({ length: n }, () => wchunk('ANMF', B([0, 0, 0, 0, 0, 0], le32(w - 1).slice(0, 3), le32(h - 1).slice(0, 3), [100, 0, 0, 0], wchunk('VP8L', flusso)))));
const aTempo = (file) => { const t = performance.now(); const r = pulisci(file); return { ...r, ms: performance.now() - t }; };
// ITALIANO: 16384 x 16384 di un solo colore, codici a un simbolo: 28 byte (il caso del revisore).
// ENGLISH: 16384 x 16384 of one colour, one-symbol codes: 28 bytes (the reviewer's case).
const piatta = () => { const bw = testaVp8l(16384, 16384).w(0, 1).w(0, 1).w(0, 1); for (let k = 0; k < 5; k++) uno(bw, 0); return bw; };
{
    const una = aTempo(vp8lFile(piatta()));
    dice('16384 x 16384 di un colore in 28 byte: parte identica, subito', !una.errore && una.dati.equals(vp8lFile(piatta())) && una.ms < 1500, una.errore || Math.round(una.ms) + ' ms');
    const venti = animato(20, 16384, 16384, piatta().out());
    const tante = aTempo(venti);
    dice('  e 20 fotogrammi cosi\' (prima: quasi un minuto): parte identico, subito', !tante.errore && tante.dati.equals(venti) && tante.ms < 3000, tante.errore || Math.round(tante.ms) + ' ms');
}
{
    // ITALIANO: zone di 512 pixel; la prima fila di zone e' di un colore (gruppo 0), le altre copiano 4
    //           pixel dalla riga sopra senza leggere bit (gruppo 1): 65 milioni di passi da 0 bit.
    // ENGLISH: 512-pixel areas; the first row of areas is one colour (group 0), the others copy 4 pixels
    //          from the row above reading no bits (group 1): 65 million 0-bit steps.
    const bw = testaVp8l(16384, 16384).w(0, 1).w(0, 1).w(1, 1).w(7, 3);
    bw.w(0, 1); due(bw, 0, 1); for (let k = 0; k < 4; k++) uno(bw, 0);
    for (let k = 0; k < 32 * 32; k++) bw.w(k < 32 ? 0 : 1, 1);
    uno(bw, 10); uno(bw, 20); uno(bw, 30); uno(bw, 200); uno(bw, 0);
    soloLungo(bw, 256 + 3, 280); uno(bw, 0); uno(bw, 0); uno(bw, 0); uno(bw, 0);
    const r = aTempo(vp8lFile(bw));
    dice('copie di 4 pixel senza leggere bit su 16384 x 16384: oltre il tetto, la foto non parte, subito', r.errore === M.METADATI_NON_PULIBILI && r.ms < 3000, String(r.errore || 'la foto partirebbe') + ', ' + Math.round(r.ms) + ' ms');
    // ITALIANO: caso vicino, le stesse zone su 2048 x 2048: sotto il tetto, parte identica.
    // ENGLISH: neighbouring case, the same areas on 2048 x 2048: below the cap, it goes identical.
    const p = testaVp8l(2048, 2048).w(0, 1).w(0, 1).w(1, 1).w(7, 3);
    p.w(0, 1); due(p, 0, 1); for (let k = 0; k < 4; k++) uno(p, 0);
    for (let k = 0; k < 4 * 4; k++) p.w(k < 4 ? 0 : 1, 1);
    uno(p, 10); uno(p, 20); uno(p, 30); uno(p, 200); uno(p, 0);
    soloLungo(p, 256 + 3, 280); uno(p, 0); uno(p, 0); uno(p, 0); uno(p, 0);
    identica('caso vicino: le stesse copie su 2048 x 2048 (un milione di passi) partono identiche', vp8lFile(p));
}
{
    // ITALIANO: zone di 4 pixel alternate fra un colore (gruppo 0, 0 bit) e un verde a due simboli (gruppo
    //           1, 1 bit), con un testo dopo la fine del flusso: si salta giusto, e il testo non parte.
    // ENGLISH: 4-pixel areas alternating between one colour (group 0, 0 bits) and a two-symbol green
    //          (group 1, 1 bit), with a text after the end of the stream: skipped right, the text is not sent.
    const W = 64, H = 8;
    const bw = testaVp8l(W, H).w(0, 1).w(0, 1).w(1, 1).w(0, 3);
    bw.w(0, 1); due(bw, 0, 1); for (let k = 0; k < 4; k++) uno(bw, 0);
    for (let k = 0; k < (W / 4) * (H / 4); k++) bw.w(k & 1, 1);
    uno(bw, 10); uno(bw, 20); uno(bw, 30); uno(bw, 200); uno(bw, 0);
    due(bw, 0, 1); uno(bw, 0); uno(bw, 0); uno(bw, 255); uno(bw, 0);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((x >> 2) & 1) bw.w((x * 7 + y) & 1, 1);
    const flusso = bw.out();
    identica('caso vicino: zone alternate di un colore e a 1 bit partono identiche', riff(wchunk('VP8L', flusso)));
    uguale('  e con un testo dopo la fine del flusso: parte la sola VP8L', riff(wchunk('VP8L', B(flusso, SEGRETO))), riff(wchunk('VP8L', flusso)));
}
// ITALIANO: 65536 gruppi di codici, di cui uno solo usato (il caso del revisore, 491 KB).
// ENGLISH: 65536 code groups, only one of them used (the reviewer's case, 491 KB).
const gruppi = () => {
    const bw = testaVp8l(4, 4).w(0, 1).w(0, 1).w(1, 1).w(0, 3);
    bw.w(0, 1); uno(bw, 255); uno(bw, 255); uno(bw, 0); uno(bw, 0); uno(bw, 0);
    for (let g = 0; g < 65536; g++) for (let k = 0; k < 5; k++) due(bw, 0, 1);
    bw.w(0, 4 * 4 * 4);
    return vp8lFile(bw);
};
{
    const file = gruppi();
    const r = aTempo(file);
    dice('65536 gruppi di codici, uno solo usato: parte identico', !r.errore && r.dati.equals(file), r.errore || Math.round(r.ms) + ' ms');
    // ITALIANO: la memoria si misura in un processo a parte (il picco, maxRSS): prima 680 MB.
    // ENGLISH: memory is measured in a separate process (the peak, maxRSS): 680 MB before.
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'itm-vp8l-'));
    try {
        fs.writeFileSync(path.join(dir, 'modulo.mjs'), uscita.outputFiles[0].text);
        fs.writeFileSync(path.join(dir, 'gruppi.webp'), file);
        const figlio = `const M = await import(${JSON.stringify(pathToFileURL(path.join(dir, 'modulo.mjs')).href)});
            const fs = await import('node:fs');
            let e = ''; try { M.stripImageMetadata(new Uint8Array(fs.readFileSync(${JSON.stringify(path.join(dir, 'gruppi.webp'))}))); } catch (x) { e = String(x.code || x.message); }
            console.log(JSON.stringify({ mb: Math.round(process.resourceUsage().maxRSS / 1024), e }));`;
        const p = spawnSync(process.execPath, ['--input-type=module', '-e', figlio], { encoding: 'utf8' });
        const esito = JSON.parse(p.stdout.trim() || '{}');
        dice('  e la memoria resta bassa (picco sotto i 300 MB)', p.status === 0 && !esito.e && esito.mb < 300, (p.stderr || '').slice(0, 300) + ' picco ' + esito.mb + ' MB ' + (esito.e || ''));
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
{
    // ITALIANO: 65536 zone, ognuna con il suo gruppo, e codici di 256 simboli: le tabelle dei gruppi usati
    //           passerebbero gli 800 MB; oltre il loro tetto la foto non parte.
    // ENGLISH: 65536 areas, each with its own group, and 256-symbol codes: the tables of the used groups
    //          would exceed 800 MB; beyond their cap the photo is not sent.
    const bw = testaVp8l(1024, 1024).w(0, 1).w(0, 1).w(1, 1).w(0, 3);
    bw.w(0, 1); pieno(bw, 8, 256, 280); pieno(bw, 8, 256, 256); uno(bw, 0); uno(bw, 0); uno(bw, 0);
    for (let k = 0; k < 65536; k++) bw.codice(k & 0xFF, 8).codice(k >> 8, 8);
    for (let g = 0; g < 65536; g++) { pieno(bw, 8, 256, 280); pieno(bw, 8, 256, 256); pieno(bw, 8, 256, 256); pieno(bw, 8, 256, 256); uno(bw, 0); }
    // ITALIANO: i pixel, tutti a 0: 4 codici di 8 bit a zero ciascuno (bit a zero = byte a zero in coda).
    // ENGLISH: the pixels, all 0: 4 zero 8-bit codes each (zero bits = zero bytes at the end).
    const r = aTempo(riff(wchunk('VP8L', B(bw.out(), Buffer.alloc(1024 * 1024 * 4)))));
    dice('65536 gruppi usati con tabelle grandi: oltre il tetto delle tabelle, la foto non parte', r.errore === M.METADATI_NON_PULIBILI, String(r.errore || 'la foto partirebbe') + ', ' + Math.round(r.ms) + ' ms');
}
{
    // ITALIANO: 65536 gruppi non usati, ognuno con un verde di 2328 simboli (cache di 11 bit) in 10 byte:
    //           leggerli e controllarli costa anche senza costruire le tabelle; oltre il tetto la foto non parte.
    // ENGLISH: 65536 unused groups, each with a 2328-symbol green (11-bit cache) in 10 bytes: reading and
    //          checking them costs even without building the tables; beyond the cap the photo is not sent.
    const bw = testaVp8l(4, 4).w(0, 1).w(1, 1).w(11, 4).w(1, 1).w(0, 3);
    bw.w(0, 1); uno(bw, 255); uno(bw, 255); uno(bw, 0); uno(bw, 0); uno(bw, 0);
    for (let g = 0; g < 65536; g++) { pieno(bw, 11, 2048, 2328); for (let k = 0; k < 4; k++) uno(bw, 0); }
    const r = aTempo(riff(wchunk('VP8L', B(bw.out(), Buffer.alloc(16 * 11 / 8))))); // 16 pixel da 11 bit a zero / 16 zero 11-bit pixels
    dice('65536 gruppi con alfabeti di 2328 simboli in pochi byte: oltre il tetto, la foto non parte', r.errore === M.METADATI_NON_PULIBILI, String(r.errore || 'la foto partirebbe') + ', ' + Math.round(r.ms) + ' ms');
}

console.log(`\n${guai === 0 ? 'TUTTO A POSTO' : 'PROBLEMI: ' + guai} (${fatti} controlli)`);
process.exit(guai === 0 ? 0 : 1);

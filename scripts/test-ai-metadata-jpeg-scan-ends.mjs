/* ITALIANO: PROVA DEI TESTI NASCOSTI IN CODA AI DATI COMPRESSI DI UN JPEG
   I dati compressi di una scansione JPEG non hanno una misura scritta: chi disegna (libjpeg-turbo, quella
   di Chromium) legge i codici di Huffman finche' ha tutti i blocchi e poi salta, senza errori, i byte che
   restano fino al marcatore dopo. La pulizia prima dell'invio a Google li mandava interi: un testo prima
   di EOI, prima di un marcatore di ripartenza RSTn, fra due scansioni di un JPEG progressivo o in fondo a
   un JPEG senza EOI partiva verso Google. Ora le scansioni si leggono davvero (base, progressivo con il
   raffinamento, ripartenze) e parte solo quello che chi disegna usa. Le foto normali partono identiche
   byte per byte; quello che non si sa leggere (codifica aritmetica, ripartenze rotte, file enormi) parte
   come prima. Che i pixel restino identici per libjpeg-turbo e' stato provato a parte con Pillow su
   migliaia di JPEG fatti con Pillow e OpenCV.
   Gira SENZA rete: si prova la VERA stripImageMetadata di src/utils/imageMetadata.ts, compilata
   con esbuild. I piccoli JPEG qui dentro sono stati fatti con Pillow 12 (libjpeg-turbo 3).
   Uso:  node scripts/test-ai-metadata-jpeg-scan-ends.mjs   (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE TEXTS HIDDEN AT THE END OF A JPEG'S COMPRESSED DATA
   A JPEG scan's compressed data has no written size: the decoder (libjpeg-turbo, Chromium's) reads the
   Huffman codes until it has all the blocks and then skips, with no error, the bytes left up to the next
   marker. The cleaning before sending to Google sent them whole: a text before EOI, before a restart
   marker RSTn, between two scans of a progressive JPEG or at the end of a JPEG without EOI went to
   Google. Now the scans are really read (baseline, progressive with refinement, restarts) and only what
   the decoder uses goes. Normal photos go byte for byte identical; what cannot be read (arithmetic
   coding, broken restarts, huge files) goes as before. That the pixels stay identical for libjpeg-turbo
   was tested separately with Pillow on thousands of JPEGs made with Pillow and OpenCV.
   Runs WITHOUT network: the REAL stripImageMetadata of src/utils/imageMetadata.ts is tested, compiled
   with esbuild. The small JPEGs in here were made with Pillow 12 (libjpeg-turbo 3).
   Usage:  node scripts/test-ai-metadata-jpeg-scan-ends.mjs   (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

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
// ITALIANO: il testo contiene anche un FF 00 (un FF "dei dati") e un finto RST: non devono ingannare la lettura.
//           Prima di un RSTn vero il finto RST no: libjpeg ci si risincronizzerebbe e la foto cambierebbe.
// ENGLISH: the text also holds an FF 00 (a "data" FF) and a fake RST: they must not fool the reading.
//          Before a real RSTn no fake RST: libjpeg would resync on it and the photo would change.
const SEGRETO = B('SEGRETO prompt: masterpiece, Via Roma 12;', [0xFF, 0x00], 'GPS=45.1N', [0xFF, 0xD3], 'SERIAL=XK-99812');
const SEGRETO_RST = B('SEGRETO prompt: masterpiece, Via Roma 12;', [0xFF, 0x00], 'GPS=45.1N SERIAL=XK-99812');
const pulisci = (file) => {
    try { const r = M.stripImageMetadata(new Uint8Array(file)); return { dati: Buffer.from(r.bytes), errore: null }; }
    catch (e) { return { dati: Buffer.alloc(0), errore: e.code || e.message }; }
};
const identica = (cosa, file) => { const r = pulisci(file); dice(cosa, !r.errore && r.dati.equals(file), r.errore || 'cambiata: ' + file.length + ' -> ' + r.dati.length + ' byte'); };
// ITALIANO: con il testo, la foto deve uscire uguale byte per byte alla stessa foto senza testo, pulita.
// ENGLISH: with the text, the photo must come out byte for byte equal to the same photo without text, cleaned.
const comeSenza = (cosa, conTesto, senzaTesto) => {
    const r = pulisci(conTesto), atteso = pulisci(senzaTesto);
    const resta = r.dati.includes(Buffer.from('SEGRETO')) || r.dati.includes(Buffer.from('SERIAL='));
    dice(cosa, !r.errore && !atteso.errore && !resta && r.dati.equals(atteso.dati),
        r.errore || (resta ? 'il testo parte ancora' : '') + ' (atteso ' + atteso.dati.length + ' byte, avuto ' + r.dati.length + ')');
};

// ITALIANO: posizioni nel file: i marcatori fuori dai dati compressi e i RSTn dentro.
// ENGLISH: positions in the file: the markers outside the compressed data and the RSTn inside.
const struttura = (b) => {
    const parti = [], rst = [];
    let i = 2;
    while (i + 1 < b.length) {
        if (b[i] !== 0xFF) { i++; continue; }
        const m = b[i + 1];
        if (m === 0xD9) { parti.push({ m, i }); break; }
        const len = (b[i + 2] << 8) | b[i + 3];
        parti.push({ m, i });
        i += 2 + len;
        if (m === 0xDA) {
            while (i + 1 < b.length && !(b[i] === 0xFF && b[i + 1] !== 0x00 && (b[i + 1] < 0xD0 || b[i + 1] > 0xD7))) {
                if (b[i] === 0xFF && b[i + 1] >= 0xD0 && b[i + 1] <= 0xD7) { rst.push(i); i += 2; } else i++;
            }
        }
    }
    return { parti, rst };
};
const inserisci = (b, at, testo) => B(b.subarray(0, at), testo, b.subarray(at));
const eoi = (b) => struttura(b).parti.find(p => p.m === 0xD9).i;
// ITALIANO: la fine dei dati della scansione n (0 = la prima): il marcatore che segue i suoi dati.
// ENGLISH: the end of scan n's data (0 = the first): the marker that follows its data.
const fineScansione = (b, n) => {
    const { parti } = struttura(b);
    const sos = parti.map((p, k) => [p, k]).filter(([p]) => p.m === 0xDA)[n];
    return parti[sos[1] + 1].i;
};

const BASE_RST = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAdACUDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/90ABAAB/9oADAMBAAIRAxEAPwDxqKyyed2CC3I+934rTisgrkLEu0N2PA56Y/8ArUJp+pnCokhGScLIOD371PFo+tOwMUUrHplZR/PNcknGX2195WFxfI/iTP/Q4G20x2RmK5xjBHUd/wCVXbewYruQnKnOcE856D8P61Qj0PxO2DGJ+RgEXSjjr/ep66B4rwwC3OOWb/Slx7/xV5zoxk/iR9Hhc6lDaLfof//R5+GwRV/eREn2Huff0xRWQ3h7xlD1F0uf+n1ef/H6K8v6lF68595HiCs1/Bl+J//Sp2+nqy7RGTz8wHA9seuOnFaVtpyb3ZuMg7igydpx2Hfv2685zWjbRxyeYuCqr6Mc8c1rwWKDb8zED1J/Lr0r46jVb3PhsHjnbU//09+LTQAxJHI/iAz9Tx0/rWtDpsrrIApEg/hAAGOOh/H2q5agCUKQCRg5PvxW3bQI80anPIJ4PHHHTv1rxaCu7M4cJjnezP/U9Et9PfaTFtKnBye/FFdXEieWAQTg4+8e1Fcvs49fzZ6McbNq9j//2Q==', 'base64');
const PROG = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wgARCAAdACUDASIAAhEBAxEB/8QAGgABAAIDAQAAAAAAAAAAAAAABAADAQIFBv/EABkBAQACAwAAAAAAAAAAAAAAAAQBBQIDBv/aAAwDAQACEAMQAAAB8Yqb6ZvuozhYPg5DeslDAcIddzmWw51Yh/8A/8QAHBAAAwEAAwEBAAAAAAAAAAAAAAECAwQTMRQh/9oACAEBAAEFAlAoJzJgUHXoLHYWHJOjlHz8xE5k5izFmycyUmKCfZX6vP/EABwRAAMAAQUAAAAAAAAAAAAAAAABA0ECBAURUv/aAAgBAwEBPwGVeskt61gXIa/DI3JXFZn/xAAbEQACAgMBAAAAAAAAAAAAAAAAAQISERNBUf/aAAgBAgEBPwF4fSifTSvSEiBVH//EAB4QAAEDBAMAAAAAAAAAAAAAAAABECExQpGSEUFR/9oACAEBAAY/Aijyh3khFyRzsXbF25R19IFdG//EACAQAQACAQUBAAMAAAAAAAAAAAEAESExUXGB0UFhwfH/2gAIAQEAAT8h5N+ZQ4FXFRai1Z8hhA0Q6QlyOIT4/YZ8bnH2Oz9PYCV2gWr3W01f3HGHCJWipQNA/MPGWfKClAf1P//aAAwDAQACAAMAAAAQmXML4N//xAAaEQADAQADAAAAAAAAAAAAAAAAARExIXHR/9oACAEDAQE/EK8MwWfQwvQZOR1jG1Yf/8QAHBEAAgICAwAAAAAAAAAAAAAAAAERMSFBUZGx/9oACAECAQE/EG0exsUJslrsWXDOT1n/xAAhEAEAAgICAgMBAQAAAAAAAAABESEAMUFhUYFxscGR4f/aAAgBAQABPxCduiNj5VhqQnBovUf5j0lEQmzn6xUllTMLc6PX7lsV6O3vxGNhYlYCnnnCS9qR+5yCRcgQK3iGCG9B3jaEnuzACboUdR5jVZr5IyMso4OeeN3M4QJSzgT8ta/cDBA4AEVp99ZJMyhl5rKgfAU1eF2A8r/N6wAUCkMvdY+JsWmqrXO8jhFhjbjP/9k=', 'base64');
const PROG_RST_444 = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wgARCAAdACUDAREAAhEBAxEB/8QAGAAAAwEBAAAAAAAAAAAAAAAABAUGAwL/xAAaAQADAQEBAQAAAAAAAAAAAAADBAUBBgIA/90ABAAC/9oADAMBAAIQAxAAAAGMFhXhz//QQJ2Nsd//0V87rkzfF//SmRZt96//00Aj96T/1MY0Mkjf/9U+eEsrX//WogPKJHE//9dvIgknc//QrlliTNf/xAAcEAADAQADAQEAAAAAAAAAAAAAAQIDBBMxFCH/2gAIAQEAAQUCUCg//9CcyYP/0VB16H//0ljsLDkn/9Po5R8/MR//1JzJzP/VWYs2f//WnMlJn//XUE+//9CV+rz/xAAfEQADAAEFAAMAAAAAAAAAAAAAAQIDERMxQVEEIZH/2gAIAQMBAT8BjJ0Y79P/0IyEZPT/0VkNzGf/0lQqfR//01vein5L4b/T/9SMv2Tfp//VnJrwTfB//9ZZNeSHq0f/15tip6n/0Ib6JP/EAB4RAAICAQUBAAAAAAAAAAAAAAABAhEDEBIhMUET/9oACAECAQE/Ad2n/9CR2f/Rafh9MZ//0t+M34z/07gJx8P/1FMTP//VXL5Io//WUb6Is//XT5oqkf/QgUj/xAAeEAABAwQDAAAAAAAAAAAAAAAAARAhMUKRkhFBUf/aAAgBAQAGPwIof//Qb//RlDvJ/9KEXJHOx//Tu2Ltz//Uo3//1RfT/9aBT//Xb//QRv/EACAQAQACAQUBAAMAAAAAAAAAAAEAESExUXGB0UFhwfH/2gAIAQEAAT8h5N+ZQ4FXP//QVFqLVnyf/9EwgaIdI//SS5HEJ8fs/9Mz43OPsdn6ez//1ASu0C1e62n/1dX9xxhwn//WStFSgaB+Z//XPGWfKf/QFKA/qf/aAAwDAQACAAMAAAAQ5//QU//Ra//Sg//T3//Ua//V9//We//XM//QM//EACERAQACAgEEAwEAAAAAAAAAAAEAESHwMUFRYZGBweFx/9oACAEDAQE/ECcKxuY2MT59T//QwXyG1HKOjzvxP//RuMIb5IC4r1P/0hWh5lTKf//TSoF7/ZfGBrrP/9RC17veNQcDPbrvdn//1RFa3MJbfdZ3eJ//1hOSMYXf7n//16NjDD+s/9A2VVfsa3P/xAAhEQACAgIABwEAAAAAAAAAAAABEQAhMfBBYXGBkcHRof/aAAgBAgEBPxAgcxsi76btz//QNEXEwWDvGf/RNMsp/k//0ii14hAGUuk//9NN14gIpXSf/9SyzHoZPsP78xP/1TFR7wh6Qo7fKf/WwyFZ1GEA3eM//9c6d+72gQ5h+5//0ARI3PmEABIbn//EACEQAQACAgICAwEBAAAAAAAAAAERIQAxQWFRgXGxwZHh/9oACAEBAAE/EJ26I2PlWGpCcGi9R/mf/9B6SiITZz9YqSypmFudHr9z/9G2K9Hb34jGwsSsBTzzn//SJL2pH7nIJFyBAreP/9OGCG9B3jaEnuz/AP/UgBN0KOo8xqs18kZGWUcHPPG7mc//1SBKWcCflrX7gYIHAAitPvrP/9aSZlDLzWVA+Apq8//XLsB5X+b1gAoFIZe6z//QfE2LTVVrneRwiwxtxn//2Q==', 'base64');
const GRIGIO_PROG = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/wgALCAATABcBAREA/8QAFwABAAMAAAAAAAAAAAAAAAAABQMEB//aAAgBAQAAAAHP0biiikLa/wD/xAAbEAADAQADAQAAAAAAAAAAAAABAgMABBESBf/aAAgBAQABBQJVXpTIZaQ0+IrafAn6n8+PlQNADqQB3//EAB4QAAIABgMAAAAAAAAAAAAAAAABAgMhMjORMXKB/9oACAEBAAY/AuS8rMWmWQ6McGjDLb6oVBHp/8QAHRAAAgMAAgMAAAAAAAAAAAAAAAERITFRcYGh8P/aAAgBAQABPyFK/qbCT08EF8LwOodvAc1dluxglhekIioVEo2lKgf/2gAIAQEAAAAQB/8A/8QAHBABAAIDAQEBAAAAAAAAAAAAAREhADFBoZFh/9oACAEBAAE/ECxcyRdKL/e/OYStsaOnNb3gCSjCRCfXbySstCBL92mRBNC8XcMJMVH2pyMQAeEX2L75jcLKSJkSzwwkct1WXK+mEyYBCKj8z//Z', 'base64');
const COPERTINA = fs.readFileSync(path.join(radice, 'docs/img/cover.jpg'));

// =============================================================================
console.log('\n--- JPEG normali: partono identici byte per byte ---');
identica('caso vicino: base 4:2:0 con le ripartenze (DRI) parte identico', BASE_RST);
identica('caso vicino: progressivo 4:2:0 con il raffinamento parte identico', PROG);
identica('caso vicino: progressivo 4:4:4 con le ripartenze in ogni scansione parte identico', PROG_RST_444);
identica('caso vicino: progressivo in scala di grigi parte identico', GRIGIO_PROG);
identica('caso vicino: la copertina del README (base, quattro tabelle) parte identica', COPERTINA);
for (const nome of fs.readdirSync(path.join(radice, 'docs/img/features')).filter(n => n.endsWith('.jpg')).sort()) {
    const file = fs.readFileSync(path.join(radice, 'docs/img/features', nome));
    const r = pulisci(file), { parti } = struttura(file);
    // ITALIANO: queste hanno anche altre parti: si controlla che i dati di ogni scansione partano interi.
    // ENGLISH: these have other parts too: the check is that each scan's data goes whole.
    const sos = parti.filter(p => p.m === 0xDA).map(p => file.subarray(p.i, fineScansione(file, 0)));
    dice('caso vicino: docs/img/features/' + nome + ': i dati compressi partono interi',
        !r.errore && sos.length === 1 && r.dati.includes(sos[0]), r.errore || 'dati cambiati');
}

// =============================================================================
console.log('\n--- testo in coda ai dati compressi: non parte ---');
comeSenza('copertina: testo prima di EOI', inserisci(COPERTINA, eoi(COPERTINA), SEGRETO), COPERTINA);
{
    const r = pulisci(inserisci(COPERTINA, eoi(COPERTINA), SEGRETO));
    // ITALIANO: la misura si calcola dalla copertina di adesso: rifatta per una nuova uscita, la prova resta valida.
    // ENGLISH: the size is computed from the current cover: remade for a new release, the test still holds.
    const pulita = pulisci(COPERTINA);
    dice('  e la copertina pulita resta della misura della copertina senza testo (' + pulita.dati.length + ' byte)', !r.errore && !pulita.errore && r.dati.length === pulita.dati.length, String(r.errore || r.dati.length));
}
{
    const { rst } = struttura(BASE_RST);
    comeSenza('base con ripartenze: testo prima del secondo RSTn', inserisci(BASE_RST, rst[1], SEGRETO_RST), BASE_RST);
    comeSenza('base con ripartenze: testo prima dell\'ultimo RSTn', inserisci(BASE_RST, rst[rst.length - 1], SEGRETO_RST), BASE_RST);
    comeSenza('base con ripartenze: testo prima di EOI', inserisci(BASE_RST, eoi(BASE_RST), SEGRETO), BASE_RST);
    comeSenza('base con ripartenze: byte di riempimento FF e testo prima di un RSTn',
        inserisci(BASE_RST, rst[2], B(SEGRETO_RST, [0xFF, 0xFF])), BASE_RST);
    comeSenza('base con ripartenze: testo prima di ogni RSTn e di EOI',
        rst.reduceRight((f, at) => inserisci(f, at, SEGRETO_RST), inserisci(BASE_RST, eoi(BASE_RST), SEGRETO)), BASE_RST);
}
comeSenza('progressivo: testo fra la prima e la seconda scansione', inserisci(PROG, fineScansione(PROG, 0), SEGRETO), PROG);
comeSenza('progressivo: testo dopo una scansione di raffinamento AC', inserisci(PROG, fineScansione(PROG, 7), SEGRETO), PROG);
comeSenza('progressivo: testo prima di EOI', inserisci(PROG, eoi(PROG), SEGRETO), PROG);
{
    let file = PROG;
    for (let n = 9; n >= 0; n--) file = inserisci(file, fineScansione(file, n), SEGRETO);
    comeSenza('progressivo: testo dopo ognuna delle dieci scansioni', file, PROG);
}
{
    const { rst } = struttura(PROG_RST_444);
    comeSenza('progressivo con ripartenze: testo prima del primo RSTn', inserisci(PROG_RST_444, rst[0], SEGRETO_RST), PROG_RST_444);
    comeSenza('progressivo con ripartenze: testo prima dell\'ultimo RSTn (raffinamento AC)', inserisci(PROG_RST_444, rst[rst.length - 1], SEGRETO_RST), PROG_RST_444);
    comeSenza('progressivo con ripartenze: testo prima di ognuno dei suoi RSTn',
        rst.reduceRight((f, at) => inserisci(f, at, SEGRETO_RST), PROG_RST_444), PROG_RST_444);
    comeSenza('progressivo con ripartenze: testo fra due scansioni', inserisci(PROG_RST_444, fineScansione(PROG_RST_444, 4), SEGRETO), PROG_RST_444);
}
comeSenza('grigi progressivo: testo prima di EOI', inserisci(GRIGIO_PROG, eoi(GRIGIO_PROG), SEGRETO), GRIGIO_PROG);
{
    // ITALIANO: senza EOI tutto il resto del file era preso per dati compressi.
    // ENGLISH: without EOI the whole rest of the file was taken for compressed data.
    const senzaEoi = PROG.subarray(0, eoi(PROG));
    comeSenza('JPEG senza EOI: testo in fondo al file', B(senzaEoi, SEGRETO), senzaEoi);
    const r = pulisci(B(senzaEoi, SEGRETO));
    dice('  e la foto si chiude con EOI dopo l\'ultimo blocco (come chi disegna fa da se\')',
        !r.errore && r.dati.equals(B(senzaEoi, [0xFF, 0xD9])), r.errore || r.dati.length + ' byte');
    comeSenza('base senza EOI: testo in fondo al file', B(BASE_RST.subarray(0, eoi(BASE_RST)), SEGRETO), BASE_RST.subarray(0, eoi(BASE_RST)));
}

// =============================================================================
console.log('\n--- quello che non si sa leggere parte come prima ---');
{
    const tagliato = PROG.subarray(0, eoi(PROG) - 20);
    identica('caso vicino: JPEG troncato a meta\' dell\'ultima scansione: parte com\'e\'', tagliato);
    const base = BASE_RST.subarray(0, eoi(BASE_RST) - 30);
    identica('caso vicino: base troncato a meta\' dei dati: parte com\'e\'', base);
}
{
    // ITALIANO: un RSTn tolto: chi disegna si risincronizza (libjpeg) e qui non si sa seguirlo: si copia come prima.
    // ENGLISH: one RSTn removed: the decoder resyncs (libjpeg) and here it cannot be followed: copied as before.
    const { rst } = struttura(BASE_RST);
    const file = B(BASE_RST.subarray(0, rst[1]), BASE_RST.subarray(rst[1] + 2));
    identica('caso vicino: ripartenza mancante: i dati partono come prima', file);
    const numero = inserisci(BASE_RST, rst[1], SEGRETO_RST);
    numero[rst[1] + SEGRETO_RST.length + 1] = 0xD5;
    identica('caso vicino: RSTn col numero sbagliato (libjpeg si risincronizza): i dati partono come prima', numero);
}
{
    // ITALIANO: codifica aritmetica (SOF9): non si legge qui, i dati partono come prima.
    // ENGLISH: arithmetic coding (SOF9): not read here, the data goes as before.
    const file = Buffer.from(BASE_RST);
    file[struttura(file).parti.find(p => p.m === 0xC0).i + 1] = 0xC9;
    identica('caso vicino: SOF9 (aritmetico): i dati partono come prima', file);
}
{
    // ITALIANO: misure enormi con pochi dati (65000x65000): oltre il tetto di lavoro, subito e come prima.
    // ENGLISH: huge size with little data (65000x65000): over the work cap, at once and as before.
    for (const [nome, foto] of [['progressivo', PROG], ['base', BASE_RST]]) {
        const file = Buffer.from(foto);
        const sof = struttura(file).parti.find(p => p.m === 0xC0 || p.m === 0xC2).i;
        file.writeUInt16BE(65000, sof + 5); file.writeUInt16BE(65000, sof + 7);
        const t0 = performance.now();
        const r = pulisci(file);
        const ms = performance.now() - t0;
        dice('caso vicino: ' + nome + ' di 65000x65000 con pochi dati: parte come prima, in meno di un secondo',
            !r.errore && r.dati.equals(file) && ms < 1000, (r.errore || '') + ' ' + Math.round(ms) + ' ms');
        file.writeUInt16BE(4000, sof + 5); file.writeUInt16BE(6000, sof + 7);
        const r2 = pulisci(file);
        dice('caso vicino: ' + nome + ' di 6000x4000 con i dati di una foto piccola: parte come prima',
            !r2.errore && r2.dati.equals(file), r2.errore || 'cambiata');
    }
}

console.log(`\n${guai === 0 ? 'TUTTO A POSTO' : 'PROBLEMI: ' + guai} (${fatti} controlli)`);
process.exit(guai === 0 ? 0 : 1);

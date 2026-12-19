/* ITALIANO: PROVA DEL NOME DEL FILE IN CIMA ALLA FOTO INGRANDITA
   Ne' la galleria ne' il visualizzatore dicevano come si chiama una foto. Ora il visualizzatore lo scrive
   in alto, fra il contatore e la colonna dei tag, con un pulsante che copia il nome SENZA estensione;
   l'estensione sta in un riquadrino suo. Si disegna il visualizzatore vero (react-dom/server) e si
   esegue il testo vero di copiaNomeFile con appunti finti.
   Uso:  node scripts/test-lightbox-file-name.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE FILE NAME ABOVE THE ENLARGED PHOTO
   Neither the gallery nor the viewer said what a photo is called. Now the viewer writes it at the top, between the
   counter and the tag column, with a button copying the name WITHOUT the extension; the extension sits
   in a small box of its own. The real viewer is drawn (react-dom/server) and the real text of
   copiaNomeFile runs with a fake clipboard.
   Usage:  node scripts/test-lightbox-file-name.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createRequire } from 'node:module';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();

const uscita = await esbuild.build({
    stdin: {
        contents: `import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { Lightbox } from './src/components/Lightbox.tsx';
export { dividiNomeFile } from './src/utils/pathUtils.ts';
export { copiaNegliAppunti, testoMotivoCopia } from './src/utils/riscontroCopia.ts';
export { translations } from './src/constants.ts';
export const rendi = (props) => renderToStaticMarkup(createElement(Lightbox, props));`,
        resolveDir: radice, loader: 'tsx',
    },
    bundle: true, format: 'cjs', platform: 'node', write: false, logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"' },
});
const modulo = { exports: {} };
new Function('module', 'exports', 'require', uscita.outputFiles[0].text)(modulo, modulo.exports, createRequire(path.join(radice, 'package.json')));
const { rendi, dividiNomeFile, copiaNegliAppunti, testoMotivoCopia, translations } = modulo.exports;
const t = translations.en;

console.log('\n--- nome ed estensione, come sono sul disco ---');
const diviso = (n) => { const { base, estensione } = dividiNomeFile(n); return [base, estensione]; };
dice('nome normale', ['IMG_0001', '.png'], diviso('IMG_0001.png'));
dice('piu\' punti: conta l\'ultimo, niente ripulito', ['photo..v2', '.PNG'], diviso('photo..v2.PNG'));
dice('spazi e lettere accentate restano', ['caffè (1) 写真', '.jpeg'], diviso('caffè (1) 写真.jpeg'));
dice('senza estensione', ['foto', ''], diviso('foto'));
dice('solo un punto all\'inizio: e\' tutto nome', ['.png', ''], diviso('.png'));

const nulla = () => { };
const disegna = (nome, altro = {}) => rendi({
    image: { id: 'a', tags: [], originalTags: [], thumb: 'thumb.png', file: { name: nome }, width: 2048, height: 2048, ...altro },
    onClose: nulla, updateTags: nulla, allTags: [], t, onNext: nulla, onPrev: nulla, hasNext: false, hasPrev: false,
    slideDirection: null, showNotification: nulla, updateOriginalTags: nulla, dirHandle: null, isDarkMode: true,
    onMoveToTrash: nulla, imageIndex: 92, imageCount: 178, lang: 'en', globalTriggers: [],
});

console.log('\n--- quello che si vede in cima alla foto ---');
{
    const h = disegna('dragon 01.webp');
    const iConta = h.indexOf('93 / 178'), iNome = h.indexOf('>dragon 01</span>'), iTasto = h.indexOf(`title="${t.copyFileName}"`);
    const iEst = h.indexOf('>.webp</span>'), iColonna = h.indexOf(t.tagsAlreadyInserted);
    dice('in ordine: contatore, nome, pulsante, estensione, colonna dei tag', true, iConta > 0 && iConta < iNome && iNome < iTasto && iTasto < iEst && iEst < iColonna);
    dice('passando sul nome si legge il nome intero', true, h.includes('title="dragon 01.webp"'));
    dice('un nome lungo si accorcia invece di spingere fuori il resto', true, /class="truncate[^"]*" title="dragon 01\.webp"/.test(h));
    dice('senza avviso giallo la fila usa tutta la larghezza', false, /right-0 flex gap-2 z-\[110\] pr-14/.test(h));
    dice('con l\'avviso giallo la fila gli lascia il posto', true, /right-0 flex gap-2 z-\[110\] pr-14/.test(disegna('dragon 01.webp', { width: 100, height: 100 })));
    dice('senza estensione non c\'e\' un riquadrino vuoto', false, disegna('foto').includes('rounded-md border text-xs font-bold'));
}

console.log('\n--- il pulsante copia il nome senza estensione ---');
const sorgente = fs.readFileSync(path.join(radice, 'src/components/Lightbox.tsx'), 'utf8').replace(/\r\n/g, '\n');
const inizio = sorgente.indexOf('    const copiaNomeFile = async () => {');
const fine = sorgente.indexOf('\n    };\n', inizio);
if (inizio < 0 || fine < 0) { console.log('NO  copiaNomeFile non trovato in Lightbox.tsx'); process.exit(1); }
const js = (await esbuild.transform(sorgente.slice(inizio, fine + 7), { loader: 'tsx' })).code;
const premi = async (nome, appunti) => {
    const avvisi = [], segni = []; let suoni = 0;
    await new Function('copiaNegliAppunti', 'nomeSenzaEstensione', 'riscontroNomeRef', 'image', 'soundManager', 'showNotification', 'testoMotivoCopia', 't',
        js + '\nreturn copiaNomeFile;')(
        (testo) => copiaNegliAppunti(testo, appunti), dividiNomeFile(nome).base, { current: { segna: (k, e) => segni.push([k, e.ok]) } }, { id: 'a' },
        { pop: () => { suoni++; } }, (m, tipo) => avvisi.push([m, tipo]), testoMotivoCopia, t)();
    return { avvisi, segni, suoni };
};
{
    const copiati = [];
    const r = await premi('dragon 01.webp', { writeText: async (x) => { copiati.push(x); } });
    dice('negli appunti va solo il nome', ['dragon 01'], copiati);
    dice('avviso verde, spunta sul pulsante di questa foto e suono', [[[`${t.fileNameCopied}: dragon 01`, 'success']], [['a', true]], 1], [r.avvisi, r.segni, r.suoni]);
    const no = await premi('dragon 01.webp', { writeText: async () => { throw Object.assign(new Error('x'), { name: 'NotAllowedError' }); } });
    dice('appunti bloccati: avviso rosso col motivo, niente «copiato»', [[[t.mcpCopyDenied, 'error']], [['a', false]], 0], [no.avvisi, no.segni, no.suoni]);
}

process.exit(esito());

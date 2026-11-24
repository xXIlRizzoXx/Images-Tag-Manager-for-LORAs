/* ITALIANO: PROVA DELL'IMPRONTA DEL PONTE CON LE FINE RIGA DI WINDOWS
   L'impronta del ponte (avviso «estensione di Claude Desktop da aggiornare») si calcolava sul testo di
   electron/claude-bridge.cjs cosi' come sta nella cartella da cui si costruisce il programma. Con
   core.autocrlf=true e nessun .gitattributes, lo stesso commit da' un file con LF in una cartella e
   con CRLF in un'altra: due build dello stesso ponte avevano due impronte, e chi aveva salvato
   l'estensione con una vedeva con l'altra l'avviso falso «da aggiornare».
   Qui si impacchetta il VERO src/utils/claudeExtension.ts due volte, una con il ponte LF e una con lo
   stesso ponte in CRLF, e si controlla che l'impronta del programma e il file dentro il .mcpb siano
   identici nei due casi, uguali al ponte con LF, e che l'estensione salvata da una build non faccia
   comparire l'avviso nell'altra. Il ponte installato calcola l'impronta sui byte del proprio file:
   quei byte sono server/index.js del .mcpb. Niente rete, niente finestre.
   Uso:  node scripts/test-claude-extension-eol.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE BRIDGE FINGERPRINT WITH WINDOWS LINE ENDINGS
   The bridge fingerprint ("Claude Desktop extension to update" notice) was computed on the text of
   electron/claude-bridge.cjs as it is in the folder the program is built from. With
   core.autocrlf=true and no .gitattributes, the same commit gives an LF file in one folder and a CRLF
   one in another: two builds of the same bridge had two fingerprints, and whoever saved the extension
   with one saw the false "to update" notice with the other. This bundles the REAL
   src/utils/claudeExtension.ts twice, once with the LF bridge and once with the same bridge in CRLF,
   and checks that the program fingerprint and the file inside the .mcpb are identical in both cases,
   equal to the LF bridge, and that the extension saved by one build brings up no notice in the other.
   The installed bridge computes the fingerprint on the bytes of its own file: those bytes are
   server/index.js of the .mcpb. No network, no windows. */

import * as esbuild from 'esbuild';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let guai = 0, fatti = 0;
const dice = (cosa, atteso, avuto) => {
    fatti++;
    const ok = JSON.stringify(atteso) === JSON.stringify(avuto);
    if (!ok) guai++;
    console.log('  ' + (ok ? 'OK  ' : 'NO  ') + cosa + (ok ? '' : `\n        atteso ${JSON.stringify(atteso)}, avuto ${JSON.stringify(avuto)}`));
};
const sha16 = (b) => crypto.createHash('sha256').update(b).digest('hex').slice(0, 16);

const cartella = fs.mkdtempSync(path.join(os.tmpdir(), 'itm-ponte-fine-riga-'));
let codice = 1;
try {
    const originale = fs.readFileSync(path.join(radice, 'electron/claude-bridge.cjs'), 'utf8');
    const lf = originale.replace(/\r\n/g, '\n');
    const crlf = lf.replace(/\n/g, '\r\n');
    dice('premessa: il ponte ha delle righe (la copia CRLF e\' davvero diversa)', true, crlf !== lf && crlf.length > lf.length);
    const improntaLF = sha16(Buffer.from(lf, 'utf8'));

    // ITALIANO: lo stesso plugin «raw» della prova di versione, ma il testo del ponte lo decide la prova.
    // ENGLISH: the same "raw" plugin as the version test, but the test decides the bridge's text.
    const impacchetta = async (nome, testo) => {
        const uscita = path.join(cartella, `claudeExtension-${nome}.mjs`);
        await esbuild.build({
            entryPoints: [path.join(radice, 'src/utils/claudeExtension.ts')],
            outfile: uscita, bundle: true, platform: 'node', format: 'esm', logLevel: 'silent',
            plugins: [{ name: 'raw', setup(b) {
                b.onResolve({ filter: /\?raw$/ }, () => ({ path: 'ponte', namespace: 'raw' }));
                b.onLoad({ filter: /.*/, namespace: 'raw' }, () => ({ contents: testo, loader: 'text' }));
            } }],
        });
        return import(pathToFileURL(uscita).href);
    };
    const JSZip = require('jszip');
    const nelFile = async (U) => {
        const zip = await JSZip.loadAsync(await U.creaEstensioneClaude('2.0.4', 'http://127.0.0.1:37620/images-tag-manager'));
        return Buffer.from(await zip.file('server/index.js').async('uint8array'));
    };

    const buildLF = await impacchetta('lf', lf);
    const buildCRLF = await impacchetta('crlf', crlf);
    const [impLF, impCRLF] = [await buildLF.improntaPonte(), await buildCRLF.improntaPonte()];
    const [fileLF, fileCRLF] = [await nelFile(buildLF), await nelFile(buildCRLF)];

    console.log('\n--- l\'impronta non dipende dalle fine riga della cartella ---');
    dice('build da una cartella LF: impronta del programma = ponte con LF', improntaLF, impLF);
    dice('build da una cartella CRLF: impronta del programma = ponte con LF', improntaLF, impCRLF);
    dice('il ponte dentro il .mcpb non ha CR (build CRLF)', false, fileCRLF.includes(0x0d));
    dice('il ponte dentro il .mcpb e\' lo stesso nelle due build', true, fileLF.equals(fileCRLF));
    dice('l\'impronta che il ponte installato calcola sul suo file = quella del programma (build LF)', impLF, sha16(fileLF));
    dice('l\'impronta che il ponte installato calcola sul suo file = quella del programma (build CRLF)', impCRLF, sha16(fileCRLF));

    console.log('\n--- nessun avviso falso passando da una build all\'altra ---');
    dice('estensione salvata dalla build LF, programma della build CRLF: nessun avviso', false, buildCRLF.ponteDaAggiornare({ impronta: sha16(fileLF) }, impCRLF));
    dice('estensione salvata dalla build CRLF, programma della build LF: nessun avviso', false, buildLF.ponteDaAggiornare({ impronta: sha16(fileCRLF) }, impLF));
    // ITALIANO: casi vicini: un ponte davvero diverso, o uno di prima senza impronta, avvisano ancora.
    // ENGLISH: neighbouring cases: a really different bridge, or an earlier one with no fingerprint, still warn.
    const diverso = lf.replace('\n', '\n// cambiato\n');
    dice('un ponte davvero cambiato fa ancora comparire l\'avviso', true, buildCRLF.ponteDaAggiornare({ impronta: sha16(Buffer.from(diverso)) }, impCRLF));
    dice('un ponte di prima senza impronta fa ancora comparire l\'avviso', true, buildLF.ponteDaAggiornare({ impronta: '' }, impLF));
    dice('l\'impronta passata a mano (testo esplicito) resta quella del testo dato', sha16(Buffer.from('abc')), await buildLF.improntaPonte('abc'));
    codice = guai ? 1 : 0;
} catch (e) {
    console.log('  NO  errore inatteso: ' + (e && e.stack || e));
    guai++;
} finally {
    try { fs.rmSync(cartella, { recursive: true, force: true }); } catch (_) { /* ignore */ }
}
console.log(`\n${fatti - guai}/${fatti} controlli passati`);
process.exit(guai ? 1 : codice);

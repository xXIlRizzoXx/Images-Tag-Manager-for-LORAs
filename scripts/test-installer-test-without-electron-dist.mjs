/* ITALIANO: PROVA CHE LA PROVA DELL'INSTALLER GIRI ANCHE DOPO UN "npm install" PULITO
   Da Electron 43 "npm install" non scarica piu' l'eseguibile: node_modules/electron/dist nasce solo
   al primo avvio di Electron, o con il comando install-electron. test-installer-keep-user-files.mjs
   leggeva quella cartella senza guardare se c'era: su una copia appena installata si interrompeva con
   ENOENT, e con lei "npm test" e "npm run electron:build". Le regole:
   - senza dist la prova controlla lo stesso l'installer, passa, e nell'ultima riga (la sola che
     run-tests.mjs mostra) dice che il confronto con i file di Electron e' saltato e come farlo;
   - con dist il confronto resta: un file in piu', anche in locales, la fa fallire dicendo
     quale; un file che Electron non distribuisce piu' no (chi aggiorna da una versione vecchia lo ha);
   - una dist rimasta a meta', senza electron.exe, vale come mancante.
   Si lancia la prova VERA in una copia minima del progetto, con una dist finta di file vuoti.
   Che electron:build prepari la cartella prima di npm test lo controlla test-build-gates.mjs.
   Uso:  node scripts/test-installer-test-without-electron-dist.mjs   (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST THAT THE INSTALLER TEST ALSO RUNS AFTER A CLEAN "npm install"
   Since Electron 43 "npm install" no longer downloads the executable: node_modules/electron/dist only
   appears at Electron's first start, or with the install-electron command.
   test-installer-keep-user-files.mjs read that folder without checking that it was there: on a freshly
   installed copy it broke off with ENOENT, and with it "npm test" and "npm run electron:build". The rules:
   - without dist the test still checks the installer, passes, and in its last line (the only one
     run-tests.mjs shows) says that the comparison with Electron's files was skipped and how to get it;
   - with dist the comparison stays: one file more, in locales too, makes it fail, naming the
     file; a file Electron no longer ships does not (whoever updates from an old version still has it);
   - a half-made dist, without electron.exe, counts as missing.
   The REAL test runs in a minimal copy of the project, with a fake dist made of empty files.
   That electron:build prepares the folder before npm test is checked by test-build-gates.mjs.
   Usage:  node scripts/test-installer-test-without-electron-dist.mjs   (exits with code 1 if anything is off) */

import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();

// ITALIANO: che cosa c'e' in dist con Electron 43 (di locales bastano alcune lingue).
// ENGLISH: what dist holds with Electron 43 (a few languages are enough for locales).
const DIST = [
    'LICENSE', 'LICENSES.chromium.html', 'chrome_100_percent.pak', 'chrome_200_percent.pak', 'd3dcompiler_47.dll',
    'dxcompiler.dll', 'dxil.dll', 'electron.exe', 'ffmpeg.dll', 'icudtl.dat', 'libEGL.dll', 'libGLESv2.dll',
    'resources.pak', 'snapshot_blob.bin', 'v8_context_snapshot.bin', 'version', 'vk_swiftshader.dll',
    'vk_swiftshader_icd.json', 'vulkan-1.dll', 'resources/default_app.asar',
    ...['de', 'en-GB', 'en-US', 'es', 'es-419', 'fr', 'it', 'ja', 'pt-BR', 'pt-PT', 'ru', 'zh-CN', 'zh-TW'].map((l) => `locales/${l}.pak`),
];

const copia = fs.mkdtempSync(path.join(os.tmpdir(), 'itm-senza-dist-'));
try {
    const modelli = 'node_modules/app-builder-lib/templates/nsis';
    for (const rel of ['scripts/test-installer-keep-user-files.mjs', 'scripts/main-harness.mjs', 'build/installer.nsh', 'package.json', modelli]) {
        fs.cpSync(path.join(radice, rel), path.join(copia, rel), { recursive: true });
    }
    const dist = path.join(copia, 'node_modules/electron/dist');
    const lancia = (file) => {
        fs.rmSync(dist, { recursive: true, force: true });
        for (const n of file || []) {
            fs.mkdirSync(path.dirname(path.join(dist, n)), { recursive: true });
            fs.writeFileSync(path.join(dist, n), '');
        }
        const r = spawnSync(process.execPath, [path.join(copia, 'scripts/test-installer-keep-user-files.mjs')], { cwd: copia, encoding: 'utf8' });
        const testo = (r.stdout || '') + (r.stderr || '');
        // ITALIANO: le righe fallite, con quello che ci si aspettava e quello che c'era.
        // ENGLISH: the failed lines, with what was expected and what was there.
        const fallite = testo.match(/^ {2}NO {2}.*\n.*\n.*$/gm) || [];
        return { codice: r.status, testo, fallite, ultima: testo.trim().split('\n').pop() };
    };

    const senza = lancia(null);
    dice('senza electron/dist: passa, senza ENOENT', [0, false], [senza.codice, senza.testo.includes('ENOENT')]);
    dice('senza electron/dist: i controlli sull\'installer girano lo stesso', true,
        senza.testo.includes('OK  disinstallazione: restano solo i file dell\'utente') && senza.testo.includes('OK  build/installer.nsh resta solo ASCII'));
    dice('senza electron/dist: l\'ultima riga dice che il confronto e\' saltato e il comando per farlo', true,
        /SALTATO/.test(senza.ultima) && senza.ultima.includes('install-electron'));

    const uguale = lancia(DIST);
    dice('dist con i file di sempre: passa e il confronto non e\' saltato', [0, false], [uguale.codice, uguale.testo.includes('SALTATO')]);

    const meno = lancia(DIST.filter((n) => n !== 'dxil.dll'));
    dice('dist senza un file che Electron non distribuisce piu\': passa e il confronto non e\' saltato', [0, false], [meno.codice, meno.testo.includes('SALTATO')]);

    const meta = lancia(['LICENSE', 'ffmpeg.dll']);
    dice('dist rimasta a meta\', senza electron.exe: come se mancasse', [0, true], [meta.codice, /SALTATO/.test(meta.ultima)]);

    for (const [nome, file, quale] of [
        ['un file in piu\'', [...DIST, 'nuovo_di_electron.dll'], 'nuovo_di_electron.dll'],
        ['un file non .pak in locales', [...DIST, 'locales/nuovo.dat'], 'nuovo.dat'],
        ['una lingua in piu\' in locales', [...DIST, 'locales/xx.pak'], 'xx.pak'],
    ]) {
        const r = lancia(file);
        dice(`dist con ${nome}: fallisce solo il confronto e dice quale file`, [1, 1, true], [r.codice, r.fallite.length, (r.fallite[0] || '').includes(quale)]);
    }
} finally {
    fs.rmSync(copia, { recursive: true, force: true });
}

process.exit(esito());

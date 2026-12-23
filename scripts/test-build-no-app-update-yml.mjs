/* ITALIANO: PROVA CHE LA BUILD NON AGGIUNGE resources\app-update.yml
   Quando fra i formati c'e' nsis, electron-builder cerca da solo dove si pubblica: prima i codici di
   accesso nelle variabili d'ambiente (GH_TOKEN...), poi l'indirizzo GitHub in .git/config, e scrive
   resources\app-update.yml nel programma. Succedeva costruendo da un clone normale o dalla cartella
   principale, non da un worktree (dove .git e' un file): lo stesso codice dava due installer diversi, e
   disinstallando restavano quel file e la cartella del programma. Il programma non usa quel sistema di
   aggiornamento: in package.json c'e' "publish": null, che lo spegne.
   Decide la funzione VERA di electron-builder (app-builder-lib, gia' installato) sul blocco "build" vero,
   con un repository finto: nessuna build, niente rete, nessun file creato.
   Che l'installer tolga il file a chi ce l'ha gia' lo controlla test-installer-keep-user-files.mjs.
   Uso:  node scripts/test-build-no-app-update-yml.mjs   (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST THAT THE BUILD DOES NOT ADD resources\app-update.yml
   When nsis is among the targets, electron-builder looks by itself for where to publish: first the access
   tokens in the environment (GH_TOKEN...), then the GitHub address in .git/config, and writes
   resources\app-update.yml into the program. It happened when building from a normal clone or from the main
   folder, not from a worktree (where .git is a file): the same code gave two different installers, and
   uninstalling left that file and the program folder behind. The program does not use that update system:
   package.json has "publish": null, which turns it off.
   electron-builder's REAL function (app-builder-lib, already installed) decides on the real "build" block,
   with a fake repository: no build, no network, no file created.
   That the installer removes the file where it already exists is checked by
   test-installer-keep-user-files.mjs.
   Usage:  node scripts/test-build-no-app-update-yml.mjs   (exits with code 1 if anything is off) */

import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const { build } = JSON.parse(fs.readFileSync(path.join(radice, 'package.json'), 'utf8'));
const { getAppUpdatePublishConfiguration } = createRequire(path.join(radice, 'package.json'))('app-builder-lib/out/publish/PublishManager.js');

// ITALIANO: null = electron-builder non scrive il file (PublishManager.js, onAfterPack).
// ENGLISH: null = electron-builder does not write the file (PublishManager.js, onAfterPack).
const CODICI = ['GH_TOKEN', 'GITHUB_TOKEN', 'GITLAB_TOKEN', 'KEYGEN_TOKEN', 'BITBUCKET_TOKEN', 'BT_TOKEN'];
const scrive = async (blocco, ambiente = {}) => {
    const prima = Object.fromEntries(CODICI.map((n) => [n, process.env[n]]));
    for (const n of CODICI) delete process.env[n];
    Object.assign(process.env, ambiente);
    try {
        const appInfo = { channel: null, updaterCacheDirName: 'prova' };
        const repositoryInfo = Promise.resolve({ type: 'github', domain: 'github.com', user: 'utente', project: 'progetto' });
        const pacchettizzatore = { info: { config: blocco, appInfo, repositoryInfo }, config: blocco, appInfo, platformSpecificBuildOptions: blocco.win, expandMacro: (v) => v };
        return (await getAppUpdatePublishConfiguration(pacchettizzatore, null, 1, false)) !== null;
    } finally {
        for (const n of CODICI) if (prima[n] === undefined) delete process.env[n]; else process.env[n] = prima[n];
    }
};

const { publish, ...senza } = build;
dice('premessa: senza "publish", da un clone con l\'indirizzo GitHub, electron-builder scrive app-update.yml', true, await scrive(senza));
dice('build vera da un clone con l\'indirizzo GitHub: non lo scrive', false, await scrive(build));
dice('build vera con GH_TOKEN nell\'ambiente: non lo scrive', false, await scrive(build, { GH_TOKEN: 'finto' }));
dice('"publish" e\' null, e nessun formato ne ha uno suo, che verrebbe letto prima', [true, []],
    [publish === null, ['win', 'nsis', 'portable'].filter((n) => 'publish' in build[n])]);

process.exit(esito());

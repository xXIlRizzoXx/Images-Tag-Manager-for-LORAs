/* ITALIANO: PROVA CHE AGGIORNARE O DISINSTALLARE NON CANCELLA I FILE DELL'UTENTE
   Il disinstallatore standard di electron-builder toglie TUTTA la cartella del programma
   (RMDir /r $INSTDIR), senza Cestino, e gira anche a ogni aggiornamento: foto e .txt tenuti li' dentro
   sparivano per sempre. Le regole che questa prova controlla in build/installer.nsh:
   1. customRemoveFiles toglie solo i file che il programma installa, elencati per nome, e la cartella
      solo se resta vuota. In un aggiornamento con un file occupato rimette tutto a posto e si ferma,
      come il modello.
   2. In un aggiornamento gira il disinstallatore della versione GIA' installata: fino alla 2.0.5 e'
      quello che cancella tutto. L'installer nuovo lo riconosce (manca il segno nel registro) e toglie da
      se' i file vecchi, senza farlo partire. Con un file occupato rimette tutto a posto, riprova, poi
      chiede; con Annulla esce lasciando il programma vecchio e la sua voce di disinstallazione.
   L'installer qui non si compila e non si avvia: un piccolo interprete esegue le macro VERE (e il blocco
   vero del modello quando la nostra macro manca) su cartelle finte e un registro finto. Un comando che
   l'interprete non conosce fa fallire la prova.
   Uso:  node scripts/test-installer-keep-user-files.mjs   (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST THAT UPDATING OR UNINSTALLING DOES NOT DELETE THE USER'S FILES
   electron-builder's standard uninstaller removes the WHOLE program folder (RMDir /r $INSTDIR), without
   the Recycle Bin, and it also runs on every update: photos and .txt files kept in there were gone for
   good. The rules this test checks in build/installer.nsh:
   1. customRemoveFiles removes only the files the program installs, listed by name, and the folder only
      when it ends up empty. During an update with a busy file it puts everything back and stops, like
      the template.
   2. During an update the uninstaller that runs is the one ALREADY installed: up to 2.0.5 that is the one
      deleting everything. The new installer recognises it (the registry mark is missing) and removes the
      old files itself, without starting it. With a busy file it puts everything back, retries, then
      asks; on Cancel it quits leaving the old program and its uninstall entry in place.
   The installer is neither compiled nor run here: a tiny interpreter runs the REAL macros (and the real
   template block when our macro is missing) on fake folders and a fake registry. A command the
   interpreter does not know makes the test fail.
   Usage:  node scripts/test-installer-keep-user-files.mjs   (exits with code 1 if anything is off) */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const leggi = (rel) => fs.readFileSync(path.join(radice, rel), 'utf8').replace(/\r\n/g, '\n');

const modelli = 'node_modules/app-builder-lib/templates/nsis';
const disinstallatore = leggi(`${modelli}/uninstaller.nsh`);
const utili = leggi(`${modelli}/include/installUtil.nsh`);
const sezioneInstall = leggi(`${modelli}/installSection.nsh`);
const byteInstaller = fs.readFileSync(path.join(radice, 'build/installer.nsh'));
const installer = byteInstaller.toString('latin1').replace(/\r\n/g, '\n');

const PRODOTTO = JSON.parse(leggi('package.json')).build.productName;
const EXE = `${PRODOTTO}.exe`;
const DISINST = `Uninstall ${PRODOTTO}.exe`;
const K_INST = 'Software\\prova';
const K_DIS = 'Software\\Uninstall\\prova';
const DEFINITI = {
    APP_EXECUTABLE_FILENAME: EXE, UNINSTALL_FILENAME: DISINST, APP_PACKAGE_NAME: 'images-tag-manager',
    INSTALL_REGISTRY_KEY: K_INST, UNINSTALL_REGISTRY_KEY: K_DIS, BST_CHECKED: '1',
};

// ITALIANO: tutte le macro del file: nome, parametri, corpo.
// ENGLISH: every macro of the file: name, parameters, body.
const macro = {};
for (const m of installer.matchAll(/^[ \t]*!macro (\S+)([^\n]*)\n([\s\S]*?)^[ \t]*!macroend/gm)) {
    macro[m[1]] = { parametri: m[2].trim().split(/\s+/).filter(Boolean), corpo: m[3] };
}

// ---------------------------------------------------------------------------------------------
// ITALIANO: l'interprete. st = { instdir, plugins, temp, var, reg, occupati, inUso, risposte, eventi, agg,
//           disinst }. Lavora su cartelle vere dentro una cartella temporanea. "occupati" non si spostano;
//           "inUso" e' un exe in esecuzione con la cartella temporanea su un altro disco: Windows lo copia,
//           dice che e' riuscito e lascia l'originale (provato con MoveFileW).
// ENGLISH: the interpreter. st = { instdir, plugins, temp, var, reg, occupati, inUso, risposte, eventi, agg,
//          disinst }. It works on real folders inside a temporary folder. "occupati" cannot be moved; "inUso"
//          is a running exe with the temporary folder on another drive: Windows copies it, reports success
//          and leaves the original (tried with MoveFileW).
class Interrotto extends Error {}
class Uscito extends Error {}
const pila = [];
const cartella = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const parole = (riga) => (riga.match(/"[^"]*"|`[^`]*`|\S+/g) || []);
const espandi = (s, st) => s.replace(/^(["`])([\s\S]*)\1$/, '$2')
    .replace(/\$\{(\w+)\}/g, (x, n) => (n in DEFINITI ? DEFINITI[n] : x))
    .replace(/\$(\w+)/g, (x, v) => ({ INSTDIR: st.instdir, PLUGINSDIR: st.plugins, TEMP: st.temp, APPDATA: path.join(st.temp, 'Roaming'), DESKTOP: path.join(st.temp, 'Desktop') })[v] ?? st.var[v] ?? '');
const sposta = (da, a, st) => {
    if (st.occupati.has(da) || !fs.existsSync(da) || fs.existsSync(a) || !cartella(path.dirname(a))) return false;
    if (st.inUso.has(da)) { fs.copyFileSync(da, a); return true; }
    fs.renameSync(da, a);
    return true;
};
// ITALIANO: le due Function del modello, rifatte passo per passo.
// ENGLISH: the two template Functions, redone step by step.
const funzioniModello = {
    'un.atomicRMDir': (st) => {
        const giu = (r) => {
            for (const n of fs.readdirSync(st.instdir + r)) {
                if (cartella(`${st.instdir}${r}\\${n}`)) {
                    fs.mkdirSync(`${st.plugins}\\old-install${r}\\${n}`, { recursive: true });
                    const e = giu(`${r}\\${n}`);
                    if (e !== '0') return e;
                } else if (!sposta(`${st.instdir}${r}\\${n}`, `${st.plugins}\\old-install${r}\\${n}`, st)) return `${st.instdir}${r}\\${n}`;
            }
            return '0';
        };
        pila.push(giu(pila.pop()));
    },
    'un.restoreFiles': (st) => {
        const giu = (r) => {
            for (const n of fs.readdirSync(`${st.plugins}\\old-install${r}`)) {
                if (cartella(`${st.instdir}${r}\\${n}`)) giu(`${r}\\${n}`);
                else sposta(`${st.plugins}\\old-install${r}\\${n}`, `${st.instdir}${r}\\${n}`, st);
            }
        };
        giu(pila.pop()); pila.push('0');
    },
};
const condizione = (p, st) => {
    if (p.length === 1 && p[0] === '${isUpdated}') return st.agg;
    if (p.length === 1 && p[0] === '${Errors}') { const e = st.errori; st.errori = false; return e; }
    if (p.length === 2 && p[0] === '${FileExists}') return fs.existsSync(espandi(p[1], st));
    if (p.length === 3 && p[1] === '>=') return Number(espandi(p[0], st)) >= Number(espandi(p[2], st));
    if (p.length === 3 && (p[1] === '==' || p[1] === '!=')) return (espandi(p[0], st).toLowerCase() === espandi(p[2], st).toLowerCase()) === (p[1] === '==');
    throw new Error('condizione non prevista: ' + p.join(' '));
};
const esegui = (testo, st, commento = /(^|\s);.*$/) => {
    const blocchi = [];                       // ${if}
    const pre = [];                           // !ifdef
    const righe = testo.split('\n').map((r) => r.replace(commento, '').replace(/^\s*#.*$/, '').trim());
    // ITALIANO: un salto torna all'etichetta con i soli blocchi che la contengono ancora aperti.
    // ENGLISH: a jump goes back to the label with only the blocks around it still open.
    const vai = (nome) => {
        const dove = righe.indexOf(nome + ':');
        if (dove < 0) throw new Error('etichetta mancante: ' + nome);
        const prima = righe.slice(0, dove);
        const aperti = (apre, chiude) => prima.filter((r) => apre.test(r)).length - prima.filter((r) => chiude.test(r)).length;
        blocchi.length = aperti(/^\$\{if(not)?\}/i, /^\$\{endif\}/i); pre.length = aperti(/^!if/, /^!endif/);
        return dove;
    };
    for (let i = 0; i < righe.length; i++) {
        const riga = righe[i];
        if (!riga || /^\w+:$/.test(riga)) continue;
        const p = parole(riga);
        const c = p[0];
        if (/^!if(n?def|macron?def)$/.test(c)) {
            const def = c.includes('macro') ? p[1] in macro : p[1] in DEFINITI || (p[1] === 'BUILD_UNINSTALLER' && st.disinst);
            pre.push(/ndef$/.test(c) ? !def : def); continue;
        }
        if (c === '!else') { pre.push(!pre.pop()); continue; }
        if (c === '!endif') { pre.pop(); continue; }
        if (!pre.every(Boolean)) continue;
        const attivo = blocchi.every(Boolean);
        if (/^\$\{(if|ifnot)\}$/i.test(c)) { blocchi.push(attivo && condizione(p.slice(1), st) !== /not/i.test(c)); continue; }
        if (/^\$\{(andif|andifnot)\}$/i.test(c)) { if (blocchi.at(-1)) blocchi[blocchi.length - 1] = condizione(p.slice(1), st) !== /not/i.test(c); continue; }
        if (/^\$\{orif\}$/i.test(c)) { if (!blocchi.at(-1) && blocchi.slice(0, -1).every(Boolean)) blocchi[blocchi.length - 1] = condizione(p.slice(1), st); continue; }
        if (/^\$\{else\}$/i.test(c)) { blocchi.push(!blocchi.pop() && blocchi.every(Boolean)); continue; }
        if (/^\$\{endif\}$/i.test(c)) { if (!blocchi.length) throw new Error('${endIf} di troppo'); blocchi.pop(); continue; }
        if (!attivo) continue;
        if (c === '!insertmacro') {
            if (p[1] === '_CHECK_APP_RUNNING') continue; // ITALIANO: programma gia' chiuso. ENGLISH: program already closed.
            const m = macro[p[1]];
            if (!m) throw new Error('macro mancante: ' + p[1]);
            const valori = p.slice(2).map((v) => v.replace(/^"(.*)"$/, '$1'));
            if (valori.length !== m.parametri.length) throw new Error(`numero di parametri sbagliato: ${riga}`);
            esegui(m.corpo.replace(/\$\{(\w+)\}/g, (x, n) => (m.parametri.includes(n) ? valori[m.parametri.indexOf(n)] : x)), st);
        } else if (c === 'Var' || c === 'SetOutPath' || c === 'DetailPrint') { /* niente da simulare / nothing to simulate */ }
        else if (c === 'ClearErrors') st.errori = false;
        else if (c === 'StrCpy') st.var[p[1].slice(1)] = espandi(p[2], st);
        else if (c === 'Push') pila.push(espandi(p[1], st));
        else if (c === 'Pop') st.var[p[1].slice(1)] = pila.pop();
        else if (c === 'Call') { if (p[1] in funzioniModello) funzioniModello[p[1]](st); else if (p[1] !== 'CreateDesktopShortcutNow') throw new Error('Function mancante: ' + p[1]); }
        else if (c === 'Abort') throw new Interrotto(riga);
        else if (c === 'Quit') throw new Uscito(st.uscita);
        else if (c === 'SetErrorLevel') st.uscita = p[1];
        else if (c === 'Goto') i = vai(p[1]);
        else if (c === 'IntOp') { if (p[3] !== '+') throw new Error('IntOp non previsto: ' + riga); st.var[p[1].slice(1)] = String(Number(espandi(p[2], st)) + Number(espandi(p[4], st))); }
        else if (c === 'Sleep') { st.eventi.push('pausa'); st.mentreAspetta?.(); }
        else if (c === 'MessageBox') {
            // ITALIANO: senza risposte pronte l'installer e' silenzioso (/S) e vale /SD.
            // ENGLISH: with no answers queued the installer is silent (/S) and /SD applies.
            st.eventi.push(p[2]); st.mentreAspetta?.();
            const r = st.risposte.shift() ?? p[p.indexOf('/SD') + 1];
            const k = p.indexOf(r, p.indexOf('/SD') + 2);
            if (k > 0) i = vai(p[k + 1]);
        }
        else if (c === 'CreateDirectory') fs.mkdirSync(espandi(p[1], st), { recursive: true });
        else if (c === 'Rename') { if (!sposta(espandi(p[1], st), espandi(p[2], st), st)) st.errori = true; }
        else if (c === 'Delete') {
            const f = espandi(p[1], st);
            const nomi = f.includes('*') ? (cartella(path.dirname(f)) ? fs.readdirSync(path.dirname(f)).filter((n) => n.toLowerCase().endsWith(path.basename(f).slice(1).toLowerCase())).map((n) => path.join(path.dirname(f), n)) : []) : [f];
            for (const n of nomi) if (st.occupati.has(n) || st.inUso.has(n)) st.errori = true; else if (fs.existsSync(n) && !cartella(n)) fs.rmSync(n);
        } else if (c === 'RMDir' && p[1] === '/r') fs.rmSync(espandi(p[2], st), { recursive: true, force: true });
        else if (c === 'RMDir') { const d = espandi(p[1], st); if (cartella(d) && fs.readdirSync(d).length === 0) fs.rmdirSync(d); else st.errori = true; }
        else if (c === 'ReadRegStr') st.var[p[1].slice(1)] = st.reg[espandi(p[3], st)]?.[p[4]] ?? '';
        else if (c === 'WriteRegStr') (st.reg[espandi(p[2], st)] ??= {})[p[3]] = espandi(p[4], st);
        else if (c === 'DeleteRegKey') delete st.reg[espandi(p[2], st)];
        else throw new Error('comando non previsto: ' + riga);
    }
    if (blocchi.length || pre.length) throw new Error('blocco non chiuso');
};

console.log('--- premesse sul modello di electron-builder ---');
const blocco = (disinstallatore.match(/# delete the installed files\n([\s\S]*?\n {2}!endif)/) || [])[1] || '';
dice('il modello usa customRemoveFiles al posto di RMDir /r $INSTDIR, se esiste', true,
    /^\s*!ifmacrodef customRemoveFiles\s*\n\s*!insertmacro customRemoveFiles\s*\n\s*!else[\s\S]*RMDir \/r \$INSTDIR\s*\n\s*!endif/.test(blocco));
dice('uninstallOldVersion non fa partire niente se nel registro manca UninstallString', true,
    /readReg \$uninstallString "\$rootKey" "\$\{UNINSTALL_REGISTRY_KEY\}" UninstallString[\s\S]*?\$\{if\} \$uninstallString == ""\s*\n\s*ClearErrors\s*\n\s*Return/.test(utili));
const posti = ['CHECK_APP_RUNNING', 'uninstallOldVersion SHELL_CONTEXT', 'installApplicationFiles', 'registryAddInstallInfo', 'customInstall'].map((n) => sezioneInstall.lastIndexOf(`!insertmacro ${n}`));
dice('ordine: controllo programma aperto, disinstallatore vecchio, file nuovi, registro, customInstall', true,
    posti.every((v, i) => v >= 0 && (i === 0 || v > posti[i - 1])));
dice('il disinstallatore cancella la chiave INSTALL_REGISTRY_KEY (e con lei il segno)', true,
    /DeleteRegKey SHELL_CONTEXT "\$\{INSTALL_REGISTRY_KEY\}"/.test(disinstallatore));

console.log('\n--- l\'elenco dei file ---');
// ITALIANO: i file che Electron distribuisce, con i nomi che ricevono nel programma, lingue di locales
//           comprese. L'elenco e' scritto qui, e non preso da build/installer.nsh, che altrimenti si
//           confronterebbe con se' stesso.
// ENGLISH: the files Electron ships, with the names they get in the program, the languages in locales
//          included. The list is written here, not taken from build/installer.nsh, which would otherwise
//          be compared with itself.
const RADICE_PROG = [
    EXE, 'LICENSE.electron.txt', 'LICENSES.chromium.html', 'chrome_100_percent.pak', 'chrome_200_percent.pak',
    'd3dcompiler_47.dll', 'dxcompiler.dll', 'dxil.dll', 'ffmpeg.dll', 'icudtl.dat', 'libEGL.dll', 'libGLESv2.dll',
    'resources.pak', 'snapshot_blob.bin', 'v8_context_snapshot.bin', 'vk_swiftshader.dll', 'vk_swiftshader_icd.json',
    'vulkan-1.dll',
];
// ITALIANO: resources\app-update.yml lo aggiungeva electron-builder alle build fatte da un clone (vedi
//           test-build-no-app-update-yml.mjs): chi ce l'ha gia' non deve ritrovarsi la cartella.
// ENGLISH: resources\app-update.yml was added by electron-builder to builds made from a clone (see
//          test-build-no-app-update-yml.mjs): whoever already has it must not be left with the folder.
const LOCALI = [
    'af', 'am', 'ar', 'bg', 'bn', 'ca', 'cs', 'da', 'de', 'el', 'en-GB', 'en-US', 'es-419', 'es', 'et', 'fa',
    'fi', 'fil', 'fr', 'gu', 'he', 'hi', 'hr', 'hu', 'id', 'it', 'ja', 'kn', 'ko', 'lt', 'lv', 'ml', 'mr', 'ms',
    'nb', 'nl', 'pl', 'pt-BR', 'pt-PT', 'ro', 'ru', 'sk', 'sl', 'sr', 'sv', 'sw', 'ta', 'te', 'th', 'tr', 'uk',
    'ur', 'vi', 'zh-CN', 'zh-TW',
].map((l) => `locales\\${l}.pak`);
const DEL_PROGRAMMA = [...RADICE_PROG, 'uninstallerIcon.ico', DISINST, 'resources\\app.asar', 'resources\\elevate.exe', 'resources\\app-update.yml', ...LOCALI];
// ITALIANO: un aggiornamento di Electron che aggiunge un file fa fallire la prova: il nome va messo qui sopra
//           e in forEachProgramFile di build/installer.nsh. Uno che non c'e' piu' resta nei due elenchi:
//           chi aggiorna da una versione vecchia lo ha ancora. Dopo "npm install" node_modules/electron/dist
//           non c'e' (Electron 43 la scarica al primo avvio o con install-electron): il confronto si salta e
//           l'ultima riga lo dice. electron:build lancia install-electron prima delle prove, quindi li' si fa.
// ENGLISH: an Electron upgrade that adds a file fails the test: the name goes in the list above and in
//          forEachProgramFile of build/installer.nsh. One that is gone stays in both lists: whoever updates
//          from an old version still has it. After "npm install" node_modules/electron/dist is not there
//          (Electron 43 downloads it at the first start or with install-electron): the comparison is skipped
//          and the last line says so. electron:build runs install-electron before the tests, so there it runs.
const dist = path.join(radice, 'node_modules/electron/dist');
const conDist = fs.existsSync(path.join(dist, 'electron.exe'));
if (conDist) {
    dice('ogni file distribuito da Electron e\' nell\'elenco, lingue di locales comprese', [], [
        ...fs.readdirSync(dist).filter((n) => !cartella(path.join(dist, n)) && n !== 'version')
            .map((n) => ({ 'electron.exe': EXE, LICENSE: 'LICENSE.electron.txt' })[n] || n).filter((n) => !RADICE_PROG.includes(n)),
        ...fs.readdirSync(path.join(dist, 'locales')).map((n) => `locales\\${n}`).filter((n) => !LOCALI.includes(n))]);
}
// ITALIANO: *.pak toglie anche una lingua dimenticata in forEachProgramFile, ma senza accorgersi se e'
//           occupata: qui si guardano i nomi.
// ENGLISH: *.pak also removes a language forgotten in forEachProgramFile, but without noticing that it is
//          busy: here the names are checked.
dice('ogni lingua di locales e\' scritta per nome in forEachProgramFile', [], LOCALI.filter((n) => !macro.forEachProgramFile.corpo.includes(`"${n}"`)));
dice('un solo carattere jolly, *.pak dentro locales; RMDir /r mai sulla cartella del programma', [['locales\\*.pak'], 0], [
    installer.split('\n').map((r) => r.replace(/;.*$/, '')).flatMap((r) => /^\s*Delete .*\*/.test(r) ? [r.match(/\\([^"]*\*[^"]*)"/)[1]] : []),
    installer.split('\n').map((r) => r.replace(/;.*$/, '')).filter((r) => /RMDir\s+\/r/i.test(r) && !/\$APPDATA/.test(r)).length]);

// ---------------------------------------------------------------------------------------------
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'itm-installer-'));
let conta = 0;
const UTENTE = ['dataset\\10_sisu\\foto1.png', 'dataset\\10_sisu\\foto1.txt', 'note.txt', 'foto.json', 'mio.dll', 'resources\\foto2.png', 'locales\\foto3.txt'];
const scrivi = (dir, nomi, testo) => { for (const n of nomi) { fs.mkdirSync(path.dirname(path.join(dir, n)), { recursive: true }); fs.writeFileSync(path.join(dir, n), testo); } };
const elenco = (dir) => (cartella(dir) ? fs.readdirSync(dir, { recursive: true }).filter((n) => !cartella(path.join(dir, n))).sort() : null);
const nuovo = ({ utente = UTENTE, segno }) => {
    const d = path.join(base, String(++conta));
    const st = { temp: d, instdir: path.join(d, PRODOTTO), plugins: path.join(d, 'plugins'), var: {}, errori: false, occupati: new Set(), inUso: new Set(), risposte: [], eventi: [], agg: false, disinst: false, reg: {} };
    fs.mkdirSync(st.plugins, { recursive: true });
    scrivi(st.instdir, DEL_PROGRAMMA, 'vecchio');
    scrivi(st.instdir, utente, 'utente');
    st.reg[K_INST] = { InstallLocation: st.instdir, ...(segno || {}) };
    st.reg[K_DIS] = { UninstallString: `"${path.join(st.instdir, DISINST)}" /currentuser` };
    return st;
};
// ITALIANO: la sezione di disinstallazione. "standard" = il ramo del modello, cioe' le versioni fino alla 2.0.5.
// ENGLISH: the uninstall section. "standard" = the template branch, i.e. the versions up to 2.0.5.
const standard = blocco.replace(/[\s\S]*?!else\n/, '').replace(/\n\s*!endif\s*$/, '');
const disinstalla = (st, { agg = false, vecchio = false } = {}) => {
    const q = { ...st, var: {}, agg, disinst: true };
    try { esegui(vecchio ? standard : blocco, q, /^\s*#.*$/); } catch (e) { if (e instanceof Interrotto) return 'interrotto'; throw e; }
    delete st.reg[K_DIS]; delete st.reg[K_INST];
    return 'fatto';
};
// ITALIANO: la sezione di installazione, con lo stesso ordine del modello.
// ENGLISH: the install section, in the same order as the template.
const installa = (st, nuovaCartella, { vecchio }) => {
    const dir = nuovaCartella || st.instdir;
    const q = { ...st, instdir: dir, var: {}, agg: false, disinst: false };
    try { esegui(macro.customCheckAppRunning.corpo, q); } catch (e) { if (e instanceof Uscito) return 'uscito ' + e.message; throw e; }
    let partito = false;
    if (st.reg[K_DIS]?.UninstallString) {
        partito = true;
        disinstalla({ ...st, instdir: st.reg[K_INST].InstallLocation }, { agg: true, vecchio });
    }
    scrivi(dir, DEL_PROGRAMMA, 'nuovo');
    st.reg[K_INST] = { ...st.reg[K_INST], InstallLocation: dir };
    st.reg[K_DIS] = { UninstallString: `"${path.join(dir, DISINST)}" /currentuser` };
    esegui(macro.customInstall.corpo, q);
    return partito;
};
const prova = (nome, atteso, fn) => { let v; try { v = fn(); } catch (e) { v = 'ERRORE: ' + e.message; } dice(nome, atteso, v); };
const soloUtente = [...UTENTE].sort();
const tutto = [...DEL_PROGRAMMA, ...UTENTE].sort();

try {
    console.log('\n--- disinstallazione ---');
    prova('disinstallazione: restano solo i file dell\'utente', soloUtente, () => { const st = nuovo({}); disinstalla(st); return elenco(st.instdir); });
    prova('disinstallazione senza file dell\'utente: sparisce anche la cartella', null, () => { const st = nuovo({ utente: [] }); disinstalla(st); return elenco(st.instdir); });

    console.log('\n--- disinstallatore nuovo fatto girare da un aggiornamento (--updated) ---');
    prova('restano solo i file dell\'utente, e nessuno di loro passa dalla cartella temporanea', [soloUtente, []], () => {
        const st = nuovo({}); disinstalla(st, { agg: true });
        return [elenco(st.instdir), (elenco(path.join(st.plugins, 'old-install')) || []).filter((n) => UTENTE.includes(n))];
    });
    prova('senza file dell\'utente: sparisce anche la cartella', null, () => { const st = nuovo({ utente: [] }); disinstalla(st, { agg: true }); return elenco(st.instdir); });
    for (const occupato of [EXE, 'vulkan-1.dll', 'resources\\app.asar', 'locales\\it.pak']) {
        prova(`${occupato} occupato: si ferma e rimette tutto a posto`, ['interrotto', tutto], () => {
            const st = nuovo({}); st.occupati.add(path.join(st.instdir, occupato));
            const e = disinstalla(st, { agg: true });
            return [e, elenco(st.instdir)];
        });
    }

    console.log('\n--- aggiornamento con l\'installer nuovo ---');
    const contenuto = (dir, n) => fs.readFileSync(path.join(dir, n), 'utf8');
    prova('dalla 2.0.5 o piu\' vecchia, stessa cartella: il disinstallatore vecchio non parte, i file dell\'utente restano, il programma e\' nuovo',
        [false, tutto, 'utente', 'nuovo'], () => {
            const st = nuovo({}); const partito = installa(st, null, { vecchio: true });
            return [partito, elenco(st.instdir), fs.existsSync(path.join(st.instdir, UTENTE[0])) && contenuto(st.instdir, UTENTE[0]), contenuto(st.instdir, EXE)];
        });
    prova('dalla 2.0.5 o piu\' vecchia, altra cartella: nella vecchia restano solo i file dell\'utente', [soloUtente, [...DEL_PROGRAMMA].sort()], () => {
        const st = nuovo({}); const altra = path.join(st.temp, 'altra', PRODOTTO);
        installa(st, altra, { vecchio: true });
        return [elenco(st.instdir), elenco(altra)];
    });
    prova('dalla 2.0.5 o piu\' vecchia, altra cartella, senza file dell\'utente: la vecchia sparisce', null, () => {
        const st = nuovo({ utente: [] }); installa(st, path.join(st.temp, 'altra', PRODOTTO), { vecchio: true }); return elenco(st.instdir);
    });
    // ITALIANO: un file del programma vecchio e' occupato (antivirus appena dopo la chiusura). Prima ci
    //           pensava il disinstallatore vecchio, che qui non parte: la stessa protezione deve restare.
    // ENGLISH: a file of the old program is busy (antivirus right after the close). The old uninstaller used
    //          to take care of it, and here it does not start: the same protection must stay.
    const altraDi = (st) => path.join(st.temp, 'altra', PRODOTTO);
    const voce = (st) => (st.reg[K_DIS]?.UninstallString || '').includes(st.instdir) && st.reg[K_INST]?.InstallLocation === st.instdir;
    const contenuti = (dir) => [...new Set(DEL_PROGRAMMA.map((n) => (fs.existsSync(path.join(dir, n)) ? contenuto(dir, n) : 'MANCA')))];
    const residui = (st) => elenco(path.join(st.plugins, 'old-install')) || [];
    const PAUSE = Array(4).fill('pausa');
    for (const [dove, altra] of [['stessa cartella', false], ['altra cartella', true]]) {
        for (const come of ['occupati', 'inUso']) for (const file of [EXE, 'vulkan-1.dll', 'resources\\app.asar', 'locales\\it.pak']) {
            prova(`dalla 2.0.5, ${dove}, ${file} ${come === 'inUso' ? 'in esecuzione e TEMP su un altro disco' : 'occupato'}, /S: esce con 2, programma vecchio intero e voce al suo posto`,
                ['uscito 2', tutto, ['vecchio'], true, null, [...PAUSE, '"$(appCannotBeClosed)"']], () => {
                    const st = nuovo({}); st[come].add(path.join(st.instdir, file));
                    const e = installa(st, altra ? altraDi(st) : null, { vecchio: true });
                    return [e, elenco(st.instdir), contenuti(st.instdir), voce(st), elenco(altraDi(st)), st.eventi];
                });
            prova(`dalla 2.0.5, ${dove}, ${file} si libera dopo il primo tentativo (${come}): l'aggiornamento riesce`,
                [false, altra ? soloUtente : tutto, ['nuovo'], ['pausa'], []], () => {
                    const st = nuovo({}); st[come].add(path.join(st.instdir, file)); st.mentreAspetta = () => st[come].clear();
                    const e = installa(st, altra ? altraDi(st) : null, { vecchio: true });
                    return [e, elenco(st.instdir), contenuti(altra ? altraDi(st) : st.instdir), st.eventi, residui(st)];
                });
        }
    }
    prova('dalla 2.0.5, exe occupato: Riprova, Riprova, Annulla = altri due tentativi, poi esce e resta tutto',
        ['uscito 2', tutto, true, [...PAUSE, ...Array(3).fill('"$(appCannotBeClosed)"')]], () => {
            const st = nuovo({}); st.occupati.add(path.join(st.instdir, EXE)); st.risposte = ['IDRETRY', 'IDRETRY', 'IDCANCEL'];
            const e = installa(st, null, { vecchio: true });
            return [e, elenco(st.instdir), voce(st), st.eventi];
        });
    prova('dalla 2.0.5: un file messo da parte e trattenuto nella cartella temporanea fino al messaggio torna comunque al suo posto',
        ['uscito 2', tutto, ['vecchio'], true], () => {
            const st = nuovo({}); const trattenuto = path.join(st.plugins, 'old-install', EXE);
            st.occupati.add(path.join(st.instdir, 'resources\\app.asar')); st.occupati.add(trattenuto);
            st.mentreAspetta = () => { if (st.eventi.at(-1) !== 'pausa') st.occupati.delete(trattenuto); };
            const e = installa(st, null, { vecchio: true });
            return [e, elenco(st.instdir), contenuti(st.instdir), voce(st)];
        });
    prova('dalla 2.0.5 senza file occupati: nessuna pausa, nessun messaggio, niente lasciato nella cartella temporanea', [false, [], []], () => {
        const st = nuovo({}); return [installa(st, null, { vecchio: true }), st.eventi, residui(st)];
    });
    prova('disinstallatore nuovo con --updated, exe in esecuzione e TEMP su un altro disco: si ferma e rimette tutto a posto', ['interrotto', tutto], () => {
        const st = nuovo({}); st.inUso.add(path.join(st.instdir, EXE));
        return [disinstalla(st, { agg: true }), elenco(st.instdir)];
    });
    prova('aggiornamento dopo: parte il disinstallatore installato (quello nuovo) e i file dell\'utente restano; poi la disinstallazione', [true, tutto, soloUtente], () => {
        const st = nuovo({}); installa(st, null, { vecchio: true });
        const partito = installa(st, null, { vecchio: false }); const dopo = elenco(st.instdir);
        disinstalla(st);
        return [partito, dopo, elenco(st.instdir)];
    });
    prova('tornando a un installer vecchio il segno sparisce, e l\'aggiornamento seguente resta protetto', [false, tutto], () => {
        const st = nuovo({}); installa(st, null, { vecchio: true });
        disinstalla(st, { agg: true });
        scrivi(st.instdir, DEL_PROGRAMMA, 'vecchio');
        st.reg[K_INST] = { InstallLocation: st.instdir }; st.reg[K_DIS] = { UninstallString: 'vecchio' };
        const partito = installa(st, null, { vecchio: true });
        return [partito, elenco(st.instdir)];
    });
    prova('prima installazione in una cartella gia\' piena: i file dell\'utente restano, anche disinstallando', [tutto, soloUtente], () => {
        const st = nuovo({}); fs.rmSync(st.instdir, { recursive: true }); st.reg = {}; scrivi(st.instdir, UTENTE, 'utente');
        installa(st, null, { vecchio: false }); const dopo = elenco(st.instdir);
        disinstalla(st);
        return [dopo, elenco(st.instdir)];
    });
} finally {
    fs.rmSync(base, { recursive: true, force: true });
}

dice('build/installer.nsh resta solo ASCII', true, byteInstaller.every((b) => b < 0x80));

const codice = esito();
// ITALIANO: per ultima, perche' run-tests.mjs mostra solo l'ultima riga di ogni prova.
// ENGLISH: last, because run-tests.mjs only shows the last line of each test.
if (!conDist && codice === 0) console.log('TUTTO A POSTO, ma confronto con i file di Electron SALTATO: manca node_modules/electron/dist (per farlo: npx --no install-electron)');
process.exit(codice);

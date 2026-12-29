/* ITALIANO: PROVA DEL RECUPERO DOPO UN CROLLO CON UNA FOTO NEL CESTINO DEL PROGRAMMA
   Crollo con la cartella img aperta e i tag di b.png non salvati. Alla ripartenza le stesse foto si
   aprono con "Carica immagini", a.png va nel cestino del programma, poi si apre img con "Carica
   Cartella" e si recupera. Il collegamento di a.png alla sua cartella (che non e' un passo di Ctrl+Z)
   e il recupero stanno nello stesso disegno di React: l'effetto della cronologia trovava la bandierina
   del collegamento e il recupero non diventava un passo. Il primo Ctrl+Z buttava via i tag appena
   recuperati, Ctrl+Shift+Z non li riportava e la copia di sicurezza era gia' consumata.
   Casi vicini che non devono cambiare: senza foto nel cestino, a.png che resta collegata dopo Ctrl+Z,
   il collegamento da solo (niente da recuperare, o recupero rifiutato) che non e' un passo.
   Si eseguono i testi VERI di confermaImport (import-harness.mjs) e di handleUndo e handleRedo con
   l'effetto della cronologia (trash-harness.mjs, che disegna a gruppi come React).
   Uso:  node scripts/test-backup-recover-with-trash-link.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE RECOVERY AFTER A CRASH WITH A PHOTO IN THE APP'S TRASH
   Crash with the img folder open and b.png's tags unsaved. On restart the same photos are opened with
   "Load images", a.png goes to the app's trash, then img is opened with "Load Folder" and recovered.
   Linking a.png to its folder (not a Ctrl+Z step) and the recovery are in the same React redraw: the
   history effect found the link's flag on and the recovery did not become a step. The first Ctrl+Z
   threw away the tags just recovered, Ctrl+Shift+Z did not bring them back and the backup was already
   used up.
   Neighbouring cases that must not change: no photo in the trash, a.png staying linked after Ctrl+Z,
   the link alone (nothing to recover, or recovery refused) not being a step.
   The REAL text of confermaImport (import-harness.mjs) and of handleUndo and handleRedo with the
   history effect (trash-harness.mjs, which draws in batches as React does) runs.
   Usage:  node scripts/test-backup-recover-with-trash-link.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';
import * as I from './import-harness.mjs';
import * as H from './trash-harness.mjs';

const { dice, esito } = creaControlli();
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TB = await import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, 'src/utils/tagBackup.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));

const B = String.fromCharCode(92);
const NOMI = ['a.png', 'b.png', 'c.png'];
const RECUPERATI = ['tag b', 'recuperato 1', 'recuperato 2'];
const sciolta = (nome) => ({ id: nome[0], file: { name: nome, percorso: 'E:' + B + 'img' + B + nome, size: 10, lastModified: 1000 },
    thumb: '', tags: ['tag ' + nome[0]], originalTags: ['tag ' + nome[0]], isTrashed: false, dirHandle: null, width: 1, height: 1,
    lottoImport: 'L2', cartellaImport: '' });

// ITALIANO: foto sciolte aperte, a.png nel cestino (o un ritocco su c.png, per avere gli stessi passi), poi
//           "Carica Cartella" di img con la copia di sicurezza del crollo (se `copia`).
// ENGLISH: loose photos open, a.png in the trash (or a retouch on c.png, to have the same steps), then
//          "Load Folder" of img with the crash's backup (when `copia`).
const prepara = async ({ cestino, copia, recupera = [] }) => {
    const app = H.creaApp(NOMI.map(sciolta));
    if (cestino) app.cestina('a');
    else app.modifica(p => p.map(i => (i.id === 'c' ? { ...i, tags: ['tag c', 'x'] } : i)));
    await app.attendi();
    const h = I.cartella('E:img', 'img');
    const d = I.riepilogo(h, NOMI);
    const imp = I.creaApp({ ponte: app });
    if (copia) {
        const chiave = imp.render(d).makeBackupKeyer(d.folderOf, d.relPathOf)(d.imgFiles[1]);
        imp.memoria.setItem('tagBackup', JSON.stringify({ ts: Date.now(), folder: 'img', sources: [{ signature: TB.folderSignature('img', NOMI), lotto: 'S1', visto: Date.now(),
            data: { [chiave]: { tags: RECUPERATI, base: TB.improntaTag(['tag b']) } } }] }));
    }
    const passiPrima = app.stato.history.length;
    await imp.conferma(d, ...recupera);
    await app.attendi(20);
    const foto = (id) => app.stato.images.find(i => i.id === id);
    const premi = async (cosa) => { app.render()[cosa](); await app.attendi(); };
    return { app, imp, h, foto, premi, nuoviPassi: () => app.stato.history.length - passiPrima };
};

for (const cestino of [true, false]) {
    console.log(cestino ? '\n--- a.png nel cestino del programma ---' : '\n--- nessuna foto nel cestino (non deve cambiare) ---');
    {
        const { imp, h, foto, premi, nuoviPassi } = await prepara({ cestino, copia: true });
        dice('premessa: b.png riprende i suoi tag, la copia e\' consumata', [RECUPERATI, null], [foto('b').tags, imp.backup()]);
        dice('premessa: a.png collegata alla cartella solo se era nel cestino', cestino, foto('a').dirHandle === h);
        dice('il recupero e\' un passo di Ctrl+Z', 1, nuoviPassi());
        await premi('handleUndo');
        dice('Ctrl+Z toglie i tag recuperati', ['tag b'], foto('b').tags);
        dice('...e non tocca il cestino ne\' il collegamento di a.png', [cestino, cestino], [foto('a').isTrashed, foto('a').dirHandle === h]);
        await premi('handleRedo');
        dice('Ctrl+Shift+Z li rimette', RECUPERATI, foto('b').tags);
        dice('...e a.png resta com\'era', [cestino, cestino], [foto('a').isTrashed, foto('a').dirHandle === h]);
    }
    {
        const { app, foto, premi } = await prepara({ cestino, copia: true });
        const c = foto('c').tags;
        app.modifica(p => p.map(i => (i.id === 'c' ? { ...i, tags: [...i.tags, 'ritocco'] } : i)));
        await app.attendi();
        await premi('handleUndo');
        dice('un ritocco su c.png dopo il recupero si annulla da solo: i tag recuperati restano', [c, RECUPERATI], [foto('c').tags, foto('b').tags]);
    }
}

console.log('\n--- il collegamento da solo non e\' un passo (non deve cambiare) ---');
for (const [nome, opzioni] of [['niente da recuperare', { copia: false }], ['recupero rifiutato (casella tolta)', { copia: true, recupera: [false] }]]) {
    const { h, foto, premi, nuoviPassi } = await prepara({ cestino: true, ...opzioni });
    dice(nome + ': a.png collegata, b.png com\'era, nessun passo nuovo', [true, ['tag b'], 0], [foto('a').dirHandle === h, foto('b').tags, nuoviPassi()]);
    await premi('handleUndo');
    dice(nome + ': Ctrl+Z riporta a.png in galleria', false, foto('a').isTrashed);
}

process.exit(esito());

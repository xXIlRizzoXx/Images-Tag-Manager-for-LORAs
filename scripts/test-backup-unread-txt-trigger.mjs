/* ITALIANO: PROVA DEL RECUPERO DOPO UN CRASH DI UNA FOTO COL .TXT NON LEGGIBILE, CON LE TRIGGER DIVERSE
   Per un .txt che c'e' ma non si legge (ANSI con una lettera accentata, oltre 1 MB, bloccato) i tag "su disco"
   sono le trigger del riquadro al momento dell'import (tagDiImport). La copia di sicurezza ne prendeva
   l'impronta, e le trigger non restano dopo un riavvio: riaprendo la cartella col riquadro diverso la modifica
   veniva scartata, e l'avviso diceva «il file e' cambiato», che non era vero. Ora l'impronta di quelle foto non
   dipende dalle trigger. Se il .txt torna leggibile e ha dei tag, vince lui come prima.
   Usa confermaImport e processImportData veri (import-harness.mjs) e la vera scriviBackupSubito.
   Uso:  node scripts/test-backup-unread-txt-trigger.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE RECOVERY AFTER A CRASH OF A PHOTO WITH AN UNREADABLE .TXT, WITH DIFFERENT TRIGGERS
   For a .txt that exists but cannot be read (ANSI with an accented letter, over 1 MB, locked) the tags "on disk"
   are the triggers in the box at import time (tagDiImport). The local backup took their fingerprint, and triggers
   do not last after a restart: reopening the folder with a different box dropped the edit, and the notice said
   "the file changed", which was not true. Now those photos' fingerprint does not depend on the triggers. If the
   .txt becomes readable and holds tags, it wins as before.
   Uses the real confermaImport and processImportData (import-harness.mjs) and the real scriviBackupSubito.
   Usage:  node scripts/test-backup-unread-txt-trigger.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';
import { creaApp, cartella, riepilogo, t } from './import-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const carica = async (rel) => import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, rel)], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const C = await carica('src/utils/closeGuard.ts');
const B = await carica('src/utils/tagBackup.ts');
const { dice, esito } = creaControlli();

// ITALIANO: «caffe'» scritto in ANSI: il byte E8 da solo non e' UTF-8. b.txt si legge.
// ENGLISH: "caffè" written in ANSI: the lone E8 byte is not UTF-8. b.txt reads fine.
const ANSI = Buffer.from([0x63, 0x61, 0x66, 0x66, 0xe8]);
const ds = (txtDiA = ANSI) => {
    const h = cartella('D:/ds', 'ds'), d = riepilogo(h, ['a.png', 'b.png']);
    const txt = (name, byte) => { const f = { name, size: byte.length, lastModified: 5, arrayBuffer: async () => new Uint8Array(byte).buffer }; d.folderOf.set(f, h); return f; };
    d.txtFiles = [...(txtDiA ? [txt('a.txt', txtDiA)] : []), txt('b.txt', Buffer.from('cat'))];
    return d;
};
// ITALIANO: apre la cartella con le trigger `prima`, aggiunge «red hair» a tutte e due, scrive il backup e si
//           chiude di colpo; poi riapre con le trigger `dopo`.
// ENGLISH: opens the folder with the triggers `prima`, adds "red hair" to both, writes the backup and crashes;
//          then reopens with the triggers `dopo`.
const crash = async (prima, dopo, txtDopo = ANSI, ritocca = (x) => x) => {
    let v = null;
    const memoria = { getItem: () => v, setItem: (_, x) => { v = String(x); }, removeItem: () => { v = null; } };
    const uno = creaApp({ trigger: prima });
    await uno.conferma(ds());
    const foto = uno.images.map(i => ({ ...i, tags: [...i.tags, 'red hair'] }));
    C.scriviBackupSubito(memoria, foto, [], 'ds', prima, new Set());
    const due = creaApp({ backup: ritocca(v).replace(/"lotto":"lotto/g, '"lotto":"prima'), trigger: dopo });
    await due.conferma(ds(txtDopo), true);
    return { a: due.images.find(i => i.file.name === 'a.png'), b: due.images.find(i => i.file.name === 'b.png').tags, avviso: due.ultimo()[0] };
};
const nonApplicate = (avviso) => avviso.includes(t.importBackupNotApplied.split('{')[0].trim());
const recuperate = (n) => t.importRestoredFromBackup.replace('{n}', String(n)).replace('{count}', String(n));

for (const [nome, prima, dopo, a, b] of [
    ['trigger «ohwx» prima del crash, riquadro vuoto dopo il riavvio', ['ohwx'], [], ['ohwx', 'red hair'], ['ohwx', 'cat', 'red hair']],
    ['nessuna trigger prima, «ohwx» scritta prima di riaprire', [], ['ohwx'], ['ohwx', 'red hair'], ['ohwx', 'cat', 'red hair']],
    ['una trigger diversa dopo il riavvio', ['ohwx'], ['sks'], ['sks', 'ohwx', 'red hair'], ['sks', 'ohwx', 'cat', 'red hair']],
    ['la stessa trigger (come prima)', ['ohwx'], ['ohwx'], ['ohwx', 'red hair'], ['ohwx', 'cat', 'red hair']],
    ['nessuna trigger (come prima)', [], [], ['red hair'], ['cat', 'red hair']],
]) {
    console.log('\n--- ' + nome + ' ---');
    const r = await crash(prima, dopo);
    dice('a.png, col .txt non leggibile, riprende «red hair»', a, r.a.tags);
    dice('b.png, col .txt letto, anche', b, r.b);
    dice('l\'avviso conta 2 recuperate e nessuna lasciata com\'era', [true, false], [r.avviso.includes(recuperate(2)), nonApplicate(r.avviso)]);
    // ITALIANO: lo STESSO array: e' da li' che «Salva» sa di non scrivere sopra un .txt mai letto.
    // ENGLISH: the SAME array: that is how "Save" knows not to write over a .txt never read.
    dice('il suo .txt resta segnato come mai letto', true, r.a.originalTags === r.a.baseTxtNonLetto);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const r = await crash(['ohwx'], [], Buffer.from('dog, sofa'));
    dice('il .txt ora si legge e ha dei tag: vince lui', ['dog', 'sofa'], r.a.tags);
    const s = await crash([], ['ohwx'], Buffer.from('dog, sofa'));
    dice('anche senza trigger prima', ['ohwx', 'dog', 'sofa'], s.a.tags);
    // ITALIANO: una copia scritta dalla 2.0.4 ha ancora l'impronta delle trigger di allora.
    // ENGLISH: a backup written by 2.0.4 still has the fingerprint of that time's triggers.
    const vecchia = (impronta) => (v) => { const j = JSON.parse(v); for (const x of j.sources) for (const k of Object.keys(x.data)) if (k.endsWith('a.png')) x.data[k].base = impronta; return JSON.stringify(j); };
    const improntaDi = (tags) => { const f = { id: '1', file: { name: 'x.png' }, backupKey: 'x\x1fx.png', tags: [...tags, 'z'], originalTags: tags, lottoImport: 'L', cartellaImport: 'x' }; return B.costruisciBackup([f], [], 'x').sources[0].data['x\x1fx.png'].base; };
    const u = await crash(['ohwx'], ['ohwx'], ANSI, vecchia(improntaDi(['ohwx'])));
    dice('una copia della versione 2.0.4, riaperta con la stessa trigger, torna ancora', ['ohwx', 'red hair'], u.a.tags);
}

console.log('\n--- la stessa foto aperta in un altro lotto (la sua modifica sta anche nella sorgente della cartella) ---');
{
    const nonLetta = ['ohwx'];
    const foto = (id, n, lotto, tags, resto) => ({ id, file: { name: n }, tags, originalTags: ['ohwx'], backupKey: 'ds\x1f' + n, lottoImport: lotto, cartellaImport: lotto === 'L2' ? 'ds' : '', ...resto });
    const images = [
        foto('1', 'a.png', 'L1', ['ohwx', 'red hair'], { originalTags: nonLetta, baseTxtNonLetto: nonLetta, backupKey: 'D:\\ds\x1fa.png' }),
        foto('2', 'b.png', 'L2', ['ohwx'], { aperteImpronta: [{ id: '1', nome: 'a.png', chiave: 'ds\x1fa.png' }] }),
    ];
    const salvato = JSON.stringify({ ts: Date.now(), ...B.costruisciBackup(images, [], 'ds', null, ['ohwx']) });
    const due = creaApp({ backup: salvato });
    await due.conferma(ds(), true);
    dice('riaprendo la cartella intera la modifica torna', ['ohwx', 'red hair'], due.images.find(i => i.file.name === 'a.png').tags);
}

process.exit(esito());

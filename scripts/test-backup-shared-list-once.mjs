/* ITALIANO: PROVA DELLA COPIA ANTI-CRASH CON LA SOTTOCARTELLA APERTA PRIMA DELLA CARTELLA MADRE
   Aperta prima la sottocartella (o delle foto trascinate) e poi la cartella madre, ogni foto nuova porta lo
   STESSO elenco `aperteImpronta` delle foto gia' aperte. costruisciBackup lo ripercorreva tutto per ogni foto:
   con 2000 + 2000 foto la finestra si bloccava per secondi dopo ogni modifica dei tag. La regola: lo stesso
   elenco si percorre una volta sola, e il backup che ne esce resta quello di prima.
   Si contano le letture dell'elenco, non i secondi (cambiano col carico del PC).
   Uso:  node scripts/test-backup-shared-list-once.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE CRASH BACKUP WITH THE SUBFOLDER OPENED BEFORE THE PARENT FOLDER
   With the subfolder (or some dropped photos) opened first and the parent folder after, every new photo
   carries THE SAME `aperteImpronta` list of the photos already open. costruisciBackup went through all of it
   for every photo: with 2000 + 2000 photos the window froze for seconds after every tag edit. The rule: the
   same list is gone through once only, and the backup that comes out stays the one of before.
   The reads of the list are counted, not the seconds (they change with the PC's load).
   Usage:  node scripts/test-backup-shared-list-once.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();
const B = await import('data:text/javascript;base64,' + Buffer.from((await esbuild.build({
    entryPoints: [path.join(radice, 'src/utils/tagBackup.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
})).outputFiles[0].text).toString('base64'));
const SEP = B.BACKUP_KEY_SEP;

// ITALIANO: un elenco che conta quante volte lo si percorre.  ENGLISH: a list that counts how many times it is gone through.
const contato = (voci) => {
    const c = { letture: 0 };
    c.elenco = new Proxy(voci, { get: (o, k, r) => { if (k === Symbol.iterator) c.letture++; return Reflect.get(o, k, r); } });
    return c;
};
const foto = (id, nome, lotto, cartella, chiave, tags, extra = {}) => ({
    id, file: { name: nome }, tags, originalTags: ['cat'], isTrashed: false, lottoImport: lotto, cartellaImport: cartella, backupKey: chiave + SEP + nome, ...extra,
});
const vecchie = (n) => Array.from({ length: n }, (_, i) => foto('v' + i, `v${i}.png`, 'L1', '10_a', '10_a', i === 0 ? ['cat', 'dog'] : ['cat']));
const voceDi = (v) => ({ id: v.id, nome: v.file.name, chiave: 'ds/10_a' + SEP + v.file.name });
const nuove = (n, elenco) => Array.from({ length: n }, (_, i) => foto('n' + i, `n${i}.png`, 'L2', 'ds', 'ds/20_b', ['cat'], { aperteImpronta: elenco }));
const sorgenteDi = (b, lotto) => b && b.sources.find(s => s.lotto === lotto);

console.log('\n--- sottocartella gia\' aperta, poi la cartella madre ---');
for (const n of [5, 60]) {
    const v = vecchie(n);
    const c = contato(v.map(voceDi));
    const b = B.costruisciBackup([...v, ...nuove(n, c.elenco)], [], 'ds');
    dice(`${n} + ${n} foto: l'elenco si percorre una volta sola`, 1, c.letture);
    const madre = sorgenteDi(b, 'L2');
    dice('...l\'impronta della cartella madre conta tutte le foto', 'ds|' + 2 * n, madre && madre.signature.split('|').slice(0, 2).join('|'));
    dice('...e la modifica della foto aperta prima c\'e\', con la chiave che ha nella cartella madre', { ['ds/10_a' + SEP + 'v0.png']: ['cat', 'dog'] },
        madre && Object.fromEntries(Object.entries(madre.data).map(([k, x]) => [k, x.tags])));
    dice('...e resta anche nella sorgente della sottocartella', ['10_a' + SEP + 'v0.png'], Object.keys((sorgenteDi(b, 'L1') || { data: {} }).data));
}

console.log('\n--- le foto nuove chiuse con la X ---');
{
    const v = vecchie(30);
    const c = contato(v.map(voceDi));
    const n = nuove(30, c.elenco);
    const chiuse = n.slice(1).map(f => ({ id: f.id, name: f.file.name, lotto: 'L2', cartella: 'ds', foto: f }));
    const b = B.costruisciBackup([...v, n[0]], chiuse, 'ds');
    dice('anche per le chiuse l\'elenco si percorre una volta sola', 1, c.letture);
    dice('...e l\'impronta conta tutte le foto', 'ds|60', sorgenteDi(b, 'L2') && sorgenteDi(b, 'L2').signature.split('|').slice(0, 2).join('|'));
}

// ITALIANO: con elenchi diversi nello stesso lotto (due import uniti) vale sempre l'ultimo incontrato, come prima.
// ENGLISH: with different lists in the same batch (two merged imports) the last one met always holds, as before.
console.log('\n--- quello che NON deve cambiare: elenchi diversi, A poi B poi A ---');
{
    const v = vecchie(1);
    const A = [{ id: 'v0', nome: 'v0.png', chiave: 'ds/A' + SEP + 'v0.png' }], C = [{ id: 'v0', nome: 'v0.png', chiave: 'ds/B' + SEP + 'v0.png' }];
    const giro = (...elenchi) => Object.keys(sorgenteDi(B.costruisciBackup([...v, ...elenchi.map((e, i) => nuove(i + 1, e)[i])], [], 'ds'), 'L2').data);
    dice('A, B, A: vale A', ['ds/A' + SEP + 'v0.png'], giro(A, C, A));
    dice('A, A, B: vale B', ['ds/B' + SEP + 'v0.png'], giro(A, A, C));
}
{
    // ITALIANO: lo stesso elenco su due lotti diversi vale per tutti e due.
    // ENGLISH: the same list on two different batches holds for both.
    const v = vecchie(1);
    const c = [voceDi(v[0])];
    const x = nuove(2, c); x[1] = { ...x[1], lottoImport: 'L3', cartellaImport: 'ds3' };
    const b = B.costruisciBackup([...v, ...x], [], 'ds');
    dice('lo stesso elenco su due lotti: la modifica entra in tutti e due', [1, 1], ['L2', 'L3'].map(l => Object.keys((sorgenteDi(b, l) || { data: {} }).data).length));
}

process.exit(esito());

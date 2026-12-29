/* ITALIANO: PROVA DELLA COPIA DI SICUREZZA: FOTO SCIOLTE E UNA CHIUSA CON LA X
   Dopo un crollo si aprono con «Carica immagini» solo alcune foto, se ne chiude una con la X e se ne aprono altre.
   La foto chiusa conta ancora nell'impronta del lotto (il file e' sul disco), ma:
   1. la sua chiave faceva trovare da sola una copia: con due copie (1-2-3 con la modifica della 2, 1-3 con quella
      della 1) vinceva quella della foto chiusa, e la modifica della 1, annunciata, non tornava. Con la casella tolta
      restava nella copia e veniva annunciata di nuovo;
   2. la sua modifica, mai annunciata, usciva dalla copia appena il lotto prendeva la stessa impronta: persa in silenzio.
   Una modifica ripresa e poi chiusa con la X, o scartata nel riepilogo, continua a non tornare.
   Si eseguono i testi VERI (vedi backup-sessions-harness.mjs).
   Uso:  node scripts/test-backup-loose-closed-photo.mjs   (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE CRASH BACKUP: LOOSE PHOTOS AND ONE CLOSED WITH THE X
   After a crash only some photos are opened with "Load images", one is closed with the X and others are opened. The
   closed photo still counts in the batch's fingerprint (the file is on disk), but:
   1. its key alone made a backup be found: with two backups (1-2-3 with the edit of 2, 1-3 with that of 1) the closed
      photo's one won, and the edit of 1, announced, did not come back. With the box unticked it stayed in the backup
      and was announced again;
   2. its edit, never announced, left the backup as soon as the batch took the same fingerprint: silently lost.
   An edit taken back and then closed with the X, or discarded in the summary, still does not come back.
   The REAL texts are run (see backup-sessions-harness.mjs).
   Usage:  node scripts/test-backup-loose-closed-photo.mjs   (exits with code 1 if anything is off) */

import { creaSessioni, sciolte } from './backup-sessions-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const nomi = (...n) => n.map(x => `F/${x}.png`);
const apri = (s, n, recupera = true) => s.apri(sciolte(nomi(...n)), recupera);
const tagDi = (s, ...n) => nomi(...n).map(p => s.tag()[p]);
const inCopia = (s) => s.sorgenti().flatMap(([, k]) => k.map(x => x.slice(-5))).sort();

console.log('\n--- due copie: 1-2-3 (modifica sulla 2) e 1-3 (modifica sulla 1); aperte 1-2, X sulla 2, poi 1-3 ---');
const dueCopie = async (recupera) => {
    const s = creaSessioni();
    await apri(s, [1, 2, 3]); s.tagga(nomi(2), 'red'); s.crollo();
    await apri(s, [1, 3]); s.tagga(nomi(1), 'blue'); s.crollo();
    await apri(s, [1, 2]); s.chiudi('F/2.png');
    return [s, await apri(s, [1, 3], recupera)];
};
{
    const [s, annunci] = await dueCopie(true);
    dice('casella messa: annunciata la 1, e torna', [[1], ['blue', '']], [annunci, tagDi(s, 1, 3)]);
    s.crollo();
    dice('...e dopo un altro crollo 1-2-3 riprende tutte e due le modifiche', [[2], ['blue', 'red', '']], [await apri(s, [1, 2, 3]), tagDi(s, 1, 2, 3)]);
}
{
    const [s, annunci] = await dueCopie(false);
    dice('casella tolta: annunciata, non torna ed esce dalla copia', [[1], ['', ''], false], [annunci, tagDi(s, 1, 3), inCopia(s).includes('1.png')]);
    s.crollo();
    dice('...e dopo un altro crollo non si annuncia piu\'', [null], await apri(s, [1, 3]));
}

console.log('\n--- la modifica mai annunciata della foto chiusa con la X ---');
const chiusaLaDue = async (toccate) => {
    const s = creaSessioni();
    await apri(s, [1, 2, 3]); s.tagga(nomi(...toccate), 'red'); s.crollo();
    dice('premessa: 1-2, niente da annunciare', [null], await apri(s, [1, 2]));
    s.chiudi('F/2.png');
    return [s, await apri(s, [1, 3])];
};
{
    const [s, annunci] = await chiusaLaDue([2]);
    dice('modifica sulla sola 2, poi 1-3: niente da annunciare, ma la voce resta nella copia', [[null], ['2.png']], [annunci, inCopia(s)]);
    dice('...e nella stessa sessione 1-2-3 la annuncia e la riprende', [[1], 'red'], [await apri(s, [1, 2, 3]), tagDi(s, 2)[0]]);
    s.salvate();
    dice('...dopo Salva la copia e\' vuota', [], s.sorgenti());
}
{
    const [s] = await chiusaLaDue([2]);
    s.crollo();
    dice('...e dopo un altro crollo', [[1], ['', 'red', '']], [await apri(s, [1, 2, 3]), tagDi(s, 1, 2, 3)]);
}
{
    const [s, annunci] = await chiusaLaDue([1, 2]);
    dice('modifiche su 1 e 2: annunciata e tornata la 1, tutte e due restano nella copia', [[null, 1], 'red', ['1.png', '2.png']], [annunci, tagDi(s, 1)[0], inCopia(s)]);
    s.crollo();
    dice('...e dopo un altro crollo 1-2-3 riprende tutte e due', [[2], ['red', 'red', '']], [await apri(s, [1, 2, 3]), tagDi(s, 1, 2, 3)]);
}
{
    const [s] = await chiusaLaDue([2]);
    s.tagga(nomi(3), 'blue'); s.crollo();
    dice('...e con una modifica nuova sulla 3 tornano tutte e due', [[2], ['', 'red', 'blue']], [await apri(s, [1, 2, 3]), tagDi(s, 1, 2, 3)]);
}

console.log('\n--- quello che NON deve cambiare ---');
for (const recupera of [true, false]) {
    // ITALIANO: annunciata (ripresa o scartata), poi la X e di nuovo 1-3: decisa, non torna.
    // ENGLISH: announced (taken back or discarded), then the X and 1-3 again: decided, it does not come back.
    const s = creaSessioni();
    await apri(s, [1, 2, 3]); s.tagga(nomi(2), 'red'); s.crollo();
    dice(`annunciata, casella ${recupera ? 'messa' : 'tolta'}`, [1], await apri(s, [1, 2, 3], recupera));
    s.chiudi('F/2.png'); await apri(s, [1, 3]);
    dice('...poi la X sulla 2: esce dalla copia', [], s.sorgenti());
    s.crollo();
    dice('...e non torna', [[null], ['', '', '']], [await apri(s, [1, 2, 3]), tagDi(s, 1, 2, 3)]);
}
{
    // ITALIANO: una modifica di questa sessione buttata con la X non resta.
    // ENGLISH: an edit of this session thrown away with the X does not stay.
    const s = creaSessioni();
    await apri(s, [1, 2, 3]); s.tagga(nomi(2), 'red'); s.chiudi('F/2.png'); await apri(s, [1, 3]);
    dice('modifica fatta adesso e buttata con la X: la copia resta vuota', [], s.sorgenti());
}

process.exit(esito());

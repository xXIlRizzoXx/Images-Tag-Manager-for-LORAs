/* ITALIANO: PROVA DELLA COPIA DI SICUREZZA: FOTO SCIOLTE CARICATE IN DUE VOLTE
   «Carica immagini» con 1 e 2, poi con 1, 2, 3 e 4: le nuove entrano nel lotto di quelle gia' aperte, e la copia
   ha l'impronta di tutte e quattro. Dopo un crollo, con le stesse due aperture (come dice l'avviso), il
   riepilogo annunciava 4 foto, ma «Importa» cercava l'impronta delle sole 2 nuove: si riapriva senza la
   casella, le foto entravano senza le modifiche e la copia si svuotava. Ora si cerca con tutte le foto gia'
   aperte, anche dello stesso lotto; se cosi' non si trova niente, come prima.
   Si eseguono i testi VERI (vedi backup-sessions-harness.mjs).
   Uso:  node scripts/test-backup-loose-photos-two-loads.mjs   (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE CRASH BACKUP: LOOSE PHOTOS LOADED IN TWO GOES
   "Load images" with 1 and 2, then with 1, 2, 3 and 4: the new ones join the batch of those already open, and
   the backup has the fingerprint of all four. After a crash, with the same two loads (as the notice says), the
   summary announced 4 photos, but "Import" looked for the fingerprint of the 2 new ones only: it reopened
   without the checkbox, the photos came in without the edits and the backup emptied. Now the search uses every
   photo already open, of the same batch too; when that finds nothing, as before.
   The REAL texts are run (see backup-sessions-harness.mjs).
   Usage:  node scripts/test-backup-loose-photos-two-loads.mjs   (exits with code 1 if anything is off) */

import { creaSessioni, sciolte, cartella } from './backup-sessions-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const QUATTRO = ['F/1.png', 'F/2.png', 'F/3.png', 'F/4.png'], DUE = QUATTRO.slice(0, 2);
const tutte = (s) => QUATTRO.map(p => s.tag()[p]);
const inCopia = (s) => s.sorgenti().flatMap(([, k]) => k).length;
const dopoIlCrollo = async () => {
    const s = creaSessioni();
    await s.apri(sciolte(DUE)); await s.apri(sciolte(QUATTRO));
    s.tagga(QUATTRO, 'smile');
    s.crollo();
    await s.apri(sciolte(DUE));
    return s;
};

console.log('\n--- crollo, poi le stesse due aperture ---');
{
    const s = await dopoIlCrollo();
    dice('un solo riepilogo, con quattro foto da recuperare', [4], await s.apri(sciolte(QUATTRO)));
    dice('le modifiche tornano su tutte e quattro', ['smile', 'smile', 'smile', 'smile'], tutte(s));
    dice('e restano nella copia di sicurezza', 4, inCopia(s));
    dice('le foto entrate nel lotto riusato non portano aperteImpronta', false, s.app.images.some(i => i.aperteImpronta));
    s.crollo();
    await s.apri(sciolte(DUE)); await s.apri(sciolte(QUATTRO));
    dice('un secondo crollo si recupera allo stesso modo', ['smile', 'smile', 'smile', 'smile'], tutte(s));
}
{
    const s = await dopoIlCrollo();
    await s.apri(sciolte(QUATTRO), false);
    dice('con la casella tolta non torna niente e la copia esce', [['', '', '', ''], 0], [tutte(s), inCopia(s)]);
}
{
    const s = await dopoIlCrollo();
    s.tagga(['F/1.png'], 'mia');
    dice('una foto gia\' modificata non si tocca, e il numero annunciato diventa quello giusto', [4, 3], await s.apri(sciolte(QUATTRO)));
    dice('...le altre tre tornano', ['mia', 'smile', 'smile', 'smile'], tutte(s));
}

console.log('\n--- senza crollo: la copia di questa sessione non e\' un recupero ---');
{
    const s = creaSessioni();
    await s.apri(sciolte(DUE)); s.tagga(['F/1.png'], 'hat');
    dice('aggiunte due foto a quelle aperte: nessuna casella', [null], await s.apri(sciolte(QUATTRO)));
    s.chiudi('F/2.png');
    dice('chiusa una foto e riaperte tutte: nessuna casella', [null], await s.apri(sciolte(QUATTRO)));
    dice('...e la modifica resta', ['hat', '', '', ''], tutte(s));
}
{
    // ITALIANO: due cartelle «img» diverse hanno la stessa impronta e le stesse chiavi: aprendo la seconda si
    //           proponeva di recuperare le modifiche vive della prima.
    // ENGLISH: two different "img" folders share the fingerprint and the keys: opening the second one offered
    //          to recover the first one's live edits.
    const s = creaSessioni();
    await s.apri(cartella('anna/img', ['anna/img/1.png', 'anna/img/2.png'])); s.tagga(['anna/img/1.png'], 'hat');
    dice('un\'altra cartella con lo stesso nome: nessuna casella, nessun tag dell\'altra', [[null], ''],
        [await s.apri(cartella('bea/img', ['bea/img/1.png', 'bea/img/2.png'])), s.tag()['bea/img/1.png']]);
}

console.log('\n--- quello che NON deve cambiare ---');
{
    // ITALIANO: nella copia ci sono le sole 3 e 4 (aperte da sole): si trovano ancora con l'impronta delle nuove.
    // ENGLISH: the backup holds 3 and 4 only (loaded alone): they are still found with the new photos' fingerprint.
    const s = creaSessioni();
    await s.apri(sciolte(QUATTRO.slice(2))); s.tagga(QUATTRO.slice(2), 'red');
    s.crollo();
    await s.apri(sciolte(DUE));
    dice('3 e 4 aperte da sole prima del crollo, ora insieme a 1 e 2: il riepilogo si riapre con la casella', [null, 2], await s.apri(sciolte(QUATTRO)));
    dice('...e le loro modifiche tornano', ['', '', 'red', 'red'], tutte(s));
}

process.exit(esito());

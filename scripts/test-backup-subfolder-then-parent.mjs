/* ITALIANO: PROVA DELLA COPIA DI SICUREZZA: LA STESSA MODIFICA SOTTO LA SOTTOCARTELLA E SOTTO LA MADRE
   Aprendo ds/10_a e poi ds, la modifica di una foto di 10_a sta apposta in due sorgenti della copia, perche'
   torni riaprendo l'una o l'altra. Dopo un crollo, scartarla aprendo ds (casella tolta: «queste modifiche
   vengono scartate») toglieva solo la sorgente di ds: aprendo 10_a in un'altra sessione la modifica veniva
   riproposta con la casella gia' spuntata. Ora le voci sanno di essere la stessa modifica (`da`): decisa in un
   posto esce anche dall'altro. Due cartelle con gli stessi nomi restano separate: il legame e' il lotto.
   Si eseguono i testi VERI (vedi backup-sessions-harness.mjs).
   Uso:  node scripts/test-backup-subfolder-then-parent.mjs   (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE CRASH BACKUP: THE SAME EDIT UNDER THE SUBFOLDER AND UNDER THE PARENT
   Opening ds/10_a and then ds, the edit of a 10_a photo sits in two backup sources on purpose, so it comes
   back reopening either. After a crash, discarding it when opening ds (box unticked: "these changes will be
   discarded") removed ds's source only: opening 10_a in another session offered the edit again with the box
   already ticked. Now the entries know they are the same edit (`da`): decided in one place it leaves the other
   too. Two folders with the same names stay apart: the link is the batch.
   The REAL texts are run (see backup-sessions-harness.mjs).
   Usage:  node scripts/test-backup-subfolder-then-parent.mjs   (exits with code 1 if anything is off) */

import { creaSessioni, cartella, sciolte } from './backup-sessions-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const DISCO = ['ds/10_a/1.png', 'ds/10_a/2.png', 'ds/20_b/3.png'];
const UNO = 'ds/10_a/1.png';
const figlia = () => cartella('ds/10_a', DISCO), madre = () => cartella('ds', DISCO);
const firme = (s) => s.sorgenti().map(([f]) => f.split('|')[0]).sort();

// ITALIANO: 10_a, poi ds, NUOVO su 10_a/1.png, crollo.  ENGLISH: 10_a, then ds, NUOVO on 10_a/1.png, crash.
const crollata = async () => {
    const s = creaSessioni();
    await s.apri(figlia()); await s.apri(madre());
    s.tagga([UNO], 'NUOVO');
    dice('premessa: la modifica e\' sotto 10_a e sotto ds', ['10_a', 'ds'], firme(s));
    s.crollo();
    return s;
};

console.log('\n--- scartata aprendo la madre ---');
{
    const s = await crollata();
    dice('ds: una foto da recuperare, casella tolta', [[1], ''], [await s.apri(madre(), false), s.tag()[UNO]]);
    dice('...la copia e\' vuota', [], s.sorgenti());
    dice('...riaprendo 10_a adesso niente', [null], await s.apri(figlia()));
    s.crollo();
    dice('...e nemmeno in un\'altra sessione', [[null], ''], [await s.apri(figlia()), s.tag()[UNO]]);
}

console.log('\n--- scartata aprendo la sottocartella ---');
{
    const s = await crollata();
    await s.apri(figlia(), false);
    dice('la copia e\' vuota', [], s.sorgenti());
    dice('...e ds non la ripropone', [[null], ''], [await s.apri(madre()), s.tag()[UNO]]);
}
{
    const s = creaSessioni();
    await s.apri(figlia()); await s.apri(madre());
    s.tagga([UNO, 'ds/20_b/3.png'], 'NUOVO');
    s.crollo();
    await s.apri(figlia(), false);
    s.crollo();
    dice('la modifica di 20_b, mai decisa, resta sotto ds', [[1], '', 'NUOVO'], [await s.apri(madre()), s.tag()[UNO], s.tag()['ds/20_b/3.png']]);
}

console.log('\n--- recuperata ---');
{
    const s = await crollata();
    dice('aprendo ds torna', [[1], 'NUOVO'], [await s.apri(madre()), s.tag()[UNO]]);
    dice('...finche\' non si salva resta sotto tutte e due', ['10_a', 'ds'], firme(s));
    s.crollo();
    dice('...e un altro crollo si recupera anche dalla sola 10_a', [[1], 'NUOVO'], [await s.apri(figlia()), s.tag()[UNO]]);
    s.salvate();
    dice('dopo Salva non resta sotto nessuna', [], s.sorgenti());
}
{
    const s = await crollata();
    await s.apri(madre());
    s.salvate();
    dice('recuperata aprendo ds e salvata: la copia e\' vuota', [], s.sorgenti());
}
{
    // ITALIANO: recuperata due volte da ds, poi scartata: il legame resta quello della prima volta.
    // ENGLISH: recovered twice from ds, then discarded: the link stays the first one.
    const s = await crollata();
    await s.apri(madre());
    s.crollo();
    await s.apri(madre(), false);
    dice('recuperata, altro crollo, scartata: la copia e\' vuota', [], s.sorgenti());
}

console.log('\n--- tre livelli: 10_a, ds, e la cartella sopra ---');
{
    const TRE = DISCO.map(p => 'top/' + p), uno = 'top/' + UNO;
    const s = creaSessioni();
    await s.apri(cartella('top/ds/10_a', TRE)); await s.apri(cartella('top/ds', TRE)); await s.apri(cartella('top', [...TRE, 'top/4.png']));
    s.tagga([uno], 'NUOVO');
    s.crollo();
    await s.apri(cartella('top/ds', TRE), false);
    dice('scartata da quella di mezzo: la copia e\' vuota', [], s.sorgenti());
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const s = await crollata();
    dice('10_a aperta da sola propone ancora il recupero', [[1], 'NUOVO'], [await s.apri(figlia()), s.tag()[UNO]]);
}
{
    // ITALIANO: un'altra cartella 10_a, stessi nomi, stesso tag: impronta e chiavi uguali, ma un altro lotto.
    // ENGLISH: another 10_a folder, same names, same tag: equal fingerprint and keys, but another batch.
    const ALTRA = ['zz/10_a/1.png', 'zz/10_a/2.png'];
    const s = creaSessioni();
    await s.apri(cartella('zz/10_a', ALTRA)); s.tagga(['zz/10_a/1.png'], 'NUOVO');
    s.crollo();
    await s.apri(madre()); s.tagga([UNO], 'NUOVO');
    s.crollo();
    await s.apri(madre(), false);
    s.crollo();
    dice('scartando ds, la 10_a di un altro dataset resta da recuperare', [[1], 'NUOVO'], [await s.apri(cartella('zz/10_a', ALTRA)), s.tag()['zz/10_a/1.png']]);
}
{
    // ITALIANO: l'import di ds si ferma (progetto chiuso durante le miniature): niente esce dalla copia.
    // ENGLISH: ds's import stops (project closed during the thumbnails): nothing leaves the backup.
    const s = await crollata();
    await s.apriInterrotto(madre(), false);
    dice('premessa: nessuna foto e\' entrata', {}, s.tag());
    dice('import interrotto: la modifica resta sotto tutte e due', ['10_a', 'ds'], firme(s));
}
{
    // ITALIANO: le foto di 10_a sciolte, poi tutte gia' aperte con la cartella: la casella tolta scarta anche li'.
    // ENGLISH: 10_a's photos loose, then all already open with the folder: the unticked box discards there too.
    const s = await crollata();
    await s.apri(sciolte([UNO, 'ds/10_a/2.png', 'ds/20_b/3.png']));
    dice('foto sciolte gia\' aperte, poi ds con la casella tolta: niente torna', [[1], ''], [await s.apri(madre(), false), s.tag()[UNO]]);
    s.scrivi();
    dice('...e la copia e\' vuota', [], s.sorgenti());
}

process.exit(esito());

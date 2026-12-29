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

// ITALIANO: la modifica recuperata da una parte e poi cambiata: anche l'altra sorgente prende la versione nuova. Prima
//           restava la vecchia: dopo un altro crollo tornava quella senza avviso, e scartandola (con la sua data
//           vecchia nel riepilogo) spariva dalla copia anche la nuova, mai mostrata.
// ENGLISH: the edit recovered on one side and then changed: the other source takes the new version too. The old one
//          used to stay: after another crash it came back without a word, and discarding it (with its old date in the
//          summary) removed the new one from the backup too, never shown.
console.log('\n--- recuperata, cambiata ancora, secondo crollo ---');
for (const [nome, prima, poi] of [['ds e poi 10_a', madre, figlia], ['10_a e poi ds', figlia, madre]]) {
    const pronta = async () => {
        const s = await crollata();
        await s.apri(prima()); s.tagga([UNO], 'B', 'C');
        return s;
    };
    const s = await pronta();
    dice(`${nome}: le due sorgenti hanno la stessa versione`, [['10_a', 'NUOVO B C'], ['ds', 'NUOVO B C']], s.versioni());
    s.crollo();
    dice('...dall\'altra cartella torna la versione nuova', [[1], 'NUOVO B C'], [await s.apri(poi()), s.tag()[UNO]]);
    await s.apri(prima());
    dice('...anche aprendo poi la prima', 'NUOVO B C', s.tag()[UNO]);
    s.salvate();
    dice('...dopo Salva la copia e\' vuota', [], s.sorgenti());
    const senza = await pronta();
    senza.crollo();
    await senza.apri(poi(), false);
    dice('...scartata la versione nuova, non resta e non torna da nessuna parte', [[], [null], ''], [senza.sorgenti(), await senza.apri(prima()), senza.tag()[UNO]]);
}
{
    // ITALIANO: la data del riepilogo e' quella dell'ultima versione, non del primo crollo; se niente cambia resta la
    //           sua, e la scadenza dei 14 giorni non si allunga da sola.
    // ENGLISH: the summary's date is the last version's, not the first crash's; when nothing changes it keeps its own,
    //          and the 14-day expiry does not stretch by itself.
    const vero = Date.now, GIORNO = 24 * 60 * 60 * 1000, inizio = vero();
    const visto = (s, c) => JSON.parse(s.app.backup()).sources.filter(x => x.signature.startsWith(c + '|')).map(x => Math.round((x.visto - inizio) / GIORNO));
    try {
        Date.now = () => inizio;
        const s = await crollata();
        Date.now = () => inizio + 2 * GIORNO;
        await s.apri(figlia());
        dice('recuperata aprendo 10_a: la data di ds resta quella di prima', [0], visto(s, 'ds'));
        Date.now = () => inizio + 3 * GIORNO;
        s.tagga([UNO], 'B');
        dice('...cambiata: diventa quella della versione nuova', [3], visto(s, 'ds'));
        Date.now = () => inizio + 5 * GIORNO;
        s.scrivi();
        dice('...una scrittura che non la cambia non la rinnova', [3], visto(s, 'ds'));
    } finally { Date.now = vero; }
}

// ITALIANO: la X («modifiche non salvate che andranno perse») su una foto recuperata: la voce restava sotto l'altra
//           cartella e la modifica buttata via tornava. Senza il crollo in mezzo la copia era gia' vuota.
// ENGLISH: the X ("unsaved changes that will be lost") on a recovered photo: the entry stayed under the other folder
//          and the edit thrown away came back. Without the crash in between the backup was already empty.
console.log('\n--- recuperata e poi chiusa con la X ---');
for (const [nome, prima, poi] of [['ds e poi 10_a', madre, figlia], ['10_a e poi ds', figlia, madre]]) {
    const s = await crollata();
    await s.apri(prima()); s.chiudi(UNO);
    dice(`${nome}: dopo la X la copia e' vuota`, [], s.sorgenti());
    s.crollo();
    dice('...e in un\'altra sessione non torna niente', [[null], ''], [await s.apri(poi()), s.tag()[UNO]]);
}
{
    const DUE = 'ds/10_a/2.png', s = creaSessioni();
    await s.apri(figlia()); await s.apri(madre()); s.tagga([UNO, DUE], 'NUOVO');
    s.crollo();
    await s.apri(madre()); s.chiudi(UNO);
    dice('due recuperate, una chiusa: l\'altra resta sotto tutte e due le cartelle', [['10_a', 'NUOVO'], ['ds', 'NUOVO']], s.versioni());
    s.riporta(UNO);
    s.crollo();
    dice('...e riportata con Ctrl+Z si recupera dalla cartella in cui era aperta', [[2], 'NUOVO', 'NUOVO'], [await s.apri(madre()), s.tag()[UNO], s.tag()[DUE]]);
}

process.exit(esito());

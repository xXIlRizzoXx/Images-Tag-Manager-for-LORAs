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

// ITALIANO: scelte che si sovrappongono solo in parte: il lotto e' 1-2-3 (o 1-2-3-4), ma si cercava l'impronta delle
//           sole foto della seconda scelta. Niente annuncio, modifiche perse e copia cancellata.
// ENGLISH: choices that overlap only in part: the batch is 1-2-3 (or 1-2-3-4), but the fingerprint of the second
//          choice's photos alone was looked for. No announcement, edits lost and backup erased.
console.log('\n--- la seconda scelta non contiene tutte le foto gia\' aperte ---');
const nomi = (...n) => n.map(x => `F/${x}.png`);
const tagDi = (s, ...n) => nomi(...n).map(p => s.tag()[p]);
for (const [prima, dopo] of [[[1, 2], [2, 3]], [[1, 2], [1, 3]], [[2, 3], [1, 2]], [[1, 2, 3], [3, 4]]]) {
    const tutti = [...new Set([...prima, ...dopo])].sort(), toccate = [tutti[0], tutti.at(-1)];
    const crollata = async () => {
        const s = creaSessioni();
        await s.apri(sciolte(nomi(...prima))); await s.apri(sciolte(nomi(...dopo)));
        s.tagga(nomi(...toccate), 'smile');
        s.crollo();
        await s.apri(sciolte(nomi(...prima)));
        return s;
    };
    const s = await crollata();
    dice(`${prima.join('-')} e poi ${dopo.join('-')}: il riepilogo si riapre con due foto da recuperare`, [null, 2], await s.apri(sciolte(nomi(...dopo))));
    dice('...le modifiche tornano su tutte e due e restano nella copia', [['smile', 'smile'], 2], [tagDi(s, ...toccate), inCopia(s)]);
    const senza = await crollata();
    await senza.apri(sciolte(nomi(...dopo)), false);
    dice('...con la casella tolta non torna niente e la copia esce', [['', ''], 0], [tagDi(senza, ...toccate), inCopia(senza)]);
}
for (const [insieme, prima, dopo] of [[[2, 3], [1, 2], [2, 3]], [[1, 2, 3], [1, 9], [1, 2, 3]]]) {
    // ITALIANO: la copia ha le sole foto della seconda scelta: si trova ancora con la loro impronta.
    // ENGLISH: the backup holds the second choice's photos only: it is still found with their fingerprint.
    const s = creaSessioni();
    await s.apri(sciolte(nomi(...insieme))); s.tagga(nomi(2, 3), 'red');
    s.crollo();
    await s.apri(sciolte(nomi(...prima)));
    dice(`copia di ${insieme.join('-')}, poi ${prima.join('-')} e ${dopo.join('-')}: annunciate e tornate`, [[2], ['red', 'red']], [await s.apri(sciolte(nomi(...dopo))), tagDi(s, 2, 3)]);
}

// ITALIANO: dopo il crollo si aprono 1-2-3 insieme, poi proprio le 1 e 3 di prima: sono tutte gia' aperte, nello
//           stesso lotto. Il riepilogo annunciava 2 foto, «Importa» diceva solo «gia' aperte», e cosi' ogni volta.
// ENGLISH: after the crash 1-2-3 are opened together, then exactly the earlier 1 and 3: all already open, in the same
//          batch. The summary announced 2 photos, "Import" only said "already open", and so every time.
console.log('\n--- le foto della copia sono tutte gia\' aperte, in un lotto solo ---');
{
    const riaperte = async () => {
        const s = creaSessioni();
        await s.apri(sciolte(nomi(1, 3))); s.tagga(nomi(1, 3), 'smile');
        s.crollo();
        dice('premessa: 1-2-3 insieme, nessuna proposta', [null], await s.apri(sciolte(nomi(1, 2, 3))));
        return s;
    };
    const s = await riaperte();
    dice('riaperte 1 e 3: annunciate e tornate, la 2 resta com\'era', [[2], ['smile', '', 'smile']], [await s.apri(sciolte(nomi(1, 3))), tagDi(s, 1, 2, 3)]);
    dice('...e la volta dopo non si annunciano piu\'', [null], await s.apri(sciolte(nomi(1, 3))));
    const senza = await riaperte();
    await senza.apri(sciolte(nomi(1, 3)), false);
    dice('casella tolta: niente torna, la copia esce e non si riannuncia', [['', '', ''], 0, [null]], [tagDi(senza, 1, 2, 3), inCopia(senza), await senza.apri(sciolte(nomi(1, 3)))]);
    const mia = await riaperte();
    mia.tagga(nomi(1), 'mia');
    dice('una foto gia\' ritoccata a mano non si tocca, l\'altra torna', [[2, 1], ['mia', '', 'smile']], [await mia.apri(sciolte(nomi(1, 3))), tagDi(mia, 1, 2, 3)]);
}

// ITALIANO: la sorgente trovata con l'impronta della sola scelta (2-3), ma le foto entrano nel lotto 1-2-3, che ne ha
//           un'altra: quella vecchia restava nella copia. Le modifiche scartate tornavano in un'altra sessione,
//           e dopo «Salva» se ne annunciavano ancora due che non c'erano piu'.
// ENGLISH: the source is found with the fingerprint of the choice alone (2-3), but the photos join batch 1-2-3, which
//          has another one: the old one stayed in the backup. The discarded edits came back in another session,
//          and after "Save" two that were no longer there were still announced.
console.log('\n--- sorgente trovata con un\'altra impronta: decisa una volta, esce dalla copia ---');
for (const [insieme, toccate, prima, dopo] of [[[2, 3], [2, 3], [1, 2], [2, 3]], [[3, 4], [3, 4], [1, 2], [1, 2, 3, 4]]]) {
    const caso = `copia di ${insieme.join('-')}, poi ${prima.join('-')} e ${dopo.join('-')}`;
    const vuote = toccate.map(() => ''), rosse = toccate.map(() => 'red');
    const pronta = async () => {
        const s = creaSessioni();
        await s.apri(sciolte(nomi(...insieme))); s.tagga(nomi(...toccate), 'red');
        s.crollo();
        await s.apri(sciolte(nomi(...prima)));
        return s;
    };
    const senza = await pronta();
    await senza.apri(sciolte(nomi(...dopo)), false);
    dice(`${caso}, casella tolta: niente torna e la copia e' vuota`, [vuote, []], [tagDi(senza, ...toccate), senza.sorgenti()]);
    dice('...riaprendo le stesse foto adesso non si annuncia niente', [null], await senza.apri(sciolte(nomi(...insieme))));
    senza.crollo();
    dice('...e nemmeno in un\'altra sessione', [[null], vuote], [await senza.apri(sciolte(nomi(...insieme))), tagDi(senza, ...toccate)]);

    const con = await pronta();
    await con.apri(sciolte(nomi(...dopo)));
    dice('recuperate: nella copia una volta sola, sotto il lotto nuovo', [rosse, 1, 2], [tagDi(con, ...toccate), con.sorgenti().length, inCopia(con)]);
    con.crollo();
    await con.apri(sciolte(nomi(...prima))); await con.apri(sciolte(nomi(...dopo)));
    dice('...un altro crollo prima di Salva non le perde', rosse, tagDi(con, ...toccate));
    con.salvate();
    dice('...dopo Salva la copia e\' vuota', [], con.sorgenti());
    con.crollo();
    dice('...e in un\'altra sessione non si annuncia niente', [null], await con.apri(sciolte(nomi(...insieme))));
}
{
    // ITALIANO: l'import non arriva in fondo (progetto chiuso durante le miniature): la copia non si tocca.
    // ENGLISH: the import does not get to the end (project closed during the thumbnails): the backup is not touched.
    const s = creaSessioni();
    await s.apri(sciolte(nomi(2, 3))); s.tagga(nomi(2, 3), 'red');
    s.crollo();
    await s.apri(sciolte(nomi(1, 2)));
    await s.apriInterrotto(sciolte(nomi(2, 3)), false);
    dice('premessa: la 3 non e\' entrata', ['F/1.png', 'F/2.png'], Object.keys(s.tag()));
    dice('import interrotto con la casella tolta: la copia di 2-3 resta', [['|2|2.png|3.png', ['E:/F/2.png', 'E:/F/3.png']]],
        s.sorgenti().map(([f, k]) => [f, k.map(x => x.split('\\').join('/'))]));
}
{
    // ITALIANO: 1-2-3-5 ha la stessa impronta di 1-2-4-5 (numero, prima e ultima): la voce della 4, che questa
    //           scelta non ha, non e' stata decisa e resta nella copia.
    // ENGLISH: 1-2-3-5 has the same fingerprint as 1-2-4-5 (count, first and last): the entry of 4, which this choice
    //          does not have, was not decided and stays in the backup.
    const s = creaSessioni();
    await s.apri(sciolte(nomi(1, 2, 4, 5))); s.tagga(nomi(1, 4), 'red');
    s.crollo();
    await s.apri(sciolte(nomi(1, 9)));
    await s.apri(sciolte(nomi(1, 2, 3, 5)));
    dice('una modifica di una foto non aperta resta nella copia', ['red', true], [tagDi(s, 1)[0], s.sorgenti().some(([, k]) => k.some(x => x.endsWith('4.png')))]);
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

// ITALIANO: una foto gia' aperta che NON riprende la sua voce (nel cestino del programma, o ritoccata) non e' stata ne'
//           recuperata ne' scartata: la sua voce resta nella copia. Prima usciva con la sorgente intera, senza dirlo.
// ENGLISH: a photo already open that does NOT take its entry back (in the program's trash, or retouched) was neither
//          recovered nor discarded: its entry stays in the backup. It used to leave with the whole source, silently.
console.log('\n--- una foto nel cestino o ritoccata non decide la sua voce ---');
const conUnaSaltata = async (toccate, cosa, ultima = [2, 3]) => {
    const s = creaSessioni();
    await s.apri(sciolte(nomi(2, 3))); s.tagga(nomi(...toccate), 'red');
    s.crollo();
    await s.apri(sciolte(nomi(1, 2)));
    cosa(s);
    return [s, await s.apri(sciolte(nomi(...ultima)))];
};
const vecchia = (s) => s.sorgenti().filter(([f]) => f === '|2|2.png|3.png').flatMap(([, k]) => k.map(x => x.slice(-5)));
{
    const [s, annunci] = await conUnaSaltata([2], x => x.cestina('F/2.png'));
    dice('modifica sulla 2, che e\' nel cestino: niente da annunciare', [null], annunci);
    dice('...la voce della 2 resta nella copia', ['2.png'], vecchia(s));
    s.cestina('F/2.png', false); s.crollo();
    dice('...e in un\'altra sessione torna', [[1], ['red', '']], [await s.apri(sciolte(nomi(2, 3))), tagDi(s, 2, 3)]);
}
{
    const [s, annunci] = await conUnaSaltata([2, 3], x => x.cestina('F/2.png'));
    dice('modifiche su 2 e 3, la 2 nel cestino: torna solo la 3', [[1], ['', 'red']], [annunci, tagDi(s, 2, 3)]);
    // ITALIANO: la voce della 2, in sospeso, sta anche sotto il lotto nuovo (voceSospesa in tagBackup.ts).
    // ENGLISH: 2's entry, pending, sits under the new batch too (voceSospesa in tagBackup.ts).
    dice('...della sorgente vecchia resta solo la voce della 2, la 3 e\' sotto il lotto nuovo', [['2.png'], 3], [vecchia(s), inCopia(s)]);
    s.salvate();
    dice('...e dopo Salva resta solo quella della 2', ['2.png'], [...new Set(s.sorgenti().flatMap(([, k]) => k.map(x => x.slice(-5))))]);
}
{
    const [s] = await conUnaSaltata([2, 3], x => x.tagga(['F/2.png'], 'mia'));
    dice('la 2 ritoccata a mano: resta com\'e\', e la sua voce vecchia non sparisce', [['mia', 'red'], ['2.png']], [tagDi(s, 2, 3), vecchia(s)]);
}
{
    // ITALIANO: la 2 nel cestino, la 3 recuperata: la 3 resta anche sotto la cartella intera (F), mai riaperta.
    // ENGLISH: 2 in the trash, 3 recovered: 3 stays under the whole folder (F) too, never reopened.
    const DISCO = nomi(2, 3, 4), s = creaSessioni();
    await s.apri(sciolte(nomi(2, 3))); await s.apri(cartella('F', DISCO)); s.tagga(nomi(2, 3), 'red');
    s.crollo();
    await s.apri(sciolte(nomi(1, 2))); s.cestina('F/2.png'); await s.apri(sciolte(nomi(2, 3)));
    s.crollo();
    dice('un altro crollo: dalla cartella intera tornano tutte e due', [[2], ['red', 'red']], [await s.apri(cartella('F', DISCO)), tagDi(s, 2, 3)]);
}
{
    // ITALIANO: la 2 e' gia' stata recuperata in questa sessione (dalla cartella F): la sua voce e' decisa.
    // ENGLISH: 2 was already recovered in this session (from folder F): its entry is decided.
    const s = creaSessioni(), DISCO = nomi(2, 3);
    await s.apri(cartella('F', DISCO)); await s.apri(sciolte(nomi(2, 3, 4))); s.tagga(nomi(2), 'red');
    s.crollo();
    await s.apri(cartella('F', DISCO));
    dice('premessa: la 2 e\' tornata', ['red', ''], tagDi(s, 2, 3));
    await s.apri(sciolte(nomi(2, 3, 4)));
    s.salvate();
    dice('gia\' recuperata, poi salvata: la copia e\' vuota', [], s.sorgenti());
}

// ITALIANO: 1-3-4 e 1-2-4 hanno la stessa impronta (numero, prima e ultima): dopo un crollo di 1-3-4, aprire 1-2-4
//           toglieva dalla copia tutta la sorgente vecchia, anche la voce della 3, che non e' aperta e nessuno ha
//           deciso. Ora escono solo le voci delle foto aperte; con due sorgenti di quella impronta (la vecchia e
//           quella di 1-2-4, dopo un altro crollo) tornano le voci di tutte e due.
// ENGLISH: 1-3-4 and 1-2-4 share the fingerprint (count, first and last): after a crash of 1-3-4, opening 1-2-4 removed
//          the whole old source from the backup, the entry of 3 too, which is not open and nobody decided. Now only the
//          entries of the open photos leave; with two sources of that fingerprint (the old one and that of 1-2-4, after
//          another crash) the entries of both come back.
console.log('\n--- un\'altra scelta con la stessa impronta: la voce di una foto non aperta resta ---');
const chiaviInCopia = (s) => s.sorgenti().flatMap(([, k]) => k.map(x => x.slice(-5))).sort();
const stessaImpronta = async (toccate, recupera = true) => {
    const s = creaSessioni();
    await s.apri(sciolte(nomi(1, 3, 4))); s.tagga(nomi(...toccate), 'red');
    s.crollo();
    return [s, await s.apri(sciolte(nomi(1, 2, 4)), recupera)];
};
{
    const [s, annunci] = await stessaImpronta([3]);
    dice('modifica sulla 3, aperte 1-2-4: niente da annunciare, la voce resta', [[null], ['3.png']], [annunci, chiaviInCopia(s)]);
    s.tagga(nomi(2), 'blue'); s.scrivi();
    dice('...anche dopo altre scritture', ['2.png', '3.png'], chiaviInCopia(s));
    dice('...e riaprendo 1-3-4 nella stessa sessione torna', [[1], ['', 'blue', 'red', '']], [await s.apri(sciolte(nomi(1, 3, 4))), tagDi(s, 1, 2, 3, 4)]);
    s.salvate();
    dice('...dopo Salva la copia e\' vuota', [], s.sorgenti());
}
{
    const [s] = await stessaImpronta([3]);
    s.crollo();
    dice('un altro crollo, 1-3-4: la modifica torna', [[1], ['', 'red', '']], [await s.apri(sciolte(nomi(1, 3, 4))), tagDi(s, 1, 3, 4)]);
}
{
    const [s] = await stessaImpronta([3]);
    s.tagga(nomi(1), 'blue');
    dice('modificata anche la 1 di 1-2-4: 1-3-4 annuncia la sola 3, la 1 e\' di questa sessione', [[1], ['blue', 'red', '']], [await s.apri(sciolte(nomi(1, 3, 4))), tagDi(s, 1, 3, 4)]);
}
for (const recupera of [true, false]) {
    const [s] = await stessaImpronta([3]);
    s.tagga(nomi(1), 'blue'); s.crollo();
    dice(`...con un altro crollo prima: annunciate tutte e due (casella ${recupera ? 'messa' : 'tolta'})`, [[2], recupera ? ['blue', 'red', ''] : ['', '', '']],
        [await s.apri(sciolte(nomi(1, 3, 4)), recupera), tagDi(s, 1, 3, 4)]);
    dice('...e nella copia ognuna una volta sola, o nessuna', recupera ? ['1.png', '3.png'] : [], chiaviInCopia(s));
    s.salvate(); s.crollo();
    dice('...decise: dopo Salva e un\'altra sessione non si annuncia niente', [null], await s.apri(sciolte(nomi(1, 3, 4))));
}
for (const recupera of [true, false]) {
    // ITALIANO: le tre foto sono gia' tutte aperte (insieme alla 2), poi si riapre 1-3-4.
    // ENGLISH: the three photos are all already open (together with 2), then 1-3-4 is reopened.
    const [s] = await stessaImpronta([3]);
    s.tagga(nomi(1), 'blue'); s.crollo();
    await s.apri(sciolte(nomi(1, 2, 3, 4)));
    dice(`gia' tutte aperte (casella ${recupera ? 'messa' : 'tolta'}): annunciate tutte e due`, [[2], recupera ? ['blue', 'red', ''] : ['', '', '']], [await s.apri(sciolte(nomi(1, 3, 4)), recupera), tagDi(s, 1, 3, 4)]);
    dice('...e la volta dopo non si annunciano piu\'', [null], await s.apri(sciolte(nomi(1, 3, 4))));
}
{
    const [s, annunci] = await stessaImpronta([1, 3]);
    dice('modifiche su 1 e 3, aperte 1-2-4: torna la 1, la voce della 3 resta', [[1], ['red', '', ''], ['1.png', '3.png']], [annunci, tagDi(s, 1, 2, 4), chiaviInCopia(s)]);
    s.salvate();
    dice('...dopo Salva resta solo quella della 3', ['3.png'], chiaviInCopia(s));
}
{
    const [s, annunci] = await stessaImpronta([1, 3], false);
    dice('casella tolta: esce la 1, che era stata annunciata, e la 3 resta', [[1], ['', '', ''], ['3.png']], [annunci, tagDi(s, 1, 2, 4), chiaviInCopia(s)]);
    s.crollo();
    dice('...e in un\'altra sessione 1-3-4 annuncia la sola 3', [[1], ['', 'red', '']], [await s.apri(sciolte(nomi(1, 3, 4))), tagDi(s, 1, 3, 4)]);
}
{
    // ITALIANO: la 1, recuperata e poi chiusa con la X, e' decisa: non torna. La 3 si'.
    // ENGLISH: 1, recovered and then closed with the X, is decided: it does not come back. 3 does.
    const [s] = await stessaImpronta([1, 3]);
    s.chiudi('F/1.png'); s.crollo();
    dice('la 1 chiusa con la X non torna, la 3 si\'', [[1], ['', 'red', '']], [await s.apri(sciolte(nomi(1, 3, 4))), tagDi(s, 1, 3, 4)]);
}
{
    // ITALIANO: gli stessi nomi da un'altra cartella (G) non c'entrano con la copia di F.
    // ENGLISH: the same names from another folder (G) have nothing to do with F's backup.
    const [s] = await stessaImpronta([3]);
    dice('1-3-4 di un\'altra cartella: niente da annunciare, la voce della 3 resta', [[null], ['3.png']], [await s.apri(sciolte(['G/1.png', 'G/3.png', 'G/4.png'])), chiaviInCopia(s)]);
}

// ITALIANO: come sopra, ma le foto della scelta sono TUTTE gia' aperte: li' usciva la sorgente intera, anche la voce di
//           una foto che questa scelta non ha e che il riepilogo non aveva annunciato.
// ENGLISH: as above, but the choice's photos are ALL already open: there the whole source left, the entry of a photo
//          this choice does not have and the summary had not announced too.
console.log('\n--- tutte gia\' aperte: la voce di una foto fuori dalla scelta resta ---');
for (const recupera of [true, false]) {
    const caso = `casella ${recupera ? 'messa' : 'tolta'}`;
    const s = creaSessioni();
    await s.apri(sciolte(nomi(1, 3, 4))); s.tagga(nomi(1, 3), 'red');
    s.crollo();
    await s.apri(sciolte(nomi(1, 2, 4, 5)));
    dice(`modifiche su 1 e 3, aperte 1-2-4-5 e poi 1-2-4, ${caso}: annunciata la sola 1`, [[1], [recupera ? 'red' : '', '', '']], [await s.apri(sciolte(nomi(1, 2, 4)), recupera), tagDi(s, 1, 2, 4)]);
    dice('...la voce della 3 resta nella copia', recupera ? ['1.png', '3.png'] : ['3.png'], chiaviInCopia(s));
    dice('...e 1-2-4 non si annuncia piu\'', [null], await s.apri(sciolte(nomi(1, 2, 4))));
    s.salvate();
    dice('...dopo Salva resta solo quella della 3', ['3.png'], chiaviInCopia(s));
    s.crollo();
    dice('...e in un\'altra sessione 1-3-4 la annuncia e torna', [[1], ['', 'red', '']], [await s.apri(sciolte(nomi(1, 3, 4))), tagDi(s, 1, 3, 4)]);
}
for (const recupera of [true, false]) {
    // ITALIANO: due sorgenti con la stessa impronta (3 in una, 1 e 2 nell'altra).
    // ENGLISH: two sources with the same fingerprint (3 in one, 1 and 2 in the other).
    const [s] = await stessaImpronta([3]);
    s.tagga(nomi(1, 2), 'blue'); s.crollo();
    await s.apri(sciolte(nomi(1, 2, 3, 4)));
    dice(`due crolli, aperte 1-2-3-4 e poi 1-3-4 (casella ${recupera ? 'messa' : 'tolta'}): annunciate 1 e 3`, [[2], recupera ? ['blue', '', 'red', ''] : ['', '', '', '']], [await s.apri(sciolte(nomi(1, 3, 4)), recupera), tagDi(s, 1, 2, 3, 4)]);
    dice('...la voce della 2 resta', recupera ? ['1.png', '2.png', '3.png'] : ['2.png'], chiaviInCopia(s));
    dice('...e riaprendo 1-2-4 torna', [[1], 'blue'], [await s.apri(sciolte(nomi(1, 2, 4))), tagDi(s, 2)[0]]);
    s.salvate();
    dice('...dopo Salva la copia e\' vuota', [], s.sorgenti());
}
for (const recupera of [true, false]) {
    // ITALIANO: la 4 e' della scelta ma ancora in arrivo da un altro import: con la casella tolta la sua voce esce, con
    //           la casella messa resta, come prima. Quella della 3, fuori dalla scelta, resta sempre.
    // ENGLISH: 4 belongs to the choice but is still on its way in from another import: unticked its entry leaves, ticked
    //          it stays, as before. That of 3, outside the choice, always stays.
    const s = creaSessioni();
    await s.apri(sciolte(nomi(1, 3, 4))); s.tagga(nomi(1, 3, 4), 'red');
    s.crollo();
    await s.apri(sciolte(nomi(1, 2)));
    const quattro = sciolte(nomi(4)).imgFiles[0];
    s.app.refs.importInCorsoRef.current = [{ progetto: 0, foto: [{ percorso: quattro.percorso, nome: '4.png', cartella: null, lotto: '', cartellaImport: '' }] }];
    const annunci = await s.apri(sciolte(nomi(1, 2, 4)), recupera);
    s.app.refs.importInCorsoRef.current = [];
    dice(`la 4 ancora in arrivo, casella ${recupera ? 'messa' : 'tolta'}`, [recupera ? 'red' : '', recupera ? ['1.png', '3.png', '4.png'] : ['3.png']], [tagDi(s, 1)[0], chiaviInCopia(s)]);
    dice('premessa: l\'ultimo riepilogo annunciava qualcosa', true, annunci.at(-1) > 0);
}
{
    // ITALIANO: «Carica cartella» non cambia: la chiave e' relativa e non dice di quale cartella e', la sorgente esce intera.
    // ENGLISH: "Load folder" does not change: the key is relative and does not tell which folder it is of, the source leaves whole.
    const s = creaSessioni();
    await s.apri(cartella('F', nomi(1, 3, 4))); s.tagga(nomi(1, 3), 'red');
    s.crollo();
    await s.apri(sciolte(nomi(1, 2, 4)));
    dice('una cartella con la stessa impronta: annunciata la 1, la copia vecchia esce intera', [[1], false], [await s.apri(cartella('F', nomi(1, 2, 4))), chiaviInCopia(s).includes('3.png')]);
}

// ITALIANO: una foto del lotto chiusa con la X conta ancora nella sua impronta (il file e' sul disco), ma «Importa»
//           cercava la copia senza contarla: niente annuncio, e alla scrittura dopo le voci delle foto aperte sparivano.
// ENGLISH: a photo of the batch closed with the X still counts in its fingerprint (the file is on disk), but "Import"
//          looked for the backup without counting it: no announcement, and at the next write the open photos' entries vanished.
console.log('\n--- una foto del lotto chiusa con la X ---');
const conLaX = async (toccate, recupera = true, cosa = (s) => s.chiudi('F/2.png')) => {
    const s = creaSessioni();
    await s.apri(sciolte(nomi(1, 2, 3))); s.tagga(nomi(...toccate), 'red');
    s.crollo();
    dice('premessa: 1-2, niente da annunciare', [null], await s.apri(sciolte(nomi(1, 2))));
    await cosa(s);
    return [s, await s.apri(sciolte(nomi(1, 3)), recupera)];
};
for (const [toccate, tornate] of [[[1], ['red', '']], [[3], ['', 'red']], [[1, 3], ['red', 'red']]]) {
    const [s, annunci] = await conLaX(toccate);
    dice(`modifiche su ${toccate.join(' e ')}, X sulla 2, poi 1-3: annunciate e tornate`, [[null, toccate.length], tornate], [annunci, tagDi(s, 1, 3)]);
    dice('...e restano nella copia', toccate.map(n => `${n}.png`), chiaviInCopia(s));
    s.crollo();
    dice('...anche per un altro crollo', [toccate.length], await s.apri(sciolte(nomi(1, 2, 3))));
    s.salvate();
    dice('...dopo Salva la copia e\' vuota', [], s.sorgenti());
}
{
    const [s, annunci] = await conLaX([1], false);
    dice('casella tolta: annunciata, non torna e la copia si svuota', [[null, 1], ['', ''], []], [annunci, tagDi(s, 1, 3), s.sorgenti()]);
}
{
    const [s, annunci] = await conLaX([1, 2]);
    dice('anche la 2 chiusa aveva una modifica: si annuncia la sola 1, e torna', [[null, 1], ['red', '']], [annunci, tagDi(s, 1, 3)]);
}
{
    // ITALIANO: chiusa, ripresa riaprendola e chiusa di nuovo: due voci fra le chiuse, una foto sola.
    // ENGLISH: closed, taken back by reopening it and closed again: two closed entries, a single photo.
    const [s, annunci] = await conLaX([1], true, async (x) => { x.chiudi('F/2.png'); await x.apri(sciolte(nomi(1, 2))); x.chiudi('F/2.png'); });
    dice('chiusa due volte: conta una volta sola', [[null, 1], 'red', 2], [annunci, tagDi(s, 1)[0], s.chiuse.size]);
}
{
    const [s, annunci] = await conLaX([1], true, (x) => { x.chiudi('F/2.png'); x.riporta('F/2.png'); });
    dice('chiusa e riportata con Ctrl+Z: come senza la X', [[null, 1], 'red'], [annunci, tagDi(s, 1)[0]]);
}
{
    const s = creaSessioni();
    await s.apri(sciolte(nomi(1, 2, 3))); s.tagga(nomi(1), 'red');
    s.crollo();
    await s.apri(sciolte(nomi(1, 2))); s.chiudi('F/2.png');
    dice('la chiusa e\' di nuovo nella scelta (1-2-3): si conta una volta', [[1], 'red'], [await s.apri(sciolte(nomi(1, 2, 3))), tagDi(s, 1)[0]]);
}
{
    // ITALIANO: la copia ha 1-3-4-5, senza la 2: con la 2 contata non si trova, ma senza si', come prima.
    // ENGLISH: the backup has 1-3-4-5, without 2: counting 2 it is not found, without it it is, as before.
    const s = creaSessioni();
    await s.apri(sciolte(nomi(1, 3, 4, 5))); s.tagga(nomi(1, 3), 'red');
    s.crollo();
    await s.apri(sciolte(nomi(1, 2, 5))); s.chiudi('F/2.png');
    dice('la foto chiusa non era nella copia: si trova ancora', [[null, 2], ['red', 'red']], [await s.apri(sciolte(nomi(1, 3, 4))), tagDi(s, 1, 3)]);
}
{
    // ITALIANO: la stessa modifica sta anche sotto la cartella F: con la casella tolta la voce della 2 chiusa, mai
    //           annunciata, non si scarta da li'.
    // ENGLISH: the same edit sits under folder F too: unticked, the entry of the closed 2, never announced, is not
    //          discarded from there.
    const DISCO = nomi(1, 2, 3, 4), s = creaSessioni();
    await s.apri(sciolte(nomi(1, 2, 3))); await s.apri(cartella('F', DISCO)); s.tagga(nomi(1, 2), 'red');
    s.crollo();
    await s.apri(sciolte(nomi(1, 2))); s.chiudi('F/2.png');
    dice('casella tolta con la 2 chiusa: scartata la sola 1', [[null, 1], ['', '']], [await s.apri(sciolte(nomi(1, 3)), false), tagDi(s, 1, 3)]);
    s.crollo();
    dice('...dalla cartella intera la 2 torna ancora', [[1], ['', 'red', '']], [await s.apri(cartella('F', DISCO)), tagDi(s, 1, 2, 3)]);
}

process.exit(esito());

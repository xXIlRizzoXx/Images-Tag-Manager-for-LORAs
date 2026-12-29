/* ITALIANO: PROVA DELLA SECONDA FINESTRA «ELIMINA PER SEMPRE» QUANDO CE N'E' GIA' UN'ALTRA
   Dove il Cestino di Windows non c'e' (chiavetta, cartella di rete) lo svuotamento, finito, apre la seconda
   finestra. Se intanto l'utente ne aveva aperta un'altra (Reset, Chiudi progetto, la X su una foto), quella
   spariva senza risposta e al suo posto, con il tasto rosso nella stessa zona, c'era «Elimina per sempre»:
   una cancellazione definitiva mai letta. Sotto la finestra a tre scelte nasceva nascosta, e dopo «Chiudi
   senza salvare» restava a schermo sul progetto chiuso. Ora non copre niente: le foto restano nel cestino
   del programma e un avviso lo dice; «Chiudi senza salvare» chiude una conferma rimasta sotto.
   Si eseguono i testi VERI presi da src/App.tsx (vedi trash-harness.mjs).
   Uso:  node scripts/test-delete-forever-over-dialog.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE SECOND "DELETE FOR GOOD" DIALOG WHEN ANOTHER ONE IS ALREADY OPEN
   Where there is no Windows Recycle Bin (USB stick, network folder) the emptying, once done, opens the second
   dialog. If the user had meanwhile opened another one (Reset, Close project, the X on a photo), that one
   vanished unanswered and in its place, with the red button in the same spot, there was "Delete for good": a
   permanent delete never read. Under the three-choice dialog it was born hidden, and after "Close without
   saving" it stayed on screen over the closed project. Now it covers nothing: the photos stay in the app's
   trash and a notice says so; "Close without saving" closes a confirmation left underneath.
   The REAL code taken from src/App.tsx is run (see trash-harness.mjs).
   Usage:  node scripts/test-delete-forever-over-dialog.mjs      (exits with code 1 if anything is off) */

import { creaApp, apiFinta, foto, cartellaFinta, percorsoImg, t } from './trash-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const parziale = (done, failed) => [t.deletePartial.replace('{done}', String(done)).replace('{failed}', String(failed)), 'error'];
const aSchermo = (app) => (app.stato.confirmDialog.isOpen ? app.stato.confirmDialog.title : null);

// ITALIANO: A su una chiavetta (niente Cestino di Windows), C normale, B in galleria. `durante` = quello che
//           l'utente fa mentre A si prova a spostare; `lavora` avvia il lavoro del cestino.
// ENGLISH: A on a USB stick (no Windows Recycle Bin), C normal, B in the gallery. `durante` = what the user does
//          while A is being tried; `lavora` starts the trash job.
const prova = async (durante, lavora = (app) => app.render().handleEmptyTrash(), conApi = true) => {
    const cartella = cartellaFinta();
    let app = null, fatto = false;
    const api = apiFinta({
        esitoDi: (p) => (p === percorsoImg('A') ? 'rifiutato' : 'ok'),
        prima: async () => { if (!fatto) { fatto = true; await durante(app); await app.attendi(2); } },
    });
    const elenco = [foto('A', { cartella }), ...(conApi ? [foto('C')] : []), foto('B', { cestinata: false, cartella })];
    app = creaApp(elenco, conApi ? { api } : {});
    await lavora(app);
    await app.attendi(10);
    return { app, cartella };
};
const nulla = async () => { };
const suA = (app) => app.render().handleDeletePermanently('A');

console.log('\n--- l\'utente ha davanti la conferma di Reset quando il lavoro finisce ---');
for (const [nome, lavora, spostate] of [['Svuota cestino', undefined, 1], ['la X su una foto', suA, 0]]) {
    const { app, cartella } = await prova(async (a) => a.render().handleResetProject(), lavora);
    dice(`${nome}: a schermo resta la conferma di Reset`, t.confirmResetTitle, aSchermo(app));
    dice('...un avviso dice che A e\' ancora nel cestino del programma', [parziale(spostate, 1)], app.notifiche);
    dice('...e c\'e\' davvero', true, app.vista().includes('A(cestino)'));
    app.stato.confirmDialog.onConfirm();
    await app.attendi();
    dice('premendo il tasto rosso si fa Reset, nessun file e\' cancellato per sempre', [[], []], [cartella.rimossi, app.vista()]);
}
{
    const { app, cartella } = await prova(async (a) => a.render().handleResetProject());
    app.stato.confirmDialog.onCancel();
    await app.attendi();
    await app.render().handleEmptyTrash();
    await app.attendi();
    dice('Reset annullato, si svuota di nuovo: adesso «Elimina per sempre» compare', t.deleteForGood, aSchermo(app));
    await app.stato.confirmDialog.onConfirm();
    await app.attendi();
    dice('...e confermando A si cancella', ['A.png', 'A.txt'], cartella.rimossi);
}

console.log('\n--- la finestra a tre scelte di «Chiudi progetto» ---');
{
    const { app } = await prova(async (a) => a.treScelte());
    dice('aperta durante lo svuotamento: niente seconda finestra nascosta sotto', [null, true], [aSchermo(app), app.stato.saveCloseDialog.isOpen]);
    dice('...e l\'avviso lo dice', [parziale(1, 1)], app.notifiche);
}
{
    const { app } = await prova(nulla);
    dice('premessa: «Elimina per sempre» e\' a schermo', t.deleteForGood, aSchermo(app));
    app.treScelte();
    await app.attendi(2);
    app.render().handleDiscardAndClose();
    await app.attendi();
    dice('«Chiudi senza salvare»: la conferma rimasta sotto si chiude con il progetto', [null, false, []], [aSchermo(app), app.stato.saveCloseDialog.isOpen, app.vista()]);
    dice('...e l\'ultimo avviso e\' «Progetto chiuso»', [t.closeAllDone, 'success'], app.notifiche[app.notifiche.length - 1]);
}
{
    // ITALIANO: la domanda «Sovrascrivere?» (sopra) aspetta una risposta: non si spegne di nascosto.
    // ENGLISH: the "Overwrite?" question (sopra) waits for an answer: it is not switched off quietly.
    const { app } = await prova(nulla);
    app.stato.confirmDialog = app.refs.confirmDialogRef.current = { ...app.stato.confirmDialog, title: 'Sovrascrivere?', sopra: true };
    app.render().handleDiscardAndClose();
    await app.attendi();
    dice('una domanda «Sovrascrivere?» resta aperta', 'Sovrascrivere?', aSchermo(app));
}

console.log('\n--- quello che NON deve cambiare: la conferma del lavoro stesso non conta ---');
for (const [nome, conApi] of [['programma', true], ['anteprima nel browser', false]]) {
    // ITALIANO: come nella pagina: «Svuota cestino?» e la X si chiudono da sole al clic.
    // ENGLISH: as in the page: "Empty trash?" and the X's dialog close by themselves on click.
    const conConferma = (fai) => async (app) => {
        app.stato.confirmDialog = app.refs.confirmDialogRef.current = { isOpen: true, title: 'conferma', message: '', onConfirm() { }, onCancel() { } };
        await fai(app);
    };
    const s = await prova(nulla, conConferma((app) => app.render().handleEmptyTrash()), conApi);
    dice(`${nome}, Svuota cestino: «Elimina per sempre» compare`, [t.deleteForGood, []], [aSchermo(s.app), s.app.notifiche]);
}
{
    const { app } = await prova(nulla, suA);
    dice('la X su una foto: «Elimina per sempre» compare', [t.deleteForGood, []], [aSchermo(app), app.notifiche]);
}

process.exit(esito());

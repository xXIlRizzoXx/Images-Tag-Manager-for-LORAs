/* ITALIANO: PROVA DI "CHIUDI PROGETTO" E "RESET" MENTRE IL CESTINO LAVORA
   Con un cestino grande, "Svuota cestino" (un file alla volta nel Cestino di Windows) e "Annulla lo
   svuotamento" (PowerShell, qualche secondo) durano a lungo. Intanto si poteva chiudere la finestra
   del cestino con la sua X e premere "Chiudi progetto" o "Reset". Finito il lavoro, il suo
   risultato finiva nel progetto NUOVO: il tasto "Annulla lo svuotamento" compariva li' e ci
   infilava le foto di quello chiuso, e l'annullamento metteva le foto ripescate nel suo cestino,
   con le anteprime gia' liberate (immagini rotte). La regola: un lavoro del cestino appartiene al
   progetto in cui e' partito; se nel frattempo il progetto e' stato chiuso o azzerato, alla fine
   non tocca niente del progetto di adesso (i file restano dove li ha messi: nel Cestino di Windows,
   o di nuovo nella loro cartella).
   Si eseguono i testi VERI presi da src/App.tsx (vedi trash-harness.mjs).
   Uso:  node scripts/test-close-project-during-trash.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF "CLOSE PROJECT" AND "RESET" WHILE THE TRASH IS WORKING
   With a large trash, "Empty trash" (one file at a time to the Windows Recycle Bin) and "Undo the
   emptying" (PowerShell, a few seconds) take long. Meanwhile the trash window could be closed with
   its X and "Close project" or "Reset" pressed. When the work finished, its result landed in the
   NEW project: the "Undo the emptying" button showed up there and pushed the closed project's
   photos into it, and the undo put the photos it fished back into its trash, with thumbnails
   already released (broken images). The rule: a trash job belongs to the project it started in;
   if that project was closed or reset meanwhile, at the end it touches nothing of the current
   project (the files stay where it put them: in the Windows Recycle Bin, or back in their folder).
   The REAL code taken from src/App.tsx is run (see trash-harness.mjs).
   Usage:  node scripts/test-close-project-during-trash.mjs      (exits with code 1 if anything is off) */

import { creaApp, foto, apiFinta, cartellaFinta, percorsoImg, percorsoTxt, t } from './trash-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();

const ricordo = (app) => (app.stato.ultimoSvuotamento?.voci || []).map(v => v.img.id);
const messaggi = (app) => app.notifiche.map(([m]) => m);
// ITALIANO: Reset: la conferma si apre, poi l'utente preme "Conferma".
// ENGLISH: Reset: the confirmation opens, then the user presses "Confirm".
const reset = async (app) => {
    app.render().handleResetProject();
    await app.attendi(1);
    app.stato.confirmDialog.onConfirm();
};

for (const [nome, chiudi] of [
    ['Chiudi progetto', async (app) => app.render().closeProjectNow()],
    ['Reset', reset],
]) {
    console.log(`\n--- "Svuota cestino" in corso, poi "${nome}" ---`);
    {
        let app = null;
        let fatto = false;
        // ITALIANO: mentre il primo file si sta spostando, l'utente chiude il progetto.
        // ENGLISH: while the first file is being moved, the user closes the project.
        const api = apiFinta({ prima: async () => { if (!fatto) { fatto = true; await chiudi(app); } } });
        app = creaApp([foto('A'), foto('B'), foto('C')], { api });
        const notifichePrima = app.notifiche.length;
        await app.render().handleEmptyTrash();
        await app.attendi();
        dice('il progetto nuovo e\' vuoto: nessuna foto di quello chiuso', [], app.vista());
        dice('nessun "Annulla lo svuotamento" con le foto del progetto chiuso', [], ricordo(app));
        dice('nessun messaggio dello svuotamento nel progetto nuovo', false,
            messaggi(app).slice(notifichePrima).some(m => m === t.deleteSuccess));
        dice('nessuna seconda finestra (eliminazione definitiva) aperta nel progetto nuovo', false, Boolean(app.stato.confirmDialog && app.stato.confirmDialog.isOpen));
        dice('dopo la chiusura nessun altro file e\' andato nel Cestino di Windows (solo la coppia di A, gia\' partita)',
            [[percorsoImg('A')], [percorsoTxt('A')]], api.chiamate);
        dice('la spia dello svuotamento si spegne', false, app.stato.isEmptyingTrash);
    }

    console.log(`\n--- "Annulla lo svuotamento" in corso, poi "${nome}" ---`);
    {
        let libera = null, chiamate = 0;
        const api = apiFinta({
            ripristino: (percorsi) => {
                chiamate++;
                const risposta = { results: percorsi.map(p => ({ percorso: p, esito: 'ok' })) };
                if (chiamate > 1) return risposta;
                return new Promise(ok => { libera = () => ok(risposta); });
            },
        });
        const app = creaApp([foto('X'), foto('Y')], { api });
        await app.render().handleEmptyTrash();
        await app.attendi();
        dice('premessa: X e Y svuotate, si possono annullare', ['X', 'Y'], ricordo(app).sort());
        const annulla = app.render().annullaSvuotamento();
        await app.attendi();
        await chiudi(app);
        await app.attendi();
        const notifichePrima = app.notifiche.length;
        libera();
        await annulla;
        await app.attendi();
        dice('il progetto nuovo resta vuoto: le foto ripescate non entrano nel suo cestino', [], app.vista());
        dice('nessun "Annulla lo svuotamento" nel progetto nuovo', [], ricordo(app));
        dice('nessun messaggio "rimesse nel cestino dell\'app" nel progetto nuovo', [], messaggi(app).slice(notifichePrima));
        dice('le immagini E i loro .txt sono comunque tornati su disco insieme', [[percorsoImg('X'), percorsoImg('Y')], [percorsoTxt('X'), percorsoTxt('Y')]],
            api.ripristini.map(l => [...l].sort()));
        dice('la spia dell\'annullamento si spegne', false, app.stato.ripristinoInCorso);
    }

    console.log(`\n--- "Elimina per sempre" (seconda finestra) in corso, poi "${nome}" ---`);
    {
        // ITALIANO: una chiavetta USB: niente Cestino di Windows, si conferma la cancellazione
        //           definitiva; mentre il primo file si cancella l'utente chiude il progetto e, nel
        //           progetto nuovo, apre la finestra del cestino.
        // ENGLISH: a USB stick: no Windows Recycle Bin, the permanent delete is confirmed; while the
        //          first file is being deleted the user closes the project and, in the new project,
        //          opens the trash window.
        let app = null;
        let chiuso = false;
        let notifichePrima = -1;
        const cartella = cartellaFinta();
        const cancella = cartella.removeEntry;
        cartella.removeEntry = async (n) => {
            await cancella(n);
            if (!chiuso) {
                chiuso = true;
                await chiudi(app);
                await app.attendi(2);
                app.stato.isTrashOpen = true;
                notifichePrima = app.notifiche.length;
            }
        };
        app = creaApp([foto('A', { cartella }), foto('B', { cartella })], { api: apiFinta({ esitoDi: () => 'rifiutato' }) });
        await app.render().handleEmptyTrash();
        await app.attendi();
        dice('premessa: si apre la seconda finestra', true, Boolean(app.stato.confirmDialog && app.stato.confirmDialog.isOpen));
        await app.stato.confirmDialog.onConfirm();
        await app.attendi();
        dice('nessun messaggio della cancellazione nel progetto nuovo', [], messaggi(app).slice(notifichePrima));
        dice('la finestra del cestino aperta nel progetto nuovo resta aperta', true, app.stato.isTrashOpen);
        dice('il progetto nuovo resta vuoto', [], app.vista());
        dice('la spia dello svuotamento si spegne', false, app.stato.isEmptyingTrash);
    }
}

/* ITALIANO: a.png e a.jpg usano lo stesso a.txt (vedi txtUsatoDaAltre). Se il progetto si chiude mentre a.png si sta
   spostando o cancellando, gli elenchi delle foto si svuotano: la domanda "il .txt serve a un'altra?", fatta
   dopo, rispondeva no, e a.txt se ne andava (per sempre su una chiavetta) con a.jpg ancora sul disco.
   ENGLISH: a.png and a.jpg use the same a.txt (see txtUsatoDaAltre). If the project closes while a.png is being
   moved or deleted, the photo lists are emptied: the question "does another photo need the .txt?", asked
   afterwards, answered no, and a.txt left (for good on a USB stick) with a.jpg still on disk. */
const gemella = (nome, opzioni) => ({ ...foto(nome, opzioni), file: { name: nome, percorso: 'E:\\dataset\\' + nome } });
const A_PNG = 'E:\\dataset\\a.png', A_JPG = 'E:\\dataset\\a.jpg', A_TXT = 'E:\\dataset\\a.txt';
for (const [nome, chiudi] of [
    ['Chiudi progetto', async (app) => { app.render().closeProjectNow(); await app.attendi(2); }],
    ['Reset', async (app) => { await reset(app); await app.attendi(2); }],
    ['nessuna chiusura', async () => { }],
]) {
    console.log(`\n--- foto gemelle a.png e a.jpg con lo stesso a.txt, "${nome}" a meta' lavoro ---`);
    // ITALIANO: `durante` = il file che si sta togliendo quando l'utente chiude; `lavora` avvia il lavoro.
    // ENGLISH: `durante` = the file being removed when the user closes; `lavora` starts the job.
    const nelCestino = async (elenco, lavora, durante = A_PNG) => {
        let app = null;
        const api = apiFinta({ prima: async (p) => { if (p === durante) await chiudi(app); } });
        app = creaApp(elenco, { api });
        await lavora(app);
        await app.attendi(10);
        return api.chiamate.flat();
    };
    const perSempre = async (elenco, cartella, durante = 'a.png') => {
        let app = null;
        const cancella = cartella.removeEntry;
        cartella.removeEntry = async (n) => { if (n === durante) await chiudi(app); return cancella(n); };
        app = creaApp(elenco, { api: apiFinta({ esitoDi: () => 'rifiutato' }) });
        await app.render().handleEmptyTrash();
        await app.attendi();
        await app.stato.confirmDialog.onConfirm();
        await app.attendi(10);
        return cartella.rimossi;
    };
    const svuota = (app) => app.render().handleEmptyTrash();
    const inGalleria = { cestinata: false };
    dice('"Svuota cestino": parte solo a.png, a.txt resta per a.jpg', [A_PNG], await nelCestino([gemella('a.png'), gemella('a.jpg', inGalleria)], svuota));
    dice('la X su una foto: lo stesso', [A_PNG], await nelCestino([gemella('a.png'), gemella('a.jpg', inGalleria)], (app) => app.render().handleDeletePermanently('a.png')));
    {
        const cartella = cartellaFinta();
        dice('"Elimina per sempre": cancellata solo a.png', ['a.png'], await perSempre([gemella('a.png', { cartella }), gemella('a.jpg', { cartella, ...inGalleria })], cartella));
    }
    // ITALIANO: a.jpg gia' tolta nello stesso lavoro: a.txt non serve piu' a nessuno e parte con l'ultima.
    // ENGLISH: a.jpg already removed in the same job: nobody needs a.txt any more and it leaves with the last one.
    dice('tutte e due nel cestino, chiusura durante l\'ultima: a.txt parte', [A_JPG, A_PNG, A_TXT], await nelCestino([gemella('a.jpg'), gemella('a.png')], svuota));
    {
        const cartella = cartellaFinta();
        dice('...e con "Elimina per sempre"', ['a.jpg', 'a.png', 'a.txt'], await perSempre([gemella('a.jpg', { cartella }), gemella('a.png', { cartella })], cartella));
    }
}

console.log('\n--- progetto chiuso e la stessa cartella riaperta a meta\' lavoro ---');
{
    // ITALIANO: a.jpg era arrivata sul disco dopo: la vede solo il progetto riaperto, e conta anche lei.
    // ENGLISH: a.jpg had reached the disk later: only the reopened project sees it, and it counts too.
    let app = null;
    const api = apiFinta({ prima: async (p) => {
        if (p !== A_PNG) return;
        app.render().closeProjectNow();
        await app.attendi(2);
        app.modifica(() => [{ ...gemella('a.jpg', { cestinata: false }), id: 'nuova' }]);
        await app.attendi(2);
    } });
    app = creaApp([gemella('a.png')], { api });
    await app.render().handleEmptyTrash();
    await app.attendi(10);
    dice('a.txt resta per la foto del progetto riaperto', [A_PNG], api.chiamate.flat());
}

console.log('\n--- quello che NON deve cambiare ---');
{
    const api = apiFinta();
    const app = creaApp([foto('A'), foto('B')], { api });
    await app.render().handleEmptyTrash();
    await app.attendi();
    dice('senza chiudere niente, "Svuota cestino" si puo\' annullare come sempre', ['A', 'B'], ricordo(app).sort());
    dice('e dice che e\' riuscito', true, messaggi(app).includes(t.deleteSuccess));
    await app.render().annullaSvuotamento();
    await app.attendi();
    dice('e "Annulla lo svuotamento" le rimette nel cestino dell\'app', ['A(cestino)', 'B(cestino)'], app.vista().sort());
}

process.exit(esito());

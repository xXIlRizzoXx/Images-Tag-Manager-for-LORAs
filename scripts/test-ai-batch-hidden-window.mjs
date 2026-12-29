/* ITALIANO: PROVA DELLE ATTESE DI «TAGGA TUTTE CON AI» A FINESTRA NASCOSTA
   La pausa fra una foto e l'altra e le attese di 15 e 45 secondi dopo un errore di Google erano catene di
   timer da 200 ms. Con la finestra ridotta a icona (o coperta) da piu' di 5 minuti Chromium sveglia una
   volta al minuto i timer dal quinto della catena in poi: a 5 foto al minuto il lotto scendeva a una.
   Ora ogni attesa e' un timer solo, chiuso subito dall'annullamento.
   Si esegue la vera handleAITagAll (ai-batch-harness.mjs) con un orologio finto che segue quelle regole:
   e' una simulazione, il programma vero non si apre. Nessuna rete.
   Uso:  node scripts/test-ai-batch-hidden-window.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE "AUTO-TAG ALL WITH AI" WAITS WITH THE WINDOW HIDDEN
   The pause between photos and the 15 and 45 second waits after a Google error were chains of 200 ms
   timers. With the window minimised (or covered) for over 5 minutes Chromium wakes timers from the fifth of
   a chain on once a minute: at 5 photos a minute the batch dropped to one. Now every wait is a single timer,
   closed at once by the cancel.
   The real handleAITagAll runs (ai-batch-harness.mjs) with a fake clock following those rules: it is a
   simulation, the real program is not opened. No network.
   Usage:  node scripts/test-ai-batch-hidden-window.mjs      (exits with code 1 if anything is off) */

import { getEventListeners } from 'node:events';
import { nuovaApp, t, BUONA } from './ai-batch-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const RISPOSTA_MS = 2000;
const giro = () => new Promise(ok => setImmediate(ok));

/* ITALIANO: un lotto di `quante` foto a `rpm` al minuto; Google risponde in 2 secondi. `nascosta`: timer
   allineati al secondo, e al minuto dal quinto della catena. `guasto(n)` = l'errore della richiesta n;
   `annullaA` = i millisecondi dopo cui l'utente preme Annulla.
   ENGLISH: a batch of `quante` photos at `rpm` a minute; Google answers in 2 seconds. `nascosta`: timers
   aligned to the second, and to the minute from the fifth of a chain. `guasto(n)` = the error of request n;
   `annullaA` = the milliseconds after which the user presses Cancel. */
const lotto = async ({ quante, rpm, nascosta = false, guasto = () => null, annullaA = null }) => {
    const INIZIO = 1_000_000;
    let ora = INIZIO, livello = 0, id = 0;
    let coda = [];
    const attese = [];
    const metti = (quando, fai, liv) => { coda.push({ id: ++id, quando, fai, liv }); return id; };
    const tempi = {
        now: () => ora,
        setTimeout: (f, ms) => {
            attese.push(ms);
            let quando = ora + ms;
            if (nascosta) { const passo = livello >= 5 ? 60_000 : 1000; quando = Math.ceil(quando / passo) * passo; }
            return metti(quando, f, livello);
        },
        clearTimeout: (n) => { coda = coda.filter(e => e.id !== n); },
    };
    let segnale = null;
    const app = nuovaApp(Array.from({ length: quante }, (_, i) => ({ id: 'f' + i })), (n) => new Promise((ok, no) => {
        segnale = app.segnale();
        metti(ora + RISPOSTA_MS, () => { const e = guasto(n); if (e) no(e); else ok(BUONA); }, -1);
    }), { rpm, tempi });
    let finito = false;
    const corsa = app.tutte().then(() => { finito = true; });
    if (annullaA !== null) metti(INIZIO + annullaA, () => app.annulla(), -1);
    // ITALIANO: si fa scattare il prossimo evento solo quando il lotto non ha piu' niente da fare adesso.
    // ENGLISH: the next event fires only once the batch has nothing left to do now.
    for (let vuoti = 0; !finito && vuoti < 5000;) {
        for (let i = 0; i < 5; i++) await giro();
        if (finito) break;
        if (coda.length === 0) { vuoti++; continue; }
        vuoti = 0;
        coda.sort((a, b) => a.quando - b.quando || a.id - b.id);
        const e = coda.shift();
        ora = Math.max(ora, e.quando);
        livello = e.liv + 1;
        e.fai();
    }
    if (!finito) { console.log('NO  il lotto non finisce'); process.exit(1); }
    await corsa;
    return { app, attese, secondi: Math.round((ora - INIZIO) / 1000), appesi: coda.length, ascoltatori: getEventListeners(segnale, 'abort').length };
};

console.log('\n--- velocita\' bassa, finestra nascosta ---');
for (const rpm of [5, 6, 8]) {
    const vista = await lotto({ quante: 20, rpm });
    const nascosta = await lotto({ quante: 20, rpm, nascosta: true });
    dice(`${rpm} al minuto, 20 foto: nascosta impiega al massimo il 10% in piu' (${vista.secondi} s)`, true,
        nascosta.secondi <= vista.secondi * 1.1 || `${nascosta.secondi} s`);
    dice('...e tutte le foto sono taggate', [20, 20], [nascosta.app.chiamate(), nascosta.app.foto.filter(f => f.tags.length > 0).length]);
}

console.log('\n--- ogni attesa e\' un timer solo ---');
{
    const r = await lotto({ quante: 3, rpm: 5 });
    dice('fra tre foto due attese di 10 secondi', [10_000, 10_000], r.attese);
    dice('il ritmo resta quello scelto: 12 s da una foto all\'altra', 26, r.secondi);
    dice('nessun ascoltatore dell\'annullamento resta appeso', 0, r.ascoltatori);
}
{
    const occupato = () => Object.assign(new Error('{"error":{"code":503,"message":"overloaded","status":"UNAVAILABLE"}}'), { status: 503 });
    const r = await lotto({ quante: 1, rpm: 5, guasto: (n) => (n < 3 ? occupato() : null) });
    dice('dopo un errore di Google: 15 e poi 45 secondi', [15_000, 45_000], r.attese);
    dice('...e la foto e\' taggata', ['cat', 'sofa'], r.app.foto[0].tags);
    const a = await lotto({ quante: 2, rpm: 5, guasto: occupato, annullaA: 6000 });
    dice('annullando nell\'attesa dopo un errore si finisce subito', [6, 1], [a.secondi, a.app.chiamate()]);
}

console.log('\n--- annullare durante la pausa ---');
{
    const r = await lotto({ quante: 5, rpm: 5, annullaA: 7000 });
    dice('finisce al clic, senza altre foto', [7, 1], [r.secondi, r.app.chiamate()]);
    dice('nessun timer e nessun ascoltatore restano appesi', [0, 0], [r.appesi, r.ascoltatori]);
    dice('il riepilogo dice "annullato"', true, String(r.app.notifiche.at(-1)?.[0]).startsWith(t.aiBatchCancelled.split('{ok}')[0]));
}

process.exit(esito());

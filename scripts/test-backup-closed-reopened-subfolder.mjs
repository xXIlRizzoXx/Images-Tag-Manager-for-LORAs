/* ITALIANO: PROVA DELLA COPIA DI SICUREZZA: FOTO DELLA SOTTOCARTELLA CHIUSA CON LA X E RIPRESA
   Aperte ds/10_b e poi ds, si chiude con la X ds/10_b/1.png e la si riprende riaprendo ds/10_b: rientra con
   un id nuovo, mentre le foto di ds la ricordano con quello vecchio (aperteImpronta). L'impronta di ds ne
   contava una in meno («ds|3|...» invece di «ds|4|...») e dopo un crollo nessuna modifica di ds tornava.
   Ora la foto ripresa vale come quella chiusa: conta una volta, e la sua modifica sta anche nella sorgente di ds.
   Si eseguono i testi VERI (vedi backup-sessions-harness.mjs).
   Uso:  node scripts/test-backup-closed-reopened-subfolder.mjs   (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE CRASH BACKUP: A SUBFOLDER'S PHOTO CLOSED WITH THE X AND TAKEN BACK
   With ds/10_b and then ds open, ds/10_b/1.png is closed with the X and taken back by reopening ds/10_b: it
   comes in with a new id, while ds's photos remember it with the old one (aperteImpronta). ds's fingerprint
   counted one less ("ds|3|..." instead of "ds|4|...") and after a crash none of ds's edits came back. Now the
   photo taken back stands for the closed one: it counts once, and its edit is in ds's source too.
   The REAL texts are run (see backup-sessions-harness.mjs).
   Usage:  node scripts/test-backup-closed-reopened-subfolder.mjs   (exits with code 1 if anything is off) */

import { creaSessioni, cartella } from './backup-sessions-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const DISCO = ['ds/10_a/1.png', 'ds/10_a/2.png', 'ds/10_b/1.png', 'ds/10_b/2.png'];
const apri = (s, c) => s.apri(cartella(c, DISCO));
const FIRMA = 'ds|4|1.png|2.png';
const A = ['ds/10_a/1.png', 'ds/10_a/2.png'], RIPRESA = 'ds/10_b/1.png';
const diMadre = (s) => s.sorgenti().filter(([f]) => f.startsWith('ds|'));
const conRipresa = async (volte = 1) => {
    const s = creaSessioni();
    await apri(s, 'ds/10_b'); await apri(s, 'ds');
    for (let i = 0; i < volte; i++) { s.chiudi(RIPRESA); await apri(s, 'ds/10_b'); }
    return s;
};

for (const volte of [0, 1, 2]) {
    console.log(`\n--- foto chiusa e ripresa ${volte} volte ---`);
    const s = await conRipresa(volte);
    s.tagga(A, 'hat');
    dice('l\'impronta di ds conta le quattro foto della cartella', [[FIRMA, A]], diMadre(s));
    s.crollo();
    await apri(s, 'ds/10_b');
    dice('dopo il crollo il riepilogo di ds propone le due foto', [2], await apri(s, 'ds'));
    dice('e i tag tornano', ['hat', 'hat'], A.map(p => s.tag()[p]));
}

console.log('\n--- la foto ripresa ha una modifica sua ---');
{
    const s = await conRipresa();
    s.tagga([RIPRESA], 'smile');
    dice('la modifica sta nella sorgente della sottocartella e in quella di ds', [['10_b|2|1.png|2.png', ['10_b/1.png']], [FIRMA, [RIPRESA]]], s.sorgenti().sort());
    s.crollo();
    dice('riaprendo subito ds, torna', [[1], 'smile'], [await apri(s, 'ds'), s.tag()[RIPRESA]]);
}

console.log('\n--- casi vicini ---');
{
    // ITALIANO: ripresa e chiusa di nuovo: due voci fra le chiuse (id vecchio e id nuovo), la stessa foto.
    // ENGLISH: taken back and closed again: two closed entries (old id and new id), the same photo.
    const s = await conRipresa(); s.chiudi(RIPRESA); s.tagga(A, 'hat');
    dice('ripresa e chiusa di nuovo: conta una volta', [[FIRMA, A]], diMadre(s));
}
{
    // ITALIANO: ds riaperta con una foto nuova: nel lotto di ds ci sono foto con l'elenco vecchio e una con quello nuovo.
    // ENGLISH: ds reopened with a new photo: ds's batch holds photos with the old list and one with the new list.
    const s = await conRipresa();
    await s.apri(cartella('ds', [...DISCO, 'ds/10_a/3.png'])); s.tagga(A, 'hat');
    dice('ds riaperta con una foto nuova: la foto ripresa conta una volta sola', [['ds|5|1.png|3.png', A]], diMadre(s));
}
{
    const s = await conRipresa(0); s.chiudi(RIPRESA); s.tagga(A, 'hat');
    dice('chiusa e non ripresa: conta ancora, come prima', [[FIRMA, A]], diMadre(s));
}

process.exit(esito());

/* ITALIANO: PROVA DELLA COPIA DI SICUREZZA CON DUE CROLLI DI FILA: SOTTOCARTELLA E POI CARTELLA MADRE
   Aperte ds/10_b e poi ds, un crollo e il recupero: la sorgente vecchia di ds (con la sola foto di 10_b)
   restava nella copia accanto a quella nuova con la stessa impronta, perche' costruisciBackup non sapeva che
   ds/10_b era in memoria (le sue foto sono aperte come 10_b). Al secondo crollo la riapertura di ds trovava due
   sorgenti uguali, non proponeva niente e un secondo dopo le modifiche erano perse.
   Si eseguono i testi VERI (vedi backup-sessions-harness.mjs).
   Uso:  node scripts/test-backup-two-crashes-parent-folder.mjs   (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE CRASH BACKUP WITH TWO CRASHES IN A ROW: SUBFOLDER, THEN PARENT FOLDER
   With ds/10_b and then ds open, a crash and the recovery: ds's old source (holding 10_b's photo only) stayed
   in the backup beside the new one with the same fingerprint, because costruisciBackup did not know ds/10_b was
   in memory (its photos are open as 10_b). At the second crash reopening ds found two equal sources, offered
   nothing and a second later the edits were lost.
   The REAL texts are run (see backup-sessions-harness.mjs).
   Usage:  node scripts/test-backup-two-crashes-parent-folder.mjs   (exits with code 1 if anything is off) */

import { creaSessioni, cartella, sciolte } from './backup-sessions-harness.mjs';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const DISCO = ['ds/10_a/1.png', 'ds/10_a/2.png', 'ds/10_b/1.png', 'ds/10_b/2.png'];
const apri = (s, c) => s.apri(cartella(c, DISCO));
const FIRMA = 'ds|4|1.png|2.png';

for (const salva of [false, true]) for (const madreSubito of [false, true]) {
    console.log(`\n--- dopo il recupero ${salva ? 'si salva' : 'non si salva'}; dopo il secondo crollo si apre ${madreSubito ? 'subito ds' : '10_b e poi ds'} ---`);
    const s = creaSessioni();
    await apri(s, 'ds/10_b'); await apri(s, 'ds');
    s.tagga(['ds/10_b/1.png'], 'smile');
    s.crollo();
    await apri(s, 'ds/10_b'); await apri(s, 'ds');
    dice('premessa: dopo il primo crollo la modifica torna', 'smile', s.tag()['ds/10_b/1.png']);
    if (salva) s.salvate();
    s.tagga(['ds/10_a/1.png'], 'hat', 'red'); s.tagga(['ds/10_a/2.png'], 'blue');
    const attese = ['ds/10_a/1.png', 'ds/10_a/2.png', ...(salva ? [] : ['ds/10_b/1.png'])];
    dice('nella copia c\'e\' UNA sola sorgente di ds, con tutte le modifiche', [attese], s.sorgenti().filter(([f]) => f === FIRMA).map(([, k]) => k));
    s.crollo();
    if (!madreSubito) await apri(s, 'ds/10_b');
    dice('riaprendo ds il recupero e\' proposto', true, (await apri(s, 'ds'))[0] > 0);
    const t = s.tag();
    dice('e i tag di 10_a tornano', ['hat red', 'blue'], [t['ds/10_a/1.png'], t['ds/10_a/2.png']]);
}

console.log('\n--- quello che NON deve cambiare: la stessa impronta ma foto di un\'altra cartella ---');
{
    // ITALIANO: 1.png e 2.png sciolte di «vera», crollo; poi 1.png e 2.png sciolte di «altra» (stessa impronta).
    // ENGLISH: loose 1.png and 2.png of "vera", crash; then loose 1.png and 2.png of "altra" (same fingerprint).
    const s = creaSessioni();
    await s.apri(sciolte(['vera/1.png', 'vera/2.png'])); s.tagga(['vera/1.png'], 'hat');
    s.crollo();
    await s.apri(sciolte(['altra/1.png', 'altra/2.png'])); s.tagga(['altra/1.png'], 'red');
    dice('restano le modifiche da recuperare di quella mai riaperta', [['E:\\altra/1.png'], ['E:\\vera/1.png']], s.sorgenti().map(([, k]) => k).sort());
    s.crollo();
    await s.apri(sciolte(['vera/1.png', 'vera/2.png']));
    dice('e tornano', 'hat', s.tag()['vera/1.png']);
}

process.exit(esito());

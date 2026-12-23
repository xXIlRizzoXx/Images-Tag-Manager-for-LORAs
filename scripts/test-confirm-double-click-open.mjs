/* ITALIANO: PROVA DEL DOPPIO CLIC CHE APRE UNA DOMANDA DI CONFERMA
   Nel cestino del programma la X «Elimina dal disco» apre la domanda: se la scheda stava dove compare il pulsante rosso,
   il secondo clic confermava da solo e la foto lasciava la cartella senza che la domanda si fosse letta. Ora la
   finestra ignora i clic che continuano quello di apertura (detail 2, 3...), a ogni apertura.
   React VERO con CustomConfirmDialog VERA e la X VERA del cestino (vedi click-harness.mjs).
   Uso:  node scripts/test-confirm-double-click-open.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE DOUBLE CLICK THAT OPENS A CONFIRMATION QUESTION
   In the app's trash the X "Delete from disk" opens the question: if the card was where the red button appears, the
   second click confirmed by itself and the photo left the folder without the question being read. Now the window
   ignores the clicks that continue the opening one (detail 2, 3...), at every opening.
   REAL React with the REAL CustomConfirmDialog and the REAL X of the trash (see click-harness.mjs).
   Usage:  node scripts/test-confirm-double-click-open.mjs      (exits with code 1 if anything is off) */

import fs from 'node:fs';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';
import { clic, montaProgramma, radice, riposo } from './click-harness.mjs';

const { dice, esito } = creaControlli();
const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8').replace(/\r\n/g, '\n');
const xCestino = (/<button(?:(?!<button)[\s\S])*?handleDeletePermanently\(img\.id\)[\s\S]*?<\/button>/.exec(sorgente) || [])[0];
if (!xCestino) { console.log('NO  la X del cestino non trovata in src/App.tsx'); process.exit(1); }

const { stato, tutti } = await montaProgramma(`
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CustomConfirmDialog } from './src/components/ui.tsx';
import { translations } from './src/constants.ts';
import { qualityWarningText } from './src/utils/imageQuality.ts';
import { X } from 'lucide-react';
export const stato: any = { eliminate: [], definitive: [], poi: false };
function Programma() {
    const chiusa: any = { isOpen: false, title: '', message: '', onConfirm: () => {}, onCancel: () => {} };
    const [confirmDialog, setConfirmDialog] = useState<any>(chiusa);
    const t: any = translations.en, isDarkMode = true, isEmptyingTrash = false, lang: any = 'en', img: any = { id: 'foto1', file: { name: 'a.png' }, width: 1024, height: 1024 };
    const handleDeletePermanently = (id: string) => { stato.eliminate.push(id); if (stato.poi) setTimeout(() => chiedi('Forever', () => stato.definitive.push(id)), 5); };
    const chiedi = (title: string, fai: () => void) => setConfirmDialog({ isOpen: true, title, message: 'x', onConfirm: () => { fai(); setConfirmDialog(chiusa); }, onCancel: () => setConfirmDialog(chiusa) });
    Object.assign(stato, { aperta: confirmDialog.isOpen, titolo: confirmDialog.title, chiudi: () => setConfirmDialog(chiusa) });
    return <div>
        <div>${xCestino}</div>
        <CustomConfirmDialog isOpen={confirmDialog.isOpen} title={confirmDialog.title} message={confirmDialog.message} onConfirm={confirmDialog.onConfirm} onCancel={confirmDialog.onCancel} t={t} isDarkMode={isDarkMode} />
    </div>;
}
export const monta = (c: any) => createRoot(c).render(<Programma />);
`);
const bottoni = () => tutti(n => n.nodeName === 'BUTTON');
const laX = () => bottoni()[0], annulla = () => bottoni()[1], rosso = () => bottoni()[2];
const apri = async (detail = 1) => { stato.chiudi(); await riposo(); Object.assign(stato, { eliminate: [], definitive: [], poi: false }); await clic(laX(), detail); };

console.log('\n--- doppio clic sulla X «Elimina dal disco» ---');
await apri();
dice('il primo clic apre la domanda', [true, []], [stato.aperta, stato.eliminate]);
await clic(rosso(), 2);
dice('il secondo, sul pulsante rosso, non elimina', [true, []], [stato.aperta, stato.eliminate]);
if (rosso()) await clic(rosso(), 3);
dice('nemmeno il terzo', [true, []], [stato.aperta, stato.eliminate]);
if (rosso()) await clic(rosso(), 1);
dice('un clic nuovo elimina', [false, ['foto1']], [stato.aperta, stato.eliminate]);
await apri(); await clic(rosso(), 2);
dice('riaperta: la protezione riparte', [true, []], [stato.aperta, stato.eliminate]);
await apri(); await clic(annulla(), 2);
dice('il secondo clic su «Annulla» non chiude la domanda', true, stato.aperta);
await apri(); await clic(rosso(), 1); await apri(); await clic(rosso(), 2);
dice('anche dopo una conferma', [true, []], [stato.aperta, stato.eliminate]);

console.log('\n--- la seconda domanda che segue la prima ---');
await apri(); stato.poi = true; await clic(rosso(), 1);
dice('premessa: si apre «Elimina per sempre»', [true, 'Forever'], [stato.aperta, stato.titolo]);
await clic(rosso(), 2);
dice('il doppio clic sulla prima non conferma la seconda', [true, []], [stato.aperta, stato.definitive]);
if (rosso()) await clic(rosso(), 1);
dice('un clic nuovo si\'', ['foto1'], stato.definitive);

console.log('\n--- quello che NON deve cambiare ---');
await apri(); await clic(rosso(), 0);
dice('Invio sul pulsante rosso elimina subito', ['foto1'], stato.eliminate);
await apri(0); await clic(rosso(), 1);
dice('aperta con la tastiera, il primo clic elimina', ['foto1'], stato.eliminate);
await apri(); await clic(annulla(), 1);
dice('un clic nuovo su «Annulla» chiude senza eliminare', [false, []], [stato.aperta, stato.eliminate]);

process.exit(esito());

/* ITALIANO: PROVA DEL DOPPIO CLIC SU «IMPORTA» (E «ANNULLA») NEL RIEPILOGO DELL'IMPORTAZIONE
   Il primo clic chiude il riepilogo, e il secondo cadeva sulla scheda della galleria che stava sotto: apriva il
   visualizzatore su una foto a caso, o toglieva un tag se finiva sulla sua x. Ora i clic che continuano quello
   (detail 2, 3...) si fermano fino al primo clic nuovo; i clic veloci sulle x di piu' tag restano validi.
   React VERO con ImportSummaryDialog, GalleryCard e handleCardClick VERI (vedi click-harness.mjs).
   Uso:  node scripts/test-import-summary-double-click.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE DOUBLE CLICK ON "IMPORT" (AND "CANCEL") IN THE IMPORT SUMMARY
   The first click closes the summary, and the second one landed on the gallery card underneath: it opened the viewer on
   a random photo, or removed a tag if it fell on its x. Now the clicks that continue that one (detail 2, 3...) are
   stopped up to the first new click; quick clicks on the x of several tags stay valid.
   REAL React with the REAL ImportSummaryDialog, GalleryCard and handleCardClick (see click-harness.mjs).
   Usage:  node scripts/test-import-summary-double-click.mjs      (exits with code 1 if anything is off) */

import fs from 'node:fs';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';
import { clic, montaProgramma, radice, riposo } from './click-harness.mjs';

const { dice, esito } = creaControlli();
const sorgente = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8').replace(/\r\n/g, '\n');
const taglia = (inizio, fine) => {
    const i = sorgente.indexOf(inizio), j = sorgente.indexOf(fine, i);
    if (i < 0 || j < 0) { console.log(`NO  ${inizio}: non trovato in src/App.tsx`); process.exit(1); }
    return sorgente.slice(i, j + fine.length);
};

const { stato, tutti } = await montaProgramma(`
import React, { useState, useRef, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { ImportSummaryDialog, TagInput } from './src/components/ui.tsx';
import { qualityWarningText } from './src/utils/imageQuality.ts';
import { translations } from './src/constants.ts';
import * as icone from 'lucide-react';
const { AlertTriangle, Check, Trash, Trash2, X, Tag, Copy, ClipboardPaste, ClipboardCheck, Image: ImageIcon } = icone as any;
const soundManager = { pop() {}, click() {}, chime() {} };
${taglia('const senzaAnteprima = ', '\n});\n')}
export const stato: any = { restaAperto: false };
function Programma() {
    const [aperto, setAperto] = useState(false);
    const [selectedImageId, setSelectedImageId] = useState<any>(null);
    const [selectedForBulk, setSelectedForBulk] = useState<any[]>([]);
    const selectedForBulkRef = useRef(selectedForBulk); selectedForBulkRef.current = selectedForBulk;
    const [tags, setTags] = useState<string[]>([]);
    const [scelte, setScelte] = useState<string[]>([]);
    ${taglia('const handleCardClick = useCallback', '}, []);')}
    const chiudi = (scelta: string) => () => { setScelte(p => [...p, scelta]); if (!stato.restaAperto) setAperto(false); };
    Object.assign(stato, { aperto, visualizzatore: selectedImageId, tags, scelte,
        riapri: () => { setAperto(true); setSelectedImageId(null); setTags(['sisu', 'dragon', 'cat', 'dog']); setScelte([]); } });
    const t: any = translations.en, niente = () => {};
    return <div>
        <GalleryCard img={{ id: 'aperta', file: { name: 'a.png' }, thumb: 'x', width: 1024, height: 1024, tags }} isDarkMode viewMode="square" lang="en" t={t} isSelected={false} copiedCount={0}
            onCardClick={handleCardClick} onSelectToggle={niente} onTrash={niente} onClose={niente} onCopy={niente} onPaste={niente} onUpdateTags={(_: any, n: any) => setTags(n)} />
        <ImportSummaryDialog isOpen={aperto} summary={{ imagesCount: 3, textFilesCount: 0, imagesWithText: 0, imagesWithoutText: 3, recupero: null }}
            onConfirm={chiudi('importa')} onCancel={chiudi('annulla')} t={t} isDarkMode />
    </div>;
}
export const monta = (c: any) => createRoot(c).render(<Programma />);
`);
const pulsante = (testo) => tutti(n => n.nodeName === 'BUTTON' && n.textContent === testo)[0];
const foto = () => tutti(n => n.nodeName === 'IMG')[0];
const xDi = (tag) => tutti(n => n.nodeName === 'BUTTON' && n.parentNode.textContent.includes(tag))[0];
const apri = async () => { stato.riapri(); await riposo(); };

for (const testo of ['Import', 'Cancel']) {
    console.log(`\n--- doppio clic su «${testo}» ---`);
    await apri(); await clic(pulsante(testo), 1);
    dice('il primo clic chiude il riepilogo', [false, 1], [stato.aperto, stato.scelte.length]);
    await clic(foto(), 2);
    dice('il secondo, sulla foto sotto, non apre il visualizzatore', null, stato.visualizzatore);
    await clic(foto(), 3);
    dice('nemmeno il terzo', null, stato.visualizzatore);
    await clic(foto(), 1);
    dice('un clic nuovo la apre', 'aperta', stato.visualizzatore);
    await apri(); await clic(pulsante(testo), 1); await clic(xDi('dragon'), 2);
    dice('il secondo, sulla x di un tag, non lo toglie', ['sisu', 'dragon', 'cat', 'dog'], stato.tags);
    await clic(xDi('dragon'), 1); await clic(xDi('cat'), 2); await clic(xDi('dog'), 3);
    dice('poi tre clic veloci su tre x tolgono tre tag', ['sisu'], stato.tags);
}

console.log('\n--- quello che NON deve cambiare ---');
await apri(); await clic(pulsante('Import'), 0); await clic(foto(), 1);
dice('Invio su «Import», poi un clic sulla foto: si apre', [['importa'], 'aperta'], [stato.scelte, stato.visualizzatore]);
await apri(); stato.restaAperto = true; await clic(pulsante('Import'), 1); await clic(pulsante('Import'), 2);
dice('riepilogo rimasto aperto: il secondo clic non conferma di nuovo', ['importa'], stato.scelte);
stato.restaAperto = false; await clic(pulsante('Import'), 1);
dice('e un clic nuovo vale subito', [['importa', 'importa'], false], [stato.scelte, stato.aperto]);
await clic(foto(), 2); await clic(foto(), 1);
dice('una sola guardia alla volta: il clic nuovo passa', 'aperta', stato.visualizzatore);

process.exit(esito());

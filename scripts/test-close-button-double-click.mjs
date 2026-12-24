/* ITALIANO: PROVA DEL DOPPIO CLIC SUI PULSANTI CHE CHIUDONO UNA FINESTRA O IL PANNELLO IN BLOCCO
   Il primo clic chiude, e il secondo cadeva sulla scheda della galleria che stava sotto: apriva il visualizzatore su
   una foto a caso, o toglieva un tag se finiva sulla sua x. Vale per «Conferma», «Elimina selezionate» e la X del
   pannello in blocco, per le finestre di ui.tsx, per le X di Statistiche, tag del progetto, cestino, aiuto,
   visualizzatore, editor dei file di tag (con le sue domande), tag suggeriti e avvisi, per il clic sullo sfondo
   scuro (anche quello dell'aiuto), per «Ripristina tutto» del cestino e per la freccia che riduce il pannello in
   blocco, dove il secondo clic aggiungeva la foto sotto alla scelta. Il riepilogo dell'importazione ha la sua prova (test-import-summary-double-click.mjs).
   React VERO; pulsanti, funzioni e componenti VERI, ritagliati o importati da src (vedi click-harness.mjs).
   Uso:  node scripts/test-close-button-double-click.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE DOUBLE CLICK ON THE BUTTONS THAT CLOSE A WINDOW OR THE BULK PANEL
   The first click closes, and the second one landed on the gallery card underneath: it opened the viewer on a random
   photo, or removed a tag if it fell on its x. It holds for "Confirm", "Delete selected" and the X of the bulk panel,
   for the windows of ui.tsx, for the X of Statistics, project tags, trash, help, viewer, tag file editor (with its
   questions), suggested tags and notices, for the click on the dark backdrop (the help one too), for the trash's
   "Restore all" and for the arrow that reduces the bulk panel, where the second click added the photo underneath to
   the selection. The import summary has its own test
   (test-import-summary-double-click.mjs).
   REAL React; REAL buttons, functions and components, cut out of or imported from src (see click-harness.mjs).
   Usage:  node scripts/test-close-button-double-click.mjs      (exits with code 1 if anything is off) */

import fs from 'node:fs';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';
import { clic, montaProgramma, radice, riposo } from './click-harness.mjs';

const { dice, esito } = creaControlli();
const leggi = (f) => fs.readFileSync(path.join(radice, f), 'utf8').replace(/\r\n/g, '\n');
const app = leggi('src/App.tsx');
const taglia = (testo, inizio, fine, dopo = 0) => {
    const i = testo.indexOf(inizio, dopo), j = testo.indexOf(fine, i);
    if (i < 0 || j < 0) { console.log(`NO  ${inizio}: non trovato`); process.exit(1); }
    return testo.slice(i, j + fine.length);
};
// ITALIANO: il pulsante intero attorno a `segno` (il primo dopo `dopo`).  ENGLISH: the whole button around `segno` (the first after `dopo`).
const pulsante = (testo, segno, dopo) => {
    const i = testo.indexOf(segno, dopo ? testo.indexOf(dopo) : 0);
    if (i < 0) { console.log(`NO  pulsante con ${segno}: non trovato`); process.exit(1); }
    const da = testo.lastIndexOf('<button', i);
    return testo.slice(da, testo.indexOf('</button>', da) + 9);
};
const PULSANTI = {
    conferma: pulsante(app, 'applyBulkTags', '{stagedBulkTags.length > 0 && (\n'),
    elimina: pulsante(app, 'handleMoveSelectedToTrash', 'ENGLISH: final row'),
    xPannello: pulsante(app, 'setSelectedForBulk([]); setStagedBulkTags([]);', '{selectedForBulk.length > 0 && ('),
    statistiche: pulsante(app, 'setIsStatsOpen(false)', '{isStatsOpen && ('),
    'tag del progetto': pulsante(app, 'setIsGlobalTagManagerOpen(false)', '{isGlobalTagManagerOpen && ('),
    cestino: pulsante(app, 'setIsTrashOpen(false)', '{isTrashOpen && ('),
    'cestino, «Restore all»': pulsante(app, 'handleRestoreAll', '{isTrashOpen && ('),
    riduci: pulsante(app, 'setBulkPanelRidotto(prev => !prev)'),
    'aiuto, X': pulsante(app, 'setAiuto(null)', 'id="aiuto-titolo"'),
    'aiuto, Chiudi': pulsante(app, 'autoFocus', 'id="aiuto-titolo"'),
    'chiave API': pulsante(app, 'setIsApiKeyDialogOpen(false)', "{t.apiKeyStep4"),
    visualizzatore: pulsante(leggi('src/components/Lightbox.tsx'), '<X size={24} />'),
    'editor dei file di tag': pulsante(leggi('src/components/TagFileEditor.tsx'), '<X size={18} />'),
    'tag suggeriti': pulsante(leggi('src/components/TagSuggestionsPanel.tsx'), '<X size={18} />'),
};
// ITALIANO: gli sfondi delle tre domande dell'editor dei file di tag.  ENGLISH: the backdrops of the tag file editor's three questions.
const editor = leggi('src/components/TagFileEditor.tsx');
const DOMANDE = Object.fromEntries([['editor, scartare?', '{(discardAction || '], ['editor, chiudere il file?', '{chiusuraFile && ('], ['editor, sovrascrivere?', '{domandaSovrascrittura && (']]
    .map(([k, segno]) => [k, taglia(editor, '<div className="fixed inset-0', '\n', editor.indexOf(segno)).trim()]));
// ITALIANO: lo sfondo della finestra di aiuto.  ENGLISH: the backdrop of the help window.
const SFONDO_AIUTO = taglia(app, '<div ref={aiutoRef}', '`}>', app.indexOf('{aiuto && ('));
const DI_APP = ['statistiche', 'tag del progetto', 'cestino', 'cestino, «Restore all»', 'aiuto, X', 'aiuto, Chiudi', 'chiave API', 'visualizzatore', 'editor dei file di tag', 'tag suggeriti'];

const { stato, tutti, testi: T } = await montaProgramma(`
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { CustomConfirmDialog, ExportChoiceDialog, SaveBeforeCloseDialog, UpdateDialog, Toast, TagInput } from './src/components/ui.tsx';
import * as sfondi from './src/utils/backdropClose.ts';
import { qualityWarningText } from './src/utils/imageQuality.ts';
import { translations } from './src/constants.ts';
import { hasTagIgnoringCase, uniqueTagsIgnoringCase, countNewTagsIgnoringCase, splitTagInput } from './src/utils/tagCase.ts';
import * as icone from 'lucide-react';
const { RefreshCw, ChevronUp, ChevronDown, AlertTriangle, Check, Trash, Trash2, X, Tag, Copy, ClipboardPaste, Image: ImageIcon } = icone as any;
const { fermaClicDiSeguito, useChiusuraSfondo } = sfondi as any;
const soundManager = { pop() {}, click() {}, chime() {} };
${taglia(app, 'const senzaAnteprima = ', '\n});\n')}
export const stato: any = {};
const due = () => ['A', 'B'].map(id => ({ id, tags: ['sisu', 'dragon'], file: { name: id + '.png' }, thumb: id, width: 1024, height: 1024 }));
function Programma() {
    const [images, setImages] = useState<any[]>(due);
    const imagesRef = useRef(images); imagesRef.current = images;
    const [selectedImageId, setSelectedImageId] = useState<any>(null);
    const [globalTriggers] = useState<string[]>([]);
    const [selectedForBulk, setSelectedForBulk] = useState<any[]>([]);
    const [stagedBulkTags, setStagedBulkTags] = useState<string[]>([]);
    const [quale, setQuale] = useState('');
    const [scelte, setScelte] = useState(0);
    const bulkAddInputRef = useRef<any>(null);
    const showNotification = () => {}, isDarkMode = true, bulkPanelBtn = '', avvisoQualita = null, isVerifyingApiKey = false, geminiApiKey = 'x', setAiEnabled = () => {};
    ${taglia(app, 'const selectedForBulkRef = useRef', '[selectedForBulk]);')}
    const t: any = translations.en, niente = () => {};
    ${taglia(app, 'const handleCardClick = useCallback', '}, []);')}
    ${taglia(app, 'const handleMoveSelectedToTrash = useCallback', '}, [t]);')}
    ${taglia(app, 'const applyBulkTags = ', '\n    };\n')}
    const isEmptyingTrash = false, ripristinoInCorso = false, [bulkPanelRidotto, setBulkPanelRidotto] = useState(false);
    const chiudi = () => { setScelte(n => n + 1); setQuale(''); }, onClose = chiudi;
    const setIsStatsOpen = chiudi, setIsGlobalTagManagerOpen = chiudi, setIsTrashOpen = chiudi, setAiuto = chiudi, setIsApiKeyDialogOpen = chiudi;
    const annullaScarto = chiudi, setChiusuraFile = chiudi, rispostaSovrascritturaRef = { current: chiudi };
    const sfondo = useChiusuraSfondo(chiudi), chiusuraSfondoAiuto = sfondo, ignoraAperturaAiuto = sfondi.useIgnoraClicDiApertura(!!quale), aiutoRef = useRef<any>(null);
    ${taglia(app, 'const handleRestoreAll = ', '\n    };\n')}
    Object.assign(stato, { images, visualizzatore: selectedImageId, aperta: !!quale || selectedForBulk.length > 0, scelte, ridotto: bulkPanelRidotto, inBlocco: selectedForBulk,
        apri: (q: string) => { setImages(due()); setSelectedImageId(null); setScelte(0); setBulkPanelRidotto(false); const blocco = q === 'blocco'; setSelectedForBulk(blocco ? ['A'] : []); setStagedBulkTags(blocco ? ['smile'] : []); setQuale(blocco ? '' : q); } });
    const dati = { file: 1, peso: '1 KB' };
    return <div>
        {images.filter(i => !i.isTrashed).map(img => <GalleryCard key={img.id} img={img} isDarkMode viewMode="square" lang="en" t={t} isSelected={false} copiedCount={0}
            onCardClick={handleCardClick} onSelectToggle={niente} onTrash={niente} onClose={niente} onCopy={niente} onPaste={niente}
            onUpdateTags={(id: any, n: any) => setImages(p => p.map(i => i.id === id ? { ...i, tags: n } : i))} />)}
        {selectedForBulk.length > 0 && <div data-finestra="1"><p data-b="conferma">${PULSANTI.conferma}</p><p data-b="elimina">${PULSANTI.elimina}</p><p data-b="xPannello">${PULSANTI.xPannello}</p><p data-b="riduci">${PULSANTI.riduci}</p></div>}
        {quale === 'aiuto, lo sfondo' && <div data-finestra="1">${SFONDO_AIUTO}x</div></div>}
        ${DI_APP.map(k => { const s = PULSANTI[k]; return `{quale === '${k}' && <div data-finestra="1">${k === 'editor dei file di tag' ? '{((chiudi: any) => ' + s + ')(chiudi)}' : s}</div>}`; }).join('\n        ')}
        ${Object.entries(DOMANDE).map(([k, div]) => `{quale === '${k}' && <div data-finestra="1">${div}<div onClick={e => e.stopPropagation()}><button onClick={chiudi}>x</button></div></div></div>}`).join('\n        ')}
        {quale === 'sfondo' && <div data-finestra="1" title="sfondo" {...sfondo}>x</div>}
        <div data-finestra="1">
            <CustomConfirmDialog isOpen={quale === 'domanda'} title="Close image" message="m" onConfirm={chiudi} onCancel={chiudi} t={t} isDarkMode />
            <ExportChoiceDialog isOpen={quale === 'esporta'} riepilogo={{ soloTag: dati, conImmagini: dati }} t={t} isDarkMode onCancel={chiudi} onConfirm={chiudi} />
            <UpdateDialog isOpen={quale === 'aggiornamento'} title="Update" message="m" confirmLabel="Yes" cancelLabel="No" onConfirm={chiudi} onCancel={chiudi} isDarkMode />
            <SaveBeforeCloseDialog isOpen={quale === 'salva e chiudi'} title="Close" message="m" isSaving={false} onSave={chiudi} onDiscard={chiudi} onCancel={chiudi} t={t} isDarkMode />
            {quale === 'avviso' && <Toast message="m" type="info" onClose={chiudi} />}
        </div>
    </div>;
}
export const testi: any = translations.en;
export const monta = (c: any) => createRoot(c).render(<Programma />);
`);
const dentro = (n) => { for (let p = n; p; p = p.parentNode) if (p.attr && p.attr['data-finestra']) return true; return false; };
const conTesto = (testo) => () => tutti(n => n.nodeName === 'BUTTON' && dentro(n) && n.textContent === testo)[0];
const primo = () => tutti(n => n.nodeName === 'BUTTON' && dentro(n))[0];
const diBlocco = (b) => () => tutti(n => n.nodeName === 'P' && n.attr['data-b'] === b)[0].childNodes[0];
const fotoB = () => tutti(n => n.nodeName === 'IMG').at(-1);
const xDiB = (tag) => tutti(n => n.nodeName === 'BUTTON' && !dentro(n) && n.parentNode.nodeName === 'SPAN' && n.parentNode.textContent === tag).at(-1);
const tagDiB = () => stato.images.find(i => i.id === 'B').tags;
const apri = async (q) => { stato.apri(q); for (let k = 0; k < 50 && (k === 0 || !stato.aperta); k++) await riposo(); };

const casi = [
    ['pannello in blocco, «Confirm»', 'blocco', diBlocco('conferma')], ['pannello in blocco, «Delete selected»', 'blocco', diBlocco('elimina')], ['pannello in blocco, X', 'blocco', diBlocco('xPannello')],
    ['domanda, il pulsante rosso', 'domanda', conTesto('Close image')], ['domanda, «Cancel»', 'domanda', conTesto(T.cancel)],
    ['esportazione, «Cancel»', 'esporta', conTesto(T.cancel)], ['esportazione, «Export»', 'esporta', conTesto(T.exportStart)],
    ['aggiornamento, no', 'aggiornamento', conTesto('No')], ['aggiornamento, si\'', 'aggiornamento', conTesto('Yes')],
    ['salva e chiudi, il verde', 'salva e chiudi', conTesto(T.saveAndClose)], ['salva e chiudi, il rosso', 'salva e chiudi', conTesto(T.closeWithoutSaving)], ['salva e chiudi, «Cancel»', 'salva e chiudi', conTesto(T.cancel)],
    ['X di un avviso', 'avviso', primo], ['clic sullo sfondo scuro', 'sfondo', () => tutti(n => n.attr.title === 'sfondo')[0]],
    ['aiuto, clic sullo sfondo', 'aiuto, lo sfondo', () => tutti(n => n.nodeName === 'DIV' && n.attr['aria-modal'] === 'true')[0]],
    ...DI_APP.map(k => [k, k, primo]),
    ...Object.keys(DOMANDE).flatMap(k => [[k + ', un pulsante', k, primo], [k + ', lo sfondo', k, () => tutti(n => n.nodeName === 'DIV' && /inset-0/.test(n.attr.class || n.className || '') && dentro(n))[0]]]),
];
for (const [nome, quale, trova] of casi) {
    console.log(`\n--- ${nome} ---`);
    await apri(quale);
    dice('premessa: si apre', true, stato.aperta);
    await clic(trova(), 1);
    dice('il primo clic chiude, una volta sola', [false, quale === 'blocco' ? 0 : 1], [stato.aperta, stato.scelte]);
    await clic(fotoB(), 2);
    dice('il secondo, sulla foto sotto, non apre il visualizzatore', null, stato.visualizzatore);
    await clic(xDiB('dragon'), 3);
    dice('e sulla x di un tag non lo toglie', ['sisu', 'dragon'], tagDiB());
    await clic(xDiB('dragon'), 1); await clic(xDiB('sisu'), 2);
    dice('poi due clic veloci su due x tolgono due tag', [], tagDiB());
    await clic(fotoB(), 1);
    dice('e un clic nuovo apre la foto', 'B', stato.visualizzatore);
}

console.log('\n--- la freccia che riduce il pannello in blocco (e quella che lo riapre) ---');
await apri('blocco');
for (const [nome, ridotto] of [['riduce', true], ['riapre', false]]) {
    await clic(diBlocco('riduci')(), 1);
    dice(`il primo clic ${nome} il pannello`, [ridotto, ['A']], [stato.ridotto, stato.inBlocco]);
    await clic(fotoB(), 2);
    dice('il secondo, sulla foto sotto, non la aggiunge alla scelta', ['A'], stato.inBlocco);
    await clic(xDiB('dragon'), 3);
    dice('e sulla x di un tag non lo toglie', ['sisu', 'dragon'], tagDiB());
}
await clic(fotoB(), 1);
dice('un clic nuovo aggiunge la foto alla scelta', ['A', 'B'], stato.inBlocco);

console.log('\n--- quello che NON deve cambiare ---');
await apri('blocco'); await clic(diBlocco('conferma')(), 1);
dice('«Confirm» mette i tag segnati sulla foto scelta', [true, false], ['A', 'B'].map(id => stato.images.find(i => i.id === id).tags.includes('smile')));
await apri('blocco'); await clic(diBlocco('elimina')(), 0); await clic(fotoB(), 1);
dice('Invio su «Delete selected», poi un clic sulla foto: si apre', [true, 'B'], [!!stato.images.find(i => i.id === 'A').isTrashed, stato.visualizzatore]);

process.exit(esito());

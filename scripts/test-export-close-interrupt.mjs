/* ITALIANO: PROVA DELLA SECONDA X DURANTE UN'ESPORTAZIONE .zip SU DISCO
   La prima X durante un'esportazione si ferma e avvisa («...chiudi di nuovo la finestra per interrompere e
   chiudere comunque»). La seconda X chiudeva subito: la pagina moriva a meta' archivio, la pulizia di
   exportAllAsZip (abort del file di scambio e dataset.zip da 0 byte tolto) non girava mai, e nella cartella
   scelta restava un dataset.zip vuoto con il nome dell'archivio.
   Ora la seconda X ferma la scrittura: il pezzo dopo viene rifiutato, gira la pulizia che c'e' gia' (abort,
   niente close, file vuoto tolto) e poi la finestra si chiude, senza avviso d'errore. Se la scrittura non si
   ferma (disco bloccato) un timer di sicurezza chiude comunque dopo 3 secondi; una terza X chiude subito.
   Casi vicini: la prima X resta com'era (si ferma e avvisa, l'esportazione continua e finisce); senza
   nessuna X l'esportazione finisce e la finestra non si chiude.
   Si eseguono i testi VERI di exportAllAsZip (scripts/export-harness.mjs) e della X della finestra
   (allaChiusura) presi da src/App.tsx, con gli stessi ref.
   Uso:  node scripts/test-export-close-interrupt.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE SECOND X DURING A .zip EXPORT TO DISK
   The first X during an export stops and warns ("...close the window again to interrupt and close
   anyway"). The second X closed at once: the page died halfway through the archive, exportAllAsZip's
   clean-up (abort of the swap file and the 0-byte dataset.zip removed) never ran, and an empty
   dataset.zip with the archive's name stayed in the chosen folder. Now the second X stops the write: the
   next chunk is refused, the existing clean-up runs (abort, no close, empty file removed) and then the
   window closes, with no error notice. If the write does not stop (stuck disk) a safety timer closes
   anyway after 3 seconds; a third X closes at once. Neighbouring cases: the first X is as before (it
   stops and warns, the export goes on and ends); with no X the export ends and the window stays open.
   The REAL texts of exportAllAsZip (scripts/export-harness.mjs) and of the window's X (allaChiusura)
   taken from src/App.tsx run, with the same refs. */

import * as esbuild from 'esbuild';
import { creaControlli } from './main-harness.mjs';
import { creaApp, creaSonda, FotoFinta, byteDi, sorgenteApp, t } from './export-harness.mjs';

const { dice, esito } = creaControlli();

const inizio = sorgenteApp.indexOf('        const allaChiusura = (e: BeforeUnloadEvent) => {');
const fineRe = /\r?\n        \};\r?\n        window\.addEventListener\('beforeunload', allaChiusura\);/g;
fineRe.lastIndex = Math.max(inizio, 0);
const fine = inizio < 0 ? null : fineRe.exec(sorgenteApp);
if (!fine) { console.log('NO  allaChiusura non trovato in src/App.tsx'); process.exit(1); }
const codice = (await esbuild.transform(sorgenteApp.slice(inizio, fine.index) + '\n        };', { loader: 'ts' })).code;
// ITALIANO: ogni ref letto dal gestore parte da false (come un useRef); quelli dell'esportazione sono gli stessi oggetti.
// ENGLISH: every ref the handler reads starts at false (like a useRef); the export's ones are the same objects.
const nomiRef = [...new Set(codice.match(/\b\w+Ref\b/g) || [])];
const NOMI = ['dirHandle', 'scriviBackupSubito', 'localStorage', 'window', 'setTimeout', 'showNotification', 't',
    'setIsTagEditorOpen', 'modificheNonSalvate', 'setSaveCloseDialog', ...nomiRef];
const fabbrica = new Function(...NOMI, codice + '\nreturn allaChiusura;');

const nulla = () => { };
const DIM = 1536 * 1024;
const preparato = ({ xDopoPezzo = 0, quante = 1 } = {}) => {
    const sonda = creaSonda();
    const images = [0, 1, 2].map(i => ({ id: `f${i}.png`, file: new FotoFinta(byteDi(DIM, i), `f${i}.png`, sonda), tags: ['tag' + i], isTrashed: false }));
    let x = null;
    const r = creaApp(images, sonda, { dopoPezzo: (n) => { if (n === xDopoPezzo) for (let k = 0; k < quante; k++) r.prevenute.push(x()); } });
    r.prevenute = [];
    r.timer = [];
    const refs = {};
    for (const n of nomiRef) refs[n] = r.refs[n] || { current: false };
    refs.imagesRef = { current: images };
    refs.fotoChiuseRef = { current: new Map() };
    refs.globalTriggersRef = { current: [] };
    refs.lottiSessioneRef = { current: new Set() };
    refs.saveCloseDialogRef = { current: { isOpen: false } };
    refs.isSavingRef = { current: true };
    r.finestra.electronAPI = {};
    const gestore = fabbrica(null, nulla, { getItem: () => null, setItem: nulla, removeItem: nulla }, r.finestra,
        (f, ms) => { const id = { finto: true }; r.timer.push({ f, ms, id }); return id; }, (m, tipo) => r.notifiche.push([m, tipo]), t, nulla, () => false, nulla,
        ...nomiRef.map(n => refs[n]));
    x = () => { const e = { fermata: false, returnValue: undefined, preventDefault() { this.fermata = true; } }; gestore(e); return e.fermata; };
    r.x = x;
    return r;
};
const erroriZip = (r) => r.notifiche.filter(([m, tipo]) => tipo === 'error').length;

console.log('\n--- prima X e poi seconda X dopo il primo pezzo scritto ---');
{
    const r = preparato({ xDopoPezzo: 1, quante: 2 });
    await r.esporta(true);
    dice('la prima X si ferma (avviso), la seconda aspetta la fine della scrittura', [true, true], r.prevenute);
    dice('il file di scambio e\' buttato (abort) e NON salvato (close)', [true, false], [r.annullato, r.chiuso]);
    dice('il dataset.zip rimasto vuoto e\' tolto', true, r.rimosso);
    dice('la scrittura si e\' fermata subito (un solo pezzo)', 1, r.pezzi.length);
    dice('poi la finestra si chiude, una volta sola', [1, true], [r.chiusure, r.refs.permettiChiusuraRef.current]);
    dice('nessun avviso d\'errore mentre si chiude', 0, erroriZip(r));
    dice('i ref tornano a riposo', [false, null], [r.refs.esportazioneSuDiscoRef.current, r.refs.interruzioneEsportazioneRef.current]);
    const sicurezza = r.timer.find(x => x.ms === 3000);
    dice('c\'e\' un timer di sicurezza da 3 secondi...', true, !!sicurezza);
    if (sicurezza) sicurezza.f();
    dice('...che, arrivato dopo la chiusura, non chiude una seconda volta', 1, r.chiusure);
}

console.log('\n--- scrittura bloccata: il timer di sicurezza chiude comunque ---');
{
    const r = preparato();
    r.refs.esportazioneSuDiscoRef.current = true;
    r.x();
    const seconda = r.x();
    dice('la seconda X aspetta', true, seconda);
    const sicurezza = r.timer.find(x => x.ms === 3000);
    if (sicurezza) sicurezza.f();
    dice('dopo 3 secondi la finestra si chiude comunque', [1, true], [r.chiusure, r.refs.permettiChiusuraRef.current]);
    r.refs.permettiChiusuraRef.current = false;
    r.refs.interruzioneEsportazioneRef.current = { timer: 0 };
    dice('con l\'interruzione gia\' chiesta, una terza X non si ferma piu\'', false, r.x());
}

console.log('\n--- casi vicini ---');
{
    const r = preparato({ xDopoPezzo: 1, quante: 1 });
    await r.esporta(true);
    dice('solo la prima X: si ferma, l\'esportazione continua e finisce intera', [[true], true, false, false],
        [r.prevenute, r.chiuso, r.annullato, r.rimosso]);
    dice('...e la finestra non si chiude', 0, r.chiusure);
    const arch = await r.archivio();
    dice('...l\'archivio ha le tre foto', 3, Object.keys(arch || {}).filter(n => n.endsWith('.png')).length);
    const s = preparato();
    await s.esporta(true);
    dice('nessuna X: esportazione intera, nessuna chiusura, ref a riposo', [true, 0, false], [s.chiuso, s.chiusure, s.refs.esportazioneSuDiscoRef.current]);
}

process.exit(esito());

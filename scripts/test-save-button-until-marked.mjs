/* ITALIANO: PROVA DI «SALVA MODIFICHE» SPENTO FINO ALLA FINE DEL SALVATAGGIO
   Dataset con sottocartelle che usano gli stessi nomi (10_a/0001.png, 20_b/0001.png). Scritti i .txt,
   il programma confronta le cartelle una per una (gemelliDelTxt) prima di segnare le foto come salvate,
   ma il pulsante si riaccendeva mezzo secondo dopo le scritture: con molte foto un altro Salva partiva
   in mezzo e chiedeva «Sovrascrivere?» per i file appena scritti dal programma stesso.
   Qui il confronto dopo l'ultima scrittura resta fermo finche' la prova non lo sblocca.
   Casi vicini: il pulsante si riaccende anche quando il confronto da' errore, quando una scrittura
   fallisce e quando la seconda X della finestra ferma il salvataggio.
   Si eseguono i testi VERI di performSave, handleSaveChanges e gemelliDelTxt (undo-harness.mjs).
   Uso:  node scripts/test-save-button-until-marked.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF "SAVE CHANGES" STAYING OFF UNTIL THE SAVE IS OVER
   Dataset with subfolders using the same names (10_a/0001.png, 20_b/0001.png). Once the .txt files are
   written, the program compares the folders one by one (gemelliDelTxt) before marking the photos as
   saved, but the button came back half a second after the writes: with many photos another Save started
   in between and asked "Overwrite?" for the files the program itself had just written.
   Here the comparison after the last write stays put until the test releases it.
   Neighbouring cases: the button also comes back when the comparison throws, when a write fails and when
   the window's second X stops the save.
   The REAL text of performSave, handleSaveChanges and gemelliDelTxt (undo-harness.mjs) runs.
   Usage:  node scripts/test-save-button-until-marked.mjs      (exits with code 1 if anything is off) */

import { creaControlli } from './main-harness.mjs';
import { creaApp, t } from './undo-harness.mjs';

const { dice, esito } = creaControlli();
const dorme = (ms) => new Promise(ok => setTimeout(ok, ms));
const assente = () => new DOMException('non c\'e\'', 'NotFoundError');

// ITALIANO: 4 cartelle diverse con 0001.png e 0002.png; nelle prime due si aggiunge "dog". `confronto` =
//           cosa fa isSameEntry dopo l'ultima scrittura; `scrivi` = cosa succede prima di ogni scrittura.
// ENGLISH: 4 different folders with 0001.png and 0002.png; "dog" is added in the first two. `confronto` =
//          what isSameEntry does after the last write; `scrivi` = what happens before each write.
const prepara = async ({ confronto = async () => { }, scrivi = () => { } } = {}) => {
    const disco = new Map();
    let scritti = 0;
    const cartella = (nome) => {
        const c = { name: nome };
        c.isSameEntry = async (altra) => { if (scritti === 4) await confronto(); return altra === c; };
        c.getFileHandle = async (n) => {
            const p = nome + '/' + n;
            if (n.endsWith('.txt') && !disco.has(p)) throw assente();
            return { getFile: async () => new File([disco.get(p) || ''], n), createWritable: async () => {
                let testo = '';
                return { write: async (x) => { scrivi(p, app); testo += x; }, close: async () => { disco.set(p, testo); scritti++; }, abort: async () => { } };
            } };
        };
        return c;
    };
    const foto = ['10_a', '20_b', '30_c', '40_d'].flatMap(nome => {
        const c = cartella(nome);
        return ['0001', '0002'].map(n => {
            disco.set(nome + '/' + n + '.txt', 'cat,');
            return { id: nome + '/' + n, file: { name: n + '.png' }, thumb: 'blob:finto', tags: ['cat'], originalTags: ['cat'], isTrashed: false, dirHandle: c, width: 1, height: 1 };
        });
    });
    const app = creaApp(foto);
    app.importa();
    await app.attendi();
    app.modifica(p => p.map(i => (/^[12]0_/.test(i.id) ? { ...i, tags: ['cat', 'dog'] } : i)));
    await app.attendi();
    app.notifiche.length = 0;
    // ITALIANO: il pulsante e' spento quando l'ultimo setIsSaving e' true.
    // ENGLISH: the button is off when the last setIsSaving is true.
    const spento = () => { const v = app.eventi.filter(e => e[0] === 'salvando').pop(); return Boolean(v && v[1]); };
    const daSalvare = () => app.stato.images.filter(i => JSON.stringify(i.tags) !== JSON.stringify(i.originalTags)).length;
    const riacceso = async () => { for (let i = 0; i < 400 && spento(); i++) await dorme(10); return !spento(); };
    return { app, disco, spento, daSalvare, riacceso, scritti: () => scritti };
};

console.log('\n--- il confronto delle cartelle dura piu\' di mezzo secondo ---');
{
    let sblocca;
    const fermo = new Promise(ok => { sblocca = ok; });
    const p = await prepara({ confronto: () => fermo });
    const salva = p.app.render().handleSaveChanges();
    for (let i = 0; i < 400 && p.scritti() < 4; i++) await dorme(5);
    dice('premessa: i 4 .txt sono scritti e le foto non sono ancora segnate', [4, 4], [p.scritti(), p.daSalvare()]);
    await dorme(800);
    dice('dopo 800 ms, a confronto non finito, il pulsante e\' ancora spento', true, p.spento());
    // ITALIANO: chi preme Salva appena il pulsante si riaccende: qui, se si e' gia' riacceso, si preme adesso.
    // ENGLISH: who presses Save as soon as the button comes back: here, if it is already back, press now.
    const presto = p.spento() ? null : p.app.render().handleSaveChanges();
    let domanda = false;
    const rispondi = async () => { for (let i = 0; i < 40; i++) { await dorme(5); const d = p.app.stato.confirmDialog; if (d && d.isOpen) { domanda = true; d.onCancel(); return; } } };
    if (presto) await rispondi();
    sblocca();
    await presto;
    dice('il salvataggio riesce', true, await salva);
    dice('finito il confronto il pulsante si riaccende, con niente da salvare', [true, 0], [await p.riacceso(), p.daSalvare()]);
    p.app.notifiche.length = 0;
    const dopo = p.app.render().handleSaveChanges();
    if (!domanda) await rispondi();
    await dopo;
    dice('premuto di nuovo: nessuna domanda «Sovrascrivere?», solo «nessuna modifica»', [false, [t.noChanges]], [domanda, p.app.notifiche.map(x => x[0])]);
}

console.log('\n--- il pulsante si riaccende sempre (non deve cambiare) ---');
{
    const p = await prepara({ confronto: async () => { throw new Error('cartella sparita'); } });
    dice('il confronto da\' errore: salvataggio riuscito, foto segnate, pulsante riacceso', [true, 0, true],
        [await p.app.render().handleSaveChanges(), p.daSalvare(), await p.riacceso()]);
}
{
    const p = await prepara({ scrivi: (f) => { if (f === '20_b/0002.txt') throw new Error('disco pieno'); } });
    dice('una scrittura fallisce: resta da salvare solo quella foto, pulsante riacceso', [false, 1, true],
        [await p.app.render().handleSaveChanges(), p.daSalvare(), await p.riacceso()]);
}
{
    let chiusa = 0;
    const p = await prepara({ scrivi: (f, app) => { app.refs.salvataggioInCartellaRef.current.chiudi = () => { chiusa++; }; } });
    dice('seconda X durante le scritture: si ferma al primo file, la finestra si chiude, pulsante riacceso', [false, 1, 1, true],
        [await p.app.render().handleSaveChanges(), p.scritti(), chiusa, await p.riacceso()]);
}

process.exit(esito());

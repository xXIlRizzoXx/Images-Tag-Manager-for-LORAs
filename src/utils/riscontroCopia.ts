// ITALIANO: COPIA NEGLI APPUNTI CON IL RISCONTRO SUL PULSANTE (pulsanti di copia MCP in src/App.tsx).
//           L'avviso in basso a destra da solo non bastava: chi preme un pulsante guarda il pulsante.
//           Qui la copia vera e propria, che dice anche PERCHE' non e' riuscita, e il tempo del
//           riscontro (2 secondi), che riparte a ogni copia nuova, e lo stato di ogni pulsante (colori,
//           motivo). Il disegno sta in App.tsx.
// ENGLISH: COPY TO THE CLIPBOARD WITH FEEDBACK ON THE BUTTON (MCP copy buttons in src/App.tsx).
//          The notice at the bottom right alone was not enough: whoever presses a button looks at the
//          button. Here the copy itself, which also says WHY it failed, and the feedback time
//          (2 seconds), restarting with every new copy, and the state of each button (colours,
//          reason). The drawing is in App.tsx.

// ITALIANO: `motivo` c'e' solo quando ok e' false. ENGLISH: `motivo` is there only when ok is false.
export type EsitoCopia = { ok: boolean; motivo?: 'vuoto' | 'bloccato' | 'altro' };

export const DURATA_RISCONTRO_MS = 2000;

type Appunti = { writeText: (testo: string) => Promise<void> } | undefined | null;

// ITALIANO: 'vuoto' = niente da copiare (il codice non c'e' ancora); 'bloccato' = il sistema non lascia
//           scrivere negli appunti (finestra non attiva, permesso negato: NotAllowedError); 'altro' =
//           appunti assenti o un altro guasto. Non lancia mai.
// ENGLISH: 'vuoto' = nothing to copy (the token is not there yet); 'bloccato' = the system does not let
//          the page write to the clipboard (window not focused, permission denied: NotAllowedError);
//          'altro' = no clipboard or another fault. It never throws.
export const copiaNegliAppunti = async (testo: string, appunti: Appunti = globalThis.navigator?.clipboard): Promise<EsitoCopia> => {
    if (!String(testo ?? '').length) return { ok: false, motivo: 'vuoto' };
    if (!appunti || typeof appunti.writeText !== 'function') return { ok: false, motivo: 'altro' };
    try {
        await appunti.writeText(testo);
        return { ok: true };
    } catch (e) {
        return { ok: false, motivo: e && (e as { name?: string }).name === 'NotAllowedError' ? 'bloccato' : 'altro' };
    }
};

export type RiscontroCopia = { chiave: string; esito: EsitoCopia; id: number } | null;

// ITALIANO: il motivo di una copia fallita, nella lingua di `testi` (le traduzioni di src/constants.ts).
// ENGLISH: the reason of a failed copy, in the language of `testi` (the translations of src/constants.ts).
export type TestiMotivoCopia = { mcpCopyEmpty: string; mcpCopyDenied: string; mcpCopyFailed: string };
export const testoMotivoCopia = (esito: EsitoCopia, testi: TestiMotivoCopia): string =>
    esito.ok ? '' : esito.motivo === 'vuoto' ? testi.mcpCopyEmpty : esito.motivo === 'bloccato' ? testi.mcpCopyDenied : testi.mcpCopyFailed;

// ITALIANO: lo stato del pulsante di copia `chiave` con il riscontro di adesso: 'normale' se il riscontro
//           e' di un altro pulsante o non c'e', 'riuscita' (verde) o 'fallita' (rosso, con l'esito per il
//           motivo). `classi` va in coda alle classi del pulsante: i colori vincono sui suoi (!). App.tsx
//           disegna i pulsanti solo da qui.
// ENGLISH: the state of the `chiave` copy button with the current feedback: 'normale' if the feedback
//          belongs to another button or there is none, 'riuscita' (green) or 'fallita' (red, with the
//          outcome for the reason). `classi` goes after the button's classes: the colours win over its
//          own (!). App.tsx draws the buttons only from here.
export type AspettoCopia = 'normale' | 'riuscita' | 'fallita';
export const CLASSI_RISCONTRO: Record<AspettoCopia, string> = {
    normale: '',
    riuscita: ' !bg-emerald-600 !border-emerald-600 !text-white',
    fallita: ' !bg-red-600 !border-red-600 !text-white',
};
export const statoPulsanteCopia = (riscontro: RiscontroCopia, chiave: string): { aspetto: AspettoCopia; classi: string; esito: EsitoCopia | null } => {
    const r = riscontro && riscontro.chiave === chiave ? riscontro : null;
    const aspetto: AspettoCopia = !r ? 'normale' : r.esito.ok ? 'riuscita' : 'fallita';
    return { aspetto, classi: CLASSI_RISCONTRO[aspetto], esito: r ? r.esito : null };
};

// ITALIANO: `segna` mostra il riscontro sul pulsante `chiave` e lo toglie dopo `durata`; una copia nuova
//           prima della fine prende il posto della vecchia e fa ripartire il tempo (il vecchio timer
//           non spegne quello nuovo a meta'). `ferma` alla chiusura della pagina.
// ENGLISH: `segna` shows the feedback on the `chiave` button and clears it after `durata`; a new copy
//          before the end replaces the old one and restarts the time (the old timer does not switch the
//          new one off halfway). `ferma` when the page goes away.
export const creaRiscontroCopia = (aggiorna: (r: RiscontroCopia) => void, durata = DURATA_RISCONTRO_MS) => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let prossimo = 1;
    return {
        segna: (chiave: string, esito: EsitoCopia) => {
            if (timer) clearTimeout(timer);
            aggiorna({ chiave, esito, id: prossimo++ });
            timer = setTimeout(() => { timer = null; aggiorna(null); }, durata);
        },
        ferma: () => {
            if (timer) clearTimeout(timer);
            timer = null;
        },
    };
};

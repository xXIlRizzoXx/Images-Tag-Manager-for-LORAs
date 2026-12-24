import { useRef } from 'react';

// ITALIANO: chiusura di una finestra con un clic sullo sfondo scuro, ma SOLO se anche la pressione
//           del mouse e' partita dallo sfondo. Chromium manda il click all'antenato comune dei due
//           elementi di pressione e rilascio: premendo dentro (per esempio per selezionare il testo
//           di una casella) e rilasciando sullo sfondo, il click arrivava allo sfondo e chiudeva la
//           finestra, con il testo scritto perso. La pressione si legge in fase di cattura, cosi'
//           nessun elemento interno la puo' fermare; si chiude al rilascio (click) come prima, quindi
//           il clic non passa a quello che c'e' sotto la finestra.
// ENGLISH: closing a window with a click on the dark backdrop, but ONLY if the mouse press also
//          started on the backdrop. Chromium sends the click to the common ancestor of the press
//          and release elements: pressing inside (e.g. to select the text of a field) and releasing
//          on the backdrop sent the click to the backdrop, which closed the window and lost the
//          typed text. The press is read in the capture phase, so no inner element can stop it; the
//          window still closes on release (click), so the click does not reach what lies beneath.
type EventoSfondo = { target: EventTarget | null; currentTarget: EventTarget | null };

export function gestoriSfondo(premuto: { current: boolean }, chiudi: () => void) {
    return {
        onMouseDownCapture: (e: EventoSfondo) => { premuto.current = e.target === e.currentTarget; },
        onClick: (e: EventoSfondo) => {
            const daSfondo = premuto.current;
            premuto.current = false;
            if (daSfondo && e.target === e.currentTarget) chiudi();
        },
    };
}

export function useChiusuraSfondo(chiudi: () => void) {
    const premuto = useRef(false);
    return gestoriSfondo(premuto, () => { fermaClicDiSeguito(); chiudi(); });
}

// ITALIANO: doppio clic sul pulsante che apre una finestra: il primo clic la apre, il secondo cadeva su quello che
//           adesso sta sotto il puntatore (lo sfondo, che la richiudeva subito; un pulsante che toglie i tag senza
//           chiedere). Da mettere in onClickCapture sullo sfondo: ferma i clic che continuano quello di apertura
//           (detail 2, 3...) fino al primo clic nuovo (detail 1, o 0 da tastiera), e riparte a ogni apertura.
//           Niente limite di tempo: in Windows la velocita' del doppio clic si puo' cambiare. E' la regola di
//           ignoraClicDiApertura in Lightbox.tsx, per le finestre scritte dentro App, dove il ref non riparte da solo.
// ENGLISH: double click on the button that opens a window: the first click opens it, the second landed on whatever is
//          now under the pointer (the backdrop, which closed it at once; a button that removes tags without asking).
//          To be put in onClickCapture on the backdrop: it stops the clicks that continue the opening one
//          (detail 2, 3...) up to the first new click (detail 1, or 0 from the keyboard), and starts over at every
//          opening. No time limit: the double-click speed can be changed in Windows. It is the rule of
//          ignoraClicDiApertura in Lightbox.tsx, for the windows written inside App, where the ref does not start over.
type EventoClic = { detail: number; stopPropagation(): void; preventDefault(): void };

export function useIgnoraClicDiApertura(aperta: boolean) {
    const clicNuovo = useRef(false);
    if (!aperta) clicNuovo.current = false;
    return (e: EventoClic) => {
        if (clicNuovo.current || e.detail <= 1) { clicNuovo.current = true; return; }
        e.stopPropagation();
        e.preventDefault();
    };
}

// ITALIANO: il caso opposto: un pulsante che CHIUDE la sua finestra. Il secondo clic di un doppio clic cadeva su quello che
//           stava sotto (una foto della galleria, che si apriva; la x di un tag, che spariva). Da chiamare nell'onClick di
//           quel pulsante: ferma su tutta la pagina i clic che continuano quello (detail 2, 3...) fino al primo clic nuovo
//           (detail 1, o 0 da tastiera), che passa. La finestra non c'e' piu', quindi l'ascoltatore sta su window; se ce
//           n'e' gia' uno basta quello.
// ENGLISH: the opposite case: a button that CLOSES its window. The second click of a double click landed on what lay
//          underneath (a gallery photo, which opened; the x of a tag, which vanished). To be called in that button's
//          onClick: it stops on the whole page the clicks that continue that one (detail 2, 3...) up to the first new
//          click (detail 1, or 0 from the keyboard), which goes through. The window is gone, so the listener is on
//          window; if there is one already, that is enough.
let fermoAttivo = false;

export function fermaClicDiSeguito() {
    if (fermoAttivo) return;
    fermoAttivo = true;
    const ascolta = (e: MouseEvent) => {
        if (e.detail > 1) {
            e.stopPropagation();
            e.preventDefault();
            return;
        }
        fermoAttivo = false;
        window.removeEventListener('click', ascolta, true);
    };
    window.addEventListener('click', ascolta, true);
}

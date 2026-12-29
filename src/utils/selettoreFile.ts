// ITALIANO: UNA FINESTRA DI SCELTA DEL FILE ALLA VOLTA. Il motore del programma rifiuta la seconda (NotAllowedError):
//           con un doppio clic sul pulsante usciva l'avviso rosso «Impossibile leggere/salvare il file», anche se
//           il file si apriva bene o si premeva Annulla. Qui la seconda richiesta vale come un Annulla (AbortError), che
//           chi chiama gia' ignora. Il segno copre solo l'attesa della scelta, non la lettura o la scrittura dopo: un
//           permesso negato davvero (lo stesso NotAllowedError) si dice ancora. Uno solo per tutti i pulsanti, come nel motore.
// ENGLISH: ONE FILE PICKER AT A TIME. The program's engine refuses the second one (NotAllowedError): with a double click
//          on the button the red notice "Could not read/save the file" came up, even when the file opened fine or Cancel
//          was pressed. Here the second request counts as a Cancel (AbortError), which the callers already ignore.
//          The mark only covers the wait for the choice, not the read or write after it: a permission really denied (the
//          same NotAllowedError) is still reported. A single one for all the buttons, as in the engine.
let aperto = false;

export const unSelettoreAllaVolta = async <T>(apri: () => Promise<T>): Promise<T> => {
    if (aperto) throw new DOMException('File picker already open', 'AbortError');
    aperto = true;
    try { return await apri(); } finally { aperto = false; }
};

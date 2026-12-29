/******************************************************************************
*******************************************************************************
**                                                                            **
**  ITALIANO: SCRIVE UN FILE SCELTO CON LA FINESTRA "SALVA" DI WINDOWS         **
**  Sta fuori dai componenti perche' lo usano sia l'app sia l'editor dei      **
**  file di tag, e le prove lo possono eseguire da solo.                      **
**                                                                            **
**  ENGLISH: WRITES A FILE PICKED WITH THE WINDOWS "SAVE" DIALOG              **
**  It lives outside the components because both the app and the tag file      **
**  editor use it, and the tests can run it on its own.                       **
**                                                                            **
*******************************************************************************
*******************************************************************************/

// ITALIANO: la finestra "Salva" crea (o svuota) il file scelto appena si conferma, prima che il programma
//   scriva: se poi la scrittura fallisce (disco pieno, antivirus che tiene il file) restava li' un file da
//   0 byte, e un .txt vuoto accanto a una foto ferma Kohya. La scrittura si annulla (abort: close()
//   salverebbe un file a meta') e il file si toglie, ma solo se e' davvero vuoto. Solo per un file appena
//   scelto nella finestra: un file gia' aperto non e' stato svuotato e non va mai tolto.
//   Restituisce null se ha scritto, altrimenti l'errore; `vuotato` = del file scelto non resta il contenuto.
//   E' la stessa pulizia dell'esportazione .zip (exportAllAsZip), che scrive a pezzi e la fa da se'.
// ENGLISH: the "Save" dialog creates (or empties) the chosen file as soon as it is confirmed, before the app
//   writes: when the write then fails (disk full, antivirus holding the file) a 0-byte file was left there,
//   and an empty .txt next to a photo stops Kohya. The write is discarded (abort: close() would save half a
//   file) and the file removed, but only when it really is empty. Only for a file just picked in the dialog:
//   an already open file was not emptied and must never be removed.
//   Returns null when it wrote, otherwise the error; `vuotato` = the chosen file's content is gone.
//   It is the same clean-up as the .zip export (exportAllAsZip), which writes in chunks and does its own.
export const scriviFileScelto = async (handle: any, contenuto: string | Uint8Array): Promise<{ errore: any; vuotato: boolean } | null> => {
    let writable: any = null;
    try {
        writable = await handle.createWritable();
        await writable.write(contenuto);
        await writable.close();
        return null;
    } catch (errore) {
        // ITALIANO: abort() dopo un close() fallito puo' fallire a sua volta: si ignora.
        // ENGLISH: abort() after a failed close() may fail in turn: it is ignored.
        if (writable) { try { await writable.abort(); } catch (_) { } }
        let vuotato = false;
        try {
            const rimasto = typeof handle.getFile === 'function' ? await handle.getFile() : null;
            vuotato = !!rimasto && rimasto.size === 0;
            if (vuotato && typeof handle.remove === 'function') await handle.remove();
        } catch (_) { }
        return { errore, vuotato };
    }
};

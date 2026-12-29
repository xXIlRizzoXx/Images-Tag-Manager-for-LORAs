/******************************************************************************
*******************************************************************************
**                                                                            **
**  ITALIANO: TIPI PER IL BRIDGE ELECTRON                                     **
**  Dichiarazioni TypeScript per le API esposte da preload.cjs su window.     **
**                                                                            **
**  ENGLISH: TYPES FOR THE ELECTRON BRIDGE                                    **
**  TypeScript declarations for the APIs preload.cjs exposes on window.       **
**                                                                            **
*******************************************************************************
*******************************************************************************/

export interface ElectronSecureStorage {
    get: (key: string) => Promise<string>;
    set: (key: string, value: string) => Promise<boolean>;
    delete: (key: string) => Promise<boolean>;
}

// ITALIANO: rispecchia ESATTAMENTE ciò che preload.cjs espone su window.electronAPI. Prima
//           dichiarava solo 3 dei 6 metodi, quindi cestino, lettura .txt e apertura link erano
//           completamente senza tipi.
// ENGLISH: mirrors EXACTLY what preload.cjs exposes on window.electronAPI. It used to declare only
//          3 of the 6 methods, so trash, sidecar reading and link opening were completely untyped.
export interface TrashResult {
    ok: boolean;
    trashed: number;
    failed: number;
    // ITALIANO: esito FILE PER FILE, nello stesso ordine dei percorsi passati.
    //   'ok' nel Cestino di Windows (o gia' assente) · 'rifiutato' canale non applicabile
    //   (cartella di rete o estensione non ammessa) · 'errore' c'e' ma non si e' spostato.
    // ENGLISH: outcome FILE BY FILE, in the same order as the paths passed in.
    //   'ok' in the Windows Recycle Bin (or already gone) · 'rifiutato' channel not applicable
    //   (network folder or extension not allowed) · 'errore' present but could not be moved.
    results: Array<'ok' | 'rifiutato' | 'errore'>;
}

export interface WriteSidecarResult {
    ok: boolean;
    written: number;
    failed: number;
    // ITALIANO: esito per ogni file, NELLO STESSO ORDINE degli item passati (true = scritto)
    // ENGLISH: per-file outcome, IN THE SAME ORDER as the passed items (true = written)
    results: boolean[];
}

export interface ElectronAPI {
    isElectron: true;
    getAppVersion: () => Promise<string>;
    persistLang: (lang: string) => Promise<boolean>;
    // ITALIANO: true una volta sola se la pagina e' stata ricaricata dopo un crollo del suo processo.
    // ENGLISH: true only once when the page was reloaded after its process crashed.
    takeCrashNotice: () => Promise<boolean>;
    // ITALIANO: copia su file del backup anti-crash (vedi src/utils/backupFile.ts).
    // ENGLISH: file copy of the crash backup (see src/utils/backupFile.ts).
    readCrashBackup: () => Promise<string | null>;
    writeCrashBackup: (valore: string | null) => Promise<boolean>;
    secureStorage: ElectronSecureStorage;
    getPathForFile: (file: File) => string;
    // ITALIANO: vero se almeno una delle foto sta nella cartella temporanea di Windows.
    // ENGLISH: true if at least one of the photos sits in the Windows temporary folder.
    isInTempFolder: (paths: string[]) => Promise<boolean>;
    readSidecarTags: (paths: string[]) => Promise<Array<{ name: string; content?: string; dir?: string; skipped?: boolean }>>;
    writeSidecarTags: (items: Array<{ imagePath: string; content: string }>) => Promise<WriteSidecarResult>;
    trashFiles: (paths: string[]) => Promise<TrashResult>;
    restoreTrashed: (paths: string[], finoA?: number, daQuando?: number) => Promise<{ ok: boolean; restored: number; results: { percorso: string; esito: string }[] }>;
    beginFolderPick: () => Promise<boolean>;
    // ITALIANO: le prove di cosa la pagina ha appena letto. Il processo principale risponde con un
    //           percorso solo se una cartella contiene davvero quei file. Un elenco vuoto chiude la
    //           finestra di registrazione senza chiedere niente (scelta annullata).
    // ENGLISH: proof of what the page just read. The main process answers with a path only if a
    //          folder really holds those files. An empty list closes the recording window without
    //          asking for anything (pick aborted).
    takePickedFolderPath: (proofs: Array<{ rel: string; name: string; size: number; mtime: number }>) => Promise<string>;
    /** ITALIANO: la cartella scelta o trascinata e' protetta e resta chiusa; restituisce la funzione che smette di ascoltare. `eCartella` e' falso quando il rifiuto riguarda un file.
     *  ENGLISH: the picked or dropped folder is protected and stays closed; returns the unsubscribe function. `eCartella` is false when the refusal is about a file. */
    onFolderRestricted: (cb: (eCartella?: boolean) => void) => () => void;
    openExternal: (url: string) => Promise<boolean>;

    /** ITALIANO: null = niente di nuovo, nessuna rete, o controllo non acconsentito.
     *  ENGLISH: null = nothing new, no network, or the check was never agreed to. */
    checkForUpdate: () => Promise<{ versione: string; pagina: string } | null>;

    /** ITALIANO: server MCP per le AI esterne (spento di serie, solo 127.0.0.1, con codice segreto).
     *  ENGLISH: MCP server for external AIs (off by default, 127.0.0.1 only, with a secret token). */
    mcp: ElectronMcp;
}

// ITALIANO: `errore`: '' = nessuno; 'porta' = porta gia' usata da un altro programma;
//           'avvio' = il server non e' partito; 'salvataggio' = impostazione non salvata.
// ENGLISH: `errore`: '' = none; 'porta' = port already used by another program; 'avvio' = the
//          server did not start; 'salvataggio' = setting not saved.
export interface McpStatus {
    acceso: boolean;
    attivo: boolean;
    porta: number;
    codice: string;
    errore: '' | 'porta' | 'avvio' | 'salvataggio';
    /** ITALIANO: ultimo contatto di un'AI col codice giusto, in ms (0 = nessuno da quando il server e' partito).
     *  ENGLISH: last contact from an AI with the right token, in ms (0 = none since the server started). */
    ultimoContatto?: number;
    /** ITALIANO: il ponte dell'estensione per Claude Desktop visto dal server in questa sessione del
     *  programma (impronta '' = un ponte di prima della 2.0.4), null se non se n'e' visto nessuno.
     *  ENGLISH: the Claude Desktop extension bridge seen by the server in this program session
     *  (fingerprint '' = a bridge older than 2.0.4), null if none was seen. */
    ponte?: { impronta: string; visto: number } | null;
}
export interface McpRichiesta {
    id: number;
    strumento: string;
    argomenti: Record<string, unknown>;
}
export interface ElectronMcp {
    getStatus: () => Promise<McpStatus>;
    setEnabled: (acceso: boolean) => Promise<McpStatus>;
    newToken: () => Promise<McpStatus>;
    /** ITALIANO: restituisce la funzione che smette di ascoltare. ENGLISH: returns the unsubscribe function. */
    onRequest: (cb: (richiesta: McpRichiesta) => void) => () => void;
    respond: (id: number, risposta: unknown) => void;
    /** ITALIANO: restituisce la funzione che smette di ascoltare. ENGLISH: returns the unsubscribe function. */
    onStatus: (cb: (stato: McpStatus) => void) => () => void;
}

declare global {
    interface Window {
        electronAPI?: ElectronAPI;
        showDirectoryPicker?: (options?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
    }
}

export {};

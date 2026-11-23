import ponte from '../../electron/claude-bridge.cjs?raw';

export const NOME_FILE_ESTENSIONE = 'images-tag-manager.mcpb';

// ITALIANO: il manifest del file .mcpb. Il codice segreto NON sta qui: lo chiede Claude
//           all'installazione e lo conserva lui, quindi il file si puo' tenere e passare senza rischi.
// ENGLISH: the manifest of the .mcpb file. The secret token is NOT here: Claude asks for it on
//          install and keeps it, so the file can be kept and passed around safely.
export const manifestEstensione = (versione: string, indirizzo: string) => ({
    manifest_version: '0.3',
    name: 'images-tag-manager',
    display_name: 'Images Tag Manager for LORAs',
    version: versione,
    description: 'Lets Claude see the photos open in Images Tag Manager for LORAs and change their tags.',
    author: { name: 'xXIlRizzoXx', url: 'https://github.com/xXIlRizzoXx' },
    repository: { type: 'git', url: 'https://github.com/xXIlRizzoXx/Images-Tag-Manager-for-LORAs' },
    license: 'MIT',
    server: {
        type: 'node',
        entry_point: 'server/index.js',
        mcp_config: {
            command: 'node',
            args: ['${__dirname}/server/index.js'],
            env: { ITM_URL: indirizzo, ITM_TOKEN: '${user_config.token}' },
        },
    },
    user_config: {
        token: {
            type: 'string',
            title: 'Secret token',
            description: 'Copy it from Images Tag Manager for LORAs: Settings, MCP server.',
            sensitive: true,
            required: true,
        },
    },
    tools_generated: true,
    compatibility: { platforms: ['win32', 'darwin', 'linux'], runtimes: { node: '>=16.0.0' } },
});

// ITALIANO: l'impronta del ponte che il programma salverebbe oggi: i primi 16 caratteri dello SHA-256
//           del testo del ponte, gli stessi che il ponte calcola sul proprio file e manda in
//           X-ITM-Bridge (electron/claude-bridge.cjs). Il file nel .mcpb e' questo testo in UTF-8.
// ENGLISH: the fingerprint of the bridge the program would save today: the first 16 characters of
//          the SHA-256 of the bridge's text, the same the bridge computes on its own file and sends
//          in X-ITM-Bridge (electron/claude-bridge.cjs). The file in the .mcpb is this text in UTF-8.
export const improntaPonte = async (testo: string = ponte): Promise<string> => {
    const hash = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(testo)));
    return Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
};

// ITALIANO: va detto di salvare di nuovo l'estensione? `visto` e' il ponte che il server ha
//           riconosciuto (null: nessun ponte, per esempio mcp-remote, Claude Code o Cursor). Un ponte
//           di prima della 2.0.4 non manda l'impronta (impronta vuota): e' vecchio di sicuro. Finche'
//           l'impronta del programma non e' pronta (`attuale` null) un ponte che la manda non si giudica.
// ENGLISH: should the user be told to save the extension again? `visto` is the bridge the server
//          recognised (null: no bridge, e.g. mcp-remote, Claude Code or Cursor). A bridge older than
//          2.0.4 sends no fingerprint (empty fingerprint): it is surely old. Until the program's own
//          fingerprint is ready (`attuale` null) a bridge that sends one is not judged.
export const ponteDaAggiornare = (visto: { impronta: string } | null | undefined, attuale: string | null): boolean => {
    if (!visto) return false;
    if (!visto.impronta) return true;
    return attuale !== null && visto.impronta !== attuale;
};

// ITALIANO: un .mcpb e' uno ZIP con manifest.json alla radice.
// ENGLISH: a .mcpb is a ZIP with manifest.json at its root.
export const creaEstensioneClaude = async (versione: string, indirizzo: string): Promise<Uint8Array> => {
    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    zip.file('manifest.json', JSON.stringify(manifestEstensione(versione, indirizzo), null, 2));
    zip.file('server/index.js', ponte);
    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
};

/* ITALIANO: PROVA DELLA NOTA DI set_tags, add_tags E remove_tags QUANDO NESSUNA FOTO CAMBIA
   Un'AI aggiunge un tag che la foto ha gia', sbaglia l'id, toglie un tag che non c'e' o una trigger word:
   la risposta diceva `changed: 0` e insieme «Changed in the program only, not saved to disk yet: ...presses
   "Save Changes"». L'AI poteva riferire una modifica mai fatta e mandare l'utente a salvare. Ora la nota
   dice che non e' cambiato niente, solo per QUESTA chiamata: altre modifiche possono essere ancora da salvare.
   Se almeno una foto cambia la nota resta quella di sempre, anche con un id sbagliato insieme.
   Si esegue l'eseguiStrumentoMcp VERO di src/utils/mcpBridge.ts con foto finte.
   Uso:  node scripts/test-mcp-tag-note-no-change.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE NOTE OF set_tags, add_tags AND remove_tags WHEN NO PHOTO CHANGES
   An AI adds a tag the photo already has, gets the id wrong, removes a tag that is not there or a trigger
   word: the answer said `changed: 0` together with "Changed in the program only, not saved to disk yet:
   ...presses "Save Changes"". The AI could report a change never made and send the user to save. Now the
   note says nothing changed, for THIS call only: other changes may still be unsaved. When at least one photo
   changes the note stays the usual one, also with a wrong id alongside.
   The REAL eseguiStrumentoMcp of src/utils/mcpBridge.ts runs with fake photos.
   Usage:  node scripts/test-mcp-tag-note-no-change.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { creaControlli } from './main-harness.mjs';

const { dice, esito } = creaControlli();
const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const uscita = await esbuild.build({ entryPoints: [path.join(radice, 'src/utils/mcpBridge.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent' });
const B = await import('data:text/javascript;base64,' + Buffer.from(uscita.outputFiles[0].text).toString('base64'));

const chiama = async (strumento, args) => {
    let foto = [{ id: 'a', file: { name: 'a.png' }, tags: ['ohwx', 'Smile'], originalTags: ['ohwx', 'Smile'] }];
    let applicate = 0;
    const r = await B.eseguiStrumentoMcp(strumento, args, {
        foto: () => foto, trigger: () => ['ohwx'], immagine: async () => null,
        applica: (nuovi) => { applicate++; foto = foto.map(f => (nuovi.has(f.id) ? { ...f, tags: nuovi.get(f.id) } : f)); },
    });
    return { ...r.risultato, applicate };
};
const SALVA = 'Changed in the program only, not saved to disk yet: the user reviews them and presses "Save Changes".';

console.log('\n--- nessuna foto cambia: la nota lo dice ---');
for (const [nome, strumento, args, altro] of [
    ['add_tags di un tag gia\' presente (altre maiuscole)', 'add_tags', { ids: ['a'], tags: ['smile'] }, { unchanged: 1 }],
    ['add_tags con l\'id sbagliato', 'add_tags', { ids: ['zzz'], tags: ['cat'] }, { unchanged: 0, not_found: ['zzz'] }],
    ['remove_tags di un tag che la foto non ha', 'remove_tags', { ids: ['a'], tags: ['dog'] }, { unchanged: 1 }],
    ['remove_tags di una trigger word', 'remove_tags', { ids: ['a'], tags: ['ohwx'] }, { unchanged: 1, trigger_words_kept: ['ohwx'] }],
    ['set_tags con gli stessi tag', 'set_tags', { id: 'a', tags: ['Smile'] }, { unchanged: 1 }],
    ['set_tags con l\'id sbagliato', 'set_tags', { id: 'zzz', tags: ['cat'] }, { unchanged: 0, not_found: ['zzz'] }],
]) {
    const { note, ...resto } = await chiama(strumento, args);
    dice(nome, { changed: 0, ...altro, applicate: 0 }, resto);
    dice('...la nota comincia con "Nothing changed" e parla solo di questa chiamata', [true, false, true], [/^Nothing changed/.test(note), note.includes('Changed in the program only'), /this call/i.test(note)]);
}

console.log('\n--- quello che NON deve cambiare: almeno una foto cambia ---');
{
    const una = await chiama('add_tags', { ids: ['a'], tags: ['cat'] });
    dice('una foto cambia: la nota di sempre', [1, SALVA, 1], [una.changed, una.note, una.applicate]);
    const mista = await chiama('add_tags', { ids: ['a', 'zzz'], tags: ['cat'] });
    dice('...anche con un id sbagliato insieme', [1, ['zzz'], SALVA], [mista.changed, mista.not_found, mista.note]);
    const tolta = await chiama('remove_tags', { ids: ['a'], tags: ['Smile', 'ohwx'] });
    dice('...e con una trigger word non tolta insieme', [1, ['ohwx'], SALVA], [tolta.changed, tolta.trigger_words_kept, tolta.note]);
}

process.exit(esito());

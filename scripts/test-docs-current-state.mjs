/* ITALIANO: PROVA CHE DUE DOCUMENTI DICANO LO STATO VERO
   - README: la parte "Where your data lives" deve dire che disinstallare (o cancellare la versione
     portable) non toglie la cartella dei dati, cosa ci resta e come toglierla.
   - STATO-SVILUPPO.md: niente "non ancora costruita" per la 2.0.3, niente velo del trascinamento
     fra i traguardi da fare (chiuso, vedi test-drop-overlay-esc.mjs), e i file finali sono tre
     (package.json fa installer, portable .exe e portable .zip).
   - STATO-SVILUPPO.md, traguardi 124 e 123: con le foto caricate la trigger tolta esce da tutte, anche
     dove era scritta a mano; e la 2.0.4 e' compilata, non "non ancora compilata".
   Uso: node scripts/test-docs-current-state.mjs

   ENGLISH: TEST THAT TWO DOCUMENTS TELL THE CURRENT STATE
   - README: "Where your data lives" must say that uninstalling (or deleting the portable copy)
     does not remove the data folder, what stays there and how to remove it.
   - STATO-SVILUPPO.md: no "not built yet" for 2.0.3, no drop-overlay item among the to-do
     milestones (closed, see test-drop-overlay-esc.mjs), and three final files (package.json
     builds installer, portable .exe and portable .zip).
   - STATO-SVILUPPO.md, milestones 124 and 123: removing a trigger word with photos loaded takes it off
     every photo, also where it was typed by hand; and 2.0.4 is compiled, not "not compiled yet".
   Usage: node scripts/test-docs-current-state.mjs */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let problems = 0;
let checks = 0;
function check(ok, msg) {
  checks++;
  if (!ok) { problems++; console.log('PROBLEMA: ' + msg); }
}

// README
const readme = readFileSync(join(root, 'README.md'), 'utf8');
const start = readme.indexOf('### Where your data lives');
check(start >= 0, 'README: manca la sezione "Where your data lives"');
const end = readme.indexOf('\n---', start);
const section = readme.slice(start, end < 0 ? undefined : end);
check(/uninstall/i.test(section), 'README: la sezione dei dati non parla della disinstallazione');
check(/portable/i.test(section) && /delet/i.test(section), 'README: la sezione dei dati non parla della versione portable cancellata');
check(/AI key/i.test(section) && /token/i.test(section) && /backup/i.test(section),
  'README: la sezione dei dati non dice che restano la chiave AI, il token MCP e il backup');
check(/%APPDATA%\\images-tag-manager/.test(section), 'README: la sezione dei dati non nomina la cartella');

// STATO-SVILUPPO.md (tracciato da git)
const statoPath = join(root, 'STATO-SVILUPPO.md');
check(existsSync(statoPath), 'STATO-SVILUPPO.md mancante');
if (existsSync(statoPath)) {
  const stato = readFileSync(statoPath, 'utf8');
  const versionLine = stato.split(/\r?\n/).find((l) => l.startsWith('**Versione attuale:**')) ?? '';
  check(!/non ancora costruita/.test(versionLine), 'STATO: la 2.0.3 risulta "non ancora costruita"');
  const todoStart = stato.indexOf('## ⏳ Traguardi da fare');
  const todoEnd = stato.indexOf('\n---', todoStart);
  const todo = stato.slice(todoStart, todoEnd < 0 ? undefined : todoEnd);
  check(todoStart >= 0, 'STATO: manca la tabella dei traguardi da fare');
  check(!/velo del trascinamento/i.test(todo), 'STATO: il velo del trascinamento e\' ancora fra i traguardi da fare');
  check(/Tradurre il dizionario dei tag/.test(todo), 'STATO: la voce vicina (dizionario) deve restare fra i da fare');
  check(!/due file finali/.test(stato), 'STATO: dice ancora "i due file finali"');
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const targets = (pkg.build?.win?.target ?? []).map((t) => (typeof t === 'string' ? t : t.target));
  check(targets.length === 3 ? /tre file finali/.test(stato) : true, `STATO: i file finali sono ${targets.length} (${targets.join(', ')})`);

  // ITALIANO: si guarda solo il blocco di ogni traguardo: per una novita' piu' recente «non ancora in una
  //           versione compilata» puo' essere vero, e cercarlo in tutto il file la boccerebbe.
  // ENGLISH: only the block of each milestone is checked: for a newer item "not in a compiled version yet"
  //          can be true, and looking for it in the whole file would reject it.
  const traguardo = (n) => {
    const da = stato.indexOf(`(traguardo ${n},`);
    const a = stato.indexOf('(traguardo ', da + 1);
    return da < 0 ? '' : stato.slice(da, a < 0 ? undefined : a).replace(/\s+/g, ' ');
  };
  const t124 = traguardo(124);
  check(/add_trigger_words/.test(t124), 'STATO: non trovo il traguardo 124 (strumenti delle trigger)');
  check(!/togliendola restano i tag uguali/.test(t124), 'STATO, 124: dice che togliendo la trigger restano i tag scritti a mano, ma con le foto caricate escono');
  check(/[Cc]on le foto caricate toglierla la leva da tutte le foto, anche dove era scritta a mano/.test(t124), 'STATO, 124: non dice che con le foto caricate la trigger tolta esce da tutte le foto');
  check(/a galleria vuota[^.;]*restano i tag uguali scritti a mano/.test(t124), 'STATO, 124: i tag scritti a mano restano solo a galleria vuota, e non lo dice');
  for (const n of [124, 123, 122]) {
    const blocco = traguardo(n);
    check(blocco !== '' && !/non ancora compilata|build nuova|build 2\.0\.4/.test(blocco), `STATO, ${n}: dice che la 2.0.4 e' ancora da compilare`);
  }
  check(!/non ancora in una versione compilata e pubblicata/.test(versionLine), 'STATO: la riga della versione dice che la 2.0.4 non e\' compilata');
}

// ITALIANO: il modulo delle segnalazioni di bug su GitHub: alla domanda «Which build?» c'e' una scelta per
//           ogni file pubblicato (installer, portable .exe, portable .zip), piu' «Not sure». Con solo
//           «Installer / Portable» chi usava lo .zip non aveva una scelta giusta.
// ENGLISH: the GitHub bug report form: the "Which build?" question has one choice per published file
//          (installer, portable .exe, portable .zip), plus "Not sure". With only "Installer / Portable"
//          whoever used the .zip had no right choice.
const bugPath = join(root, '.github', 'ISSUE_TEMPLATE', 'bug.yml');
check(existsSync(bugPath), '.github/ISSUE_TEMPLATE/bug.yml mancante');
if (existsSync(bugPath)) {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const targets = (pkg.build?.win?.target ?? []).map((t) => (typeof t === 'string' ? t : t.target));
  const bug = readFileSync(bugPath, 'utf8');
  const blocco = /^\s*id: build\s*$([\s\S]*?)^\s*validations:/m.exec(bug);
  const scelte = blocco ? [...blocco[1].matchAll(/^\s*- (.+?)\s*$/gm)].map((m) => m[1]) : [];
  const file = scelte.filter((s) => s !== 'Not sure');
  check(blocco !== null, 'bug.yml: manca il menu "id: build"');
  check(file.length === targets.length, `bug.yml: "Which build?" ha ${file.length} scelte (${file.join(', ')}) per ${targets.length} file pubblicati (${targets.join(', ')})`);
  check(file.some((s) => /\.zip/.test(s)) === targets.includes('zip'), 'bug.yml: "Which build?" non ha una scelta per lo .zip');
  check(scelte[scelte.length - 1] === 'Not sure', 'bug.yml: "Not sure" deve restare l\'ultima scelta');
}

if (problems) {
  console.log(`PROBLEMI: ${problems} (${checks} controlli)`);
  process.exit(1);
}
console.log(`OK: ${checks} controlli`);

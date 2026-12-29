// ITALIANO: dalla release dopo la 2.0.5 il server MCP non e' piu' in Beta; gli strumenti AI (Gemini) si'.
//           Controlla l'etichetta nelle Impostazioni e sulle schede del README.
// ENGLISH:  from the release after 2.0.5 the MCP server is no longer in beta; the AI tools (Gemini) still are.
//           Checks the badge in Settings and on the README cards.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
const cards = fs.readFileSync(path.join(root, 'scripts/make-feature-cards.mjs'), 'utf8');
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };

// the heading of a Settings section: from its icon to its question-mark button
const heading = (icon, help) => {
    const end = app.indexOf(`{tastoAiuto('${help}')}`);
    const start = end < 0 ? -1 : app.lastIndexOf(`<${icon} size={16}`, end);
    return start < 0 ? null : app.slice(start, end);
};
const mcp = heading('Plug', 'mcp');
const ai = heading('Sparkles', 'ai');
check(mcp !== null && mcp.includes('t.mcpTitle'), 'MCP heading found in Settings');
check(mcp !== null && !/beta/i.test(mcp), 'MCP heading has no beta badge');
check(ai !== null && ai.includes('t.aiBeta') && ai.includes('t.aiBetaHint'), 'AI tools heading keeps the beta badge and its hint');

const card = (name) => cards.split(/\n {4}\{\r?\n/).find((b) => b.includes(`nome: '${name}'`)) ?? null;
for (const n of ['17-mcp', '19-mcp-light', '20-claude-desktop']) {
    const b = card(n);
    check(b !== null && !b.includes("badge: 'BETA'"), `card ${n}: no BETA badge`);
}
for (const n of ['12-ai', '16-ai-models']) {
    const b = card(n);
    check(b !== null && b.includes("badge: 'BETA'"), `card ${n}: keeps the BETA badge`);
}
if (failed) { console.error(`${failed} failed`); process.exit(1); }

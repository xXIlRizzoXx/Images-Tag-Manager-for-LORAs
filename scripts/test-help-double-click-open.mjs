/* ITALIANO: PROVA DEL DOPPIO CLIC SUI PULSANTI CHE APRONO LA FINESTRA DI AIUTO
   I tre ingressi: un «?», «Collega Claude Desktop» e l'interruttore del server MCP la prima volta. Il primo clic
   apriva la spiegazione, e il secondo, caduto sullo sfondo appena comparso, la richiudeva; quella del server MCP
   (che dice dove vanno le foto) non si riapriva piu' da sola. Ora vale la regola delle altre finestre: i clic che
   continuano quello di apertura (detail 2, 3...) si ignorano fino al primo clic nuovo, a ogni apertura.
   In fondo, la regola per tutte: ogni finestra che si chiude dallo sfondo ha una di quelle guardie.
   React VERO su un DOM finto (click-harness.mjs), con pulsanti, hook e sfondo VERI ritagliati da src/App.tsx.
   Uso:  node scripts/test-help-double-click-open.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE DOUBLE CLICK ON THE BUTTONS THAT OPEN THE HELP WINDOW
   The three ways in: a "?", "Connect Claude Desktop" and the MCP server switch the first time. The first click
   opened the explanation, and the second, landing on the backdrop just shown, closed it again; the MCP server one
   (which says where the photos go) never opened by itself again. Now the other windows' rule applies: the clicks
   that continue the opening one (detail 2, 3...) are ignored up to the first new click, at every opening.
   At the end, the rule for them all: every window that closes from its backdrop has one of those guards.
   REAL React on a fake DOM (click-harness.mjs), with the REAL buttons, hooks and backdrop cut out of src/App.tsx.
   Usage:  node scripts/test-help-double-click-open.mjs      (exits with code 1 if anything is off) */

import fs from 'node:fs';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';
import { montaProgramma, clic, radice } from './click-harness.mjs';

const { dice, esito } = creaControlli();
const leggi = (f) => fs.readFileSync(path.join(radice, f), 'utf8').replace(/\r\n/g, '\n');
const app = leggi('src/App.tsx');
const taglia = (nome, regola) => {
    const m = regola.exec(app);
    if (!m) { console.log(`NO  ${nome}: non trovato in src/App.tsx`); process.exit(1); }
    return m[1];
};
const sfondoVero = taglia('lo sfondo dell\'aiuto', /\{aiuto && \(\n\s*(<div ref=\{aiutoRef\}[\s\S]*?animate-in fade-in`\}>)/);
const hook = [...app.matchAll(/^    const \w*Aiuto = use(?:ChiusuraSfondo|IgnoraClicDiApertura)\(.*\);$/gm)].map(m => m[0]).join('\n');
const interruttore = taglia('l\'interruttore del server MCP', /<AppleToggle checked=\{!!mcpStato\?\.acceso\} onChange=(\{\(v: boolean\) => \{[\s\S]*?\n {52}\}\}) colorClass/);
const guida = taglia('il pulsante della guida', /<button data-mcp-guida-claude onClick=(\{[^\n]*?\}) className/);
const domanda = taglia('il tasto «?»', /const tastoAiuto = [\s\S]*?onClick=(\{\(e\) => \{[^\n]*\}\})\n/);

const nota = {};
globalThis.localStorage = { getItem: k => (k in nota ? nota[k] : null), setItem: (k, v) => { nota[k] = String(v); }, removeItem: k => { delete nota[k]; } };
const { stato, tutti } = await montaProgramma(`
import React, { useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { AppleToggle } from './src/components/ui.tsx';
import { useChiusuraSfondo, useIgnoraClicDiApertura, fermaClicDiSeguito } from './src/utils/backdropClose.ts';
export const stato: any = {};
function Programma() {
    const isDarkMode = true, quale: any = 'ai', aiutoRef = useRef<any>(null);
    const [aiuto, setAiuto] = useState<any>(null);
    const [mcpStato, setMcpStato] = useState<any>({ acceso: false });
    const cambiaMcp = (v: boolean) => setMcpStato({ acceso: v });
${hook}
    Object.assign(stato, { aiuto, acceso: mcpStato.acceso, azzera: () => { setAiuto(null); setMcpStato({ acceso: false }); } });
    return <div>
        <div id="interruttore"><AppleToggle checked={!!mcpStato?.acceso} onChange=${interruttore} /></div>
        <button id="guida" onClick=${guida}>x</button>
        <button id="domanda" onClick=${domanda}>?</button>
        {aiuto && (${sfondoVero}<button id="chiudi" onClick={() => { fermaClicDiSeguito(); setAiuto(null); }}>x</button></div>)}
    </div>;
}
export const monta = (c: any) => createRoot(c).render(<Programma />);`);
const uno = (id) => tutti(n => n.attr.id === id)[0];
const sfondo = () => tutti(n => /fixed inset-0/.test(n.attr.class || ''))[0];
const premi = async (nodo, detail) => { if (nodo) await clic(nodo, detail); };

for (const [nome, ingresso, quale] of [
    ['l\'interruttore del server MCP, la prima volta', () => uno('interruttore').firstChild, 'mcp'],
    ['«Collega Claude Desktop»', () => uno('guida'), 'claudeDesktop'],
    ['«?»', () => uno('domanda'), 'ai'],
]) {
    console.log(`\n--- ${nome} ---`);
    const apri = async (detail) => { delete nota.mcpSpiegazioneVista; stato.azzera(); await premi(uno('domanda').parentNode, 1); await premi(ingresso(), detail); };
    await apri(1);
    dice('il primo clic apre la spiegazione', quale, stato.aiuto);
    await premi(sfondo(), 2);
    dice('il secondo, sullo sfondo, non la richiude', quale, stato.aiuto);
    await premi(sfondo(), 3);
    dice('nemmeno il terzo', quale, stato.aiuto);
    await premi(sfondo(), 1);
    dice('un clic nuovo sullo sfondo la chiude', null, stato.aiuto);
    await apri(1); await premi(sfondo(), 2);
    dice('riaperta: la guardia riparte', quale, stato.aiuto);
    await premi(uno('chiudi'), 1);
    dice('un clic nuovo su «Chiudi» la chiude', null, stato.aiuto);
    await apri(0); await premi(uno('chiudi'), 0);
    dice('da tastiera si apre e si chiude', null, stato.aiuto);
}

console.log('\n--- ogni finestra che si chiude dallo sfondo ha la sua guardia ---');
{
    const senza = [];
    let quante = 0;
    for (const f of ['src/App.tsx', 'src/components/Lightbox.tsx', 'src/components/TagFileEditor.tsx', 'src/components/TagSuggestionsPanel.tsx', 'src/components/ui.tsx']) {
        const testo = leggi(f);
        for (const m of testo.matchAll(/fixed inset-0/g)) {
            const div = testo.slice(testo.lastIndexOf('<div', m.index), testo.indexOf('\n', m.index));
            if (!/\{\.\.\.chiusura\w*\}| onClick=/.test(div)) continue;
            quante++;
            if (!/onClickCapture=\{(ignora\w*|fermaClicDiSeguito)\}/.test(div)) senza.push(f + ': ' + div.slice(0, 90));
        }
    }
    dice('le finestre trovate sono almeno sette', true, quante >= 7);
    dice('nessuna senza guardia', [], senza);
}

process.exit(esito());

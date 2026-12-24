/* ITALIANO: PROVA DEL BANCO DEI CLIC CON IL PC OCCUPATO
   Dopo ogni clic `riposo` (click-harness.mjs) aspettava solo 30 ms: se il processo restava fermo, il timer del programma
   e quello del banco scattavano insieme, il controllo arrivava prima del disegno di React e la prova cadeva senza che il
   programma avesse un difetto. Qui la pausa e' finta e sempre nello stesso punto: dopo ogni timer del banco.
   Uso:  node scripts/test-click-harness-busy-pc.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF THE CLICK BENCH ON A BUSY PC
   After every click `riposo` (click-harness.mjs) waited only 30 ms: if the process stood still, the program's timer and
   the bench's one fired together, the check came before React's redraw and the test failed with no defect in the
   program. Here the pause is a fake one, always at the same point: after every timer of the bench.
   Usage:  node scripts/test-click-harness-busy-pc.mjs      (exits with code 1 if anything is off) */

import { creaControlli } from './main-harness.mjs';
import { clic, montaProgramma } from './click-harness.mjs';

const { dice, esito } = creaControlli();
const { stato, tutti } = await montaProgramma(`
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
export const stato: any = { ritardo: 5 };
function Programma() {
    const [aperta, setAperta] = useState(false);
    const [seguito, setSeguito] = useState(false);
    useEffect(() => { setSeguito(aperta); }, [aperta]);
    Object.assign(stato, { aperta, seguito });
    return <button onClick={() => { if (stato.ritardo) setTimeout(() => setAperta(a => !a), stato.ritardo); }}>x</button>;
}
export const monta = (c: any) => createRoot(c).render(<Programma />);
`);
const bottone = () => tutti(n => n.nodeName === 'BUTTON')[0];

const vero = globalThis.setTimeout, fermo = new Int32Array(new SharedArrayBuffer(4));
let pausa = 0;
globalThis.setTimeout = (f, ms, ...a) => { const r = vero(f, ms, ...a); if (pausa && ms === 30) Atomics.wait(fermo, 0, 0, pausa); return r; };

let atteso = false;
for (pausa of [0, 40, 60, 80]) {
    await clic(bottone(), 1); atteso = !atteso;
    dice(`processo fermo ${pausa} ms: dopo il clic il disegno e quello che ne segue sono finiti`, [atteso, atteso], [stato.aperta, stato.seguito]);
}

// ITALIANO: se il programma non apre niente il banco non lo nasconde.  ENGLISH: if the program opens nothing the bench does not hide it.
stato.ritardo = 0;
await clic(bottone(), 1);
dice('un clic senza effetto resta senza effetto', [atteso, atteso], [stato.aperta, stato.seguito]);

process.exit(esito());

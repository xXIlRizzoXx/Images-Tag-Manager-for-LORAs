/* ITALIANO: PROVA DI COSA PROMETTONO I TESTI SUL PIANO GRATUITO DI GEMINI
   Il riquadro AI, la guida alla chiave e l'aiuto della velocita' dicevano "~15 richieste al minuto,
   sufficiente per centinaia di foto". La pagina di Google sui limiti non da' quel numero (rimanda ad
   AI Studio), e nessuno dei tre testi nominava il limite AL GIORNO, che e' quello che ferma davvero il
   lotto: chi seguiva la guida si fermava dopo poche decine di foto. La regola: nessun numero (li decide
   Google, cambiano con il modello e nel tempo) e nessuna promessa su quante foto bastano; il riquadro e
   la guida dicono che c'e' anche un limite al giorno. Lo stesso per il README.
   Uso:  node scripts/test-free-tier-wording.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF WHAT THE TEXTS PROMISE ABOUT THE GEMINI FREE TIER
   The AI panel, the key guide and the speed help said "~15 requests a minute, enough for hundreds of
   photos". Google's page on the limits does not give that number (it points to AI Studio), and none of
   the three texts named the limit PER DAY, the one that really stops the batch: whoever followed the
   guide stopped after a few dozen photos. The rule: no numbers (Google decides them, they change with the model and over
   time) and no promise about how many photos they are enough for; the panel and the guide say there is
   a daily limit too. The same goes for the README.
   Usage:  node scripts/test-free-tier-wording.mjs      (exits with code 1 if anything is off) */

import * as esbuild from 'esbuild';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { creaControlli } from './main-harness.mjs';

const radice = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { dice, esito } = creaControlli();

const u = await esbuild.build({ entryPoints: [path.join(radice, 'src/constants.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent' });
const { translations } = await import('data:text/javascript;base64,' + Buffer.from(u.outputFiles[0].text).toString('base64'));

// ITALIANO: per ogni lingua, come si dice "al giorno" e come si diceva "centinaia di foto".
// ENGLISH: for each language, how "per day" is said and how "hundreds of photos" was said.
const PAROLE = {
    it: [/al giorno/, /centinaia/], en: [/per day/, /hundreds/], fr: [/par jour/, /centaines/],
    es: [/al día/, /cientos/], de: [/pro Tag/, /Hundert/], zh: [/每天/, /数百/],
    ja: [/1日/, /数百/], pt: [/por dia/, /centenas/], ru: [/в день/, /сотни/],
};
// ITALIANO: in giapponese "1分" e "1日" vogliono dire "al minuto" e "al giorno": non sono quantita'.
// ENGLISH: in Japanese "1分" and "1日" mean "per minute" and "per day": they are not amounts.
const haNumeri = (testo) => /\p{Nd}/u.test(String(testo).replace(/1(?=[分日])/g, ''));

dice('le lingue sono nove', Object.keys(PAROLE).sort(), Object.keys(translations).sort());
for (const [lingua, [alGiorno, centinaia]] of Object.entries(PAROLE)) {
    const t = translations[lingua];
    for (const chiave of ['aiCloudInfo', 'aiKeyGuideFreeBody', 'aiRpmHint']) {
        const testo = t[chiave];
        dice(`${lingua}: ${chiave} c'e'`, true, typeof testo === 'string' && testo.trim() !== '');
        dice(`${lingua}: ${chiave} non da' numeri`, false, haNumeri(testo));
        dice(`${lingua}: ${chiave} non promette centinaia di foto`, false, centinaia.test(testo));
    }
    dice(`${lingua}: il riquadro AI nomina il limite al giorno`, true, alGiorno.test(t.aiCloudInfo));
    dice(`${lingua}: la guida nomina il limite al giorno`, true, alGiorno.test(t.aiKeyGuideFreeBody));
    dice(`${lingua}: la guida dice dove si vedono i limiti veri`, true, t.aiKeyGuideFreeBody.includes('AI Studio'));
    dice(`${lingua}: il riquadro AI dice ancora che si va sui server di Google`, true, /Google/.test(t.aiCloudInfo));
}

const app = fs.readFileSync(path.join(radice, 'src/App.tsx'), 'utf8');
const riserva = /\{t\.aiKeyGuideFreeBody \|\| '((?:[^'\\]|\\.)*)'\}/.exec(app);
dice('App.tsx: il testo di riserva della guida e\' quello italiano', translations.it.aiKeyGuideFreeBody, riserva?.[1]);

const readme = fs.readFileSync(path.join(radice, 'README.md'), 'utf8');
const ritmo = readme.split(/\r?\n/).find(r => r.includes('The default pace')) || '';
dice('il README parla ancora del ritmo di serie', true, ritmo !== '');
dice('il README non dice che il ritmo di serie sta nel piano gratuito', false, /stays inside Google's free tier/.test(readme));
dice('il README nomina il limite al giorno', true, /per day/.test(ritmo));
dice('il README dice come riprendere il giorno dopo, con il nome vero dell\'interruttore', true, ritmo.includes(`**${translations.en.aiSkipTagged}**`));

process.exit(esito());

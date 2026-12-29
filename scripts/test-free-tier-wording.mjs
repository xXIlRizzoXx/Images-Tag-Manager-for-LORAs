/* ITALIANO: PROVA DI COSA PROMETTONO I TESTI SUL PIANO GRATUITO DI GEMINI
   Il riquadro AI, la guida alla chiave e l'aiuto della velocita' dicevano "~15 richieste al minuto,
   sufficiente per centinaia di foto". La pagina di Google sui limiti non da' quel numero (rimanda ad
   AI Studio), e nessuno dei tre testi nominava il limite AL GIORNO, che e' quello che ferma davvero il
   lotto: chi seguiva la guida si fermava dopo poche decine di foto. La regola: nessun numero (li decide
   Google, cambiano con il modello e nel tempo) e nessuna promessa su quante foto bastano; il riquadro e
   la guida dicono che c'e' anche un limite al giorno. Lo stesso per il README.
   E che cosa ne fa Google: con il piano gratuito puo' usare foto e risposte per migliorare i suoi
   prodotti e farle leggere a revisori umani, tranne che nello Spazio economico europeo, in Svizzera e
   nel Regno Unito. La guida e il README lo dicono per intero, il riquadro AI in breve ("in molti
   Paesi": senza, la frase sarebbe falsa per chi sta in Europa).
   Uso:  node scripts/test-free-tier-wording.mjs      (esce con codice 1 se qualcosa non torna)

   ENGLISH: TEST OF WHAT THE TEXTS PROMISE ABOUT THE GEMINI FREE TIER
   The AI panel, the key guide and the speed help said "~15 requests a minute, enough for hundreds of
   photos". Google's page on the limits does not give that number (it points to AI Studio), and none of
   the three texts named the limit PER DAY, the one that really stops the batch: whoever followed the
   guide stopped after a few dozen photos. The rule: no numbers (Google decides them, they change with the model and over
   time) and no promise about how many photos they are enough for; the panel and the guide say there is
   a daily limit too. The same goes for the README.
   And what Google does with them: on the free tier it may use photos and answers to improve its
   products and let human reviewers read them, except in the European Economic Area, Switzerland and
   the United Kingdom. The guide and the README say it in full, the AI panel in short ("in many
   countries": without it the sentence would be false for people in Europe).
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

// ITALIANO: per ogni lingua: "migliorare i prodotti", "revisori umani", i tre posti esclusi, "in molti Paesi".
// ENGLISH: for each language: "improve the products", "human reviewers", the three excluded places, "in many countries".
const USO = {
    it: [/migliorare i suoi prodotti/, /revisori umani/, /Spazio economico europeo.*Svizzera.*Regno Unito/, /in molti Paesi/i],
    en: [/improve its products/, /human reviewers/, /European Economic Area.*Switzerland.*United Kingdom/, /in many countries/i],
    fr: [/améliorer ses produits/, /réviseurs humains/, /Espace économique européen.*Suisse.*Royaume-Uni/, /dans de nombreux pays/i],
    es: [/mejorar sus productos/, /revisores humanos/, /Espacio Económico Europeo.*Suiza.*Reino Unido/, /en muchos países/i],
    de: [/Verbesserung seiner Produkte/, /menschliche Prüfer/, /Europäischen Wirtschaftsraum.*Schweiz.*Vereinigten Königreich/, /in vielen Ländern/i],
    zh: [/改进其产品/, /人工审核员/, /欧洲经济区.*瑞士.*英国/, /在许多国家/],
    ja: [/製品の改善/, /人間のレビュアー/, /欧州経済領域.*スイス.*英国/, /多くの国/],
    pt: [/melhorar seus produtos/, /revisores humanos/, /Espaço Econômico Europeu.*Suíça.*Reino Unido/, /em muitos países/i],
    ru: [/улучшения своих продуктов/, /люди, проверяющие данные/, /Европейской экономической зоне.*Швейцарии.*Великобритании/, /во многих странах/i],
};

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
    const [prodotti, revisori, esclusi, moltiPaesi] = USO[lingua];
    dice(`${lingua}: la guida dice che Google puo' usare le foto per i suoi prodotti`, true, prodotti.test(t.aiKeyGuideFreeBody));
    dice(`${lingua}: la guida dice che dei revisori umani possono vederle`, true, revisori.test(t.aiKeyGuideFreeBody));
    dice(`${lingua}: la guida dice dove Google non le usa`, true, esclusi.test(t.aiKeyGuideFreeBody));
    dice(`${lingua}: il riquadro AI dice che Google puo' usarle, in molti Paesi`, true, prodotti.test(t.aiCloudInfo) && moltiPaesi.test(t.aiCloudInfo));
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

const uso = readme.split(/\r?\n/).find(r => /improve its products/.test(r)) || '';
dice('il README dice che Google puo\' usare le foto e che dei revisori possono vederle', true, /free tier/.test(uso) && /human reviewers/.test(uso));
dice('il README dice dove Google non le usa', true, USO.en[2].test(uso));
dice('il README rimanda alle condizioni di Google', true, uso.includes('(https://ai.google.dev/gemini-api/terms)'));

process.exit(esito());

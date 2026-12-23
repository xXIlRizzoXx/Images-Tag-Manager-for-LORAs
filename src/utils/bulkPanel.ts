// ITALIANO: il pannello delle modifiche in blocco sta sopra la zona delle foto, a 24 px dal fondo e alto fino al 46%
//   della pagina. Su un portatile o con la finestra ridotta non lasciava scoperta nessuna foto: scelta la prima, le altre
//   non si vedevano piu'. Se aperto lascerebbe meno di 48 px liberi, parte ridotto alla riga del titolo. Le misure
//   (bottom-6 e max-h-[46vh]) sono quelle delle classi del pannello in App.tsx: vanno cambiate insieme, anche nel
//   posto dell'avviso (Toast in ui.tsx).
// ENGLISH: the bulk edit panel sits over the photo area, 24 px from the bottom and up to 46% of the page tall. On a
//   laptop or in a small window it left no photo uncovered: once the first was picked, the others could no longer be
//   seen. If opening it would leave less than 48 px free, it starts reduced to its title row. The measures (bottom-6 and
//   max-h-[46vh]) are those of the panel's classes in App.tsx: change them together, in the notice's place too (Toast in ui.tsx).
export const bulkPanelDaRidurre = (altezzaZonaFoto: number, altezzaPagina: number): boolean =>
    altezzaZonaFoto - 24 - altezzaPagina * 0.46 < 48;

// ITALIANO: quando un'AI si e' fatta viva l'ultima volta (finestrella del semaforino MCP e Impostazioni). Se e' stato
//   oggi basta l'ora; se no anche il giorno. Prima c'era sempre la sola ora: con il programma aperto da un giorno
//   all'altro un contatto di ieri alle 07:23 sembrava di oggi. Conta il giorno del calendario, non le ore passate.
// ENGLISH: when an AI last showed up (small window of the MCP light and Settings). If it was today the time is enough;
//   otherwise the day too. It used to be the time alone: with the program open from one day to the next, a contact of
//   yesterday at 07:23 looked like today's. The calendar day counts, not the hours gone by.
export const oraContatto = (quando: number, lang: string): string => {
    const d = new Date(quando);
    return d.toDateString() === new Date().toDateString()
        ? d.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })
        : d.toLocaleString(lang, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};

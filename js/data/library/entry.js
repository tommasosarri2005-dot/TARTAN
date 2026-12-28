/**
 * Una domanda al coach. `level`: 'ok' è normale amministrazione, 'care' richiede attenzione,
 * 'stop' vuol dire fermarsi. `act` porta allo strumento dell'app che serve in quel caso.
 */
export const q = (cat, id, level, question, words, answer, act = null) => ({
  cat,
  id,
  level,
  question,
  words,
  answer,
  act,
});

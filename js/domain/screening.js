/**
 * Domande sulla salute prima di iniziare, sul modello dei questionari di idoneità
 * allo sport (PAR-Q+, indicazioni ACSM). Non è una visita: decide solo quanto il
 * coach può spingere finché un medico non ha dato il via libera.
 */

export const HEALTH_QUESTIONS = [
  {
    key: 'disease',
    text: 'Un medico ti ha mai detto che hai un problema al cuore, la pressione alta, il diabete o una malattia dei reni?',
  },
  { key: 'chest', text: 'Ti capita di avere dolore o peso al petto, sotto sforzo o a riposo?' },
  { key: 'faint', text: 'Sei mai svenuto, o hai avuto forti capogiri, mentre facevi sport?' },
  {
    key: 'breath',
    text: 'Hai il fiato corto in modo strano per sforzi leggeri, o il cuore che batte in modo irregolare?',
  },
  {
    key: 'family',
    text: 'Un parente stretto ha avuto un problema di cuore improvviso prima dei 55 anni (uomini) o 65 (donne)?',
  },
  {
    key: 'advice',
    text: 'Prendi farmaci per cuore o pressione, o un medico ti ha sconsigliato gli sforzi intensi?',
  },
  {
    key: 'injury',
    text: 'In questo periodo hai un dolore a gambe, piedi, anche o schiena che peggiora correndo?',
  },
];

const MEDICAL_KEYS = ['disease', 'chest', 'faint', 'breath', 'family', 'advice'];
export const MIN_AGE = 18;

/**
 * Altezza e peso servono solo a decidere quanta prudenza usare: `high` da 30 di indice di massa
 * corporea, `low` sotto 18,5, `null` se va tutto bene o se i dati non ci sono.
 */
export function bodyCare({ height, weight } = {}) {
  if (!(height > 0) || !(weight > 0)) return null;
  const index = weight / (height / 100) ** 2;
  if (index >= 30) return 'high';
  return index < 18.5 ? 'low' : null;
}

/**
 * @returns {{blockHard: boolean, needsDoctor: boolean, injured: boolean, message: string}}
 * `blockHard`: niente test massimale né lavori veloci.
 */
export function evaluateHealth(health) {
  const answers = health?.answers || {};
  const needsDoctor = MEDICAL_KEYS.some((key) => answers[key]);
  const injured = Boolean(answers.injury);
  const cleared = Boolean(health?.cleared);
  const blockHard = (needsDoctor && !cleared) || injured;
  let message = '';
  if (needsDoctor && !cleared) {
    message =
      'Prima di correre forte parlane con il medico. Finché non ha dato l’ok ti propongo solo corsa facile e camminata, senza test al massimo. Se hai dolore al petto, capogiri o fiato anomalo, fermati subito e chiama il 112.';
  } else if (injured) {
    message =
      'Con un dolore che peggiora correndo non faccio test al massimo né lavori veloci. Fatti vedere da un medico o da un fisioterapista; quando è passato, togli la spunta nelle impostazioni.';
  }
  return { blockHard, needsDoctor, injured, message };
}

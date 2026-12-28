/** Dai dati di una corsa ai campi di una prova. */

/** @returns {{meters: number, sec?: number, hr?: number}|null} `null` se la corsa non contiene il dato */
export function testPreset(kind, run) {
  if (kind === 'cooper') return run.best?.t720 ? { meters: run.best.t720 } : null;
  if (kind === 'easy') {
    const best = run.best?.t1800;
    return {
      meters: best || Math.round(run.km * 1000),
      sec: best ? 1800 : run.sec,
      hr: run.hr,
      rpe: run.rpe,
    };
  }
  return { meters: Math.round(run.km * 1000), sec: run.sec };
}

/** La corsa può essere la prova in programma? Serve abbastanza durata per misurarla. */
export function couldBeTest(kind, run) {
  if (kind === 'cooper') {
    return Boolean(run.best?.t720) || (run.sec >= 720 && run.source === 'manual');
  }
  return run.sec >= 25 * 60 && run.sec <= 50 * 60;
}

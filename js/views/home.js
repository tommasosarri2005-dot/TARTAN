/** La prima pagina: cosa fare oggi, la settimana, a che punto sei. */
import { openPain as openPains, openSickness, todayCheckin } from '../actions/health.js';
import {
  currentProfile,
  finishRunWalk,
  sessionContext,
  stopsRunning,
  strengthWeek,
} from '../app.js';
import { areaById } from '../data/body.js';
import { GROUP_MARK } from '../data/group.js';
import { ICONS } from '../data/icons.js';
import { RACE_RISK_NOTE } from '../domain/adapt.js';
import { weekFocus } from '../domain/focus.js';
import { illnessById } from '../domain/illness.js';
import { lastCheck } from '../domain/pain.js';
import { PHASES, weekKm } from '../domain/plan.js';
import { longestKm, totals } from '../domain/stats.js';
import { buildWorkout } from '../domain/workouts.js';
import { save, state } from '../state.js';
import { $, onClick } from '../ui/dom.js';
import { trackProgress } from '../ui/graphics.js';
import { render, showPage, switchTab } from '../ui/router.js';
import { addDays, daysBetween, today, weekdayOf, weekStart } from '../utils/dates.js';
import {
  escapeHtml,
  formatKm,
  formatLongDay,
  formatPaceRange,
  relativeDay,
} from '../utils/format.js';
import { openCheckin } from './checkin.js';
import { openCoach, currentStatus } from './coach-hub.js';
import { exportBackup } from './backup.js';
import { kindOf, pageHeader, recapSection, reviewOf, runRow, sessionRow } from './common.js';
import { openGarminGuide } from './garmin.js';
import { openIllness } from './illness.js';
import { openLogRun } from './log-run.js';
import { editProfile } from './onboarding.js';
import { openPain } from './pain.js';
import { openRacePlan } from './raceplan.js';
import { openRun } from './run.js';
import { openSession } from './session.js';
import { openSettings } from './settings.js';
import { openStrength, strengthRow } from './strength.js';

const BACKUP_EVERY_MS = 30 * 86_400_000;
const BACKUP_FROM_RUNS = 5;
/** Da quanti giorni prima della gara il piano gara sta in prima pagina. */
const RACE_PLAN_DAYS = 21;

const needsGarminHint = () =>
  !state.set.demo && !state.set.garminSeen && !state.runs.some((run) => run.source !== 'manual');

const needsBackup = () =>
  !state.set.demo &&
  state.runs.length >= BACKUP_FROM_RUNS &&
  Date.now() - (state.set.lastBackup || 0) > BACKUP_EVERY_MS;

const runWalkOver = (now) =>
  state.plan?.kind === 'runwalk' &&
  state.plan.weeks.every((week) => week.sessions.every((s) => s.date < now || s.status === 'done'));

function raceLink(now) {
  const race = state.plan?.raceDate;
  if (state.plan?.kind !== 'half' || !race) return '';
  const days = daysBetween(now, race);
  if (days < 0 || days > RACE_PLAN_DAYS) return '';
  return '<button class="link-row" data-race>Piano gara<span>ritmi, gel, cose da portare</span></button>';
}

const notice = (body, button = '', tone = '') =>
  `<div class="notice ${tone}"><div>${body}</div>${button}</div>`;

const dismiss = (attribute, label) => `<button ${attribute} aria-label="${label}">×</button>`;
const action = (attribute, label) => `<button class="small-button" ${attribute}>${label}</button>`;

/** "Come va?": per i dolori e le malattie aperti che non senti da almeno un giorno. */
function followUps(now) {
  const pains = openPains()
    .filter((e) => !e.closed && lastCheck(e).date < now)
    .map((e) =>
      notice(
        `<b>Come va: ${areaById(e.area).short}?</b> Dimmelo e aggiorno il rientro.`,
        action(`data-pain-check="${e.id}"`, 'Aggiorna'),
        'is-change',
      ),
    );
  const sick = openSickness();
  if (sick && !sick.recovered && sick.opened < now) {
    pains.push(
      notice(
        `<b>${illnessById(sick.type).name}: come stai?</b> Appena stai bene preparo il rientro.`,
        action('data-sick', 'Aggiorna'),
        'is-change',
      ),
    );
  }
  return pains.join('');
}

/** Gli avvisi della prima pagina, in ordine di importanza. Ognuno restituisce '' se non serve. */
const NOTICES = [
  () =>
    state.set.demo
      ? notice(
          '<b>Dati di esempio.</b> Guarda com’è fatta l’app, poi cancellali e inizia con i tuoi.',
          action('data-end-demo', 'Inizia'),
          'is-demo',
        )
      : '',

  followUps,

  () => (state.plan?.raceRisk ? notice(RACE_RISK_NOTE, '', 'is-change') : ''),

  (now) => {
    // Quello che è già scritto nel riquadro "Oggi non si corre" non va ripetuto.
    const resting = stopsRunning(now)?.note;
    const news = (state.plan?.log || []).filter(
      (entry) => !entry.seen && entry.text !== resting && daysBetween(entry.date, now) <= 6,
    );
    if (!news.length) return '';
    const text = news
      .slice(-2)
      .map((entry) => escapeHtml(entry.text))
      .join(' ');
    return notice(
      `<b>Il piano è cambiato.</b> ${text}`,
      dismiss('data-seen', 'Ho letto'),
      'is-change',
    );
  },

  (now) => {
    const warning = state.plan?.warnings?.[0];
    // A gara passata gli avvisi su quel piano non servono più.
    const over = state.plan?.raceDate && state.plan.raceDate < now;
    return warning && !over && !state.set.seenWarning
      ? notice(escapeHtml(warning), dismiss('data-seen-warning', 'Ho capito'))
      : '';
  },

  (now) => {
    const race = state.plan?.raceDate;
    const days = race ? daysBetween(now, race) : null;
    if (state.set.certificate || days == null || days < 0 || days > 56) return '';
    return notice(
      '<b>Certificato medico.</b> Per una mezza competitiva in Italia serve di norma l’agonistico per l’atletica leggera, con tessera o Runcard. Controlla il regolamento e prenotalo.',
      dismiss('data-certificate', 'Ce l’ho già'),
    );
  },

  (now) =>
    runWalkOver(now)
      ? notice(
          '<b>Avvio finito.</b> Se ora corri 30 minuti di fila, passiamo ai test e al piano per la mezza.',
          action('data-ready-to-test', 'Sono pronto'),
          'is-change',
        )
      : '',

  (now) => {
    const race = state.plan?.raceDate;
    const since = race ? daysBetween(race, now) : 0;
    if (since <= 0) return '';
    const text =
      since <= 14
        ? 'Adesso recupera. Quando vuoi, scegli la prossima.'
        : 'Scegli la prossima data e scrivo il nuovo piano.';
    return notice(
      `<b>Gara passata.</b> ${text}`,
      action('data-next-goal', 'Prossima gara'),
      'is-change',
    );
  },
];

/** Suggerimenti utili ma non urgenti: al massimo uno, e solo se c'è posto. */
const HINTS = [
  () =>
    needsGarminHint()
      ? notice(
          '<b>Hai un Garmin?</b> Ti mostro come portare qui le tue corse.',
          action('data-garmin', 'Guida'),
        )
      : '',

  () =>
    needsBackup()
      ? notice(
          '<b>Salva un backup.</b> Le corse stanno solo su questo telefono.',
          action('data-backup', 'Salva'),
        )
      : '',
];

function notices(now) {
  const main = NOTICES.map((build) => build(now)).filter(Boolean);
  const hint = HINTS.map((build) => build()).find(Boolean);
  // Con due avvisi veri la prossima seduta non deve scivolare ancora più giù.
  if (hint && main.length < 2) main.push(hint);
  return main.join('');
}

/** Il bilancio sta in prima pagina nei primi giorni della settimana (lunedì–mercoledì). */
const lastWeekSection = (now) => (weekdayOf(now) <= 2 ? recapSection(now) : '');

/** La scheda grande: la prossima cosa da fare. */
function featured(session, now) {
  const ctx = sessionContext(session);
  const workout = buildWorkout(session, ctx);
  const zone = { easy: 'facile', long: 'facile', race: 'mezza' }[kindOf(session.type)];
  const pace = zone && ctx.zones?.[zone];
  const isTest = session.type.startsWith('test_');
  const when = session.date < now ? 'Da fare' : relativeDay(session.date, now);
  // Se il titolo dice solo la durata (che è già sotto), meglio il consiglio principale.
  const subtitle = /^\d+′$/.test(workout.subtitle) ? workout.how[0] : workout.subtitle;
  return `<article class="plan-card is-featured next-card">
    <div class="tag"><i></i>${when.charAt(0).toUpperCase()}${when.slice(1)}</div>
    <h2>${workout.name}</h2>
    <p class="plan-subtitle">${escapeHtml(subtitle)}</p>
    <div class="plan-meta">
      <span><b>${formatKm(workout.km)}</b> km circa</span>
      <span><b>${workout.minutes}</b> min</span>
      ${pace ? `<span><b>${formatPaceRange(pace)}</b> /km</span>` : ''}
    </div>
    <button class="start-button" data-session="${session.id}">${isTest ? 'Come si fa il test' : 'Apri la scheda'} ${ICONS.arrow}</button>
  </article>`;
}

/** Al posto della prossima seduta, quando oggi non si corre. */
function restCard(stop) {
  return `<article class="card rest-card">
    <h2>Oggi non si corre</h2>
    <p>${escapeHtml(stop.note)}</p>
    <button class="button is-primary" data-coach>Aggiorna come stai</button>
  </article>`;
}

/** La cosa in grande: il riposo se serve, altrimenti la prossima seduta. */
function headline(next, now) {
  const stop = stopsRunning(now);
  // Il giorno della gara la scheda resta: la decisione è tua, con il medico.
  if (stop && !(next?.type === 'race' && next.date === now)) return restCard(stop);
  return next ? featured(next, now) : '';
}

/** La domanda del giorno: solo se oggi c'è da correre e non hai ancora risposto. */
function checkinLink(session, now) {
  if (session?.date !== now || todayCheckin()) return '';
  return `<button class="link-row" data-checkin="${session.id}">Come stai oggi?<span>adatto la seduta</span></button>`;
}

/** La porta del coach: il suo giudizio del momento, o l'invito a chiedere. */
function coachCard() {
  const status = currentStatus();
  const title = status ? status.title : 'Il coach';
  const text = status
    ? status.items[0].title
    : 'Dolori, malanni, imprevisti, domande: dimmi cosa succede.';
  return `<button class="card coach-card tone-${status?.tone || 'info'}" data-coach>
    <span><b>${escapeHtml(title)}</b><span>${escapeHtml(text)}</span></span>${ICONS.chevron}
  </button>`;
}

function phaseLabel(week) {
  const parts = [PHASES[week.phase].name];
  if (week.deload) parts.push('settimana leggera');
  const total = state.plan.totalWeeks;
  if (week.number) parts.push(total ? `${week.number} di ${total}` : `settimana ${week.number}`);
  return parts.join(' · ');
}

function goalCard(now) {
  const profile = currentProfile();
  const from = addDays(now, -42);
  const longest = longestKm(state.runs, from) || profile.longestKm || 0;
  const race = state.profile.goal?.date;
  const days = race ? daysBetween(now, race) : null;
  let line = 'Scegli la data della gara nelle impostazioni.';
  if (days != null && days > 13) {
    line = `Mancano <b>${Math.floor(days / 7)} settimane</b> alla gara`;
  } else if (days != null && days > 1) {
    line = `Mancano <b>${days} giorni</b> alla gara`;
  } else if (days === 1) {
    line = '<b>Domani</b> è il giorno';
  } else if (days === 0) {
    line = '<b>Oggi</b> è il giorno';
  } else if (days != null) {
    line = 'La gara è passata: scegli il prossimo obiettivo';
  }
  const week = state.plan?.weeks.find((w) => w.start === weekStart(now));
  return `<section class="card goal-card">
    ${trackProgress(longest, `di 21,1 km nelle gambe`)}
    <div class="goal-line"><span>${line}</span><small>${week ? phaseLabel(week) : ''}</small></div>
  </section>`;
}

/** Due o tre cose da tenere a mente questa settimana. */
function focusCard(now) {
  const week = state.plan?.weeks.find((w) => w.start === weekStart(now));
  // Con la corsa sospesa parlare di lungo e ritmi sarebbe fuori luogo.
  if (stopsRunning(now)) return '';
  const tips = weekFocus({ week, raceDate: state.plan?.raceDate, today: now });
  if (!tips.length) return '';
  return `<section class="card focus-card"><b>Questa settimana conta</b>
    <ul class="bullets">${tips.map((tip) => `<li>${tip}</li>`).join('')}</ul></section>`;
}

function weekSection(now) {
  const monday = weekStart(now);
  const sunday = addDays(monday, 6);
  const planned = [
    ...state.testSessions,
    ...(state.plan?.weeks.flatMap((w) => w.sessions) || []),
  ].filter((s) => s.date >= monday && s.date <= sunday);
  const done = totals(state.runs, monday, sunday);
  const week = state.plan?.weeks.find((w) => w.start === monday);
  const target = week ? weekKm(week) : 0;
  const counter = target
    ? `${formatKm(done.km)} di ${formatKm(target, 0)} km`
    : `${formatKm(done.km)} km`;
  const rows = [
    ...planned.map((session) => ({ date: session.date, html: sessionRow(session) })),
    ...strengthWeek(monday).map((day) => ({ date: day.date, html: strengthRow(day) })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((row) => row.html);
  return `<div class="section-title is-split"><span>Questa settimana</span><span>${counter}</span></div>
    ${target ? `<div class="week-bar"><i style="width:${Math.min(100, (done.km / target) * 100)}%"></i></div>` : ''}
    <div class="session-list">${rows.join('') || '<div class="card muted">Nessuna seduta in programma questa settimana.</div>'}</div>`;
}

function lastRunSection() {
  const run = state.runs.at(-1);
  if (!run) return '';
  const review = reviewOf(run);
  const main = review.points[0];
  return `<div class="section-title">Ultima corsa</div>
    <div class="card last-run">
      ${runRow(run)}
      ${main ? `<button class="coach-line tone-${main.tone}" data-run="${run.id}"><b>${escapeHtml(main.what)}</b><span>${escapeHtml(main.todo)}</span></button>` : ''}
    </div>`;
}

export const homeView = {
  render() {
    const now = today();
    const sessions = [
      ...state.testSessions,
      ...(state.plan?.weeks.flatMap((w) => w.sessions) || []),
    ].sort((a, b) => a.date.localeCompare(b.date));
    const pendingTest = state.testSessions.find((s) => s.status === 'todo');
    const next =
      pendingTest && !state.plan
        ? pendingTest
        : sessions.find((s) => s.date >= now && s.status === 'todo');
    const tests =
      state.testSessions.length && !state.plan
        ? `<div class="notice"><div><b>Prima ci conosciamo.</b> ${state.testSessions.length > 1 ? 'Due test, a distanza di qualche giorno: con i risultati costruisco il piano.' : 'Un test di corsa facile: con il risultato costruisco il piano.'}</div></div>`
        : '';
    showPage(`<div class="view home">
      ${pageHeader('TARTAN', `${GROUP_MARK}<span>${formatLongDay(now)}</span>`, `<button class="icon-button" data-settings aria-label="Impostazioni">${ICONS.settings}</button>`)}
      ${notices(now)}
      ${tests}
      ${headline(next, now)}
      ${checkinLink(next, now)}
      ${raceLink(now)}
      ${coachCard()}
      ${goalCard(now)}
      ${weekSection(now)}
      ${focusCard(now)}
      <button class="button add-run" data-add>${ICONS.plus} Aggiungi una corsa</button>
      ${lastWeekSection(now)}
      ${lastRunSection()}
    </div>`);

    const view = $('#app .view');
    onClick('[data-session]', ({ dataset }) => openSession(dataset.session), view);
    onClick('[data-run]', ({ dataset }) => openRun(dataset.run), view);
    onClick('[data-add]', () => openLogRun(), view);
    onClick('[data-settings]', openSettings, view);
    onClick('[data-strength]', ({ dataset }) => openStrength(dataset.strength), view);
    onClick('[data-race]', openRacePlan, view);
    onClick('[data-checkin]', ({ dataset }) => openCheckin(dataset.checkin), view);
    onClick('[data-coach]', openCoach, view);
    onClick('[data-pain-check]', ({ dataset }) => openPain({ episodeId: dataset.painCheck }), view);
    onClick('[data-sick]', openIllness, view);
    onClick(
      '[data-garmin]',
      () => {
        openGarminGuide();
        homeView.render();
      },
      view,
    );
    onClick('[data-next-goal]', () => editProfile('goal'), view);
    onClick('[data-backup]', () => exportBackup().then(() => render()), view);
    onClick(
      '[data-ready-to-test]',
      () => {
        finishRunWalk();
        render();
      },
      view,
    );
    onClick('[data-end-demo]', () => import('./settings.js').then((m) => m.confirmEndDemo()), view);
    onClick(
      '[data-seen]',
      () => {
        state.plan.log.forEach((entry) => {
          entry.seen = true;
        });
        save();
        homeView.render();
      },
      view,
    );
    onClick(
      '[data-seen-warning]',
      () => {
        state.set.seenWarning = 1;
        save();
        homeView.render();
      },
      view,
    );
    onClick(
      '[data-certificate]',
      () => {
        state.set.certificate = true;
        save();
        homeView.render();
      },
      view,
    );
    onClick('.goal-card', () => switchTab('plans'), view);
  },
};

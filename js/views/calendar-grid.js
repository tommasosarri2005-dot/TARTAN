/** I disegni del calendario: la griglia di un mese, l'anno intero e la legenda. */
import { ICONS } from '../data/icons.js';
import { FAMILIES, FREE, monthStart, monthsFrom, yearStats } from '../domain/calendar.js';
import { isBlocked } from '../domain/reschedule.js';
import { addDays, fromIso, weekdayOf } from '../utils/dates.js';
import { formatKm, formatLongDay, monthName } from '../utils/format.js';

const WEEKDAY_INITIALS = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];

const datesOf = (month) => {
  const dates = [];
  for (let date = month; monthStart(date) === month; date = addDays(date, 1)) dates.push(date);
  return dates;
};

const nameOfMonth = (month) => monthName(fromIso(month).getMonth());

function dayLabel(date, day, gym) {
  const parts = [formatLongDay(date)];
  if (day?.done) parts.push(day.km ? `corsi ${formatKm(day.km)} chilometri` : 'fatta');
  else if (day?.off) parts.push(`${day.family.name}, non fatta`);
  else if (day) parts.push(`${day.family.name}, in programma`);
  if (gym !== undefined) parts.push(gym ? 'forza fatta' : 'forza in programma');
  return parts.join(', ');
}

function dayClasses(date, day, options) {
  const classes = ['cal-day', 'numeric'];
  if (day) {
    classes.push(`fam-${day.family.id}`, day.done ? 'is-done' : day.off ? 'is-off' : 'is-plan');
  }
  if (date === options.today) classes.push('is-today');
  if (date === options.selected) classes.push('is-selected');
  if (isBlocked(date, options.blocks)) classes.push('is-blocked');
  return classes.join(' ');
}

function dayCellHtml(date, options) {
  const day = options.days.get(date);
  const gym = options.gym.get(date);
  const marks = `${day ? day.family.letter : ''}${gym === undefined ? '' : ICONS.strength}`;
  return `<button class="${dayClasses(date, day, options)}" data-day="${date}" aria-label="${dayLabel(date, day, gym)}">
    <span>${Number(date.slice(8))}</span><small>${marks}</small>
  </button>`;
}

export function monthGridHtml(month, options) {
  const blanks = '<span class="cal-day is-blank"></span>'.repeat(weekdayOf(month));
  const cells = datesOf(month).map((date) => dayCellHtml(date, options));
  return `<div class="cal-grid">${blanks}${cells.join('')}</div>`;
}

export const weekHeaderHtml = () =>
  `<div class="cal-week">${WEEKDAY_INITIALS.map((day) => `<span>${day}</span>`).join('')}</div>`;

/** Uno, due o tre mesi uno sotto l'altro. */
export function monthsHtml(first, count, options) {
  if (count === 1) return `${weekHeaderHtml()}${monthGridHtml(first, options)}`;
  return monthsFrom(first, count)
    .map(
      (month) => `<div class="cal-month is-compact">
        <h3>${nameOfMonth(month)} ${month.slice(0, 4)}</h3>
        ${weekHeaderHtml()}${monthGridHtml(month, options)}
      </div>`,
    )
    .join('');
}

function miniDayHtml(date, { days, today }) {
  const day = days.get(date);
  const classes = [];
  if (day) {
    classes.push(`fam-${day.family.id}`, day.done ? 'is-done' : day.off ? 'is-off' : 'is-plan');
  }
  if (date === today) classes.push('is-today');
  return `<i class="${classes.join(' ')}"></i>`;
}

function miniMonthHtml(month, active, options) {
  const name = nameOfMonth(month).slice(0, 3);
  const blanks = '<i class="is-blank"></i>'.repeat(weekdayOf(month));
  const cells = datesOf(month).map((date) => miniDayHtml(date, options));
  return `<button class="year-month" data-open-month="${month}" aria-label="${nameOfMonth(month)}">
    <span class="year-month-header"><b>${name}</b><em class="numeric">${active || ''}</em></span>
    <span class="year-month-days">${blanks}${cells.join('')}</span>
  </button>`;
}

export function yearHtml(year, options) {
  const stats = yearStats(options.days, year);
  const best = stats.best === null ? '—' : monthName(stats.best).slice(0, 3);
  const months = monthsFrom(`${year}-01-01`, 12);
  return `<div class="year-stats">
      <div><b class="numeric">${stats.active}</b><span>giorni di corsa</span></div>
      <div><b class="numeric">${stats.streak}</b><span>${stats.streak === 1 ? 'settimana' : 'settimane'} di fila</span></div>
      <div><b class="is-month">${best}</b><span>mese migliore</span></div>
    </div>
    <div class="year-grid">${months.map((month, i) => miniMonthHtml(month, stats.perMonth[i], options)).join('')}</div>`;
}

export function legendHtml() {
  const families = [...FAMILIES, FREE]
    .map((f) => `<span class="fam-${f.id}"><i>${f.letter}</i>${f.name}</span>`)
    .join('');
  return `<div class="cal-legend">${families}<span class="is-gym">${ICONS.strength}Forza</span></div>
    <p class="cal-key">Colore pieno: corsa fatta. Sfumato: in programma. Tratteggiato: saltata.</p>
    <button class="cal-help" data-legend>Cosa sono i tipi di allenamento</button>`;
}

export function legendSheetHtml() {
  const rows = [...FAMILIES, FREE]
    .map(
      (f) =>
        `<li class="fam-${f.id}"><i>${f.letter}</i><span><b>${f.name}</b>${f.text}</span></li>`,
    )
    .join('');
  return `<h3>I tipi di allenamento</h3>
    <ul class="cal-types">${rows}</ul>
    <p class="muted">All’inizio vedi solo i due test. Gli altri compaiono quando il coach prepara il piano. Ogni scheda è spiegata in Schede → Allenamenti.</p>`;
}

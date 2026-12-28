/** Icone a tratto, 24 × 24, come quelle di IRON. */
const icon = (body, width = 2) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  run: icon(
    '<circle cx="15" cy="4.5" r="1.8"/><path d="M13 8.5l-3.5 2-1.5 3M13 8.5l2 4 3.5 1.5M13 8.5l-2 7 3 2.5-1 4M11 15.5l-2.5 2-4 .5"/>',
  ),
  walk: icon(
    '<circle cx="13" cy="4.5" r="1.8"/><path d="M12 8l-1.5 7 3 3 1 4M12 8l2.5 4 2.5 1M10.5 15l-2 6M11.5 9.5L8 12v3"/>',
  ),
  bolt: icon('<path d="M13 2L5 14h6l-1 8 9-13h-6z"/>'),
  road: icon('<path d="M8 3L4 21M16 3l4 18M12 4v3M12 11v3M12 18v3"/>'),
  flag: icon('<path d="M6 21V4M6 4h12l-3 4 3 4H6"/>'),
  hill: icon('<path d="M3 19L10 7l4 6 2-3 5 9z"/>'),
  gauge: icon('<path d="M4 17a8 8 0 1116 0M12 17l4-5"/><circle cx="12" cy="17" r="1"/>'),
  test: icon('<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9M9.5 2.5h5M12 2.5V6"/>'),
  settings: icon(
    '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-2.7 1.1V21a2 2 0 11-4 0v-.1a1.6 1.6 0 00-2.7-1.1l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.6 1.6 0 00-1.1-2.7H3a2 2 0 110-4h.1a1.6 1.6 0 001.1-2.7l-.1-.1a2 2 0 112.8-2.8l.1.1a1.6 1.6 0 002.7-1.1V3a2 2 0 114 0v.1a1.6 1.6 0 002.7 1.1l.1-.1a2 2 0 112.8 2.8l-.1.1a1.6 1.6 0 001.1 2.7H21a2 2 0 110 4h-.1a1.6 1.6 0 00-1.5 1z"/>',
    1.8,
  ),
  close: icon('<path d="M6 6l12 12M18 6L6 18"/>', 2.6),
  chevron: icon('<path d="M9 5l7 7-7 7"/>'),
  back: icon('<path d="M15 5l-7 7 7 7"/>'),
  check: icon('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 2.8),
  plus: icon('<path d="M12 5v14M5 12h14"/>', 2.4),
  file: icon(
    '<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8zM14 3v5h5M12 18v-6M9.5 14.5L12 12l2.5 2.5"/>',
  ),
  arrow: icon('<path d="M5 12h14M13 6l6 6-6 6"/>', 2.6),
  alert: icon('<path d="M12 4l9 16H3zM12 10v4M12 17.2v.1"/>'),
  stop: icon('<circle cx="12" cy="12" r="9"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7"/>'),
  info: icon('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.1"/>'),
  strength: icon('<path d="M2 12h20M5 8v8M19 8v8M8 6v12M16 6v12"/>'),
};

const ICONS = {
  book: `
    <path d="M5 4.5h11.5A2.5 2.5 0 0 1 19 7v13H7.5A2.5 2.5 0 0 1 5 17.5z"/>
    <path d="M5 17.5A2.5 2.5 0 0 1 7.5 15H19"/>
    <path d="M9 8h6M9 11h4"/>
  `,
  grid: `
    <rect x="4" y="4" width="6" height="6" rx="1.5"/>
    <rect x="14" y="4" width="6" height="6" rx="1.5"/>
    <rect x="4" y="14" width="6" height="6" rx="1.5"/>
    <rect x="14" y="14" width="6" height="6" rx="1.5"/>
  `,
  trophy: `
    <path d="M8 4h8v4a4 4 0 0 1-8 0z"/>
    <path d="M8 5H5v1a4 4 0 0 0 4 4M16 5h3v1a4 4 0 0 1-4 4"/>
    <path d="M12 12v4M8.5 20h7M9.5 20v-2h5v2"/>
  `,
  search: `
    <circle cx="11" cy="11" r="6.5"/>
    <path d="m16 16 4 4"/>
  `,
  check: `<path d="m5 12.5 4.2 4.2L19 7"/>`,
  lock: `
    <rect x="5" y="10" width="14" height="10" rx="2"/>
    <path d="M8 10V7.5a4 4 0 0 1 8 0V10M12 14v2"/>
  `,
  arrowRight: `<path d="M4 12h15M14 7l5 5-5 5"/>`,
  database: `
    <ellipse cx="12" cy="5.5" rx="7" ry="3"/>
    <path d="M5 5.5v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>
    <path d="M5 11.5v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>
  `,
  sparkles: `
    <path d="m12 3 1.4 4.6L18 9l-4.6 1.4L12 15l-1.4-4.6L6 9l4.6-1.4z"/>
    <path d="m18.5 15 .8 2.7L22 18.5l-2.7.8-.8 2.7-.8-2.7L15 18.5l2.7-.8z"/>
  `,
  refresh: `
    <path d="M20 11a8 8 0 0 0-14.6-4L4 9"/>
    <path d="M4 4v5h5M4 13a8 8 0 0 0 14.6 4L20 15"/>
    <path d="M20 20v-5h-5"/>
  `,
  close: `<path d="m6 6 12 12M18 6 6 18"/>`,
  compass: `
    <circle cx="12" cy="12" r="8.5"/>
    <path d="m15.5 8.5-2 5-5 2 2-5z"/>
  `,
  clock: `
    <circle cx="12" cy="12" r="8.5"/>
    <path d="M12 7.5V12l3 2"/>
  `,
  layers: `
    <path d="m12 3 9 5-9 5-9-5z"/>
    <path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>
  `,
  alert: `
    <path d="M12 4 3.5 20h17z"/>
    <path d="M12 9v5M12 17.5v.1"/>
  `,
  filterOff: `
    <path d="M4 5h16l-6 7v6l-4 2v-8z"/>
    <path d="m4 20 16-16"/>
  `,
  chevronDown: `<path d="m6 9 6 6 6-6"/>`,
  spark: `<path d="m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z"/>`,
  plus: `<path d="M12 5v14M5 12h14"/>`,
};

export function icon(name, className = '') {
  const content = ICONS[name] ?? ICONS.spark;
  const classes = className ? `icon ${className}` : 'icon';

  return `<svg class="${classes}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${content}</svg>`;
}

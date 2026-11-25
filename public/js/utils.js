const ROMAN_LEVELS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export function roman(level) {
  return ROMAN_LEVELS[level] ?? String(level);
}

export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function normalizeSearch(value) {
  return String(value).toLocaleLowerCase('zh-CN').replace(/[\s·・._-]+/g, '');
}

export function formatDate(isoDate) {
  if (!isoDate) {
    return '';
  }

  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(date)
    .replaceAll('/', '.');
}

export function timeAgo(isoDate) {
  if (!isoDate) {
    return '';
  }

  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

  if (seconds < 60) {
    return '刚刚收录';
  }

  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)} 分钟前`;
  }

  if (seconds < 86_400) {
    return `${Math.floor(seconds / 3600)} 小时前`;
  }

  if (seconds < 604_800) {
    return `${Math.floor(seconds / 86_400)} 天前`;
  }

  return formatDate(isoDate);
}

export function setRingProgress(svg, percent) {
  const value = Math.max(0, Math.min(100, Number(percent) || 0));
  const fill = svg?.querySelector('.ring-fill');
  fill?.setAttribute('stroke-dasharray', `${value} 100`);
}

export function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

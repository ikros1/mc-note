import { api } from '../api.js';
import { icon } from '../icons.js';
import {
  escapeHtml,
  formatDate,
  normalizeSearch,
  prefersReducedMotion,
  roman,
} from '../utils.js';

let state = null;
let rootEl = null;
let context = null;
let fetchController = null;
let eventsController = null;

function bookIcon() {
  return `
    <svg class="book-icon" viewBox="0 0 38 47" fill="none" aria-hidden="true">
      <path d="M6.5 6.2h21a4 4 0 0 1 4 4v30.6a4 4 0 0 1-4 4h-21z" fill="rgba(5,10,9,.32)" stroke="currentColor" stroke-width="1.4"/>
      <path d="M12.5 6.2v38.6" stroke="currentColor" stroke-width="1.2" opacity=".52"/>
      <path d="M17.5 16.5h10M17.5 21.5h7M17.5 26.5h10M17.5 31.5h8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".72"/>
      <path d="m28.5 30.5 1.1 3.3 3.3 1.1-3.3 1.1-1.1 3.3-1.1-3.3-3.3-1.1 3.3-1.1z" fill="currentColor" opacity=".86"/>
      <path d="M6.5 14.5h6M6.5 23.5h6" stroke="currentColor" opacity=".25"/>
    </svg>
  `;
}

function loadingMarkup() {
  return `
    <section class="enchant-page" aria-busy="true">
      <header class="page-head">
        <div class="page-head__copy">
          <p class="eyebrow">MODULE / ENCHANTMENTS</p>
          <h1 class="page-title">附魔书<span class="page-title__accent">图鉴</span></h1>
          <p class="page-lead">正在从本地数据库读取附魔书与收集记录…</p>
        </div>
      </header>
      <div class="catalog-skeleton" aria-hidden="true">
        ${Array.from({ length: 6 }, () => '<div class="skeleton-card"></div>').join('')}
      </div>
    </section>
  `;
}

function errorMarkup(message) {
  return `
    <section class="enchant-page">
      <header class="page-head">
        <div class="page-head__copy">
          <p class="eyebrow">MODULE / ENCHANTMENTS</p>
          <h1 class="page-title">附魔书<span class="page-title__accent">图鉴</span></h1>
        </div>
      </header>
      <div class="state-panel state-panel--error">
        <span class="state-panel__icon">${icon('database')}</span>
        <p class="eyebrow">DATABASE UNAVAILABLE</p>
        <h2>暂时读不到附魔书</h2>
        <p class="state-panel__message">${escapeHtml(message)}</p>
        <div class="state-panel__actions">
          <button class="button button--primary" type="button" data-reload>${icon('refresh')}重新加载</button>
          <a class="button button--ghost" href="#/overview">${icon('grid')}打开总览</a>
        </div>
      </div>
    </section>
  `;
}

function categoryChipsMarkup(categories, activeCategory) {
  return `
    <button class="chip" type="button" data-category-filter="all" aria-pressed="${activeCategory === 'all'}" aria-controls="enchant-catalog">全部</button>
    ${categories
      .map(
        (category) => `
          <button class="chip" type="button" data-category-filter="${escapeHtml(category.id)}" aria-pressed="${activeCategory === category.id}" aria-controls="enchant-catalog">
            <span class="chip__dot" data-category="${escapeHtml(category.id)}"></span>${escapeHtml(category.label)}
          </button>
        `,
      )
      .join('')}
  `;
}

function pageMarkup() {
  const { items, categories, dataVersion, category } = state;
  const total = items.length;
  const obtained = items.filter((item) => item.obtained).length;
  const remaining = total - obtained;
  const percent = total === 0 ? 0 : Math.round((obtained / total) * 100);

  return `
    <section class="enchant-page">
      <header class="page-head">
        <div class="page-head__copy">
          <p class="eyebrow">MODULE / ENCHANTMENTS</p>
          <h1 class="page-title">附魔书<span class="page-title__accent">图鉴</span></h1>
          <p class="page-lead">
            收录 Minecraft 原版全部 <strong>${total}</strong> 种最高等级附魔，按中文拼音首字母
            A–Z 顺序排列。点击卡片底部即可打标，记录会即时写入本地 SQLite。
          </p>
          <div class="page-badges">
            <span class="meta-tag">数据 ${escapeHtml(dataVersion)}</span>
            <span class="meta-tag">含长矛附魔</span>
            <span class="meta-tag">Java · 基岩</span>
          </div>
        </div>
        <aside class="collection-brief" aria-label="收集进度">
          <p class="brief-label">COLLECTION STATUS</p>
          <div class="brief-count">
            <strong id="obtained-count">${obtained}</strong>
            <span>/ ${total}</span>
          </div>
          <progress class="meter" id="brief-meter" max="${Math.max(total, 1)}" value="${obtained}" aria-label="已获取最高附魔进度"></progress>
          <div class="brief-foot">
            <span id="remaining-text">${remaining === 0 ? '全部收齐' : `还差 ${remaining} 本`}</span>
            <span class="brief-percent" id="brief-percent">${percent}%</span>
          </div>
        </aside>
      </header>

      <div class="toolbar">
        <div class="toolbar__top">
          <div class="search-field">
            ${icon('search')}
            <input
              id="enchant-search"
              type="search"
              placeholder="搜索中文、英文或拼音…"
              autocomplete="off"
              spellcheck="false"
              aria-label="搜索附魔书"
            >
          </div>
          <label class="switch" for="missing-only">
            <input id="missing-only" type="checkbox">
            <span class="switch__track" aria-hidden="true"></span>
            <span>只看未获取</span>
          </label>
          <span class="toolbar__result" id="result-count"><strong>${total}</strong> / ${total} 本</span>
        </div>
        <div class="filter-row">
          <div class="filter-chips" id="filter-chips" role="group" aria-label="按适用类型筛选">
            ${categoryChipsMarkup(categories, category)}
          </div>
          <button class="clear-filters" id="clear-filters" type="button" hidden>清除筛选</button>
        </div>
        <div class="letter-row">
          <span class="letter-row__label">拼音索引</span>
          <div class="letter-nav" id="letter-nav" aria-label="拼音首字母索引"></div>
        </div>
      </div>

      <p class="sr-only" id="list-status" aria-live="polite"></p>
      <div class="catalog-section" id="enchant-catalog"></div>
    </section>
  `;
}

function getFilteredItems() {
  const terms = state.query
    .trim()
    .split(/\s+/)
    .map(normalizeSearch)
    .filter(Boolean);

  return state.items.filter((item) => {
    if (state.category !== 'all' && item.category !== state.category) {
      return false;
    }

    if (state.onlyMissing && item.obtained) {
      return false;
    }

    if (terms.length === 0) {
      return true;
    }

    const haystack = normalizeSearch(
      [
        item.nameZh,
        item.nameEn,
        item.pinyin,
        item.effect,
        item.categoryLabel,
        item.id,
      ].join(' '),
    );

    return terms.every((term) => haystack.includes(term));
  });
}

function cardMarkup(item) {
  const level = roman(item.maxLevel);
  const pending = state.pending.has(item.id);
  const collected = item.obtained;
  const collectedDate = formatDate(item.obtainedAt);
  const buttonLabel = collected
    ? `取消「${item.nameZh}」的已获取标记`
    : `将「${item.nameZh}」标记为已获取，最高等级 ${level}`;
  const subline = pending
    ? '正在写入数据库…'
    : collected
      ? collectedDate
        ? `收录于 ${collectedDate}`
        : '收录于本地数据库'
      : `最高等级 ${level}`;

  return `
    <article
      class="enchant-card${collected ? ' is-collected' : ''}${pending ? ' is-pending' : ''}"
      data-id="${escapeHtml(item.id)}"
      data-category="${escapeHtml(item.category)}"
    >
      <div class="card-top">
        ${bookIcon()}
        <div class="card-heading">
          <h3 class="enchant-title" title="${escapeHtml(item.nameZh)}">${escapeHtml(item.nameZh)}</h3>
          <p class="enchant-en">${escapeHtml(item.nameEn)}</p>
          <span class="collected-chip">${icon('check')}已收录</span>
        </div>
        <span class="level-badge" aria-label="最高等级 ${level}">
          <small>MAX LV</small>
          <strong>${level}</strong>
        </span>
      </div>
      <p class="enchant-effect">${escapeHtml(item.effect)}</p>
      <div class="enchant-meta">
        <span class="meta-tag meta-tag--category" data-category="${escapeHtml(item.category)}">${escapeHtml(item.categoryLabel)}</span>
        <span class="meta-tag">${escapeHtml(item.since)}+</span>
        <span class="meta-tag">${escapeHtml(item.editions)}</span>
      </div>
      <div class="card-footer">
        <button
          class="collect-button"
          type="button"
          data-action="toggle"
          data-id="${escapeHtml(item.id)}"
          aria-pressed="${collected}"
          aria-label="${escapeHtml(buttonLabel)}"
          ${pending ? 'disabled' : ''}
        >
          <span class="mark-box" aria-hidden="true">${icon('check')}</span>
          <span class="collect-copy">
            <span class="collect-title">${collected ? '已记录满级附魔' : '标记为已获取'}</span>
            <span class="collect-sub">${escapeHtml(subline)}</span>
          </span>
        </button>
      </div>
    </article>
  `;
}

function emptyMarkup() {
  const allCollected = state.items.length > 0 && state.items.every((item) => item.obtained);

  return `
    <div class="empty-state">
      <span class="empty-state__icon">${icon(allCollected ? 'trophy' : 'search')}</span>
      <h2>${allCollected ? '全部收齐了' : '没有找到匹配的附魔书'}</h2>
      <p>${
        allCollected
          ? '所有最高等级附魔都已入账。这个手账已经完整记录了你的收藏。'
          : '换个关键词，或清除类型与“只看未获取”筛选再试一次。'
      }</p>
      <button class="button button--ghost" type="button" data-action="clear-filters">${icon('filterOff')}清除筛选</button>
    </div>
  `;
}

function updateProgress() {
  const total = state.items.length;
  const obtained = state.items.filter((item) => item.obtained).length;
  const remaining = total - obtained;
  const percent = total === 0 ? 0 : Math.round((obtained / total) * 100);

  const count = rootEl?.querySelector('#obtained-count');
  const meter = rootEl?.querySelector('#brief-meter');
  const remainingText = rootEl?.querySelector('#remaining-text');
  const percentText = rootEl?.querySelector('#brief-percent');

  if (count) count.textContent = String(obtained);
  if (meter) meter.value = obtained;
  if (remainingText) remainingText.textContent = remaining === 0 ? '全部收齐' : `还差 ${remaining} 本`;
  if (percentText) percentText.textContent = `${percent}%`;
}

function updateFilterState() {
  if (!rootEl) {
    return;
  }

  for (const chip of rootEl.querySelectorAll('[data-category-filter]')) {
    chip.setAttribute(
      'aria-pressed',
      String(chip.dataset.categoryFilter === state.category),
    );
  }

  const clearButton = rootEl.querySelector('#clear-filters');
  const hasFilters =
    state.category !== 'all' ||
    state.onlyMissing ||
    state.query.trim().length > 0;

  if (clearButton) {
    clearButton.hidden = !hasFilters;
  }
}

function renderList() {
  if (!rootEl || !state) {
    return;
  }

  const catalog = rootEl.querySelector('#enchant-catalog');
  const letterNav = rootEl.querySelector('#letter-nav');
  const resultCount = rootEl.querySelector('#result-count');
  const status = rootEl.querySelector('#list-status');
  const items = getFilteredItems();

  const groups = new Map();

  for (const item of items) {
    if (!groups.has(item.initial)) {
      groups.set(item.initial, []);
    }
    groups.get(item.initial).push(item);
  }

  if (items.length === 0) {
    catalog.innerHTML = emptyMarkup();
  } else {
    catalog.innerHTML = Array.from(groups.entries())
      .map(
        ([initial, groupItems]) => `
          <section class="letter-group" id="letter-${escapeHtml(initial)}" aria-labelledby="letter-heading-${escapeHtml(initial)}">
            <div class="letter-heading">
              <span class="letter-tile" aria-hidden="true">${escapeHtml(initial)}</span>
              <span class="letter-heading__name" id="letter-heading-${escapeHtml(initial)}">拼音 ${escapeHtml(initial)} 组</span>
              <span class="letter-heading__count">${groupItems.length} 本</span>
              <span class="letter-rule" aria-hidden="true"></span>
            </div>
            <div class="enchant-grid">${groupItems.map(cardMarkup).join('')}</div>
          </section>
        `,
      )
      .join('');
  }

  letterNav.innerHTML = Array.from(groups.keys())
    .map(
      (initial) =>
        `<button class="letter-link" type="button" data-letter="${escapeHtml(initial)}" aria-label="跳到拼音 ${escapeHtml(initial)} 组">${escapeHtml(initial)}</button>`,
    )
    .join('');

  if (resultCount) {
    resultCount.innerHTML = `<strong>${items.length}</strong> / ${state.items.length} 本`;
  }

  if (status) {
    status.textContent = `当前显示 ${items.length} 本附魔书，已获取 ${state.items.filter((item) => item.obtained).length} 本。`;
  }

  updateProgress();
  updateFilterState();
}

function setCategory(category) {
  if (!state) {
    return;
  }

  const exists =
    category === 'all' || state.categories.some((entry) => entry.id === category);

  state.category = exists ? category : 'all';
  renderList();
}

function resetFilters({ focusSearch = true } = {}) {
  if (!state) {
    return;
  }

  state.category = 'all';
  state.query = '';
  state.onlyMissing = false;

  const search = rootEl?.querySelector('#enchant-search');
  const missing = rootEl?.querySelector('#missing-only');

  if (search) search.value = '';
  if (missing) missing.checked = false;

  renderList();

  if (focusSearch) {
    search?.focus({ preventScroll: true });
  }
}

function restoreToggleFocus(id) {
  if (!rootEl) {
    return;
  }

  const selector = `[data-action="toggle"][data-id="${CSS.escape(id)}"]`;
  const button = rootEl.querySelector(selector);

  if (button) {
    button.focus({ preventScroll: true });
  } else {
    rootEl.querySelector('#enchant-search')?.focus({ preventScroll: true });
  }
}

async function toggleObtained(id, button) {
  if (!state || state.pending.has(id)) {
    return;
  }

  const item = state.items.find((entry) => entry.id === id);

  if (!item) {
    return;
  }

  const shouldRestoreFocus = document.activeElement === button;
  const previous = {
    obtained: item.obtained,
    obtainedAt: item.obtainedAt,
  };
  const nextObtained = !item.obtained;

  state.pending.add(id);
  item.obtained = nextObtained;
  item.obtainedAt = nextObtained ? new Date().toISOString() : null;
  renderList();

  try {
    const updated = await api.setObtained(id, nextObtained);

    if (!state) {
      return;
    }

    Object.assign(item, updated);
    context.toast(
      nextObtained
        ? `已记录「${item.nameZh}」最高 ${roman(item.maxLevel)}`
        : `已取消「${item.nameZh}」的收录标记`,
    );
  } catch (error) {
    if (!state) {
      return;
    }

    item.obtained = previous.obtained;
    item.obtainedAt = previous.obtainedAt;
    context.toast(error.message || '保存失败，请稍后重试。', { type: 'error' });
  } finally {
    if (state) {
      state.pending.delete(id);
      renderList();

      if (shouldRestoreFocus) {
        restoreToggleFocus(id);
      }
    }
  }
}

function bindEvents() {
  eventsController = new AbortController();
  const { signal } = eventsController;

  rootEl.addEventListener(
    'click',
    (event) => {
      const categoryButton = event.target.closest('[data-category-filter]');

      if (categoryButton) {
        setCategory(categoryButton.dataset.categoryFilter);
        return;
      }

      const letterButton = event.target.closest('[data-letter]');

      if (letterButton) {
        const group = rootEl.querySelector(`#letter-${CSS.escape(letterButton.dataset.letter)}`);
        group?.scrollIntoView({
          block: 'start',
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        });
        return;
      }

      const toggleButton = event.target.closest('[data-action="toggle"]');

      if (toggleButton) {
        void toggleObtained(toggleButton.dataset.id, toggleButton);
        return;
      }

      if (event.target.closest('[data-action="clear-filters"]')) {
        resetFilters();
      }
    },
    { signal },
  );

  rootEl.addEventListener(
    'input',
    (event) => {
      if (!state || event.target.id !== 'enchant-search') {
        return;
      }

      state.query = event.target.value;
      renderList();
    },
    { signal },
  );

  rootEl.addEventListener(
    'change',
    (event) => {
      if (!state || event.target.id !== 'missing-only') {
        return;
      }

      state.onlyMissing = event.target.checked;
      renderList();
    },
    { signal },
  );

  rootEl.addEventListener(
    'keydown',
    (event) => {
      if (event.target.id === 'enchant-search' && event.key === 'Escape') {
        event.preventDefault();
        state.query = '';
        event.target.value = '';
        renderList();
      }
    },
    { signal },
  );

  rootEl.querySelector('#clear-filters')?.addEventListener(
    'click',
    () => resetFilters(),
    { signal },
  );
}

export default {
  id: 'enchantments',

  async mount(root, moduleContext) {
    rootEl = root;
    context = moduleContext;
    fetchController?.abort();
    fetchController = new AbortController();

    root.innerHTML = loadingMarkup();

    try {
      const payload = await api.listEnchantments(fetchController.signal);

      if (!Array.isArray(payload?.items) || !Array.isArray(payload?.categories)) {
        throw new Error('附魔数据格式不正确。');
      }

      const requestedCategory = moduleContext.query.get('category');
      const category = payload.categories.some(
        (entry) => entry.id === requestedCategory,
      )
        ? requestedCategory
        : 'all';

      state = {
        items: payload.items,
        categories: payload.categories,
        dataVersion: payload.dataVersion ?? '1.21.11',
        category,
        query: moduleContext.query.get('q') ?? '',
        onlyMissing: false,
        pending: new Set(),
      };

      root.innerHTML = pageMarkup();

      const search = root.querySelector('#enchant-search');
      if (search && state.query) {
        search.value = state.query;
      }

      bindEvents();
      renderList();
    } catch (error) {
      if (error.name === 'AbortError') {
        return;
      }

      root.innerHTML = errorMarkup(
        error.message || '无法读取附魔数据，请确认本地服务正常运行。',
      );
      root.querySelector('[data-reload]')?.addEventListener('click', () => {
        window.location.reload();
      });
    }
  },

  unmount() {
    fetchController?.abort();
    eventsController?.abort();
    fetchController = null;
    eventsController = null;
    state = null;
    rootEl = null;
    context = null;
  },
};

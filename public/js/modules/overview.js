import { api } from '../api.js';
import { icon } from '../icons.js';
import { escapeHtml, roman, setRingProgress, timeAgo } from '../utils.js';

let controller = null;
let rootEl = null;

function loadingMarkup() {
  return `
    <section class="route-loading">
      <span class="route-loading__sigil">${icon('grid')}</span>
      <p>正在整理你的收藏总览…</p>
    </section>
  `;
}

function errorMarkup(message) {
  return `
    <section class="state-panel state-panel--error">
      <span class="state-panel__icon">${icon('database')}</span>
      <p class="eyebrow">OVERVIEW UNAVAILABLE</p>
      <h1>总览暂时不可用</h1>
      <p class="state-panel__message">${escapeHtml(message)}</p>
      <div class="state-panel__actions">
        <button class="button button--primary" type="button" data-reload>${icon('refresh')}重新加载</button>
        <a class="button button--ghost" href="#/enchantments">${icon('book')}打开附魔书</a>
      </div>
    </section>
  `;
}

function categoryItemsMarkup(categories) {
  return categories
    .map((category) => {
      const complete = category.total > 0 && category.obtained === category.total;

      return `
        <a
          class="category-item"
          data-category="${escapeHtml(category.id)}"
          href="#/enchantments?category=${encodeURIComponent(category.id)}"
          aria-label="查看${escapeHtml(category.label)}附魔，已获取 ${category.obtained} / ${category.total}"
        >
          <span class="category-item__top">
            <span class="category-dot" aria-hidden="true"></span>
            <span class="category-name">${escapeHtml(category.label)}</span>
            <span class="category-count${complete ? ' is-complete' : ''}">${category.obtained}/${category.total}</span>
          </span>
          <progress class="meter" max="${Math.max(category.total, 1)}" value="${category.obtained}" aria-label="${escapeHtml(category.label)}进度"></progress>
        </a>
      `;
    })
    .join('');
}

function recentItemsMarkup(recent) {
  if (recent.length === 0) {
    return `
      <div class="empty-inline">
        ${icon('book')}
        <p>还没有收录记录。打开附魔书图鉴，标记第一本满级附魔吧。</p>
        <a href="#/enchantments">去标记第一本 →</a>
      </div>
    `;
  }

  return recent
    .map(
      (item) => `
        <div class="recent-item" data-category="${escapeHtml(item.category)}">
          ${icon('book', 'recent-book')}
          <div class="recent-copy">
            <p class="recent-name">${escapeHtml(item.nameZh)}</p>
            <p class="recent-meta">MAX ${roman(item.maxLevel)} · ${escapeHtml(item.categoryLabel)}</p>
          </div>
          <span class="recent-time">${escapeHtml(timeAgo(item.obtainedAt))}</span>
        </div>
      `,
    )
    .join('');
}

function pageMarkup(summary) {
  const { total, obtained, remaining, percent, categories, recent } = summary;
  const pagePercent = total === 0 ? 0 : Math.round((obtained / total) * 100);

  return `
    <section class="overview-page">
      <section class="overview-hero">
        <div class="hero-copy">
          <p class="eyebrow">OVERVIEW / COLLECTION</p>
          <h1 class="hero-title">把满级附魔，<br><span class="hero-title__accent">一本本收进手账。</span></h1>
          <p class="hero-lead">
            ${total} 种原版最高附魔，从拼音首字母 B 到 Z，按你的收藏节奏逐一打标。
            每一次勾选都会写入本地 SQLite，关掉页面也不会丢失。
          </p>
          <div class="hero-actions">
            <a class="button button--primary" href="#/enchantments">${icon('book')}打开附魔书图鉴</a>
            <a class="button button--ghost" href="#/milestones">${icon('trophy')}查看里程碑</a>
          </div>
          <div class="hero-stats">
            <div class="hero-stat">
              <strong>${total}</strong>
              <span>满级附魔</span>
            </div>
            <div class="hero-stat hero-stat--green">
              <strong>${obtained}</strong>
              <span>已经收录</span>
            </div>
            <div class="hero-stat">
              <strong>${remaining}</strong>
              <span>还未打标</span>
            </div>
          </div>
        </div>

        <div class="ledger-stage" aria-label="收集进度 ${pagePercent}%">
          <div class="ledger-card">
            <div class="ledger-label">
              <span>COLLECTION RING</span>
              <span>LIVE</span>
            </div>
            <div class="ledger-ring">
              <svg class="ring" viewBox="0 0 120 120" role="img" aria-label="总收集进度 ${pagePercent}%">
                <circle class="ring-track" cx="60" cy="60" r="52" pathLength="100"></circle>
                <circle class="ring-fill" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="0 100"></circle>
              </svg>
              <div class="ring-center">
                <strong>${obtained}<small>/${total}</small></strong>
                <span>MAX ENCHANTMENTS</span>
              </div>
            </div>
            <div class="ledger-meta">
              <span>完成度</span>
              <strong>${pagePercent}%</strong>
            </div>
            <div class="ledger-meta">
              <span>剩余目标</span>
              <strong>${remaining} 本</strong>
            </div>
          </div>
          <div class="floating-note">${icon('database')}SQLite · 自动持久化</div>
        </div>
      </section>

      <div class="overview-grid">
        <section class="panel" aria-labelledby="category-panel-title">
          <div class="panel__head">
            <div>
              <h2 class="panel__title" id="category-panel-title">${icon('layers')}分类进度</h2>
              <p class="panel__hint">按适用装备查看收集完成度</p>
            </div>
            <a class="text-link panel__link" href="#/enchantments">全部${icon('arrowRight')}</a>
          </div>
          <div class="category-list">
            ${categoryItemsMarkup(categories)}
          </div>
        </section>

        <section class="panel" aria-labelledby="recent-panel-title">
          <div class="panel__head">
            <div>
              <h2 class="panel__title" id="recent-panel-title">${icon('clock')}最近收录</h2>
              <p class="panel__hint">最近写入数据库的满级附魔</p>
            </div>
            <a class="text-link panel__link" href="#/milestones">${icon('trophy')}</a>
          </div>
          <div class="recent-list">
            ${recentItemsMarkup(recent)}
          </div>
        </section>
      </div>
    </section>
  `;
}

export default {
  id: 'overview',

  async mount(root, context) {
    rootEl = root;
    controller = new AbortController();
    root.innerHTML = loadingMarkup();

    try {
      const summary = await api.summary(controller.signal);

      if (!summary || !Array.isArray(summary.categories)) {
        throw new Error('总览数据格式不正确。');
      }

      root.innerHTML = pageMarkup(summary);

      const ring = root.querySelector('.ring');
      window.requestAnimationFrame(() => {
        setRingProgress(ring, summary.percent);
      });

      context.toast(
        summary.obtained === 0
          ? '手账还是空的，去标记第一本满级附魔吧。'
          : `当前已收录 ${summary.obtained} / ${summary.total} 本满级附魔。`,
        { type: 'info', duration: 2600 },
      );
    } catch (error) {
      if (error.name === 'AbortError') {
        return;
      }

      root.innerHTML = errorMarkup(
        error.message || '无法读取总览数据，请确认本地服务正常运行。',
      );
      root.querySelector('[data-reload]')?.addEventListener('click', () => {
        window.location.reload();
      });
    }
  },

  unmount() {
    controller?.abort();
    controller = null;
    rootEl = null;
  },
};

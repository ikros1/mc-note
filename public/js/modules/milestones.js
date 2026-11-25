import { api } from '../api.js';
import { icon } from '../icons.js';
import { escapeHtml, formatDate, roman, timeAgo } from '../utils.js';

let controller = null;

function loadingMarkup() {
  return `
    <section class="route-loading">
      <span class="route-loading__sigil">${icon('trophy')}</span>
      <p>正在清点你的收藏旅程…</p>
    </section>
  `;
}

function errorMarkup(message) {
  return `
    <section class="state-panel state-panel--error">
      <span class="state-panel__icon">${icon('database')}</span>
      <p class="eyebrow">MILESTONES UNAVAILABLE</p>
      <h1>里程碑暂时不可用</h1>
      <p class="state-panel__message">${escapeHtml(message)}</p>
      <div class="state-panel__actions">
        <button class="button button--primary" type="button" data-reload>${icon('refresh')}重新加载</button>
        <a class="button button--ghost" href="#/enchantments">${icon('book')}打开附魔书</a>
      </div>
    </section>
  `;
}

function buildMilestones(total) {
  const definitions = [
    {
      threshold: 1,
      title: '翻开第一页',
      description: '收藏第一本满级附魔书。',
      icon: 'book',
    },
    {
      threshold: 10,
      title: '小有藏书',
      description: '收藏达到 10 本，书架上开始有模有样。',
      icon: 'layers',
    },
    {
      threshold: 20,
      title: '附魔学徒',
      description: '完成将近一半的图鉴，熟悉每一种附魔。',
      icon: 'sparkles',
    },
    {
      threshold: 30,
      title: '藏书大师',
      description: '三十本满级藏书，离全图鉴只差一步。',
      icon: 'trophy',
    },
    {
      threshold: total,
      title: '全图鉴达成',
      description: '集齐全部最高等级附魔，把手账写满。',
      icon: 'spark',
    },
  ];

  return definitions.filter(
    (definition, index) =>
      definition.threshold > 0 &&
      definition.threshold <= total &&
      (index === 0 || definition.threshold > definitions[index - 1].threshold),
  );
}

function milestoneMarkup(milestone, index, obtained) {
  const unlocked = obtained >= milestone.threshold;
  const progress = Math.min(obtained, milestone.threshold);

  return `
    <article
      class="milestone-card${unlocked ? ' is-unlocked' : ''}"
      data-step="${String(index + 1).padStart(2, '0')}"
      aria-label="${escapeHtml(milestone.title)}，${unlocked ? '已达成' : '未解锁'}"
    >
      <div class="milestone-card__top">
        <span class="milestone-icon">${icon(milestone.icon)}</span>
        <span class="milestone-state">
          ${unlocked ? `${icon('check')}已达成` : `${icon('lock')}未解锁`}
        </span>
      </div>
      <p class="milestone-step">STEP ${String(index + 1).padStart(2, '0')} · ${milestone.threshold} 本</p>
      <h2 class="milestone-title">${escapeHtml(milestone.title)}</h2>
      <p class="milestone-desc">${escapeHtml(milestone.description)}</p>
      <div class="milestone-progress">
        <progress class="meter" max="${milestone.threshold}" value="${progress}" aria-label="${escapeHtml(milestone.title)}进度"></progress>
        <span>${progress}/${milestone.threshold}</span>
      </div>
    </article>
  `;
}

function nextGoalMarkup(milestones, obtained, total) {
  const next = milestones.find((milestone) => obtained < milestone.threshold);

  if (!next) {
    return `
      <div class="next-goal">
        <div class="next-goal__head">
          <span class="next-goal__label">ALL MILESTONES</span>
          <span class="next-goal__value">${obtained}/${total}</span>
        </div>
        <p class="next-goal__title">全图鉴完成</p>
        <progress class="meter" max="${Math.max(total, 1)}" value="${obtained}" aria-label="全部里程碑完成"></progress>
        <div class="next-goal__foot">
          <span>所有阶段均已点亮</span>
          <span>收藏完成</span>
        </div>
      </div>
    `;
  }

  return `
    <div class="next-goal">
      <div class="next-goal__head">
        <span class="next-goal__label">NEXT MILESTONE</span>
        <span class="next-goal__value">${obtained}/${next.threshold}</span>
      </div>
      <p class="next-goal__title">${escapeHtml(next.title)}</p>
      <progress class="meter" max="${next.threshold}" value="${obtained}" aria-label="下一阶段进度"></progress>
      <div class="next-goal__foot">
        <span>再收录 ${next.threshold - obtained} 本</span>
        <span>目标 ${next.threshold} 本</span>
      </div>
    </div>
  `;
}

function masteryMarkup(categories) {
  return categories
    .map((category) => {
      const complete = category.total > 0 && category.obtained === category.total;

      return `
        <div class="mastery-item${complete ? ' is-complete' : ''}" data-category="${escapeHtml(category.id)}">
          <span class="category-dot" aria-hidden="true"></span>
          <span>${escapeHtml(category.label)}</span>
          <span class="mastery-item__count">${category.obtained}/${category.total}${complete ? ' · MAX' : ''}</span>
        </div>
      `;
    })
    .join('');
}

function journeyMarkup(recent) {
  if (recent.length === 0) {
    return `
      <div class="empty-inline">
        ${icon('clock')}
        <p>还没有时间线记录。标记一本满级附魔后，这里会留下收录日期。</p>
        <a href="#/enchantments">去标记一本 →</a>
      </div>
    `;
  }

  return recent
    .map(
      (item) => `
        <div class="journey-item" data-category="${escapeHtml(item.category)}">
          <div class="journey-marker" aria-hidden="true">
            <span class="journey-marker__dot"></span>
            <span class="journey-marker__line"></span>
          </div>
          <div class="journey-copy">
            <p class="journey-date">${escapeHtml(formatDate(item.obtainedAt))} · ${escapeHtml(timeAgo(item.obtainedAt))}</p>
            <p class="journey-title">收录「${escapeHtml(item.nameZh)}」<small>MAX ${roman(item.maxLevel)}</small></p>
          </div>
        </div>
      `,
    )
    .join('');
}

function pageMarkup(summary) {
  const { total, obtained, percent, categories, recent } = summary;
  const milestones = buildMilestones(total);
  const unlockedCount = milestones.filter(
    (milestone) => obtained >= milestone.threshold,
  ).length;

  return `
    <section class="milestones-page">
      <header class="milestone-head">
        <div class="page-head__copy">
          <p class="eyebrow">MODULE / MILESTONES</p>
          <h1 class="page-title">收集<span class="page-title__accent">里程碑</span></h1>
          <p class="page-lead">
            用阶段目标记录收藏旅程。当前完成度 <strong>${percent}%</strong>，
            已点亮 ${unlockedCount} / ${milestones.length} 个阶段。
          </p>
        </div>
      </header>

      <section class="milestone-banner" aria-labelledby="milestone-banner-title">
        <div>
          <p class="eyebrow">COLLECTION JOURNEY</p>
          <h2 id="milestone-banner-title">每一本，都是一段旅程。</h2>
          <p>
            从第一本满级附魔开始，到集齐全图鉴。这里不设期限，
            只记录你已经走了多远，以及下一站还差几本。
          </p>
        </div>
        ${nextGoalMarkup(milestones, obtained, total)}
      </section>

      <div class="milestones-grid" aria-label="里程碑列表">
        ${milestones.map((milestone, index) => milestoneMarkup(milestone, index, obtained)).join('')}
      </div>

      <div class="milestone-bottom">
        <section class="panel" aria-labelledby="mastery-title">
          <div class="panel__head">
            <div>
              <h2 class="panel__title" id="mastery-title">${icon('layers')}分类制霸</h2>
              <p class="panel__hint">每一类都收齐时，会在这里留下 MAX 标记</p>
            </div>
          </div>
          <div class="mastery-grid">${masteryMarkup(categories)}</div>
        </section>

        <section class="panel" aria-labelledby="journey-title">
          <div class="panel__head">
            <div>
              <h2 class="panel__title" id="journey-title">${icon('clock')}收录时间线</h2>
              <p class="panel__hint">最近 ${recent.length} 次打标</p>
            </div>
            <a class="text-link panel__link" href="#/overview">总览${icon('arrowRight')}</a>
          </div>
          <div class="journey-list">${journeyMarkup(recent)}</div>
        </section>
      </div>
    </section>
  `;
}

export default {
  id: 'milestones',

  async mount(root) {
    controller = new AbortController();
    root.innerHTML = loadingMarkup();

    try {
      const summary = await api.summary(controller.signal);

      if (!summary || !Array.isArray(summary.categories)) {
        throw new Error('里程碑数据格式不正确。');
      }

      root.innerHTML = pageMarkup(summary);
    } catch (error) {
      if (error.name === 'AbortError') {
        return;
      }

      root.innerHTML = errorMarkup(
        error.message || '无法读取里程碑，请确认本地服务正常运行。',
      );
      root.querySelector('[data-reload]')?.addEventListener('click', () => {
        window.location.reload();
      });
    }
  },

  unmount() {
    controller?.abort();
    controller = null;
  },
};

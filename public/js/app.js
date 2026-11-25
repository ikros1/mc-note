import { api } from './api.js';
import { icon } from './icons.js';
import {
  DEFAULT_MODULE_ID,
  findModule,
  moduleRegistry,
} from './modules/registry.js';

const nav = document.querySelector('#module-nav');
const root = document.querySelector('#module-root');
const dbState = document.querySelector('#db-state');
const dbStateText = document.querySelector('#db-state-text');
const toastRegion = document.querySelector('#toast-region');
const skipLink = document.querySelector('#skip-link');

let currentModule = null;
let navigationToken = 0;
let hasNavigated = false;

function buildNavigation() {
  nav.replaceChildren();

  for (const module of moduleRegistry) {
    const link = document.createElement('a');
    link.className = 'module-link';
    link.href = `#/${module.id}`;
    link.dataset.moduleId = module.id;
    link.title = module.description;
    link.innerHTML = `${icon(module.icon)}<span>${module.navLabel}</span>`;
    nav.append(link);
  }
}

function setActiveNavigation(moduleId) {
  for (const link of nav.querySelectorAll('.module-link')) {
    if (link.dataset.moduleId === moduleId) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }
}

function parseRoute() {
  const raw = window.location.hash.replace(/^#/, '');
  const separator = raw.indexOf('?');
  const rawPath = separator === -1 ? raw : raw.slice(0, separator);
  const rawQuery = separator === -1 ? '' : raw.slice(separator + 1);
  const id = rawPath.replace(/^\/+|\/+$/g, '') || DEFAULT_MODULE_ID;

  return {
    id,
    query: new URLSearchParams(rawQuery),
  };
}

function loadingMarkup(label) {
  return `
    <section class="route-loading" aria-live="polite">
      <span class="route-loading__sigil">${icon('spark')}</span>
      <p>正在展开${label ? `「${label}」` : ''}…</p>
    </section>
  `;
}

function errorMarkup(message) {
  return `
    <section class="state-panel state-panel--error">
      <span class="state-panel__icon">${icon('alert')}</span>
      <p class="eyebrow">MODULE FAILED TO LOAD</p>
      <h1>这个模块暂时打不开</h1>
      <p class="state-panel__message">${message}</p>
      <div class="state-panel__actions">
        <button class="button button--primary" type="button" data-retry>${icon('refresh')}重新加载</button>
        <a class="button button--ghost" href="#/${DEFAULT_MODULE_ID}">${icon('book')}回到附魔书</a>
      </div>
    </section>
  `;
}

function notFoundMarkup(moduleId) {
  const links = moduleRegistry
    .map(
      (module) =>
        `<a class="module-suggestion" href="#/${module.id}">
          <span class="module-suggestion__icon">${icon(module.icon)}</span>
          <span><strong>${module.navLabel}</strong><small>${module.description}</small></span>
          ${icon('arrowRight', 'module-suggestion__arrow')}
        </a>`,
    )
    .join('');

  return `
    <section class="state-panel">
      <span class="state-panel__icon">${icon('compass')}</span>
      <p class="eyebrow">404 / MODULE NOT FOUND</p>
      <h1>没有找到「${moduleId}」模块</h1>
      <p class="state-panel__message">它可能还没有注册，或者地址写错了。当前可用的模块：</p>
      <div class="module-suggestions">${links}</div>
    </section>
  `;
}

export function toast(message, { type = 'success', duration = 3200 } = {}) {
  if (!toastRegion) {
    return;
  }

  const element = document.createElement('div');
  element.className = `toast toast--${type}`;
  element.innerHTML = `
    <span class="toast__icon">${icon(type === 'error' ? 'alert' : type === 'info' ? 'sparkles' : 'check')}</span>
    <span class="toast__message"></span>
    <button class="toast__close" type="button" aria-label="关闭提示">${icon('close')}</button>
  `;
  element.querySelector('.toast__message').textContent = message;

  const remove = () => {
    if (!element.isConnected) {
      return;
    }

    element.classList.add('is-leaving');
    window.setTimeout(() => element.remove(), 180);
  };

  element.querySelector('.toast__close').addEventListener('click', remove);
  toastRegion.append(element);

  while (toastRegion.children.length > 3) {
    toastRegion.firstElementChild?.remove();
  }

  window.setTimeout(remove, duration);
}

async function navigate() {
  const token = ++navigationToken;
  const route = parseRoute();
  const definition = findModule(route.id);

  setActiveNavigation(route.id);
  document.body.dataset.module = route.id;

  if (currentModule?.unmount) {
    try {
      currentModule.unmount();
    } catch (error) {
      console.error('[mc-note] 模块卸载失败', error);
    }
  }
  currentModule = null;

  if (!definition) {
    document.title = '模块不存在 · 附魔手账';
    root.innerHTML = notFoundMarkup(route.id);
    if (hasNavigated) {
      root.focus({ preventScroll: true });
    }
    return;
  }

  document.title = `${definition.title} · 附魔手账`;
  root.setAttribute('aria-busy', 'true');
  root.innerHTML = loadingMarkup(definition.title);

  try {
    const loaded = await definition.load();

    if (token !== navigationToken) {
      loaded.default?.unmount?.();
      return;
    }

    if (!loaded.default || typeof loaded.default.mount !== 'function') {
      throw new Error('模块缺少 mount(root, context) 导出');
    }

    root.replaceChildren();
    await loaded.default.mount(root, {
      query: route.query,
      navigate: (path) => {
        window.location.hash = path.startsWith('#') ? path : `#${path}`;
      },
      toast,
      module: definition,
    });

    if (token !== navigationToken) {
      loaded.default.unmount?.();
      return;
    }

    currentModule = loaded.default;

    if (hasNavigated) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      root.focus({ preventScroll: true });
    }

    hasNavigated = true;
  } catch (error) {
    if (token !== navigationToken) {
      return;
    }

    console.error('[mc-note] 模块加载失败', error);
    document.title = '加载失败 · 附魔手账';
    root.innerHTML = errorMarkup('模块资源没有成功加载，请检查服务日志后重试。');

    root.querySelector('[data-retry]')?.addEventListener('click', () => {
      void navigate();
    });
  } finally {
    if (token === navigationToken) {
      root.removeAttribute('aria-busy');
    }
  }
}

async function checkDatabase() {
  try {
    const health = await api.health();
    dbState.classList.add('is-online');
    dbState.classList.remove('is-offline');
    dbStateText.textContent = `SQLite · ${health.enchantments} 条`;
    dbState.title = `数据库连接正常，数据版本 ${health.dataVersion}`;
  } catch {
    dbState.classList.remove('is-online');
    dbState.classList.add('is-offline');
    dbStateText.textContent = '数据库离线';
    dbState.title = '无法连接本地数据库';
  }
}

if (!window.location.hash) {
  window.history.replaceState(null, '', `#/${DEFAULT_MODULE_ID}`);
}

buildNavigation();
void checkDatabase();
void navigate();

window.addEventListener('hashchange', () => {
  void navigate();
});

skipLink?.addEventListener('click', () => {
  root.focus({ preventScroll: false });
  root.scrollIntoView({ block: 'start', behavior: 'smooth' });
});

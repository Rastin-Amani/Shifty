import './main.css';

import htmx from 'htmx.org';
import Alpine from 'alpinejs';

window.htmx = htmx;
window.Alpine = Alpine;

const THEME_KEY = 'shifty-theme';

function preferredTheme() {
    try {
        const stored = localStorage.getItem(THEME_KEY);
        if (stored === 'light' || stored === 'dark') return stored;
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
        return 'light';
    }
}

function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', theme === 'dark' ? '#1d232a' : '#ffffff');
}

/* Client UI state only. The server stays authoritative for data. */
Alpine.store('ui', {
    theme: document.documentElement.dataset.theme || preferredTheme(),
    sidebarOpen: false,

    toggleTheme() {
        const next = this.theme === 'dark' ? 'light' : 'dark';
        this.theme = next;
        applyTheme(next);
        try {
            localStorage.setItem(THEME_KEY, next);
        } catch {
            /* private mode: the choice simply does not persist */
        }
        this.notify(`${next === 'dark' ? 'Dark' : 'Light'} theme`, 'info');
    },

    notify(message, type = 'info') {
        window.dispatchEvent(new CustomEvent('show-toast', { detail: { message, type } }));
    },

    openModal(id) {
        const el = document.getElementById(id);
        if (el && typeof el.showModal === 'function') el.showModal();
    },

    closeModal(id) {
        const el = document.getElementById(id);
        if (el && typeof el.close === 'function') el.close();
    },
});

Alpine.start();

/* ── Toasts ─────────────────────────────────────────────────────────────── */
document.addEventListener('show-toast', (event) => {
    const detail = event.detail || {};
    const message = String(detail.message || '').trim();
    if (!message) return;

    const types = {
        info: 'alert-info',
        success: 'alert-success',
        warning: 'alert-warning',
        error: 'alert-error',
    };
    const type = types[detail.type] ? detail.type : 'info';
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `alert alert-soft ${types[type]} pointer-events-auto w-full max-w-sm translate-x-full opacity-0 transition-all duration-300`;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

    const text = document.createElement('span');
    text.className = 'min-w-0 flex-1 text-sm leading-5';
    text.textContent = message;
    toast.appendChild(text);
    container.appendChild(toast);

    requestAnimationFrame(() => toast.classList.remove('translate-x-full', 'opacity-0'));
    setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-x-8');
        setTimeout(() => toast.remove(), 300);
    }, 4200);
});

/* ── Delayed redirect after an action's toast has been read ─────────────── */
document.addEventListener('delayed-redirect', (event) => {
    const raw = event.detail && event.detail.url;
    if (!raw) return;
    let target;
    try {
        target = new URL(raw, window.location.origin);
    } catch {
        return;
    }
    if (target.origin !== window.location.origin) return;
    setTimeout(() => {
        window.location.href = target.href;
    }, 1200);
});

/* ── HTMX lifecycle: progress, button busy state, errors ────────────────── */
const busyButtons = new WeakMap();
const progressBar = document.getElementById('top-progress-bar');
let progressTimer;

function startProgress() {
    if (!progressBar) return;
    progressBar.style.transition = 'width 0.3s ease-out, opacity 0.1s ease-in';
    progressBar.style.opacity = '1';
    progressBar.style.width = '30%';
    progressTimer = setTimeout(() => {
        if (progressBar.style.opacity === '1') progressBar.style.width = '70%';
    }, 400);
}

function stopProgress() {
    clearTimeout(progressTimer);
    if (!progressBar || progressBar.style.opacity !== '1') return;
    progressBar.style.transition = 'width 0.2s ease-out, opacity 0.3s ease-out';
    progressBar.style.width = '100%';
    setTimeout(() => {
        progressBar.style.opacity = '0';
        setTimeout(() => {
            progressBar.style.transition = 'none';
            progressBar.style.width = '0%';
        }, 300);
    }, 300);
}

document.addEventListener('htmx:beforeRequest', (event) => {
    const elt = event.detail && event.detail.elt;
    const form = elt && elt.closest ? elt.closest('form') : null;
    const button = form
        ? form.querySelector('[type="submit"]')
        : elt && elt.matches && elt.matches('[type="submit"]')
          ? elt
          : null;

    if (button && !button.disabled) {
        button.classList.add('loading');
        button.setAttribute('aria-busy', 'true');
        button.disabled = true;
        busyButtons.set(elt, button);
    }
    startProgress();
});

document.addEventListener('htmx:afterRequest', (event) => {
    const elt = event.detail && event.detail.elt;
    const button = elt && busyButtons.get(elt);
    if (button) {
        button.classList.remove('loading');
        button.removeAttribute('aria-busy');
        button.disabled = false;
        busyButtons.delete(elt);
    }
    stopProgress();
});

document.addEventListener('htmx:sendError', () => {
    Alpine.store('ui').notify('Could not reach the server. Please try again.', 'error');
});

document.addEventListener('htmx:responseError', () => {
    Alpine.store('ui').notify('Something went wrong. Please try again.', 'error');
});

/* ── Shell state after partial navigation ───────────────────────────────── */
function syncChrome() {
    const path = window.location.pathname;
    document.querySelectorAll('[data-nav]').forEach((link) => {
        const href = new URL(link.href, window.location.origin).pathname;
        const active = href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`);
        if (active) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    });

    const drawer = document.getElementById('nav-drawer');
    if (drawer) drawer.checked = false;
    try {
        Alpine.store('ui').sidebarOpen = false;
    } catch {
        /* store not ready during early parsing */
    }

    const titled = document.querySelector('#page-content [data-page-title]');
    const appName = document.querySelector('meta[name="app-name"]')?.content || 'Shifty';
    if (titled) document.title = `${titled.dataset.pageTitle} · ${appName}`;
}

document.addEventListener('htmx:afterSwap', syncChrome);
document.addEventListener('htmx:pushedIntoHistory', syncChrome);
window.addEventListener('popstate', () => setTimeout(syncChrome, 0));
document.addEventListener('DOMContentLoaded', syncChrome);

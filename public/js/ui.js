// Tiny DOM helpers. Everything user-supplied goes through textContent, never innerHTML.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  const add = (c) => {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(add);
    else el.append(c.nodeType ? c : document.createTextNode(String(c)));
  };
  kids.forEach(add);
  return el;
}
export const $ = (s, r = document) => r.querySelector(s);
export const clear = (el) => { while (el.firstChild) el.firstChild.remove(); return el; };

export function toast(msg, bad = false) {
  const t = h('div', { class: 'toast' + (bad ? ' bad' : ''), role: 'status' }, msg);
  $('#toasts').append(t);
  setTimeout(() => t.remove(), 3600);
}

const tip = () => $('#tooltip');
export function showTip(e, title, sub) {
  const t = tip(); clear(t).append(h('b', {}, title), sub ? h('span', {}, sub) : null);
  const x = Math.min(window.innerWidth - 250, e.clientX + 14), y = e.clientY + 16;
  t.style.left = x + 'px'; t.style.top = y + 'px'; t.classList.add('on');
}
export const hideTip = () => tip().classList.remove('on');

let openLayer = null;
export function closeLayer() {
  if (!openLayer) return;
  const { scrim, panel, prev } = openLayer; openLayer = null;
  scrim.classList.remove('on'); panel.classList.remove('on');
  setTimeout(() => { scrim.remove(); panel.remove(); }, 250);
  prev?.focus?.();
}
function mount(panel, label) {
  closeLayer();
  const scrim = h('div', { class: 'scrim', onclick: closeLayer });
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', label);
  document.body.append(scrim, panel);
  openLayer = { scrim, panel, prev: document.activeElement };
  requestAnimationFrame(() => { scrim.classList.add('on'); panel.classList.add('on'); (panel.querySelector('input,select,textarea,button.btn') || panel).focus?.(); });
}
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeLayer();
  if (e.key === 'Tab' && openLayer) {
    const f = [...openLayer.panel.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,summary')].filter((x) => x.offsetParent);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
export function drawer(title, body, footer) {
  const panel = h('aside', { class: 'drawer', tabindex: '-1' },
    h('header', {}, h('h2', {}, title), h('button', { class: 'x', 'aria-label': 'Close', onclick: closeLayer }, '✕')),
    h('div', { class: 'body' }, body), footer ? h('footer', {}, footer) : null);
  mount(panel, title); return panel;
}
export function modal(title, body) {
  const panel = h('div', { class: 'modal', tabindex: '-1' }, h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '12px' } }, h('h2', {}, title), h('button', { class: 'x', 'aria-label': 'Close', onclick: closeLayer }, '✕')), body);
  mount(panel, title); return panel;
}
export const icon = {
  heart: () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '16'); s.setAttribute('height', '16'); s.innerHTML = '<path d="M12 21s-7-4.6-9.3-9.2C1.2 8.6 3 5 6.4 5c2 0 3.4 1 4.2 2.4h.8C12.2 6 13.6 5 15.6 5 19 5 20.8 8.6 21.3 11.8 19 16.4 12 21 12 21z" fill="currentColor"/>'; return s; },
};

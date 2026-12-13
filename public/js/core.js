export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
export const icon = (name) => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;

const whole = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });
export const rupees = (paise) => (paise % 100 ? exact : whole).format(paise / 100);

export const pageData = (id, root = document) => {
  const el = root.querySelector(`#${id}`);
  return el ? JSON.parse(el.textContent) : null;
};

/** Saved in the shopper's browser. Falls back to memory when storage is blocked. */
const memory = {};
export const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(`tb.${key}`);
      return v === null ? memory[key] ?? fallback : JSON.parse(v);
    } catch { return memory[key] ?? fallback; }
  },
  set(key, value) {
    memory[key] = value;
    try { localStorage.setItem(`tb.${key}`, JSON.stringify(value)); } catch { /* private mode */ }
  },
};

export async function api(path, body) {
  let res;
  try {
    res = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw Object.assign(new Error('We can’t reach the shop. Check your internet and try again.'), { offline: true });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Please try again.'), data, { status: res.status });
  return data;
}

let toastTimer;
export function toast(message) {
  const el = $('[data-toast]');
  // A toast under an open window would be hidden, so move it into the top one.
  ($$('dialog[open]').at(-1) || document.body).append(el);
  el.textContent = message;
  requestAnimationFrame(() => el.classList.add('is-on'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-on'), 3200);
}

export function openDialog(id) {
  const d = document.getElementById(id);
  if (!d) return null;
  if (!d.open) {
    d.showModal();
    d.dispatchEvent(new CustomEvent('opened'));
  }
  return d;
}

export const closeDialogs = () => $$('dialog[open]').forEach((d) => d.close());

export const busy = (btn, on) => {
  btn?.classList.toggle('is-busy', on);
  btn?.setAttribute('aria-busy', String(on));
};

export const later = (fn, ms) => {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
};

/** Puts server messages next to the boxes they belong to, and focuses the first one. */
export function showErrors(form, fields = {}) {
  $$('.field__error', form).forEach((p) => { p.hidden = true; });
  $$('[aria-invalid]', form).forEach((i) => i.removeAttribute('aria-invalid'));
  let first = null;
  for (const [name, message] of Object.entries(fields)) {
    const input = form.elements[name];
    const el = input instanceof RadioNodeList ? input[0] : input;
    const note = el && (document.getElementById(`${el.id}-msg`) || document.getElementById(`${name}-msg`));
    if (note) { note.textContent = message; note.hidden = false; }
    if (el) { el.setAttribute('aria-invalid', 'true'); first ||= el; }
  }
  first?.focus();
  first?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  return Boolean(first);
}

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

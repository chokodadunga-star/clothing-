import { $, $$, api, busy, showErrors, toast } from './core.js';

const say = (form, message, good) => {
  let el = $('.form-msg', form);
  if (!el) {
    el = Object.assign(document.createElement('p'), { className: 'form-msg' });
    el.setAttribute('role', 'status');
    form.append(el);
  }
  el.textContent = message;
  el.className = `form-msg ${good ? 'is-good' : 'is-bad'}`;
};

/** What each form does after the shop accepts it. */
const after = {
  login: () => { location.href = $('[data-next]')?.dataset.next || '/account'; },
  register: () => { location.href = $('[data-next]')?.dataset.next || '/account'; },
  reset: () => { location.href = '/account'; },
  track: (form, r) => {
    const box = $('[data-track-result]');
    box.innerHTML = r.markup;
    box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  },
  profile: (form, r) => say(form, r.message, true),
};

export function initForms() {
  document.addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-form]');
    if (!form) return;
    e.preventDefault();
    const kind = form.dataset.form;
    const btn = $('button:not([type="button"])', form);
    showErrors(form, {});
    $('.form-msg', form)?.remove();
    busy(btn, true);
    try {
      const r = await api(`/api/${kind}`, Object.fromEntries(new FormData(form)));
      if (after[kind]) after[kind](form, r);
      else {
        form.reset();
        const dialog = form.closest('dialog');
        if (dialog) { dialog.close(); toast(r.message); } else say(form, r.message, true);
      }
    } catch (err) {
      if (kind === 'track') $('[data-track-result]').innerHTML = '';
      if (!(err.fields && showErrors(form, err.fields))) say(form, err.message, false);
    }
    busy(btn, false);
  });

  document.addEventListener('input', (e) => {
    if (!e.target.hasAttribute?.('aria-invalid')) return;
    e.target.removeAttribute('aria-invalid');
    const note = document.getElementById(`${e.target.id}-msg`);
    if (note) note.hidden = true;
  });

  $('[data-news]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const msg = $('[data-news-msg]', form);
    try {
      const r = await api('/api/subscribe', { email: form.elements.email.value });
      msg.textContent = r.message;
      form.elements.email.value = '';
    } catch (err) { msg.textContent = err.fields?.email || err.message; }
  });
}

export function initAccount() {
  document.addEventListener('click', async (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab) {
      $$('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== tab.dataset.tab; });
      $$('[role="tab"]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === tab.dataset.tab)));
      $('input', $(`[data-pane="${tab.dataset.tab}"]`)).focus();
    }
    if (e.target.closest('[data-logout]')) {
      try { await api('/api/logout', {}); location.href = '/'; } catch (err) { toast(err.message); }
    }
  });
}

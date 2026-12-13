const form = document.querySelector('[data-gate]');
const error = document.querySelector('[data-gate-error]');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  error.hidden = true;
  const btn = form.querySelector('button');
  btn.disabled = true;
  try {
    const res = await fetch(`/api/admin/${form.dataset.gate}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    location.reload();
  } catch (err) {
    error.textContent = err.message || 'That didn’t work. Please try again.';
    error.hidden = false;
    btn.disabled = false;
    form.elements.password.focus();
  }
});

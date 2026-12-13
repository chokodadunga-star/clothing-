import { html, rupees, uid } from './util.js';

/**
 * Sends an email through Resend when RESEND_API_KEY and EMAIL_FROM are set.
 * Until then every email is kept in data/outbox.json, where the admin page shows it.
 */
export async function sendEmail({ db, env }, { to, subject, body }) {
  const entry = { id: uid('e_'), at: new Date().toISOString(), to, subject, body: String(body), status: 'saved' };
  if (env.RESEND_API_KEY && env.EMAIL_FROM) {
    try {
      const res = await fetch(`${env.RESEND_API_BASE || 'https://api.resend.com'}/emails`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.RESEND_API_KEY}` },
        body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, html: String(body) }),
        signal: AbortSignal.timeout(10000),
      });
      entry.status = res.ok ? 'sent' : 'failed';
      if (!res.ok) console.error(`Email to a customer failed (${res.status})`);
    } catch (err) {
      entry.status = 'failed';
      console.error('Email could not be sent:', err.message);
    }
  }
  const outbox = db.get('outbox');
  outbox.unshift(entry);
  outbox.length = Math.min(outbox.length, 200);
  db.save('outbox');
  return entry.status;
}

const frame = (brand, title, inner) => html`<div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#17132b">
<p style="font-size:20px;font-weight:700;color:#2f22c9;margin:0 0 20px">${brand}</p>
<h1 style="font-size:24px;margin:0 0 12px">${title}</h1>${inner}</div>`;

const itemRows = (order) => order.items.map((i) => html`<tr>
<td style="padding:8px 0;border-bottom:1px solid #dddbe8">${i.title}<br><span style="color:#5b5675">${i.colorName}, ${i.size}, quantity ${i.qty}</span></td>
<td style="padding:8px 0;border-bottom:1px solid #dddbe8;text-align:right">${rupees(i.total)}</td></tr>`);

export function orderEmail(settings, order, link) {
  const c = order.customer;
  return {
    to: c.email,
    subject: `Order ${order.id} is confirmed`,
    body: frame(settings.brand.name, `Thank you, ${c.firstName}`, html`
<p>We have your order ${order.id}. It should arrive between ${order.delivery.label.replace(' to ', ' and ')}.</p>
<table style="width:100%;border-collapse:collapse">${itemRows(order)}
<tr><td style="padding:12px 0;font-weight:700">Total</td><td style="padding:12px 0;font-weight:700;text-align:right">${rupees(order.totals.total)}</td></tr></table>
<p>${order.payment.method === 'cod' ? `Please keep ${rupees(order.totals.total)} ready for the courier.` : 'Your payment has been received.'}</p>
<p>Delivering to ${c.firstName} ${c.lastName}, ${c.address1}${c.address2 ? `, ${c.address2}` : ''}, ${c.city}, ${c.state} ${c.pin}.</p>
<p><a href="${link}" style="color:#2f22c9">See your order</a></p>`),
  };
}

export function shippedEmail(settings, order, link) {
  const t = order.tracking;
  return {
    to: order.customer.email,
    subject: `Order ${order.id} is on its way`,
    body: frame(settings.brand.name, 'Your order has been shipped', html`
<p>${t.courier ? `It is travelling with ${t.courier}.` : 'It is on its way to you.'} ${t.number ? `Tracking number: ${t.number}.` : ''}</p>
<p><a href="${link}" style="color:#2f22c9">See your order</a></p>`),
  };
}

export function resetEmail(settings, to, link) {
  return {
    to,
    subject: 'Choose a new password',
    body: frame(settings.brand.name, 'Choose a new password', html`
<p>Open this link within one hour to choose a new password.</p>
<p><a href="${link}" style="color:#2f22c9">Choose a new password</a></p>
<p>If you didn’t ask for this, you can ignore this email.</p>`),
  };
}

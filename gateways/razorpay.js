import crypto from 'node:crypto';
import { sameText } from '../lib/util.js';

const hmac = (text, secret) => crypto.createHmac('sha256', secret).update(text).digest('hex');

/**
 * Razorpay: UPI, cards, netbanking and wallets.
 * To switch it on, put your keys in .env and set PAYMENT_GATEWAY=razorpay.
 * Also turn on automatic capture in your Razorpay dashboard (Payment Capture setting).
 */
export default {
  id: 'razorpay',
  name: 'Razorpay',
  label: 'UPI, cards, netbanking and wallets',
  needs: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'],

  // Addresses the browser is allowed to talk to during checkout.
  csp: {
    script: ['https://checkout.razorpay.com'],
    frame: ['https://api.razorpay.com', 'https://checkout.razorpay.com'],
    connect: ['https://api.razorpay.com', 'https://lumberjack.razorpay.com'],
    img: ['https://*.razorpay.com'],
  },

  async createPayment({ order, amount, settings, env }) {
    const base = env.RAZORPAY_API_BASE || 'https://api.razorpay.com';
    const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64');
    const res = await fetch(`${base}/v1/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Basic ${auth}` },
      // Receipts must be unique, and one order can have several payment attempts.
      body: JSON.stringify({ amount, currency: 'INR', receipt: `${order.id}-${Date.now().toString(36)}`, notes: { order: order.id } }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.id) throw new Error(`Razorpay refused the order (${res.status}): ${data.error?.description || 'no reason given'}`);
    return {
      ref: data.id,
      client: {
        type: 'razorpay',
        key: env.RAZORPAY_KEY_ID,
        orderId: data.id,
        amount,
        currency: 'INR',
        name: settings.brand.name,
        description: `Order ${order.id}`,
        prefill: {
          name: `${order.customer.firstName} ${order.customer.lastName}`,
          email: order.customer.email,
          contact: `+91${order.customer.phone}`,
        },
      },
    };
  },

  async confirmPayment({ order, payload, env }) {
    const ref = order.payment.refs.find((r) => r === payload.razorpay_order_id);
    if (!ref || !payload.razorpay_payment_id) return { paid: false, reason: 'This payment doesn’t match the order.' };
    const good = hmac(`${ref}|${payload.razorpay_payment_id}`, env.RAZORPAY_KEY_SECRET);
    return sameText(good, payload.razorpay_signature)
      ? { paid: true, paymentId: payload.razorpay_payment_id }
      : { paid: false, reason: 'The payment could not be verified.' };
  },

  /** Razorpay calls this address itself, so an order is still marked paid if the customer closes the page. */
  async readWebhook({ rawBody, headers, env }) {
    if (!env.RAZORPAY_WEBHOOK_SECRET) return { ok: false };
    if (!sameText(hmac(rawBody, env.RAZORPAY_WEBHOOK_SECRET), headers['x-razorpay-signature'])) return { ok: false };
    const event = JSON.parse(rawBody.toString('utf8'));
    if (!['payment.captured', 'order.paid'].includes(event.event)) return { ok: true, paid: false };
    const p = event.payload?.payment?.entity || {};
    return { ok: true, paid: p.status === 'captured', ref: p.order_id, paymentId: p.id, amount: p.amount, currency: p.currency };
  },
};

import crypto from 'node:crypto';

/**
 * A pretend gateway for trying the shop on your own computer. No money moves.
 * It is switched off automatically when NODE_ENV=production.
 */
export default {
  id: 'test',
  name: 'Test payments',
  label: 'Test payment, no money moves',
  needs: [],
  csp: {},

  async createPayment({ order, amount }) {
    const ref = `test_${crypto.randomBytes(8).toString('hex')}`;
    return { ref, client: { type: 'test', ref, amount, description: `Order ${order.id}` } };
  },

  async confirmPayment({ order, payload }) {
    if (!order.payment.refs.includes(payload.ref)) return { paid: false, reason: 'This payment doesn’t match the order.' };
    return payload.result === 'success'
      ? { paid: true, paymentId: `pay_${payload.ref}` }
      : { paid: false, reason: 'The test payment was declined.' };
  },

  async readWebhook() {
    return { ok: false };
  },
};

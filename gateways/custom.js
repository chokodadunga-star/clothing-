/**
 * YOUR OWN GATEWAY GOES HERE
 *
 * Use this file for any gateway other than Razorpay (Cashfree, PayU, PhonePe, CCAvenue, Stripe and so on).
 * The shop, cart, stock and orders already work. Only these three functions need your gateway's code.
 *
 * 1. Write the names of your keys in "needs" and put their values in .env
 * 2. Fill in the three functions below using your gateway's documentation
 * 3. Set PAYMENT_GATEWAY=custom in .env and restart the shop
 */
export default {
  id: 'custom',
  name: 'Your gateway',
  label: 'UPI, cards and netbanking',

  // The shop stays in "not connected" mode until every key listed here has a value in .env
  needs: ['CUSTOM_GATEWAY_KEY', 'CUSTOM_GATEWAY_SECRET'],

  // Web addresses your gateway's checkout page or pop-up uses.
  csp: { script: [], frame: [], connect: [], img: [], form: [] },

  /**
   * Runs when the customer presses Pay. Ask your gateway to start a payment.
   *
   * order  = the saved order (order.id, order.customer, order.items)
   * amount = the total in paise, so 149900 means ₹1,499
   * urls.returnTo = where the gateway should send the customer afterwards
   * env    = the values from your .env file
   *
   * Return the gateway's own reference, plus ONE of these:
   *   client: { type: 'redirect', url: 'https://...' }                    send the customer to a payment page
   *   client: { type: 'form', action: 'https://...', fields: { ... } }    post a form to a payment page
   */
  async createPayment({ order, amount, urls, env }) {
    throw new Error('Custom gateway: createPayment is not written yet. Open gateways/custom.js');
  },

  /**
   * Runs when the customer comes back from the payment page.
   * payload holds everything the gateway sent back.
   * ALWAYS check the gateway's signature, or ask its status API, before saying a payment is real.
   *
   * Return { paid: true, paymentId: '...' } or { paid: false, reason: '...' }
   */
  async confirmPayment({ order, payload, env }) {
    return { paid: false, reason: 'Custom gateway: confirmPayment is not written yet.' };
  },

  /**
   * Runs when the gateway calls https://your-site/payment/webhook by itself.
   * Check the signature first, using rawBody exactly as it arrived.
   *
   * Return { ok: true, paid: true, ref, paymentId, amount } with amount in paise,
   * or { ok: false } if the signature is wrong.
   */
  async readWebhook({ rawBody, headers, env }) {
    return { ok: false };
  },
};

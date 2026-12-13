import razorpay from './razorpay.js';
import custom from './custom.js';
import test from './test.js';

const ALL = { razorpay, custom, test };

/**
 * Picks the payment gateway named in .env (PAYMENT_GATEWAY).
 * The pretend gateway can never run on a live site, so nobody can "pay" without paying.
 */
export function pickGateway(env) {
  const isProd = env.NODE_ENV === 'production';
  const wanted = String(env.PAYMENT_GATEWAY || (isProd ? '' : 'test')).toLowerCase();
  const g = ALL[wanted];
  if (!g || (g === test && isProd)) {
    return { id: 'none', name: 'none', label: '', ready: false, live: false, csp: {}, missing: ['PAYMENT_GATEWAY'] };
  }
  const missing = g.needs.filter((key) => !env[key]);
  return {
    ...g,
    ready: missing.length === 0,
    missing,
    live: g !== test,
    createPayment: (args) => g.createPayment({ ...args, env }),
    confirmPayment: (args) => g.confirmPayment({ ...args, env }),
    readWebhook: (args) => g.readWebhook({ ...args, env }),
  };
}

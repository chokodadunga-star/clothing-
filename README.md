# TrendBrand shop

Your online clothing store. It needs [Node.js](https://nodejs.org) 22.9 or newer and nothing else.

## Start it

```bash
npm start
```

- Shop: http://localhost:4000
- Admin: http://localhost:4000/admin

The first time you open the admin page, it asks you to choose a password.

## Add your clothes, photos and prices

Everything is done in the admin page. No code.

1. Open **Products** and press **Add a product**, or press **Edit** on a sample.
2. Type the name and price. "Price before discount" is optional and shows crossed out.
3. Choose the sizes.
4. Add each colour, drop in its photos (up to 30 per colour) and type how many you have in each size.
5. Tick the categories and labels, then press **Save product**.

When you have added your own, press **Remove all samples**.

Photos are made smaller automatically. Tall photos, 3 by 4, look best.

## Connect your payment gateway

Copy `.env.example`, name the copy `.env`, and fill it in. Keep that file private.

**Razorpay** is already built in:

```
PAYMENT_GATEWAY=razorpay
RAZORPAY_KEY_ID=your key id
RAZORPAY_KEY_SECRET=your key secret
RAZORPAY_WEBHOOK_SECRET=the secret you choose for the webhook
```

In the Razorpay dashboard:

- Turn on automatic payment capture.
- Add a webhook to `https://your-site/payment/webhook` for `payment.captured` and `order.paid`, with the same webhook secret.

Use Razorpay's test keys first, place an order, then switch to live keys.

**Any other gateway**: set `PAYMENT_GATEWAY=custom` and fill in the three functions in `gateways/custom.js`. The notes in that file explain each one.

Until a gateway is connected, the shop uses pretend payments on your computer. A live site never offers them.

### Links your gateway will ask for

Gateways usually check these pages before they approve a shop. Replace `your-site` with your address:

| Page | Link |
| --- | --- |
| Pricing | `https://your-site/pages/pricing` |
| Refund and cancellation | `https://your-site/pages/refund-policy` |
| Privacy policy | `https://your-site/pages/privacy-policy` |
| Terms and conditions | `https://your-site/pages/terms-and-conditions` |
| Shipping policy | `https://your-site/pages/shipping-policy` |
| Contact us | `https://your-site/contact` |
| About us | `https://your-site/pages/about` |

Edit their text in the admin page under **Pages**. The price table, delivery charges and contact details on them fill in from your shop, so add your products and fill in **Shop details** first.

## Before you go live

The **Start here** screen in the admin page lists what is left. Check these with care:

- **Offers.** Buy 2 get 10% off, the HELLO10 code and free delivery are switched on.
- **Cash on delivery** is on, for orders up to ₹5,000.
- **Returns** are set to 7 days, and refunds to 7 working days.
- **Size guide** numbers must match your clothes.
- **Pages** (pricing, refund, privacy, terms, shipping) are drafts in plain language. Change them to match how you work, and ask a lawyer or CA to read them before you go live.

## Put it on the internet

Use hosting that runs Node.js and keeps files on disk, such as a small VPS. Hosting that only serves static files, or wipes its disk on each restart, will not work.

In `.env` on the server, set:

```
NODE_ENV=production
SITE_URL=https://your-site
TRUST_PROXY=1
```

Set `TRUST_PROXY=1` only if the shop runs behind Nginx, Cloudflare or a similar proxy.

If no admin password is set yet, the live shop prints a setup code when it starts. The admin page asks for it once.

## Emails

Without an email service, order emails are saved under **Messages** in the admin page and are not sent. To send them, add a [Resend](https://resend.com) key and a sender address to `.env`.

## Back up

Everything you add lives in the `data` folder: products, photos, orders and settings. Copy that folder somewhere safe often.

## Check that it works

```bash
npm test
```

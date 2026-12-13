import { todayIN } from '../lib/util.js';

/**
 * Starting text for the information pages. The owner edits these in the admin page.
 *
 * Words in {{double brackets}} fill themselves in from the shop's settings.
 * {{priceList}}, {{deliveryCharges}} and {{contactCard}} go on a line of their own and become a table.
 */
export const defaultPages = () => {
  const updated = todayIN();
  return [
    {
      handle: 'pricing',
      title: 'Pricing',
      group: 'policy',
      updated,
      body: `Every price in our shop is in Indian rupees (₹) and includes all taxes. The price on the product page is what you pay for that piece.

## What our clothes cost
{{priceList}}

These prices come straight from the shop, so they are always up to date. Open any piece to see its exact price.

## Delivery and other charges
{{deliveryCharges}}

There are no hidden charges. You see the full total, with delivery and any discount, before you pay.

## Discounts
{{offerLine}} Each order can use one offer. If you qualify for more than one, we apply the one that saves you more.

## Ways to pay
{{paymentLine}}

## If a price changes
Our prices can go up or down. A change never affects an order you have already placed. If we listed something at the wrong price by mistake, we tell you before sending it. You can then pay the right price or cancel for a full refund.`,
    },
    {
      handle: 'refund-policy',
      title: 'Refund policy',
      group: 'policy',
      updated,
      body: `This page explains when you can return or exchange something from {{brand}}, and how you get your money back.

## Time limit
Tell us within {{returnDays}} days of delivery. After that we can’t accept a return or an exchange.

## What you can send back
- Pieces you have not worn, washed or altered
- Pieces with their tags still attached
- Complete combos and packs, with every piece included

## What you can’t send back
- Pieces stitched or altered to your own measurements, unless they arrived faulty
- Pieces with stains, strong smells or damage that happened after delivery

## Wrong, damaged or faulty pieces
Tell us within 48 hours of delivery and send clear photos of the piece and the parcel. A short video of you opening the parcel helps us settle it faster. We send a replacement or refund you in full, and you pay nothing for sending it back.

## How to ask
Write to {{email}} with your order number, the piece and the reason. We reply within 48 hours and tell you what happens next. Please don’t post anything before you hear from us.

## Exchanges
You can swap for another size or colour if we have it. If we don’t, we refund you instead.

## Cost of sending it back
If the mistake was ours, we pay. If you changed your mind or the size didn’t suit you, you pay the return postage.

## Refunds
We check the piece when it reaches us, then send your refund within {{refundDays}} working days.

- If you paid online, the money goes back to the card, UPI or bank account you used. Your bank may need a few more days to show it.
- If you paid in cash, we ask for your UPI ID or bank details and send it there.

We refund what you actually paid for the piece, after any discount. We refund the delivery charge only if we sent something wrong or faulty.

## Cancelling an order
You can cancel free of charge until we ship your order. Write to us with the order number. If you paid online, we refund the full amount. Once the order has shipped, please wait for it to arrive and then ask for a return.

## If we have to cancel
Sometimes a piece turns out to be unavailable, or no courier reaches an address. If that happens, we tell you and refund everything you paid for it.

## Contact
{{contactCard}}`,
    },
    {
      handle: 'privacy-policy',
      title: 'Privacy policy',
      group: 'policy',
      updated,
      body: `This page explains what {{brand}} learns about you, why we need it, and what you can ask us to do with it. “We” means {{legalName}}.

## What we collect
- When you order: your name, mobile number, email, delivery address and the pieces you bought
- When you make an account: your name, email and a scrambled copy of your password that nobody here can read
- When you write to us or leave a review: your name, email, message, and your phone number if you give it
- When you join our email list: your email address
- When you visit: your internet address, kept for a short time to stop misuse

We never see or store your card number, CVV or UPI PIN. Those go directly to our payment provider.

## Why we need it
- To pack, deliver and support your order
- To answer your questions
- To keep the bills and records that Indian tax law asks for
- To stop fraud and false orders
- To send you offers, only if you joined our email list

## Who else sees it
- Couriers get your name, address and phone number so they can deliver
- Our payment provider handles your payment and checks it for fraud
- The companies that run our website and send our emails store information for us
- Government offices get information only when the law requires it

We do not sell your information to anyone.

## Cookies and saved items
We use one cookie to keep you signed in to your account. Your cart, wishlist and recently viewed pieces are saved in your own browser, and you can clear them there at any time. We don’t use advertising or tracking cookies, so there is nothing extra to switch off.

Our pages load a font from Google, so Google sees your internet address. The payment window belongs to our payment provider and follows its own privacy policy.

## How long we keep it
We keep order records for as long as tax law asks. We delete other details when we no longer need them, or when you ask us to.

## Your choices
You can ask us to:
- Show you the information we hold about you
- Correct anything that is wrong
- Delete what we don’t have to keep by law
- Stop sending you offers

Write to {{email}} and we will act on it within one month. If you are not happy with our answer, you can complain to the data protection authority in India.

## Children
Our shop is meant for adults. If you are under 18, please ask a parent or guardian to order for you.

## Keeping it safe
Your details travel over an encrypted connection, and only people who handle orders can see them. No website can promise perfect safety. If something goes wrong that affects you, we will tell you.

## Changes to this page
When we change this policy, we update the date at the top.

## Contact and complaints
We confirm every complaint within 48 hours and settle it within one month.

{{contactCard}}`,
    },
    {
      handle: 'terms-and-conditions',
      title: 'Terms and conditions',
      group: 'policy',
      updated,
      body: `These terms apply when you use this website or buy from us. Please read them before you order. “We” means {{legalName}}.

## Who can order
You must be 18 or older, or order with the help of a parent or guardian. Please give your real name, a phone number that works and a complete address, so that your order can reach you.

## Our clothes
We try to show every piece as it really looks. Screens show colours differently, and prints, checks and washes vary a little from piece to piece. Measurements can differ by about half an inch. Please check the size guide before you order.

## Prices and payment
Our Pricing page explains prices, delivery charges and ways to pay. An order paid online is confirmed once your payment goes through.

## Your order
Your order is confirmed when you see your order number. We may still have to cancel it if:
- The piece is no longer available
- It was listed at an obviously wrong price
- No courier can deliver to your address
- The order looks false or fraudulent

If we cancel, we tell you and refund everything you paid.

## Delivery
Delivery dates are our best estimate, not a promise. Our Shipping policy has the details.

## Cash on delivery
Please be ready to pay when the parcel arrives. If you refuse parcels again and again without a reason, we may ask you to pay online in future.

## Returns and refunds
Our Refund policy explains returns, exchanges, refunds and cancelling.

## Offers and coupon codes
Each order can use one offer. Offers can’t be exchanged for cash, and we can end them at any time. Ending an offer doesn’t change orders already placed.

## Your account
Keep your password to yourself. Tell us quickly if you think someone else has used your account.

## Reviews
Please review only what you have bought, honestly and politely. We may hide reviews that are false, rude or about something else. By sending a review, you let us show it on this site.

## Our photos, words and name
The name, logo, photos, text and design of this site belong to us or to people who let us use them. Please don’t copy or use them without our written permission.

## Using the site fairly
Don’t place false orders, try to break into the site, or use software that overloads it or copies from it.

## Our responsibility
We are responsible for sending you what you ordered, in good condition. If we fail, we owe you no more than the amount you paid for that order. We are not responsible for delays we can’t control, such as strikes, floods or courier problems. Nothing here takes away the rights Indian consumer law gives you.

## If we disagree
Please write to us first, and we will try to settle it. These terms follow the laws of India, and the courts where our business is based can decide a dispute. You can also go to the consumer commission for your own area.

## Changes to these terms
We may update these terms. The version on this page on the day you order is the one that applies to that order.

## Contact
{{contactCard}}`,
    },
    {
      handle: 'shipping-policy',
      title: 'Shipping policy',
      group: 'policy',
      updated,
      body: `## Where we deliver
We deliver to addresses in India. We don’t ship to other countries yet.

## Time and charges
{{deliveryCharges}}

Days are counted from the day you order. Hill, island and north-east addresses can take a few days more. Checkout shows the dates for your PIN code before you pay.

## Following your parcel
When your parcel leaves us, we add the courier’s name and tracking number to your order. Use the Track order page to see it.

## Your address
Please check your address and phone number before you order. If you spot a mistake, write to us straight away. We can change it until the order is shipped. If a parcel comes back because the address was wrong, we may ask you to pay for sending it again.

## Late parcels
Festivals, bad weather and strikes can slow couriers down. If your parcel is more than three days late, write to {{email}} with your order number and we will chase it.

## Lost or damaged parcels
If a parcel is lost on the way, we send it again or refund you in full. If it looks opened or badly damaged, take a photo before you accept it and tell us within 48 hours.

## Contact
{{contactCard}}`,
    },
    {
      handle: 'about',
      title: 'About us',
      group: 'help',
      updated,
      body: `{{brand}} sells men’s clothing online and delivers across India.

Use this page to tell people who you are: where the clothes are made, how you choose fabrics and what you care about. Two or three honest paragraphs are enough.`,
    },
  ];
};

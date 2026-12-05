/**
 * Rules for SELLER orders: Flip Baz's fee and when sellers get paid.
 *
 * Money flow: the buyer pays Flip Baz. When the seller's order is delivered,
 * a hold period starts (for complaints about faulty items); after it, the
 * seller's net earning is payable and the admin pays it out.
 *
 *   commission = round(items × rate%)          Flip Baz's fee, on the product total only
 *   net        = items − commission + shipping  the seller ships, so the shipping is theirs
 *
 * Plain module (no server imports) so seller pages and admin pages agree.
 */

/** Flip Baz's fee on a seller's product sales, in percent (env SELLER_COMMISSION_PERCENT, default 10). */
export const SELLER_COMMISSION_PERCENT = (() => {
  const n = Number(process.env.SELLER_COMMISSION_PERCENT);
  return Number.isFinite(n) && n >= 0 && n <= 50 ? n : 10;
})();

/** Days after delivery before a seller's earning can be paid out (env SELLER_PAYOUT_HOLD_DAYS, default 7). */
export const SELLER_PAYOUT_HOLD_DAYS = (() => {
  const n = Number(process.env.SELLER_PAYOUT_HOLD_DAYS);
  return Number.isInteger(n) && n >= 0 && n <= 60 ? n : 7;
})();

/**
 * Work out what the seller earns from an order.
 * @param {{ subtotal: number, shippingFee: number }} order
 * @param {number} [rate]  percent; defaults to the current setting
 * @returns {{ rate: number, items: number, commission: number, shipping: number, net: number }}
 */
export function computeSellerEarning(order, rate = SELLER_COMMISSION_PERCENT) {
  const items = Math.max(0, Math.round(Number(order.subtotal) || 0));
  const shipping = Math.max(0, Math.round(Number(order.shippingFee) || 0));
  const commission = Math.round((items * rate) / 100);
  return { rate, items, commission, shipping, net: items - commission + shipping };
}

/**
 * When a delivered order's earning becomes payable.
 * @param {Date} deliveredAt
 * @returns {Date}
 */
export const payoutDate = (deliveredAt) => new Date(new Date(deliveredAt).getTime() + SELLER_PAYOUT_HOLD_DAYS * 864e5);

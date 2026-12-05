/**
 * Rules for SELLER orders: what the seller earns and when they get paid.
 *
 * Money flow: the buyer pays Flip Baz the order total (products + Flip Baz's
 * fixed service charge + shipping). Flip Baz keeps the service charge; the
 * seller gets their full product price plus the shipping (they ship it):
 *
 *   net = items + shipping
 *
 * When the order is delivered a hold period starts (for complaints about
 * faulty items); after it, the net is payable and the admin pays it out.
 * (Orders from before the service charge may have a % commission recorded.)
 *
 * Plain module (no server imports) so seller pages and admin pages agree.
 */

/** Days after delivery before a seller's earning can be paid out (env SELLER_PAYOUT_HOLD_DAYS, default 7). */
export const SELLER_PAYOUT_HOLD_DAYS = (() => {
  const n = Number(process.env.SELLER_PAYOUT_HOLD_DAYS);
  return Number.isInteger(n) && n >= 0 && n <= 60 ? n : 7;
})();

/**
 * Work out what the seller earns from an order.
 * @param {{ subtotal: number, shippingFee: number }} order
 * @returns {{ items: number, commission: number, shipping: number, net: number }}
 */
export function computeSellerEarning(order) {
  const items = Math.max(0, Math.round(Number(order.subtotal) || 0));
  const shipping = Math.max(0, Math.round(Number(order.shippingFee) || 0));
  return { items, commission: 0, shipping, net: items + shipping };
}

/**
 * When a delivered order's earning becomes payable.
 * @param {Date} deliveredAt
 * @returns {Date}
 */
export const payoutDate = (deliveredAt) => new Date(new Date(deliveredAt).getTime() + SELLER_PAYOUT_HOLD_DAYS * 864e5);

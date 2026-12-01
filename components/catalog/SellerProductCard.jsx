import ProductCard from "./ProductCard";
import SaveButton from "./SaveButton";

/**
 * Catalog tile inside the seller app: the shared ProductCard, linking to the
 * in-app product page, with the "Save to My listings" control on the photo.
 *
 * @param {{ product: Object, isMember: boolean, state: string, saved: boolean, priority?: boolean }} props
 */
export default function SellerProductCard({ product, isMember, state, saved, priority = false }) {
  return (
    <ProductCard
      product={product}
      isMember={isMember}
      state={state}
      priority={priority}
      href={`/dashboard/catalog/${product.slug}`}
      action={<SaveButton productId={product._id} title={product.title} saved={saved} />}
    />
  );
}

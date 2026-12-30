import Image from "next/image";
import Link from "next/link";
import InlineAction from "@/components/admin/InlineAction";
import ShellIcon from "@/components/dashboard/shell/icons";
import { formatPKR } from "@/lib/format";

/** Dot colour for each product state on the photo's status pill. */
const DOTS = { Live: "bg-emerald-500", Hidden: "bg-[#8a92a6]", "In review": "bg-accent-400", "Needs changes": "bg-red-500" };

/**
 * A product as a card, for the people who manage it (a seller's own products,
 * and Admin → Products): tall photo with its status,
 * category, title, what buyers pay and the suggested selling price, and the
 * Edit and Hide/Show buttons. Hidden products look faded.
 *
 * @param {{ product: Object, state: string, href: string, toggleAction: Function, by?: string, priority?: boolean, children?: React.ReactNode }} props
 *   href      edit page
 *   by        shop name, on admin's list of sellers' products
 *   children  extra controls on the photo (admin's tick box)
 *   state     label from productState() ("Live", "Hidden", "In review", "Needs changes")
 */
export default function SellerProductTile({ product: p, state, href, toggleAction, by, priority = false, children }) {
  const photos = p.images?.length ?? 0;
  return (
    <article className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-[border-color,box-shadow] duration-300 hover:border-ink/25 hover:shadow-lg">
      <Link href={href} tabIndex={-1} aria-hidden="true" className="relative block aspect-[4/5] overflow-hidden bg-surface-2">
        {photos ? (
          <Image
            src={p.images[0]}
            alt=""
            fill
            loading={priority ? "eager" : undefined}
            sizes="(min-width: 1280px) 270px, (min-width: 768px) 30vw, 46vw"
            className={`object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.04] ${p.active ? "" : "opacity-50 grayscale"}`}
          />
        ) : (
          <span className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted">
            <ShellIcon name="image" className="h-6 w-6" />
            No photo yet
          </span>
        )}
        {/* Fixed colours: the pills sit on a photo in both themes. */}
        <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#fffdf8] px-2.5 py-1 text-xs font-semibold text-[#14213d] shadow-md sm:left-3 sm:top-3">
          <span className={`h-2 w-2 rounded-full ${DOTS[state]}`} />
          {state}
        </span>
        {photos > 1 && (
          <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-[#14213d]/80 px-2 py-1 text-xs font-medium tabular-nums text-white sm:bottom-3 sm:right-3">
            <ShellIcon name="image" className="h-3.5 w-3.5" />
            {photos}
          </span>
        )}
      </Link>

      {children}

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="truncate text-xs text-muted">{p.category?.name ?? "No category"}</p>
        <h2 className="mt-1 line-clamp-2 min-h-[2.75em] text-sm font-medium leading-snug [overflow-wrap:anywhere] sm:text-[15px]">
          <Link href={href} className="underline-offset-4 hover:underline">
            {p.title}
          </Link>
          <span className="sr-only"> ({state})</span>
        </h2>
        <p className="mt-2 whitespace-nowrap text-lg font-semibold tabular-nums tracking-tight sm:text-xl">{formatPKR(p.costPrice)}</p>
        <p className="text-xs text-muted">Suggested {formatPKR(p.suggestedRetailPrice)}</p>
        <p className="mt-1 truncate font-mono text-[11px] text-muted" title={p.sku}>
          {p.sku}
        </p>
        {by && <p className="mt-1 truncate text-xs font-medium text-plum-700 dark:text-plum-300">by {by}</p>}
        {state === "Needs changes" && p.reviewNote && <p className="mt-2 line-clamp-3 text-xs text-red-700 dark:text-red-300">Flip Baz: {p.reviewNote}</p>}
        <div className="mt-auto flex items-start gap-2 pt-3">
          <Link href={href} aria-label={`Edit ${p.title}`} className="inline-flex h-9 flex-1 items-center justify-center rounded-full bg-ink px-3 text-sm font-medium text-page transition-colors hover:bg-ink/85">
            Edit
          </Link>
          <InlineAction action={toggleAction} fields={{ id: p._id }} label={p.active ? "Hide" : "Show"} />
        </div>
      </div>
    </article>
  );
}

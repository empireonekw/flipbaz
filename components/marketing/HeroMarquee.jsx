import Image from "next/image";
import Icon from "./Icon";
import { QcStamp } from "./Blocks";
import { LockGlyph } from "@/components/catalog/LockedCatalog";

const P = (slug, alt) => ({ src: `/seed/photos/${slug}.jpg`, alt });

/** Two columns of product photos (seeded placeholders, shown to everyone). */
const COLUMNS = [
  [
    P("classic-biker-leather-jacket-1", "Leather biker jacket"),
    P("pro-training-boxing-gloves-2", "Training boxing gloves"),
    P("hand-stitched-leather-belt-1", "Hand-stitched leather belt"),
    P("sublimated-football-kit-1", "Football kit"),
    P("fleece-training-hoodie-1", "Fleece training hoodie"),
    P("winter-motorbike-gloves-1", "Motorbike gloves"),
  ],
  [
    P("leather-laptop-messenger-bag-1", "Leather messenger bag"),
    P("goalkeeper-gloves-1", "Goalkeeper gloves"),
    P("suede-fringe-western-jacket-1", "Suede fringe jacket"),
    P("black-leather-outback-hat-braided-band-1", "Leather outback hat"),
    P("bifold-cowhide-wallet-1", "Cowhide wallet"),
    P("ivory-leather-zip-jacket-1", "Ivory leather jacket"),
  ],
];

/**
 * One column: the photo list twice in a row, slid upwards on a loop (see
 * .marquee-up in globals.css): photos rise from the bottom of the hero and
 * leave under the navbar. The copy is hidden from screen
 * readers; the whole thing pauses on hover and stands still for reduced motion.
 */
function Column({ items, duration, eagerFirst = false, className = "" }) {
  const run = (copy) =>
    items.map((it, i) => (
      <li key={`${copy}-${it.src}`} aria-hidden={copy ? true : undefined} className="relative mb-4 aspect-[4/5] shrink-0 overflow-hidden rounded-[1.5rem] border border-line bg-surface">
        <Image
          src={it.src}
          alt={copy ? "" : it.alt}
          fill
          sizes="(min-width: 1024px) 230px, 45vw"
          loading={eagerFirst && !copy && i < 2 ? "eager" : undefined}
          fetchPriority={eagerFirst && !copy && i === 0 ? "high" : undefined}
          className="object-cover transition-transform duration-700 hover:scale-105"
        />
        {i === 1 && (
          <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#14213d]/80 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
            <LockGlyph className="h-3 w-3" />
            Members only
          </span>
        )}
      </li>
    ));
  return (
    <div className={`min-w-0 flex-1 ${className}`}>
      <ul className="marquee-up flex flex-col" style={{ "--marquee-duration": duration }}>
        {run(0)}
        {run(1)}
      </ul>
    </div>
  );
}

/**
 * Hero visual: two columns of products rising from the bottom of the hero to
 * the navbar, with the QC stamp and a "shipped" chip floating over them.
 * On phones it's a fixed-height block under the text; on wide screens the
 * page places it (via className) to fill the hero's full height.
 * @param {{ className?: string }} props
 */
export default function HeroMarquee({ className = "" }) {
  return (
    <div className={`marquee relative ${className}`}>
      <div className="flex h-full gap-4 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,#000_6%,#000_94%,transparent)]">
        <Column items={COLUMNS[0]} duration="46s" eagerFirst />
        <Column items={COLUMNS[1]} duration="36s" className="-mt-32" />
      </div>
      <QcStamp className="absolute -left-4 top-10 z-10 h-24 w-24 rounded-full bg-page p-1 text-plum-700 sm:h-28 sm:w-28 dark:text-plum-300" />
      <div aria-hidden="true" className="absolute bottom-10 right-2 z-10 flex items-center gap-3 rounded-full border border-line bg-surface/90 py-2 pl-2 pr-5 shadow-lg backdrop-blur sm:right-6">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-white dark:bg-brand-400 dark:text-[#14213d]">
          <Icon name="truck" className="h-5 w-5" />
        </span>
        <span className="text-sm leading-tight">
          <span className="block font-semibold">Shipped to your buyer</span>
          <span className="text-xs text-muted">Checked, packed, tracked</span>
        </span>
      </div>
    </div>
  );
}

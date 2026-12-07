import Image from "next/image";
import Icon from "./Icon";
import { LockGlyph } from "@/components/catalog/LockedCatalog";

const P = (name, alt) => ({ src: `/home/${name}.webp`, alt });

/** Two columns of real Flip Baz catalog photos (copied to /public/home, shown to everyone). */
const COLUMNS = [
  [
    P("biker-leather-jacket", "Black leather biker jacket"),
    P("leather-top-hat", "Leather top hat with concho band"),
    P("cowhide-belt", "Hair-on cowhide belt"),
    P("cowhide-rug", "Cowhide rug"),
    P("western-leather-chaps", "Tooled western leather chaps"),
    P("cowhide-jacket", "Hair-on cowhide jacket"),
  ],
  [
    P("shearling-leather-vest", "Brown leather shearling vest"),
    P("cowhide-tote-bag", "Cowhide tote bag"),
    P("cowhide-trench-coat", "Cowhide trench coat"),
    P("western-leather-hat", "Brown leather western hat"),
    P("leather-dog-harness", "Leather dog harness"),
    P("cowhide-western-vest", "Cowhide western vest"),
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
 * the navbar, with a "shipped" chip floating over them.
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

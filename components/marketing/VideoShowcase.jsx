import { existsSync } from "node:fs";
import path from "node:path";
import Section from "./Section";

/** Where to drop the promo video (and an optional cover image). Commit them before building. */
const VIDEO = "/videos/flipbaz-tour.mp4";
const POSTER = "/videos/flipbaz-tour.jpg";

const inPublic = (url) => existsSync(path.join(process.cwd(), "public", url));

/**
 * "See it in action" video section, framed like a small retro browser window.
 * Shows only when public/videos/flipbaz-tour.mp4 exists, so the landing page
 * never has an empty player. Add public/videos/flipbaz-tour.jpg for a cover.
 * (Files must be in /public before `next build`; files added later 404 under next start.)
 */
export default function VideoShowcase() {
  if (!inPublic(VIDEO)) return null;
  const poster = inPublic(POSTER) ? POSTER : undefined;
  return (
    <Section id="tour" eyebrow="See it in action" title="A quick tour of Flip Baz" intro="From picking a product to the parcel reaching your buyer, in about a minute.">
      <figure className="reveal mx-auto max-w-4xl overflow-hidden rounded-[2rem] border border-line bg-surface p-2 sm:p-3">
        <div className="flex items-center gap-2 px-3 pb-2.5 pt-1 sm:pb-3">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-red-400" />
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-accent-300" />
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-brand-400" />
          <span className="ml-3 truncate rounded-full bg-surface-2 px-3 py-0.5 font-mono text-[11px] text-muted">flipbaz.com/tour</span>
        </div>
        <video controls playsInline preload="metadata" poster={poster} className="aspect-video w-full rounded-[1.5rem] bg-[#14213d] object-cover">
          <source src={VIDEO} type="video/mp4" />
          <a href={VIDEO}>Download the Flip Baz tour video</a>
        </video>
      </figure>
    </Section>
  );
}

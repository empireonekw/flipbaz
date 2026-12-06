import Image from "next/image";
import Link from "next/link";

/**
 * Logo artwork in the Bazaar ink colours (navy "Flip", marigold "Baz" and
 * cart), plus a version for dark backgrounds (cream "Flip"). The original
 * purple/teal files are kept alongside in public/brand.
 */
const SRC = { light: "/brand/flipbaz-logo-ink.png", onDark: "/brand/flipbaz-logo-ink-on-dark.png" };
const W = 414;
const H = 160;

/**
 * The FlipBaz logo image (no link).
 *
 * - tone "auto": light version in light mode, the on-dark version in dark mode
 * - tone "dark": always the on-dark version (for always-dark backgrounds)
 *
 * Height comes from `className` (default h-8); the width follows the logo's shape.
 * @param {{ tone?: "auto"|"dark", className?: string, priority?: boolean }} props
 */
export function LogoImage({ tone = "auto", className = "h-8 w-auto", priority = false }) {
  if (tone === "dark") {
    return <Image src={SRC.onDark} alt="FlipBaz" width={W} height={H} priority={priority} className={className} />;
  }
  return (
    <>
      <Image src={SRC.light} alt="FlipBaz" width={W} height={H} priority={priority} className={`${className} dark:hidden`} />
      <Image src={SRC.onDark} alt="FlipBaz" width={W} height={H} priority={priority} className={`${className} hidden dark:block`} />
    </>
  );
}

/**
 * Full logo linking home (public header, footer, login and sign-up pages).
 * @param {{ className?: string, href?: string, tone?: "auto"|"dark", imgClassName?: string }} props
 */
export default function Logo({ className = "", href = "/", tone = "auto", imgClassName = "h-8 w-auto" }) {
  return (
    <Link href={href} className={`inline-flex items-center rounded-lg ${className}`} aria-label="FlipBaz home">
      <LogoImage tone={tone} className={imgClassName} priority />
    </Link>
  );
}

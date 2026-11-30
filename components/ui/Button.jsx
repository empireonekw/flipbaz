import Link from "next/link";

const base =
  "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Warm-paper buttons: the main action is solid ink (near-black on paper, paper
 * on dark); `accent` is kept as an alias of primary so older call sites match.
 */
const variants = {
  primary: "bg-ink text-page hover:bg-ink/85",
  accent: "bg-ink text-page hover:bg-ink/85",
  /** For buttons sitting on the always-dark ink bands. */
  light: "bg-[#f5f3ee] text-[#1c1a16] hover:bg-white",
  outline: "border border-line bg-surface text-ink hover:border-ink/25 hover:bg-surface-2",
  ghost: "text-ink hover:bg-surface-2",
  danger: "bg-red-600 text-white hover:bg-red-700",
};

const sizes = {
  sm: "h-9 px-3 text-sm",
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-base",
};

/**
 * Class string for a button-styled element.
 * @param {{ variant?: keyof variants, size?: keyof sizes, className?: string }} opts
 * @returns {string}
 */
export function buttonClass({ variant = "primary", size = "md", className = "" } = {}) {
  return `${base} ${variants[variant]} ${sizes[size]} ${className}`;
}

/**
 * Button, or a Link styled as a button when `href` is given.
 * @param {Object} props
 * @param {string} [props.href]
 * @param {keyof variants} [props.variant]
 * @param {keyof sizes} [props.size]
 */
export default function Button({ href, variant, size, className, children, ...rest }) {
  const cls = buttonClass({ variant, size, className });
  if (href) {
    return (
      <Link href={href} className={cls} {...rest}>
        {children}
      </Link>
    );
  }
  return (
    <button className={cls} {...rest}>
      {children}
    </button>
  );
}

import Link from "next/link";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-[background-color,border-color,color,transform] duration-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100";

/**
 * Warm-paper pill buttons: the main action is solid ink (near-black on paper, paper
 * on dark); `accent` is kept as an alias of primary so older call sites match.
 */
const variants = {
  primary: "bg-ink text-page hover:bg-ink/85",
  accent: "bg-ink text-page hover:bg-ink/85",
  /** For buttons sitting on the always-dark ink bands. */
  light: "bg-[#fbf6ec] text-[#14213d] hover:bg-white",
  /** Outline button for the dark ink bands. */
  outlineLight: "border border-white/30 text-white hover:bg-white/10",
  outline: "border border-line bg-surface text-ink hover:border-ink/25 hover:bg-surface-2",
  ghost: "text-ink hover:bg-surface-2",
  danger: "bg-red-600 text-white hover:bg-red-700",
};

const sizes = {
  sm: "h-9 px-4 text-sm",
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
    // suppressHydrationWarning: form-filler extensions (e.g. Edge autofill) add attributes like fdprocessedid before React loads.
    <button className={cls} suppressHydrationWarning {...rest}>
      {children}
    </button>
  );
}

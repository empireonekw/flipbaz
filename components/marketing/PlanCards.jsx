import { buttonClass } from "@/components/ui/Button";
import Link from "next/link";
import { formatPKR } from "@/lib/format";
import { hasRegularPrice, planSavingPercent } from "@/lib/pricing";

/**
 * Pricing cards for membership plans. The CTA sends guests to sign up (then
 * on to checkout) and signed-in sellers straight to checkout.
 * @param {{ plans: Object[], signedIn?: boolean }} props
 */
export default function PlanCards({ plans, signedIn = false }) {
  if (!plans.length) {
    return <p className="text-center text-muted">Plans will be announced soon.</p>;
  }
  const base = plans.find((p) => p.months === 1)?.pricePerMonth ?? plans[0].pricePerMonth;

  return (
    <div className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {plans.map((plan) => {
        const save = planSavingPercent(plan, base);
        const onSale = hasRegularPrice(plan);
        const checkout = `/dashboard/membership?plan=${plan._id}`;
        const href = signedIn ? checkout : `/signup?next=${encodeURIComponent(checkout)}`;
        const hot = plan.isRecommended;
        // The recommended plan is an inverted (ink) card so it stands out at a glance.
        const muted = hot ? "text-page/65" : "text-muted";
        return (
          <div
            key={plan._id}
            className={`reveal relative flex flex-col rounded-[var(--radius-card)] border p-6 transition-transform duration-300 hover:-translate-y-1 sm:p-7 ${
              hot ? "border-ink bg-ink text-page lg:-my-3 lg:py-10" : "border-line bg-surface"
            }`}
          >
            {hot && (
              <span className="absolute -top-3 left-6 inline-flex items-center gap-1.5 rounded-full bg-brand-400 px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-[#14213d]">
                ✦ Most popular
              </span>
            )}
            <h3 className="font-display text-2xl font-normal tracking-tight">{plan.name}</h3>
            <p className={`font-mono text-xs uppercase tracking-[0.14em] ${muted}`}>
              {plan.months} {plan.months === 1 ? "month" : "months"}
            </p>
            {/* Fixed-height line so prices stay aligned across cards with and without a sale. */}
            <p className={`mt-6 h-5 whitespace-nowrap text-sm ${muted}`}>
              {onSale && (
                <>
                  <span className="sr-only">Regular price </span>
                  <s className="decoration-red-500/70">{formatPKR(Math.round(plan.regularPrice / plan.months))}/month</s>
                </>
              )}
            </p>
            <p className="whitespace-nowrap">
              {onSale && <span className="sr-only">Now </span>}
              <span className="text-4xl font-semibold tracking-tight">{formatPKR(plan.pricePerMonth)}</span>
              <span className={`text-sm ${muted}`}> /month</span>
            </p>
            <p className={`mt-1 text-sm ${muted}`}>{formatPKR(plan.totalPrice)} billed once</p>
            <p className={`mt-1.5 flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1 text-sm ${muted}`}>
              {onSale && plan.months > 1 && (
                <s className="whitespace-nowrap">
                  <span className="sr-only">instead of </span>
                  {formatPKR(plan.regularPrice)}
                </s>
              )}
              {save > 0 && (
                <span
                  className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${
                    hot ? "bg-brand-400 text-[#14213d]" : "bg-brand-50 text-brand-800 dark:bg-brand-950 dark:text-brand-300"
                  }`}
                >
                  Save {save}%
                </span>
              )}
            </p>
            <ul className={`mt-6 space-y-2.5 border-t pt-6 text-sm ${hot ? "border-page/15" : "border-line"}`}>
              {(plan.features ?? []).map((f) => (
                <li key={f} className="flex gap-2">
                  <svg
                    viewBox="0 0 20 20"
                    className={`mt-0.5 h-4 w-4 shrink-0 ${hot ? "text-brand-300 dark:text-brand-700" : "text-brand-600 dark:text-brand-400"}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="m4 10.5 4 4 8-9" />
                  </svg>
                  {f}
                </li>
              ))}
            </ul>
            <Link
              href={href}
              className={buttonClass({
                variant: "outline",
                className: `mt-8 w-full ${hot ? "border-transparent! bg-page! text-ink! hover:bg-page/85!" : ""}`,
              })}
            >
              Choose {plan.name}
            </Link>
          </div>
        );
      })}
    </div>
  );
}

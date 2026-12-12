import { Suspense } from "react";
import Link from "next/link";
import { AdminHeader, EmptyState, adminCard, one } from "@/components/admin/AdminUI";
import EarningsChart from "@/components/admin/earnings/EarningsChart";
import RangePicker from "@/components/admin/earnings/RangePicker";
import { requireAdmin } from "@/lib/auth/dal";
import { getEarnings, parseRange, periodLabel, presetRanges } from "@/lib/admin/earnings";
import { formatDateTime, formatPKR } from "@/lib/format";
import { PAYMENT_METHOD_LABELS } from "@/lib/models/constants";

export const metadata = { title: "Earnings · Admin" };

const dateText = (iso) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

/** One summary number. */
function Stat({ label, value, note, strong = false }) {
  return (
    <div
      className={
        strong
          ? "rounded-2xl border border-plum-900 bg-plum-900 p-5 text-white shadow-xs dark:border-plum-300 dark:bg-plum-300 dark:text-plum-950"
          : adminCard
      }
    >
      <p className={`text-sm ${strong ? "text-white/75 dark:text-plum-900/80" : "text-muted"}`}>{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums">{value}</p>
      {note && <p className={`mt-1 text-xs ${strong ? "text-white/70 dark:text-plum-900/70" : "text-muted"}`}>{note}</p>}
    </div>
  );
}

async function Earnings({ searchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const range = parseRange({ from: one(sp.from), to: one(sp.to), group: one(sp.group) });
  const { series, totals, payments, firstDay } = await getEarnings(range);
  const rows = series.map((r) => ({ ...r, label: periodLabel(r.key, range.group) }));
  const unit = { day: "day", week: "week", month: "month" }[range.group];

  return (
    <div className="space-y-6">
      <section className={adminCard}>
        <RangePicker key={`${range.from}:${range.to}`} from={range.from} to={range.to} group={range.group} today={range.today} presets={presetRanges(range.today, firstDay)} />
      </section>

      <p className="text-sm text-muted">
        Showing <strong className="text-ink">{dateText(range.from)}</strong>
        {range.from !== range.to && (
          <>
            {" "}to <strong className="text-ink">{dateText(range.to)}</strong>
          </>
        )}{" "}
        ({range.days} {range.days === 1 ? "day" : "days"}), by {unit}. Payments count on the day you approve them.
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat strong label="Flip Baz keeps" value={formatPKR(totals.kept)} note="Received − sellers' share − refunds" />
        <Stat label="Money received" value={formatPKR(totals.received)} note={`${totals.count} approved payment${totals.count === 1 ? "" : "s"}`} />
        <Stat label="Memberships" value={formatPKR(totals.membership)} note={`Orders: ${formatPKR(totals.orders)}`} />
        <Stat
          label="Sellers' share / refunds"
          value={formatPKR(totals.sellerShare + totals.refunded)}
          note={`Sellers ${formatPKR(totals.sellerShare)} · refunds ${formatPKR(totals.refunded)}`}
        />
      </div>

      {totals.pendingCount > 0 && (
        <p className="rounded-2xl border border-line bg-surface-2/60 px-4 py-3 text-sm">
          <strong>{totals.pendingCount}</strong> payment{totals.pendingCount === 1 ? "" : "s"} ({formatPKR(totals.pendingAmount)}) from this range{" "}
          {totals.pendingCount === 1 ? "is" : "are"} still waiting for approval and not counted yet.{" "}
          <Link href="/admin/payments" className="font-semibold underline underline-offset-2">
            Review payments
          </Link>
        </p>
      )}

      <section className={adminCard} aria-labelledby="chart-heading">
        <h2 id="chart-heading" className="mb-4 font-semibold">
          Money received by {unit}
        </h2>
        <EarningsChart data={rows} />
      </section>

      <section className={`${adminCard} p-0`} aria-labelledby="table-heading">
        <h2 id="table-heading" className="px-5 pt-5 font-semibold">
          Breakdown by {unit}
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="border-y border-line bg-surface-2/60 text-muted">
              <tr>
                <th scope="col" className="px-5 py-2.5 font-semibold">{unit[0].toUpperCase() + unit.slice(1)}</th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">Payments</th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">Memberships</th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">Orders</th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">Received</th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">Sellers + refunds</th>
                <th scope="col" className="px-5 py-2.5 text-right font-semibold">Flip Baz keeps</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line tabular-nums">
              {[...rows].reverse().map((r) => (
                <tr key={r.key} className={r.received || r.refunded ? "" : "text-muted"}>
                  <th scope="row" className="px-5 py-2.5 font-medium">{r.label}</th>
                  <td className="px-3 py-2.5 text-right">{r.count}</td>
                  <td className="px-3 py-2.5 text-right">{formatPKR(r.membership)}</td>
                  <td className="px-3 py-2.5 text-right">{formatPKR(r.orders)}</td>
                  <td className="px-3 py-2.5 text-right">{formatPKR(r.received)}</td>
                  <td className="px-3 py-2.5 text-right">{formatPKR(r.sellerShare + r.refunded)}</td>
                  <td className="px-5 py-2.5 text-right font-semibold">{formatPKR(r.kept)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-line font-semibold tabular-nums">
              <tr>
                <th scope="row" className="px-5 py-3">Total</th>
                <td className="px-3 py-3 text-right">{totals.count}</td>
                <td className="px-3 py-3 text-right">{formatPKR(totals.membership)}</td>
                <td className="px-3 py-3 text-right">{formatPKR(totals.orders)}</td>
                <td className="px-3 py-3 text-right">{formatPKR(totals.received)}</td>
                <td className="px-3 py-3 text-right">{formatPKR(totals.sellerShare + totals.refunded)}</td>
                <td className="px-5 py-3 text-right">{formatPKR(totals.kept)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section className={`${adminCard} p-0`} aria-labelledby="list-heading">
        <h2 id="list-heading" className="px-5 pt-5 font-semibold">
          Approved payments{payments.length === 50 ? " (latest 50)" : ""}
        </h2>
        {payments.length === 0 ? (
          <div className="p-5">
            <EmptyState>No approved payments in this range.</EmptyState>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">
                    {p.buyer ? (
                      <Link href={`/admin/members/${p.buyer.id}`} className="hover:underline">
                        {p.buyer.name}
                      </Link>
                    ) : (
                      "Deleted account"
                    )}
                    <span className="font-normal text-muted">
                      {" "}
                      ·{" "}
                      {p.purpose === "MEMBERSHIP" ? (
                        "Membership"
                      ) : p.order ? (
                        <Link href={`/admin/orders/${p.order.id}`} className="hover:underline">
                          Order {p.order.number}
                        </Link>
                      ) : (
                        "Order"
                      )}
                    </span>
                  </p>
                  <p className="text-xs text-muted">
                    {PAYMENT_METHOD_LABELS[p.method] ?? p.method} · approved {p.at ? formatDateTime(p.at) : "—"}
                  </p>
                </div>
                <p className="font-semibold tabular-nums">{formatPKR(p.amount)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function AdminEarningsPage({ searchParams }) {
  return (
    <>
      <AdminHeader title="Earnings" description="How much Flip Baz made, day by day, week by week or month by month. Pick any dates." />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
        <Earnings searchParams={searchParams} />
      </Suspense>
    </>
  );
}

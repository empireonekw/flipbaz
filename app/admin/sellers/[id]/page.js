import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeader, adminCard } from "@/components/admin/AdminUI";
import Alert from "@/components/ui/Alert";
import { requireAdmin } from "@/lib/auth/dal";
import { getVerificationForAdmin } from "@/lib/seller-verification";
import { formatDateTime } from "@/lib/format";
import ReviewForm from "./ReviewForm";

export const metadata = { title: "Seller verification · Admin" };

const STATUS_TEXT = {
  SELFIE_NEEDED: "The seller sent their CNIC but hasn't taken the live selfie yet.",
  PENDING: "Waiting for your review.",
  APPROVED: "Verified. The seller can use their dashboard.",
  REJECTED: "Rejected. Waiting for the seller to send new photos.",
};

/** One private photo (served only to admins and the owner by /uploads). */
function Photo({ src, label }) {
  return (
    <figure className="min-w-0">
      <figcaption className="mb-1.5 text-sm font-medium">{label}</figcaption>
      {src ? (
        <a href={src} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-line bg-surface-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={label} className="h-56 w-full object-contain" />
        </a>
      ) : (
        <p className="flex h-56 items-center justify-center rounded-xl border border-dashed border-line text-sm text-muted">Not sent yet</p>
      )}
    </figure>
  );
}

async function Review({ params }) {
  await requireAdmin();
  const { id } = await params;
  const s = await getVerificationForAdmin(id);
  if (!s) notFound();
  const v = s.sellerVerification ?? {};
  const status = v.status ?? "SELFIE_NEEDED";

  return (
    <>
      <AdminHeader title={s.storeName || s.name} description={`${s.name} · ${s.email} · ${s.phone}${s.city ? ` · ${s.city}` : ""}`} />
      <Alert tone={status === "PENDING" ? "info" : status === "REJECTED" ? "error" : "success"} className="mb-5">
        {STATUS_TEXT[status]}
        {v.reviewedAt && status !== "PENDING" ? ` Reviewed ${formatDateTime(v.reviewedAt)}${v.reviewedBy?.name ? ` by ${v.reviewedBy.name}` : ""}.` : ""}
        {status === "REJECTED" && v.note ? ` Reason: ${v.note}` : ""}
      </Alert>

      <section aria-labelledby="kyc-heading" className={adminCard}>
        <h2 id="kyc-heading" className="text-base font-semibold">
          Identity
        </h2>
        <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted">CNIC number</dt>
            <dd className="font-mono font-semibold">{v.cnicNumber || "—"}</dd>
          </div>
          <div>
            <dt className="text-muted">Name on account</dt>
            <dd className="font-semibold">{s.name}</dd>
          </div>
          <div>
            <dt className="text-muted">Sent</dt>
            <dd className="font-semibold">{v.submittedAt ? formatDateTime(v.submittedAt) : "—"}</dd>
          </div>
        </dl>
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <Photo src={v.cnicFront} label="CNIC front" />
          <Photo src={v.cnicBack} label="CNIC back" />
          <Photo src={v.selfie} label="Live selfie" />
        </div>
        {v.selfieChallenge && (
          <p className="mt-3 text-sm">
            <span className="text-muted">Pose we asked for:</span> <strong className="font-semibold">{v.selfieChallenge}</strong>
          </p>
        )}
        <p className="mt-2 text-xs text-muted">
          Check: the name and photo on the CNIC match the selfie and the account, the CNIC number matches the card, and the selfie shows the requested pose.
        </p>
      </section>

      {status === "PENDING" && (
        <section aria-labelledby="decision-heading" className={`${adminCard} mt-5`}>
          <h2 id="decision-heading" className="mb-3 text-base font-semibold">
            Decision
          </h2>
          <ReviewForm userId={s._id} />
        </section>
      )}
    </>
  );
}

export default function AdminSellerPage({ params }) {
  return (
    <>
      <Link href="/admin/sellers" className="text-sm font-semibold text-brand-700 hover:underline dark:text-brand-400">
        ← Sellers
      </Link>
      <div className="mt-3">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-surface-2" />}>
          <Review params={params} />
        </Suspense>
      </div>
    </>
  );
}

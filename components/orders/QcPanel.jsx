import Alert from "@/components/ui/Alert";
import QcVideoUpload from "./QcVideoUpload";
import { formatDateTime } from "@/lib/format";

/** The QC video player (private upload: only the order's buyer, seller and admins can load it). */
export function QcVideo({ src }) {
  return (
    <video controls playsInline preload="metadata" src={src} className="aspect-video w-full rounded-xl border border-line bg-black object-contain">
      <a href={src}>Download the quality-check video</a>
    </video>
  );
}

/**
 * Quality-check step for whoever ships the order (the seller, or Flip Baz
 * admins): upload the video while it's in production, then see whether the
 * buyer approved it or asked for a remake. Renders nothing before production.
 *
 * @param {{ order: { _id: string, status: string, qc?: Object }, canUpload: boolean, className?: string }} props
 */
export default function QcPanel({ order, canUpload, className = "" }) {
  const qc = order.qc ?? {};
  const { status } = order;
  if (!["IN_PRODUCTION", "QC_PASSED", "SHIPPED", "DELIVERED"].includes(status)) return null;
  if (status !== "IN_PRODUCTION" && !qc.video) return null;

  return (
    <section aria-labelledby={`qc-heading-${order._id}`} className={`rounded-2xl border border-line bg-surface p-5 shadow-xs ${status === "IN_PRODUCTION" ? "border-brand-200 dark:border-brand-800" : ""} ${className}`}>
      <h2 id={`qc-heading-${order._id}`} className="mb-3 text-base font-semibold">
        Quality check
      </h2>

      {status === "IN_PRODUCTION" && (
        <>
          {qc.status === "REMAKE" && (
            <Alert tone="warning" className="mb-3">
              <strong className="font-semibold">The buyer asked for a remake:</strong> “{qc.note}”. No new payment is needed; fix it and send a new video.
            </Alert>
          )}
          {canUpload ? (
            <QcVideoUpload orderId={order._id} again={qc.status === "REMAKE"} />
          ) : (
            <p className="text-sm text-muted">The seller sends a quality-check video when it&apos;s ready.</p>
          )}
        </>
      )}

      {status !== "IN_PRODUCTION" && qc.video && (
        <>
          <QcVideo src={qc.video} />
          <p className="mt-2 text-sm">
            {qc.status === "WAITING" ? (
              <span className="font-medium text-accent-800 dark:text-accent-200">Waiting for the buyer to approve it.</span>
            ) : qc.status === "APPROVED" ? (
              <span className="font-medium text-brand-700 dark:text-brand-400">
                Approved by the buyer{qc.decidedAt ? ` on ${formatDateTime(qc.decidedAt)}` : ""}.{status === "QC_PASSED" ? " Pack it and ship it with tracking." : ""}
              </span>
            ) : null}
          </p>
          <p className="mt-1 text-xs text-muted">
            Sent {qc.uploadedAt ? formatDateTime(qc.uploadedAt) : ""}
            {qc.rounds > 1 ? ` · round ${qc.rounds}` : ""}
          </p>
        </>
      )}
    </section>
  );
}

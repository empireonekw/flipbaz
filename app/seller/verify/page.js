import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoImage } from "@/components/ui/Logo";
import Alert from "@/components/ui/Alert";
import { buttonClass } from "@/components/ui/Button";
import ShellIcon from "@/components/dashboard/shell/icons";
import SocketIdentity from "@/components/chat/SocketIdentity";
import LiveRefresh from "@/components/dashboard/shell/LiveRefresh";
import { logoutAction } from "@/app/(auth)/actions";
import { requireSeller } from "@/lib/auth/dal";
import { getMyVerification, pickSelfieChallenge } from "@/lib/seller-verification";
import { whatsappLink } from "@/lib/config";
import { formatDateTime } from "@/lib/format";
import SelfieCapture from "./SelfieCapture";

export const metadata = { title: "Verify your seller account" };

/** The three steps, with the current one highlighted. */
function Steps({ current }) {
  const steps = ["ID document", "Live selfie", "Review by Flip Baz"];
  return (
    <ol className="mb-6 grid grid-cols-3 gap-2 text-xs">
      {steps.map((s, i) => {
        const state = i < current ? "done" : i === current ? "now" : "next";
        return (
          <li
            key={s}
            aria-current={state === "now" ? "step" : undefined}
            className={`rounded-lg border px-2 py-2 text-center font-medium ${
              state === "now" ? "border-ink bg-surface text-ink" : state === "done" ? "border-line text-brand-700 dark:text-brand-400" : "border-line text-muted"
            }`}
          >
            {state === "done" && <ShellIcon name="check" className="mr-1 inline h-3.5 w-3.5" />}
            {s}
          </li>
        );
      })}
    </ol>
  );
}

async function Verify() {
  const seller = await requireSeller("/seller/verify");
  const v = await getMyVerification(seller.id);
  if (v.status === "APPROVED") redirect("/seller");

  return (
    <>
      <SocketIdentity userId={seller.id} />
      {v.status === "PENDING" ? (
        <>
          <Steps current={2} />
          <div className="rounded-2xl border border-line bg-surface p-6 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
              <ShellIcon name="shield" className="h-6 w-6" />
            </span>
            <h1 className="mt-3 font-display text-2xl font-normal tracking-tight">Verification under review</h1>
            <p className="mt-2 text-sm text-muted">
              Thanks, {seller.name.split(/\s+/)[0]}. Our team is checking your ID and selfie, usually within one working day. You can add products as soon as you&apos;re approved; we&apos;ll let you know.
            </p>
            {v.submittedAt && <p className="mt-3 text-xs text-muted">Sent {formatDateTime(v.submittedAt)}</p>}
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link href="/seller" className={buttonClass({ size: "md" })}>
                Go to my dashboard
              </Link>
              <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: "outline", size: "md" })}>
                Questions? WhatsApp us
              </a>
            </div>
          </div>
        </>
      ) : (
        <>
          <Steps current={v.needId ? 0 : 1} />
          <h1 className="font-display text-2xl font-normal tracking-tight">Verify your identity</h1>
          <p className="mt-1 mb-5 text-sm text-muted">
            Before your first listing, we check who you are: a photo of your CNIC, driving licence or passport, then a live selfie. It takes a couple of minutes and keeps Flip Baz safe for buyers and sellers.
          </p>
          {v.status === "REJECTED" && (
            <Alert tone="error" className="mb-5">
              Your last verification wasn&apos;t approved. Reason: {v.note || "the photos weren't clear"}. Please send new ID photos and a new selfie.
            </Alert>
          )}
          <SelfieCapture challenge={pickSelfieChallenge()} needId={v.needId} idType={v.idType} idNumber={v.idNumber} />
        </>
      )}
    </>
  );
}

/**
 * /seller/verify: the seller identity check (ID document + live selfie), then
 * "under review" until an admin approves (Admin → Sellers). Sellers can use
 * their dashboard meanwhile, but adding products sends them here until they're
 * approved. LiveRefresh re-renders it when the approval notification arrives.
 */
export default function SellerVerifyPage() {
  return (
    <div className="min-h-dvh bg-page font-app text-[15px]">
      <header className="flex h-14 items-center justify-between border-b border-line bg-rail px-4">
        <Link href="/seller" aria-label="FlipBaz seller home">
          <LogoImage tone="auto" className="h-7 w-auto" priority />
        </Link>
        <Link href="/seller" className="ml-auto mr-1 rounded-lg px-3 py-2 text-sm font-medium text-muted hover:bg-ink/5 hover:text-ink">
          ← Dashboard
        </Link>
        <form action={logoutAction}>
          <button type="submit" className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted hover:bg-ink/5 hover:text-ink">
            <ShellIcon name="logout" className="h-4 w-4" />
            Log out
          </button>
        </form>
      </header>
      <main id="main" className="mx-auto w-full max-w-xl px-4 pb-16 pt-8">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface-2" />}>
          <Verify />
        </Suspense>
      </main>
      <LiveRefresh />
    </div>
  );
}

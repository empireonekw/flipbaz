import { Suspense } from "react";
import { redirect } from "next/navigation";
import PhoneForm from "./PhoneForm";
import { homeForRole, requireUser } from "@/lib/auth/dal";
import { safeNextPath } from "@/lib/validators/auth";

export const metadata = { title: "Add your phone number", robots: { index: false } };

async function AddPhone({ searchParams }) {
  const user = await requireUser("/account/phone");
  const next = safeNextPath((await searchParams).next) ?? homeForRole(user.role);
  if (user.phone) redirect(next);
  return <PhoneForm next={next} />;
}

/**
 * /account/phone: every buyer and seller needs a phone number so our team can
 * reach them about orders. Accounts without one (older ones) come here before
 * their dashboard (requireBuyer / requireSeller in lib/auth/dal.js).
 */
export default function AddPhonePage({ searchParams }) {
  return (
    <>
      <h1 className="font-display text-4xl font-normal tracking-tight sm:text-5xl">Add your phone number</h1>
      <p className="mt-2 text-muted">We need it to reach you about your orders and payments. Only the Flip Baz team uses it.</p>
      <div className="mt-8">
        <Suspense fallback={<div className="h-44 animate-pulse rounded-2xl bg-surface-2" />}>
          <AddPhone searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

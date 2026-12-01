import { Suspense } from "react";
import SystemHealth from "@/components/admin/system/SystemHealth";
import { requireAdmin } from "@/lib/auth/dal";

export const metadata = { title: "System health · Admin" };

async function Gate() {
  await requireAdmin();
  return <SystemHealth />;
}

/** Live map of the site: every area and service, with traffic, speed and errors. */
export default function SystemHealthPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">System health</h1>
      <p className="mt-1 mb-6 max-w-3xl text-sm text-muted">
        A live map of the site: every area and the services behind it. Green is healthy, amber means requests are slow or being
        rate-limited, red means something is failing, grey means no traffic in the last 5 minutes. Updates every 5 seconds.
      </p>
      <Suspense fallback={<div className="h-[36rem] animate-pulse rounded-2xl bg-surface-2" />}>
        <Gate />
      </Suspense>
    </>
  );
}

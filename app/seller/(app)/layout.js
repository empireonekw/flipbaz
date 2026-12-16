import { Suspense } from "react";
import Link from "next/link";
import { LogoImage } from "@/components/ui/Logo";
import SidebarNav, { SidebarNavFallback } from "@/components/dashboard/shell/SidebarNav";
import SidebarUser from "@/components/dashboard/shell/SidebarUser";
import MobileShell from "@/components/dashboard/shell/MobileShell";
import LiveRefresh from "@/components/dashboard/shell/LiveRefresh";
import ChatWidgetLoader from "@/components/chat/ChatWidgetLoader";

const UserFallback = () => <div className="h-24 animate-pulse rounded-xl bg-ink/5" aria-hidden="true" />;

/**
 * SELLER app shell (accounts that list their own products): same sidebar,
 * drawer and live refresh as the buyer dashboard, with the seller's nav.
 * proxy.js + requireSeller() keep everyone else out.
 */
export default function SellerLayout({ children }) {
  const user = (
    <Suspense fallback={<UserFallback />}>
      <SidebarUser updatesHref="/seller/updates" />
    </Suspense>
  );
  return (
    <div className="min-h-dvh bg-page font-app text-[15px] lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-rail px-3 pb-3 pt-4 text-ink lg:flex">
        <Link href="/seller" aria-label="FlipBaz seller home" className="mb-5 flex items-center gap-2 px-2">
          <LogoImage tone="auto" className="h-8 w-auto" priority />
          <span className="ml-1 rounded-full border border-line px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted">Seller</span>
        </Link>
        <div className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto">
          <Suspense fallback={<SidebarNavFallback area="seller" />}>
            <SidebarNav area="seller" />
          </Suspense>
        </div>
        <div className="mt-3 border-t border-line pt-3">{user}</div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <MobileShell area="seller" userSlot={user} />
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:pt-8">
          {children}
        </main>
      </div>
      <Suspense fallback={null}>
        <ChatWidgetLoader />
      </Suspense>
      <LiveRefresh />
    </div>
  );
}

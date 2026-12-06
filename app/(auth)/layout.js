import Logo from "@/components/ui/Logo";
import CurrentYear from "@/components/ui/CurrentYear";
import { QcStamp } from "@/components/marketing/Blocks";

/**
 * Shared shell for login / signup / forgot-password: a rounded dark brand
 * panel on dotted paper on wide screens, and a single centred column on phones.
 */
export default function AuthLayout({ children }) {
  return (
    <div className="grid flex-1 grid-cols-1 lg:grid-cols-2">
      <aside className="relative m-3 hidden overflow-hidden rounded-[2.5rem] lg:sticky lg:top-3 lg:h-[calc(100dvh-1.5rem)] bg-[#14213d] p-12 text-white [--dot:rgb(255_255_255/0.08)] lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0" />
        <QcStamp id="qc-stamp-auth" className="absolute -bottom-10 -right-10 h-52 w-52 text-white/15" />
        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-brand-300">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-brand-300" />
            Sourced worldwide · Delivered worldwide
          </span>
        </div>
        <div className="relative max-w-md">
          <p className="font-display text-5xl font-normal leading-[1.05] tracking-tight">
            Your store. Our warehouse.
            <span className="mt-1 block italic text-brand-300">Zero stock on your shelf.</span>
          </p>
          <p className="mt-5 text-white/70">
            List products from makers around the world today. When a customer orders, we check it,
            pack it and deliver it under your name, at home or abroad.
          </p>
        </div>
        <p className="relative font-mono text-xs text-white/50">© <CurrentYear /> Flip Baz</p>
      </aside>

      <main className="relative flex flex-col px-5 py-8 sm:px-10">
        <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,#000_10%,transparent_60%)] lg:hidden" />
        <div className="relative">
          <Logo />
        </div>
        <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</div>
      </main>
    </div>
  );
}

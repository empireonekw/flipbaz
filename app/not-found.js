import Link from "next/link";

/** 404 page. */
export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <p className="text-6xl font-display font-normal text-plum-800 dark:text-plum-300">404</p>
      <h1 className="mt-4 text-2xl font-display font-normal tracking-tight">Page not found</h1>
      <p className="mt-3 text-muted">The page you&apos;re looking for has moved or never existed.</p>
      <div className="mt-8 flex gap-3">
        <Link href="/catalog" className="inline-flex h-11 items-center rounded-xl bg-ink px-5 text-sm font-semibold text-page hover:bg-ink/85">
          Browse the inventory
        </Link>
        <Link href="/" className="inline-flex h-11 items-center rounded-xl border border-line px-5 text-sm font-semibold hover:bg-surface-2">
          Go home
        </Link>
      </div>
    </div>
  );
}

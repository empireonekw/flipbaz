import JsonLd, { breadcrumbLd } from "@/components/seo/JsonLd";
import { Suspense } from "react";
import CatalogResults from "@/components/catalog/CatalogResults";
import { GridSkeleton } from "@/components/marketing/DataSections";

export const metadata = {
  title: "Inventory",
  description: "Products from makers around the world that members can sell on their own stores without holding stock.",
};

export default function CatalogPage({ searchParams }) {
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Inventory", path: "/catalog" }])} />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <header className="mb-8">
          <h1 className="text-3xl font-display font-normal tracking-tight sm:text-4xl">Inventory</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Products from trusted makers around the world, inspected by us and shipped to your customer
            under your store&apos;s name, in Pakistan or abroad.
          </p>
        </header>
        <Suspense
          fallback={
            <>
              <div className="mb-6 h-11 animate-pulse rounded-xl bg-surface-2" />
              <GridSkeleton count={8} />
            </>
          }
        >
          <CatalogResults searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

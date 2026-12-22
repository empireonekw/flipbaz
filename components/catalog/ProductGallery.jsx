"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";

const Chevron = ({ dir }) => (
  <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === "left" ? "M12.5 4.5 7 10l5.5 5.5" : "M7.5 4.5 13 10l-5.5 5.5"} />
  </svg>
);

const roundBtn = "flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-ink shadow-md ring-1 ring-black/5 transition hover:scale-105 dark:bg-surface";

/**
 * Product photos: thumbnails down the left (along the bottom on phones), a
 * large main photo with previous/next arrows, and a full-screen zoom view.
 * Arrow keys switch photos while the gallery or zoom view has focus.
 * @param {{ images: string[], title: string }} props
 */
export default function ProductGallery({ images, title }) {
  const list = images?.length ? images : [];
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState(false);
  const many = list.length > 1;
  const go = useCallback((d) => setActive((i) => (i + d + list.length) % list.length), [list.length]);

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e) => {
      if (e.key === "Escape") setZoom(false);
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [zoom, go]);

  if (!list.length) {
    return <div className="flex aspect-square items-center justify-center rounded-2xl border border-line bg-surface-2 text-muted">No image yet</div>;
  }

  return (
    <div
      className="flex flex-col-reverse gap-3 self-start sm:flex-row lg:sticky lg:top-6"
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") go(-1);
        if (e.key === "ArrowRight") go(1);
      }}
    >
      {many && (
        <ul className="no-scrollbar flex gap-2 overflow-x-auto sm:max-h-[34rem] sm:w-[4.75rem] sm:shrink-0 sm:flex-col sm:overflow-y-auto sm:overflow-x-visible" aria-label="Choose photo">
          {list.map((src, i) => (
            <li key={src} className="shrink-0">
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Show photo ${i + 1} of ${list.length}`}
                aria-current={i === active}
                className={`relative block h-[4.25rem] w-[4.25rem] overflow-hidden rounded-xl border-2 bg-white transition ${
                  i === active ? "border-ink" : "border-transparent opacity-75 hover:opacity-100"
                }`}
              >
                <Image src={src} alt="" fill sizes="68px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* w-full: on phones (one column) the photo must span the width; side by side it shares the row. */}
      <div className="relative w-full min-w-0 flex-1 self-start">
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-white">
          <Image src={list[active]} alt={`${title}, photo ${active + 1} of ${list.length}`} fill loading="eager" sizes="(min-width: 1024px) 600px, 100vw" className="object-contain" />
        </div>
        <button type="button" onClick={() => setZoom(true)} aria-label="Zoom photo" className={`${roundBtn} absolute right-3 top-3`}>
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="9" cy="9" r="5.5" />
            <path d="m13 13 4 4M9 6.5v5M6.5 9h5" />
          </svg>
        </button>
        {many && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className={`${roundBtn} absolute left-3 top-1/2 -translate-y-1/2`}>
              <Chevron dir="left" />
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Next photo" className={`${roundBtn} absolute right-3 top-1/2 -translate-y-1/2`}>
              <Chevron dir="right" />
            </button>
          </>
        )}
      </div>

      {zoom && (
        <div role="dialog" aria-modal="true" aria-label={`${title} photos`} className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
          <button type="button" aria-label="Close" onClick={() => setZoom(false)} className="absolute inset-0 cursor-zoom-out" />
          <div className="relative h-full max-h-[90vh] w-full max-w-4xl">
            <Image src={list[active]} alt={`${title}, photo ${active + 1} of ${list.length}`} fill sizes="100vw" className="object-contain" />
          </div>
          <button type="button" onClick={() => setZoom(false)} aria-label="Close zoom" className={`${roundBtn} absolute right-4 top-4`}>
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M5 5l10 10M15 5 5 15" />
            </svg>
          </button>
          {many && (
            <>
              <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className={`${roundBtn} absolute left-4 top-1/2 -translate-y-1/2`}>
                <Chevron dir="left" />
              </button>
              <button type="button" onClick={() => go(1)} aria-label="Next photo" className={`${roundBtn} absolute right-4 top-1/2 -translate-y-1/2`}>
                <Chevron dir="right" />
              </button>
              <p className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-sm text-white">
                {active + 1} / {list.length}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

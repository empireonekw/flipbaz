"use client";

import { useEffect, useState } from "react";

/**
 * The public header's frame. At the top of the page it is a full-width,
 * square-edged bar. Once the visitor scrolls, it shrinks into a floating
 * see-through pill; hovering it (or opening the menu, or tabbing into it)
 * fills it in with the page colour again so the links stay easy to read.
 * The header keeps its height the whole time, so nothing below it jumps.
 *
 * @param {{ children: React.ReactNode }} props
 */
export default function HeaderFrame({ children }) {
  const [floating, setFloating] = useState(false);

  useEffect(() => {
    const onScroll = () => setFloating(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header data-floating={floating ? "true" : "false"} className="group/nav sticky top-0 z-40 h-16">
      <div
        className={[
          "relative mx-auto max-w-full border-b border-line bg-page transition-[max-width,transform,border-radius,background-color,box-shadow,border-color] duration-300 ease-out",
          // Floating pill: narrower, rounded, lifted off the top, see-through and blurred.
          "group-data-[floating=true]/nav:max-w-[min(64rem,calc(100%-1.5rem))] group-data-[floating=true]/nav:translate-y-3",
          "group-data-[floating=true]/nav:rounded-full group-data-[floating=true]/nav:border group-data-[floating=true]/nav:border-line/70",
          "group-data-[floating=true]/nav:bg-page/45 group-data-[floating=true]/nav:shadow-[0_8px_30px_-12px_rgb(0_0_0/0.25)] group-data-[floating=true]/nav:backdrop-blur-xl",
          // Solid again while it's being used.
          "group-data-[floating=true]/nav:hover:bg-page group-data-[floating=true]/nav:focus-within:bg-page",
          "group-data-[floating=true]/nav:has-[[aria-expanded=true]]:bg-page",
        ].join(" ")}
      >
        {children}
      </div>
    </header>
  );
}

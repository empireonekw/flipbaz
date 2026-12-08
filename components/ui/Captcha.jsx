"use client";

import { useEffect, useRef } from "react";

/** Public reCAPTCHA v2 site key (baked in at build time). No key → no widget. */
const SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;

/** One shared loader for Google's script, however many forms are on the page. */
let loader;
function loadRecaptcha() {
  if (window.grecaptcha?.render) return Promise.resolve(window.grecaptcha);
  loader ??= new Promise((resolve, reject) => {
    window.__flipbazCaptchaReady = () => resolve(window.grecaptcha);
    const s = document.createElement("script");
    s.src = "https://www.google.com/recaptcha/api.js?onload=__flipbazCaptchaReady&render=explicit";
    s.async = true;
    s.defer = true;
    s.onerror = () => {
      loader = undefined;
      reject(new Error("reCAPTCHA script failed to load"));
    };
    document.head.appendChild(s);
  });
  return loader;
}

/**
 * Google reCAPTCHA v2 "I'm not a robot" checkbox. Put it inside a <form>:
 * the widget adds a `g-recaptcha-response` field that the Server Action checks
 * with `verifyCaptcha` (lib/security/captcha.js).
 *
 * A solved captcha works once, so pass the form's action state as `resetKey`:
 * every server reply clears the tick and the visitor ticks it again.
 * @param {{ resetKey?: unknown, error?: string }} props
 */
export default function Captcha({ resetKey, error }) {
  const box = useRef(null);
  const widget = useRef(null);

  useEffect(() => {
    if (!SITE_KEY) return;
    let cancelled = false;
    loadRecaptcha()
      .then((g) => {
        if (cancelled || !box.current || widget.current !== null) return;
        const dark = document.documentElement.classList.contains("dark");
        // The normal widget is a fixed 304 px wide; narrow phone forms get the compact one.
        const size = box.current.offsetWidth < 304 ? "compact" : "normal";
        widget.current = g.render(box.current, { sitekey: SITE_KEY, theme: dark ? "dark" : "light", size });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (widget.current !== null) window.grecaptcha?.reset(widget.current);
  }, [resetKey]);

  if (!SITE_KEY) return null;
  return (
    <div>
      {/* Reserve the widget's height (78 px, or 144 px compact on phones) so the form doesn't jump. */}
      <div ref={box} className="min-h-[144px] min-[380px]:min-h-[78px]" />
      {error && (
        <p role="alert" className="mt-1.5 text-sm font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

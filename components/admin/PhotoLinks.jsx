"use client";

import { useEffect, useRef, useState } from "react";
import { buttonClass } from "@/components/ui/Button";

/** One link per line; also split when two links were pasted next to each other. */
const readLinks = (text) => [...new Set(text.split(/\s+/).filter(Boolean))];

/**
 * "Add photos from links" box inside a product form. Links are fetched one by
 * one; the ones that fail stay in the box with the reason. The product can't be
 * saved while links are still waiting, so no photo is lost without notice.
 * @param {{ room: number, folder: string, fetchLink: Function, onPhotos: (urls: string[]) => void }} props
 */
export default function PhotoLinks({ room, folder, fetchLink, onPhotos }) {
  const [text, setText] = useState("");
  const [progress, setProgress] = useState(null);
  const [problems, setProblems] = useState([]);
  const [added, setAdded] = useState(0);
  const [warn, setWarn] = useState(false);
  const box = useRef(null);
  const links = readLinks(text);
  const waiting = links.length > 0 || Boolean(progress);

  useEffect(() => {
    const form = box.current?.form;
    if (!form || !waiting) return;
    const stop = (e) => {
      e.preventDefault();
      e.stopPropagation(); // before React sees it, so nothing is sent
      setWarn(true);
      box.current?.focus();
    };
    form.addEventListener("submit", stop);
    return () => form.removeEventListener("submit", stop);
  }, [waiting]);

  async function getPhotos() {
    let left = room;
    let count = 0;
    const failed = [];
    setProblems([]);
    setAdded(0);
    setWarn(false);
    for (const [i, link] of links.entries()) {
      if (left <= 0) {
        failed.push({ link, error: "No room for more photos on this product." });
        continue;
      }
      setProgress(`Getting photo ${i + 1} of ${links.length}…`);
      let res;
      try {
        res = await fetchLink(folder, link, left);
      } catch {
        res = { error: "The connection dropped. Try again." };
      }
      if (res?.photos?.length) {
        onPhotos(res.photos);
        left -= res.photos.length;
        count += res.photos.length;
      } else {
        failed.push({ link, error: res?.error ?? "Something went wrong. Please try again." });
      }
    }
    setText(failed.map((f) => f.link).join("\n"));
    setProblems(failed);
    setAdded(count);
    setProgress(null);
  }

  return (
    <div className="mt-5 rounded-xl border border-line p-4">
      <label htmlFor="photoLinks" className="block text-sm font-medium">
        Add photos from links
      </label>
      <p id="photoLinksHint" className="mt-1 text-sm text-muted">
        One link per line: photo addresses (eBay, Shopify and others) or a public Google Drive or Dropbox folder. On eBay, right-click the photo and
        choose &ldquo;Copy image address&rdquo;. Only use photos you have permission to use.
      </p>
      <textarea
        ref={box}
        id="photoLinks"
        aria-describedby="photoLinksHint"
        rows={3}
        value={text}
        readOnly={Boolean(progress)}
        onChange={(e) => {
          setText(e.target.value);
          setWarn(false);
        }}
        placeholder="https://i.ebayimg.com/images/g/…/s-l1600.jpg"
        className="mt-3 block w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm"
      />
      <button type="button" onClick={getPhotos} disabled={!links.length || room <= 0 || Boolean(progress)} className={`mt-3 ${buttonClass({ variant: "outline" })}`}>
        {progress ?? "Get photos"}
      </button>
      <div aria-live="polite" className="text-sm">
        {warn && waiting && (
          <p className="mt-3 font-medium text-red-600 dark:text-red-400">
            {progress ? "Wait until the photos are here, then save." : "Press “Get photos” first, or empty this box, then save."}
          </p>
        )}
        {added > 0 && <p className="mt-3 font-medium text-brand-800 dark:text-brand-300">{added === 1 ? "1 photo added" : `${added} photos added`}. Save the product to keep {added === 1 ? "it" : "them"}.</p>}
        {problems.length > 0 && (
          <ul className="mt-3 space-y-2">
            {problems.map((p) => (
              <li key={p.link} className="text-red-600 dark:text-red-400">
                <span className="block truncate text-xs text-muted">{p.link}</span>
                {p.error}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

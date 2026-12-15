"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { fetchPhotosAction, retryPhotosAction } from "./actions";

/**
 * "Fetch photos" for imported products: downloads queued photo links a few
 * products at a time, looping until done, with a progress bar. Can be stopped
 * and resumed; nothing is lost if the page is closed.
 * @param {{ pending: number, failed: number }} props
 */
export default function PhotoFetcher({ pending, failed }) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(null); // { done, total, saved, failed }
  const [message, setMessage] = useState("");
  const stop = useRef(false);

  async function run() {
    stop.current = false;
    setRunning(true);
    setMessage("");
    const total = pending;
    let done = 0;
    let saved = 0;
    let bad = 0;
    setProgress({ done, total, saved, failed: bad });
    try {
      while (!stop.current) {
        const r = await fetchPhotosAction();
        if (r.error) {
          setMessage(r.error);
          break;
        }
        done += r.processed;
        saved += r.saved;
        bad += r.failed;
        setProgress({ done, total: Math.max(total, done + r.remaining), saved, failed: bad });
        if (!r.remaining || !r.processed) break;
      }
    } catch {
      setMessage("Stopped: the connection dropped. Press the button again to continue.");
    }
    setRunning(false);
    router.refresh();
  }

  async function retry() {
    const r = await retryPhotosAction();
    setMessage(r.ok ?? "");
    router.refresh();
  }

  if (!pending && !failed && !progress) return null;
  const pct = progress?.total ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <section className="rounded-2xl border border-plum-200 bg-plum-50/60 p-4 dark:border-plum-800 dark:bg-plum-950/40" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm">
          {pending > 0 && !running && (
            <p>
              <strong>{pending}</strong> product{pending === 1 ? " has" : "s have"} photo links waiting to be downloaded.
            </p>
          )}
          {running && progress && (
            <p>
              Downloading photos… {progress.done} of {progress.total} products ({progress.saved} saved{progress.failed ? `, ${progress.failed} failed` : ""})
            </p>
          )}
          {!running && progress && !pending && (
            <p>
              Done: {progress.saved} photo{progress.saved === 1 ? "" : "s"} saved{progress.failed ? `, ${progress.failed} failed` : ""}.
            </p>
          )}
          {failed > 0 && !running && <p className="text-muted">{failed} product{failed === 1 ? "" : "s"} had photos that couldn&apos;t be downloaded.</p>}
          {message && <p className="mt-1 font-medium">{message}</p>}
        </div>
        <div className="flex gap-2">
          {running ? (
            <button type="button" onClick={() => (stop.current = true)} className="h-10 rounded-xl border border-line bg-surface px-4 text-sm font-semibold hover:bg-surface-2">
              Stop
            </button>
          ) : (
            <>
              {failed > 0 && (
                <button type="button" onClick={retry} className="h-10 rounded-xl border border-line bg-surface px-4 text-sm font-semibold hover:bg-surface-2">
                  Retry failed
                </button>
              )}
              {pending > 0 && (
                <button type="button" onClick={run} className="h-10 rounded-xl bg-plum-900 px-4 text-sm font-semibold text-white hover:bg-plum-800 dark:bg-plum-300 dark:text-plum-950">
                  Fetch photos
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {progress && (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-plum-100 dark:bg-plum-900" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Photo download progress">
          <div className="h-full rounded-full bg-plum-700 transition-[width] dark:bg-plum-300" style={{ width: `${pct}%` }} />
        </div>
      )}
    </section>
  );
}

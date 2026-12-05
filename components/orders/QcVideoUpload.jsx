"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import { buttonClass } from "@/components/ui/Button";

const MAX_BYTES = 50 * 1024 * 1024;

/**
 * Upload the quality-check video for an order (seller or admin). The file is
 * sent as the raw request body to /api/qc-video/[orderId], with a progress
 * bar (XMLHttpRequest, since fetch can't report upload progress). On phones
 * the picker offers "record video" as well as the gallery.
 *
 * @param {{ orderId: string, again?: boolean }} props  again = a remake (new video)
 */
export default function QcVideoUpload({ orderId, again = false }) {
  const router = useRouter();
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null); // null | 0..100
  const [error, setError] = useState("");

  function pick(e) {
    const f = e.target.files?.[0] ?? null;
    setError("");
    if (f && f.size > MAX_BYTES) {
      setError("This video is over 50 MB. Record a shorter clip (about 30 to 60 seconds is enough).");
      setFile(null);
      e.target.value = "";
      return;
    }
    setFile(f);
  }

  function upload() {
    if (!file) return;
    setError("");
    setProgress(0);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/qc-video/${orderId}`);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let body = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status >= 200 && xhr.status < 300 && body.ok) {
        setFile(null);
        setProgress(null);
        router.refresh();
      } else {
        setProgress(null);
        setError(body.error || (xhr.status === 413 ? "This video is too big. Record a shorter clip." : "The upload failed. Please try again."));
      }
    };
    xhr.onerror = () => {
      setProgress(null);
      setError("The upload didn't finish. Check your connection and try again.");
    };
    xhr.send(file);
  }

  const busy = progress !== null;
  return (
    <div className="space-y-3">
      {error && <Alert tone="error">{error}</Alert>}
      <p className="text-sm text-muted">
        {again ? "Fix what the buyer asked for, then record a new video." : "Record a short video of the finished product."} Show it from every side, the size label, stitching and any logo, in good light. MP4 or MOV, up to 50 MB (30 to 60 seconds is plenty).
      </p>
      <label
        htmlFor={`qc-${orderId}`}
        className={`flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface p-4 text-center text-sm hover:bg-surface-2 ${busy ? "pointer-events-none opacity-60" : ""}`}
      >
        {file ? (
          <>
            <span className="font-medium">{file.name}</span>
            <span className="text-xs text-muted">{(file.size / 1024 / 1024).toFixed(1)} MB · tap to choose another</span>
          </>
        ) : (
          <span className="text-muted">Tap to record or choose the QC video</span>
        )}
      </label>
      <input ref={inputRef} id={`qc-${orderId}`} type="file" accept="video/mp4,video/quicktime,video/webm,video/*" className="sr-only" onChange={pick} disabled={busy} />
      {busy && (
        <div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label="Upload progress">
            <div className="h-full rounded-full bg-brand-600 transition-[width] dark:bg-brand-400" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted">Uploading… {progress}%</p>
        </div>
      )}
      <button type="button" onClick={upload} disabled={!file || busy} aria-disabled={!file || busy} className={buttonClass({ size: "md", className: "w-full sm:w-auto" })}>
        {busy ? "Uploading…" : "Send video to the buyer"}
      </button>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";

/**
 * One CNIC photo picker (camera or gallery) with a preview.
 * @param {{ name: string, label: string, hint: string, error?: string }} props
 */
export default function CnicPhoto({ name, label, hint, error }) {
  const [preview, setPreview] = useState("");
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  return (
    <div>
      <label htmlFor={`cnic-${name}`} className="mb-1.5 block text-sm font-medium">
        {label} <span className="text-red-600">*</span>
      </label>
      <label
        htmlFor={`cnic-${name}`}
        className={`flex h-32 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed bg-surface text-center text-sm text-muted hover:bg-surface-2 ${
          error ? "border-red-500" : "border-line"
        }`}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt={`${label} preview`} className="h-full w-full object-contain" />
        ) : (
          <span className="px-3">Tap to take a photo or choose one</span>
        )}
      </label>
      <input
        id={`cnic-${name}`}
        name={name}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-invalid={error ? true : undefined}
        onChange={(e) => {
          const f = e.target.files?.[0];
          setPreview(f ? URL.createObjectURL(f) : "");
        }}
      />
      <p className={`mt-1.5 text-sm ${error ? "font-medium text-red-600 dark:text-red-400" : "text-muted"}`}>{error ?? hint}</p>
    </div>
  );
}

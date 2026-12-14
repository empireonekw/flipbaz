"use client";

import { useEffect, useRef, useState } from "react";
import ShellIcon from "@/components/dashboard/shell/icons";

const MAX = 2000;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/**
 * Message box: Enter sends, Shift+Enter adds a line. Calls onTyping at most
 * every 2 seconds while the user types.
 *
 * Photos: the clip button picks an image, or paste a screenshot (Ctrl+V).
 * It shows as a preview above the box; the typed text goes with it as a
 * caption when sent through `onSendImage`.
 *
 * @param {{ onSend: (text: string) => Promise<void>, onSendImage?: (file: File, caption: string) => Promise<void>, onTyping?: () => void, disabled?: boolean, placeholder?: string, autoFocus?: boolean }} props
 */
export default function ChatComposer({ onSend, onSendImage, onTyping, disabled = false, placeholder = "Write a message…", autoFocus = false }) {
  const [text, setText] = useState("");
  // The chosen photo and a local preview URL for it (revoked when replaced).
  const [photo, setPhoto] = useState(null);
  const file = photo?.file ?? null;
  const preview = photo?.url ?? "";
  const [fileError, setFileError] = useState("");
  const [sending, setSending] = useState(false);
  const lastTyping = useRef(0);
  const fileInput = useRef(null);
  const textInput = useRef(null);

  function setFile(f) {
    setPhoto(f ? { file: f, url: URL.createObjectURL(f) } : null);
  }
  // Free the preview when it is replaced or the chat closes.
  useEffect(() => () => photo && URL.revokeObjectURL(photo.url), [photo]);

  function pick(f) {
    setFileError("");
    if (!f) return;
    if (!IMAGE_TYPES.includes(f.type)) return setFileError("Only JPG, PNG, WebP or GIF images can be sent.");
    if (f.size > MAX_IMAGE_BYTES) return setFileError("Images must be 5 MB or smaller.");
    setFile(f);
    textInput.current?.focus();
  }

  /**
   * Text: clear the box at once so the next message can be typed while this
   * one is on its way; if sending fails, put the text back unless the user
   * has already typed something else. Photo: keep it (and the caption) until
   * the upload succeeds.
   */
  async function submit(e) {
    e?.preventDefault();
    const body = text.trim();
    if (disabled || sending) return;
    if (file && onSendImage) {
      setSending(true);
      try {
        await onSendImage(file, body);
        setFile(null);
        setText("");
      } catch {
        /* the parent shows the error; keep the photo so it can be retried */
      } finally {
        setSending(false);
      }
      return;
    }
    if (!body) return;
    setText("");
    try {
      await onSend(body);
    } catch {
      setText((current) => (current ? current : body));
    }
  }

  function onChange(e) {
    setText(e.target.value.slice(0, MAX));
    const now = Date.now();
    if (onTyping && now - lastTyping.current > 2000) {
      lastTyping.current = now;
      onTyping();
    }
  }

  function onPaste(e) {
    if (!onSendImage) return;
    const item = [...(e.clipboardData?.items ?? [])].find((i) => i.kind === "file" && i.type.startsWith("image/"));
    const f = item?.getAsFile();
    if (f) {
      e.preventDefault();
      pick(f);
    }
  }

  return (
    <form onSubmit={submit} method="post" className="border-t border-line bg-surface p-3">
      {(file || fileError) && (
        <div className="mb-2 flex items-center gap-3 rounded-xl border border-line bg-page p-2">
          {file ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file */}
              {preview && <img src={preview} alt="Photo to send" className="h-14 w-14 shrink-0 rounded-lg object-cover" />}
              <div className="min-w-0 flex-1 text-xs">
                <p className="truncate font-medium text-ink">{file.name || "Pasted screenshot"}</p>
                <p className="text-muted">{sending ? "Sending…" : "Add a caption below (optional), then send."}</p>
              </div>
              <button
                type="button"
                onClick={() => setFile(null)}
                disabled={sending}
                aria-label="Remove photo"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink disabled:opacity-40"
              >
                <ShellIcon name="close" className="h-4 w-4" />
              </button>
            </>
          ) : (
            <p role="alert" className="flex-1 px-1 text-xs text-red-600 dark:text-red-400">
              {fileError}
            </p>
          )}
        </div>
      )}

      <div className="flex items-end gap-2">
        {onSendImage && (
          <>
            <input
              ref={fileInput}
              type="file"
              accept={IMAGE_TYPES.join(",")}
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => {
                pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              disabled={disabled || sending}
              aria-label="Attach a photo or screenshot"
              title="Attach a photo or screenshot"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line text-muted hover:bg-surface-2 hover:text-ink disabled:opacity-40"
            >
              <ShellIcon name="clip" className="h-5 w-5" />
            </button>
          </>
        )}
        <label htmlFor="chat-input" className="sr-only">
          Message
        </label>
        <textarea
          ref={textInput}
          id="chat-input"
          value={text}
          onChange={onChange}
          onPaste={onPaste}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
          }}
          rows={1}
          maxLength={MAX}
          placeholder={file ? "Add a caption…" : placeholder}
          disabled={disabled}
          autoFocus={autoFocus}
          className="max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-xl border border-line bg-page px-3 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/20 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={disabled || sending || (!text.trim() && !file)}
          aria-label={file ? "Send photo" : "Send message"}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink text-page hover:bg-ink/85 disabled:opacity-40"
        >
          <ShellIcon name="send" className="h-5 w-5" />
        </button>
      </div>
    </form>
  );
}

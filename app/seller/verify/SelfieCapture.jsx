"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import Field from "@/components/ui/Field";
import { buttonClass } from "@/components/ui/Button";
import { compressImage } from "@/components/ui/compressImage";
import CnicPhoto from "@/components/seller/CnicPhoto";
import { submitVerificationAction } from "./actions";

/**
 * Live selfie with the device camera (front camera on phones). There is no
 * "choose from gallery" option on purpose: the photo must be taken now, while
 * doing the random pose in `challenge`. With `needCnic` (after a rejection)
 * the CNIC number and photos are asked for again in the same form.
 *
 * @param {{ challenge: string, needCnic: boolean, cnicNumber?: string }} props
 */
export default function SelfieCapture({ challenge, needCnic, cnicNumber = "" }) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(submitVerificationAction, {});
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [camera, setCamera] = useState("idle"); // idle | starting | on | denied | unsupported
  const [shot, setShot] = useState(null); // { blob, url }
  const [preparing, setPreparing] = useState(false);
  const busy = isPending || preparing;
  const errors = state.errors ?? {};

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };
  useEffect(() => stop, []);
  // Attach the stream after the <video> (rendered when camera === "on") mounts.
  useEffect(() => {
    const video = videoRef.current;
    if (camera !== "on" || !video || !streamRef.current) return;
    video.srcObject = streamRef.current;
    video.play().catch(() => {});
  }, [camera]);
  useEffect(() => () => shot?.url && URL.revokeObjectURL(shot.url), [shot]);
  // After a successful send the server page shows "under review".
  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state.ok, router]);

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamera("unsupported");
      return;
    }
    setCamera("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
      streamRef.current = stream;
      setCamera("on"); // the effect below attaches it once the <video> renders
    } catch {
      setCamera("denied");
    }
  }

  function takePhoto() {
    const video = videoRef.current;
    if (!video?.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setShot({ blob, url: URL.createObjectURL(blob) });
        stop();
        setCamera("idle");
      },
      "image/jpeg",
      0.9
    );
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (!shot) return;
    const fd = new FormData(e.currentTarget);
    fd.set("selfie", new File([shot.blob], "selfie.jpg", { type: "image/jpeg" }));
    if (needCnic) {
      setPreparing(true);
      for (const key of ["cnicFront", "cnicBack"]) {
        const f = fd.get(key);
        if (f && typeof f === "object" && f.size) fd.set(key, await compressImage(f));
      }
      setPreparing(false);
    }
    startTransition(() => formAction(fd));
  }

  return (
    <form onSubmit={onSubmit} method="post" encType="multipart/form-data" className="space-y-5" noValidate>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      <input type="hidden" name="selfieChallenge" value={challenge} />

      {needCnic && (
        <fieldset className="space-y-4 rounded-xl border border-line p-4">
          <legend className="px-1 text-sm font-semibold">Your CNIC</legend>
          <Field label="CNIC number" name="cnicNumber" inputMode="numeric" required placeholder="12345-1234567-1" maxLength={15} defaultValue={cnicNumber} error={errors.cnicNumber} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CnicPhoto name="cnicFront" label="CNIC front" hint="The side with your photo" />
            <CnicPhoto name="cnicBack" label="CNIC back" hint="Make sure all text is readable" />
          </div>
        </fieldset>
      )}

      <section aria-labelledby="selfie-heading" className="rounded-xl border border-line p-4">
        <h2 id="selfie-heading" className="text-sm font-semibold">
          Live selfie
        </h2>
        <p className="mt-1 text-sm text-muted">
          Face the camera in good light, with your face fully visible, and{" "}
          <strong className="font-semibold text-ink">{challenge.charAt(0).toLowerCase() + challenge.slice(1)}</strong>.
        </p>

        <div className="mt-3 overflow-hidden rounded-xl bg-surface-2">
          {shot ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shot.url} alt="Your selfie" className="mx-auto aspect-[3/4] max-h-[26rem] w-full object-cover sm:w-auto" />
          ) : camera === "on" ? (
            <video ref={videoRef} playsInline muted className="mx-auto aspect-[3/4] max-h-[26rem] w-full -scale-x-100 object-cover sm:w-auto" />
          ) : (
            <div className="flex aspect-[4/3] items-center justify-center p-6 text-center text-sm text-muted">
              {camera === "denied"
                ? "Camera access was blocked. Allow the camera for this site in your browser settings, then tap “Open camera” again."
                : camera === "unsupported"
                  ? "This browser can't open the camera. Please use Chrome or Safari on your phone."
                  : camera === "starting"
                    ? "Opening the camera…"
                    : "Your camera opens here. Photos from your gallery can't be used."}
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {shot ? (
            <button type="button" onClick={() => { setShot(null); startCamera(); }} className={buttonClass({ variant: "outline", size: "md" })}>
              Retake
            </button>
          ) : camera === "on" ? (
            <button type="button" onClick={takePhoto} className={buttonClass({ size: "md" })}>
              Take selfie
            </button>
          ) : (
            <button type="button" onClick={startCamera} disabled={camera === "starting"} className={buttonClass({ size: "md" })}>
              Open camera
            </button>
          )}
        </div>
      </section>

      <button type="submit" disabled={!shot || busy} aria-disabled={!shot || busy} className={buttonClass({ size: "lg", className: "w-full" })}>
        {preparing ? "Preparing photos…" : isPending ? "Sending…" : "Send for verification"}
      </button>
      {!shot && <p className="text-center text-xs text-muted">Take your selfie to continue.</p>}
    </form>
  );
}

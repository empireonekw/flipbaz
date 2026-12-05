import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/dal";
import { QcError, assertCanUploadQc, attachQcVideo } from "@/lib/qc";
import { MAX_VIDEO_BYTES, UploadError, deleteStoredFile, saveVideoStream } from "@/lib/storage";
import { LIMITS } from "@/lib/security/config";
import { hit, blockStatus } from "@/lib/security/limiter";
import { ipFromHeaders } from "@/lib/security/ip";
import { logError } from "@/lib/security/log";

const fail = (error, status = 400) => Response.json({ error }, { status });

/**
 * POST /api/qc-video/[orderId]
 * The quality-check video for an order, sent as the raw request body (the
 * file itself, not a form) so it streams to disk without being held in
 * memory. Up to 50 MB. Allowed for the order's seller and admins while the
 * order is in production; the buyer is then asked to approve it (lib/qc.js).
 *
 * This path is left out of proxy.js (which buffers at most 10 MB of a body),
 * so the IP block, rate limit and same-origin check happen here.
 */
export async function POST(request, { params }) {
  const { orderId } = await params;

  // Same-site only (the session cookie is SameSite=Lax too).
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  let sameSite = false;
  try {
    sameSite = Boolean(origin && host) && new URL(origin).host === host;
  } catch {
    sameSite = false;
  }
  if (!sameSite) return fail("Not allowed.", 403);

  const ip = ipFromHeaders(request.headers);
  if (ip && blockStatus(ip).blocked) return fail("Too many requests. Please try again later.", 429);

  const user = await getCurrentUser();
  if (!user || (user.role !== "SELLER" && user.role !== "ADMIN")) return fail("Not found.", 404);
  if (!hit(`qc-video:${user.id}`, LIMITS.qcVideoUpload).ok) return fail("Too many uploads. Please wait a few minutes and try again.", 429);

  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_VIDEO_BYTES) return fail("Videos must be 50 MB or smaller. Record a shorter clip.", 413);

  let url;
  try {
    await assertCanUploadQc(orderId, user);
    url = await saveVideoStream(request.body, { folder: "qc" });
    await attachQcVideo({ orderId, url, user });
  } catch (err) {
    if (url) await deleteStoredFile(url);
    if (err instanceof QcError || err instanceof UploadError) return fail(err.message);
    logError("qc-video-upload", err);
    return fail("Something went wrong. Please try again.", 500);
  }

  revalidatePath(user.role === "ADMIN" ? `/admin/orders/${orderId}` : `/seller/orders/${orderId}`);
  return Response.json({ ok: true });
}

import { getCurrentUser } from "@/lib/auth/dal";
import { ChatError, sendMessage } from "@/lib/chat";
import { connectDB } from "@/lib/db";
import { ADMIN_ROOM, getIO, userRoom } from "@/lib/realtime";
import { LIMITS } from "@/lib/security/config";
import { ipFromHeaders } from "@/lib/security/ip";
import { blockStatus, hit } from "@/lib/security/limiter";
import { logError } from "@/lib/security/log";
import { MAX_UPLOAD_BYTES, UploadError, deleteStoredFile, saveImage } from "@/lib/storage";

const fail = (error, status = 400) => Response.json({ error }, { status });

/**
 * POST /api/chat-image  (multipart form: image, caption?, conversationId?)
 * Send a photo (e.g. a screenshot) in support chat. Buyers and sellers post into
 * their own chat; admins name the conversation. The image is checked from its
 * bytes (JPG/PNG/WebP/GIF, max 5 MB) and saved to the private `chat` folder;
 * the message is then pushed live to both sides like a typed one.
 */
export async function POST(request) {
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
  if (!user || !["BUYER", "SELLER", "ADMIN"].includes(user.role)) return fail("Not found.", 404);
  if (!hit(`chat-image:${user.id}`, LIMITS.chatImageUpload).ok || !hit(`chat:${user.id}`, LIMITS.chatPerUser).ok) {
    return fail("You're sending too fast. Please wait a moment.", 429);
  }

  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_UPLOAD_BYTES + 64 * 1024) return fail("Images must be 5 MB or smaller.", 413);

  let url;
  try {
    const form = await request.formData();
    const file = form.get("image");
    const caption = String(form.get("caption") ?? "");
    const conversationId = user.role === "ADMIN" ? String(form.get("conversationId") ?? "") : undefined;
    await connectDB();
    url = await saveImage(file, { folder: "chat" });
    const actor = { id: user.id, role: user.role, name: user.name };
    const { message, conversation, buyerId } = await sendMessage(actor, { conversationId, body: caption, image: url });

    const io = getIO();
    io?.to(userRoom(buyerId)).emit("chat:message", message);
    io?.to(ADMIN_ROOM).emit("chat:message", message);
    io?.to(ADMIN_ROOM).emit("chat:conversation", conversation);
    return Response.json({ message });
  } catch (err) {
    if (url) await deleteStoredFile(url);
    if (err instanceof ChatError || err instanceof UploadError) return fail(err.message);
    logError("chat-image", err);
    return fail("Something went wrong. Please try again.", 500);
  }
}

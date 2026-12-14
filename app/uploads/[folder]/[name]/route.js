import { connectDB } from "@/lib/db";
import { ChatMessage, Conversation, Payment, ProductRequest, User } from "@/lib/models";
import { getCurrentUser } from "@/lib/auth/dal";
import { PRIVATE_FOLDERS, isVideoName, openUploadStream, readUpload } from "@/lib/storage";
import { canViewQcVideo } from "@/lib/qc";

/** A chat photo is the buyer's to see if it sits in their own conversation. */
async function canViewChatPhoto(url, userId) {
  const conv = await Conversation.findOne({ buyer: userId }).select("_id").lean();
  return conv ? ChatMessage.exists({ conversation: conv._id, image: url }) : null;
}

/**
 * GET /uploads/[folder]/[name]
 * Serves files saved by lib/storage.js. Product and category images are
 * public; payment screenshots, custom-request photos and seller ID photos
 * (ID + selfie) are visible only to the account that uploaded them and to
 * admins; chat photos to the buyer whose chat they are in and to admins; quality-check videos to that order's buyer, seller and admins.
 * Videos are streamed with byte ranges (phones need them to play and seek).
 */
export async function GET(request, { params }) {
  const { folder, name } = await params;

  if (PRIVATE_FOLDERS.includes(folder)) {
    const user = await getCurrentUser();
    if (!user) return new Response("Not found", { status: 404 });
    if (user.role !== "ADMIN") {
      await connectDB();
      const url = `/uploads/${folder}/${name}`;
      const owns =
        folder === "payments"
          ? await Payment.exists({ user: user.id, screenshotUrl: url })
          : folder === "requests"
            ? await ProductRequest.exists({ buyer: user.id, $or: [{ images: url }, { image: url }] })
            : folder === "kyc"
              ? await User.exists({
                  _id: user.id,
                  $or: [
                    { "sellerVerification.idFront": url },
                    { "sellerVerification.idBack": url },
                    { "sellerVerification.cnicFront": url },
                    { "sellerVerification.cnicBack": url },
                    { "sellerVerification.selfie": url },
                  ],
                })
              : folder === "qc"
                ? await canViewQcVideo(url, user)
                : folder === "chat"
                  ? await canViewChatPhoto(url, user.id)
                  : null;
      if (!owns) return new Response("Not found", { status: 404 });
    }
  }

  if (isVideoName(name)) {
    const v = await openUploadStream(folder, name, request.headers.get("range"));
    if (!v) return new Response("Not found", { status: 404 });
    if (v.invalidRange) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${v.size}` } });
    return new Response(v.stream, {
      status: v.partial ? 206 : 200,
      headers: {
        "Content-Type": v.contentType,
        "Content-Length": String(v.end - v.start + 1),
        "Accept-Ranges": "bytes",
        ...(v.partial ? { "Content-Range": `bytes ${v.start}-${v.end}/${v.size}` } : {}),
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; media-src 'self'; sandbox",
        "Cross-Origin-Resource-Policy": "same-origin",
        "Cache-Control": PRIVATE_FOLDERS.includes(folder) ? "private, no-store" : "public, max-age=31536000, immutable",
      },
    });
  }

  const file = await readUpload(folder, name);
  if (!file) return new Response("Not found", { status: 404 });

  return new Response(file.bytes, {
    headers: {
      "Content-Type": file.contentType,
      "X-Content-Type-Options": "nosniff",
      // Uploads are images only; never let one run script or be framed.
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Cache-Control": PRIVATE_FOLDERS.includes(folder)
        ? "private, no-store"
        : "public, max-age=31536000, immutable",
    },
  });
}

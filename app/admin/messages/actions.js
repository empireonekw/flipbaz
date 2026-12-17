"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { AdminError } from "@/lib/admin/common";
import { deleteMessage, replyToMessageInChat, setMessageRead } from "@/lib/admin/messages";
import { ChatError } from "@/lib/chat";
import { ADMIN_ROOM, getIO, userRoom } from "@/lib/realtime";
import { GENERIC_ERROR, logError } from "@/lib/security/log";

/** Mark a contact message read / unread. */
export async function setReadAction(_prev, formData) {
  await requireAdmin();
  try {
    await setMessageRead(String(formData.get("id") ?? ""), formData.get("read") === "true");
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message };
    logError("admin-action", err);
    return { error: GENERIC_ERROR };
  }
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
  return { ok: "Updated" };
}

/** Delete a contact message. */
export async function deleteMessageAction(_prev, formData) {
  await requireAdmin();
  try {
    await deleteMessage(String(formData.get("id") ?? ""));
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message };
    logError("admin-action", err);
    return { error: GENERIC_ERROR };
  }
  revalidatePath("/admin/messages");
  revalidatePath("/admin");
  return { ok: "Deleted" };
}

/** Answer a contact message in the sender's support chat. */
export async function replyInChatAction(_prev, formData) {
  const admin = await requireAdmin();
  try {
    const { message, conversation, buyerId } = await replyToMessageInChat({
      messageId: String(formData.get("id") ?? ""),
      text: String(formData.get("text") ?? "").slice(0, 2000),
      admin: { id: admin.id, name: admin.name },
    });
    // Live, like a reply typed in Admin → Chats.
    const io = getIO();
    io?.to(userRoom(buyerId)).emit("chat:message", message);
    io?.to(ADMIN_ROOM).emit("chat:message", message);
    io?.to(ADMIN_ROOM).emit("chat:conversation", conversation);
  } catch (err) {
    if (err instanceof AdminError || err instanceof ChatError) return { error: err.message, at: Date.now() };
    logError("admin-message-chat-reply", err);
    return { error: GENERIC_ERROR, at: Date.now() };
  }
  revalidatePath("/admin/messages");
  return { ok: "Sent in chat. They'll see it in their chat and get an alert.", at: Date.now() };
}

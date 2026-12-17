import { Suspense } from "react";
import AdminChat from "./AdminChat";
import { AdminHeader } from "@/components/admin/AdminUI";
import { requireAdmin } from "@/lib/auth/dal";
import { connectDB } from "@/lib/db";
import { listConversations } from "@/lib/chat";
import { listMessages } from "@/lib/admin/messages";

export const metadata = { title: "Chats · Admin" };

async function Inbox() {
  const admin = await requireAdmin();
  await connectDB();
  const [initial, forms] = await Promise.all([listConversations({ id: admin.id, role: "ADMIN" }), listMessages({ page: 1 })]);
  return <AdminChat initial={initial} forms={forms.items} formsUnread={forms.unread} />;
}

export default function AdminChatsPage() {
  return (
    <>
      <AdminHeader title="Chats" description="Live support conversations with buyers and sellers." />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-surface-2" />}>
        <Inbox />
      </Suspense>
    </>
  );
}

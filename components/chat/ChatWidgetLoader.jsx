import ChatWidget from "./ChatWidget";
import { getCurrentUser } from "@/lib/auth/dal";

/**
 * Renders the support chat bubble for signed-in buyers and sellers. Reads the
 * session, so the layout wraps it in <Suspense>.
 */
export default async function ChatWidgetLoader() {
  const user = await getCurrentUser();
  if (!user || (user.role !== "BUYER" && user.role !== "SELLER")) return null;
  return <ChatWidget firstName={user.name.split(" ")[0]} role={user.role} />;
}

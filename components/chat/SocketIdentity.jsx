"use client";

import { useEffect } from "react";
import { syncSocketUser } from "@/lib/socket-client";

/**
 * Renders nothing. Keeps the live chat connection signed in as the account
 * this page belongs to (see syncSocketUser).
 * @param {{ userId: string }} props
 */
export default function SocketIdentity({ userId }) {
  useEffect(() => {
    syncSocketUser(userId);
  }, [userId]);
  return null;
}

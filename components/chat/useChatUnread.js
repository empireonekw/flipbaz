"use client";

import { useEffect, useState } from "react";
import { getSocket, request } from "@/lib/socket-client";

/**
 * Live count of unread support-chat messages for the signed-in user: the
 * admin total across all sellers, or a seller's own unread replies.
 *
 * Re-fetches when a message arrives, when any open screen reads a chat
 * ("chat:unread-changed") and on reconnect, so badges in every tab agree.
 *
 * @param {number} [initial]  count rendered on the server, shown until connected
 * @param {{ paused?: boolean }} [opts]  paused: keep 0 (e.g. while the chat is open)
 * @returns {number}
 */
export default function useChatUnread(initial = 0, { paused = false } = {}) {
  const [count, setCount] = useState(initial);

  useEffect(() => {
    if (paused) return;
    const socket = getSocket();
    let alive = true;
    const refresh = () => {
      request("chat:unread")
        .then((r) => alive && setCount(r.unread ?? 0))
        .catch(() => {});
    };
    socket.on("connect", refresh);
    socket.on("chat:message", refresh);
    socket.on("chat:unread-changed", refresh);
    if (socket.connected) refresh();
    return () => {
      alive = false;
      socket.off("connect", refresh);
      socket.off("chat:message", refresh);
      socket.off("chat:unread-changed", refresh);
    };
  }, [paused]);

  return paused ? 0 : count;
}

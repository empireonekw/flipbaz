"use client";

import { io } from "socket.io-client";

/**
 * One Socket.IO connection per browser tab, shared by every component that
 * needs live updates. The session cookie authenticates it automatically.
 * @returns {import("socket.io-client").Socket}
 */
export function getSocket() {
  if (!globalThis.__flipBazSocket) {
    globalThis.__flipBazSocket = io({
      path: "/socket.io",
      withCredentials: true,
      transports: ["websocket", "polling"],
      reconnectionDelayMax: 10_000,
    });
  }
  return globalThis.__flipBazSocket;
}

/**
 * Emit with an acknowledgement, as a promise that rejects on { error } or timeout.
 * @param {string} event
 * @param {Object} payload
 * @param {number} [timeoutMs]
 */
export function request(event, payload = {}, timeoutMs = 10_000) {
  const socket = getSocket();
  return new Promise((resolve, reject) => {
    socket.timeout(timeoutMs).emit(event, payload, (err, res) => {
      if (err) return reject(new Error("The chat server didn't respond. Check your connection."));
      if (res?.error) return reject(new Error(res.error));
      resolve(res);
    });
  });
}

/**
 * Make sure the live connection is signed in as the expected role. The
 * connection keeps the identity it had when it opened, so if the browser has
 * since logged in as someone else it reconnects once to pick up the current
 * session.
 * @param {"ADMIN"|"SELLER"} role
 * @returns {Promise<boolean>} true when the connection now belongs to `role`
 */
export async function ensureRole(role) {
  const socket = getSocket();
  const who = () => request("chat:whoami").then((r) => r.role).catch(() => null);
  if ((await who()) === role) return true;
  socket.disconnect();
  await new Promise((resolve) => {
    socket.once("connect", resolve);
    socket.once("connect_error", resolve);
    socket.connect();
  });
  return (await who()) === role;
}

/**
 * Tell the shared connection which account the page belongs to. The
 * connection keeps the identity it was opened with, and in-app navigation
 * (log out, log in as someone else) doesn't reload the page, so when the
 * account changes it is reconnected to pick up the new session.
 * @param {string} userId  the signed-in user's id, from the server
 */
export function syncSocketUser(userId) {
  const previous = globalThis.__flipBazSocketUser;
  globalThis.__flipBazSocketUser = userId;
  const socket = globalThis.__flipBazSocket;
  if (socket && previous && previous !== userId) {
    socket.disconnect();
    socket.connect();
  }
}

import { Server } from "socket.io";
import mongoose from "mongoose";
import { connectDB } from "./db.js";
import { SESSION_COOKIE, verifySessionToken } from "./auth/token.js";
import { User } from "./models/User.js";
import { Conversation } from "./models/Conversation.js";
import { CHAT_MEMBER_ROLES, ChatError, adminUnreadTotal, getHistory, listConversations, markRead, sendMessage, buyerUnreadCount } from "./chat.js";
import { ADMIN_ROOM, userRoom } from "./realtime.js";
import { LIMITS } from "./security/config.js";
import { isExempt, resolveClientIp } from "./security/ip.js";
import { blockStatus, hit, trackAccount } from "./security/limiter.js";
import { logError } from "./security/log.js";

/**
 * Socket.IO server for live support chat (and live notifications).
 *
 * Auth: the same httpOnly `fb_session` cookie the app uses, verified with the
 * same JWT secret, then the user is re-checked in MongoDB (disabled accounts
 * and revoked sessions are refused). Cross-site connections are rejected by
 * an Origin check.
 *
 * Abuse controls: blocked IPs and IPs opening connections too fast are
 * refused before the handshake; every authenticated connection counts toward
 * the IP's cross-account limit; chat sends are limited per socket and per account.
 *
 * Rooms: every socket joins `user:<id>`; admins also join `admins`.
 *
 * Events (client → server, all with an ack callback):
 *   chat:history       { conversationId?, before? } → { conversationId, messages, hasMore }
 *   chat:send          { conversationId?, body }    → { message }
 *   chat:read          { conversationId? }
 *   chat:typing        { conversationId? }          (no ack)
 *   chat:conversations { q? }                       → { conversations }  (admins)
 *   chat:unread        {}                           → { unread }         (buyers)
 * Events (server → client):
 *   chat:message, chat:conversation, chat:typing, notification:new
 */

/** Per-socket send limit: N messages per window. */
const RATE = { max: 8, windowMs: 10_000 };

/** Parse a Cookie header into an object. */
function parseCookies(header = "") {
  return Object.fromEntries(
    header
      .split(";")
      .map((p) => p.trim().split("="))
      .filter(([k]) => k)
      .map(([k, ...v]) => [k, decodeURIComponent(v.join("="))])
  );
}

/** Only accept browser connections from this same site. */
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true; // non-browser clients don't send Origin
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

/** Run a handler, always answering the ack with { error } or the result. */
function handler(fn) {
  return async (payload, ack) => {
    const reply = typeof ack === "function" ? ack : () => {};
    try {
      reply(await fn(payload && typeof payload === "object" ? payload : {}));
    } catch (err) {
      if (!(err instanceof ChatError)) logError("socket", err);
      reply({ error: err instanceof ChatError ? err.message : "Something went wrong. Please try again." });
    }
  };
}

/**
 * Attach Socket.IO to the HTTP server and expose it on globalThis so app code
 * (lib/realtime.js) can push events.
 * @param {import("node:http").Server} httpServer
 * @returns {Server}
 */
export function attachSocketServer(httpServer) {
  const io = new Server(httpServer, {
    path: "/socket.io",
    serveClient: false,
    // Let Next.js handle its own WebSocket upgrades (dev HMR) instead of destroying them.
    destroyUpgrade: false,
    maxHttpBufferSize: 64 * 1024,
    allowRequest: (req, cb) => {
      if (!sameOrigin(req)) return cb(null, false);
      const ip = resolveClientIp(req);
      if (ip && !isExempt(ip)) {
        if (blockStatus(ip).blocked) return cb(null, false);
        if (!hit(`sock:${ip}`, LIMITS.socketConnectPerIp).ok) return cb(null, false);
      }
      cb(null, true);
    },
  });
  globalThis.__flipBazIO = io;

  io.use(async (socket, next) => {
    try {
      const token = parseCookies(socket.handshake.headers.cookie)[SESSION_COOKIE];
      const session = await verifySessionToken(token);
      if (!session || !mongoose.isValidObjectId(session.userId)) return next(new Error("unauthorized"));
      await connectDB();
      const user = await User.findById(session.userId).select("name role isActive sessionVersion").lean();
      if (!user || user.isActive === false) return next(new Error("unauthorized"));
      if ((user.sessionVersion ?? 0) !== (session.ver ?? 0)) return next(new Error("unauthorized"));
      const ip = resolveClientIp(socket.request);
      if (ip && trackAccount(ip, `u:${user._id}`).blocked) return next(new Error("blocked"));
      socket.data.user = { id: String(user._id), role: user.role, name: user.name };
      next();
    } catch {
      next(new Error("unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const me = socket.data.user;
    socket.join(userRoom(me.id));
    if (me.role === "ADMIN") socket.join(ADMIN_ROOM);

    let sent = [];
    const limited = () => {
      const now = Date.now();
      sent = sent.filter((t) => now - t < RATE.windowMs);
      if (sent.length >= RATE.max) return true;
      sent.push(now);
      return false;
    };

    /** Tell every open screen of this side that its unread count changed. */
    const unreadChanged = () => io.to(me.role === "ADMIN" ? ADMIN_ROOM : userRoom(me.id)).emit("chat:unread-changed");

    socket.on(
      "chat:history",
      handler(async ({ conversationId, before }) => {
        const r = await getHistory(me, conversationId, before);
        if (!before) unreadChanged(); // opening a chat marks it read
        return r;
      })
    );

    socket.on(
      "chat:send",
      handler(async ({ conversationId, body }) => {
        if (limited() || !hit(`chat:${me.id}`, LIMITS.chatPerUser).ok) {
          throw new ChatError("You're sending messages too fast. Please wait a moment.");
        }
        const { message, conversation, buyerId } = await sendMessage(me, { conversationId, body });
        io.to(userRoom(buyerId)).emit("chat:message", message);
        io.to(ADMIN_ROOM).emit("chat:message", message);
        io.to(ADMIN_ROOM).emit("chat:conversation", conversation);
        return { message };
      })
    );

    socket.on(
      "chat:read",
      handler(async ({ conversationId }) => {
        if (CHAT_MEMBER_ROLES.includes(me.role)) {
          const conv = await Conversation.findOne({ buyer: me.id }).select("_id").lean();
          if (conv) await markRead(me, conv._id);
        } else if (mongoose.isValidObjectId(conversationId)) {
          await markRead(me, conversationId);
        }
        unreadChanged();
        return { ok: true };
      })
    );

    socket.on("chat:typing", async (payload) => {
      try {
        if (CHAT_MEMBER_ROLES.includes(me.role)) {
          const conv = await Conversation.findOne({ buyer: me.id }).select("_id").lean();
          if (conv) socket.to(ADMIN_ROOM).emit("chat:typing", { conversationId: String(conv._id), role: me.role, name: me.name });
        } else if (me.role === "ADMIN" && mongoose.isValidObjectId(payload?.conversationId)) {
          const conv = await Conversation.findById(payload.conversationId).select("buyer").lean();
          if (conv) {
            io.to(userRoom(String(conv.buyer))).emit("chat:typing", { conversationId: String(conv._id), role: "ADMIN" });
            socket.to(ADMIN_ROOM).emit("chat:typing", { conversationId: String(conv._id), role: "ADMIN", name: me.name });
          }
        }
      } catch {
        /* typing hints are best-effort */
      }
    });

    socket.on(
      "chat:conversations",
      handler(async ({ q }) => ({ conversations: await listConversations(me, { q }) }))
    );

    // Which account this live connection belongs to, so a page can tell when
    // the browser has since signed in as someone else (e.g. admin → buyer).
    socket.on(
      "chat:whoami",
      handler(async () => ({ id: me.id, role: me.role }))
    );

    socket.on(
      "chat:unread",
      handler(async () => ({ unread: CHAT_MEMBER_ROLES.includes(me.role) ? await buyerUnreadCount(me.id) : await adminUnreadTotal() }))
    );
  });

  return io;
}

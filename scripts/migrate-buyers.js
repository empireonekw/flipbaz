/**
 * One-time data migration: members become BUYERs (`npm run migrate:buyers`).
 *
 * Flip Baz used to call its members "sellers" (role SELLER, and a `seller`
 * field on their orders, requests, saved products, service applications and
 * chats). Now:
 *   - BUYER  = a member who buys from us for their own stores (the old SELLER)
 *   - SELLER = a new account type that lists its own products
 *
 * What this does, only in Flip Baz's own collections and never deleting data:
 *   1. users: role SELLER without `sellerSince` → BUYER (and signs them out once,
 *      because their login cookie still says SELLER). Real new sellers always
 *      have `sellerSince`, so running this again never touches them.
 *   2. orders, productrequests, savedproducts, servicerequests, conversations:
 *      rename the field `seller` → `buyer` (only on documents that have no
 *      `buyer` yet), and `sellerUnread` → `buyerUnread` on conversations.
 *   3. chat messages / last messages written with role SELLER → BUYER.
 *   4. rebuild the indexes of those collections from the current schemas.
 *
 * Safe to run any number of times: the second run finds nothing to change.
 * `scripts/deploy.sh` runs it on every deploy.
 */
import { connectDB, disconnectDB, DB_NAME } from "../lib/db.js";
import { ChatMessage, Conversation, Order, ProductRequest, SavedProduct, ServiceRequest, User } from "../lib/models/index.js";

/** Models whose `seller` field (meaning the member) becomes `buyer`. */
const RENAMED = [Order, ProductRequest, SavedProduct, ServiceRequest, Conversation];

/**
 * Drop indexes that still use the old field names. Order keeps `{ seller: 1 }`,
 * which the new schema also has (it now means the product's seller).
 * @param {import("mongoose").Model} Model
 */
async function dropOldIndexes(Model) {
  let indexes = [];
  try {
    indexes = await Model.collection.indexes();
  } catch (err) {
    if (err?.codeName === "NamespaceNotFound") return 0; // collection doesn't exist yet
    throw err;
  }
  let dropped = 0;
  for (const ix of indexes) {
    const keys = Object.keys(ix.key ?? {});
    const old = keys.some((k) => k === "seller" || k === "sellerUnread");
    const keepForOrder = Model === Order && keys.length === 1 && keys[0] === "seller" && !ix.unique;
    if (old && !keepForOrder && ix.name !== "_id_") {
      await Model.collection.dropIndex(ix.name);
      dropped++;
    }
  }
  return dropped;
}

async function main() {
  if (!process.env.MONGODB_URI) {
    console.error("✖ MONGODB_URI is missing. Add it to .env.local (see .env.example).");
    process.exit(1);
  }
  console.log(`• Connecting to MongoDB (database "${DB_NAME}") …`);
  await connectDB();
  try {
    // 1. accounts
    const users = await User.updateMany(
      { role: "SELLER", sellerSince: { $exists: false } },
      { $set: { role: "BUYER" }, $inc: { sessionVersion: 1 } }
    );
    console.log(`  users: ${users.modifiedCount} member account(s) changed to BUYER`);

    // 2. field renames (old indexes first: a unique index on a field that disappears would clash)
    for (const Model of RENAMED) {
      const name = Model.collection.collectionName;
      const pending = await Model.countDocuments({ seller: { $exists: true }, buyer: { $exists: false } });
      const stale = await Model.countDocuments({ sellerUnread: { $exists: true } });
      if (!pending && !stale) {
        console.log(`  ${name}: already up to date`);
        continue;
      }
      const dropped = await dropOldIndexes(Model);
      const res = pending
        ? await Model.collection.updateMany({ seller: { $exists: true }, buyer: { $exists: false } }, { $rename: { seller: "buyer" } })
        : { modifiedCount: 0 };
      if (Model === Conversation) {
        await Model.collection.updateMany({ sellerUnread: { $exists: true } }, { $rename: { sellerUnread: "buyerUnread" } });
      }
      console.log(`  ${name}: ${res.modifiedCount} document(s) renamed seller → buyer (${dropped} old index(es) dropped)`);
    }

    // 3. chat roles
    const msgs = await ChatMessage.collection.updateMany({ role: "SELLER" }, { $set: { role: "BUYER" } });
    const last = await Conversation.collection.updateMany({ "lastMessage.role": "SELLER" }, { $set: { "lastMessage.role": "BUYER" } });
    console.log(`  chat: ${msgs.modifiedCount} message(s), ${last.modifiedCount} conversation preview(s) changed to BUYER`);

    // 4. indexes from the current schemas
    for (const Model of RENAMED) await Model.syncIndexes();
    console.log("  indexes: in line with the schemas");
    console.log("✓ Done.");
  } finally {
    await disconnectDB();
  }
}

main().catch((err) => {
  console.error(`✖ ${err.name}: ${err.message}`);
  process.exitCode = 1;
});

/**
 * Permanent Flip Baz accounts: `npm run seed:accounts`
 *
 * These logins always exist, whatever .env.local says:
 *   - the official admin account
 *   - a seller account for the owner, with a long complimentary membership
 *     (every seller feature unlocked: prices, ordering, downloads, services…)
 *
 * Only bcrypt HASHES are stored here, never the passwords themselves, so the
 * passwords can't be read from the code or git history. To change a password,
 * generate a new hash (see README / ask the team) and replace it here.
 *
 * - `npm run seed` creates them as part of a full reseed.
 * - `npm run seed:accounts` creates or repairs ONLY these accounts (and the
 *   owner's membership) without clearing anything. Safe on the live database.
 */
import { pathToFileURL } from "node:url";

/** Years of complimentary membership for permanent seller accounts. */
const COMPLIMENTARY_YEARS = 10;

/**
 * @typedef {Object} PermanentAccount
 * @property {string} email
 * @property {string} name
 * @property {"ADMIN"|"SELLER"} role
 * @property {string} passwordHash  bcrypt (cost 12)
 * @property {string} [city]
 * @property {boolean} [complimentaryMembership]  sellers only: keep an ACTIVE membership
 */

/** @type {PermanentAccount[]} */
export const PERMANENT_ACCOUNTS = [
  {
    email: "flipbazofficial@gmail.com",
    name: "Flip Baz Official",
    role: "ADMIN",
    passwordHash: "$2b$12$2t2v8Cq6OV7WY6j39S2Fuek/MwyDpdGtMrpycT4ABCITOK7ZOCHOW",
    city: "Bahawalpur",
  },
  {
    // Same password as the official admin account.
    email: "letsrank69@gmail.com",
    name: "Flip Baz Admin",
    role: "ADMIN",
    passwordHash: "$2b$12$2t2v8Cq6OV7WY6j39S2Fuek/MwyDpdGtMrpycT4ABCITOK7ZOCHOW",
    city: "Bahawalpur",
  },
  {
    email: "faizan24@gmail.com",
    name: "Faizan",
    role: "SELLER",
    passwordHash: "$2b$12$SfztdYHRbQdy5nz1.GSm..WFtQUTnsYpaY2nETKFPQ2stTiYDJ0fy",
    city: "Bahawalpur",
    complimentaryMembership: true,
  },
];

/**
 * Create the permanent accounts, or bring existing ones back in line (role,
 * password, active), and make sure permanent sellers have a live membership.
 * Never deletes anything.
 *
 * @param {{ User: import("mongoose").Model, Plan: import("mongoose").Model, Membership: import("mongoose").Model, addMonths: (d: Date, m: number) => Date }} models
 * @param {(msg: string) => void} [log]
 */
export async function ensurePermanentAccounts({ User, Plan, Membership, addMonths }, log = console.log) {
  const now = new Date();
  for (const acc of PERMANENT_ACCOUNTS) {
    const email = acc.email.toLowerCase();
    let user = await User.findOne({ email }).select("+passwordHash");
    if (!user) {
      user = await User.create({ name: acc.name, email, role: acc.role, passwordHash: acc.passwordHash, city: acc.city, isActive: true });
      log(`  + ${acc.role.toLowerCase()} ${email} created`);
    } else {
      const changes = [];
      if (user.role !== acc.role) changes.push("role");
      if (user.passwordHash !== acc.passwordHash) changes.push("password");
      if (user.isActive === false) changes.push("re-enabled");
      user.role = acc.role;
      user.passwordHash = acc.passwordHash;
      user.isActive = true;
      // A changed password or role signs out old sessions of this account.
      if (changes.includes("role") || changes.includes("password")) user.sessionVersion = (user.sessionVersion ?? 0) + 1;
      await user.save();
      log(`  = ${acc.role.toLowerCase()} ${email} ${changes.length ? `updated (${changes.join(", ")})` : "already up to date"}`);
    }

    if (acc.role === "SELLER" && acc.complimentaryMembership) {
      const live = await Membership.findOne({ user: user._id, status: "ACTIVE", endsAt: { $gt: addMonths(now, 12) } }).lean();
      if (live) {
        log(`    membership active until ${live.endsAt.toISOString().slice(0, 10)}`);
        continue;
      }
      const plan = (await Plan.findOne({ active: true, months: 12 }).lean()) ?? (await Plan.findOne({ active: true }).sort({ months: -1 }).lean());
      if (!plan) {
        log("    ! no active plan found, so no membership was added. Create plans first (npm run seed or Admin → Plans), then run this again.");
        continue;
      }
      const m = await Membership.create({
        user: user._id,
        plan: plan._id,
        planSnapshot: { name: `${plan.name} (complimentary)`, months: COMPLIMENTARY_YEARS * 12, totalPrice: 0 },
        startsAt: now,
        endsAt: addMonths(now, COMPLIMENTARY_YEARS * 12),
        status: "ACTIVE",
      });
      log(`    complimentary membership active until ${m.endsAt.toISOString().slice(0, 10)}`);
    }
  }
}

/** `npm run seed:accounts`: create or repair only the permanent accounts. */
async function main() {
  if (!process.env.MONGODB_URI) {
    console.error("✖ MONGODB_URI is missing. Add it to .env.local (see .env.example).");
    process.exit(1);
  }
  const [{ connectDB, disconnectDB, DB_NAME }, models] = await Promise.all([import("../lib/db.js"), import("../lib/models/index.js")]);
  console.log(`• Connecting to MongoDB (database "${DB_NAME}") …`);
  await connectDB();
  try {
    console.log("• Permanent accounts (nothing else is changed) …");
    await ensurePermanentAccounts(models);
    console.log("✓ Done.");
  } finally {
    await disconnectDB();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(`✖ ${err.name}: ${err.message}`);
    process.exitCode = 1;
  });
}

// scripts/seed-admin.ts
//
// Creates (or updates the password of) the admin user document.
// Password stored/compared as plain text, matching lib/users.ts.
// Run with: npx tsx scripts/seed-admin.ts

import "dotenv/config";
import { connectDB } from "../lib/db";
import { User } from "../lib/models/User";

const ADMIN_USERNAME = "admin@fastag.com";
const ADMIN_PASSWORD = "admin123";

async function main() {
  await connectDB();

  const doc = await User.findOneAndUpdate(
    { username: ADMIN_USERNAME },
    {
      $set: { username: ADMIN_USERNAME, password: ADMIN_PASSWORD, role: "admin" },
      $setOnInsert: { credits: 0 },
    },
    { upsert: true, new: true, collation: { locale: "en", strength: 2 } }
  );

  console.log(`Admin user ready: ${doc.username} (role: ${doc.role})`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
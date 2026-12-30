// Support tool: set a new password for a shop owner who is locked out.
//   npm run reset-password -- 9876543210
// Prints a temporary password and logs the user out of every device.
import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "../src/lib/db";

async function main() {
  const raw = process.argv[2];
  if (!raw) {
    console.error("Usage: npm run reset-password -- <mobile number>");
    process.exit(1);
  }
  const phone = raw.replace(/[^0-9+]/g, "");
  const user = await db.user.findUnique({ where: { phone } });
  if (!user) {
    console.error(`No account with mobile number ${phone}.`);
    process.exit(1);
  }
  const temp = randomBytes(6).toString("base64url");
  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(temp, 10) } }),
    db.session.deleteMany({ where: { userId: user.id } }),
    db.loginAttempt.deleteMany({ where: { key: phone } }),
  ]);
  console.log(`Password for ${user.name} (${phone}) is now: ${temp}`);
  console.log("Ask them to log in and change it (Forgot password works too once SMS is set up).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());

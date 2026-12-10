import { createHash, createHmac, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, pool, settingsTable, usersTable } from "./index";

const hashPassword = (password: string) =>
  createHash("sha256").update(password + "marketpro_salt").digest("hex");

function generateLifetimeKey() {
  const secret = process.env.LICENSE_SECRET || "MKTPRO-2024-LIC-SECRET";
  const prefix = "LFLT";
  const salt = randomBytes(2).toString("hex").toUpperCase();
  const hmac = createHmac("sha256", secret)
    .update(prefix + salt)
    .digest("hex")
    .slice(0, 8)
    .toUpperCase();
  return `${prefix}-${salt}-${hmac.slice(0, 4)}-${hmac.slice(4, 8)}`;
}

const DEMO_USERS = [
  { username: "admin", passwordHash: hashPassword("admin123"), fullName: "Administrator", role: "admin" as const },
  { username: "direktor", passwordHash: hashPassword("director123"), fullName: "Direktor", role: "director" as const },
  { username: "sotuvchi", passwordHash: hashPassword("seller123"), fullName: "Sotuvchi", role: "seller" as const },
  { username: "skladchi", passwordHash: hashPassword("warehouse123"), fullName: "Omborchi", role: "warehouse" as const },
];

async function seed() {
  await db.insert(usersTable).values(DEMO_USERS).onConflictDoNothing({ target: usersTable.username });

  const [existing] = await db.select().from(settingsTable).limit(1);
  if (!existing) {
    await db.insert(settingsTable).values({
      licenseKey: generateLifetimeKey(),
      licenseType: "lifetime",
      licenseStatus: "active",
    });
  } else if (existing.licenseStatus === "inactive") {
    await db
      .update(settingsTable)
      .set({
        licenseKey: generateLifetimeKey(),
        licenseType: "lifetime",
        licenseStatus: "active",
        updatedAt: new Date(),
      })
      .where(eq(settingsTable.id, existing.id));
  }

  console.log("Seed complete: demo users and local license ready.");
  await pool.end();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});

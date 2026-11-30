import { Router } from "express";
import { createHmac, randomBytes } from "crypto";
import { db } from "@workspace/db";
import { settingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

const LICENSE_SECRET = process.env.LICENSE_SECRET || "MKTPRO-2024-LIC-SECRET";
const DEV_SECRET = process.env.DEV_SECRET || "DEV-MKTPRO-2024";

// Key format: PREFIX-SALT-H1H2-H3H4 (each group is 4 uppercase chars)
// PREFIX: LFLT = lifetime | D030 D090 D365 = timed days
// SALT: 4 random hex chars
// H1H2-H3H4: HMAC-SHA256(SECRET, PREFIX+SALT)[0:8].toUpperCase()

function generateKey(type: "lifetime" | "timed", days: number = 0): string {
  const prefix = type === "lifetime" ? "LFLT" : `D${String(days).padStart(3, "0")}`;
  const salt = randomBytes(2).toString("hex").toUpperCase();
  const fullHmac = createHmac("sha256", LICENSE_SECRET)
    .update(prefix + salt)
    .digest("hex")
    .slice(0, 8)
    .toUpperCase();
  return `${prefix}-${salt}-${fullHmac.slice(0, 4)}-${fullHmac.slice(4, 8)}`;
}

function validateKey(key: string): {
  valid: boolean;
  type: "lifetime" | "timed";
  days: number;
  error?: string;
} {
  const parts = key.toUpperCase().trim().split("-");
  if (parts.length !== 4) return { valid: false, type: "lifetime", days: 0, error: "Noto'g'ri format" };
  const [prefix, salt, h1, h2] = parts;
  if (prefix.length !== 4 || salt.length !== 4 || h1.length !== 4 || h2.length !== 4) {
    return { valid: false, type: "lifetime", days: 0, error: "Noto'g'ri format" };
  }
  const expectedHmac = createHmac("sha256", LICENSE_SECRET)
    .update(prefix + salt)
    .digest("hex")
    .slice(0, 8)
    .toUpperCase();
  if (expectedHmac.slice(0, 4) !== h1 || expectedHmac.slice(4, 8) !== h2) {
    return { valid: false, type: "lifetime", days: 0, error: "Kalit noto'g'ri yoki soxta" };
  }
  if (prefix === "LFLT") {
    return { valid: true, type: "lifetime", days: 0 };
  }
  if (/^D\d{3}$/.test(prefix)) {
    const days = parseInt(prefix.slice(1));
    if (days <= 0) return { valid: false, type: "timed", days: 0, error: "Noto'g'ri kun soni" };
    return { valid: true, type: "timed", days };
  }
  return { valid: false, type: "lifetime", days: 0, error: "Noma'lum kalit turi" };
}

async function getOrCreateSettings() {
  const [settings] = await db.select().from(settingsTable);
  if (settings) return settings;
  const [created] = await db.insert(settingsTable).values({}).returning();
  return created;
}

// GET /api/license/generate?devSecret=X&type=lifetime|timed&days=N
router.get("/generate", async (req, res) => {
  try {
    const { devSecret, type, days } = req.query as Record<string, string>;
    if (devSecret !== DEV_SECRET) {
      return res.status(403).json({ error: "Ruxsat yo'q. Developer siri noto'g'ri." });
    }
    if (!type || !["lifetime", "timed"].includes(type)) {
      return res.status(400).json({ error: "type: lifetime yoki timed bo'lishi kerak" });
    }
    if (type === "timed") {
      const d = parseInt(days || "0");
      if (!d || d <= 0) return res.status(400).json({ error: "Muddatli kalit uchun kun soni kiriting (days=30)" });
      const key = generateKey("timed", d);
      return res.json({ key, type: "timed", days: d, description: `${d} kunlik litsenziya` });
    }
    const key = generateKey("lifetime");
    return res.json({ key, type: "lifetime", days: 0, description: "Cheksiz (lifetime) litsenziya" });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server xatosi" });
  }
});

// POST /api/license/activate  body: { key }
router.post("/activate", async (req, res) => {
  try {
    const { key } = req.body as { key?: string };
    if (!key) return res.status(400).json({ error: "Kalit kiritilmadi" });

    const result = validateKey(key);
    if (!result.valid) {
      return res.status(400).json({ error: result.error || "Kalit noto'g'ri" });
    }

    const settings = await getOrCreateSettings();
    const now = new Date();
    let expiry: Date | null = null;
    if (result.type === "timed") {
      expiry = new Date(now.getTime() + result.days * 24 * 60 * 60 * 1000);
    }

    const [updated] = await db
      .update(settingsTable)
      .set({
        licenseKey: key.toUpperCase().trim(),
        licenseType: result.type,
        licenseExpiry: expiry,
        licenseStatus: "active",
        updatedAt: now,
      })
      .where(eq(settingsTable.id, settings.id))
      .returning();

    return res.json({
      success: true,
      licenseStatus: "active",
      licenseType: updated.licenseType,
      licenseExpiry: updated.licenseExpiry,
      message:
        result.type === "lifetime"
          ? "Cheksiz litsenziya muvaffaqiyatli aktivlashtirildi!"
          : `${result.days} kunlik litsenziya aktivlashtirildi. Muddat: ${expiry?.toLocaleDateString("uz-UZ")}`,
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server xatosi" });
  }
});

// GET /api/license/status  — public (needed before login for gate)
router.get("/status", async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    let status = settings.licenseStatus || "inactive";

    if (status === "active" && settings.licenseType === "timed" && settings.licenseExpiry) {
      if (new Date() > new Date(settings.licenseExpiry)) {
        status = "expired";
        await db
          .update(settingsTable)
          .set({ licenseStatus: "expired", updatedAt: new Date() })
          .where(eq(settingsTable.id, settings.id));
      }
    }

    return res.json({
      licenseStatus: status,
      licenseType: settings.licenseType || null,
      licenseExpiry: settings.licenseExpiry || null,
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server xatosi" });
  }
});

export default router;

import { Router } from "express";
import { db } from "@workspace/db";
import { settingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

async function getOrCreateSettings() {
  const [settings] = await db.select().from(settingsTable);
  if (settings) return settings;
  const [created] = await db.insert(settingsTable).values({}).returning();
  return created;
}

router.get("/", async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    // Check license expiry on every settings fetch
    let licenseStatus = settings.licenseStatus || "inactive";
    if (licenseStatus === "active" && settings.licenseType === "timed" && settings.licenseExpiry) {
      if (new Date() > new Date(settings.licenseExpiry)) {
        licenseStatus = "expired";
        await db
          .update(settingsTable)
          .set({ licenseStatus: "expired", updatedAt: new Date() })
          .where(eq(settingsTable.id, settings.id));
      }
    }
    return res.json({
      id: settings.id,
      storeName: settings.storeName,
      storePhone: settings.storePhone,
      storeAddress: settings.storeAddress,
      logoUrl: settings.logoUrl,
      currency: settings.currency,
      lowStockThreshold: settings.lowStockThreshold,
      theme: settings.theme,
      receiptFooter: settings.receiptFooter,
      devName: settings.devName,
      devPhone: settings.devPhone,
      devEmail: settings.devEmail,
      devTelegram: settings.devTelegram,
      devWebsite: settings.devWebsite,
      devDescription: settings.devDescription,
      licenseStatus,
      licenseType: settings.licenseType,
      licenseExpiry: settings.licenseExpiry,
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.put("/", async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    const {
      storeName, storePhone, storeAddress, logoUrl, currency,
      lowStockThreshold, theme, receiptFooter,
      devName, devPhone, devEmail, devTelegram, devWebsite, devDescription,
    } = req.body;
    const [updated] = await db
      .update(settingsTable)
      .set({
        storeName, storePhone, storeAddress, logoUrl, currency,
        lowStockThreshold, theme: theme as any, receiptFooter,
        devName, devPhone, devEmail, devTelegram, devWebsite, devDescription,
        updatedAt: new Date(),
      })
      .where(eq(settingsTable.id, settings.id))
      .returning();
    return res.json({
      id: updated.id,
      storeName: updated.storeName,
      storePhone: updated.storePhone,
      storeAddress: updated.storeAddress,
      logoUrl: updated.logoUrl,
      currency: updated.currency,
      lowStockThreshold: updated.lowStockThreshold,
      theme: updated.theme,
      receiptFooter: updated.receiptFooter,
      devName: updated.devName,
      devPhone: updated.devPhone,
      devEmail: updated.devEmail,
      devTelegram: updated.devTelegram,
      devWebsite: updated.devWebsite,
      devDescription: updated.devDescription,
      licenseStatus: updated.licenseStatus,
      licenseType: updated.licenseType,
      licenseExpiry: updated.licenseExpiry,
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;

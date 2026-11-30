import { pgTable, serial, text, integer, timestamp, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const settingsTable = pgTable("settings", {
  id: serial("id").primaryKey(),
  storeName: text("store_name").notNull().default("MarketPro"),
  storePhone: text("store_phone").notNull().default(""),
  storeAddress: text("store_address").notNull().default(""),
  logoUrl: text("logo_url"),
  currency: text("currency").notNull().default("so'm"),
  lowStockThreshold: integer("low_stock_threshold").notNull().default(5),
  theme: text("theme", { enum: ["light", "dark"] }).notNull().default("light"),
  receiptFooter: text("receipt_footer"),
  devName: text("dev_name"),
  devPhone: text("dev_phone"),
  devEmail: text("dev_email"),
  devTelegram: text("dev_telegram"),
  devWebsite: text("dev_website"),
  devDescription: text("dev_description"),
  licenseKey: text("license_key"),
  licenseType: text("license_type"),
  licenseExpiry: timestamp("license_expiry"),
  licenseStatus: text("license_status").notNull().default("inactive"),
  cashOpeningBalance: numeric("cash_opening_balance", { precision: 14, scale: 2 }).default("0"),
  openingBalanceDone: text("opening_balance_done").default("no"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertSettingsSchema = createInsertSchema(settingsTable).omit({ id: true, updatedAt: true });
export type InsertSettings = z.infer<typeof insertSettingsSchema>;
export type Settings = typeof settingsTable.$inferSelect;

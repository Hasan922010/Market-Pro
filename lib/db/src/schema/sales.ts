import { pgTable, serial, text, numeric, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { customersTable } from "./customers";
import { productsTable } from "./products";

export const salesTable = pgTable("sales", {
  id: serial("id").primaryKey(),
  receiptNumber: text("receipt_number").notNull().unique(),
  sellerId: integer("seller_id").references(() => usersTable.id).notNull(),
  customerId: integer("customer_id").references(() => customersTable.id),
  totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull(),
  discountAmount: numeric("discount_amount", { precision: 12, scale: 2 }).default("0").notNull(),
  paymentType: text("payment_type", { enum: ["naqd", "karta", "click", "qarz", "aralash"] }).notNull(),
  cashAmount: numeric("cash_amount", { precision: 12, scale: 2 }),
  cardAmount: numeric("card_amount", { precision: 12, scale: 2 }),
  clickAmount: numeric("click_amount", { precision: 12, scale: 2 }),
  debtAmount: numeric("debt_amount", { precision: 12, scale: 2 }),
  status: text("status", { enum: ["completed", "cancelled", "returned"] }).notNull().default("completed"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const saleItemsTable = pgTable("sale_items", {
  id: serial("id").primaryKey(),
  saleId: integer("sale_id").references(() => salesTable.id).notNull(),
  productId: integer("product_id").references(() => productsTable.id).notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
  unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
  purchasePrice: numeric("purchase_price", { precision: 12, scale: 2 }).notNull().default("0"),
  discount: numeric("discount", { precision: 12, scale: 2 }).default("0").notNull(),
  total: numeric("total", { precision: 12, scale: 2 }).notNull(),
});

export const insertSaleSchema = createInsertSchema(salesTable).omit({ id: true, createdAt: true });
export const insertSaleItemSchema = createInsertSchema(saleItemsTable).omit({ id: true });
export type InsertSale = z.infer<typeof insertSaleSchema>;
export type InsertSaleItem = z.infer<typeof insertSaleItemSchema>;
export type Sale = typeof salesTable.$inferSelect;
export type SaleItem = typeof saleItemsTable.$inferSelect;

import { pgTable, serial, text, numeric, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { salesTable } from "./sales";
import { productsTable } from "./products";

export const productReturnsTable = pgTable("product_returns", {
  id: serial("id").primaryKey(),
  saleId: integer("sale_id").references(() => salesTable.id).notNull(),
  productId: integer("product_id").references(() => productsTable.id).notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  reason: text("reason").notNull(),
  returnType: text("return_type", { enum: ["refund", "exchange"] }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertProductReturnSchema = createInsertSchema(productReturnsTable).omit({ id: true, createdAt: true });
export type InsertProductReturn = z.infer<typeof insertProductReturnSchema>;
export type ProductReturn = typeof productReturnsTable.$inferSelect;

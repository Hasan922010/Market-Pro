import { pgTable, serial, text, numeric, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { productsTable } from "./products";
import { usersTable } from "./users";

export const stockMovementsTable = pgTable("stock_movements", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").references(() => productsTable.id).notNull(),
  type: text("type", { enum: ["kirim", "chiqim", "savdo", "qaytarish"] }).notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
  previousQuantity: numeric("previous_quantity", { precision: 12, scale: 3 }).notNull().default("0"),
  newQuantity: numeric("new_quantity", { precision: 12, scale: 3 }).notNull().default("0"),
  note: text("note"),
  userId: integer("user_id").references(() => usersTable.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertStockMovementSchema = createInsertSchema(stockMovementsTable).omit({ id: true, createdAt: true });
export type InsertStockMovement = z.infer<typeof insertStockMovementSchema>;
export type StockMovement = typeof stockMovementsTable.$inferSelect;

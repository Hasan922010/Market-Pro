import { pgTable, serial, text, numeric, integer, timestamp, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { suppliersTable } from "./suppliers";
import { productsTable } from "./products";

export const supplierDebtsTable = pgTable("supplier_debts", {
  id: serial("id").primaryKey(),
  supplierId: integer("supplier_id").references(() => suppliersTable.id).notNull(),
  productId: integer("product_id").references(() => productsTable.id),
  totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull(),
  paidAmount: numeric("paid_amount", { precision: 12, scale: 2 }).default("0").notNull(),
  remainingAmount: numeric("remaining_amount", { precision: 12, scale: 2 }).notNull(),
  note: text("note"),
  dueDate: date("due_date"),
  status: text("status", { enum: ["active", "paid", "overdue"] }).notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const supplierDebtPaymentsTable = pgTable("supplier_debt_payments", {
  id: serial("id").primaryKey(),
  supplierDebtId: integer("supplier_debt_id").references(() => supplierDebtsTable.id).notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  paymentMethod: text("payment_method", { enum: ["naqd", "karta", "click"] }).notNull().default("naqd"),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSupplierDebtSchema = createInsertSchema(supplierDebtsTable).omit({ id: true, createdAt: true });
export type InsertSupplierDebt = z.infer<typeof insertSupplierDebtSchema>;
export type SupplierDebt = typeof supplierDebtsTable.$inferSelect;

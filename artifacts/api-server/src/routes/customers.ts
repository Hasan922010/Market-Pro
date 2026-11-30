import { Router } from "express";
import { db } from "@workspace/db";
import { customersTable, salesTable, saleItemsTable, productsTable } from "@workspace/db";
import { eq, ilike } from "drizzle-orm";

const router = Router();

function formatCustomer(c: any) {
  return {
    ...c,
    totalDebt: parseFloat(c.totalDebt || "0"),
    totalPurchases: parseFloat(c.totalPurchases || "0"),
    discountPercent: c.discountPercent ?? 0,
    loyaltyPoints: c.loyaltyPoints ?? 0,
    createdAt: c.createdAt instanceof Date ? c.createdAt.toISOString() : c.createdAt,
  };
}

router.get("/", async (req, res) => {
  try {
    const { search } = req.query;
    const customers = search
      ? await db.select().from(customersTable).where(ilike(customersTable.name, `%${search}%`)).orderBy(customersTable.name)
      : await db.select().from(customersTable).orderBy(customersTable.name);
    return res.json(customers.map(formatCustomer));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { name, phone, address, discountPercent } = req.body;
    if (!name) return res.status(400).json({ error: "Name required" });
    const [customer] = await db.insert(customersTable).values({ name, phone, address, discountPercent: discountPercent ?? 0 }).returning();
    return res.status(201).json(formatCustomer(customer));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [customer] = await db.select().from(customersTable).where(eq(customersTable.id, id));
    if (!customer) return res.status(404).json({ error: "Not found" });
    return res.json(formatCustomer(customer));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, phone, address, discountPercent } = req.body;
    const updateData: any = { name, phone, address };
    if (discountPercent !== undefined) updateData.discountPercent = discountPercent;
    const [updated] = await db.update(customersTable).set(updateData).where(eq(customersTable.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Not found" });
    return res.json(formatCustomer(updated));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [deleted] = await db.delete(customersTable).where(eq(customersTable.id, id)).returning();
    if (!deleted) return res.status(404).json({ error: "Not found" });
    return res.json({ success: true });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.get("/:id/purchase-history", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const sales = await db.select().from(salesTable).where(eq(salesTable.customerId, id)).orderBy(salesTable.createdAt);
    return res.json(sales.map(s => ({
      ...s,
      totalAmount: parseFloat(s.totalAmount),
      discountAmount: parseFloat(s.discountAmount),
      createdAt: s.createdAt.toISOString(),
    })));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;

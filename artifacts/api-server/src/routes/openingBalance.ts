import { Router } from "express";
import { db } from "@workspace/db";
import {
  debtsTable, customersTable,
  supplierDebtsTable, suppliersTable,
  stockMovementsTable, productsTable,
  settingsTable,
} from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const router = Router();

// GET /api/opening-balance/status
router.get("/status", async (req, res) => {
  try {
    const [settings] = await db.select({
      cashOpeningBalance: settingsTable.cashOpeningBalance,
      openingBalanceDone: settingsTable.openingBalanceDone,
    }).from(settingsTable);
    return res.json({
      done: settings?.openingBalanceDone === "yes",
      cashOpeningBalance: parseFloat(settings?.cashOpeningBalance || "0"),
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// POST /api/opening-balance/cash  — set kassa boshlang'ich qoldig'i
router.post("/cash", async (req, res) => {
  try {
    const { amount } = req.body;
    if (amount === undefined || amount === null) return res.status(400).json({ error: "amount required" });

    const [settings] = await db.select().from(settingsTable);
    if (settings) {
      await db.update(settingsTable)
        .set({ cashOpeningBalance: String(amount), updatedAt: new Date() })
        .where(eq(settingsTable.id, settings.id));
    } else {
      await db.insert(settingsTable).values({ cashOpeningBalance: String(amount) });
    }
    return res.json({ ok: true, cashOpeningBalance: parseFloat(String(amount)) });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// POST /api/opening-balance/products — batch stock movements
// body: { items: [{ productId, quantity, purchasePrice?, salePrice? }] }
router.post("/products", async (req, res) => {
  try {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ error: "items required" });

    const results = [];
    for (const item of items) {
      const { productId, quantity, purchasePrice, salePrice } = item;
      if (!productId || !quantity || quantity <= 0) continue;

      const [product] = await db.select().from(productsTable).where(eq(productsTable.id, productId));
      if (!product) continue;

      const prevQty = parseFloat(String(product.quantity)) || 0;
      const newQty = prevQty + parseFloat(String(quantity));

      await db.update(productsTable).set({
        quantity: String(newQty),
        ...(purchasePrice ? { purchasePrice: String(purchasePrice) } : {}),
        ...(salePrice ? { salePrice: String(salePrice) } : {}),
      }).where(eq(productsTable.id, productId));

      const [movement] = await db.insert(stockMovementsTable).values({
        productId,
        type: "kirim",
        quantity: String(quantity),
        previousQuantity: String(prevQty),
        newQuantity: String(newQty),
        note: "Boshlang'ich qoldiq",
      }).returning();

      results.push(movement);
    }

    return res.json({ ok: true, count: results.length });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// POST /api/opening-balance/customers — create customer opening debts
// body: { items: [{ customerId, amount, dueDate? }] }
router.post("/customers", async (req, res) => {
  try {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ error: "items required" });

    const results = [];
    for (const item of items) {
      const { customerId, amount, dueDate } = item;
      if (!customerId || !amount || amount <= 0) continue;

      const [debt] = await db.insert(debtsTable).values({
        customerId,
        totalAmount: String(amount),
        paidAmount: "0",
        remainingAmount: String(amount),
        status: "active",
        dueDate: dueDate || null,
      }).returning();

      results.push(debt);
    }

    return res.json({ ok: true, count: results.length });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// POST /api/opening-balance/suppliers — create supplier opening debts
// body: { items: [{ supplierId, amount, dueDate? }] }
router.post("/suppliers", async (req, res) => {
  try {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ error: "items required" });

    const results = [];
    for (const item of items) {
      const { supplierId, amount, dueDate } = item;
      if (!supplierId || !amount || amount <= 0) continue;

      const [debt] = await db.insert(supplierDebtsTable).values({
        supplierId,
        totalAmount: String(amount),
        paidAmount: "0",
        remainingAmount: String(amount),
        status: "active",
        note: "Boshlang'ich qoldiq",
        dueDate: dueDate || null,
      }).returning();

      results.push(debt);
    }

    return res.json({ ok: true, count: results.length });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// POST /api/opening-balance/complete — mark as done
router.post("/complete", async (req, res) => {
  try {
    const [settings] = await db.select().from(settingsTable);
    if (settings) {
      await db.update(settingsTable)
        .set({ openingBalanceDone: "yes", updatedAt: new Date() })
        .where(eq(settingsTable.id, settings.id));
    }
    return res.json({ ok: true });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;

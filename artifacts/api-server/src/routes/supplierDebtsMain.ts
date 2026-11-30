import { Router } from "express";
import { db } from "@workspace/db";
import { supplierDebtsTable, supplierDebtPaymentsTable, suppliersTable, productsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const router = Router();

function formatDebt(d: any) {
  return {
    ...d,
    totalAmount: parseFloat(d.totalAmount || "0"),
    paidAmount: parseFloat(d.paidAmount || "0"),
    remainingAmount: parseFloat(d.remainingAmount || "0"),
    createdAt: d.createdAt instanceof Date ? d.createdAt.toISOString() : d.createdAt,
    dueDate: d.dueDate || null,
  };
}

router.post("/", async (req, res) => {
  try {
    const { supplierId, productId, totalAmount, note, dueDate } = req.body;
    if (!supplierId || !totalAmount) return res.status(400).json({ error: "supplierId and totalAmount required" });

    const [debt] = await db.insert(supplierDebtsTable).values({
      supplierId,
      productId: productId || null,
      totalAmount: String(totalAmount),
      paidAmount: "0",
      remainingAmount: String(totalAmount),
      note,
      dueDate: dueDate || null,
      status: "active",
    }).returning();

    await db.update(suppliersTable)
      .set({ balance: sql`${suppliersTable.balance}::numeric + ${totalAmount}` })
      .where(eq(suppliersTable.id, supplierId));

    const [withJoin] = await db
      .select({
        id: supplierDebtsTable.id,
        supplierId: supplierDebtsTable.supplierId,
        supplierName: suppliersTable.name,
        productId: supplierDebtsTable.productId,
        productName: productsTable.name,
        totalAmount: supplierDebtsTable.totalAmount,
        paidAmount: supplierDebtsTable.paidAmount,
        remainingAmount: supplierDebtsTable.remainingAmount,
        note: supplierDebtsTable.note,
        dueDate: supplierDebtsTable.dueDate,
        status: supplierDebtsTable.status,
        createdAt: supplierDebtsTable.createdAt,
      })
      .from(supplierDebtsTable)
      .leftJoin(suppliersTable, eq(supplierDebtsTable.supplierId, suppliersTable.id))
      .leftJoin(productsTable, eq(supplierDebtsTable.productId, productsTable.id))
      .where(eq(supplierDebtsTable.id, debt.id));

    return res.status(201).json(formatDebt(withJoin));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.post("/:id/pay", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { amount, paymentMethod, note } = req.body;
    if (!amount || !paymentMethod) return res.status(400).json({ error: "amount and paymentMethod required" });

    const [debt] = await db.select().from(supplierDebtsTable).where(eq(supplierDebtsTable.id, id));
    if (!debt) return res.status(404).json({ error: "Debt not found" });

    const remaining = parseFloat(debt.remainingAmount) - parseFloat(String(amount));
    const paid = parseFloat(debt.paidAmount) + parseFloat(String(amount));
    const status = remaining <= 0 ? "paid" : "active";

    await db.insert(supplierDebtPaymentsTable).values({
      supplierDebtId: id,
      amount: String(amount),
      paymentMethod,
      note,
    });

    const [updated] = await db.update(supplierDebtsTable)
      .set({
        paidAmount: String(paid),
        remainingAmount: String(Math.max(0, remaining)),
        status,
      })
      .where(eq(supplierDebtsTable.id, id))
      .returning();

    await db.update(suppliersTable)
      .set({ balance: sql`${suppliersTable.balance}::numeric - ${amount}` })
      .where(eq(suppliersTable.id, debt.supplierId));

    const [withJoin] = await db
      .select({
        id: supplierDebtsTable.id,
        supplierId: supplierDebtsTable.supplierId,
        supplierName: suppliersTable.name,
        productId: supplierDebtsTable.productId,
        productName: productsTable.name,
        totalAmount: supplierDebtsTable.totalAmount,
        paidAmount: supplierDebtsTable.paidAmount,
        remainingAmount: supplierDebtsTable.remainingAmount,
        note: supplierDebtsTable.note,
        dueDate: supplierDebtsTable.dueDate,
        status: supplierDebtsTable.status,
        createdAt: supplierDebtsTable.createdAt,
      })
      .from(supplierDebtsTable)
      .leftJoin(suppliersTable, eq(supplierDebtsTable.supplierId, suppliersTable.id))
      .leftJoin(productsTable, eq(supplierDebtsTable.productId, productsTable.id))
      .where(eq(supplierDebtsTable.id, id));

    return res.json(formatDebt(withJoin));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;

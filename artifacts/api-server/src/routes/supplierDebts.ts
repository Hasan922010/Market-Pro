import { Router } from "express";
import { db } from "@workspace/db";
import { supplierDebtsTable, supplierDebtPaymentsTable, suppliersTable, productsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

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

router.get("/:id/debts", async (req, res) => {
  try {
    const supplierId = parseInt(req.params.id);
    const debts = await db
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
      .where(eq(supplierDebtsTable.supplierId, supplierId))
      .orderBy(supplierDebtsTable.createdAt);
    return res.json(debts.map(formatDebt));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;

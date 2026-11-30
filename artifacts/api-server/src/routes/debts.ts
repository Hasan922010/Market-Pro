import { Router } from "express";
import { db } from "@workspace/db";
import { debtsTable, debtPaymentsTable, customersTable, salesTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";

const router = Router();

function formatDebt(d: any) {
  return {
    ...d,
    totalAmount: parseFloat(d.totalAmount || "0"),
    paidAmount: parseFloat(d.paidAmount || "0"),
    remainingAmount: parseFloat(d.remainingAmount || "0"),
    createdAt: d.createdAt instanceof Date ? d.createdAt.toISOString() : d.createdAt,
  };
}

router.get("/", async (req, res) => {
  try {
    const { customerId, overdue, dateFrom, dateTo } = req.query;
    const conditions = [];
    if (customerId) conditions.push(eq(debtsTable.customerId, parseInt(customerId as string)));
    if (overdue === "true") {
      conditions.push(sql`${debtsTable.dueDate} < NOW() AND ${debtsTable.status} = 'active'`);
    }
    if (dateFrom) conditions.push(sql`${debtsTable.createdAt} >= ${dateFrom}::date`);
    if (dateTo) conditions.push(sql`${debtsTable.createdAt} < (${dateTo}::date + interval '1 day')`);

    const debts = await db
      .select({
        id: debtsTable.id,
        customerId: debtsTable.customerId,
        customerName: customersTable.name,
        saleId: debtsTable.saleId,
        receiptNumber: salesTable.receiptNumber,
        totalAmount: debtsTable.totalAmount,
        paidAmount: debtsTable.paidAmount,
        remainingAmount: debtsTable.remainingAmount,
        dueDate: debtsTable.dueDate,
        status: debtsTable.status,
        createdAt: debtsTable.createdAt,
      })
      .from(debtsTable)
      .leftJoin(customersTable, eq(debtsTable.customerId, customersTable.id))
      .leftJoin(salesTable, eq(debtsTable.saleId, salesTable.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(sql`${debtsTable.createdAt} desc`);

    return res.json(debts.map(formatDebt));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.post("/:id/pay", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { amount, paymentMethod, note } = req.body;
    if (!amount || !paymentMethod) return res.status(400).json({ error: "Amount and paymentMethod required" });

    const [debt] = await db.select().from(debtsTable).where(eq(debtsTable.id, id));
    if (!debt) return res.status(404).json({ error: "Not found" });

    const payAmt = parseFloat(String(amount));
    const newPaid = parseFloat(debt.paidAmount) + payAmt;
    const newRemaining = parseFloat(debt.remainingAmount) - payAmt;
    const newStatus = newRemaining <= 0 ? "paid" : "active";

    await db.insert(debtPaymentsTable).values({
      debtId: id,
      amount: String(payAmt),
      paymentMethod,
      note,
    });

    const [updated] = await db
      .update(debtsTable)
      .set({ paidAmount: String(newPaid), remainingAmount: String(Math.max(0, newRemaining)), status: newStatus as any })
      .where(eq(debtsTable.id, id))
      .returning();

    // Update customer total debt
    await db.execute(
      sql`UPDATE customers SET total_debt = GREATEST(0, total_debt - ${payAmt}) WHERE id = ${debt.customerId}`
    );

    const [customer] = await db.select().from(customersTable).where(eq(customersTable.id, debt.customerId));
    const [sale] = debt.saleId
      ? await db.select().from(salesTable).where(eq(salesTable.id, debt.saleId))
      : [];

    return res.json(formatDebt({ ...updated, customerName: customer?.name, receiptNumber: sale?.receiptNumber }));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;

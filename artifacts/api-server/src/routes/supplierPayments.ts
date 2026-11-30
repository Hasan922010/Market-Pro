import { Router } from "express";
import { db } from "@workspace/db";
import {
  supplierPaymentsTable,
  supplierDebtsTable,
  supplierDebtPaymentsTable,
  productsTable,
  suppliersTable,
} from "@workspace/db";
import { eq, sql, desc } from "drizzle-orm";

const router = Router({ mergeParams: true });

function fmt(n: any) { return parseFloat(n || "0"); }
function fmtDate(d: any) { return d instanceof Date ? d.toISOString() : d; }

// GET /suppliers/:id/payments — combined payment history + summary
router.get("/", async (req, res) => {
  try {
    const supplierId = parseInt((req.params as any).id);
    if (!supplierId) return res.status(400).json({ error: "supplierId required" });

    // Direct payments recorded manually
    const directPayments = await db
      .select()
      .from(supplierPaymentsTable)
      .where(eq(supplierPaymentsTable.supplierId, supplierId))
      .orderBy(desc(supplierPaymentsTable.createdAt));

    // Debt payments (payments against supplier debts)
    const debtPayments = await db
      .select({
        id: supplierDebtPaymentsTable.id,
        amount: supplierDebtPaymentsTable.amount,
        paymentMethod: supplierDebtPaymentsTable.paymentMethod,
        note: supplierDebtPaymentsTable.note,
        createdAt: supplierDebtPaymentsTable.createdAt,
        productName: productsTable.name,
      })
      .from(supplierDebtPaymentsTable)
      .innerJoin(supplierDebtsTable, eq(supplierDebtPaymentsTable.supplierDebtId, supplierDebtsTable.id))
      .leftJoin(productsTable, eq(supplierDebtsTable.productId, productsTable.id))
      .where(eq(supplierDebtsTable.supplierId, supplierId))
      .orderBy(desc(supplierDebtPaymentsTable.createdAt));

    // Total goods received value from this supplier (kirim movements via raw SQL)
    const receiveRows = await db.execute(
      sql`SELECT COALESCE(SUM(sm.quantity::numeric * p.purchase_price::numeric), 0) as total_received,
                 COUNT(*) as shipments_count
          FROM stock_movements sm
          JOIN products p ON sm.product_id = p.id
          WHERE sm.type = 'kirim' AND p.supplier_id = ${supplierId}`
    );
    const receiveRow = receiveRows.rows?.[0] as any;

    const totalDirectPaid = directPayments.reduce((s, p) => s + fmt(p.amount), 0);
    const totalDebtPaid = debtPayments.reduce((s, p) => s + fmt(p.amount), 0);

    const allPayments = [
      ...directPayments.map(p => ({
        id: `d-${p.id}`,
        type: "to'lov",
        amount: fmt(p.amount),
        paymentMethod: p.paymentMethod,
        note: p.note || null,
        productName: null as string | null,
        createdAt: fmtDate(p.createdAt),
      })),
      ...debtPayments.map(p => ({
        id: `dp-${p.id}`,
        type: "qarz to'lovi",
        amount: fmt(p.amount),
        paymentMethod: p.paymentMethod,
        note: p.note || null,
        productName: p.productName || null,
        createdAt: fmtDate(p.createdAt),
      })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return res.json({
      payments: allPayments,
      summary: {
        totalReceived: fmt(receiveRow?.total_received),
        shipmentsCount: parseInt(receiveRow?.shipments_count || "0"),
        totalDirectPaid,
        totalDebtPaid,
        totalPaid: totalDirectPaid + totalDebtPaid,
      },
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// POST /suppliers/:id/payments — record a direct payment
router.post("/", async (req, res) => {
  try {
    const supplierId = parseInt((req.params as any).id);
    if (!supplierId) return res.status(400).json({ error: "supplierId required" });
    const { amount, paymentMethod, note } = req.body;
    if (!amount || Number(amount) <= 0) return res.status(400).json({ error: "amount required" });

    const [payment] = await db
      .insert(supplierPaymentsTable)
      .values({
        supplierId,
        amount: String(amount),
        paymentMethod: (paymentMethod || "naqd") as any,
        note: note || null,
      })
      .returning();

    // Decrease supplier balance
    await db
      .update(suppliersTable)
      .set({ balance: sql`GREATEST(0, ${suppliersTable.balance}::numeric - ${amount})` })
      .where(eq(suppliersTable.id, supplierId));

    return res.status(201).json({
      ...payment,
      amount: fmt(payment.amount),
      createdAt: fmtDate(payment.createdAt),
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;

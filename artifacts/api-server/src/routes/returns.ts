import { Router } from "express";
import { db } from "@workspace/db";
import { productReturnsTable, salesTable, productsTable, stockMovementsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const returns = await db
      .select({
        id: productReturnsTable.id,
        saleId: productReturnsTable.saleId,
        receiptNumber: salesTable.receiptNumber,
        productId: productReturnsTable.productId,
        productName: productsTable.name,
        quantity: productReturnsTable.quantity,
        amount: productReturnsTable.amount,
        reason: productReturnsTable.reason,
        returnType: productReturnsTable.returnType,
        createdAt: productReturnsTable.createdAt,
      })
      .from(productReturnsTable)
      .leftJoin(salesTable, eq(productReturnsTable.saleId, salesTable.id))
      .leftJoin(productsTable, eq(productReturnsTable.productId, productsTable.id))
      .orderBy(sql`${productReturnsTable.createdAt} desc`);

    return res.json(returns.map(r => ({
      ...r,
      quantity: parseFloat(r.quantity),
      amount: parseFloat(r.amount),
      createdAt: r.createdAt.toISOString(),
    })));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    const userId = (req.session as any).userId || 1;
    const { saleId, productId, quantity, reason, returnType } = req.body;
    if (!saleId || !productId || !quantity || !reason || !returnType) {
      return res.status(400).json({ error: "All fields required" });
    }

    const [product] = await db.select().from(productsTable).where(eq(productsTable.id, productId));
    if (!product) return res.status(404).json({ error: "Product not found" });

    const qty = parseFloat(String(quantity));
    const amount = parseFloat(product.salePrice) * qty;
    const prevQty = parseFloat(product.quantity);
    const newQty = prevQty + qty;

    const [ret] = await db.insert(productReturnsTable).values({
      saleId,
      productId,
      quantity: String(qty),
      amount: String(amount),
      reason,
      returnType,
    }).returning();

    // Restore stock
    await db.update(productsTable).set({ quantity: String(newQty) }).where(eq(productsTable.id, productId));
    await db.insert(stockMovementsTable).values({
      productId,
      type: "qaytarish",
      quantity: String(qty),
      previousQuantity: String(prevQty),
      newQuantity: String(newQty),
      note: `Qaytarish: ${reason}`,
      userId,
    });

    const [sale] = await db.select().from(salesTable).where(eq(salesTable.id, saleId));
    return res.status(201).json({
      ...ret,
      receiptNumber: sale?.receiptNumber,
      productName: product.name,
      quantity: parseFloat(ret.quantity),
      amount: parseFloat(ret.amount),
      createdAt: ret.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;

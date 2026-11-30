import { Router } from "express";
import { db } from "@workspace/db";
import { receiptsTable, salesTable, saleItemsTable, productsTable, usersTable, customersTable, settingsTable } from "@workspace/db";
import { eq, gte, lte, and, sql } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const { dateFrom, dateTo, paymentType } = req.query;
    const conditions = [];
    if (dateFrom) conditions.push(gte(receiptsTable.createdAt, new Date(dateFrom as string)));
    if (dateTo) conditions.push(lte(receiptsTable.createdAt, new Date(dateTo as string + "T23:59:59")));
    if (paymentType) conditions.push(eq(receiptsTable.paymentType, paymentType as string));

    const receipts = conditions.length > 0
      ? await db.select().from(receiptsTable).where(and(...conditions)).orderBy(sql`${receiptsTable.createdAt} desc`)
      : await db.select().from(receiptsTable).orderBy(sql`${receiptsTable.createdAt} desc`);

    return res.json(receipts.map(r => ({
      ...r,
      totalAmount: parseFloat(r.totalAmount),
      createdAt: r.createdAt.toISOString(),
    })));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [receipt] = await db.select().from(receiptsTable).where(eq(receiptsTable.id, id));
    if (!receipt) return res.status(404).json({ error: "Not found" });

    const [sale] = await db
      .select({
        id: salesTable.id,
        sellerName: usersTable.fullName,
        customerName: customersTable.name,
        totalAmount: salesTable.totalAmount,
        discountAmount: salesTable.discountAmount,
        paymentType: salesTable.paymentType,
        cashAmount: salesTable.cashAmount,
        cardAmount: salesTable.cardAmount,
        clickAmount: salesTable.clickAmount,
      })
      .from(salesTable)
      .leftJoin(usersTable, eq(salesTable.sellerId, usersTable.id))
      .leftJoin(customersTable, eq(salesTable.customerId, customersTable.id))
      .where(eq(salesTable.id, receipt.saleId));

    const items = await db
      .select({
        productId: saleItemsTable.productId,
        productName: productsTable.name,
        quantity: saleItemsTable.quantity,
        unitPrice: saleItemsTable.unitPrice,
        discount: saleItemsTable.discount,
        total: saleItemsTable.total,
      })
      .from(saleItemsTable)
      .leftJoin(productsTable, eq(saleItemsTable.productId, productsTable.id))
      .where(eq(saleItemsTable.saleId, receipt.saleId));

    const settings = await db.select().from(settingsTable).limit(1);
    const storeSettings = settings[0];

    return res.json({
      id: receipt.id,
      receiptNumber: receipt.receiptNumber,
      saleId: receipt.saleId,
      sellerName: sale?.sellerName || "",
      customerName: sale?.customerName || null,
      items: items.map(i => ({
        ...i,
        quantity: parseFloat(i.quantity),
        unitPrice: parseFloat(i.unitPrice),
        discount: parseFloat(i.discount),
        total: parseFloat(i.total),
      })),
      totalAmount: parseFloat(receipt.totalAmount),
      discountAmount: parseFloat(sale?.discountAmount || "0"),
      paymentType: receipt.paymentType,
      cashAmount: sale?.cashAmount ? parseFloat(sale.cashAmount) : null,
      cardAmount: sale?.cardAmount ? parseFloat(sale.cardAmount) : null,
      clickAmount: sale?.clickAmount ? parseFloat(sale.clickAmount) : null,
      createdAt: receipt.createdAt.toISOString(),
      storeName: storeSettings?.storeName || "MarketPro",
      storePhone: storeSettings?.storePhone || "",
      storeAddress: storeSettings?.storeAddress || "",
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;

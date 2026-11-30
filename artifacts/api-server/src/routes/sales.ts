import { Router } from "express";
import { db } from "@workspace/db";
import {
  salesTable, saleItemsTable, productsTable, customersTable,
  usersTable, stockMovementsTable, receiptsTable, debtsTable
} from "@workspace/db";
import { eq, sql, and, gte, lte } from "drizzle-orm";

const router = Router();

function formatSale(s: any) {
  return {
    ...s,
    totalAmount: parseFloat(s.totalAmount || "0"),
    discountAmount: parseFloat(s.discountAmount || "0"),
    cashAmount: s.cashAmount ? parseFloat(s.cashAmount) : null,
    cardAmount: s.cardAmount ? parseFloat(s.cardAmount) : null,
    clickAmount: s.clickAmount ? parseFloat(s.clickAmount) : null,
    debtAmount: s.debtAmount ? parseFloat(s.debtAmount) : null,
    createdAt: s.createdAt instanceof Date ? s.createdAt.toISOString() : s.createdAt,
  };
}

router.get("/", async (req, res) => {
  try {
    const { dateFrom, dateTo, sellerId, paymentType } = req.query;
    const conditions = [];
    if (dateFrom) conditions.push(gte(salesTable.createdAt, new Date(dateFrom as string)));
    if (dateTo) conditions.push(lte(salesTable.createdAt, new Date(dateTo as string + "T23:59:59")));
    if (sellerId) conditions.push(eq(salesTable.sellerId, parseInt(sellerId as string)));
    if (paymentType) conditions.push(eq(salesTable.paymentType, paymentType as any));

    const sales = await db
      .select({
        id: salesTable.id,
        receiptNumber: salesTable.receiptNumber,
        sellerId: salesTable.sellerId,
        sellerName: usersTable.fullName,
        customerId: salesTable.customerId,
        customerName: customersTable.name,
        totalAmount: salesTable.totalAmount,
        discountAmount: salesTable.discountAmount,
        paymentType: salesTable.paymentType,
        cashAmount: salesTable.cashAmount,
        cardAmount: salesTable.cardAmount,
        clickAmount: salesTable.clickAmount,
        debtAmount: salesTable.debtAmount,
        status: salesTable.status,
        createdAt: salesTable.createdAt,
      })
      .from(salesTable)
      .leftJoin(usersTable, eq(salesTable.sellerId, usersTable.id))
      .leftJoin(customersTable, eq(salesTable.customerId, customersTable.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(sql`${salesTable.createdAt} desc`);

    return res.json(sales.map(formatSale));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [sale] = await db
      .select({
        id: salesTable.id,
        receiptNumber: salesTable.receiptNumber,
        sellerId: salesTable.sellerId,
        sellerName: usersTable.fullName,
        customerId: salesTable.customerId,
        customerName: customersTable.name,
        totalAmount: salesTable.totalAmount,
        discountAmount: salesTable.discountAmount,
        paymentType: salesTable.paymentType,
        cashAmount: salesTable.cashAmount,
        cardAmount: salesTable.cardAmount,
        clickAmount: salesTable.clickAmount,
        debtAmount: salesTable.debtAmount,
        status: salesTable.status,
        createdAt: salesTable.createdAt,
      })
      .from(salesTable)
      .leftJoin(usersTable, eq(salesTable.sellerId, usersTable.id))
      .leftJoin(customersTable, eq(salesTable.customerId, customersTable.id))
      .where(eq(salesTable.id, id));

    if (!sale) return res.status(404).json({ error: "Not found" });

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
      .where(eq(saleItemsTable.saleId, id));

    return res.json({
      ...formatSale(sale),
      items: items.map(i => ({
        ...i,
        quantity: parseFloat(i.quantity),
        unitPrice: parseFloat(i.unitPrice),
        discount: parseFloat(i.discount),
        total: parseFloat(i.total),
      })),
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    const userId = (req.session as any).userId || 1;
    const { customerId, items, paymentType, discountAmount, cashAmount, cardAmount, clickAmount, debtAmount, debtDueDate } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ error: "Items required" });
    }

    // Calculate total
    let total = 0;
    for (const item of items) {
      const qty = parseFloat(item.quantity);
      const price = parseFloat(item.unitPrice);
      const disc = parseFloat(item.discount || "0");
      total += qty * price - disc;
    }
    const finalTotal = total - parseFloat(discountAmount || "0");

    // Generate receipt number
    const countResult = await db.select({ count: sql<number>`count(*)` }).from(salesTable);
    const count = parseInt(String(countResult[0]?.count || "0")) + 1;
    const receiptNumber = `CHK-${String(count).padStart(6, "0")}`;

    // Create sale
    const [sale] = await db.insert(salesTable).values({
      receiptNumber,
      sellerId: userId,
      customerId: customerId || null,
      totalAmount: String(finalTotal),
      discountAmount: String(discountAmount || 0),
      paymentType,
      cashAmount: cashAmount ? String(cashAmount) : null,
      cardAmount: cardAmount ? String(cardAmount) : null,
      clickAmount: clickAmount ? String(clickAmount) : null,
      debtAmount: debtAmount ? String(debtAmount) : null,
    }).returning();

    // Create sale items and update stock
    for (const item of items) {
      const qty = parseFloat(item.quantity);
      const price = parseFloat(item.unitPrice);
      const disc = parseFloat(item.discount || "0");
      const itemTotal = qty * price - disc;

      // Get product purchase price
      const [product] = await db.select().from(productsTable).where(eq(productsTable.id, item.productId));
      const purchasePrice = product ? parseFloat(product.purchasePrice) : 0;

      await db.insert(saleItemsTable).values({
        saleId: sale.id,
        productId: item.productId,
        quantity: String(qty),
        unitPrice: String(price),
        purchasePrice: String(purchasePrice),
        discount: String(disc),
        total: String(itemTotal),
      });

      // Update product stock
      const prevQty = parseFloat(product?.quantity || "0");
      const newQty = Math.max(0, prevQty - qty);
      await db.update(productsTable).set({ quantity: String(newQty) }).where(eq(productsTable.id, item.productId));

      // Log stock movement
      await db.insert(stockMovementsTable).values({
        productId: item.productId,
        type: "savdo",
        quantity: String(qty),
        previousQuantity: String(prevQty),
        newQuantity: String(newQty),
        note: `Savdo: ${receiptNumber}`,
        userId,
      });
    }

    // Create debt if payment type is debt
    if (paymentType === "qarz" || (paymentType === "aralash" && debtAmount && parseFloat(debtAmount) > 0)) {
      const debtAmt = parseFloat(debtAmount || String(finalTotal));
      await db.insert(debtsTable).values({
        customerId: customerId,
        saleId: sale.id,
        totalAmount: String(debtAmt),
        paidAmount: "0",
        remainingAmount: String(debtAmt),
        dueDate: debtDueDate || null,
      });
      // Update customer total debt
      if (customerId) {
        await db.execute(
          sql`UPDATE customers SET total_debt = total_debt + ${debtAmt} WHERE id = ${customerId}`
        );
      }
    }

    // Update customer total purchases
    if (customerId) {
      await db.execute(
        sql`UPDATE customers SET total_purchases = total_purchases + ${finalTotal} WHERE id = ${customerId}`
      );
    }

    // Create receipt
    const [receipt] = await db.insert(receiptsTable).values({
      receiptNumber,
      saleId: sale.id,
      totalAmount: String(finalTotal),
      paymentType,
    }).returning();

    // Fetch full sale details
    const saleItems = await db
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
      .where(eq(saleItemsTable.saleId, sale.id));

    return res.status(201).json({
      ...formatSale(sale),
      items: saleItems.map(i => ({
        ...i,
        quantity: parseFloat(i.quantity),
        unitPrice: parseFloat(i.unitPrice),
        discount: parseFloat(i.discount),
        total: parseFloat(i.total),
      })),
      receipt: {
        ...receipt,
        totalAmount: parseFloat(receipt.totalAmount),
        createdAt: receipt.createdAt.toISOString(),
      },
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;

import { Router } from "express";
import { db } from "@workspace/db";
import { stockMovementsTable, productsTable, usersTable, categoriesTable, suppliersTable, supplierDebtsTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";

const router = Router();

function formatMovement(m: any) {
  return {
    ...m,
    quantity: parseFloat(m.quantity || "0"),
    previousQuantity: parseFloat(m.previousQuantity || "0"),
    newQuantity: parseFloat(m.newQuantity || "0"),
    createdAt: m.createdAt instanceof Date ? m.createdAt.toISOString() : m.createdAt,
  };
}

function formatProduct(p: any) {
  return {
    ...p,
    purchasePrice: parseFloat(p.purchasePrice || "0"),
    salePrice: parseFloat(p.salePrice || "0"),
    profit: parseFloat(p.profit || "0"),
    quantity: parseFloat(p.quantity || "0"),
    lowStockThreshold: parseFloat(p.lowStockThreshold || "5"),
    createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : p.createdAt,
  };
}

router.get("/movements", async (req, res) => {
  try {
    const { productId, type, dateFrom, dateTo } = req.query;
    const conditions = [];
    if (productId) conditions.push(eq(stockMovementsTable.productId, parseInt(productId as string)));
    if (type) conditions.push(eq(stockMovementsTable.type, type as any));
    if (dateFrom) conditions.push(sql`${stockMovementsTable.createdAt} >= ${dateFrom}::date`);
    if (dateTo) conditions.push(sql`${stockMovementsTable.createdAt} < (${dateTo}::date + interval '1 day')`);

    const movements = await db
      .select({
        id: stockMovementsTable.id,
        productId: stockMovementsTable.productId,
        productName: productsTable.name,
        type: stockMovementsTable.type,
        quantity: stockMovementsTable.quantity,
        previousQuantity: stockMovementsTable.previousQuantity,
        newQuantity: stockMovementsTable.newQuantity,
        note: stockMovementsTable.note,
        userId: stockMovementsTable.userId,
        userName: usersTable.fullName,
        createdAt: stockMovementsTable.createdAt,
      })
      .from(stockMovementsTable)
      .leftJoin(productsTable, eq(stockMovementsTable.productId, productsTable.id))
      .leftJoin(usersTable, eq(stockMovementsTable.userId, usersTable.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(sql`${stockMovementsTable.createdAt} desc`)
      .limit(2000);

    return res.json(movements.map(formatMovement));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.post("/movements", async (req, res) => {
  try {
    const userId = (req.session as any).userId || 1;
    const { productId, type, quantity, supplierId, note, purchasePrice, salePrice, isDebt, dueDate, expiryDate } = req.body;
    if (!productId || !quantity) return res.status(400).json({ error: "productId and quantity required" });

    const movementType: "kirim" | "chiqim" = type === "chiqim" ? "chiqim" : "kirim";

    const [product] = await db.select().from(productsTable).where(eq(productsTable.id, productId));
    if (!product) return res.status(404).json({ error: "Product not found" });

    const prevQty = parseFloat(product.quantity);
    const changeQty = parseFloat(String(quantity));

    let newQty: number;
    if (movementType === "chiqim") {
      newQty = Math.max(0, prevQty - changeQty);
    } else {
      newQty = prevQty + changeQty;
    }

    const productUpdates: any = { quantity: String(newQty) };
    if (movementType === "kirim") {
      if (purchasePrice) productUpdates.purchasePrice = String(purchasePrice);
      if (salePrice) productUpdates.salePrice = String(salePrice);
      if (expiryDate) productUpdates.expiryDate = expiryDate;
    }
    await db.update(productsTable).set(productUpdates).where(eq(productsTable.id, productId));

    const [movement] = await db.insert(stockMovementsTable).values({
      productId,
      type: movementType,
      quantity: String(changeQty),
      previousQuantity: String(prevQty),
      newQuantity: String(newQty),
      note,
      userId,
    }).returning();

    if (movementType === "kirim" && isDebt && supplierId && purchasePrice) {
      const debtAmount = parseFloat(String(purchasePrice)) * changeQty;
      await db.insert(supplierDebtsTable).values({
        supplierId,
        productId,
        totalAmount: String(debtAmount),
        paidAmount: "0",
        remainingAmount: String(debtAmount),
        note: note || `${product.name} — ${changeQty} ${product.unit} kirim`,
        dueDate: dueDate || null,
        status: "active",
      });
      await db.update(suppliersTable)
        .set({ balance: sql`${suppliersTable.balance}::numeric + ${debtAmount}` })
        .where(eq(suppliersTable.id, supplierId));
    }

    return res.status(201).json(formatMovement({ ...movement, productName: product.name }));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.get("/low-stock", async (req, res) => {
  try {
    const products = await db
      .select({
        id: productsTable.id,
        name: productsTable.name,
        barcode: productsTable.barcode,
        categoryId: productsTable.categoryId,
        categoryName: categoriesTable.name,
        supplierId: productsTable.supplierId,
        supplierName: suppliersTable.name,
        purchasePrice: productsTable.purchasePrice,
        salePrice: productsTable.salePrice,
        profit: sql<number>`(${productsTable.salePrice}::numeric - ${productsTable.purchasePrice}::numeric)`.as("profit"),
        quantity: productsTable.quantity,
        unit: productsTable.unit,
        lowStockThreshold: productsTable.lowStockThreshold,
        expiryDate: productsTable.expiryDate,
        imageUrl: productsTable.imageUrl,
        isActive: productsTable.isActive,
        createdAt: productsTable.createdAt,
      })
      .from(productsTable)
      .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
      .leftJoin(suppliersTable, eq(productsTable.supplierId, suppliersTable.id))
      .where(sql`${productsTable.quantity}::numeric <= ${productsTable.lowStockThreshold}::numeric AND ${productsTable.isActive} = true`);

    return res.json(products.map(formatProduct));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.get("/expiring", async (req, res) => {
  try {
    const days = parseInt(req.query.days as string || "30");
    const products = await db
      .select({
        id: productsTable.id,
        name: productsTable.name,
        barcode: productsTable.barcode,
        categoryId: productsTable.categoryId,
        categoryName: categoriesTable.name,
        supplierId: productsTable.supplierId,
        supplierName: suppliersTable.name,
        purchasePrice: productsTable.purchasePrice,
        salePrice: productsTable.salePrice,
        profit: sql<number>`(${productsTable.salePrice}::numeric - ${productsTable.purchasePrice}::numeric)`.as("profit"),
        quantity: productsTable.quantity,
        unit: productsTable.unit,
        lowStockThreshold: productsTable.lowStockThreshold,
        expiryDate: productsTable.expiryDate,
        imageUrl: productsTable.imageUrl,
        isActive: productsTable.isActive,
        createdAt: productsTable.createdAt,
      })
      .from(productsTable)
      .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
      .leftJoin(suppliersTable, eq(productsTable.supplierId, suppliersTable.id))
      .where(sql`expiry_date IS NOT NULL AND expiry_date::date <= NOW() + INTERVAL '${sql.raw(String(days))} days' AND is_active = true`);

    return res.json(products.map(formatProduct));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;

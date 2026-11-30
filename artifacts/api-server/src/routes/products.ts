import { Router } from "express";
import { db } from "@workspace/db";
import { productsTable, categoriesTable, suppliersTable } from "@workspace/db";
import { eq, ilike, sql, and, lte, ne } from "drizzle-orm";

const router = Router();

function buildProductQuery() {
  return db
    .select({
      id: productsTable.id,
      name: productsTable.name,
      barcode: productsTable.barcode,
      categoryId: productsTable.categoryId,
      categoryName: categoriesTable.name,
      supplierId: productsTable.supplierId,
      supplierName: suppliersTable.name,
      purchasePrice: productsTable.purchasePrice,
      wholesalePrice: productsTable.wholesalePrice,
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
    .leftJoin(suppliersTable, eq(productsTable.supplierId, suppliersTable.id));
}

function formatProduct(p: any) {
  return {
    ...p,
    purchasePrice: parseFloat(p.purchasePrice),
    wholesalePrice: parseFloat(p.wholesalePrice || "0"),
    salePrice: parseFloat(p.salePrice),
    profit: parseFloat(p.profit) || 0,
    quantity: parseFloat(p.quantity),
    lowStockThreshold: parseFloat(p.lowStockThreshold),
    createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : p.createdAt,
  };
}

// GET /products
router.get("/", async (req, res) => {
  try {
    const { search, categoryId, lowStock, active } = req.query;
    const conditions = [];
    if (search) conditions.push(ilike(productsTable.name, `%${search}%`));
    if (categoryId) conditions.push(eq(productsTable.categoryId, parseInt(categoryId as string)));
    if (active !== undefined) conditions.push(eq(productsTable.isActive, active === "true"));
    if (lowStock === "true") {
      conditions.push(sql`${productsTable.quantity}::numeric <= ${productsTable.lowStockThreshold}::numeric`);
    }

    const products = conditions.length > 0
      ? await buildProductQuery().where(and(...conditions)).orderBy(productsTable.name)
      : await buildProductQuery().orderBy(productsTable.name);

    return res.json(products.map(formatProduct));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// GET /products/barcode/:barcode (must be before /:id)
router.get("/barcode/:barcode", async (req, res) => {
  try {
    const products = await buildProductQuery()
      .where(eq(productsTable.barcode, req.params.barcode))
      .limit(1);
    if (!products[0]) return res.status(404).json({ error: "Product not found" });
    return res.json(formatProduct(products[0]));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// POST /products
router.post("/", async (req, res) => {
  try {
    const { name, barcode, categoryId, supplierId, purchasePrice, salePrice, wholesalePrice, quantity, unit, lowStockThreshold, expiryDate, imageUrl, isActive } = req.body;

    // Duplicate name check
    const existing = await db.select({ id: productsTable.id })
      .from(productsTable)
      .where(ilike(productsTable.name, name.trim()))
      .limit(1);
    if (existing[0]) {
      return res.status(409).json({ error: `"${name}" nomli tovar allaqachon mavjud` });
    }

    const [product] = await db
      .insert(productsTable)
      .values({
        name: name.trim(), barcode, categoryId, supplierId,
        purchasePrice: String(purchasePrice),
        wholesalePrice: String(wholesalePrice ?? 0),
        salePrice: String(salePrice),
        quantity: String(quantity ?? 0),
        unit: unit ?? "dona",
        lowStockThreshold: String(lowStockThreshold ?? 5),
        expiryDate, imageUrl, isActive: isActive ?? true,
      })
      .returning();

    const products = await buildProductQuery().where(eq(productsTable.id, product.id)).limit(1);
    return res.status(201).json(formatProduct(products[0]));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// GET /products/:id
router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const products = await buildProductQuery().where(eq(productsTable.id, id)).limit(1);
    if (!products[0]) return res.status(404).json({ error: "Not found" });
    return res.json(formatProduct(products[0]));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// PUT /products/:id
router.put("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    // Duplicate name check (exclude current product)
    if (req.body.name) {
      const existing = await db.select({ id: productsTable.id })
        .from(productsTable)
        .where(and(ilike(productsTable.name, req.body.name.trim()), ne(productsTable.id, id)))
        .limit(1);
      if (existing[0]) {
        return res.status(409).json({ error: `"${req.body.name}" nomli tovar allaqachon mavjud` });
      }
    }

    const updates: any = {};
    const fields = ["name", "barcode", "categoryId", "supplierId", "purchasePrice", "wholesalePrice", "salePrice", "quantity", "unit", "lowStockThreshold", "expiryDate", "imageUrl", "isActive"];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        if (["purchasePrice", "wholesalePrice", "salePrice", "quantity", "lowStockThreshold"].includes(f)) {
          updates[f] = String(req.body[f]);
        } else if (f === "name") {
          updates[f] = req.body[f].trim();
        } else {
          updates[f] = req.body[f];
        }
      }
    }
    await db.update(productsTable).set(updates).where(eq(productsTable.id, id));
    const products = await buildProductQuery().where(eq(productsTable.id, id)).limit(1);
    if (!products[0]) return res.status(404).json({ error: "Not found" });
    return res.json(formatProduct(products[0]));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// DELETE /products/:id
router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(productsTable).where(eq(productsTable.id, id));
    return res.status(204).send();
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;

import { Router } from "express";
import { db } from "@workspace/db";
import { suppliersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

function formatSupplier(s: any) {
  return { ...s, balance: parseFloat(s.balance || "0"), createdAt: s.createdAt instanceof Date ? s.createdAt.toISOString() : s.createdAt };
}

router.get("/", async (req, res) => {
  try {
    const suppliers = await db.select().from(suppliersTable).orderBy(suppliersTable.name);
    return res.json(suppliers.map(formatSupplier));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { name, phone, address } = req.body;
    if (!name) return res.status(400).json({ error: "Name required" });
    const [supplier] = await db.insert(suppliersTable).values({ name, phone, address }).returning();
    return res.status(201).json(formatSupplier(supplier));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, phone, address } = req.body;
    const [updated] = await db.update(suppliersTable).set({ name, phone, address }).where(eq(suppliersTable.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Not found" });
    return res.json(formatSupplier(updated));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(suppliersTable).where(eq(suppliersTable.id, id));
    return res.status(204).send();
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;

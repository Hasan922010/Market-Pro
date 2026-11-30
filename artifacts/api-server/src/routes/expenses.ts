import { Router } from "express";
import { db } from "@workspace/db";
import { expensesTable } from "@workspace/db";
import { eq, gte, lte, and, ilike } from "drizzle-orm";

const router = Router();

function formatExpense(e: any) {
  return {
    ...e,
    amount: parseFloat(e.amount || "0"),
    createdAt: e.createdAt instanceof Date ? e.createdAt.toISOString() : e.createdAt,
  };
}

router.get("/", async (req, res) => {
  try {
    const { dateFrom, dateTo, category } = req.query;
    const conditions = [];
    if (dateFrom) conditions.push(gte(expensesTable.createdAt, new Date(dateFrom as string)));
    if (dateTo) conditions.push(lte(expensesTable.createdAt, new Date(dateTo as string + "T23:59:59")));
    if (category) conditions.push(ilike(expensesTable.category, `%${category}%`));

    const expenses = conditions.length > 0
      ? await db.select().from(expensesTable).where(and(...conditions)).orderBy(expensesTable.createdAt)
      : await db.select().from(expensesTable).orderBy(expensesTable.createdAt);

    return res.json(expenses.map(formatExpense));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { name, amount, category, note } = req.body;
    if (!name || !amount || !category) return res.status(400).json({ error: "Name, amount, category required" });
    const [expense] = await db.insert(expensesTable).values({ name, amount: String(amount), category, note }).returning();
    return res.status(201).json(formatExpense(expense));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, amount, category, note } = req.body;
    const [updated] = await db.update(expensesTable).set({ name, amount: amount ? String(amount) : undefined, category, note }).where(eq(expensesTable.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Not found" });
    return res.json(formatExpense(updated));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(expensesTable).where(eq(expensesTable.id, id));
    return res.status(204).send();
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;

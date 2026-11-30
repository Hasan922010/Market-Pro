import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { hashPassword } from "./auth";

const router = Router();

function formatUser(u: typeof usersTable.$inferSelect) {
  const { passwordHash, ...rest } = u;
  return { ...rest, createdAt: rest.createdAt.toISOString() };
}

// GET /users
router.get("/", async (req, res) => {
  try {
    const users = await db.select().from(usersTable).orderBy(usersTable.id);
    return res.json(users.map(formatUser));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// POST /users
router.post("/", async (req, res) => {
  try {
    const { username, password, fullName, role } = req.body;
    if (!username || !password || !fullName || !role) {
      return res.status(400).json({ error: "All fields required" });
    }

    const [user] = await db
      .insert(usersTable)
      .values({ username, passwordHash: hashPassword(password), fullName, role })
      .returning();

    return res.status(201).json(formatUser(user));
  } catch (err: any) {
    if (err.code === "23505") {
      return res.status(400).json({ error: "Username already exists" });
    }
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// GET /users/:id
router.get("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
    if (!user) return res.status(404).json({ error: "Not found" });
    return res.json(formatUser(user));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// PUT /users/:id
router.put("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { username, password, fullName, role, isActive } = req.body;
    const updates: Partial<typeof usersTable.$inferInsert> = {};
    if (username !== undefined) updates.username = username;
    if (password) updates.passwordHash = hashPassword(password);
    if (fullName !== undefined) updates.fullName = fullName;
    if (role !== undefined) updates.role = role;
    if (isActive !== undefined) updates.isActive = isActive;

    const [updated] = await db.update(usersTable).set(updates).where(eq(usersTable.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Not found" });
    return res.json(formatUser(updated));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// DELETE /users/:id
router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(usersTable).where(eq(usersTable.id, id));
    return res.status(204).send();
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;

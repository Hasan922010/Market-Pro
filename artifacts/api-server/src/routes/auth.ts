import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import * as crypto from "crypto";

const router = Router();

export function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "marketpro_salt").digest("hex");
}

function verifyPassword(password: string, hash: string): boolean {
  return hashPassword(password) === hash;
}

// POST /auth/login
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: "Login va parol kiritilishi shart" });
    }

    const user = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.username, username))
      .limit(1);

    if (!user[0] || !verifyPassword(password, user[0].passwordHash)) {
      return res.status(401).json({ error: "Login yoki parol noto'g'ri" });
    }

    if (!user[0].isActive) {
      return res.status(401).json({ error: "Foydalanuvchi bloklab qo'yilgan" });
    }

    (req.session as any).userId = user[0].id;
    (req.session as any).userRole = user[0].role;

    const { passwordHash, ...userWithoutPassword } = user[0];
    return res.json({
      user: {
        ...userWithoutPassword,
        createdAt: userWithoutPassword.createdAt.toISOString(),
      },
      token: "session",
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// POST /auth/logout
router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ message: "Logged out" });
  });
});

// GET /auth/me
router.get("/me", async (req, res) => {
  try {
    const userId = (req.session as any).userId;
    if (!userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    const user = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1);

    if (!user[0]) {
      return res.status(404).json({ error: "User not found" });
    }

    const { passwordHash, ...userWithoutPassword } = user[0];
    return res.json({
      ...userWithoutPassword,
      createdAt: userWithoutPassword.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;

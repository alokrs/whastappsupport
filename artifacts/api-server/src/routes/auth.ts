import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, signToken } from "../lib/auth.js";
import { LoginBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const { email, password } = parsed.data;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email));

  if (!user || !(await bcrypt.compare(password, user.password))) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const token = signToken({ id: user.id, email: user.email, role: user.role, name: user.name });
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isOnline: user.isOnline,
      createdAt: user.createdAt,
    },
  });
});

router.post("/logout", requireAuth, async (req, res): Promise<void> => {
  res.json({ message: "Logged out successfully" });
});

router.get("/me", requireAuth, async (req, res): Promise<void> => {
  const authUser = (req as any).user;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, authUser.id));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isOnline: user.isOnline,
    createdAt: user.createdAt,
  });
});

router.put("/me/status", requireAuth, async (req, res): Promise<void> => {
  const authUser = (req as any).user;
  const { isOnline } = req.body;
  if (typeof isOnline !== "boolean") {
    res.status(400).json({ error: "isOnline must be a boolean" });
    return;
  }

  const [user] = await db
    .update(usersTable)
    .set({ isOnline })
    .where(eq(usersTable.id, authUser.id))
    .returning();

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const io = (req.app as any).get("io");
  if (io) {
    io.emit("agent_status", { agentId: user.id, isOnline: user.isOnline });
  }

  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isOnline: user.isOnline,
    createdAt: user.createdAt,
  });
});

export default router;

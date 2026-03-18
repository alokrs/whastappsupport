import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { db, usersTable, customersTable, messagesTable, conversationsTable } from "@workspace/db";
import { eq, count, and, sql } from "drizzle-orm";
import { requireAuth, requireManager } from "../lib/auth.js";
import { CreateAgentBody, UpdateAgentBody, UpdateAgentParams, DeleteAgentParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/agents", requireAuth, requireManager, async (_req, res): Promise<void> => {
  const agents = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.role, "agent"));

  res.json(agents.map((a) => ({
    id: a.id,
    name: a.name,
    email: a.email,
    role: a.role,
    isOnline: a.isOnline,
    createdAt: a.createdAt,
  })));
});

router.post("/agents", requireAuth, requireManager, async (req, res): Promise<void> => {
  const parsed = CreateAgentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { name, email, password } = parsed.data;
  const hashedPassword = await bcrypt.hash(password, 10);

  const [agent] = await db.insert(usersTable).values({
    name,
    email,
    password: hashedPassword,
    role: "agent",
  }).returning();

  res.status(201).json({
    id: agent.id,
    name: agent.name,
    email: agent.email,
    role: agent.role,
    isOnline: agent.isOnline,
    createdAt: agent.createdAt,
  });
});

router.put("/agents/:id", requireAuth, requireManager, async (req, res): Promise<void> => {
  const params = UpdateAgentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateAgentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updateData: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
  if (parsed.data.email !== undefined) updateData.email = parsed.data.email;
  if (parsed.data.isOnline !== undefined) updateData.isOnline = parsed.data.isOnline;
  if (parsed.data.password) {
    updateData.password = await bcrypt.hash(parsed.data.password, 10);
  }

  const [agent] = await db
    .update(usersTable)
    .set(updateData as any)
    .where(eq(usersTable.id, params.data.id))
    .returning();

  if (!agent) {
    res.status(404).json({ error: "Agent not found" });
    return;
  }

  res.json({
    id: agent.id,
    name: agent.name,
    email: agent.email,
    role: agent.role,
    isOnline: agent.isOnline,
    createdAt: agent.createdAt,
  });
});

router.delete("/agents/:id", requireAuth, requireManager, async (req, res): Promise<void> => {
  const params = DeleteAgentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [agent] = await db
    .delete(usersTable)
    .where(eq(usersTable.id, params.data.id))
    .returning();

  if (!agent) {
    res.status(404).json({ error: "Agent not found" });
    return;
  }

  res.sendStatus(204);
});

router.get("/agent-stats", requireAuth, requireManager, async (_req, res): Promise<void> => {
  const agents = await db.select().from(usersTable).where(eq(usersTable.role, "agent"));

  const stats = await Promise.all(agents.map(async (agent) => {
    const [customerCount] = await db
      .select({ count: count() })
      .from(customersTable)
      .where(eq(customersTable.assignedAgentId, agent.id));

    const [msgCount] = await db
      .select({ count: count() })
      .from(messagesTable)
      .innerJoin(conversationsTable, eq(messagesTable.conversationId, conversationsTable.id))
      .innerJoin(customersTable, eq(conversationsTable.customerId, customersTable.id))
      .where(and(
        eq(customersTable.assignedAgentId, agent.id),
        eq(messagesTable.senderType, "agent")
      ));

    const [unreadCount] = await db
      .select({ count: count() })
      .from(messagesTable)
      .innerJoin(conversationsTable, eq(messagesTable.conversationId, conversationsTable.id))
      .innerJoin(customersTable, eq(conversationsTable.customerId, customersTable.id))
      .where(and(
        eq(customersTable.assignedAgentId, agent.id),
        eq(messagesTable.isRead, false),
        eq(messagesTable.senderType, "customer")
      ));

    return {
      id: agent.id,
      name: agent.name,
      email: agent.email,
      isOnline: agent.isOnline,
      totalCustomers: customerCount?.count ?? 0,
      totalMessages: msgCount?.count ?? 0,
      unreadMessages: unreadCount?.count ?? 0,
    };
  }));

  res.json(stats);
});

export default router;

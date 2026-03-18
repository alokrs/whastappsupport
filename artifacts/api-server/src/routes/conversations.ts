import { Router, type IRouter } from "express";
import { db, conversationsTable, customersTable, usersTable, messagesTable } from "@workspace/db";
import { eq, desc, count, and } from "drizzle-orm";
import { requireAuth } from "../lib/auth.js";
import { GetConversationParams } from "@workspace/api-zod";

const router: IRouter = Router();

async function buildConversationResponse(conv: { id: number; customerId: number; createdAt: Date }) {
  const [customer] = await db.select().from(customersTable).where(eq(customersTable.id, conv.customerId));
  if (!customer) return null;

  let assignedAgentName: string | null = null;
  if (customer.assignedAgentId) {
    const [agent] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, customer.assignedAgentId));
    assignedAgentName = agent?.name ?? null;
  }

  const [lastMsg] = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, conv.id))
    .orderBy(desc(messagesTable.createdAt))
    .limit(1);

  const [unread] = await db
    .select({ count: count() })
    .from(messagesTable)
    .where(and(
      eq(messagesTable.conversationId, conv.id),
      eq(messagesTable.isRead, false),
      eq(messagesTable.senderType, "customer")
    ));

  return {
    id: conv.id,
    customerId: conv.customerId,
    customerName: customer.name,
    whatsappNumber: customer.whatsappNumber,
    assignedAgentId: customer.assignedAgentId,
    assignedAgentName,
    createdAt: conv.createdAt,
    lastMessage: lastMsg?.messageText ?? null,
    lastMessageAt: lastMsg?.createdAt.toISOString() ?? null,
    unreadCount: unread?.count ?? 0,
  };
}

router.get("/conversations", requireAuth, async (req, res): Promise<void> => {
  const authUser = (req as any).user;

  let customerIds: number[] = [];
  if (authUser.role === "manager") {
    const allConvs = await db
      .select()
      .from(conversationsTable)
      .orderBy(desc(conversationsTable.createdAt));
    const results = await Promise.all(allConvs.map(buildConversationResponse));
    res.json(results.filter(Boolean));
    return;
  }

  const assignedCustomers = await db
    .select({ id: customersTable.id })
    .from(customersTable)
    .where(eq(customersTable.assignedAgentId, authUser.id));

  customerIds = assignedCustomers.map((c) => c.id);

  if (customerIds.length === 0) {
    res.json([]);
    return;
  }

  const convs = await db
    .select()
    .from(conversationsTable)
    .orderBy(desc(conversationsTable.createdAt));

  const filtered = convs.filter((c) => customerIds.includes(c.customerId));
  const results = await Promise.all(filtered.map(buildConversationResponse));
  res.json(results.filter(Boolean));
});

router.get("/conversations/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetConversationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid conversation ID" });
    return;
  }

  const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, params.data.id));
  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const result = await buildConversationResponse(conv);
  if (!result) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  res.json(result);
});

export { buildConversationResponse };
export default router;

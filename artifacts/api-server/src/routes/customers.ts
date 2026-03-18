import { Router, type IRouter } from "express";
import { db, customersTable, usersTable, messagesTable, conversationsTable } from "@workspace/db";
import { eq, desc, count, and } from "drizzle-orm";
import { requireAuth } from "../lib/auth.js";
import { AssignCustomerBody, GetCustomerParams } from "@workspace/api-zod";

const router: IRouter = Router();

async function buildCustomerResponse(customerId: number) {
  const [customer] = await db.select().from(customersTable).where(eq(customersTable.id, customerId));
  if (!customer) return null;

  let assignedAgentName: string | null = null;
  if (customer.assignedAgentId) {
    const [agent] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, customer.assignedAgentId));
    assignedAgentName = agent?.name ?? null;
  }

  const [conv] = await db
    .select({ id: conversationsTable.id })
    .from(conversationsTable)
    .where(eq(conversationsTable.customerId, customerId))
    .orderBy(desc(conversationsTable.createdAt))
    .limit(1);

  let lastMessage: string | null = null;
  let lastMessageAt: string | null = null;
  let unreadCount = 0;

  if (conv) {
    const [lastMsg] = await db
      .select()
      .from(messagesTable)
      .where(eq(messagesTable.conversationId, conv.id))
      .orderBy(desc(messagesTable.createdAt))
      .limit(1);

    if (lastMsg) {
      lastMessage = lastMsg.messageText;
      lastMessageAt = lastMsg.createdAt.toISOString();
    }

    const [unread] = await db
      .select({ count: count() })
      .from(messagesTable)
      .where(and(
        eq(messagesTable.conversationId, conv.id),
        eq(messagesTable.isRead, false),
        eq(messagesTable.senderType, "customer")
      ));

    unreadCount = unread?.count ?? 0;
  }

  return {
    id: customer.id,
    whatsappNumber: customer.whatsappNumber,
    name: customer.name,
    assignedAgentId: customer.assignedAgentId,
    assignedAgentName,
    createdAt: customer.createdAt,
    lastMessage,
    lastMessageAt,
    unreadCount,
  };
}

router.get("/customers", requireAuth, async (req, res): Promise<void> => {
  const authUser = (req as any).user;

  let customersList;
  if (authUser.role === "manager") {
    customersList = await db.select().from(customersTable).orderBy(desc(customersTable.createdAt));
  } else {
    customersList = await db
      .select()
      .from(customersTable)
      .where(eq(customersTable.assignedAgentId, authUser.id))
      .orderBy(desc(customersTable.createdAt));
  }

  const results = await Promise.all(customersList.map((c) => buildCustomerResponse(c.id)));
  res.json(results.filter(Boolean));
});

router.get("/customers/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetCustomerParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid customer ID" });
    return;
  }

  const customer = await buildCustomerResponse(params.data.id);
  if (!customer) {
    res.status(404).json({ error: "Customer not found" });
    return;
  }

  res.json(customer);
});

router.post("/customers/assign", requireAuth, async (req, res): Promise<void> => {
  const authUser = (req as any).user;
  if (authUser.role !== "manager") {
    res.status(403).json({ error: "Manager access required" });
    return;
  }

  const parsed = AssignCustomerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { customerId, agentId } = parsed.data;

  const [agent] = await db.select().from(usersTable).where(eq(usersTable.id, agentId));
  if (!agent) {
    res.status(404).json({ error: "Agent not found" });
    return;
  }

  const [updated] = await db
    .update(customersTable)
    .set({ assignedAgentId: agentId })
    .where(eq(customersTable.id, customerId))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Customer not found" });
    return;
  }

  const result = await buildCustomerResponse(customerId);
  res.json(result);
});

export { buildCustomerResponse };
export default router;

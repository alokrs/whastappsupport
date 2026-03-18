import { Router, type IRouter } from "express";
import { db, customersTable, conversationsTable, messagesTable, usersTable } from "@workspace/db";
import { eq, count } from "drizzle-orm";

const router: IRouter = Router();

const VERIFY_TOKEN = process.env.VERIFY_TOKEN!;

router.get("/webhook/whatsapp", (req, res): void => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("Webhook verified");
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

router.post("/webhook/whatsapp", async (req, res): Promise<void> => {
  res.sendStatus(200);

  try {
    const body = req.body;
    if (body.object !== "whatsapp_business_account") return;

    for (const entry of body.entry ?? []) {
      for (const change of entry.changes ?? []) {
        if (change.field !== "messages") continue;

        const messages = change.value?.messages ?? [];
        const contacts = change.value?.contacts ?? [];

        for (const msg of messages) {
          if (msg.type !== "text") continue;

          const waNumber = msg.from;
          const text = msg.text?.body ?? "";
          const waMessageId = msg.id;
          const contactInfo = contacts.find((c: any) => c.wa_id === waNumber);
          const customerName = contactInfo?.profile?.name ?? waNumber;

          let customer = (await db.select().from(customersTable).where(eq(customersTable.whatsappNumber, waNumber)))[0];

          if (!customer) {
            const agents = await db.select().from(usersTable).where(eq(usersTable.role, "agent"));
            let assignedAgentId: number | null = null;

            if (agents.length > 0) {
              const agentCounts = await Promise.all(agents.map(async (agent) => {
                const [cnt] = await db.select({ count: count() }).from(customersTable).where(eq(customersTable.assignedAgentId, agent.id));
                return { agentId: agent.id, count: cnt?.count ?? 0 };
              }));
              agentCounts.sort((a, b) => Number(a.count) - Number(b.count));
              assignedAgentId = agentCounts[0].agentId;
            }

            [customer] = await db.insert(customersTable).values({
              whatsappNumber: waNumber,
              name: customerName,
              assignedAgentId,
            }).returning();
          }

          let [conversation] = await db
            .select()
            .from(conversationsTable)
            .where(eq(conversationsTable.customerId, customer.id))
            .limit(1);

          if (!conversation) {
            [conversation] = await db.insert(conversationsTable).values({
              customerId: customer.id,
            }).returning();

            const io = (global as any).__io;
            if (io) {
              io.emit("new_conversation", { conversationId: conversation.id, customerId: customer.id });
            }
          }

          const [message] = await db.insert(messagesTable).values({
            conversationId: conversation.id,
            senderType: "customer",
            senderId: null,
            messageText: text,
            whatsappMessageId: waMessageId,
            isRead: false,
          }).returning();

          const io = (global as any).__io;
          if (io) {
            io.emit("new_message", {
              conversationId: conversation.id,
              message: {
                id: message.id,
                conversationId: message.conversationId,
                senderType: message.senderType,
                senderId: message.senderId,
                messageText: message.messageText,
                whatsappMessageId: message.whatsappMessageId,
                isRead: message.isRead,
                createdAt: message.createdAt,
              },
            });
          }
        }
      }
    }
  } catch (err) {
    console.error("Webhook error:", err);
  }
});

export default router;

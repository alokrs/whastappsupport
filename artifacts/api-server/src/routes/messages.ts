import { Router, type IRouter } from "express";
import { db, messagesTable, conversationsTable, customersTable, usersTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { requireAuth } from "../lib/auth.js";
import { GetMessagesParams, SendMessageBody } from "@workspace/api-zod";
import { sendWhatsAppMessage } from "../lib/whatsapp.js";

const router: IRouter = Router();

router.get("/messages/:conversationId", requireAuth, async (req, res): Promise<void> => {
  const params = GetMessagesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid conversation ID" });
    return;
  }

  const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, params.data.conversationId));
  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const messages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, params.data.conversationId))
    .orderBy(asc(messagesTable.createdAt));

  await db
    .update(messagesTable)
    .set({ isRead: true })
    .where(eq(messagesTable.conversationId, params.data.conversationId));

  res.json(messages.map((m) => ({
    id: m.id,
    conversationId: m.conversationId,
    senderType: m.senderType,
    senderId: m.senderId,
    messageText: m.messageText,
    whatsappMessageId: m.whatsappMessageId,
    isRead: m.isRead,
    createdAt: m.createdAt,
  })));
});

router.post("/messages/send", requireAuth, async (req, res): Promise<void> => {
  const authUser = (req as any).user;
  const parsed = SendMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { conversationId, messageText } = parsed.data;

  const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, conversationId));
  if (!conv) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const [customer] = await db.select().from(customersTable).where(eq(customersTable.id, conv.customerId));
  if (!customer) {
    res.status(404).json({ error: "Customer not found" });
    return;
  }

  let whatsappMessageId: string | null = null;
  try {
    const waResponse = await sendWhatsAppMessage(customer.whatsappNumber, messageText);
    whatsappMessageId = waResponse?.messages?.[0]?.id ?? null;
  } catch (err) {
    console.error("WhatsApp send error:", err);
  }

  const [message] = await db.insert(messagesTable).values({
    conversationId,
    senderType: "agent",
    senderId: authUser.id,
    messageText,
    whatsappMessageId,
    isRead: true,
  }).returning();

  const io = (req.app as any).get("io");
  if (io) {
    io.emit("new_message", {
      conversationId,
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

  res.status(201).json({
    id: message.id,
    conversationId: message.conversationId,
    senderType: message.senderType,
    senderId: message.senderId,
    messageText: message.messageText,
    whatsappMessageId: message.whatsappMessageId,
    isRead: message.isRead,
    createdAt: message.createdAt,
  });
});

export default router;

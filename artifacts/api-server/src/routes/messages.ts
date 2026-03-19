import { Router, type IRouter } from "express";
import multer from "multer";
import { db, messagesTable, conversationsTable, customersTable, usersTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { requireAuth } from "../lib/auth.js";
import { GetMessagesParams, SendMessageBody, SendTemplateBody } from "@workspace/api-zod";
import { sendWhatsAppMessage, sendWhatsAppMedia, uploadWhatsAppMedia, sendWhatsAppTemplate, getWhatsAppTemplates } from "../lib/whatsapp.js";

const router: IRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

function formatMessage(m: typeof messagesTable.$inferSelect) {
  return {
    id: m.id,
    conversationId: m.conversationId,
    senderType: m.senderType,
    senderId: m.senderId,
    senderName: m.senderName ?? null,
    messageText: m.messageText,
    mediaType: m.mediaType ?? null,
    mediaUrl: m.mediaUrl ?? null,
    whatsappMessageId: m.whatsappMessageId,
    isRead: m.isRead,
    createdAt: m.createdAt,
  };
}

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

  res.json(messages.map(formatMessage));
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

  const [sender] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, authUser.id));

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
    senderName: sender?.name ?? authUser.name,
    messageText,
    whatsappMessageId,
    isRead: true,
  }).returning();

  const io = (req.app as any).get("io");
  if (io) {
    io.emit("new_message", { conversationId, message: formatMessage(message) });
  }

  res.status(201).json(formatMessage(message));
});

router.post("/messages/send-media", requireAuth, upload.single("file"), async (req, res): Promise<void> => {
  const authUser = (req as any).user;
  const conversationId = parseInt(req.body.conversationId, 10);
  const caption = req.body.caption || "";

  if (!req.file || isNaN(conversationId)) {
    res.status(400).json({ error: "Missing file or conversationId" });
    return;
  }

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

  const [sender] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, authUser.id));

  const mime = req.file.mimetype;
  let waMediaType: "image" | "video" | "document" = "document";
  if (mime.startsWith("image/")) waMediaType = "image";
  else if (mime.startsWith("video/")) waMediaType = "video";

  let whatsappMessageId: string | null = null;
  let mediaText = `[${waMediaType}: ${req.file.originalname}]`;
  if (caption) mediaText = caption;

  try {
    const mediaId = await uploadWhatsAppMedia(req.file.buffer, mime, req.file.originalname);
    const waRes = await sendWhatsAppMedia(customer.whatsappNumber, mediaId, waMediaType, caption || undefined);
    whatsappMessageId = waRes?.messages?.[0]?.id ?? null;
  } catch (err) {
    console.error("WhatsApp media send error:", err);
  }

  const [message] = await db.insert(messagesTable).values({
    conversationId,
    senderType: "agent",
    senderId: authUser.id,
    senderName: sender?.name ?? authUser.name,
    messageText: mediaText || `[${waMediaType}]`,
    mediaType: waMediaType,
    mediaUrl: null,
    whatsappMessageId,
    isRead: true,
  }).returning();

  const io = (req.app as any).get("io");
  if (io) {
    io.emit("new_message", { conversationId, message: formatMessage(message) });
  }

  res.status(201).json(formatMessage(message));
});

router.post("/messages/send-template", requireAuth, upload.single("headerMedia"), async (req, res): Promise<void> => {
  const authUser = (req as any).user;

  const conversationId = parseInt(req.body.conversationId, 10);
  const templateName = req.body.templateName as string;
  const languageCode = req.body.languageCode as string;

  let bodyParams: string[] = [];
  let headerParams: string[] = [];
  let buttonParams: string[] = [];

  try { bodyParams = JSON.parse(req.body.bodyParams || "[]"); } catch {}
  try { headerParams = JSON.parse(req.body.headerParams || "[]"); } catch {}
  try { buttonParams = JSON.parse(req.body.buttonParams || "[]"); } catch {}

  if (!conversationId || !templateName || !languageCode) {
    res.status(400).json({ error: "conversationId, templateName, and languageCode are required" });
    return;
  }

  const [conv] = await db.select().from(conversationsTable).where(eq(conversationsTable.id, conversationId));
  if (!conv) { res.status(404).json({ error: "Conversation not found" }); return; }

  const [customer] = await db.select().from(customersTable).where(eq(customersTable.id, conv.customerId));
  if (!customer) { res.status(404).json({ error: "Customer not found" }); return; }

  const [sender] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, authUser.id));

  const waComponents: any[] = [];

  // Header component
  if (req.file) {
    const mime = req.file.mimetype;
    let mediaType: "image" | "video" | "document" = "document";
    if (mime.startsWith("image/")) mediaType = "image";
    else if (mime.startsWith("video/")) mediaType = "video";
    try {
      const mediaId = await uploadWhatsAppMedia(req.file.buffer, mime, req.file.originalname);
      waComponents.push({
        type: "header",
        parameters: [{ type: mediaType, [mediaType]: { id: mediaId } }],
      });
    } catch (err) {
      console.error("Header media upload error:", err);
    }
  } else if (headerParams.length > 0) {
    waComponents.push({
      type: "header",
      parameters: headerParams.map(v => ({ type: "text", text: v })),
    });
  }

  // Body component
  if (bodyParams.length > 0) {
    waComponents.push({
      type: "body",
      parameters: bodyParams.map(v => ({ type: "text", text: v })),
    });
  }

  // Button components (URL variables)
  buttonParams.forEach((val, idx) => {
    if (val) {
      waComponents.push({
        type: "button",
        sub_type: "url",
        index: idx,
        parameters: [{ type: "text", text: val }],
      });
    }
  });

  let whatsappMessageId: string | null = null;
  try {
    const waRes = await sendWhatsAppTemplate(
      customer.whatsappNumber, templateName, languageCode,
      waComponents.length > 0 ? waComponents : undefined
    );
    whatsappMessageId = waRes?.messages?.[0]?.id ?? null;
  } catch (err) {
    console.error("WhatsApp template send error:", err);
  }

  const [message] = await db.insert(messagesTable).values({
    conversationId,
    senderType: "agent",
    senderId: authUser.id,
    senderName: sender?.name ?? authUser.name,
    messageText: `[Template: ${templateName}]`,
    whatsappMessageId,
    isRead: true,
  }).returning();

  const io = (req.app as any).get("io");
  if (io) {
    io.emit("new_message", { conversationId, message: formatMessage(message) });
  }

  res.status(201).json(formatMessage(message));
});

router.get("/templates", requireAuth, async (_req, res): Promise<void> => {
  try {
    const data = await getWhatsAppTemplates() as any;
    const templates = (data?.data ?? []).map((t: any) => {
      const bodyComp = t.components?.find((c: any) => c.type === "BODY");
      return {
        id: t.id,
        name: t.name,
        status: t.status,
        language: t.language,
        category: t.category,
        body: bodyComp?.text ?? "",
        components: t.components ?? [],
      };
    });
    res.json(templates);
  } catch (err) {
    console.error("Template fetch error:", err);
    res.json([]);
  }
});

export default router;

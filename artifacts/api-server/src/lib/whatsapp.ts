import FormData from "form-data";

const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN!;
const WHATSAPP_PHONE_ID = process.env.WHATSAPP_PHONE_ID!;

const WA_BASE = `https://graph.facebook.com/v17.0`;

export async function sendWhatsAppMessage(to: string, text: string) {
  const response = await fetch(`${WA_BASE}/${WHATSAPP_PHONE_ID}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${WHATSAPP_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { body: text },
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`WhatsApp API error: ${err}`);
  }

  return response.json();
}

export async function uploadWhatsAppMedia(buffer: Buffer, mimeType: string, filename: string): Promise<string> {
  const formData = new FormData();
  formData.append("file", buffer, { filename, contentType: mimeType });
  formData.append("messaging_product", "whatsapp");
  formData.append("type", mimeType);

  const response = await fetch(`${WA_BASE}/${WHATSAPP_PHONE_ID}/media`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${WHATSAPP_TOKEN}`,
      ...formData.getHeaders(),
    },
    body: formData.getBuffer(),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`WhatsApp media upload error: ${err}`);
  }

  const data = await response.json() as { id: string };
  return data.id;
}

export async function sendWhatsAppMedia(to: string, mediaId: string, mediaType: "image" | "video" | "document", caption?: string) {
  const mediaObj: Record<string, string> = { id: mediaId };
  if (caption) mediaObj.caption = caption;

  const response = await fetch(`${WA_BASE}/${WHATSAPP_PHONE_ID}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${WHATSAPP_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: mediaType,
      [mediaType]: mediaObj,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`WhatsApp send media error: ${err}`);
  }

  return response.json();
}

export async function sendWhatsAppTemplate(to: string, templateName: string, languageCode: string, components?: any[]) {
  const body: any = {
    messaging_product: "whatsapp",
    to,
    type: "template",
    template: {
      name: templateName,
      language: { code: languageCode },
    },
  };

  if (components && components.length > 0) {
    body.template.components = components;
  }

  const response = await fetch(`${WA_BASE}/${WHATSAPP_PHONE_ID}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${WHATSAPP_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`WhatsApp template send error: ${err}`);
  }

  return response.json();
}

let _cachedWabaId: string | null = null;

async function resolveWabaId(): Promise<string> {
  if (process.env.WHATSAPP_WABA_ID) return process.env.WHATSAPP_WABA_ID;
  if (_cachedWabaId) return _cachedWabaId;

  const res = await fetch(
    `${WA_BASE}/${WHATSAPP_PHONE_ID}?fields=whatsapp_business_account`,
    { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } }
  );

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Could not resolve WABA ID: ${err}`);
  }

  const data = await res.json() as { whatsapp_business_account?: { id: string } };
  const wabaId = data.whatsapp_business_account?.id;
  if (!wabaId) throw new Error("whatsapp_business_account not found on phone number object");

  _cachedWabaId = wabaId;
  return wabaId;
}

export async function getWhatsAppTemplates() {
  const wabaId = await resolveWabaId();
  const response = await fetch(
    `${WA_BASE}/${wabaId}/message_templates?fields=id,name,status,language,category,components&limit=100`,
    {
      headers: {
        Authorization: `Bearer ${WHATSAPP_TOKEN}`,
      },
    }
  );

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`WhatsApp templates fetch error: ${err}`);
  }

  return response.json();
}

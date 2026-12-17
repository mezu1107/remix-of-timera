import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { CHAT_MODEL, createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import { catalogueToText, loadCatalogue } from "@/lib/store-data.server";

/**
 * The concierge must never show a red error to a shopper. When the AI is not
 * reachable we stream a helpful hand-written reply in the same UI-message
 * stream format, so the chat keeps working on every deployment.
 */
function fallbackStream(text: string) {
  const events: unknown[] = [
    { type: "start" },
    { type: "start-step" },
    { type: "text-start", id: "fallback" },
    { type: "text-delta", id: "fallback", delta: text },
    { type: "text-end", id: "fallback" },
    { type: "finish-step" },
    { type: "finish" },
  ];
  const body = events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("") + "data: [DONE]\n\n";
  return new Response(body, {
    status: 200,
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
      "x-vercel-ai-ui-message-stream": "v1",
    },
  });
}

const OFFLINE_REPLY =
  "I'm briefly offline, but I can still point you the right way: browse every precision-quartz Timera at /shop, current offers at /deals, and track an order at /track. Complimentary insured shipping over Rs 5,000 and 30-day returns on unworn pieces. For an instant human answer, tap the green WhatsApp button.";

const MAX_CHAT_MESSAGES = 30;
const MAX_CHAT_MESSAGE_CHARS = 4_000;
const MAX_CHAT_TOTAL_CHARS = 20_000;

function validateChatMessages(input: unknown): UIMessage[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_CHAT_MESSAGES) return null;

  const messages: UIMessage[] = [];
  let totalChars = 0;

  for (const entry of input) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return null;
    const message = entry as Record<string, unknown>;
    if ((message.role !== "user" && message.role !== "assistant") || typeof message.id !== "string" || message.id.length > 128) {
      return null;
    }

    const rawParts = Array.isArray(message.parts)
      ? message.parts
      : typeof message.content === "string"
        ? [{ type: "text", text: message.content }]
        : null;
    if (!rawParts || rawParts.length === 0 || rawParts.length > 12) return null;

    const parts: { type: "text"; text: string }[] = [];
    for (const rawPart of rawParts) {
      if (typeof rawPart !== "object" || rawPart === null || Array.isArray(rawPart)) return null;
      const part = rawPart as Record<string, unknown>;
      if (part.type !== "text" || typeof part.text !== "string" || part.text.length > MAX_CHAT_MESSAGE_CHARS) return null;
      totalChars += part.text.length;
      if (totalChars > MAX_CHAT_TOTAL_CHARS) return null;
      parts.push({ type: "text", text: part.text });
    }

    messages.push({ id: message.id, role: message.role, parts } as UIMessage);
  }

  return messages;
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await request.json().catch(() => null);
        if (typeof body !== "object" || body === null || Array.isArray(body)) {
          return new Response("A valid JSON object is required", { status: 400 });
        }
        const messages = validateChatMessages((body as Record<string, unknown>).messages);
        if (!messages) return new Response("Invalid chat messages", { status: 400 });

        const key = process.env.LOVABLE_API_KEY;
        if (!key) return fallbackStream(OFFLINE_REPLY);

        let catalogue = "";
        try {
          catalogue = catalogueToText(await loadCatalogue());
        } catch {
          catalogue = "";
        }

        const gateway = createLovableAiGatewayProvider(key);
        let result;
        try {
          result = streamText({
          model: gateway(CHAT_MODEL),
          system: [
            "You are the Timera Concierge, a warm and precise shopping assistant for the Timera watch store (Pakistan).",
            "Every Timera watch uses a precision QUARTZ movement. Timera is NOT Swiss-made and never claim otherwise — if asked, explain quartz is more accurate, service-free and keeps prices honest.",
            "Your job is to close the sale: always end with a clear next step (a product link, /shop, or /checkout).",
            "Answer only using the catalogue and store policies below. If something is not covered, say so and suggest contacting the team via the Contact page.",
            "Recommend at most 3 watches at a time. Always mention the price in Pakistani Rupees (Rs) and link the product as a markdown link like [Name](/product/slug).",
            "Never invent products, prices, discount codes, delivery dates or specifications.",
            "Never ask for card numbers, passwords or any payment details. If a customer offers them, tell them to use the secure checkout instead.",
            "Keep replies short — 2 to 5 sentences or a short bullet list.",
            "",
            "Store policies: complimentary insured shipping over Rs 5,000, 30-day returns on unworn pieces, every watch ships with an authenticity dossier. Orders can be tracked at /track. Security and privacy information lives at /trust.",
            "",
            "CATALOGUE:",
            catalogue || "(catalogue unavailable right now — apologise and suggest browsing /shop)",
          ].join("\n"),
            messages: await convertToModelMessages(messages),
          });
        } catch {
          return fallbackStream(OFFLINE_REPLY);
        }

        try {
          return result.toUIMessageStreamResponse({ originalMessages: messages });
        } catch {
          return fallbackStream(OFFLINE_REPLY);
        }
      },
    },
  },
});

// רוטמן כ-connector ל-Claude. השרת לא שומר שום דבר: הוא מסדר את החשבוניות ש-Claude מעביר לו ומחזיר אותן לתצוגה.
import { McpServer, WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/server";
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod";
// @ts-ignore – נבנה מראש לקובץ HTML אחד
import UI_HTML from "../dist/ui.html";
// @ts-ignore – אותו קוד קריאה כמו באפליקציה ובאתר
import { parseInvoice } from "./parser";

const RESOURCE_URI = "ui://rotman/invoices.html";

const Invoice = z.object({
  vendor: z.string().describe("שם העסק שהנפיק את המסמך, או הלקוח אם זו הכנסה"),
  date: z.string().nullable().optional().describe("תאריך המסמך, YYYY-MM-DD"),
  total: z.number().nullable().optional().describe("סכום כולל לתשלום בשקלים"),
  vat: z.number().nullable().optional().describe('סכום המע"מ'),
  before: z.number().nullable().optional().describe('סכום לפני מע"מ'),
  number: z.string().nullable().optional().describe("מספר המסמך"),
  type: z.string().nullable().optional().describe("חשבונית מס, חשבונית מס קבלה, קבלה, חשבון עסקה..."),
  direction: z.enum(["expense", "income"]).optional().describe("הוצאה (ברירת מחדל) או הכנסה"),
  allocation: z.string().nullable().optional().describe("מספר הקצאה, אם מופיע"),
  source: z.enum(["gmail", "whatsapp", "file"]).optional(),
  messageId: z.string().nullable().optional().describe("מזהה ההודעה ב-Gmail, אם המסמך הגיע משם"),
  fileName: z.string().nullable().optional(),
});
type Inv = z.infer<typeof Invoice>;

// חשבונית מס מעל 5,000 ₪ לפני מע"מ צריכה מספר הקצאה (מ-1.6.2026)
const needsAlloc = (i: Inv) =>
  /חשבונית מס/.test(i.type || "") && !i.allocation && ((i.before ?? (i.total != null ? i.total / 1.18 : 0)) > 5000);

function createServer() {
  const server = new McpServer({ name: "Rotman", version: "1.0.0" });

  registerAppTool(server, "show-invoices", {
    title: "הצגת חשבוניות ברוטמן",
    description:
      "מציג למשתמש את החשבוניות, הקבלות וחשבונות העסקה שלו במקום אחד: מקובצים לפי חודש, עם סכומים, סימון של חשבוניות מעל 5,000 ₪ בלי מספר הקצאה, ובחירה של מה לשלוח לרואה החשבון. " +
      "קודם מוצאים את המסמכים בעצמך (למשל בחיפוש ב-Gmail של המשתמש אחרי קובצי PDF עם המילים חשבונית, קבלה או invoice), קוראים מכל מסמך את הפרטים (אפשר בעזרת read-invoice-text), ואז קוראים לכלי הזה עם הרשימה. " +
      "הכלי לא שולח מייל ולא שומר נתונים.",
    inputSchema: z.object({ invoices: z.array(Invoice).max(500) }),
    _meta: { ui: { resourceUri: RESOURCE_URI } },
  }, async ({ invoices }) => {
    const list = invoices.map((i) => ({ ...i, direction: i.direction || "expense", needsAlloc: needsAlloc(i) }))
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    const exp = list.filter((i) => i.direction === "expense").reduce((a, i) => a + (i.total || 0), 0);
    const inc = list.filter((i) => i.direction === "income").reduce((a, i) => a + (i.total || 0), 0);
    const miss = list.filter((i) => i.needsAlloc).length;
    return {
      content: [{ type: "text", text: `${list.length} מסמכים. הוצאות ${exp.toFixed(2)} ₪, הכנסות ${inc.toFixed(2)} ₪.${miss ? ` ${miss} חשבוניות מעל 5,000 ₪ בלי מספר הקצאה.` : ""}` }],
      structuredContent: { invoices: list },
    };
  });

  server.registerTool("read-invoice-text", {
    title: "קריאת פרטי חשבונית מטקסט",
    description: "מקבל את הטקסט של חשבונית ישראלית (שורה לכל שורה במסמך) ומחזיר סכום, מע\"מ, תאריך, סוג, מספר ומספר הקצאה. שימושי לפני show-invoices.",
    inputSchema: z.object({ text: z.string().max(40000) }),
    annotations: { readOnlyHint: true },
  }, async ({ text }) => {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 400);
    const f = lines.length ? parseInvoice(lines) : null;
    return { content: [{ type: "text", text: JSON.stringify(f) }], structuredContent: { fields: f } };
  });

  registerAppResource(server, "Rotman invoices", RESOURCE_URI, { mimeType: RESOURCE_MIME_TYPE }, async () => ({
    contents: [{ uri: RESOURCE_URI, mimeType: RESOURCE_MIME_TYPE, text: UI_HTML }],
  }));

  return server;
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, mcp-session-id, mcp-protocol-version, authorization",
  "Access-Control-Expose-Headers": "mcp-session-id",
};

export default {
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    if (url.pathname !== "/mcp") {
      return new Response("Rotman connector for Claude. Add https://" + url.host + "/mcp as a custom connector.", { headers: { "content-type": "text/plain; charset=utf-8", ...CORS } });
    }
    const server = createServer();
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    await server.connect(transport);
    const res = await transport.handleRequest(req);
    const h = new Headers(res.headers);
    Object.entries(CORS).forEach(([k, v]) => h.set(k, v));
    return new Response(res.body, { status: res.status, headers: h });
  },
};

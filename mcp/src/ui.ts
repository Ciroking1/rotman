// רוטמן בתוך Claude: מציג את החשבוניות ש-Claude מצא, מקובצות לפי חודש, ומאפשר לבחור ולשלוח.
import { App, applyDocumentTheme, applyHostFonts, applyHostStyleVariables, type McpUiHostContext } from "@modelcontextprotocol/ext-apps";

type Inv = {
  vendor: string; date?: string | null; total?: number | null; vat?: number | null; number?: string | null; type?: string | null;
  direction?: "expense" | "income"; allocation?: string | null; needsAlloc?: boolean; source?: string; messageId?: string | null; fileName?: string | null;
};

const $ = (id: string) => document.getElementById(id)!;
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const ils = (n?: number | null) => n == null || isNaN(n) ? "—" : "₪" + Number(n).toLocaleString("he-IL", Number.isInteger(Number(n)) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MONTHS = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];
const monthName = (ym: string) => ym ? `${MONTHS[Number(ym.slice(5, 7)) - 1] ?? ""} ${ym.slice(0, 4)}` : "בלי תאריך";
const shortDate = (d?: string | null) => d ? `${d.slice(8, 10)}.${d.slice(5, 7)}` : "בלי תאריך";
const SRC: Record<string, [string, string]> = { gmail: ["#C2362B", "G"], whatsapp: ["#2E6B4F", "W"], file: ["#1F3A93", "↓"] };

let items: Inv[] = [];
let filter = "all";
const sel = new Set<number>();

function render() {
  const vis = items.map((it, i) => ({ it, i })).filter(({ it }) =>
    filter === "all" || (filter === "alloc" ? it.needsAlloc : (it.direction || "expense") === filter));
  const exp = items.filter((i) => (i.direction || "expense") === "expense").reduce((a, i) => a + (i.total || 0), 0);
  const inc = items.filter((i) => i.direction === "income").reduce((a, i) => a + (i.total || 0), 0);
  const months = [...new Set(items.map((i) => (i.date || "").slice(0, 7)).filter(Boolean))].sort();
  $("period").textContent = months.length ? (months.length === 1 ? monthName(months[0]) : `${monthName(months[0])} – ${monthName(months.at(-1)!)}`) : "החשבוניות שנמצאו";
  $("total").textContent = ils(exp);
  $("sub").textContent = `הוצאות · הכנסות ${ils(inc)} · ${items.length} מסמכים`;
  const miss = items.filter((i) => i.needsAlloc).length;
  $("warn").hidden = !miss;
  $("warn").textContent = `${miss === 1 ? "חשבונית אחת" : miss + " חשבוניות"} מעל 5,000 ₪ בלי מספר הקצאה. כדאי לבקש מהספק.`;

  const groups = new Map<string, { it: Inv; i: number }[]>();
  vis.forEach((v) => { const k = (v.it.date || "").slice(0, 7); groups.set(k, [...(groups.get(k) || []), v]); });
  const keys = [...groups.keys()].sort().reverse();
  $("list").innerHTML = !vis.length ? `<div class="empty">אין מסמכים בסינון הזה.</div>` : keys.map((k) => {
    const g = groups.get(k)!;
    const t = g.reduce((a, { it }) => a + ((it.direction || "expense") === "expense" ? it.total || 0 : 0), 0);
    return `<div class="sec"><b>${monthName(k)}</b><span>${ils(t)}</span></div>` + g.map(({ it, i }) => {
      const [c, l] = SRC[it.source || "gmail"] || SRC.gmail;
      return `<div class="slip ${sel.has(i) ? "on" : ""}">
        <button class="pick" data-i="${i}" role="checkbox" aria-checked="${sel.has(i)}" aria-label="בחירת ${esc(it.vendor)}">${sel.has(i) ? "✓" : ""}</button>
        <div class="tile" style="background:${c}">${l}</div>
        <div class="body"><div class="who">${esc(it.vendor)}</div>
          <div class="meta">${shortDate(it.date)} · ${esc(it.type || "מסמך")}${it.number ? " " + esc(it.number) : ""}</div>
          <div class="tags">${it.needsAlloc ? `<span class="tag">חסר מספר הקצאה</span>` : ""}${it.total == null ? `<span class="tag q">סכום לא נקרא</span>` : ""}${it.messageId ? `<button class="link" data-open="${i}">פתיחה במייל</button>` : ""}</div>
        </div>
        <div class="amt"><b>${ils(it.total)}</b><small class="${it.direction === "income" ? "inc" : ""}">${it.direction === "income" ? "הכנסה" : "הוצאה"}</small></div>
      </div>`;
    }).join("");
  }).join("");

  const n = sel.size, st = [...sel].reduce((a, i) => a + (items[i].total || 0), 0);
  $("bar").hidden = !n;
  $("selText").textContent = `נבחרו ${n} · ${ils(st)}`;
}

function pickedLines() {
  return [...sel].sort((a, b) => a - b).map((i) => {
    const it = items[i];
    return `- ${it.vendor}, ${it.type || "מסמך"}${it.number ? " " + it.number : ""}, ${it.date || "בלי תאריך"}, ${ils(it.total)}${it.messageId ? ` (הודעה ${it.messageId}${it.fileName ? ", קובץ " + it.fileName : ""})` : ""}`;
  }).join("\n");
}

function csv() {
  const head = ["שם העסק", "סוג", "מספר", "תאריך", "סכום כולל", 'מע"מ', "מספר הקצאה", "הכנסה/הוצאה"];
  const rows = [...sel].map((i) => items[i]).map((i) => [i.vendor, i.type, i.number, i.date, i.total, i.vat, i.allocation, i.direction === "income" ? "הכנסה" : "הוצאה"]);
  return "\ufeff" + [head, ...rows].map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
}

const app = new App({ name: "Rotman", version: "1.0.0" });

function ctxChanged(ctx: McpUiHostContext) {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  if (ctx.styles?.css?.fonts) applyHostFonts(ctx.styles.css.fonts);
  if (ctx.safeAreaInsets) {
    const { top, right, bottom, left } = ctx.safeAreaInsets;
    $("main").style.padding = `${top + 4}px ${right + 2}px ${bottom + 8}px ${left + 2}px`;
  }
}

app.ontoolresult = (result) => {
  const sc = (result.structuredContent || {}) as { invoices?: Inv[] };
  items = sc.invoices || [];
  sel.clear();
  $("loading").hidden = true; $("view").hidden = false;
  render();
};
app.ontoolinput = () => { $("loading").textContent = "מסדר את החשבוניות…"; };
app.onhostcontextchanged = ctxChanged;
app.onteardown = async () => ({});
app.onerror = () => {};

document.addEventListener("click", async (e) => {
  const t = e.target as HTMLElement;
  const chip = t.closest<HTMLElement>("[data-f]");
  if (chip) { filter = chip.dataset.f!; document.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", String(c === chip))); render(); return; }
  if (t.closest("#warn")) { (document.querySelector('[data-f="alloc"]') as HTMLElement).click(); return; }
  const pick = t.closest<HTMLElement>("[data-i]");
  if (pick) { const i = Number(pick.dataset.i); sel.has(i) ? sel.delete(i) : sel.add(i); render(); return; }
  const open = t.closest<HTMLElement>("[data-open]");
  if (open) { const it = items[Number(open.dataset.open)]; if (it.messageId) await app.openLink({ url: `https://mail.google.com/mail/u/0/#all/${encodeURIComponent(it.messageId)}` }); return; }
  if (t.closest("#send")) {
    await app.sendMessage({ role: "user", content: [{ type: "text", text: `תכין טיוטת מייל לרואה החשבון עם החשבוניות האלה מצורפות (${sel.size}), ותראה לי לפני ששולחים:\n${pickedLines()}` }] });
    return;
  }
  if (t.closest("#csv")) {
    const data = btoa(unescape(encodeURIComponent(csv())));
    await app.downloadFile({ contents: [{ type: "resource", resource: { uri: "file:///rotman-invoices.csv", mimeType: "text/csv", blob: data } }] });
  }
});

app.connect().then(() => { const c = app.getHostContext(); if (c) ctxChanged(c); });

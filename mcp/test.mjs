import m from "./dist/worker.js"; const w = m;
const call = async (method, params, id=1) => {
  const r = await w.default ? null : null;
  const res = await (w.fetch)(new Request("https://x.test/mcp", { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18" }, body: JSON.stringify({ jsonrpc: "2.0", id, method, params }) }));
  const t = await res.text(); try { return JSON.parse(t); } catch { return { status: res.status, t: t.slice(0, 300) }; }
};
const init = await call("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } });
console.log("init", init.result?.serverInfo, Object.keys(init.result?.capabilities || {}));
const tl = await call("tools/list", {});
console.log("tools", tl.result?.tools?.map(t => [t.name, JSON.stringify(t._meta)]));
const sh = await call("tools/call", { name: "show-invoices", arguments: { invoices: [
  { vendor: "ספק חומרי בניין בע״מ", date: "2026-12-19", total: 7480, type: "חשבונית מס", number: "10554", source: "gmail", messageId: "abc" },
  { vendor: "לקוח הובלות", date: "2026-12-12", total: 2800, type: "חשבונית מס", direction: "income", source: "file" }] } });
console.log("show", JSON.stringify(sh.result?.structuredContent).slice(0, 300), sh.result?.content?.[0]?.text, sh.error);
const rd = await call("tools/call", { name: "read-invoice-text", arguments: { text: "חשבונית מס 40218\nתאריך החשבונית: 12/12/2026\nסה\"כ לפני מע\"מ 1,033.90\nמע\"מ 18% 186.10\nסה\"כ לתשלום 1,220.00" } });
console.log("read", rd.result?.content?.[0]?.text, rd.error);
const rs = await call("resources/read", { uri: "ui://rotman/invoices.html" });
console.log("res", rs.result?.contents?.[0]?.mimeType, rs.result?.contents?.[0]?.text?.length, rs.error);

// @ts-nocheck
// אותו קוד קריאה כמו באתר ובשרת. שינוי כאן צריך להיות גם שם.
// ===== קריאת חשבונית מתוך טקסט ה-PDF (בלי שרת ובלי AI) =====
export const NUM_RE = /-?\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|-?\d+\.\d{2}/g;
const toNum = s => +String(s).replace(/,/g, '');
const lineNums = l => (l.replace(/\d+(?:\.\d+)?\s*%/g, '').match(NUM_RE) || []).map(toNum);
export function pdfLines(items) {
  const rows = {};
  for (const it of items) { if (!it.str?.trim()) continue; const y = Math.round(it.transform[5] / 2) * 2; (rows[y] ||= []).push(it) }
  return Object.keys(rows).sort((a, b) => b - a).map(y => rows[y].sort((a, b) => b.transform[4] - a.transform[4]).map(i => i.str).join(' ').replace(/\s+/g, ' ').trim());
}
export function parseInvoice(lines) {
  const text = lines.join('\n');
  const near = (i) => { for (const j of [i, i - 1, i + 1]) { const n = lines[j] && lineNums(lines[j]); if (n?.length) return n[n.length - 1] } return null };
  const find = res => { for (const re of res) { const i = lines.findIndex(l => re.test(l)); if (i >= 0) { const v = near(i); if (v != null) return v } } return null };
  const SAH = 'סה["״”\']?כ|סך הכל';
  const total = find([/סכום סופי לתשלום/, new RegExp(`(${SAH})\\s*לתשלום`), /לתשלום/, new RegExp(`(${SAH})(?!.*מע)`), /total/i]);
  const vat = find([new RegExp(`(${SAH})\\s*מע["״”]?מ`), /^מע["״”]?מ/]);
  const before = find([/לפני מע["״”]?מ|ללא מע["״”]?מ/]);
  const withholding = find([/סכום הניכוי|ניכוי במקור(?!.*%)/]);
  const D = '(\\d{1,2})[./](\\d{1,2})[./](\\d{2,4})';
  const date = ([/תאריך (?:ה)?(?:חשבונית|מסמך|עסקה)/, /תאריך(?! הפקה)/, /תאריך/].map(k => text.match(new RegExp(k.source + '[^\\d\\n]{0,12}' + D))).find(Boolean)
    || text.match(new RegExp(D)) || []).slice(1);
  const iso = date.length ? `${date[2].length === 2 ? '20' + date[2] : date[2]}-${date[1].padStart(2, '0')}-${date[0].padStart(2, '0')}` : null;
  const type = (text.match(/חשבונית מס קבלה|חשבונית מס|חשבונית זיכוי|חשבון עסקה|חשבונית|קבלה|invoice|receipt/i) || [])[0] || null;
  const number = (text.match(/(?:חשבונית|קבלה|חשבון עסקה)[^\d\n]{0,30}(\d{4,})/) || text.match(/(?:^|\n)\s*(?:מספר|מס['׳]?|No\.?)\s*:?\s*(\d{4,})/) || text.match(/(?:מספר|מס['׳]?)\s*:\s*(\d{4,})/) || [])[1] || null;
  const allocation = (text.match(/(?:מספר|מס['׳]?)\s*(?:אישור\s*)?הקצאה\s*:?\s*(\d{6,})/) || [])[1] || null;
  const exempt = /עוסק פטור/.test(text);
  const needsAlloc = /חשבונית מס/.test(type || '') && !allocation && !exempt &&
    ((before ?? (total != null ? total / 1.18 : 0)) > 5000);
  return { total, vat, before, withholding: withholding != null ? Math.abs(withholding) : null, date: iso, type, number, allocation, needsAlloc };
}

// שם העסק: קודם שורה עם שם חברה, אחר כך השורה שאחרי "פרטי המשלם/עבור/לכבוד", אחר כך השורה הראשונה שאינה כותרת
export function guessVendor(lines, fallback) {
  const top = lines.slice(0, 25);
  const co = top.find(l => /בע["״”']?מ|\bltd\b|inc\.?$/i.test(l) && l.length < 60 && !/:/.test(l));
  if (co) return co.trim().slice(0, 50);
  const k = top.findIndex(l => /^(פרטי המשלם|פרטי הלקוח|עבור|לכבוד)\s*:?\s*$/.test(l));
  if (k >= 0 && top[k + 1]) return top[k + 1].trim().slice(0, 50);
  const skip = /^(חשבונית|קבלה|מקור|העתק|עמוד|תאריך|מספר|לכבוד|עבור|פרטי|ישראל$|\d|[\W_]+$)|:/;
  const l = top.find(x => x.length > 2 && x.length < 60 && !skip.test(x));
  return (l || fallback).trim().slice(0, 50);
}

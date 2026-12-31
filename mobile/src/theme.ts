// צבעים, גדלים וסגנונות משותפים. אותה שפה כמו באתר: נייר, דיו כחול וחותמת אדומה.
export const C = {
  paper: '#F4F6F2',
  slip: '#FFFFFF',
  ink: '#1A1D1F',
  body: '#2F3432',
  mute: '#5D645F',
  rule: '#D3D8D1',
  control: '#868E88', // גבול של תיבות סימון ושדות: ניגודיות 3:1 לפחות
  stampInk: '#A82D23', // טקסט אזהרה על רקע ורוד
  carbon: '#1F3A93',
  carbonInk: '#152A6E',
  carbonSoft: '#E3E8F6',
  stamp: '#C2362B',
  income: '#2E6B4F',
  incomeSoft: '#E2EFE7',
  gmail: '#C2362B',
  whatsapp: '#2E6B4F',
  share: '#1F3A93',
};

// כל השורות בעברית: מימין לשמאל
export const rtl = { writingDirection: 'rtl' as const, textAlign: 'right' as const };
export const row = { flexDirection: 'row-reverse' as const, alignItems: 'center' as const };

export const ils = (n: number | null | undefined) =>
  n == null || isNaN(n as number)
    ? '—'
    : '₪' + Number(n).toLocaleString('he-IL', Number.isInteger(Number(n)) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const shortDate = (iso?: string | null) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}` : 'בלי תאריך');
export const fmtDate = (iso?: string | null) => (iso ? iso.split('-').reverse().join('.') : 'בלי תאריך');

const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
export const monthName = (ym: string) => {
  if (!ym) return 'בלי תאריך';
  const [y, m] = ym.split('-');
  return `${MONTHS[Number(m) - 1] ?? ''} ${y}`;
};

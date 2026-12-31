// כל הנתונים נשמרים בטלפון בלבד: הרשימות באחסון של האפליקציה, הקבצים בתיקייה הפרטית שלה.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';

export type Source = 'gmail' | 'whatsapp' | 'share';

export type Invoice = {
  id: string;
  source: Source;
  sourceKey: string; // מזהה המקור: הודעה+קובץ ב-Gmail, שם+גודל בוואטסאפ. מונע כפילויות
  vendor: string;
  direction: 'expense' | 'income';
  type: string | null;
  number: string | null;
  date: string | null;
  total: number | null;
  vat: number | null;
  before: number | null;
  withholding: number | null;
  allocation: string | null;
  needsAlloc: boolean;
  fileName: string;
  fileUri: string;
  mimeType: string;
  readable: boolean; // האם נקרא טקסט מהקובץ
  addedAt: string;
  sentTo: string[];
  sentAt?: string;
};

export type Contact = { id: string; name: string; email: string; phone: string };
export type SendLog = { id: string; at: string; to: string[]; count: number; total: number };
export type Settings = { whatsappDir?: string; gmailEmail?: string; lastGmailScan?: string; lastWhatsappScan?: string };

const K = { inv: 'rotman.invoices', ppl: 'rotman.contacts', log: 'rotman.sends', set: 'rotman.settings', seen: 'rotman.seen' };

async function load<T>(key: string, empty: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : empty;
  } catch {
    return empty;
  }
}
const save = (key: string, v: unknown) => AsyncStorage.setItem(key, JSON.stringify(v));

export const db = {
  invoices: () => load<Invoice[]>(K.inv, []),
  saveInvoices: (v: Invoice[]) => save(K.inv, v),
  contacts: () => load<Contact[]>(K.ppl, []),
  saveContacts: (v: Contact[]) => save(K.ppl, v),
  sends: () => load<SendLog[]>(K.log, []),
  saveSends: (v: SendLog[]) => save(K.log, v),
  settings: () => load<Settings>(K.set, {}),
  saveSettings: (v: Settings) => save(K.set, v),
  // מקורות שכבר נקלטו, גם אם המסמך נמחק אחר כך: סריקה חוזרת לא תוסיף אותו שוב
  seen: async () => new Set(await load<string[]>(K.seen, [])),
  saveSeen: (s: Set<string>) => save(K.seen, [...s]),
};

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function filesDir() {
  const d = new Directory(Paths.document, 'invoices');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

const safeName = (n: string) => n.replace(/[\\/:*?"<>|]+/g, '_').slice(-80) || 'document.pdf';

// שומר קובץ בתיקיית האפליקציה ומחזיר את הכתובת שלו
export async function storeBase64(base64: string, name: string): Promise<string> {
  const f = new File(filesDir(), `${uid()}-${safeName(name)}`);
  f.create();
  await f.write(base64, { encoding: 'base64' });
  return f.uri;
}

export function deleteFile(uri: string) {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {}
}

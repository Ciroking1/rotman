// מקורות החשבוניות: Gmail, תיקיית הקבצים של וואטסאפ, וקבצים ששותפו לאפליקציה.
// הגישה ל-Gmail היא קריאה בלבד, והמפתח נשאר בטלפון. שום מייל או קובץ לא נשלח לשרת של רוטמן.
import Constants from 'expo-constants';
import { Directory, File } from 'expo-file-system';
import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';

export type Incoming = {
  source: 'gmail' | 'whatsapp' | 'share';
  sourceKey: string;
  name: string;
  mimeType: string;
  base64: string;
  hint?: string; // שולח או נושא, אם ידוע
  receivedAt?: string;
};

/* ---------------- Gmail ---------------- */

const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';
const webClientId: string = (Constants.expoConfig?.extra as any)?.googleWebClientId || '';
export const gmailReady = !!webClientId;
let configured = false;

function setup() {
  if (configured) return;
  GoogleSignin.configure({ webClientId, scopes: [GMAIL_SCOPE], offlineAccess: false });
  configured = true;
}

export async function gmailConnect(): Promise<string | null> {
  if (!gmailReady) throw new Error('not-configured');
  setup();
  const res = await GoogleSignin.signIn();
  if (!isSuccessResponse(res)) return null;
  return res.data.user.email;
}

export async function gmailDisconnect() {
  if (!gmailReady) return;
  setup();
  try { await GoogleSignin.revokeAccess(); } catch {}
  try { await GoogleSignin.signOut(); } catch {}
}

async function token() {
  setup();
  if (!GoogleSignin.hasPreviousSignIn()) throw new Error('not-signed-in');
  await GoogleSignin.signInSilently();
  return (await GoogleSignin.getTokens()).accessToken;
}

const API = 'https://gmail.googleapis.com/gmail/v1/users/me';
async function g(path: string, t: string) {
  const r = await fetch(API + path, { headers: { Authorization: `Bearer ${t}` } });
  if (r.status === 401) throw new Error('not-signed-in');
  if (!r.ok) throw new Error('gmail-' + r.status);
  return r.json();
}
const b64url = (s: string) => s.replace(/-/g, '+').replace(/_/g, '/');

// מחפש הודעות עם קובץ PDF ומילים של חשבונית, ומוריד רק את הקבצים שלא נקלטו עדיין
export async function gmailScan(seen: Set<string>, onProgress?: (n: number) => void): Promise<Incoming[]> {
  const t = await token();
  const q = encodeURIComponent('has:attachment filename:pdf (חשבונית OR קבלה OR "חשבון עסקה" OR invoice OR receipt) newer_than:365d');
  const ids: string[] = [];
  let page = '';
  do {
    const r = await g(`/messages?q=${q}&maxResults=100${page ? '&pageToken=' + page : ''}`, t);
    (r.messages || []).forEach((m: any) => ids.push(m.id));
    page = r.nextPageToken || '';
  } while (page && ids.length < 300);

  const out: Incoming[] = [];
  for (const id of ids) {
    const msg = await g(`/messages/${id}?format=full`, t);
    const headers: any[] = msg.payload?.headers || [];
    const h = (n: string) => headers.find((x) => x.name?.toLowerCase() === n)?.value || '';
    const parts: any[] = [];
    const walk = (p: any) => { if (!p) return; parts.push(p); (p.parts || []).forEach(walk); };
    walk(msg.payload);
    for (const p of parts) {
      const name: string = p.filename || '';
      if (!/\.pdf$/i.test(name) || !p.body?.attachmentId) continue;
      const key = `gmail:${id}:${name}`;
      if (seen.has(key)) continue;
      const a = await g(`/messages/${id}/attachments/${p.body.attachmentId}`, t);
      out.push({
        source: 'gmail', sourceKey: key, name, mimeType: 'application/pdf', base64: b64url(a.data || ''),
        hint: (h('from').replace(/<.*>/, '').replace(/"/g, '').trim() || h('subject')).slice(0, 50),
        receivedAt: msg.internalDate ? new Date(Number(msg.internalDate)).toISOString() : undefined,
      });
      onProgress?.(out.length);
    }
  }
  return out;
}

/* ---------------- וואטסאפ (אנדרואיד) ---------------- */

// התיקייה שבה וואטסאפ שומר מסמכים שהתקבלו. הבורר של אנדרואיד נפתח עליה, והמשתמש מאשר אותה.
const WA_DOCS =
  'content://com.android.externalstorage.documents/document/primary%3AAndroid%2Fmedia%2Fcom.whatsapp%2FWhatsApp%2FMedia%2FWhatsApp%20Documents';

export async function whatsappConnect(): Promise<string | null> {
  try {
    const dir = await Directory.pickDirectoryAsync(WA_DOCS);
    return dir?.uri || null;
  } catch {
    return null;
  }
}

export async function whatsappScan(dirUri: string, seen: Set<string>): Promise<Incoming[]> {
  const out: Incoming[] = [];
  const visit = async (d: Directory, depth: number) => {
    for (const item of d.list()) {
      if (item instanceof Directory) {
        if (depth < 1) await visit(item, depth + 1); // כולל "Sent" ותיקיות משנה
        continue;
      }
      const f = item as File;
      if (!/\.pdf$/i.test(f.name)) continue;
      const key = `wa:${f.name}:${f.size}`;
      if (seen.has(key)) continue;
      out.push({ source: 'whatsapp', sourceKey: key, name: f.name, mimeType: 'application/pdf', base64: await f.base64(),
        receivedAt: f.modificationTime ? new Date(f.modificationTime).toISOString() : undefined });
    }
  };
  await visit(new Directory(dirUri), 0);
  return out;
}

/* ---------------- קבצים ששותפו או נבחרו ---------------- */

export async function fromLocalFile(uri: string, name: string, mimeType: string): Promise<Incoming> {
  const f = new File(uri);
  return { source: 'share', sourceKey: `share:${name}:${f.size}`, name, mimeType: mimeType || 'application/pdf', base64: await f.base64() };
}

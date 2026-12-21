// שכבת השרת של רוטמן: התחברות עם Google דרך Firebase ושמירה ב-Firestore.
// הקובץ יוצר את window.backend ושולח את האירוע 'backend-ready'.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, browserLocalPersistence, setPersistence } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, deleteDoc, collection, getDocs, collectionGroup, query, orderBy, limit, writeBatch, serverTimestamp, addDoc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { FIREBASE_CONFIG, ADMIN_EMAILS } from './config.js';

const ready = Boolean(FIREBASE_CONFIG?.apiKey);
const app = ready ? initializeApp(FIREBASE_CONFIG) : null;
const auth = ready ? getAuth(app) : null;
const db = ready ? getFirestore(app) : null;
if (auth) setPersistence(auth, browserLocalPersistence).catch(() => {});

const GMAIL_SCOPES = ['https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/gmail.send'];
const clean = o => JSON.parse(JSON.stringify(o, (k, v) => v === undefined ? null : v));
const safeId = s => String(s).replace(/[\/#?\[\]]/g, '_').slice(0, 300);
const rows = snap => snap.docs.map(d => ({ id: d.id, ...d.data() }));

async function popup(withGmail) {
  const p = new GoogleAuthProvider();
  if (withGmail) GMAIL_SCOPES.forEach(s => p.addScope(s));
  p.setCustomParameters({ prompt: withGmail ? 'consent' : 'select_account' });
  const r = await signInWithPopup(auth, p);
  const cred = GoogleAuthProvider.credentialFromResult(r);
  return { user: r.user, accessToken: cred?.accessToken || null };
}

window.backend = {
  configured: ready,
  adminEmails: ADMIN_EMAILS,
  onUser(cb) { if (!auth) { cb(null); return () => {} } return onAuthStateChanged(auth, cb) },
  signIn: () => popup(true),             // הרשמה / כניסה + הרשאות Gmail
  signInAdmin: () => popup(false),       // כניסת מנהל, בלי הרשאות Gmail
  signOut: () => signOut(auth),
  isAdmin(user) { return !!user?.emailVerified && ADMIN_EMAILS.includes(String(user.email).toLowerCase()) },

  // ----- פרופיל משתמש -----
  async getProfile(uid) { const s = await getDoc(doc(db, 'users', uid)); return s.exists() ? s.data() : null },
  async saveProfile(uid, data) { await setDoc(doc(db, 'users', uid), clean({ ...data, updatedAt: Date.now() }), { merge: true }) },

  // ----- חשבוניות (רק פרטים, בלי קבצים ובלי תוכן המייל) -----
  async saveInvoices(uid, list) {
    for (let i = 0; i < list.length; i += 400) {
      const b = writeBatch(db);
      list.slice(i, i + 400).forEach(x => b.set(doc(db, 'users', uid, 'invoices', safeId(x.key)), clean({ ...x, updatedAt: Date.now() }), { merge: true }));
      await b.commit();
    }
  },
  async listInvoices(uid) { return rows(await getDocs(collection(db, 'users', uid, 'invoices'))) },

  // ----- נמענים -----
  async listContacts(uid) { return rows(await getDocs(collection(db, 'users', uid, 'contacts'))) },
  async saveContact(uid, c) { await setDoc(doc(db, 'users', uid, 'contacts', safeId(c.email.toLowerCase())), clean(c)) },
  async deleteContact(uid, id) { await deleteDoc(doc(db, 'users', uid, 'contacts', id)) },

  // ----- היסטוריית שליחות -----
  async addSent(uid, entry) { await addDoc(collection(db, 'users', uid, 'sent'), clean(entry)) },
  async listSent(uid) { return rows(await getDocs(query(collection(db, 'users', uid, 'sent'), orderBy('at', 'desc'), limit(200)))) },

  // ----- מנהל -----
  async listUsers() { return rows(await getDocs(collection(db, 'users'))) },
  async listAllInvoices() {
    const snap = await getDocs(collectionGroup(db, 'invoices'));
    return snap.docs.map(d => ({ id: d.id, uid: d.ref.parent.parent.id, ...d.data() }));
  },
  async listAllSent() {
    const snap = await getDocs(collectionGroup(db, 'sent'));
    return snap.docs.map(d => ({ id: d.id, uid: d.ref.parent.parent.id, ...d.data() }));
  }
};
window.dispatchEvent(new Event('backend-ready'));

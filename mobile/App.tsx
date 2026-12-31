// רוטמן – כל החשבוניות במקום אחד. המסכים: חשבוניות, מקורות, נמענים, נשלחו.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Modal, Platform, Pressable, ScrollView, SectionList, StatusBar,
  StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import * as DocumentPicker from 'expo-document-picker';
import * as MailComposer from 'expo-mail-composer';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { ShareIntentProvider, useShareIntentContext } from 'expo-share-intent';

import { C, fmtDate, ils, monthName, row, rtl, shortDate } from './src/theme';
import { db, deleteFile, storeBase64, uid, type Contact, type Invoice, type SendLog, type Settings } from './src/storage';
import { PdfReader, type PdfReaderHandle } from './src/PdfReader';
import { fromLocalFile, gmailConnect, gmailDisconnect, gmailReady, gmailScan, whatsappConnect, whatsappScan, type Incoming } from './src/sources';
// @ts-ignore – קוד JS משותף עם האתר
import { guessVendor, parseInvoice } from './src/parser';

type Tab = 'inv' | 'src' | 'ppl' | 'log';
type Filter = 'all' | 'unsent' | 'expense' | 'income' | 'alloc';

export default function App() {
  return (
    <ShareIntentProvider>
      <Main />
    </ShareIntentProvider>
  );
}

function Main() {
  const reader = useRef<PdfReaderHandle>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [sends, setSends] = useState<SendLog[]>([]);
  const [settings, setSettings] = useState<Settings>({});
  const [tab, setTab] = useState<Tab>('inv');
  const [filter, setFilter] = useState<Filter>('all');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [editing, setEditing] = useState<Invoice | null>(null);
  const [sending, setSending] = useState(false);
  const [addingPerson, setAddingPerson] = useState(false);
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();

  const say = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(null), 3800); }, []);

  const reload = useCallback(async () => {
    const [i, c, s, st] = await Promise.all([db.invoices(), db.contacts(), db.sends(), db.settings()]);
    i.sort((a, b) => (b.date || b.addedAt).localeCompare(a.date || a.addedAt));
    setInvoices(i); setContacts(c); setSends(s); setSettings(st);
  }, []);
  useEffect(() => { reload(); }, [reload]);

  // קליטה: קורא כל קובץ, שומר אותו בטלפון ומוסיף לרשימה
  const ingest = useCallback(async (items: Incoming[]) => {
    if (!items.length) return 0;
    const list = await db.invoices();
    const seen = await db.seen();
    const dirMemo: Record<string, 'expense' | 'income'> = {};
    list.forEach((i) => (dirMemo[i.vendor] = i.direction));
    let added = 0;
    for (const it of items) {
      if (seen.has(it.sourceKey)) continue;
      setBusy(`קורא ${added + 1} מתוך ${items.length}…`);
      const isPdf = it.mimeType === 'application/pdf' || /\.pdf$/i.test(it.name);
      let fields: any = {}, vendor = it.hint || it.name.replace(/\.[a-z0-9]+$/i, ''), readable = false;
      if (isPdf) {
        try {
          const lines = await reader.current!.read(it.base64);
          if (lines.length) { fields = parseInvoice(lines); vendor = guessVendor(lines, vendor); readable = true; }
        } catch {}
      }
      const fileUri = await storeBase64(it.base64, it.name);
      list.push({
        id: uid(), source: it.source, sourceKey: it.sourceKey, vendor, direction: dirMemo[vendor] || 'expense',
        type: fields.type ?? null, number: fields.number ?? null, date: fields.date ?? (it.receivedAt?.slice(0, 10) || null),
        total: fields.total ?? null, vat: fields.vat ?? null, before: fields.before ?? null, withholding: fields.withholding ?? null,
        allocation: fields.allocation ?? null, needsAlloc: !!fields.needsAlloc,
        fileName: it.name, fileUri, mimeType: isPdf ? 'application/pdf' : it.mimeType, readable,
        addedAt: new Date().toISOString(), sentTo: [],
      });
      seen.add(it.sourceKey);
      added++;
    }
    await db.saveInvoices(list); await db.saveSeen(seen);
    setBusy(null); await reload();
    return added;
  }, [reload]);

  // קבצים ששותפו לאפליקציה מוואטסאפ, מהמייל או מכל מקום אחר
  useEffect(() => {
    if (!hasShareIntent || !shareIntent?.files?.length) return;
    (async () => {
      try {
        const items = await Promise.all(shareIntent.files!.map((f: any) => fromLocalFile(f.path, f.fileName || 'document.pdf', f.mimeType)));
        const n = await ingest(items);
        say(n ? `נוספו ${n} מסמכים.` : 'המסמך כבר נמצא ברשימה.');
        setTab('inv');
      } catch { setBusy(null); say('לא הצלחתי לקרוא את הקובץ ששותף.'); }
      resetShareIntent();
    })();
  }, [hasShareIntent, shareIntent, ingest, resetShareIntent, say]);

  const pickFiles = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], multiple: true, copyToCacheDirectory: true });
    if (r.canceled) return;
    try {
      const items = await Promise.all(r.assets.map((a) => fromLocalFile(a.uri, a.name, a.mimeType || '')));
      const n = await ingest(items);
      say(n ? `נוספו ${n} מסמכים.` : 'המסמכים כבר נמצאים ברשימה.');
    } catch { setBusy(null); say('לא הצלחתי לקרוא את הקובץ.'); }
  };

  const saveSettings = async (patch: Partial<Settings>) => {
    const s = { ...(await db.settings()), ...patch };
    await db.saveSettings(s); setSettings(s);
  };

  // סריקה של כל המקורות המחוברים
  const scanAll = async () => {
    let total = 0;
    const seen = await db.seen();
    try {
      if (settings.gmailEmail) {
        setBusy('מחפש חשבוניות במייל…');
        const items = await gmailScan(seen, (n) => setBusy(`מוריד מהמייל: ${n}`));
        total += await ingest(items);
        await saveSettings({ lastGmailScan: new Date().toISOString() });
      }
      if (settings.whatsappDir) {
        setBusy('מחפש בתיקיית וואטסאפ…');
        const items = await whatsappScan(settings.whatsappDir, await db.seen());
        total += await ingest(items);
        await saveSettings({ lastWhatsappScan: new Date().toISOString() });
      }
      setBusy(null);
      if (!settings.gmailEmail && !settings.whatsappDir) { setTab('src'); say('קודם מחברים מקור: Gmail או תיקיית וואטסאפ.'); return; }
      say(total ? `נמצאו ${total} מסמכים חדשים.` : 'אין מסמכים חדשים.');
    } catch (e: any) {
      setBusy(null);
      if (String(e?.message).includes('not-signed-in')) { await saveSettings({ gmailEmail: undefined }); say('החיבור ל-Gmail פג. מחברים שוב במסך מקורות.'); }
      else say('הסריקה נעצרה. בדוק את החיבור לאינטרנט ונסה שוב.');
    }
  };

  /* ---------- רשימה מסוננת, מקובצת לפי חודש ---------- */
  const visible = useMemo(() => invoices.filter((i) =>
    filter === 'all' || (filter === 'unsent' && !i.sentTo.length) || filter === i.direction || (filter === 'alloc' && i.needsAlloc)), [invoices, filter]);
  const sections = useMemo(() => {
    const m = new Map<string, Invoice[]>();
    visible.forEach((i) => { const k = (i.date || '').slice(0, 7); m.set(k, [...(m.get(k) || []), i]); });
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([k, data]) => ({
      key: k, title: monthName(k), data,
      total: data.reduce((a, i) => a + (i.direction === 'expense' ? +(i.total || 0) : 0), 0),
      income: data.reduce((a, i) => a + (i.direction === 'income' ? +(i.total || 0) : 0), 0),
    }));
  }, [visible]);

  const thisMonth = new Date().toISOString().slice(0, 7);
  const monthItems = invoices.filter((i) => (i.date || i.addedAt).startsWith(thisMonth));
  const monthExp = monthItems.filter((i) => i.direction === 'expense').reduce((a, i) => a + (+(i.total || 0)), 0);
  const monthInc = monthItems.filter((i) => i.direction === 'income').reduce((a, i) => a + (+(i.total || 0)), 0);
  const unsent = invoices.filter((i) => !i.sentTo.length).length;
  const missingAlloc = invoices.filter((i) => i.needsAlloc).length;
  const selTotal = invoices.filter((i) => sel.has(i.id)).reduce((a, i) => a + (+(i.total || 0)), 0);

  const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  /* ---------- עריכה ומחיקה ---------- */
  const saveInvoice = async (inv: Invoice) => {
    const list = (await db.invoices()).map((i) => (i.id === inv.id ? inv : i));
    // הבחירה בין הכנסה להוצאה נזכרת לכל עסק
    list.forEach((i) => { if (i.vendor === inv.vendor) i.direction = inv.direction; });
    await db.saveInvoices(list); setEditing(null); await reload(); say('נשמר.');
  };
  const removeInvoice = (inv: Invoice) => Alert.alert('מחיקת מסמך', 'למחוק את המסמך מהטלפון?', [
    { text: 'ביטול', style: 'cancel' },
    { text: 'מחיקה', style: 'destructive', onPress: async () => {
      deleteFile(inv.fileUri);
      await db.saveInvoices((await db.invoices()).filter((i) => i.id !== inv.id));
      setSel((s) => { const n = new Set(s); n.delete(inv.id); return n; });
      setEditing(null); await reload(); say('נמחק.');
    } },
  ]);

  /* ---------- שליחה ---------- */
  const markSent = async (names: string[], items: Invoice[]) => {
    const at = new Date().toISOString();
    const ids = new Set(items.map((i) => i.id));
    const list = (await db.invoices()).map((i) => ids.has(i.id) ? { ...i, sentTo: [...new Set([...i.sentTo, ...(names.length ? names : ['שיתוף'])])], sentAt: at } : i);
    await db.saveInvoices(list);
    const log = [{ id: uid(), at, to: names, count: items.length, total: items.reduce((a, i) => a + (+(i.total || 0)), 0) }, ...(await db.sends())];
    await db.saveSends(log);
    setSel(new Set()); setSending(false); await reload();
  };

  const summaryCsv = (items: Invoice[]) => {
    const head = ['שם העסק', 'סוג', 'מספר', 'תאריך', 'סכום כולל', 'מע"מ', 'ניכוי במקור', 'מספר הקצאה', 'הכנסה/הוצאה'];
    const rows = items.map((i) => [i.vendor, i.type, i.number, fmtDate(i.date), i.total, i.vat, i.withholding, i.allocation, i.direction === 'income' ? 'הכנסה' : 'הוצאה']);
    const csv = [head, ...rows].map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const f = new File(Paths.cache, 'סיכום-חשבוניות.csv');
    if (f.exists) f.delete();
    f.create(); f.write('\ufeff' + csv);
    return f.uri;
  };

  const sendMail = async (to: Contact[], withCsv: boolean, note: string) => {
    const items = invoices.filter((i) => sel.has(i.id));
    if (!(await MailComposer.isAvailableAsync())) { say('לא נמצאה אפליקציית מייל בטלפון.'); return; }
    const month = monthName(new Date().toISOString().slice(0, 7));
    const attachments = items.map((i) => i.fileUri);
    if (withCsv) attachments.push(summaryCsv(items));
    const r = await MailComposer.composeAsync({
      recipients: to.map((c) => c.email).filter(Boolean),
      subject: `חשבוניות – ${month}`,
      body: note || `שלום,\nמצורפות ${items.length === 1 ? 'החשבונית' : items.length + ' חשבוניות'} (${ils(items.reduce((a, i) => a + (+(i.total || 0)), 0))}).\nתודה`,
      attachments,
    });
    // באנדרואיד אין דרך לדעת אם המייל נשלח בפועל, ולכן מסמנים אחרי שהמייל נפתח
    if (r.status !== 'cancelled') { await markSent(to.map((c) => c.name), items); say('המייל נפתח עם הקבצים. החשבוניות סומנו "נשלח".'); }
  };

  const shareOne = async () => {
    const items = invoices.filter((i) => sel.has(i.id));
    if (items.length !== 1) { say('בוואטסאפ שולחים מסמך אחד בכל פעם. לכמה מסמכים, שלח במייל.'); return; }
    await Sharing.shareAsync(items[0].fileUri, { mimeType: items[0].mimeType, dialogTitle: 'שליחת חשבונית' });
    await markSent([], items);
  };

  const addContact = async (c: Omit<Contact, 'id'>) => {
    const list = [...(await db.contacts()), { ...c, id: uid() }];
    await db.saveContacts(list); setContacts(list); setAddingPerson(false);
  };
  const removeContact = (c: Contact) => Alert.alert('הסרת נמען', `להסיר את ${c.name}?`, [
    { text: 'ביטול', style: 'cancel' },
    { text: 'הסרה', style: 'destructive', onPress: async () => { const l = contacts.filter((x) => x.id !== c.id); await db.saveContacts(l); setContacts(l); } },
  ]);

  /* ---------- מסכים ---------- */
  const top = (StatusBar.currentHeight || 24) + 8;

  return (
    <View style={[s.app, { paddingTop: top }]}>
      <ExpoStatusBar style="dark" />
      <PdfReader ref={reader} />

      <View style={[row, s.header]}>
        <Text style={s.brand}>רוטמן</Text>
        <Text style={s.headerNote}>{invoices.length ? `${invoices.length} מסמכים · ${unsent} לא נשלחו` : ''}</Text>
      </View>

      {tab === 'inv' && (
        <SectionList
          sections={sections}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ paddingBottom: 160 }}
          stickySectionHeadersEnabled={false}
          ListHeaderComponent={
            <View>
              <View style={s.hero}>
                <Text style={s.heroLabel}>{monthName(thisMonth)}</Text>
                <Text style={s.heroBig}>{ils(monthExp)}</Text>
                <Text style={s.heroSub}>הוצאות החודש · הכנסות {ils(monthInc)}</Text>
                <View style={[row, { gap: 10, marginTop: 16 }]}>
                  <Pressable style={s.heroBtn} onPress={scanAll} accessibilityRole="button">
                    <Text style={s.heroBtnText}>סריקה עכשיו</Text>
                  </Pressable>
                  <Pressable style={[s.heroBtn, s.heroBtnQuiet]} onPress={pickFiles} accessibilityRole="button">
                    <Text style={[s.heroBtnText, { color: '#fff' }]}>הוספת קובץ</Text>
                  </Pressable>
                </View>
              </View>
              {missingAlloc > 0 && (
                <Pressable onPress={() => setFilter('alloc')} style={s.warn}>
                  <Text style={[rtl, s.warnText]}>{missingAlloc === 1 ? 'חשבונית אחת' : `${missingAlloc} חשבוניות`} מעל 5,000 ₪ בלי מספר הקצאה. כדאי לבקש מהספק.</Text>
                </Pressable>
              )}
              <View style={[row, s.chips]}>
                {([['all', 'הכל'], ['unsent', 'לא נשלחו'], ['expense', 'הוצאות'], ['income', 'הכנסות']] as [Filter, string][]).map(([k, label]) => (
                  <Pressable key={k} onPress={() => setFilter(k)} style={[s.chip, filter === k && s.chipOn]} accessibilityRole="button" accessibilityState={{ selected: filter === k }}>
                    <Text style={[s.chipText, filter === k && { color: '#fff' }]}>{label}</Text>
                  </Pressable>
                ))}
                {filter === 'alloc' && <Pressable onPress={() => setFilter('all')} style={[s.chip, s.chipOn]}><Text style={[s.chipText, { color: '#fff' }]}>חסר מספר הקצאה ✕</Text></Pressable>}
              </View>
            </View>
          }
          renderSectionHeader={({ section }) => (
            <View style={[row, s.secHead]}>
              <Text style={s.secTitle}>{section.title}</Text>
              <Text style={s.secTotal}>{ils(section.total)}{section.income ? ` · הכנסות ${ils(section.income)}` : ''}</Text>
            </View>
          )}
          renderItem={({ item }) => <Slip inv={item} picked={sel.has(item.id)} onPick={() => toggle(item.id)} onOpen={() => setEditing(item)} />}
          ListEmptyComponent={<Empty onConnect={() => setTab('src')} onPick={pickFiles} hasAny={invoices.length > 0} />}
        />
      )}

      {tab === 'src' && (
        <ScrollView contentContainerStyle={s.panel}>
          <Text style={[rtl, s.h2]}>מאיפה מגיעות החשבוניות</Text>
          <Text style={[rtl, s.p]}>אחרי שמחברים, לוחצים "סריקה עכשיו" במסך החשבוניות. החשבוניות נקראות ונשמרות בטלפון בלבד.</Text>

          <SourceCard
            color={C.gmail} letter="G" title="Gmail"
            status={settings.gmailEmail ? `מחובר: ${settings.gmailEmail}` : gmailReady ? 'לא מחובר' : 'החיבור יופעל בקרוב'}
            detail="קורא רק הודעות עם קובץ PDF ומילים כמו חשבונית, קבלה או invoice. הרשאה לקריאה בלבד."
            action={settings.gmailEmail ? 'ניתוק' : 'חיבור Gmail'} quiet={!!settings.gmailEmail}
            disabled={!gmailReady && !settings.gmailEmail}
            onPress={async () => {
              if (settings.gmailEmail) { await gmailDisconnect(); await saveSettings({ gmailEmail: undefined }); say('Gmail נותק, וההרשאה בוטלה.'); return; }
              try { const email = await gmailConnect(); if (email) { await saveSettings({ gmailEmail: email }); say('Gmail מחובר. אפשר לסרוק.'); } }
              catch { say('החיבור ל-Gmail לא הצליח.'); }
            }}
          />
          {Platform.OS === 'android' && (
            <SourceCard
              color={C.whatsapp} letter="W" title="תיקיית וואטסאפ"
              status={settings.whatsappDir ? 'מחובר' : 'לא מחובר'}
              detail='ייפתח בורר התיקיות של אנדרואיד על "WhatsApp Documents". מאשרים "שימוש בתיקייה הזו", והאפליקציה תקרא משם רק קובצי PDF.'
              action={settings.whatsappDir ? 'ניתוק' : 'חיבור התיקייה'} quiet={!!settings.whatsappDir}
              onPress={async () => {
                if (settings.whatsappDir) { await saveSettings({ whatsappDir: undefined }); say('התיקייה נותקה.'); return; }
                const uri = await whatsappConnect();
                if (uri) { await saveSettings({ whatsappDir: uri }); say('התיקייה מחוברת. אפשר לסרוק.'); }
              }}
            />
          )}
          <SourceCard
            color={C.share} letter="↓" title="שיתוף קובץ"
            status="תמיד פעיל"
            detail='בכל אפליקציה לוחצים "שתף" על חשבונית ובוחרים "רוטמן". אפשר גם להוסיף קובץ מהטלפון.'
            action="הוספת קובץ" onPress={pickFiles}
          />
        </ScrollView>
      )}

      {tab === 'ppl' && (
        <ScrollView contentContainerStyle={s.panel}>
          <Text style={[rtl, s.h2]}>למי שולחים</Text>
          <Text style={[rtl, s.p]}>רואה החשבון, הנהלת החשבונות או שותף. בכל שליחה בוחרים את מי לצרף.</Text>
          {contacts.map((c) => (
            <View key={c.id} style={[row, s.card]}>
              <View style={{ flex: 1 }}>
                <Text style={[rtl, s.cardTitle]}>{c.name}</Text>
                <Text style={[rtl, s.cardSub]}>{c.email || c.phone}</Text>
              </View>
              <Pressable onPress={() => removeContact(c)} hitSlop={10}><Text style={s.link}>הסרה</Text></Pressable>
            </View>
          ))}
          <Pressable style={s.btnGhost} onPress={() => setAddingPerson(true)}><Text style={s.btnGhostText}>הוספת נמען</Text></Pressable>
        </ScrollView>
      )}

      {tab === 'log' && (
        <ScrollView contentContainerStyle={s.panel}>
          <Text style={[rtl, s.h2]}>מה נשלח</Text>
          {!sends.length && <Text style={[rtl, s.p]}>כל שליחה תירשם כאן, עם התאריך, הנמען והסכום.</Text>}
          {sends.map((l) => (
            <View key={l.id} style={s.card}>
              <Text style={[rtl, s.cardTitle]}>{l.to.join(', ') || 'שיתוף'}</Text>
              <Text style={[rtl, s.cardSub]}>{new Date(l.at).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' })} · {l.count} מסמכים · {ils(l.total)}</Text>
            </View>
          ))}
        </ScrollView>
      )}

      {sel.size > 0 && tab === 'inv' ? (
        <View style={[row, s.selBar]}>
          <Text style={s.selText}>נבחרו {sel.size} · {ils(selTotal)}</Text>
          <Pressable onPress={() => setSel(new Set())} hitSlop={8}><Text style={[s.link, { color: '#fff', marginHorizontal: 12 }]}>ביטול</Text></Pressable>
          <Pressable style={s.selBtn} onPress={() => setSending(true)}><Text style={s.selBtnText}>שליחה</Text></Pressable>
        </View>
      ) : null}

      <View style={[row, s.tabs]} accessibilityRole="tablist">
        {([['inv', 'חשבוניות'], ['src', 'מקורות'], ['ppl', 'נמענים'], ['log', 'נשלחו']] as [Tab, string][]).map(([k, label]) => (
          <Pressable key={k} style={s.tab} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }}>
            <View style={[s.tabDot, tab === k && { backgroundColor: C.carbon }]} />
            <Text style={[s.tabText, tab === k && { color: C.carbon, fontWeight: '700' }]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {editing && <EditSheet inv={editing} onClose={() => setEditing(null)} onSave={saveInvoice} onDelete={removeInvoice} />}
      {sending && <SendSheet count={sel.size} contacts={contacts} onClose={() => setSending(false)} onMail={sendMail} onShare={shareOne} onAddPerson={() => { setSending(false); setAddingPerson(true); }} />}
      {addingPerson && <PersonSheet onClose={() => setAddingPerson(false)} onSave={addContact} />}

      {busy && (
        <View style={s.busy}><ActivityIndicator color={C.carbon} size="large" /><Text style={s.busyText}>{busy}</Text></View>
      )}
      {toast && <View style={s.toast}><Text style={s.toastText}>{toast}</Text></View>}
    </View>
  );
}

/* ---------------- רכיבים ---------------- */

const SRC = { gmail: { c: C.gmail, l: 'G' }, whatsapp: { c: C.whatsapp, l: 'W' }, share: { c: C.share, l: '↓' } } as const;

function Slip({ inv, picked, onPick, onOpen }: { inv: Invoice; picked: boolean; onPick: () => void; onOpen: () => void }) {
  const src = SRC[inv.source];
  return (
    <View style={[row, s.slip, picked && s.slipPicked]}>
      <Pressable onPress={onPick} hitSlop={12} style={[s.pick, picked && s.pickOn]} accessibilityRole="checkbox" accessibilityState={{ checked: picked }} accessibilityLabel={`בחירת ${inv.vendor}`}>
        {picked && <Text style={s.pickMark}>✓</Text>}
      </Pressable>
      <Pressable onPress={onOpen} onLongPress={onPick} style={[row, { flex: 1, gap: 12 }]} accessibilityRole="button"
        accessibilityLabel={`${inv.vendor}, ${ils(inv.total)}, ${inv.direction === 'income' ? 'הכנסה' : 'הוצאה'}, ${fmtDate(inv.date)}${inv.sentTo.length ? ', נשלח' : ''}${inv.needsAlloc ? ', חסר מספר הקצאה' : ''}`}
        accessibilityHint="פותח את פרטי המסמך">
      <View style={[s.tile, { backgroundColor: src.c }]} importantForAccessibility="no-hide-descendants"><Text style={s.tileText}>{src.l}</Text></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[rtl, s.vendor]} numberOfLines={1}>{inv.vendor}</Text>
        <Text style={[rtl, s.meta]} numberOfLines={1}>{shortDate(inv.date)} · {inv.type || 'מסמך'}{inv.number ? ` ${inv.number}` : ''}</Text>
        <View style={[row, { gap: 6, marginTop: 4 }]}>
          {!!inv.sentTo.length && <Text style={s.stamp}>נשלח ל{inv.sentTo[0]}</Text>}
          {inv.needsAlloc && <Text style={[s.stamp, { borderColor: C.stamp, color: C.stamp }]}>חסר מספר הקצאה</Text>}
          {!inv.readable && <Text style={[s.stamp, { borderColor: C.mute, color: C.mute }]}>להשלים סכום</Text>}
        </View>
      </View>
      <View style={{ alignItems: 'flex-start' }}>
        <Text style={s.amount}>{ils(inv.total)}</Text>
        <Text style={[s.dir, inv.direction === 'income' && { color: C.income }]}>{inv.direction === 'income' ? 'הכנסה' : 'הוצאה'}</Text>
      </View>
      </Pressable>
    </View>
  );
}

function Empty({ onConnect, onPick, hasAny }: { onConnect: () => void; onPick: () => void; hasAny: boolean }) {
  if (hasAny) return <View style={s.empty}><Text style={[rtl, s.h3]}>אין מסמכים בסינון הזה</Text><Text style={[rtl, s.p]}>אפשר לבחור "הכל".</Text></View>;
  return (
    <View style={s.empty}>
      <Text style={[rtl, s.h3]}>עוד אין כאן חשבוניות</Text>
      <Text style={[rtl, s.p]}>מחברים את Gmail או את תיקיית וואטסאפ, ולוחצים "סריקה עכשיו". אפשר גם לשתף לכאן קובץ מכל אפליקציה.</Text>
      <View style={[row, { gap: 10, marginTop: 14 }]}>
        <Pressable style={s.btn} onPress={onConnect}><Text style={s.btnText}>חיבור מקור</Text></Pressable>
        <Pressable style={s.btnGhost} onPress={onPick}><Text style={s.btnGhostText}>הוספת קובץ</Text></Pressable>
      </View>
    </View>
  );
}

function SourceCard(p: { color: string; letter: string; title: string; status: string; detail: string; action: string; onPress: () => void; disabled?: boolean; quiet?: boolean }) {
  return (
    <View style={s.card}>
      <View style={[row, { gap: 12 }]}>
        <View style={[s.tile, { backgroundColor: p.color, width: 44, height: 44 }]}><Text style={[s.tileText, { fontSize: 18 }]}>{p.letter}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={[rtl, s.cardTitle]}>{p.title}</Text>
          <Text style={[rtl, s.cardSub]}>{p.status}</Text>
        </View>
      </View>
      <Text style={[rtl, s.p, { marginTop: 10 }]}>{p.detail}</Text>
      <Pressable style={[p.quiet ? s.btnGhost : s.btn, { marginTop: 12, alignSelf: 'flex-end' }, p.disabled && { opacity: 0.45 }]} onPress={p.onPress} disabled={p.disabled}>
        <Text style={p.quiet ? s.btnGhostText : s.btnText}>{p.action}</Text>
      </Pressable>
    </View>
  );
}

function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={s.sheet}>
        <View style={s.grip} />
        <Text style={[rtl, s.h2]}>{title}</Text>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 16 }}>{children}</ScrollView>
        {footer && <View style={[row, s.sheetFoot]}>{footer}</View>}
      </View>
    </Modal>
  );
}

function Field({ label, value, onChange, keyboard, ltr }: { label: string; value: string; onChange: (v: string) => void; keyboard?: 'decimal-pad' | 'number-pad' | 'email-address' | 'phone-pad'; ltr?: boolean }) {
  return (
    <View style={{ marginTop: 12 }}>
      <Text style={[rtl, s.label]}>{label}</Text>
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} keyboardType={keyboard} style={[s.input, ltr ? { textAlign: 'left' } : rtl]} placeholderTextColor={C.mute} />
    </View>
  );
}

function EditSheet({ inv, onClose, onSave, onDelete }: { inv: Invoice; onClose: () => void; onSave: (i: Invoice) => void; onDelete: (i: Invoice) => void }) {
  const [f, setF] = useState({
    vendor: inv.vendor, type: inv.type || '', number: inv.number || '', date: inv.date ? fmtDate(inv.date) : '',
    total: inv.total?.toString() || '', vat: inv.vat?.toString() || '', allocation: inv.allocation || '', income: inv.direction === 'income',
  });
  const n = (v: string) => (v.trim() === '' ? null : Number(v.replace(/[,₪\s]/g, '')));
  const toIso = (d: string) => { const m = d.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/); return m ? `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; };
  const save = () => {
    const total = n(f.total);
    onSave({ ...inv, vendor: f.vendor.trim() || inv.vendor, type: f.type.trim() || null, number: f.number.trim() || null, date: toIso(f.date),
      total, vat: n(f.vat), allocation: f.allocation.trim() || null, direction: f.income ? 'income' : 'expense', readable: inv.readable || total != null,
      needsAlloc: /חשבונית מס/.test(f.type) && !f.allocation.trim() && !!total && total / 1.18 > 5000 });
  };
  return (
    <Sheet title="פרטי המסמך" onClose={onClose} footer={<>
      <Pressable style={s.btn} onPress={save}><Text style={s.btnText}>שמירה</Text></Pressable>
      <Pressable style={s.btnGhost} onPress={() => Sharing.shareAsync(inv.fileUri, { mimeType: inv.mimeType })}><Text style={s.btnGhostText}>פתיחת הקובץ</Text></Pressable>
      <Pressable style={s.btnDanger} onPress={() => onDelete(inv)}><Text style={s.btnDangerText}>מחיקה</Text></Pressable>
    </>}>
      <View style={[row, s.big]}>
        <Text style={s.bigAmount}>{ils(n(f.total))}</Text>
      </View>
      <Field label="שם העסק" value={f.vendor} onChange={(v) => setF({ ...f, vendor: v })} />
      <View style={[row, s.switchRow]}>
        <Text style={[rtl, s.label, { flex: 1 }]}>זו הכנסה (לא הוצאה)</Text>
        <Switch accessibilityLabel="זו הכנסה" value={f.income} onValueChange={(v) => setF({ ...f, income: v })} trackColor={{ true: C.income, false: C.rule }} />
      </View>
      <Field label="סכום כולל" value={f.total} onChange={(v) => setF({ ...f, total: v })} keyboard="decimal-pad" ltr />
      <Field label="מע״מ" value={f.vat} onChange={(v) => setF({ ...f, vat: v })} keyboard="decimal-pad" ltr />
      <Field label="תאריך (יום.חודש.שנה)" value={f.date} onChange={(v) => setF({ ...f, date: v })} ltr />
      <Field label="סוג מסמך" value={f.type} onChange={(v) => setF({ ...f, type: v })} />
      <Field label="מספר מסמך" value={f.number} onChange={(v) => setF({ ...f, number: v })} keyboard="number-pad" ltr />
      <Field label="מספר הקצאה" value={f.allocation} onChange={(v) => setF({ ...f, allocation: v })} keyboard="number-pad" ltr />
      <Text style={[rtl, s.cardSub, { marginTop: 10 }]}>{inv.fileName}</Text>
    </Sheet>
  );
}

function SendSheet({ count, contacts, onClose, onMail, onShare, onAddPerson }: {
  count: number; contacts: Contact[]; onClose: () => void; onMail: (to: Contact[], csv: boolean, note: string) => void; onShare: () => void; onAddPerson: () => void;
}) {
  const [to, setTo] = useState<Set<string>>(new Set(contacts.length === 1 ? [contacts[0].id] : []));
  const [csv, setCsv] = useState(true);
  const [note, setNote] = useState('');
  return (
    <Sheet title={count === 1 ? 'שליחת חשבונית' : `שליחת ${count} חשבוניות`} onClose={onClose} footer={<>
      <Pressable style={[s.btn, { flex: 1, alignItems: 'center' }]} onPress={() => onMail(contacts.filter((c) => to.has(c.id)), csv, note)}><Text style={s.btnText}>פתיחת המייל עם הקבצים</Text></Pressable>
      <Pressable style={s.btnGhost} onPress={onShare}><Text style={s.btnGhostText}>וואטסאפ</Text></Pressable>
    </>}>
      <Text style={[rtl, s.p]}>בוחרים נמען. המייל ייפתח עם הנמען, הנושא והקבצים מצורפים, ונשאר רק ללחוץ "שלח".</Text>
      {contacts.map((c) => {
        const on = to.has(c.id);
        return (
          <Pressable key={c.id} onPress={() => setTo((t) => { const n = new Set(t); on ? n.delete(c.id) : n.add(c.id); return n; })} style={[row, s.card, on && s.slipPicked]}>
            <View style={[s.pick, on && s.pickOn]}>{on && <Text style={s.pickMark}>✓</Text>}</View>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={[rtl, s.cardTitle]}>{c.name}</Text>
              <Text style={[rtl, s.cardSub]}>{c.email || c.phone}</Text>
            </View>
          </Pressable>
        );
      })}
      <Pressable onPress={onAddPerson} style={{ marginTop: 8 }}><Text style={[rtl, s.link]}>+ הוספת נמען</Text></Pressable>
      <View style={[row, s.switchRow]}>
        <Text style={[rtl, s.label, { flex: 1 }]}>לצרף טבלת סיכום (נפתחת באקסל)</Text>
        <Switch accessibilityLabel="לצרף טבלת סיכום" value={csv} onValueChange={setCsv} trackColor={{ true: C.carbon, false: C.rule }} />
      </View>
      <Field label="הודעה (לא חובה)" value={note} onChange={setNote} />
    </Sheet>
  );
}

function PersonSheet({ onClose, onSave }: { onClose: () => void; onSave: (c: Omit<Contact, 'id'>) => void }) {
  const [f, setF] = useState({ name: '', email: '', phone: '' });
  return (
    <Sheet title="נמען חדש" onClose={onClose}>
      <Field label="שם" value={f.name} onChange={(v) => setF({ ...f, name: v })} />
      <Field label="מייל" value={f.email} onChange={(v) => setF({ ...f, email: v.trim().toLowerCase() })} keyboard="email-address" ltr />
      <Field label="טלפון (לא חובה)" value={f.phone} onChange={(v) => setF({ ...f, phone: v })} keyboard="phone-pad" ltr />
      <Pressable style={[s.btn, { marginTop: 18, alignSelf: 'flex-end' }, !f.name.trim() && { opacity: 0.45 }]} disabled={!f.name.trim()} onPress={() => onSave({ name: f.name.trim(), email: f.email, phone: f.phone.trim() })}>
        <Text style={s.btnText}>שמירה</Text>
      </Pressable>
    </Sheet>
  );
}

/* ---------------- סגנונות ---------------- */

const s = StyleSheet.create({
  app: { flex: 1, backgroundColor: C.paper },
  header: { justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 10 },
  brand: { fontSize: 24, fontWeight: '800', color: C.ink },
  headerNote: { fontSize: 13, color: C.mute },

  hero: { marginHorizontal: 16, backgroundColor: C.carbon, borderRadius: 20, padding: 20 },
  heroLabel: { ...rtl, color: '#C9D3F2', fontSize: 14 },
  heroBig: { ...rtl, color: '#fff', fontSize: 40, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'] },
  heroSub: { ...rtl, color: '#C9D3F2', fontSize: 14 },
  heroBtn: { flex: 1, backgroundColor: '#fff', borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  heroBtnQuiet: { backgroundColor: 'rgba(255,255,255,0.16)' },
  heroBtnText: { color: C.carbon, fontWeight: '700', fontSize: 16 },

  warn: { marginHorizontal: 16, marginTop: 12, backgroundColor: '#FBE9E7', borderRadius: 12, padding: 12 },
  warnText: { color: C.stampInk, fontSize: 14 },
  chips: { gap: 8, paddingHorizontal: 16, paddingVertical: 14, flexWrap: 'wrap' },
  chip: { borderWidth: 1, borderColor: C.rule, backgroundColor: C.slip, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  chipOn: { backgroundColor: C.carbon, borderColor: C.carbon },
  chipText: { color: C.body, fontSize: 14 },

  secHead: { justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8 },
  secTitle: { fontSize: 16, fontWeight: '700', color: C.ink },
  secTotal: { fontSize: 14, color: C.mute, fontVariant: ['tabular-nums'] },

  slip: { gap: 12, marginHorizontal: 16, marginBottom: 8, backgroundColor: C.slip, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: 'transparent' },
  slipPicked: { borderColor: C.carbon, backgroundColor: C.carbonSoft },
  pick: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: C.control, alignItems: 'center', justifyContent: 'center' },
  pickOn: { backgroundColor: C.carbon, borderColor: C.carbon },
  pickMark: { color: '#fff', fontSize: 14, fontWeight: '800' },
  tile: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  tileText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  vendor: { fontSize: 16, fontWeight: '700', color: C.ink },
  meta: { fontSize: 13, color: C.mute, marginTop: 2 },
  stamp: { fontSize: 11, fontWeight: '700', color: C.stamp, borderWidth: 1.5, borderColor: C.stamp, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1, overflow: 'hidden' },
  amount: { fontSize: 18, fontWeight: '800', color: C.ink, fontVariant: ['tabular-nums'] },
  dir: { fontSize: 12, color: C.mute, marginTop: 2 },

  empty: { margin: 16, backgroundColor: C.slip, borderRadius: 16, padding: 20 },
  panel: { padding: 16, paddingBottom: 140 },
  h2: { fontSize: 22, fontWeight: '800', color: C.ink, marginBottom: 6 },
  h3: { fontSize: 18, fontWeight: '700', color: C.ink, marginBottom: 6 },
  p: { fontSize: 15, color: C.body, lineHeight: 22 },
  card: { backgroundColor: C.slip, borderRadius: 16, padding: 16, marginTop: 12, borderWidth: 1, borderColor: 'transparent' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: C.ink },
  cardSub: { fontSize: 13, color: C.mute, marginTop: 2 },
  link: { color: C.carbon, fontWeight: '700', fontSize: 15 },

  btn: { backgroundColor: C.carbon, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 18 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  btnGhost: { backgroundColor: C.carbonSoft, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 18, marginTop: 0 },
  btnGhostText: { color: C.carbon, fontWeight: '700', fontSize: 15 },
  btnDanger: { borderWidth: 1, borderColor: C.stamp, borderRadius: 12, paddingVertical: 11, paddingHorizontal: 18 },
  btnDangerText: { color: C.stamp, fontWeight: '700', fontSize: 15 },

  selBar: { position: 'absolute', left: 12, right: 12, bottom: 84, backgroundColor: C.ink, borderRadius: 16, padding: 12, paddingRight: 16 },
  selText: { flex: 1, color: '#fff', fontSize: 15, fontWeight: '600', textAlign: 'right' },
  selBtn: { backgroundColor: '#fff', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 18 },
  selBtnText: { color: C.ink, fontWeight: '800', fontSize: 15 },

  tabs: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.slip, borderTopWidth: 1, borderTopColor: C.rule, paddingBottom: 18, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 6 },
  tabDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'transparent', marginBottom: 4 },
  tabText: { fontSize: 14, color: C.mute },

  backdrop: { flex: 1, backgroundColor: 'rgba(26,29,31,0.45)' },
  sheet: { backgroundColor: C.slip, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 28, maxHeight: '90%' },
  sheetFoot: { gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.rule, flexWrap: 'wrap' },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: C.rule, marginBottom: 12 },
  big: { justifyContent: 'flex-start', marginBottom: 4 },
  bigAmount: { fontSize: 34, fontWeight: '800', color: C.ink, fontVariant: ['tabular-nums'] },
  label: { fontSize: 13, color: C.mute, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: C.control, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: C.ink, backgroundColor: C.paper },
  switchRow: { marginTop: 14, gap: 10 },

  busy: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(244,246,242,0.92)', alignItems: 'center', justifyContent: 'center', gap: 14 },
  busyText: { fontSize: 16, fontWeight: '600', color: C.ink },
  toast: { position: 'absolute', left: 16, right: 16, bottom: 150, backgroundColor: C.ink, borderRadius: 14, padding: 14 },
  toastText: { color: '#fff', fontSize: 15, textAlign: 'center' },
});

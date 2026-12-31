// קורא PDF בתוך הטלפון: דפדפן קטן ונסתר מריץ את pdf.js ומחזיר את שורות הטקסט.
// הקובץ לא נשלח לשום שרת. רק הספרייה עצמה נטענת מהרשת בפעם הראשונה.
import React, { forwardRef, useCallback, useImperativeHandle, useRef } from 'react';
import { View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

export type PdfReaderHandle = { read: (base64: string) => Promise<string[]> };

const HTML = `<!DOCTYPE html><html><head><meta charset="utf-8">
<script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script></head><body><script>
pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
function lines(items){var rows={};items.forEach(function(it){if(!it.str||!it.str.trim())return;var y=Math.round(it.transform[5]/2)*2;(rows[y]=rows[y]||[]).push(it)});
return Object.keys(rows).sort(function(a,b){return b-a}).map(function(y){return rows[y].sort(function(a,b){return b.transform[4]-a.transform[4]}).map(function(i){return i.str}).join(' ').replace(/\\s+/g,' ').trim()})}
function post(o){window.ReactNativeWebView.postMessage(JSON.stringify(o))}
window.readPdf=async function(id,b64){try{var bin=atob(b64),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
var doc=await pdfjsLib.getDocument({data:u}).promise,out=[];for(var n=1;n<=Math.min(doc.numPages,3);n++){var p=await doc.getPage(n);out=out.concat(lines((await p.getTextContent()).items))}
post({id:id,ok:true,lines:out})}catch(e){post({id:id,ok:false,error:String(e&&e.message||e)})}};
post({ready:true});
</script></body></html>`;

// הטיפוסים של WebView לא תואמים עדיין ל-React 19, ולכן ההמרה
const WV: any = WebView;

export const PdfReader = forwardRef<PdfReaderHandle>(function PdfReader(_, ref) {
  const web = useRef<any>(null);
  const waiting = useRef(new Map<string, { ok: (l: string[]) => void; fail: (e: Error) => void }>());
  const ready = useRef<Promise<void> | null>(null);
  const setReady = useRef<() => void>(() => {});
  if (!ready.current) ready.current = new Promise<void>((r) => (setReady.current = r));

  const onMessage = useCallback((e: WebViewMessageEvent) => {
    let m: any;
    try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
    if (m.ready) return setReady.current();
    const w = waiting.current.get(m.id);
    if (!w) return;
    waiting.current.delete(m.id);
    m.ok ? w.ok(m.lines || []) : w.fail(new Error(m.error || 'pdf'));
  }, []);

  useImperativeHandle(ref, () => ({
    async read(base64: string) {
      await Promise.race([ready.current, new Promise((_, rej) => setTimeout(() => rej(new Error('pdf-offline')), 20000))]);
      const id = Math.random().toString(36).slice(2);
      return new Promise<string[]>((ok, fail) => {
        waiting.current.set(id, { ok, fail });
        setTimeout(() => { if (waiting.current.delete(id)) fail(new Error('pdf-timeout')); }, 30000);
        web.current?.injectJavaScript(`window.readPdf(${JSON.stringify(id)}, ${JSON.stringify(base64)}); true;`);
      });
    },
  }));

  return (
    <View style={{ width: 0, height: 0, opacity: 0, position: 'absolute' }} pointerEvents="none">
      <WV
        ref={web}
        originWhitelist={['*']}
        source={{ html: HTML, baseUrl: 'https://localhost/' }}
        onMessage={onMessage}
        javaScriptEnabled
        incognito
      />
    </View>
  );
});

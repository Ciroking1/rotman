# רוטמן: צעדים להפעלה (לסיים מחר)

## מצב נוכחי (22.12.2026)
- **מוכן ונבדק** בענף `firebase-accounts`:
  - הרשמה עם Google וטופס פרטים עם אישור שמירת נתונים.
  - סריקת Gmail וקריאת הסכום, התאריך, מספר המסמך, המע"מ, הניכוי במקור ומספר ההקצאה מתוך קובצי ה-PDF.
  - בחירה של חשבוניות ושליחה לנמענים.
  - שמירת הנתונים בענן.
  - עמוד מנהל (`admin.html`).
- **תקוע:** ה-OAuth Client בפרויקט `sixth-topic-518411-u1` של app73546@gmail.com הושבת על ידי Google (`disabled_client`). צריך להקים פרויקט חדש בחשבון Google ותיק.

## מה צריך ממך (כ-5 דקות)
1. להתחבר לחשבון Google שבחרת. הכרטיסייה תופיע בצ'אט.
2. לאשר את תנאי השימוש של Google Cloud.
3. לאשר את תנאי השימוש של Firebase.
4. לאשר את מדיניות נתוני המשתמש במסך ההסכמה (Consent screen).

## מה אני עושה (אחרי ההתחברות)
1. **פרויקט חדש ב-Firebase** בכתובת console.firebase.google.com, בשם `rotman`, בלי Analytics.
2. **Authentication:** מפעיל את Google כספק התחברות, ומוסיף את `ciroking1.github.io` ל-Authorized domains.
3. **Firestore:** יוצר מסד נתונים באזור `eur3` (אירופה), במצב Production, ומדביק את התוכן של `firestore.rules`.
4. **Google Cloud של אותו פרויקט:**
   - מפעיל את Gmail API.
   - במסך ההסכמה: External, Testing, ושם האפליקציה "רוטמן פתרונות טכנולוגיים".
   - ב-Data Access מוסיף את ההרשאות `gmail.readonly` ו-`gmail.send`.
   - ב-Test users מוסיף את משתמשי הבדיקה.
5. **Firebase:** בהגדרות הפרויקט מוסיף Web app, מעתיק את ההגדרות לקובץ `config.js` ומעדכן בו את `ADMIN_EMAILS`.
6. **עדכון כתובות המנהל:** משנה גם ב-`firestore.rules` את רשימת כתובות המנהל, ומפרסם את הכללים מחדש.
7. **העלאה לאתר:** ממזג את הענף ל-`main`, ו-GitHub Pages מעלה את האתר.
8. **בדיקה מקצה לקצה:**
   - הרשמה
   - סריקה
   - שליחה לכתובת שלך
   - כניסה לעמוד המנהל

## כתובות
- אפליקציה: https://ciroking1.github.io/rotman/
- עמוד מנהל: https://ciroking1.github.io/rotman/admin.html
- דף נחיתה (ב-Claude): https://claude.ai/artifact/K4vFFu2Sww1gir4HNRyrMa
- גרסה בתוך Claude (עם קריאה חכמה של Claude): https://claude.ai/artifact/DYTErGM3HAo3TLq6PogpRu

## חשוב לדעת
- **מגבלת משתמשים:** במצב Testing יכולים להתחבר עד 100 משתמשים, ורק כאלה שנוספו ידנית ל-Test users.
- **פתיחה לציבור:** כי נתונים מ-Gmail נשמרים בשרת, פתיחה לציבור דורשת את האימות של Google ובדיקת אבטחה שנתית (CASA).
- **חשבון ותיק:** כדאי חשבון Google ותיק. חשבון חדש מגדיל את הסיכוי ש-Google יחסום שוב.

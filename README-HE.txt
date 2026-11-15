לוח דרושים - גרסת JSON ללא Firebase וללא MongoDB

קבצים:
- server.js: שרת Node.js + Express, API, אימות מנהל ושמירה לקובץ JSON.
- public/Singal-Jobs.html: האתר, כולל חיפוש וסינון.
- package.json: כולל npm start.

הרצה מקומית:
1. התקן Node.js בגרסה נתמכת (18 ומעלה).
2. פתח טרמינל בתיקיית הפרויקט והרץ: npm install
3. הגדר משתני סביבה:
   Windows PowerShell:
   $env:ADMIN_PASSWORD="סיסמה-ארוכה-של-מנהל-לפחות-12-תווים"
   $env:SESSION_SECRET="מחרוזת-אקראית-ארוכה-לפחות-32-תווים"
   $env:DATA_FILE="./data/store.json"
4. הרץ: npm start
5. פתח: http://localhost:3000/Singal-Jobs.html

פריסה ב-Render:
1. העלה את כל תוכן התיקייה ל-GitHub (כולל public/).
2. ב-Render צור Web Service שמחובר למאגר.
3. Build Command: npm install
4. Start Command: npm start
5. Environment: הוסף ADMIN_PASSWORD ו-SESSION_SECRET חזקים.
6. לשמירת מידע קבוע: הוסף Persistent Disk ל-Web Service, למשל Mount Path /var/data, והגדר DATA_FILE=/var/data/store.json.
   בלי Persistent Disk, מערכת הקבצים של Render אינה מקום לשמירה קבועה והמידע עלול להימחק בפריסה/אתחול.

אבטחה ופרטיות:
- תלמידים לא יוצרים חשבון ולא מתחברים. הם מגישים שם וטלפון.
- רק מנהל שנכנס עם הסיסמה רואה שמות, טלפונים והערות.
- השרת אינו מחזיר פרטי מגישים ללקוחות תלמידים.
- סיסמת המנהל נשמרת רק במשתנה סביבה בשרת, לא בקוד ולא בדפדפן.
- ביטול בקשה נעשה באמצעות מזהה אקראי שנשמר בדפדפן של המגיש. מחיקת נתוני הדפדפן או החלפת מכשיר עלולה למנוע ממנו לבטל; המנהל עדיין יכול לראות את הבקשה.
- מאגר תבניות אישיות נשמר בדפדפן המקומי בלבד.

הערה: לפני החלפת האתר הפעיל, בדוק את המערכת החדשה עם כמה עבודות ובקשות בדיקה. אם יש נתונים קיימים ב-Firebase, הם לא מועברים אוטומטית לקובץ JSON.

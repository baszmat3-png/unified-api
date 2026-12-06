# unified-api
Api قاعدة# unified-api

API واحد صغير تتصل به كل مواقعك، وهو يحفظ البيانات في قاعدة PostgreSQL واحدة.

## إعدادات Render

- النوع: Web Service
- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`

## متغيرات البيئة

| الاسم | القيمة |
|---|---|
| `DATABASE_URL` | رابط الاتصال الداخلي بقاعدة unified-db |
| `API_KEY` | مفتاح سري طويل تختاره أنت |
| `ALLOWED_ORIGINS` | روابط مواقعك مفصولة بفاصلة، مثل `https://huc26-hsji.onrender.com,https://lawer-9bh1.onrender.com` |

## المسارات

كل سجل يتبع موقعاً ومجموعة، مثل الموقع `huc26` والمجموعة `students`:

- `GET    /api/huc26/students` قائمة
- `POST   /api/huc26/students` إضافة (جسم الطلب JSON)
- `GET    /api/huc26/students/5` قراءة
- `PUT    /api/huc26/students/5` تعديل
- `DELETE /api/huc26/students/5` حذف
- `GET    /health` فحص التشغيل (بدون مفتاح)

كل مسار `/api` يحتاج الترويسة `x-api-key`.

## مثال من صفحة HTML

```js
const API = "https://اسم-الـAPI.onrender.com";
const KEY = "نفس قيمة API_KEY";

await fetch(`${API}/api/huc26/students`, {
  method: "POST",
  headers: { "Content-Type": "application/json", "x-api-key": KEY },
  body: JSON.stringify({ name: "علي", year: 2 }),
});
```

## تنبيه أمني

المفتاح الموضوع في صفحة عامة يراه أي شخص يفتح كود الصفحة. هذا مناسب للتجربة
والبيانات غير الحساسة فقط. للبيانات الحساسة (مثل Face-id أو الوزارة) استخدم
تسجيل دخول حقيقياً بدل مفتاح واحد مشترك.


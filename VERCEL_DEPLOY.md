# نشر المشروع على Vercel

## 1) المتطلبات

- حساب على [vercel.com](https://vercel.com)
- الريبو متاح على GitHub/GitLab/Bitbucket (استخدم زر **GitHub** في Lovable)

## 2) خطوات النشر

1. ادخل Vercel → **Add New Project** → اختار الريبو.
2. Framework Preset: **Other** (الـ `vercel.json` هيتولى الباقي).
3. Build Command: `bun run build` — Install Command: `bun install` — Output Directory: `.vercel/output`.
4. اضغط **Deploy**.

## 3) Environment Variables (مهم جدًا)

ضيف المتغيرات دي في **Project Settings → Environment Variables** قبل أول deploy:

| المتغير                         | القيمة                                                  | البيئات                          |
| ------------------------------- | ------------------------------------------------------- | -------------------------------- |
| `VITE_SUPABASE_URL`             | `https://izyolfwmqrwvyryfkrxx.supabase.co`              | Production, Preview, Development |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | (نفس القيمة الموجودة في `.env`)                         | Production, Preview, Development |
| `VITE_SUPABASE_PROJECT_ID`      | `izyolfwmqrwvyryfkrxx`                                  | Production, Preview, Development |
| `SUPABASE_URL`                  | نفس قيمة `VITE_SUPABASE_URL`                            | Production, Preview, Development |
| `SUPABASE_PUBLISHABLE_KEY`      | نفس قيمة `VITE_SUPABASE_PUBLISHABLE_KEY`                | Production, Preview, Development |
| `SUPABASE_SERVICE_ROLE_KEY`     | من Lovable Cloud → View Backend → API Keys              | Production, Preview, Development |
| `LOVABLE_API_KEY`               | من Lovable → Workspace Settings (لو بتستخدم Lovable AI) | Production                       |

> ⚠️ متضيفش `SUPABASE_SERVICE_ROLE_KEY` بـ prefix `VITE_` — ده مفتاح سري.

## 4) ملاحظات

- **Supabase Auth Redirect URLs**: في لوحة Supabase ضيف دومين Vercel (مثلاً `https://your-app.vercel.app`) ضمن **Authentication → URL Configuration → Redirect URLs** و **Site URL**.
- **Google OAuth**: حدّث **Authorized redirect URIs** في Google Cloud Console بإضافة `https://izyolfwmqrwvyryfkrxx.supabase.co/auth/v1/callback` (موجود أصلاً) ودومين Vercel.
- **Lovable preview بيفضل شغال عادي** على `.lovable.app` (Cloudflare). التعديل ده بيفعّل preset Vercel بس لما البناء يحصل برّه Lovable.
- لو ظهرت مشكلة في البناء بسبب `wrangler.jsonc` أو `src/server.ts`، ممكن تتجاهلهم — Vercel preset مش بيقراهم.

## 5) Custom Domain

بعد الـ deploy الأول، Vercel → Project → **Domains** → ضيف دومينك واتبع تعليمات DNS.

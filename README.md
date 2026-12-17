<div align="center">

# 🏋️ IronForge Gym

### A full-stack bodybuilding gym website and management platform

Bilingual (Arabic RTL / English LTR) · public marketing site · member, trainer and admin dashboards

[![.NET](https://img.shields.io/badge/.NET-9.0-512BD4?logo=dotnet&logoColor=white)](https://dotnet.microsoft.com/)
[![ASP.NET Core](https://img.shields.io/badge/ASP.NET%20Core-Web%20API-512BD4?logo=dotnet&logoColor=white)](https://learn.microsoft.com/aspnet/core)
[![Angular](https://img.shields.io/badge/Angular-21-DD0031?logo=angular&logoColor=white)](https://angular.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![SQL Server](https://img.shields.io/badge/SQL%20Server-EF%20Core%209-CC2927?logo=microsoftsqlserver&logoColor=white)](https://learn.microsoft.com/ef/core/)
[![JWT](https://img.shields.io/badge/Auth-JWT%20%2B%20Identity-000000?logo=jsonwebtokens&logoColor=white)](https://jwt.io/)

<br/>

<img src="docs/screenshots/home-en.jpg" alt="IronForge Gym home page" width="100%"/>

<br/>

[Screenshots](#-screenshots) · [Features](#-features) · [Tech stack](#-tech-stack) · [Architecture](#-architecture) · [Quick start](#-quick-start) · [Demo accounts](#-demo-accounts) · [API](#-api-overview) · [Deployment](#-production-deployment) · [العربية](#-نظرة-عامة-بالعربية)

</div>

---

## 📖 Overview

**IronForge Gym** is a complete platform for running a bodybuilding gym. It combines a modern public website that
brings in new members with dashboards for each role:

- **Members** track their subscription, workouts, nutrition and progress, and book classes.
- **Trainers** manage their assigned members and build workout and nutrition plans for them.
- **Admins** run the business: memberships, payments, content and analytics.

The whole UI works in **Arabic (RTL)** and **English (LTR)**, and you can switch languages at any time.

---

## 📸 Screenshots

### 🌐 Public website

<table>
<tr>
<td width="50%"><img src="docs/screenshots/schedule.jpg" alt="Class schedule"/><p align="center"><b>Weekly class schedule with online booking</b></p></td>
<td width="50%"><img src="docs/screenshots/plans.jpg" alt="Membership plans"/><p align="center"><b>Membership plans</b></p></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/trainers.jpg" alt="Trainers"/><p align="center"><b>Trainers</b></p></td>
<td width="50%"><img src="docs/screenshots/transformations.jpg" alt="Transformations"/><p align="center"><b>Before / after transformations</b></p></td>
</tr>
</table>

### 🌍 Arabic (RTL) and mobile

<table>
<tr>
<td width="70%" valign="top"><img src="docs/screenshots/home-ar.jpg" alt="Arabic home page"/><p align="center"><b>Full Arabic right-to-left layout</b></p></td>
<td width="30%" valign="top"><img src="docs/screenshots/mobile-home.jpg" alt="Mobile home page"/><p align="center"><b>Responsive on mobile</b></p></td>
</tr>
</table>

### 🛡️ Admin dashboard

<table>
<tr>
<td width="50%"><img src="docs/screenshots/admin-dashboard.jpg" alt="Admin dashboard"/><p align="center"><b>KPIs and revenue charts</b></p></td>
<td width="50%"><img src="docs/screenshots/admin-members.jpg" alt="Admin members"/><p align="center"><b>Member management</b></p></td>
</tr>
</table>

### 🙋 Member and 🧑‍🏫 trainer dashboards

<table>
<tr>
<td width="50%"><img src="docs/screenshots/member-overview.jpg" alt="Member dashboard"/><p align="center"><b>Member dashboard with renewal alert</b></p></td>
<td width="50%"><img src="docs/screenshots/member-subscription.jpg" alt="Member membership"/><p align="center"><b>Membership status and renewal</b></p></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/member-progress.jpg" alt="Member progress"/><p align="center"><b>Member progress charts</b></p></td>
<td width="50%"><img src="docs/screenshots/member-workout.jpg" alt="Member workout plan"/><p align="center"><b>Member weekly workout plan</b></p></td>
</tr>
<tr>
<td colspan="2"><img src="docs/screenshots/trainer-overview.jpg" alt="Trainer dashboard"/><p align="center"><b>Trainer dashboard</b></p></td>
</tr>
</table>

<details>
<summary><b>📜 Full home page (click to expand)</b></summary>
<br/>
<img src="docs/screenshots/home-full-en.jpg" alt="Full home page"/>
</details>

---

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

### 🌐 Public website
- Home page with hero, about, programs, trainers, plans, transformations, testimonials and blog
- Programs and trainer profiles with detail pages
- Membership plans and pricing
- Weekly class schedule with **online booking**
- Before/after **transformation gallery**
- Blog with articles
- Contact page with form, map and **WhatsApp** link
- SEO titles and meta tags on every page

</td>
<td width="50%" valign="top">

### 🙋 Member dashboard
- Membership status, remaining days and a **renewal alert** 7 days before expiry
- Subscription requests and renewals
- Today's workout and the full weekly plan
- Nutrition plan with macros
- Class booking and cancellation, limited by class capacity
- **Progress charts**: weight, body fat, measurements and photos
- Payment history, profile and password

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🧑‍🏫 Trainer dashboard
- Assigned members with progress summaries
- Member detail pages with charts
- **Workout-plan editor**: days → exercises from the library
- **Nutrition-plan editor**: meals and macros
- Weekly class schedule with rosters and **attendance**
- Editable public trainer profile

</td>
<td width="50%" valign="top">

### 🛡️ Admin dashboard
- KPIs and charts: active members, monthly revenue, new members, plan and status breakdowns, expiring memberships
- Full CRUD for members, trainers, plans, programs, exercises, classes, transformations, blog posts and testimonials
- Subscription management: create, activate, renew and cancel
- Payment recording and history
- Contact message inbox

</td>
</tr>
</table>

### 🔐 Security and cross-cutting features
- Role-based access (**Admin / Trainer / Member**) enforced in both the API and the Angular routes
- JWT access tokens with **silent refresh**, plus **refresh-token rotation and reuse detection**
- Account lockout and **rate limiting** on the auth and contact endpoints
- The same response envelope for every endpoint, global error handling, and server-side validation with translated messages
- Paging, filtering and sorting on all list endpoints
- Image uploads that check the file's content type
- An hourly background job that expires memberships automatically

---

## 🧰 Tech stack

| Layer | Technologies |
|---|---|
| **Backend** | ASP.NET Core Web API (.NET 9), Clean Architecture, EF Core 9, ASP.NET Core Identity, JWT (access + rotating refresh tokens), AutoMapper, FluentValidation, Swagger / OpenAPI |
| **Frontend** | Angular 21 (standalone components, signals, zoneless), Tailwind CSS 4, ngx-translate, Chart.js / ng2-charts |
| **Database** | SQL Server (LocalDB works for development), code-first migrations, demo seed data |
| **Testing** | End-to-end API smoke test in Bash + curl (99 checks) |

---

## 🏗 Architecture

The backend follows **Clean Architecture**: dependencies point inward, toward the domain.

```mermaid
flowchart LR
    subgraph Client
        A[Angular 21 SPA<br/>public · member · trainer · admin]
    end
    subgraph Backend [ASP.NET Core .NET 9]
        B[GymApp.API<br/>Controllers · Middleware · Auth · Swagger]
        C[GymApp.Application<br/>Services · DTOs · Validators · Mapping]
        D[GymApp.Domain<br/>Entities · Enums]
        E[GymApp.Infrastructure<br/>EF Core · Identity/JWT · Repositories · Jobs]
    end
    F[(SQL Server)]

    A -- REST / JSON + JWT --> B
    B --> C
    C --> D
    E --> C
    E --> D
    B -. DI .-> E
    E --> F
```

### Project structure

```text
Gym_Website/
├── backend/
│   ├── GymApp.sln
│   ├── src/
│   │   ├── GymApp.Domain/          # Entities, enums, roles (no dependencies)
│   │   ├── GymApp.Application/     # DTOs, validators, AutoMapper profiles, services, interfaces
│   │   ├── GymApp.Infrastructure/  # DbContext, migrations, repositories + UoW, Identity/JWT, seeding, storage, background jobs
│   │   └── GymApp.API/             # Controllers, middleware, Swagger, auth setup, wwwroot/uploads
│   └── tests/smoke-test.sh         # End-to-end API smoke test (bash + curl)
└── frontend/
    ├── public/i18n/{ar,en}.json    # Translations
    └── src/app/
        ├── core/        # API/auth/language/SEO services, interceptors, guards, models, utils
        ├── shared/      # Reusable UI components & pipes
        ├── layouts/     # Public layout (header/footer) & dashboard layout (sidebar)
        └── features/    # public, auth, member, trainer, admin, plan-editors (all lazy-loaded)
```

---

## 🚀 Quick start

### Prerequisites

| Tool | Version |
|---|---|
| .NET SDK | 9.0+ |
| Node.js | 20.19+ / 22.12+ / 24+ (needed for Angular 21) |
| SQL Server | SQL Server 2019+, Express, or **LocalDB** (included with Visual Studio) |
| EF Core CLI *(optional)* | `dotnet tool install --global dotnet-ef --version 9.0.0` |

### 1. Clone the repository

```bash
git clone https://github.com/Omar-Hassani/IronForge-Gym.git
cd IronForge-Gym
```

### 2. Configure the database

The default connection string uses **LocalDB**. To use another server, edit
`backend/src/GymApp.API/appsettings.json`:

```json
"ConnectionStrings": {
  "DefaultConnection": "Server=(localdb)\\MSSQLLocalDB;Database=IronForgeGymDb;Trusted_Connection=True;MultipleActiveResultSets=true;TrustServerCertificate=True"
}
```

<details>
<summary>Other connection string examples</summary>

```text
# SQL Server / Express with Windows authentication
Server=localhost\SQLEXPRESS;Database=IronForgeGymDb;Trusted_Connection=True;TrustServerCertificate=True

# SQL Server with a SQL login (e.g. Docker)
Server=localhost,1433;Database=IronForgeGymDb;User Id=sa;Password=Your_strong_pass1;TrustServerCertificate=True
```
</details>

### 3. Run the backend

```bash
cd backend/src/GymApp.API
dotnet run --launch-profile http
```

On startup the API **applies migrations and seeds demo data automatically**.

| URL | Description |
|---|---|
| `http://localhost:5000/api` | REST API |
| `http://localhost:5000/swagger` | Swagger UI. Click **Authorize** and paste a token from `POST /api/auth/login` |
| `http://localhost:5000/health` | Health check |

### 4. Run the frontend

```bash
cd frontend
npm install
npm start
```

Open **http://localhost:4200** 🎉

> The UI starts in Arabic (or in the browser's language). Use the language button in the header, or add `?lang=en` / `?lang=ar` to any URL.

---

## 👤 Demo accounts

These accounts are seeded automatically on the first run:

| Role | Email | Password |
|---|---|---|
| 🛡️ Admin | `admin@ironforge.gym` | `Admin@12345` |
| 🧑‍🏫 Trainer | `marcus@ironforge.gym` (also `omar@`, `sara@`, `khaled@`) | `Trainer@12345` |
| 🙋 Member | `member@ironforge.gym` | `Member@12345` |

The demo member has a plan that expires in a few days, so the renewal alert shows. The account also has a workout plan,
a nutrition plan, progress history and class bookings.

> [!WARNING]
> Before going live, change the admin password (or set `Seed:AdminPassword`), set `Seed:DemoData = false`,
> and set your own `Jwt:Secret`. The JWT secret in `appsettings.Development.json` is for local development only.

---

## ⚙️ Configuration

### Backend: `backend/src/GymApp.API/appsettings.json`

| Key | Description | Default |
|---|---|---|
| `ConnectionStrings:DefaultConnection` | SQL Server connection string | LocalDB |
| `Jwt:Secret` / `Issuer` / `Audience` | JWT signing settings (secret ≥ 32 chars, required) | dev secret in Development |
| `Jwt:AccessTokenMinutes` / `RefreshTokenDays` | Token lifetimes | 15 min / 7 days |
| `ClientApp:BaseUrl` | Frontend URL (used in password-reset links) | `http://localhost:4200` |
| `Cors:AllowedOrigins` | Origins allowed to call the API | `["http://localhost:4200"]` |
| `Email:*` | SMTP settings. When `Enabled: false`, emails are **logged** to the console instead of sent | disabled |
| `Gym:TimeZoneId` | Gym time zone, used to decide what "today" is for bookings and expiry | `Africa/Cairo` |
| `Gym:BookingWindowDays` | How many days ahead classes can be booked | 14 |
| `Gym:RenewalAlertDays` | Days before expiry when the renewal alert appears | 7 |
| `FileStorage:MaxFileSizeBytes` / `AllowedExtensions` | Upload limits (images only) | 5 MB, jpg/png/webp/gif |
| `AutoMapper:LicenseKey` | AutoMapper 15+ license key. Optional; without it, a warning is logged | empty |
| `Database:MigrateAndSeedOnStartup` | Apply migrations and seed data on startup | `true` |
| `Seed:DemoData`, `Seed:AdminEmail`, `Seed:AdminPassword` | Seeding options | demo on |
| `Swagger:Enabled` | Expose Swagger outside Development | `false` |

To set secrets without committing them:

```bash
cd backend/src/GymApp.API
dotnet user-secrets init
dotnet user-secrets set "Jwt:Secret" "<a long random string, 32+ chars>"
```

### Frontend

- `frontend/src/environments/*.ts`: `apiUrl`, `assetsUrl` (the origin that serves `/uploads`) and `currency`.
- `frontend/src/app/core/config/site.config.ts`: gym name, phone, **WhatsApp number**, email, address, map embed URL, opening hours, social links and hero images.

### Database migrations

```bash
cd backend
# Apply migrations manually
dotnet ef database update -p src/GymApp.Infrastructure -s src/GymApp.API

# Create a new migration after changing entities
dotnet ef migrations add <Name> -p src/GymApp.Infrastructure -s src/GymApp.API -o Persistence/Migrations
```

---

## 🔌 API overview

Every response uses the same envelope:

```json
{ "success": true, "message": "Optional message", "data": { }, "errors": { "field": ["message"] } }
```

List endpoints accept `pageNumber`, `pageSize` (max 100), `search`, `sortBy` and `sortDirection` (`asc`/`desc`), plus
filters for each resource. They return `{ items, pageNumber, pageSize, totalCount, totalPages, hasNextPage, hasPreviousPage }`.

| Area | Main endpoints |
|---|---|
| **Auth** | `POST /api/auth/register · login · refresh-token · logout · forgot-password · reset-password · change-password`, `GET /api/auth/me` |
| **Public** | `GET /api/trainers`, `/api/membership-plans`, `/api/programs`, `/api/classes/schedule`, `/api/transformations`, `/api/blog`, `/api/testimonials`, `POST /api/contact-messages` |
| **Member** | `/api/members/me`, `/api/subscriptions/me`, `/api/workout-plans/me[/today]`, `/api/nutrition-plans/me`, `/api/bookings[/me]`, `/api/progress[/me]`, `/api/payments/me` |
| **Trainer** | `/api/trainers/me[/dashboard\|/members\|/schedule]`, `/api/workout-plans`, `/api/nutrition-plans`, `/api/classes/{id}/roster`, `PATCH /api/bookings/{id}/attendance` |
| **Admin** | `/api/admin/dashboard`; CRUD on `members`, `trainers`, `membership-plans`, `programs`, `exercises`, `classes`, `transformations`, `blog`, `testimonials`; `/api/subscriptions` (+ `activate`, `renew`, `cancel`), `/api/payments`, `/api/contact-messages` |
| **Uploads** | `POST /api/uploads` (multipart: `file`, `folder`) → `{ url: "/uploads/<folder>/<file>" }` |

📚 Full interactive documentation is available in **Swagger** at `/swagger`.

---

## 🧪 Testing

**API smoke test**: 99 checks covering auth, permissions, CRUD, subscriptions, bookings and capacity, plans and progress.

```bash
# Start the API on a freshly seeded database first
bash backend/tests/smoke-test.sh
```

The test changes data. To get back to the clean demo state, drop the database; it is re-created and re-seeded on the next start:

```bash
cd backend
dotnet ef database drop -f -p src/GymApp.Infrastructure -s src/GymApp.API
```

**Frontend production build:**

```bash
cd frontend && npx ng build
```

---

## 🌍 Production deployment

<details open>
<summary><b>1. API</b></summary>

- Publish with `dotnet publish backend/src/GymApp.API -c Release -o ./publish` and host it on IIS, Azure App Service, Linux + Nginx or Docker.
- Set `ASPNETCORE_ENVIRONMENT=Production` and provide these as environment variables:
  `ConnectionStrings__DefaultConnection`, `Jwt__Secret`, `Cors__AllowedOrigins__0=https://your-site`,
  `ClientApp__BaseUrl=https://your-site`, and the `Email__*` settings.
- Keep `wwwroot/uploads` on persistent storage, because it holds uploaded images.
- Change the seeded admin password and set `Seed__DemoData=false`.
</details>

<details open>
<summary><b>2. Frontend</b></summary>

- Set `apiUrl` / `assetsUrl` in `src/environments/environment.ts`, then run `npx ng build`.
- Deploy `frontend/dist/frontend/browser` to any static host (Nginx, Azure Static Web Apps, Netlify, S3 + CloudFront…).
- Configure the host to rewrite unknown paths to `index.html` (SPA fallback).
</details>

**3.** Serve both over **HTTPS**.

---

## 🛠 Troubleshooting

| Problem | Fix |
|---|---|
| `Jwt:Secret must be configured` on startup | Set `Jwt:Secret` (≥ 32 chars) |
| Cannot connect to `(localdb)\MSSQLLocalDB` | Run `sqllocaldb start MSSQLLocalDB`, or point the connection string at another SQL Server |
| The browser shows CORS errors | Add the frontend origin to `Cors:AllowedOrigins` |
| The password-reset email doesn't arrive | When `Email:Enabled=false`, the reset link is printed in the API console log. Configure SMTP to send real emails |
| AutoMapper license warning in the log | Optional: add a free Community license key in `AutoMapper:LicenseKey` |
| `ng` fails with a Node version error | Use a Node version that Angular 21 supports (see the prerequisites) |
| Uploaded images don't show | Check that `assetsUrl` in the Angular environment points at the API origin |

---

## 🗺 Roadmap

- [ ] Online card payments (e.g. Paymob, Stripe) on top of the existing `Payment` entity. Today, members submit a subscription request and the gym confirms the payment in the admin dashboard.
- [ ] Multilingual content (program names, articles…). Content is currently stored in one language; the UI itself is fully bilingual.
- [ ] Upgrade to Angular 22 (requires Node 24.15+)

---

## 🇸🇦 نظرة عامة بالعربية

<div dir="rtl">

**IronForge Gym** منصة متكاملة لإدارة صالة كمال أجسام، بواجهة ثنائية اللغة (العربية من اليمين لليسار والإنجليزية من اليسار لليمين).

<img src="docs/screenshots/home-ar.jpg" alt="الصفحة الرئيسية بالعربية" width="100%"/>

**المكونات الرئيسية:**

- **الموقع العام:** الصفحة الرئيسية، البرامج، المدربون، باقات الاشتراك، جدول الحصص مع الحجز أونلاين، معرض التحولات (قبل/بعد)، المدونة، وصفحة تواصل فيها خريطة وزر واتساب.
- **لوحة العضو:** حالة الاشتراك مع تنبيه التجديد، تمرين اليوم والخطة الأسبوعية، الخطة الغذائية، حجز الحصص، ورسوم بيانية لمتابعة التقدم (الوزن، نسبة الدهون، القياسات، الصور).
- **لوحة المدرب:** الأعضاء المسندون إليه، محرر خطط التمارين والتغذية، جدول الحصص وتسجيل الحضور.
- **لوحة الإدارة:** مؤشرات الأداء والرسوم البيانية، إدارة كاملة للأعضاء والمدربين والباقات والمحتوى، إدارة الاشتراكات والمدفوعات.

**التقنيات:** ASP.NET Core 9 (بنية Clean Architecture) و Entity Framework Core و SQL Server في الخلفية، و Angular 21 و Tailwind CSS 4 في الواجهة، مع مصادقة JWT وصلاحيات حسب الدور.

**التشغيل السريع:** شغّل الـ API بالأمر `dotnet run` داخل `backend/src/GymApp.API`، ثم الواجهة بالأمرين `npm install` و `npm start` داخل `frontend`، وافتح `http://localhost:4200`. تجد حسابات التجربة في [هذا القسم](#-demo-accounts).

</div>

---

<div align="center">

Made with ❤️ and 💪 for the IronForge community

</div>

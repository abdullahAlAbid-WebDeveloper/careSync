<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
# AGENTS.md — CareSync

Instructions for AI coding agents. Read this whole file before changing code.

## 1. Project

CareSync is a role-based telehealth and specialist booking platform. Patients find verified doctors, book In-Person or Online slots, pay, and use an AI health assistant. Doctors manage slots and patients. Admins verify doctors and audit the platform.

This is a graded assignment (Assignment-10). Every requirement below is mandatory unless marked **Optional**.

## 2. Stack

| Layer | Choice |
|---|---|
| Client | Next.js (App Router), TypeScript |
| UI | Tailwind CSS v4, shadcn/ui, lucide-react, Motion |
| Toasts | Sonner |
| Auth | BetterAuth (MongoDB adapter, Google OAuth, JWT plugin) |
| API | Express.js, TypeScript, modular structure |
| Database | MongoDB Atlas |
| Payment | SSLCommerz sandbox |
| AI | Google Gemini SDK (server only) |
| Images | ImgBB |
| Deploy | Client on Vercel, API on Render or Vercel |

Do not swap or add major libraries without asking.

## 3. Repositories and structure

Client and server are **separate public repositories**. Keep a copy of this file in both.

```
caresync-client/
  src/app/(public)/        home, doctors, about, contact, how-it-works, departments, assistant
  src/app/(auth)/          login, register
  src/app/dashboard/       patient/, doctor/, admin/
  src/app/profile/
  src/app/payment/         success, fail, cancel
  src/components/          ui/, layout/, shared/, features/
  src/lib/                 auth, api client, validators
  src/types/

caresync-server/
  src/modules/<name>/      <name>.routes.ts, .controller.ts, .service.ts, .schema.ts
    doctors, slots, appointments, payments, analytics, admin, ai, contact, users
  src/middleware/          verifyToken, requireRole, validate, errorHandler
  src/config/              env, db, indexes
  scripts/seed.ts
```

Routes call controllers, controllers call services, only services touch the database.

## 4. Roles and auth

Roles: `patient`, `doctor`, `admin`.

- Registration fields: name, email, password, role (`patient` or `doctor` only), profile image URL.
- **Never allow `admin` to be set from any request.** Admins are created by the seed script.
- Password: minimum 6 characters, at least one uppercase and one lowercase letter. Validate on client and server.
- Email/password plus Google login. New Google users default to `patient`.
- The client gets a JWT from BetterAuth. Express verifies it against the BetterAuth JWKS endpoint.
- Express rejects missing or invalid tokens with `401`, wrong role or suspended account with `403`.
- Take user ID and role from the verified token, never from the request body. Check ownership, not only role.
- Refreshing a private route must keep the user logged in. Redirect only after the session has finished loading.
- In Next.js 16, the route guard file is `proxy.ts` (older versions: `middleware.ts`).

## 5. Data model

- `users`: name, email, role, image, phone, bio, status (`active`/`suspended`)
- `doctors`: userId, department, registrationNo, licenseDocs, clinic, location, fee, verification (`pending`/`approved`/`rejected`), ratingAverage
- `slots`: doctorId, date, startTime, endTime, fee, mode, status (`open`/`held`/`booked`), heldUntil
- `appointments`: patientId, doctorId, slotId, date, time, status, symptoms, attendance, notesUrl
- `payments`: appointmentId, patientId, transactionId (unique), amount, status (`Paid`/`Unpaid`), createdAt
- `prescriptions`, `reviews`, `departments`, `savedDoctors`, `tickets`

Departments: Cardiology, Neurology, Pediatrics, Dermatology, Orthopedics, General Medicine.

Appointment statuses: `Pending`, `Confirmed`, `In-Progress`, `Completed`, `Cancelled`.

Store date and time consistently. The business time zone is `Asia/Dhaka`.

## 6. The four technical challenges (mandatory)

### 6.1 Aggregation: `GET /api/analytics/doctor`
Use `$match`, `$group` and `$project` to return total revenue (paid only), monthly appointment volume, and average patient rating for the logged-in doctor. Compute in MongoDB, not in JavaScript. Avoid double counting when joining reviews and payments.

### 6.2 No double booking
- Before saving, reject if the same doctor, date and time already has a `Confirmed` booking. Return `409` with a clear message.
- A check alone is not safe under concurrency. Claim the slot atomically with `findOneAndUpdate` (`open` → `held`, with expiry), and add a unique partial index on `appointments.slotId` for active statuses.
- Release the hold on payment failure, cancel or expiry.
- Slot creation must reject overlaps: `newStart < existingEnd && newEnd > existingStart`.

### 6.3 Token middleware
Protect `/api/appointments`, `/api/slots` and `/api/admin/*` with JWT and role checks. Public slot browsing, if needed, lives under `/api/doctors/:id/slots`.

### 6.4 Doctor search: `GET /api/doctors`
Query params: `search`, `department`, `minFee`, `maxFee`, `location`, `sort`, `page`, `limit`. Filters combine. Use server-side `.skip()` and `.limit()` (cap `limit` at 50). Return `data`, `page`, `totalPages`, `total`. Show only approved, active doctors. Escape user input used in regex.

## 7. Payments

1. Client requests payment for a slot. The server reads the fee from the database; never trust a client amount.
2. Server creates a `Pending` appointment and an `Unpaid` payment, then starts an SSLCommerz session.
3. SSLCommerz **POSTs** to server `success`, `fail`, `cancel` and IPN URLs. These routes have no JWT.
4. On success or IPN, call the SSLCommerz validation API and check transaction ID, amount and currency.
5. Then mark payment `Paid` and appointment `Confirmed`. Repeated callbacks must be harmless.
6. Redirect the browser to the matching client page.

## 8. AI Health Assistant

- Chat UI on the client; Gemini is called only from the server. Rate limit the endpoint.
- Give initial triage, recommend a department, and suggest **real approved doctors** from the database. Never invent doctors.
- Always show a disclaimer that this is not professional medical advice.
- For warning signs (chest pain, breathing difficulty, stroke signs, heavy bleeding, thoughts of self-harm), tell the user to seek emergency care immediately (Bangladesh: 999).
- No diagnosis and no prescriptions. Treat user messages as untrusted input.

## 9. Pages and features

**Navbar:** logo with healthcare icon; Home, Find Specialists, Clinics & Departments, How It Works, AI Health Assistant. Logged out: Login, Register. Logged in: avatar, name, role badge, dropdown (role dashboard, My Appointments or Schedule Queue, Profile Settings, Logout with toast).

**Footer:** logo, health disclaimer, copyright, quick links, social links with the **X** logo (inline SVG of the X brand mark, not lucide's close icon).

**Home:** animated hero with search by specialty or city; featured top-rated verified doctors (from MongoDB); department cards; How It Works (Find Doctor → Pick Slot → Instant Payment → Get Consultation); trust metrics and testimonial slider.

**Public pages:**
- All Doctors: search, department and price filters, booking links, pagination.
- About: vision, mission, advisory team, partner centers, clinical standards.
- Contact: name, email, subject, message; hotlines; emergency helpline; map; support ticket.

**Profile:** edit name, bio, phone, avatar (ImgBB upload through a server route).

**Patient** (`/dashboard/patient`): upcoming and completed appointments with status badges, payment history, receipt download, cancel `Pending` appointments.

**Doctor** (`/dashboard/doctor`):
- Create, edit, delete slots. Form inputs: date, start time, end time, fee, mode. Doctor ID, name and clinic come from the session.
- Patient queue: details, history and symptoms, attendance, `Pending` → `In-Progress` → `Completed`, digital prescription, downloadable notes. Paid (`Confirmed`) appointments can also move to `In-Progress`.
- Analytics and earnings, including feedback scores.

**Admin** (`/dashboard/admin`): review license documents, approve/reject, verification badge, suspend/reactivate, manage roles and departments, all bookings, revenue and top specialties, transaction audit.

**Optional:** dark/light theme with saved preference, PDF invoice (details, doctor registration number, fee breakdown, payment confirmation), saved specialists.

## 10. Code and design rules

- No Lorem Ipsum. Use realistic medical sample data.
- Never use `alert()`, `confirm()` or `prompt()`. Use Sonner and dialog components.
- Every data view has loading, empty and error states.
- Fully responsive. Consistent card heights, clear hierarchy, good contrast.
- Server Components by default; add `"use client"` only when needed.
- No `any` without a reason. Validate all request input with Zod.
- API responses: `{ success, data }` or `{ success: false, message }`. Never leak stack traces.

## 11. Security and environment

Secrets live only in `.env.local` / `.env`, which must be in `.gitignore`. Maintain `.env.example` with empty values.

- Client: `NEXT_PUBLIC_API_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `MONGODB_URI`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `IMGBB_API_KEY`
- Server: `PORT`, `MONGODB_URI`, `CLIENT_URL`, `API_URL`, `AUTH_JWKS_URL`, `SSL_STORE_ID`, `SSL_STORE_PASSWORD`, `SSL_IS_LIVE`, `GEMINI_API_KEY`

Never put a secret in a `NEXT_PUBLIC_` variable. CORS allows only the client origin.

## 12. Workflow for the agent

1. Read the related code first and follow existing patterns.
2. Work on one feature at a time. State a short plan for large changes.
3. Run lint, type check and build before saying a task is done. Report anything that fails or was not tested.
4. Commit small, real changes with conventional messages (`feat:`, `fix:`, `refactor:`, `docs:`). Targets: **at least 20 client** and **12 server** commits. No empty or padding commits.
5. Never commit secrets, force push, delete data, or deploy without permission.
6. Ask when a requirement is unclear. Do not invent URLs, keys or results.

Build order: setup → auth and roles → doctors and search → slots → booking and payment → dashboards → AI → pages and polish → deploy.

## 13. Before submission

- [ ] Live on Vercel/Render with no CORS, 404 or 504 errors on reload
- [ ] Private routes stay logged in after refresh
- [ ] All four challenges tested, including two simultaneous bookings
- [ ] Seed script creates Admin, Doctor and Patient test accounts
- [ ] README: project name, summary, live URL, three test logins, local setup, key features
- [ ] Both repositories public, commit targets met
- [ ] Explanation video recorded
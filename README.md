# CareSync - Patient & Doctor Telehealth Application

## Overview

CareSync is a full-featured telehealth platform connecting patients with verified doctors for online and in-person consultations. Built with **Next.js 16** (App Router), TypeScript, Tailwind CSS v4, shadcn/ui, and MongoDB. Patients find verified doctors, book In-Person or Online slots, pay via SSLCommerz, and use an AI health assistant. Doctors manage slots and patients. Admins verify doctors and audit the platform.

This is a graded assignment (Assignment-10) for a role-based telehealth and specialist booking platform.

## Live URL

- **Client (Vercel):** https://caresync-client.vercel.app
- **API (Vercel serverless):** https://caresync-server-blond.vercel.app

## Test Logins (3 working accounts)

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@admin.com` | `Admin@admin.com` |
| Doctor | `doctor1.my8n54pc@caresync.test` | `Doctor@123` |
| Patient | `patient1.my8n54pc@caresync.test` | `Patient@123` |

Additional doctors: `doctor2..7.my8n54pc@caresync.test` / `Doctor@123`
Additional patients: `patient2..10.my8n54pc@caresync.test` / `Patient@123`

## Features

### Patient Features
- Account Registration (patient or doctor role)
- Appointment Booking — search doctors, pick a slot, pay via SSLCommerz sandbox
- Payment History — view all payments with status filtering and receipt download
- Profile Management — update name, phone, bio, and avatar (ImgBB upload)
- Saved Doctors — save favorite doctors for quick access
- Appointment Management — view, cancel pending appointments

### Doctor Features
- Profile Management — create and update doctor profile
- Slot Management — create, edit, delete available slots (date, start time, end time, fee, mode)
- Patient Queue — details, history and symptoms, attendance, `Pending` → `In-Progress` → `Completed`, digital prescription, downloadable notes
- Analytics and Earnings — revenue, appointment trends, feedback scores

### Admin Features
- Doctor Applications — review license documents, approve/reject, verification badge
- User Management — suspend/reactivate users, change roles
- Revenue Reporting — total revenue and transactions (paid only)
- Top Specialty Reports — which specialties generate most revenue
- Department Management — create and manage departments
- All Bookings and Transaction Audit

### AI Health Assistant
- Doctor Suggestions — approved doctor recommendations from MongoDB (never invented)
- Emergency Guidance — quick access to 999 for medical emergencies (chest pain, breathing difficulty, stroke signs, heavy bleeding, thoughts of self-harm)
- Safe Input Handling — validates all user queries, server-side Gemini only, rate limited
- Medical Disclaimer — always shown; not professional medical advice

## Technology Stack

### Frontend
- **Next.js 16** with App Router
- **TypeScript** for type safety
- **Tailwind CSS v4** for styling
- **shadcn/ui** component library
- **lucide-react** for icons
- **React Hook Form** with Zod validation
- **Sonner** for toasts
- **Motion** for animations

### Backend
- **Node.js** with Express (TypeScript)
- **MongoDB** with Mongoose ODM
- **Better Auth** for authentication (MongoDB adapter, Google OAuth, JWT plugin)
- **SSLCommerz** for payment processing (sandbox)
- **MongoDB Aggregations** for analytics
- **Google Gemini** for AI assistant (server-side only)

### Key Endpoints

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/auth/signup` | Register user | Public |
| POST | `/api/auth/signin` | Login user | Public |
| GET | `/api/doctors` | Search doctors with filters | Public |
| GET | `/api/doctors/:id` | Get doctor details | Public |
| GET | `/api/doctors/:id/slots` | Public slot browsing | Public |
| POST | `/api/slots` | Create slot (doctor) | JWT + doctor |
| GET | `/api/slots/me` | List own slots (doctor) | JWT + doctor |
| POST | `/api/appointments` | Book appointment | JWT + patient |
| GET | `/api/appointments/me` | My appointments | JWT + patient |
| GET | `/api/admin/bookings` | All bookings | JWT + admin |
| GET | `/api/admin/transactions` | All transactions | JWT + admin |
| GET | `/api/admin/revenue` | Revenue report (paid only) | JWT + admin |
| GET | `/api/admin/top-specialty` | Top specialties report | JWT + admin |
| POST | `/api/admin/users` | Manage users | JWT + admin |
| POST | `/api/ai/suggestions` | AI assistant suggestions | Public (rate limited) |
| POST | `/api/support-tickets` | Submit support ticket | Public (optional auth) |
| GET | `/api/analytics/doctor` | Doctor analytics (aggregation) | JWT + doctor |
| GET | `/api/health` | Health check | Public |

## Getting Started

### Prerequisites
- Node.js >= 20
- MongoDB Atlas account (or local MongoDB)
- SSLCommerz sandbox account (for live payments)
- ImgBB account (for avatar uploads)
- Google OAuth credentials (for Google login)
- Gemini API key (for AI assistant)

### Installation

1. **Install dependencies** (both `client/` and `server/`):
   ```bash
   npm install
   ```

2. **Environment Setup**:
   Copy `.env.example` to `.env` in both `client/` and `server/`, then fill in values.

   **Client** (`client/.env`):
   ```
   BETTER_AUTH_SECRET=replace-with-a-random-secret-at-least-32-characters
   BETTER_AUTH_URL=http://localhost:3000
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   NEXT_PUBLIC_API_URL=http://localhost:8000
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/caresync
   GOOGLE_CLIENT_ID=
   GOOGLE_CLIENT_SECRET=
   IMGBB_API_KEY=
   JWT_SECRET=use-the-same-secret-as-the-server-jwt-secret
   ```

   **Server** (`server/.env`):
   ```
   PORT=8000
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/caresync
   CLIENT_URL=http://localhost:3000
   API_URL=http://localhost:8000
   JWT_SECRET=use-the-same-secret-as-the-client-jwt-secret
   SSL_IS_LIVE=false
   SSL_STORE_ID=
   SSL_STORE_PASSWORD=
   GEMINI_API_KEY=
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```

3. **Database Setup**:
   - Create a MongoDB cluster
   - Update `MONGODB_URI` in both `.env` files
   - Run seed script: `npm run seed` (in `server/`)

4. **Development Server**:
   ```bash
   # In server/
   npm run dev      # http://localhost:8000

   # In client/
   npm run dev      # http://localhost:3000
   ```

5. **Seed Database** (development only):
   ```bash
   # In server/
   npm run seed
   ```
   Creates admin, doctor, and patient test accounts with real hashed passwords (BetterAuth-compatible).

### Available Scripts

**Server** (`server/`):
- `npm run dev` - Start development server
- `npm run build` - Build for production (`tsc`)
- `npm run start` - Start production server (`node dist/server.js`)
- `npm run lint` - Run ESLint
- `npm run typecheck` - TypeScript type check
- `npm run test` - Run Vitest tests (41 tests)
- `npm run seed` - Seed database with test data

**Client** (`client/`):
- `npm run dev` - Start Next.js dev server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

### Deployment
- **Client**: Vercel
- **API**: Vercel serverless functions (`server/api/index.js`)
- Set environment variables in your hosting platform
- CORS allows only the configured client origin

## Four Technical Challenges (Mandatory)

### 6.1 Aggregation: `GET /api/analytics/doctor`
Uses `$match`, `$group`, and `$project` to return total revenue (paid only), monthly appointment volume, and average patient rating for the logged-in doctor. Computed in MongoDB, not JavaScript.

### 6.2 No Double Booking
- Rejects duplicate `Confirmed` bookings for the same doctor, date, and time (`409`).
- Claims slots atomically with `findOneAndUpdate` (`open` → `held`, with expiry).
- Unique partial index on `appointments.slotId` for active statuses.
- Slot creation rejects overlaps.

### 6.3 Token Middleware
Protects `/api/appointments`, `/api/slots`, and `/api/admin/*` with JWT and role checks. Public slot browsing under `/api/doctors/:id/slots`.

### 6.4 Doctor Search: `GET /api/doctors`
Query params: `search`, `department`, `minFee`, `maxFee`, `location`, `sort`, `page`, `limit`. Filters combine. Server-side `.skip()` and `.limit()` (cap `limit` at 50). Returns `data`, `page`, `totalPages`, `total`. Shows only approved, active doctors. Escapes user input in regex.

## Security

- Secrets live only in `.env` / `.env.local`, which are in `.gitignore`
- `NEXT_PUBLIC_` variables never contain secrets
- Admin role cannot be set from any request (seed script only)
- Password: minimum 6 characters, at least one uppercase and one lowercase
- Express verifies JWT against shared `JWT_SECRET` (HS256)
- Missing/invalid tokens → `401`; wrong role or suspended → `403`

## Contributing

1. Fork the repository
2. Create a feature branch
3. Follow the coding standards
4. Run tests before submitting
5. Document any new features

## License

MIT License
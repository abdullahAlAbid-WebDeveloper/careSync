# CareSync - Patient & Doctor Telehealth Application

## Overview
CareSync is a full-featured telehealth platform connecting patients with verified doctors for online and in-person consultations. Built with Next.js, TypeScript, and MongoDB.

## Features

### Patient Features
- **Account Registration**: Register as patient or doctor with role selection
- **Appointment Booking**: Search and book doctor slots with SSLCommerz payment integration
- **Payment History**: View all payments with status filtering and receipt download
- **Profile Management**: Update name, phone, bio, and avatar
- **Saved Doctors**: Save favorite doctors for quick access
- **Appointment Management**: View, cancel appointments

### Doctor Features
- **Profile Management**: Create and update doctor profiles
- **Slot Management**: Create, update, and delete available slots
- **Patient Queue**: Manage patient consultation queue
- **Prescriptions**: Issue and view prescriptions
- **Reviews & Ratings**: Receive and manage patient reviews
- **Analytics**: View revenue and appointment statistics

### Admin Features
- **Doctor Applications**: Review and approve/reject doctor applications
- **User Management**: Suspend/reactivate users, change roles
- **Revenue Reporting**: View total revenue and transactions
- **Top Specialty Reports**: See which specialties generate most revenue
- **Department Management**: Create and manage departments

### AI Assistant
- **Doctor Suggestions**: Get approved doctor recommendations
- **Emergency Guidance**: Quick access to 999 for medical emergencies
- **Safe Input Handling**: Validates all user queries

## Technology Stack

### Frontend
- **Next.js 14** with App Router
- **TypeScript** for type safety
- **Tailwind CSS** for styling
- **shadcn/ui** component library
- **lucide-react** for icons
- **React Hook Form** with Zod validation

### Backend
- **Node.js** with Express
- **TypeScript** for type safety
- **MongoDB** with Mongoose ODM
- **Better Auth** for authentication
- **SSLCommerz** for payment processing
- **MongoDB Aggregations** for analytics

### Key Endpoints
- `POST /api/patients/payments/:id/cancel` - Cancel payment
- `GET /api/doctors` - Search doctors with filters
- `GET /api/admin/top-specialty` - Top specialties report
- `GET /api/admin/revenue` - Revenue report
- `POST /api/ai/suggestions` - AI assistant suggestions

## Getting Started

### Prerequisites
- Node.js >= 20
- MongoDB Atlas account (or local MongoDB)
- SSLCommerz sandbox accounts (for live payments)
- ImgBB account (for avatar uploads)

### Installation

1. **Install dependencies**:
   ```bash
   npm install
   # or
   yarn install
   ```

2. **Environment Setup**:
   Copy `.env.example` to `.env` and fill in values:
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

3. **Database Setup**:
   - Create a MongoDB cluster
   - Update `MONGODB_URI` in `.env`
   - Run seed script: `npm run seed`

4. **Development Server**:
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:3000`
   - Backend: `http://localhost:8000`

5. **Seed Database** (development only):
   ```bash
   npm run seed
   ```
   Creates admin, doctor, and patient test accounts

### Available Scripts
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run lint` - Run ESLint
- `npm run test` - Run Vitest tests
- `npm run seed` - Seed database with test data

### Deployment
- **Vercel**: Recommended for frontend
- **Render/Railway**: Good for Node.js backend
- Set environment variables in your hosting platform

## Batch 4 Features

### Authentication & Security
- Role-based access controls (patient/doctor/admin)
- JWT token verification with HS256
- Session management with Better Auth
- Password validation (min 6 chars, mixed case)
- Account suspension/reactivation

### Registration Improvements
- Single role selector (fixed duplicate selector)
- Department selection only for doctor role
- Password validation on client and server
- Doctor profile creation after signup
- Hidden role input (no duplicates)

### Seed Script
- Creates admin account: `admin@caresync.bd` / `Admin123!`
- Creates doctor account: `doctor@caresync.bd` / `Doctor123!`
- Creates patient account: `patient@caresync.bd` / `Patient123!`
- Sets up sample departments and reviews

### Documentation Updates
- Updated README with all feature descriptions
- Added Batch 4 features documentation
- Updated .env.example with new variables
- Documented all API endpoints

## API Routes Summary

### Authentication
- `POST /api/auth/signup` - Register user
- `POST /api/auth/signin` - Login user
- `POST /api/auth/google` - Google OAuth

### Doctors
- `GET /api/doctors` - Search doctors
- `GET /api/doctors/:id` - Get doctor details
- `POST /api/doctors/me` - Create/Update profile

### Payments
- `POST /api/payments/initiate` - Start payment
- `GET /api/payments/status/:id` - Check payment status
- `POST /api/payments/patient-cancel` - Cancel patient payment

### Admin
- `GET /api/admin/users` - List users
- `GET /api/admin/top-specialty` - Top specialties
- `GET /api/admin/revenue` - Revenue report

### AI Assistant
- `POST /api/ai/suggestions` - AI assistant responses

## Contributing
1. Fork the repository
2. Create a feature branch
3. Follow the coding standards
4. Run tests before submitting
5. Document any new features

## License
This project is licensed under the MIT License.

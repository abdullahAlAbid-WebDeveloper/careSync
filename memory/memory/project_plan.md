---
name: project_plan
description: Comprehensive plan for CareSync project handoff
type: project
---

# CareSync Project Plan — Milestone 10

## Project Overview
CareSync is a role-based telehealth and specialist booking platform with patients, doctors, and admins. The codebase has client (Next.js 16) and server (Express.js) components.

## Current Status
- ✅ Client: `tsc --noEmit` ✅, `lint` 0 errors ✅, `next build` passing ✅
- ✅ Server: `tsc` ✅, tests 41/41 pass ✅
- ✅ Latest commit: 564b2b9 feat: add designed API landing page and route index at / and /api
- ⚠️ Uncommitted: README.md, client/.gitignore, server/.gitignore, server/vercel.json

## Mandatory Rules (from AGENTS.md)
1. Roles: patient, doctor, admin. Never allow admin via request (seed only).
2. Password: min 6 chars, at least one uppercase + one lowercase. Validate client + server.
3. Take user ID/role from verified JWT, never request body. Check ownership.
4. Next.js 16 route guard = proxy.ts (not middleware.ts).
5. API responses: { success, data } or { success: false, message }. Never leak stack traces.
6. No any without reason. Validate all input with Zod. Server Components by default.
7. Four technical challenges are mandatory (see below).

## Four Mandatory Technical Challenges

### 6.1 Aggregation: `GET /api/analytics/doctor`
- **Issue #2**: Revenue based on appointment status not payments collection → **Fix needed**
- Use `$match`, `$group` and `$project` in MongoDB
- Return: revenue (paid-only), monthly volume, avg rating
- Compute in MongoDB, not JavaScript
- Avoid double counting when joining reviews and payments

### 6.2 No double booking
- Atomic findOneAndUpdate (open→held) + unique partial index on appointments.slotId
- Slot creation must reject overlaps: newStart < existingEnd && newEnd > existingStart

### 6.3 Token middleware
- Protect /api/appointments, /api/slots and /api/admin/* with JWT and role checks

### 6.4 Doctor search: GET /api/doctors
- Query params: search, department, minFee, maxFee, location, sort, page, limit
- Filters combine, server-side .skip()/.limit() (cap 50, escape regex input)

## Big Issues Still Remaining

### Issue #2: Analytics revenue based on appointment status not payments collection
**Status**: Requires fix in `analytics.service.ts`
- Change revenue calculation from appointment status (`confirmed`/`in-progress`/`completed`) to payment status (`Paid`)
- Update aggregation pipeline to use Payment model status

### Issue #3: Admin top-specialty groups by clinic instead of specialty
**Status**: Needs investigation and fix

### Issue #4: AI assistant not calling Gemini (hardcoded fake doctors)
**Status**: Needs real server call to Gemini API

### Issue #5: No root / or /api landing page handling
**Status**: Related to latest commit 564b2b9 - may already be partially addressed

### Issue #6: Avatar upload hook not fully wired in profile-settings.tsx
**Status**: Needs verification

### Issue #7: Deployment: client on Vercel, API on Render/Vercel — not yet live
**Status**: Deployment configuration needed

### Issue #8: Seed script creates Admin/Doctor/Patient test accounts
**Status**: Should already be implemented per AGENTS.md

### Issue #9: No explanation video recorded
**Status**: deliverable for final submission

## Priority Order for Fixes

1. **Issue #2** (Analytics revenue) - Critical, affects core functionality
2. **Issue #4** (AI assistant Gemini call) - Critical, affects user experience
3. **Issue #3** (Admin specialty grouping) - Important for admin dashboard
4. **Issue #6** (Avatar upload) - Important for patient experience
5. **Issue #5** (Landing page) - May already be resolved in commit 564b2b9
6. **Issue #7** (Deployment) - Final setup
7. **Issue #9** (Video) - Documentation

## Workflow
- Read AGENTS.md fully before coding
- Fix small lint/typing issues with minimal changes
- For big/unimplemented features: analyze and report only (per user instruction)
- Commit small, real changes with conventional messages
- Targets: at least 20 client and 12 server commits
- Report anything that fails or wasn't tested
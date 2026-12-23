# CareSync API

Base URL (local): `http://localhost:8000`

## Conventions

Every response uses one of these shapes:

- Success: `{ "success": true, "data": ..., "message": "..." }`
- Error: `{ "success": false, "message": "...", "errors": ... }`

In non-production environments, unexpected errors may also include a `stack` field. Stack traces are never returned when `NODE_ENV=production`.

## Authentication

Protected routes require a Better Auth access token:

```http
Authorization: Bearer <token>
```

The server verifies the JWT signature against `JWKS_URL`, then checks `iss` (`AUTH_ISSUER`), `aud` (`CLIENT_URL`) and `exp`. After verification, the user is loaded from the database so role changes and suspensions take effect immediately.

## Health

### `GET /health`

- **Role:** Public
- **Request body:** None
- **Query parameters:** None
- **Success response (`200`):**

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "uptime": 42,
    "timestamp": "2026-12-23T10:00:00.000Z"
  },
  "message": "CareSync API is healthy"
}
```

- **Errors:**
  - `429` — Rate limit exceeded: `{ "success": false, "message": "Too many requests, please try again later." }`
  - `500` — Unexpected server error: `{ "success": false, "message": "Internal Server Error" }`

## Current User

### `GET /api/me`

- **Role:** Any authenticated user (`patient`, `operator` or `admin`)
- **Headers:** `Authorization: Bearer <token>`
- **Request body:** None
- **Query parameters:** None
- **Success response (`200`):**

```json
{
  "success": true,
  "data": {
    "id": "6759c2a1e4b0a12d3c4f5e67",
    "name": "Dr. Ayesha Rahman",
    "email": "ayesha.rahman@caresync.com",
    "role": "operator",
    "status": "active",
    "phone": "+8801712345678",
    "bio": "Family medicine specialist"
  },
  "message": "Current user retrieved"
}
```

- **Errors:**
  - `401` — Missing token: `{ "success": false, "message": "Authentication required" }`
  - `401` — Invalid, expired, wrong-issuer or wrong-audience token: `{ "success": false, "message": "Invalid or expired token" }`
  - `403` — Suspended account: `{ "success": false, "message": "Account is suspended" }`
  - `429` — Rate limit exceeded
  - `500` — Unexpected server error

## Departments

### `GET /api/departments`

- **Role:** Public
- **Request body:** None
- **Query parameters:** None
- **Success response (`200`):**

```json
{
  "success": true,
  "data": {
    "departments": [
      {
        "id": "6759c2a1e4b0a12d3c4f5e67",
        "name": "Cardiology",
        "description": "Heart care",
        "createdAt": "2026-12-23T10:00:00.000Z",
        "updatedAt": "2026-12-23T10:00:00.000Z"
      }
    ]
  },
  "message": "Departments retrieved"
}
```

- **Errors:** `429` rate limit, `500` unexpected server error.

### `POST /api/departments`

- **Role:** Admin
- **Headers:** `Authorization: Bearer <token>`
- **Request body:**

```json
{
  "name": "Cardiology",
  "description": "Heart care"
}
```

- **Success response (`201`):** `{ "success": true, "data": { "id": "...", "name": "Cardiology", "description": "Heart care", ... }, "message": "Department created" }`
- **Errors:** `400` invalid body, `401` unauthenticated, `403` not admin, `409` duplicate name, `429` rate limit, `500` unexpected server error.

### `PATCH /api/departments/:id`

- **Role:** Admin
- **Headers:** `Authorization: Bearer <token>`
- **Request body:** Any non-empty subset of `{ "name": string, "description": string }`
- **Success response (`200`):** `{ "success": true, "data": { "id": "...", "name": "...", "description": "...", ... }, "message": "Department updated" }`
- **Errors:** `400` invalid id or empty/invalid body, `401` unauthenticated, `403` not admin, `404` department not found, `409` duplicate name, `429` rate limit, `500` unexpected server error.

### `DELETE /api/departments/:id`

- **Role:** Admin
- **Headers:** `Authorization: Bearer <token>`
- **Request body:** None
- **Success response (`200`):** `{ "success": true, "data": { "id": "..." }, "message": "Department deleted" }`
- **Errors:** `400` invalid id, `401` unauthenticated, `403` not admin, `404` department not found, `409` department still has doctor profiles, `429` rate limit, `500` unexpected server error.

## Doctors

### `GET /api/doctors`

- **Role:** Public — returns only approved doctor profiles whose linked user is an active operator.
- **Request body:** None
- **Query parameters:**
  - `department` — department id or department name (case-insensitive)
  - `minFee`, `maxFee` — non-negative numbers, `minFee <= maxFee`
  - `location` — case-insensitive partial match
  - `name` — case-insensitive partial doctor name match
  - `sort` — `rating_desc` (default), `fee_asc`, `fee_desc`, `experience_desc`, `name_asc`
  - `skip` — integer >= 0 (default `0`)
  - `limit` — integer 1–50 (default `10`)
- **Success response (`200`):**

```json
{
  "success": true,
  "data": {
    "doctors": [
      {
        "id": "6759c2a1e4b0a12d3c4f5e67",
        "name": "Dr. Ayesha Rahman",
        "image": null,
        "specialty": "Cardiology",
        "clinic": "CareSync Heart Centre",
        "location": "Dhanmondi, Dhaka",
        "fee": 1200,
        "experience": 8,
        "bio": "Consultant cardiologist...",
        "rating": 4.8,
        "department": { "id": "...", "name": "Cardiology" }
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "totalPages": 1,
      "skip": 0
    }
  },
  "message": "Doctors retrieved"
}
```

- **Errors:** `400` invalid query/filter/sort/range, `429` rate limit, `500` unexpected server error.

### `GET /api/doctors/me`

- **Role:** Operator
- **Headers:** `Authorization: Bearer <token>`
- **Request body:** None
- **Success response (`200`):** `{ "success": true, "data": { "id": "...", "userId": "...", "departmentId": "...", "specialty": "...", "clinic": "...", "location": "...", "fee": 1200, "registrationNumber": "...", "licenseDocument": "...", "experience": 8, "bio": "...", "verificationStatus": "pending", "rejectionReason": null, "rating": 0 }, "message": "Doctor profile retrieved" }`
- **Errors:** `401` unauthenticated/invalid token, `403` wrong role or suspended account, `404` profile not found, `429` rate limit, `500` unexpected server error.

### `POST /api/doctors/me`

- **Role:** Operator
- **Headers:** `Authorization: Bearer <token>`
- **Request body:**

```json
{
  "departmentId": "6759c2a1e4b0a12d3c4f5e67",
  "specialty": "Cardiology",
  "clinic": "CareSync Heart Centre",
  "location": "Dhanmondi, Dhaka",
  "fee": 1200,
  "registrationNumber": "BMDC-12345",
  "licenseDocument": "https://docs.caresync.com/licenses/ayesha.pdf",
  "experience": 8,
  "bio": "Consultant cardiologist..."
}
```

- **Success response (`201`):** Created profile with `verificationStatus: "pending"`, `rating: 0`, `rejectionReason: null`, and `userId` taken from the token.
- **Errors:** `400` invalid body, `401` unauthenticated/invalid token, `403` wrong role or suspended account, `404` department not found, `409` profile already exists or duplicate registration number, `429` rate limit, `500` unexpected server error.
- **Notes:** Client-supplied `userId`, `verificationStatus`, `rating` and `rejectionReason` are ignored.

### `PATCH /api/doctors/me`

- **Role:** Operator
- **Headers:** `Authorization: Bearer <token>`
- **Request body:** Any non-empty subset of the `POST /api/doctors/me` fields.
- **Success response (`200`):** `{ "success": true, "data": { ...updated profile }, "message": "Doctor profile updated" }`
- **Errors:** `400` invalid body, `401` unauthenticated/invalid token, `403` wrong role or suspended account, `404` profile or department not found, `409` duplicate registration number, `429` rate limit, `500` unexpected server error.
- **Notes:** Only the logged-in operator's profile is updated. Changing `licenseDocument` or `registrationNumber` resets `verificationStatus` to `pending` and clears `rejectionReason`.

## Admin

All routes below require `Authorization: Bearer <token>` with an active `admin` user. Common errors include `401` unauthenticated/invalid token, `403` not admin or suspended account, `429` rate limit, `500` unexpected server error.

### `GET /api/admin/doctors/applications`

- **Role:** Admin
- **Query parameters:** `status` optional (`pending`, `approved`, `rejected`), `skip` default `0`, `limit` default `20` (max `100`).
- **Success response (`200`):**

```json
{
  "success": true,
  "data": {
    "applications": [
      {
        "id": "6759c2a1e4b0a12d3c4f5e67",
        "userId": "...",
        "specialty": "Cardiology",
        "clinic": "CareSync Heart Centre",
        "location": "Dhanmondi, Dhaka",
        "fee": 1200,
        "registrationNumber": "BMDC-12345",
        "licenseDocument": "https://docs.caresync.com/licenses/ayesha.pdf",
        "experience": 8,
        "bio": "...",
        "verificationStatus": "pending",
        "rejectionReason": null,
        "rating": 0,
        "user": { "id": "...", "name": "Dr. Ayesha Rahman", "email": "...", "role": "operator", "status": "active" },
        "department": { "id": "...", "name": "Cardiology" }
      }
    ],
    "pagination": { "total": 1, "page": 1, "limit": 20, "totalPages": 1, "skip": 0 }
  },
  "message": "Doctor applications retrieved"
}
```

- **Errors:** `400` invalid query, plus common admin errors.

### `GET /api/admin/doctors/:id/documents`

- **Role:** Admin
- **Request body:** None
- **Success response (`200`):** `{ "success": true, "data": { "profileId": "...", "verificationStatus": "pending", "licenseDocument": "https://...", "registrationNumber": "BMDC-12345", "doctor": { "id": "...", "name": "Dr. Ayesha Rahman", "email": "..." } }, "message": "Doctor application documents retrieved" }`
- **Errors:** `400` invalid id, `404` application not found, plus common admin errors.

### `PATCH /api/admin/doctors/:id/approve`

- **Role:** Admin
- **Request body:** None
- **Success response (`200`):** `{ "success": true, "data": { ...profile, "verificationStatus": "approved", "rejectionReason": null }, "message": "Doctor application approved" }`
- **Errors:** `400` invalid id, `404` application not found, plus common admin errors.

### `PATCH /api/admin/doctors/:id/reject`

- **Role:** Admin
- **Request body:** `{ "reason": "The license scan is not legible." }` (3–500 characters)
- **Success response (`200`):** `{ "success": true, "data": { ...profile, "verificationStatus": "rejected", "rejectionReason": "The license scan is not legible." }, "message": "Doctor application rejected" }`
- **Errors:** `400` invalid id or missing/invalid reason, `404` application not found, plus common admin errors.

### `PATCH /api/admin/users/:id/role`

- **Role:** Admin
- **Request body:** `{ "role": "patient" | "operator" | "admin" }`
- **Success response (`200`):** `{ "success": true, "data": { "id": "...", "name": "...", "email": "...", "role": "operator", "status": "active" }, "message": "User role updated" }`
- **Errors:** `400` invalid id or role, `404` user not found, plus common admin errors.

### `PATCH /api/admin/users/:id/suspend`

- **Role:** Admin
- **Request body:** None
- **Success response (`200`):** `{ "success": true, "data": { "id": "...", "name": "...", "email": "...", "role": "...", "status": "suspended" }, "message": "User suspended" }`
- **Errors:** `400` invalid id, `404` user not found, plus common admin errors.

### `PATCH /api/admin/users/:id/reactivate`

- **Role:** Admin
- **Request body:** None
- **Success response (`200`):** `{ "success": true, "data": { "id": "...", "name": "...", "email": "...", "role": "...", "status": "active" }, "message": "User reactivated" }`
- **Errors:** `400` invalid id, `404` user not found, plus common admin errors.

## Support Tickets

### `POST /api/support-tickets`

- **Role:** Any authenticated user (`patient`, `operator` or `admin`)
- **Headers:** `Authorization: Bearer <token>`
- **Request body:**

```json
{
  "subject": "Appointment reschedule",
  "message": "I need to move tomorrow's appointment to Friday afternoon.",
  "category": "appointment"
}
```

- `subject`: 3–150 characters
- `message`: 10–2000 characters
- `category`: optional — `account`, `appointment`, `billing`, `technical` or `other` (default `other`)
- **Success response (`201`):** `{ "success": true, "data": { "id": "...", "userId": "...", "subject": "Appointment reschedule", "message": "...", "category": "appointment", "status": "open", "createdAt": "...", "updatedAt": "..." }, "message": "Support ticket submitted" }`
- **Errors:** `400` invalid body, `401` unauthenticated/invalid token, `403` suspended account, `429` rate limit, `500` unexpected server error.
- **Notes:** `userId` and `status` are set by the server; client-supplied values are ignored.

## Slots

All operator routes below require `Authorization: Bearer <token>` for an active `operator` user. Common errors include `401` unauthenticated/invalid token, `403` wrong role or suspended account, `429` rate limit, `500` unexpected server error.

Slot times are stored as UTC and returned both as ISO `startAt`/`endAt` values and as `startAtDhaka`/`endAtDhaka` in `Asia/Dhaka` (UTC+06:00). Slot `doctorId`, `doctorName`, `clinic`, `fee` and `status` are derived by the server; client-supplied values are ignored.

### `POST /api/slots`

- **Role:** Operator
- **Headers:** `Authorization: Bearer <token>`
- **Request body:**

```json
{
  "startAt": "2030-12-24T18:00:00+06:00",
  "endAt": "2030-12-24T19:00:00+06:00",
  "mode": "online"
}
```

- `startAt`, `endAt`: ISO 8601 date-times with a timezone (`Z` or `±HH:MM`)
- `mode`: `online` or `in-person`
- **Success response (`201`):**

```json
{
  "success": true,
  "data": {
    "id": "6759c2a1e4b0a12d3c4f5e67",
    "doctorId": "6759c2a1e4b0a12d3c4f5e68",
    "doctorName": "Dr. Ayesha Rahman",
    "clinic": "CareSync Heart Centre",
    "startAt": "2030-12-24T12:00:00.000Z",
    "endAt": "2030-12-24T13:00:00.000Z",
    "startAtDhaka": "2030-12-24 18:00 +06:00",
    "endAtDhaka": "2030-12-24 19:00 +06:00",
    "timezone": "Asia/Dhaka",
    "fee": 1200,
    "mode": "online",
    "status": "open",
    "holdExpiresAt": null
  },
  "message": "Slot created"
}
```

- **Errors:** `400` invalid body, end time not after start time, or start time in the past, `401` unauthenticated/invalid token, `403` wrong role/suspended account or missing doctor profile, `404` doctor profile not found, `409` overlap with an existing slot for the same doctor, `429` rate limit, `503` slot calendar busy, `500` unexpected server error.
- **Notes:** A slot overlaps when `newStart < existingEnd` and `newEnd > existingStart`. Back-to-back slots are allowed. Concurrent overlapping creations for the same doctor are serialized with a database-backed lock so only one succeeds.

### `GET /api/slots/me`

- **Role:** Operator
- **Headers:** `Authorization: Bearer <token>`
- **Request body:** None
- **Success response (`200`):** `{ "success": true, "data": { "slots": [ { ...slot } ] }, "message": "Slots retrieved" }`
- **Errors:** `401` unauthenticated/invalid token, `403` wrong role/suspended account, `404` doctor profile not found, `429` rate limit, `500` unexpected server error.
- **Notes:** Returns all slots belonging to the logged-in operator, ordered by `startAt` ascending.

### `PATCH /api/slots/:id`

- **Role:** Operator (owner only)
- **Headers:** `Authorization: Bearer <token>`
- **Request body:** Any non-empty subset of `{ "startAt": string, "endAt": string, "mode": "online" | "in-person" }`
- **Success response (`200`):** `{ "success": true, "data": { ...updated slot }, "message": "Slot updated" }`
- **Errors:** `400` invalid id/body or invalid slot time, `401` unauthenticated/invalid token, `403` wrong role/suspended account, `404` slot not found for this operator or doctor profile not found, `409` slot is held or booked, overlap with another slot, `429` rate limit, `503` slot calendar busy, `500` unexpected server error.
- **Notes:** Only `open` slots can be edited. Held and booked slots are rejected with `409`.

### `DELETE /api/slots/:id`

- **Role:** Operator (owner only)
- **Headers:** `Authorization: Bearer <token>`
- **Request body:** None
- **Success response (`200`):** `{ "success": true, "data": { "id": "..." }, "message": "Slot deleted" }`
- **Errors:** `400` invalid id, `401` unauthenticated/invalid token, `403` wrong role/suspended account, `404` slot not found for this operator or doctor profile not found, `409` slot is held or booked, `429` rate limit, `500` unexpected server error.
- **Notes:** Only `open` slots can be deleted.

### `GET /api/doctors/:doctorId/slots`

- **Role:** Public
- **Request body:** None
- **Success response (`200`):** `{ "success": true, "data": { "slots": [ { ...slot } ] }, "message": "Doctor slots retrieved" }`
- **Errors:** `400` invalid doctor id, `404` doctor not found or not an approved active doctor, `429` rate limit, `500` unexpected server error.
- **Notes:** Returns only `open` future slots for an approved doctor whose user is an active operator, ordered by `startAt` ascending. Held and booked slots are excluded.

## Fallback

### Any unmatched route

- **Role:** Public
- **Request body:** None
- **Query parameters:** None
- **Response (`404`):**

```json
{
  "success": false,
  "message": "Route not found: GET /api/does-not-exist"
}
```

- **Errors:**
  - `404` — Unknown route returns JSON instead of HTML.

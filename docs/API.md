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

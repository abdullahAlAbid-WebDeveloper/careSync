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

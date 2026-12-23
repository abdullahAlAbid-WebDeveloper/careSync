# CareSync API

Base URL (local): `http://localhost:8000`

## Conventions

Every response uses one of these shapes:

- Success: `{ "success": true, "data": ..., "message": "..." }`
- Error: `{ "success": false, "message": "...", "errors": ... }`

In non-production environments, unexpected errors may also include a `stack` field. Stack traces are never returned when `NODE_ENV=production`.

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

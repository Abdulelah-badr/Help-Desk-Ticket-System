# API reference

Base URL: `/api`. All requests and responses are JSON unless noted.

**Authentication:** send `Authorization: Bearer <token>` on every endpoint except login, register and health.

**Errors** always look like `{ "message": "..." }`:

| Status | Meaning |
|---|---|
| 400 | Invalid input (missing field, bad value, bad ID, invalid status change) |
| 401 | Not signed in, token invalid/expired, or account disabled |
| 403 | Signed in, but your role can't do this |
| 404 | Not found, or you're not allowed to see it |
| 409 | Duplicate (e.g. email already used) |
| 429 | Too many failed login attempts |

---

## Health

`GET /health` → `{ "status": "ok", "time": "..." }`

## Auth

### `POST /auth/login`
Body: `{ "email", "password" }` → `{ "token", "user" }`
401 for a wrong email or password (same message for both). 403 if the account is disabled.

### `POST /auth/register`
Only when `ALLOW_SELF_REGISTER=true`; otherwise 403. Body: `{ "name", "email", "password" }`. Always creates an employee.

### `GET /auth/me`
→ `{ "user" }`

## Users (admin)

### `GET /users?role=&active=true|false&search=`
→ `{ "users": [...] }`

### `POST /users`
Body: `{ "name", "email", "password" (min 8), "role"?, "department"? }` → 201 `{ "user" }`

### `PATCH /users/:id`
Any of `name, email, role, department, isActive, password`. Admins can't disable themselves or remove their own admin role.

### `GET /users/agents` (agent, admin)
Active agents and admins who can receive tickets.

## Categories and departments

`GET /categories?active=true`, `GET /departments`: any signed-in user.
`POST` and `PATCH /:id` with `{ "name", "description"?, "isActive"? }`: admin only.

## Tickets

### `GET /tickets`
Returns only tickets the caller may see (employee: own; agent and admin: all).

| Query | Example |
|---|---|
| status | `Open` or `Open,In Progress,Pending` |
| priority | `Critical,High` |
| category | category id |
| assignedTo | `me`, `unassigned`, or a user id |
| search | matches title or ticket number |
| sort | `newest` (default), `oldest`, `priority`, `updated` |
| page, limit | default 1 and 20, max limit 100 |

→ `{ "tickets", "total", "page", "pages" }`

### `GET /tickets/stats`
Role-scoped counts: `{ total, byStatus, openByPriority, unassigned, assignedToMe }`.

### `POST /tickets`
Body: `{ "title", "description", "category", "priority"? }` → 201 `{ "ticket" }`. Status always starts as Open; any `status` or `assignedTo` sent is ignored.

### `GET /tickets/:id`
→ `{ "ticket", "comments", "activity" }`. Employees don't receive internal notes.

### `PATCH /tickets/:id`
- Requester (while Open): `title`, `description`
- Assigned agent or admin: `status`, `priority`, `category`, `resolution` (other agents get 403)

Status changes must follow the allowed transitions (see Requirements). `Resolved` needs a resolution.

### `PATCH /tickets/:id/assign`
Body: `{ "agentId" }`. Admin only (agents get 403). Assigns or reassigns to any active agent or admin.

### `POST /tickets/:id/comments`
Body: `{ "message", "isInternal"? }` → 201 `{ "comment" }`. Allowed for the requester, the assigned agent and admins. `isInternal` is ignored for employees. Not allowed on closed tickets.

### `POST /tickets/:id/attachments`
`multipart/form-data`, field `files` (up to 5 per request, 10 per ticket, 5 MB each).
Allowed: `.png .jpg .jpeg .gif .webp .pdf .txt .log .doc .docx .xls .xlsx` (extension and MIME type must match).

### `GET /tickets/:id/attachments/:attachmentId`
Downloads the file (binary).

### `POST /tickets/:id/feedback` (requester)
Body: `{ "rating": 1-5, "comment"? }`. Allowed once, when the ticket is Resolved or Closed. A Resolved ticket becomes Closed.

### `POST /tickets/:id/reopen` (requester)
Body: `{ "reason" }`. Resolved → In Progress. The reason is added as a comment.

## Notifications

- `GET /notifications` → `{ "notifications", "unreadCount" }` (latest 30)
- `PATCH /notifications/:id/read`
- `PATCH /notifications/read-all`

## Reports (admin)

### `GET /reports?from=YYYY-MM-DD&to=YYYY-MM-DD`
Both dates optional; filters by ticket creation date.

```json
{
  "totals": { "total": 41, "open": 9, "resolved": 6, "closed": 26, "unassigned": 4 },
  "byStatus": { "Open": 4, "In Progress": 3, "Pending": 2, "Resolved": 6, "Closed": 26 },
  "byPriority": { "Critical": 5, "High": 10, "Medium": 14, "Low": 12 },
  "byCategory": [{ "name": "Software", "count": 9 }],
  "avgResolutionHours": 29.7,
  "avgFirstResponseHours": 3.2,
  "avgRating": 4.5,
  "ratedCount": 22,
  "agentPerformance": [
    { "agentId": "...", "name": "Khalid Agent", "assigned": 15, "open": 1, "resolved": 14, "avgResolutionHours": 25.1, "avgRating": 4.7 }
  ],
  "trend": [{ "date": "2026-12-08", "count": 5 }]
}
```

`trend` covers the chosen range, or the last 30 days, with a value for every day.

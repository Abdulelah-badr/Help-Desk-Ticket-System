# Database design

MongoDB, accessed through Mongoose. Every collection has `createdAt`; most also have `updatedAt`.

```
User ──< Ticket (createdBy)        Ticket ──< Comment
User ──< Ticket (assignedTo)       Ticket ──< ActivityLog
Category ──< Ticket                Ticket ──< Notification >── User
Department ──< User                Counter (ticket number sequence)
```

## users

| Field | Type | Notes |
|---|---|---|
| name | String | required, max 100 |
| email | String | required, unique, lowercase |
| password | String | bcrypt hash, never returned by the API (`select: false`) |
| role | String | `employee` \| `agent` \| `admin` |
| department | ObjectId → departments | optional |
| isActive | Boolean | disabled users can't sign in; existing sessions stop working |

## tickets

| Field | Type | Notes |
|---|---|---|
| ticketNumber | String | unique, e.g. `TKT-0001` |
| title | String | required, max 150 |
| description | String | required, max 5000 |
| category | ObjectId → categories | required |
| priority | String | `Critical` \| `High` \| `Medium` \| `Low` |
| priorityLevel | Number | 1–4, derived from priority, used for sorting |
| status | String | `Open` \| `In Progress` \| `Pending` \| `Resolved` \| `Closed` |
| createdBy | ObjectId → users | requester |
| assignedTo | ObjectId → users | null when unassigned |
| resolution | String | required before status can become Resolved |
| attachments | [Attachment] | embedded, see below |
| feedback | { rating 1–5, comment, submittedAt } | set by the requester |
| firstResponseAt | Date | first public staff reply or status change |
| resolvedAt | Date | cleared if the ticket is reopened |
| closedAt | Date | |

Indexes: `{createdBy, createdAt}`, `{assignedTo, status}`, `{status, priorityLevel}`.

**Attachment** (embedded): `originalName`, `fileName` (random name in storage, hidden from API responses), `mimeType`, `size`, `uploadedBy`, `uploadedAt`.

## comments

| Field | Type | Notes |
|---|---|---|
| ticketId | ObjectId → tickets | indexed |
| userId | ObjectId → users | author |
| message | String | required, max 3000 |
| isInternal | Boolean | staff-only note; never sent to employees |

## notifications

| Field | Type | Notes |
|---|---|---|
| userId | ObjectId → users | recipient |
| ticketId | ObjectId → tickets | optional |
| message | String | |
| isRead | Boolean | |

Index: `{userId, isRead, createdAt}`.

## activitylogs

| Field | Type | Notes |
|---|---|---|
| ticketId | ObjectId → tickets | indexed |
| performedBy | ObjectId → users | |
| action | String | e.g. `Ticket created`, `Status changed`, `Assigned`, `Priority changed`, `Feedback submitted`, `Reopened` |
| oldValue / newValue | String | e.g. `Open` → `In Progress` |

## categories, departments

| Field | Type | Notes |
|---|---|---|
| name | String | unique |
| description | String | categories only |
| isActive | Boolean | hidden items stay on old records but can't be chosen for new ones |

## counters

`{ _id: "ticket", seq: Number }`, incremented with one atomic `findOneAndUpdate`, so two tickets created at the same moment never get the same number.

## Design decisions

- **Attachments and feedback are embedded** in the ticket because they're always read with it and are small and bounded (max 10 files).
- **Comments, activity and notifications are separate collections** because they grow without limit and are queried on their own.
- **Files live outside the database.** Only metadata is stored in MongoDB.
- **Categories are references, not strings**, so renaming a category updates every ticket.

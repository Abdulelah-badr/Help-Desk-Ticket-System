# Requirements

## Users and permissions

| Role | Can do |
|---|---|
| Employee | Create tickets, see only their own tickets, comment, attach files, edit title/description while the ticket is Open, confirm a fix and rate it, reopen a resolved ticket |
| IT Support Agent | See every ticket; on tickets assigned to them: change status/priority/category, write the resolution, reply or add internal notes, attach files. Colleagues' and unassigned tickets are view-only. Agents can't assign tickets. |
| Administrator | The only role that assigns and reassigns tickets. Can work on any ticket, manage users, categories and departments, and view reports |

Accounts are created by an administrator. Self-registration is off by default (`ALLOW_SELF_REGISTER=false`); if turned on, new accounts are always employees.

## Functional requirements

| ID | Function | How it's met |
|---|---|---|
| FR-01 | Authentication | Email + password login, JWT session, `/api/auth/me`, sign out, disabled accounts blocked |
| FR-02 | User management | Admin creates, edits, disables/enables users and sets roles and departments |
| FR-03 | Ticket creation | Title, description, category, priority, optional files; `TKT-####` number generated |
| FR-04 | Ticket assignment | Only admins assign or reassign, from the dashboard, the ticket list or the ticket page |
| FR-05 | Ticket tracking | Status, timestamps (created, first response, resolved, closed), full activity history |
| FR-06 | Priority management | Critical, High, Medium, Low; sortable and filterable |
| FR-07 | Comments | Conversation on each ticket; staff can add internal notes hidden from employees |
| FR-08 | File attachments | Images, PDF, text, Word, Excel; max 5 MB each; extension and MIME type both checked |
| FR-09 | Notifications | In-app bell for new tickets, assignment, status changes, comments, reopen, rating |
| FR-10 | Dashboard | Separate dashboard for each role |
| FR-11 | Reports | Status, priority, category breakdowns, daily trend, response and resolution times, agent performance, CSV export, date range |
| FR-12 | Feedback | Requester rates 1–5 after the ticket is resolved, which closes it |

## Ticket status rules

| From | Staff may move to |
|---|---|
| Open | In Progress, Pending, Resolved |
| In Progress | Pending, Resolved, Open |
| Pending | In Progress, Resolved |
| Resolved | In Progress, Closed |
| Closed | (final) |

- A resolution must be written before a ticket can be Resolved.
- The requester closes a Resolved ticket by rating it, or reopens it (back to In Progress) with a reason.
- Closed tickets can't be edited, commented on, or given new files.

## Non-functional requirements

| ID | Requirement | How it's met |
|---|---|---|
| NFR-01 | Security | bcrypt hashing, JWT, server-side role checks on every endpoint, Helmet headers, CORS allow-list, login rate limit, upload validation |
| NFR-02 | Performance | Database indexes on common filters, paginated lists, chart code loaded only for admins |
| NFR-03 | Usability | Plain-language labels, priority explained when reporting, clear error messages |
| NFR-04 | Reliability | Central error handler returns clean JSON errors; invalid IDs return 400, not crashes |
| NFR-05 | Scalability | Stateless API (JWT), pagination, atomic ticket counter |
| NFR-06 | Maintainability | Layered backend (routes → controllers → services → models), 71 automated tests |
| NFR-07 | Availability | `/api/health` endpoint for uptime checks |
| NFR-08 | Responsive design | Tested at desktop and phone widths |

## Workflow

1. Employee reports a problem.
2. The system gives it a unique number and notifies the administrators.
3. An admin assigns it to an agent, who is notified.
4. The agent works on it, updates status, and talks with the employee.
5. The agent writes the resolution and marks it Resolved.
6. The employee confirms and rates it (Closed), or reopens it.

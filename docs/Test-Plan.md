# Test plan

## Automated API tests

`cd backend && npm test` runs 73 tests (Jest + Supertest) against a temporary in-memory MongoDB.

| File | Covers |
|---|---|
| `tests/auth.test.js` | health check, bcrypt hashing, password never returned, login success/failure, disabled accounts, self-registration off, token checks |
| `tests/users.test.js` | admin-only user management, validation, duplicates, self-protection, agent list, categories and departments |
| `tests/tickets.test.js` | creation and numbering, validation, visibility per role, pagination, filters, assignment rules, status transitions, edit rules, activity log, notifications |
| `tests/ticketExtras.test.js` | comments and internal notes, attachments (type, size, access), feedback and closing, reopening, notifications API |
| `tests/reports.test.js` | admin-only access, numbers match the data, date ranges, bad dates |

## Checklist from the project guide

| # | Check | Covered by | Result |
|---|---|---|---|
| 1 | Employee can sign in according to the registration policy | auth: login tests, register disabled | Pass |
| 2 | Employee can't open the admin dashboard | users: employee gets 403; UI redirects `/reports` to dashboard | Pass |
| 3 | Employee can create a ticket | tickets: "employee creates a ticket..." | Pass |
| 4 | Employee can't see other users' tickets | tickets: "employee sees only own tickets" (404 on detail) | Pass |
| 5 | Agent sees the tickets they're allowed to | tickets: agent sees all tickets; colleague's tickets read-only | Pass |
| 6 | Agent can update ticket status | tickets: "assigned agent changes status..." | Pass |
| 7 | Agent can add a comment | ticketExtras: comments | Pass |
| 8 | Admin can manage users | users: create, edit, disable | Pass |
| 9 | Admin can assign tickets to agents (and only admin) | tickets: admin assigns/reassigns; agents get 403 | Pass |
| 10 | Wrong login details are rejected | auth: wrong password, unknown email | Pass |
| 11 | Unauthorized API requests are blocked | auth: 401 without/with bad token; 403 role tests throughout | Pass |
| 12 | Attachment type and size are checked | ticketExtras: bad type, wrong extension, over 5 MB | Pass |
| 13 | Ticket can be rated after it's resolved | ticketExtras: feedback tests | Pass |
| 14 | Dashboard numbers match the actual tickets | reports: "numbers match the actual ticket data" | Pass |

## End-to-end browser test

The full workflow was run in Chrome through the real UI (frontend + API + MongoDB):

1. Wrong password shows "Invalid email or password".
2. Employee is redirected away from `/reports`.
3. Employee reports a Critical hardware problem with a text file attached.
4. An agent opens the new ticket: it is view-only and there is no way to take it.
5. Admin assigns it to an agent straight from the dashboard's "Needs assignment" list.
6. The assigned agent sets In Progress, replies, adds an internal note, writes the resolution and marks it Resolved.
7. A second agent can read the ticket (including internal notes) but can't update or reply.
8. Employee sees the reply but not the internal note, rates 5 stars, and the ticket closes.
9. Admin views reports and settings, and creates a new agent account in the Add user dialog.
10. Agent dashboard and menu checked at phone width (390 px).

All steps passed with no unexpected browser console errors.

## Manual checks before a release

- [ ] `npm test` passes in `backend`
- [ ] `npm run build` and `npm run lint` pass in `frontend`
- [ ] Sign in as each demo role and repeat the workflow above
- [ ] Production `.env` has a strong `JWT_SECRET` and the correct `CLIENT_URL`
- [ ] No `.env` file is committed

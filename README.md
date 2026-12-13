# Smart IT Help Desk

A full-stack web app for running an internal IT help desk. Employees report technical problems, IT support agents take, track and resolve them, and administrators manage users and see how the support team is performing.

![Admin dashboard](docs/screenshots/admin-dashboard.png)

## Features

**Employees**
- Report a problem with a title, details, category, urgency and up to 5 files
- Follow their tickets, search and filter them, and get notified about updates
- Chat with IT on the ticket
- Confirm a fix and rate the support (1 to 5 stars), or reopen the ticket if the problem is still there

**IT support agents**
- Work on the tickets an administrator assigns to them, sorted by urgency
- Change status and priority, write the resolution, reply to the employee or add internal notes the employee can't see
- See every ticket in the help desk (colleagues' tickets are view-only)

**Administrators**
- Overview dashboard: active and unassigned tickets, average time to resolve, satisfaction, workload per agent
- Reports with date ranges: tickets by status, priority and category, daily trend, first-response time, agent performance (CSV export)
- Create, edit, disable and re-enable users; assign roles and departments
- Manage ticket categories and departments
- Assign every new ticket to an agent, right from the dashboard, and reassign at any time (only admins can assign)

**Across the system**
- Ticket numbers like `TKT-0001`, created atomically
- Status flow: Open → In Progress ⇄ Pending → Resolved → Closed
- Full history on every ticket: who changed what, and when (audit trail)
- In-app notifications for new tickets, assignments, status changes and comments
- Role-based access enforced on the server for every endpoint, not just hidden in the UI
- Responsive layout for desktop, tablet and phone

## Screenshots

| | |
|---|---|
| ![Login](docs/screenshots/login.png) | ![Employee dashboard](docs/screenshots/employee-dashboard.png) |
| ![Create ticket](docs/screenshots/create-ticket.png) | ![Ticket details](docs/screenshots/ticket-details-agent.png) |
| ![Agent dashboard](docs/screenshots/agent-dashboard.png) | ![Reports](docs/screenshots/reports.png) |
| ![Users](docs/screenshots/users.png) | ![Closed and rated](docs/screenshots/ticket-closed-rated.png) |

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router 7, Tailwind CSS 4, Axios, Recharts, lucide-react icons, Vite |
| Backend | Node.js, Express 4 |
| Database | MongoDB with Mongoose |
| Auth | JWT, passwords hashed with bcrypt (`bcryptjs`), role-based access control |
| Security | Helmet, CORS allow-list, login rate limiting, input validation, upload type/size checks |
| Files | Multer, stored on disk (swap-in point for Cloudinary/S3 in `backend/services/storageService.js`) |
| Tests | Jest, Supertest, mongodb-memory-server (73 API tests) |

## Getting started

### 1. Prerequisites

- [Node.js](https://nodejs.org/) 22 LTS, or 20.19+ (`node -v`)
- MongoDB: [MongoDB Community](https://www.mongodb.com/try/download/community) running locally, a free [MongoDB Atlas](https://www.mongodb.com/products/platform/atlas-database) cluster, or no install at all: run `npm run db` in `backend` (see below)
- [Git](https://git-scm.com/)

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
```

Edit `backend/.env`:
- `MONGO_URI`: your local or Atlas connection string
- `JWT_SECRET`: a long random string. Generate one with
  `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

No MongoDB installed? Start a local one in its own terminal and leave it running (data is kept in `backend/.mongo-data`):

```bash
npm run db       # MongoDB on mongodb://127.0.0.1:27017
```

Load the demo data, then start the API:

```bash
npm run seed     # deletes existing data, then creates demo users, categories and 40 tickets
npm run dev      # http://localhost:5000
```

### 3. Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
```

In development, Vite forwards `/api` requests to `localhost:5000`, so no extra setup is needed. If port 5000 is taken (on macOS the AirPlay Receiver uses it), set `PORT=5050` in `backend/.env` and add `API_PROXY_TARGET=http://localhost:5050` to `frontend/.env.local`.

### Demo accounts

All demo accounts use the password `Demo@12345` (set `DEMO_PASSWORD` before seeding to change it).

| Role | Email |
|---|---|
| Administrator | admin@helpdesk.demo |
| IT agent | khalid.agent@helpdesk.demo, noura.agent@helpdesk.demo, fahad.agent@helpdesk.demo |
| Employee | ahmed@helpdesk.demo, sara@helpdesk.demo, omar@helpdesk.demo, layla@helpdesk.demo, yousef@helpdesk.demo |

All names and data are fictional. The login page shows one-click demo buttons in development.

## Running the tests

```bash
cd backend
npm test
```

The tests start a temporary in-memory MongoDB, so they don't touch your real database. The first run downloads a MongoDB binary (about 70 MB). What the tests cover is listed in [docs/Test-Plan.md](docs/Test-Plan.md).

## Project structure

```
smart-it-helpdesk/
├── backend/
│   ├── config/         env + database connection
│   ├── controllers/    request handlers (auth, users, tickets, comments, reports...)
│   ├── middleware/     auth + roles, error handler, file upload rules
│   ├── models/         Mongoose schemas
│   ├── routes/         Express routers
│   ├── services/       ticket access rules, notifications, activity log, file storage
│   ├── utils/          constants, validation, error helpers
│   ├── scripts/seed.js demo data
│   ├── tests/          Jest + Supertest API tests
│   ├── app.js          Express app (used by server and tests)
│   └── server.js       entry point
├── frontend/
│   └── src/
│       ├── api/        Axios client + API calls
│       ├── components/ layout, ticket list, badges, charts, notification bell
│       ├── context/    AuthContext (session)
│       ├── hooks/      URL-driven ticket search
│       ├── pages/      one file per screen
│       ├── routes/     ProtectedRoute (role check)
│       └── utils/      formatting + shared constants
└── docs/               requirements, database design, API reference, test plan, screenshots
```

## API

Full reference: [docs/API-Documentation.md](docs/API-Documentation.md). Main endpoints:

| Method | Endpoint | Who |
|---|---|---|
| POST | `/api/auth/login` | everyone |
| GET | `/api/auth/me` | signed in |
| GET/POST/PATCH | `/api/users` | admin |
| GET | `/api/users/agents` | agent, admin |
| GET/POST | `/api/tickets` | signed in (results depend on role) |
| GET/PATCH | `/api/tickets/:id` | anyone who can see the ticket |
| PATCH | `/api/tickets/:id/assign` | admin |
| POST | `/api/tickets/:id/comments` | anyone who can see the ticket |
| POST | `/api/tickets/:id/attachments` | anyone who can see the ticket |
| POST | `/api/tickets/:id/feedback`, `/reopen` | the requester |
| GET | `/api/notifications` | signed in |
| GET | `/api/reports` | admin |

## Deployment

A typical free setup:

| Part | Service |
|---|---|
| Database | MongoDB Atlas |
| Backend | Render (Web Service) |
| Frontend | Vercel |

**Backend on Render:** root directory `backend`, build command `npm install`, start command `npm start`. Set the environment variables from `.env.example` with `NODE_ENV=production`, your Atlas `MONGO_URI`, a strong `JWT_SECRET`, and `CLIENT_URL` set to your Vercel URL. To load demo data, run `npm run seed -- --force` once from Render's shell.

**Frontend on Vercel:** root directory `frontend`, framework preset Vite. Set `VITE_API_URL` to your backend URL ending in `/api` (for example `https://your-api.onrender.com/api`). Set `VITE_SHOW_DEMO_ACCOUNTS=true` if you want the demo buttons on the live login page. `frontend/vercel.json` already sends every route to `index.html`.

Notes:
- Free hosting limits change often; check current limits before relying on them.
- Render's free disk is wiped on redeploy, so uploaded files are lost. For a lasting deployment, move file storage to Cloudinary or S3 by replacing the three functions in `backend/services/storageService.js`.
- Never commit `.env` files. They are already in `.gitignore`.

## Security notes

- Passwords are stored only as bcrypt hashes and never returned by the API.
- Every endpoint checks the user's role and whether they may see that specific ticket. Tickets a user may not see return 404, so their existence isn't revealed.
- Disabling a user blocks their existing sessions immediately (the user is re-checked on every request).
- Uploads must match both an allowed extension and its MIME type, and are limited to 5 MB. Files are stored under random names and served only to users who can see the ticket.
- Login is rate-limited to 20 failed attempts per IP every 15 minutes.

## Roadmap

Planned features that are not built yet:
- SLA targets per priority with breach warnings
- Email notifications
- Knowledge base of common fixes
- Linking tickets to devices (assets) and QR codes
- Automatic assignment rules

# SkillLink
<<<<<<< HEAD

SkillLink is a full-stack skilled workforce marketplace built with React, Vite, Node.js, Express, MongoDB, and Mongoose.

## Problem statement

Finding a reliable local service professional can be fragmented and difficult to verify. SkillLink provides one place for customers to discover approved workers, request services, manage bookings, and share feedback, while workers manage their profiles and administrators review accounts and platform activity.

## Objectives

- Provide role-based customer, worker, and administrator experiences.
- Make approved worker profiles discoverable by service, skill, and location.
- Track requests, schedule changes, bookings, completion, reviews, and notifications.
- Keep account, booking, review, and verification operations scoped to authorized users.

## Main features

- Customer and worker registration, shared login, password reset, and protected sessions.
- Customer and worker dashboards and profile editing, including worker image and private verification-document uploads.
- Service categories, approved-worker search and filters, and paginated results.
- Service requests, schedule proposals, bookings, cancellation handling, and status history.
- Completed-booking reviews, rating summaries, and in-app notifications.
- Admin dashboards, account controls, worker verification, category management, review moderation, investigation views, and audit logs.

## Technology stack

| Area | Technologies |
| --- | --- |
| Frontend | React, Vite, React Router DOM, Axios, Bootstrap 5 |
| Backend | Node.js, Express 5, JavaScript |
| Data | MongoDB, Mongoose |
| Authentication | bcryptjs, JWT in HttpOnly cookies |
| Validation and uploads | express-validator, Multer |

## Architecture

The React single-page application calls the Express JSON API through Axios. In development, Vite proxies `/api` to the backend. Express validates requests, authenticates the HttpOnly JWT cookie (or an explicit bearer token for API clients), resolves the current role and account state from MongoDB, and delegates to Mongoose-backed controllers. Worker images and verification documents are stored on local disk; documents are only served through authorized endpoints.

For production, frontend and API should share a site (same origin or same-site subdomains) so the `SameSite=Lax` authentication cookie works. Use HTTPS and configure the frontend API base URL and exact allowed CORS origins for the deployment.

## User roles

- **CUSTOMER** — manage own profile, search approved workers, create and track requests/bookings, and review completed work.
- **WORKER** — manage own profile and availability; approved workers can manage services, requests, and bookings.
- **ADMIN** — manage accounts, worker verification, categories, review visibility, notifications, and audit views.

Public admin registration is disabled. Create the first administrator using the controlled seed script below.

## Data model overview

- `User` stores account identity, contact details, role, activation state, password hash, and reset/authentication metadata.
- `WorkerProfile` is a one-to-one user profile for skills, categories, experience, service location, availability, image, and verification history/documents.
- `Category` stores normalized, active/inactive service categories.
- `ServiceRequest` links a customer, worker, worker profile, and category; it stores request details and status history.
- `Booking` references its originating request and participants, and stores schedule proposals, cancellation state, and lifecycle history.
- `Review` links one customer review to a completed booking and worker; a unique booking index prevents duplicate reviews.
- `Notification` belongs to a recipient and may reference related records.
- `AdminActivityLog` records administrative state changes and is exposed read-only to admins.

## Project structure

```text
SkillLink/
|-- client/
|   |-- public/
|   |-- src/
|       |-- components/     Reusable form, navigation, and route components
|       |-- context/        Authentication context
|       |-- layouts/
|       |-- pages/          Registration, dashboards, discovery, and account pages
|       |-- services/       Axios API client
|       |-- App.jsx
|       |-- main.jsx
|   |-- .env.example
|-- server/
|   |-- config/
|   |-- models/             Users, profiles, categories, requests, bookings, reviews, logs, notifications
|   |-- controllers/        Auth, profiles, dashboards, marketplace, booking, review, admin
|   |-- routes/             Auth, category, customer, worker, request, booking, review, admin
|   |-- middleware/         JWT auth, role checks, validation, and uploads
|   |-- scripts/            Admin and category seed/migration scripts
|   |-- test/               Isolated MongoDB integration tests
|   |-- uploads/
|   |-- utils/              Validation, scheduling, notifications, and audit helpers
|   |-- server.js
|   |-- app.js
|-- .gitignore
|-- README.md
|-- TEST_REPORT.md
```

## Setup

1. Install Node.js and MongoDB Community Server.
2. From the project root, run:

```powershell
npm run install:all
```

3. Copy the environment template:

```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

The client file is optional for local development; `/api` is used by default and Vite proxies it to `http://localhost:5000`. Set `VITE_API_BASE_URL` in `client/.env` when the API is hosted at another same-site origin.

4. Set a private JWT secret of at least 32 characters in `server/.env`. Generate one locally with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

5. Ensure `MONGODB_URI` points to your development MongoDB instance. `MONGODB_TEST_URI` must point to a local MongoDB server for integration tests; the test runner uses and drops a separate randomly named database and never targets `MONGODB_URI`.
6. Seed service categories and migrate legacy category names:

```powershell
npm run seed:categories --prefix server
```

For local password reset testing only, set `RESET_FLOW_ENABLED=true` and `NODE_ENV=development`. The reset URL is written to the backend terminal, not returned by the API. Keep this option disabled in production.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `PORT` | Backend HTTP port (default `5000`). |
| `NODE_ENV` | Use `development` locally and `production` behind HTTPS in deployment. |
| `MONGODB_URI` | Application database connection string. |
| `MONGODB_TEST_URI` | Loopback-only MongoDB connection used by the integration tests. |
| `JWT_SECRET` | Private signing secret; at least 32 characters. |
| `JWT_EXPIRES_IN` | JWT lifetime (default `7d`). |
| `CORS_ORIGIN` | Comma-separated exact frontend origins allowed to make credentialed requests. |
| `APP_ORIGIN` | Frontend origin included in development-only password reset links. |
| `RESET_FLOW_ENABLED` | Enables the development reset-link flow only when not in production. |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, `ADMIN_PASSWORD` | Required seed values for the first admin. Optional address fields are also accepted by the seed script. |
| `VITE_API_BASE_URL` | Frontend API base URL, normally `/api`; set at frontend build time. |

Never commit `.env` files or use development/test secrets in production.

## Run

Start both frontend and backend:

```powershell
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:5000
- Health check: http://localhost:5000/api/health

Run each service separately:

```powershell
npm run dev --prefix server
npm run dev --prefix client
```

## Phase 2 authentication

- Customer registration: `POST /api/auth/register`
- Worker registration: `POST /api/auth/register-worker`
- Login/logout/session: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- Password recovery: `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`
- Customer profile: `GET/PUT /api/customers/profile`
- Worker profile/status: `GET/PUT /api/workers/profile`, `GET /api/workers/verification-status`
- Role-gated dashboard checks: `GET /api/workers/dashboard`, `GET /api/admin/dashboard`
- Admin worker verification: `PUT /api/admin/workers/:workerProfileId/verify`

The login cookie is HttpOnly. Use a Postman cookie jar for authenticated requests, or send the token as `Authorization: Bearer <token>` if testing outside a browser. The backend resolves each request's role from MongoDB; client-supplied roles are ignored.

### Postman examples

Customer registration JSON:

```json
{
  "name": "Alex Customer",
  "email": "alex@example.com",
  "phone": "+1 555 123 4567",
  "password": "StrongPass1!",
  "confirmPassword": "StrongPass1!",
  "address": "10 Main Street",
  "city": "Austin",
  "state": "Texas",
  "pincode": "78701"
}
```

For worker registration, first use `GET /api/categories` to choose an active category ID, then submit the same address/account fields to `/api/auth/register-worker`, plus:

```json
{
  "serviceCategoryIds": ["<active-category-id>"],
  "skills": "wiring, repairs",
  "experience": 5,
  "description": "Residential electrical installation and repair."
}
```

Login JSON is `{ "email": "alex@example.com", "password": "StrongPass1!" }`. After login, use the same Postman collection cookie jar for profile/dashboard requests. To verify authorization, try a customer cookie against `/api/admin/dashboard` (403). A pending worker can access `/api/worker/dashboard` and `/api/worker/profile` to see verification status, but restricted worker services return 403 with `WORKER_VERIFICATION_REQUIRED`.

To approve or reject a worker, use the worker profile `_id` from MongoDB:

```json
{ "verificationStatus": "APPROVED" }
```

For rejection, send `{ "verificationStatus": "REJECTED", "reason": "Please update your documents." }`.

### Seed an administrator

Set `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, and a strong `ADMIN_PASSWORD` in `server/.env`, then run:

```powershell
npm run seed:admin --prefix server
```

The seed command creates the first admin only; there is no public admin registration endpoint.

## Phase 3 dashboards and profiles

Protected dashboard APIs return live MongoDB data:

- `GET /api/customer/dashboard` (also available at `/api/customers/dashboard`)
- `GET /api/worker/dashboard` (also available at `/api/workers/dashboard`)
- `GET /api/admin/dashboard`

Customer and worker profile reads/updates are available under the singular API paths requested for Phase 3 (`/api/customer/profile` and `/api/worker/profile`) and remain compatible with the Phase 2 plural paths. Worker updates cover professional details, service-area label, availability, and working hours; verification status is writable only through the admin verification API.

Worker uploads:

- `POST /api/worker/profile-image`, multipart field `profileImage` (JPG/PNG/WebP, 2 MB max). The image read route is authenticated and scoped to the owning worker.
- `POST /api/worker/verification-documents`, multipart field `documents` (up to 5 PDF/JPG/PNG files, 5 MB each). These are stored privately and are not exposed through a public static file route.

### Phase 3 Postman checks

After logging in, keep the HttpOnly cookie in the same Postman cookie jar:

- Send `GET /api/customer/dashboard`, `GET /api/worker/dashboard`, or `GET /api/admin/dashboard` with the matching role account.
- Send `PUT /api/customer/profile` with JSON such as `{ "name": "Alex Customer", "phone": "+1 555 123 4567", "city": "Austin" }`.
- Send `PUT /api/worker/profile` with JSON such as `{ "skills": ["wiring", "repairs"], "experience": 6, "availability": { "status": "AVAILABLE", "weekdays": ["Monday", "Wednesday"], "startTime": "09:00", "endTime": "17:00" } }`. Verification status is not editable through this endpoint.
- Send worker uploads as `form-data`: `profileImage` (one image file) or `documents` (one or more document files).
- Confirm a pending worker can read their dashboard/profile, cannot use `GET /api/worker/services`, and a customer receives 403 from `/api/admin/dashboard`.

Phase 5 adds MongoDB-backed service requests, bookings, status history, schedule proposals, and in-app notifications. Dashboard request and booking counts now use these collections.

## Phase 4 categories and worker search

The `Category` model adds category descriptions, optional HTTP(S) image URLs, active state, case-insensitive normalized names, and timestamps. Worker profiles keep the old category-name snapshots for compatibility and add `serviceCategoryIds` references. The service-location fields (`city`, `area`, `areas`) are separate from the worker's private residential address. Run the category seed command after setup; it seeds the example categories, reconciles the existing `name`-based categories, and migrates legacy worker category names. Unknown legacy names are created inactive for admin review.

Category APIs:

- `GET /api/categories` returns active categories and approved, searchable worker counts. `?search=...` filters category names.
- `GET /api/categories/:id` returns an active category; admins can also read inactive categories.
- `GET /api/categories?includeInactive=true` requires an admin session.
- Admin-only changes: `POST /api/categories`, `PUT /api/categories/:id`, `PATCH /api/categories/:id/status` with `{ "isActive": false }`.

Customer worker search (customer login required):

- `GET /api/workers/search` accepts `q`, `name`, `categoryId`, `city`, `area`, `skill`, `minExperience`, `maxExperience`, `availability`, `sort`, `page`, and `limit`.
- `GET /api/workers/categories/:categoryId` returns a category-filtered page of workers.
- `GET /api/workers/:id` returns public details for an approved worker; `GET /api/workers/:id/profile-image` serves that worker's approved profile image.
- Pagination is returned as `{ "page": 1, "limit": 12, "total": 0, "pages": 0 }`. Sort values are `experienceAsc`, `experienceDesc`, and `nameAsc`.
- Only active worker accounts, approved profiles, active category references, and profiles with a service city and description are searchable. Residential address, email, verification documents, and authentication fields are not returned.

Worker service APIs (worker login; service/location/availability changes additionally require approval):

- `PUT /api/worker/services` with `{ "serviceCategoryIds": ["<categoryId>"], "skills": ["wiring"], "description": "..." }`.
- `PUT /api/worker/service-location` with `{ "city": "Austin", "area": "South Congress", "areas": ["Downtown"] }`.
- `GET /api/worker/availability` and `PUT /api/worker/availability` with `{ "status": "AVAILABLE", "weekdays": ["Monday"], "startTime": "09:00", "endTime": "17:00" }`.

For Postman, log in with the appropriate role and keep the HttpOnly cookie jar enabled. Try name and city filters together, then add a category ID, experience bounds, and `page=2&limit=1`. Verify inactive categories disappear after the admin status PATCH; pending/rejected workers return no public details and do not appear in search. A worker using an inactive category ID receives HTTP 400, while a non-admin category mutation or non-customer search receives HTTP 403.

## Phase 5 service requests and bookings

All endpoints below require the HttpOnly login cookie (or a bearer JWT for API clients). Requests are scoped to the authenticated customer or assigned worker; roles are resolved from the database.

Customer request APIs:

- `POST /api/requests` creates a request for an active category offered by an approved worker. The request body includes `workerId`, `categoryId`, `serviceTitle`, `description`, `preferredDate` (`YYYY-MM-DD`), `preferredTime` and `preferredEndTime` (`HH:mm`), `serviceAddress`, `city`, `area`, `pincode`, and a unique per-attempt `idempotencyKey` UUID v4. Optional `additionalInstructions` may be included.
- `GET /api/requests/my-requests` lists the customer's requests. `GET /api/requests/:id` reads one owned request.
- `PATCH /api/requests/:id/cancel` cancels a pending request, with an optional `{ "reason": "..." }`.

Worker request APIs (approved workers only):

- `GET /api/worker/requests` lists assigned requests; `GET /api/worker/requests/:id` reads one.
- `PATCH /api/worker/requests/:id/accept` accepts a pending request and creates its booking.
- `PATCH /api/worker/requests/:id/reject` rejects a pending request; provide `{ "reason": "..." }`.
- `PATCH /api/worker/requests/:id/propose-schedule` proposes an alternate time using `{ "date": "2030-07-18", "startTime": "12:00", "endTime": "13:00", "message": "..." }`. A customer must approve it before the booking is confirmed.

Booking APIs:

- `GET /api/bookings/customer` and `GET /api/bookings/worker` list the current user's bookings. Both accept comma-separated `status`, plus `page` and `limit` (maximum 50). `GET /api/bookings/:id` is owner-scoped.
- `PATCH /api/bookings/:id/approve-schedule` and `PATCH /api/bookings/:id/reject-schedule` resolve a pending worker proposal.
- `PATCH /api/bookings/:id/start` changes an accepted booking to `IN_PROGRESS`; `PATCH /api/bookings/:id/complete` completes an in-progress booking.
- `PATCH /api/bookings/:id/cancel` lets the customer request cancellation of an accepted booking. The worker resolves it with `{ "decision": "APPROVE" }` or `{ "decision": "REJECT" }`. A worker may also cancel an accepted booking directly with an optional reason.

Request statuses are `PENDING`, `ACCEPTED`, `REJECTED`, and `CANCELLED`. Booking statuses additionally include `IN_PROGRESS` and `COMPLETED`. The API records status history and notifies participants in-app. `GET /api/notifications?limit=20` lists the current user's notifications; use `PATCH /api/notifications/:id/read` or `PATCH /api/notifications/read-all` to mark them read.

### Phase 5 Postman example

Log in as a customer and let Postman retain the HttpOnly cookie. Submit `POST /api/requests` with a category ID returned by `GET /api/categories` and an approved worker ID returned by worker search:

```json
{
  "workerId": "<approved-worker-id>",
  "categoryId": "<active-category-id>",
  "serviceTitle": "Kitchen wiring repair",
  "description": "Inspect and repair the kitchen wiring.",
  "preferredDate": "2030-07-18",
  "preferredTime": "10:00",
  "preferredEndTime": "12:00",
  "serviceAddress": "50 Customer Lane",
  "city": "Austin",
  "area": "North Loop",
  "pincode": "78702",
  "additionalInstructions": "Call on arrival.",
  "idempotencyKey": "f99b2508-b3c8-4c8f-a514-0e096489a876"
}
```

Log in as that worker and accept the returned request ID using `PATCH /api/worker/requests/:id/accept` with `{}`. As the customer, inspect `GET /api/bookings/customer` and the booking details. To test a proposal instead, submit an alternate date/time as the worker and approve or reject it as the customer. Reusing an idempotency key with changed request content returns HTTP 409; a schedule conflict also returns HTTP 409 and a `SCHEDULE_CONFLICT` code. Use separate customer and worker sessions to verify ownership and role restrictions.

Schedule dates and times use the supplied calendar date and 24-hour clock values; the application does not currently configure per-user time zones. Worker availability is checked against the selected date and time, and overlapping accepted or in-progress bookings are rejected.

## Phase 6 reviews and booking tracking

Reviews are stored in MongoDB and are available only for completed bookings. A customer can submit one review per booking and edit it within 14 days. Ratings are aggregated from visible reviews for worker search results, public worker details, and customer/worker dashboards.

Review APIs (authenticated):

- `POST /api/reviews` (CUSTOMER) with `bookingId`, `overallRating`, `serviceQuality`, `professionalism`, `communication`, `punctuality` (each 1-5), and `reviewText` (10-2000 characters).
- `GET /api/reviews/my-reviews` lists the signed-in customer's reviews; `GET /api/reviews/booking/:bookingId` checks a review for an owned booking.
- `GET /api/reviews/worker/:workerId` returns visible reviews and the rating summary. Customers can view approved workers; workers can view their own reviews.
- `GET /api/reviews/:id` reads a review; `PUT /api/reviews/:id` lets its customer update one or more rating/text fields during the 14-day edit window.
- `GET /api/workers/:id/ratings` returns the public rating summary and latest reviews. `GET /api/worker/ratings/summary` returns the signed-in worker's own summary.

Booking tracking APIs (CUSTOMER or assigned WORKER):

- `GET /api/bookings/:id/tracking` returns the current status and a chronological timeline combining request, booking, and schedule-proposal events.
- `GET /api/bookings/:id/history` returns the same timeline as a history list.
- Completing a booking creates a deduplicated in-app review reminder. Submitting a review marks its reminder read and notifies the worker.

### Phase 6 Postman example

Log in as the customer who owns a completed booking, retaining the HttpOnly cookie (or send a bearer JWT). Submit:

```json
{
  "bookingId": "<completed-booking-id>",
  "overallRating": 5,
  "serviceQuality": 5,
  "professionalism": 5,
  "communication": 4,
  "punctuality": 5,
  "reviewText": "Careful work, clear communication, and a clean finish."
}
```

Use the returned review ID with `PUT /api/reviews/:id` to edit it, and `GET /api/reviews/my-reviews` to confirm it appears. Check worker ratings with `GET /api/reviews/worker/:workerId`, and use `GET /api/bookings/:id/tracking` as either booking participant. Duplicate reviews return HTTP 409; a customer who does not own the completed booking cannot submit or edit its review.

For existing databases, run the booking-history migration to populate canonical timeline fields:

```powershell
npm run migrate:booking-history --prefix server
```

If the existing `reviews` collection has outdated indexes from an older review model, back up the collection and run `npm run migrate:review-indexes --prefix server`. This migration stops without changing indexes if it finds legacy review documents that lack `bookingId`; those records must be handled before rerunning it. Review image uploads are not implemented; `reviewImages` remains empty.

## Phase 7 admin panel

Every `/api/admin/*` endpoint requires an authenticated `ADMIN` account. Customer and worker role claims are loaded from MongoDB; public admin registration remains disabled. The admin dashboard returns live counts for users, worker verification, categories, service requests, bookings, and visible review ratings, plus recent registrations, verifications, bookings, reviews, and administrative activity.

Admin management APIs:

- Dashboard: `GET /api/admin/dashboard`
- Customers: `GET /api/admin/customers` supports `q`, `status=active|inactive`, `sortBy=name|email|createdAt`, `order=asc|desc`, `page`, and `limit`; `GET /api/admin/customers/:id` includes recent booking history; `PATCH /api/admin/customers/:id/status` accepts `{ "isActive": false }`.
- Workers: `GET /api/admin/workers` supports `q` (name/email/phone/skill), `verificationStatus`, `accountStatus`, `categoryId`, `city`, sorting, and pagination; `GET /api/admin/workers/:id` includes profile, ratings, reviews, documents, and recent bookings; `PATCH /api/admin/workers/:id/status` accepts `{ "isActive": false }`.
- Private worker files: `GET /api/admin/workers/:id/profile-image` and `GET /api/admin/verifications/:workerId/documents/:filename` require an admin session. Verification documents are not served from a public static directory.
- Verification: `GET /api/admin/verifications/pending`, `GET /api/admin/verifications/:workerId`, `GET /api/admin/verifications/history`; approve with `PATCH /api/admin/verifications/:workerId/approve`, reject with `PATCH /api/admin/verifications/:workerId/reject` and `{ "reason": "Please provide a clearer document." }`. Only pending applications can be decided. Each decision stores the administrator, timestamp, status, and reason; workers receive an in-app notification. The legacy `PUT /api/admin/workers/:workerProfileId/verify` endpoint remains supported.
- Bookings and requests: `GET /api/admin/bookings` and `GET /api/admin/requests` support record ID or customer/worker/service search, status, category, creation date range, ordering, and pagination. The corresponding `/:id` endpoints include related participants and status history. These are investigation-only endpoints; admins cannot directly change booking or request statuses.
- Reviews: `GET /api/admin/reviews` supports worker-name, rating, visibility, date, and pagination filters. `PATCH /api/admin/reviews/:id/hide` and `/restore` require a reason and append moderation history without changing the customer's review or ratings. Hidden reviews no longer contribute to public worker ratings.
- Audit log: `GET /api/admin/activity-logs` supports action, record type, date range, and pagination filters. Logs are read-only and exclude credential fields.
- Notifications: administrators use `GET /api/notifications`, `PATCH /api/notifications/:id/read`, and `PATCH /api/notifications/read-all`. New registrations, worker verification submissions, and verification decisions generate relevant in-app notices.
- Categories: the existing admin-only `POST /api/categories`, `PUT /api/categories/:id`, and `PATCH /api/categories/:id/status` APIs are reused. Deactivation hides a category from customer options without deleting historical records.

### Phase 7 Postman checks

Log in with the seeded administrator and keep the HttpOnly cookie jar enabled (or send `Authorization: Bearer <token>`). Example requests:

```http
GET /api/admin/dashboard
GET /api/admin/customers?q=alex&status=active&page=1&limit=10
GET /api/admin/workers?verificationStatus=PENDING&city=Austin
GET /api/admin/verifications/pending
PATCH /api/admin/verifications/<worker-user-id>/reject
Content-Type: application/json

{ "reason": "Please submit a clearer identity document." }
```

Also verify that a customer and a worker receive HTTP 403 from admin endpoints; a deactivated account's existing token is rejected; a non-admin cannot fetch verification documents or audit logs; and hiding then restoring a review updates public rating aggregates while preserving moderation history. Admin accounts are created only through the controlled `npm run seed:admin --prefix server` setup process.

## Phase 8 testing and final checks

The backend integration suite uses Node's built-in test runner and a dedicated local MongoDB database. It refuses non-loopback MongoDB hosts, generates a unique database name, and drops only that test database when the run finishes. Set the test URI in the current PowerShell session, then run:

```powershell
$env:MONGODB_TEST_URI = "mongodb://127.0.0.1:27017/skilllink_test"
npm test --prefix server
npm run lint --prefix client
npm run build
```

The test suite covers registration and duplicate-email handling, password hashing and reset, cookie sessions and role authorization, profile updates, upload limits/content signatures, verification and search visibility, request idempotency, booking completion and tracking, review uniqueness/moderation, notifications, admin activity, and logout. See [TEST_REPORT.md](./TEST_REPORT.md) for the executed cases and the remaining coverage limitations.

There is no committed Postman collection; the endpoint examples in this README can be imported or sent directly. For browser/API smoke testing, keep the frontend, backend, and MongoDB running and use the seeded admin plus separate customer and worker accounts. Do not use production accounts or data for test workflows.

## Screenshots

No demonstration screenshots are currently checked into the repository. Add approved screenshots under `docs/screenshots/` and link them here when they are available.

## Deployment preparation

Deployment has not been performed. A deployment should use:

1. **MongoDB Atlas** (or another managed MongoDB service) with a dedicated database user, least-privilege access, network restrictions, and backups. Set `MONGODB_URI` only in the backend host's secret configuration.
2. **A Node.js backend host** that supports Express, environment variables, HTTPS, and persistent disk for `server/uploads/`. Start it with `npm start --prefix server`; set `NODE_ENV=production`, `PORT`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGIN`, and `MONGODB_URI`. Seed an administrator using the host's protected environment and `npm run seed:admin --prefix server`.
3. **A static frontend host** that runs `npm run build --prefix client` and serves `client/dist`. Set `VITE_API_BASE_URL` at build time and configure the host's SPA fallback to `index.html`.
4. **A same-site frontend/API arrangement** (same origin via reverse proxy or HTTPS subdomains on the same site). Configure `CORS_ORIGIN` with the exact frontend origin. The authentication cookie is `HttpOnly`, `SameSite=Lax`, and `Secure` in production. A frontend and API on unrelated sites will not work with the current cookie policy.

Worker images and verification documents are stored on local disk. Use a host with persistent storage or add a private object-storage adapter before deploying to an ephemeral/serverless filesystem. Email delivery is not configured; password reset links are available only in the development flow and are not returned in API responses. No credentials are required in this README, and no deployment or publication is performed by these instructions.

## Future enhancements

- Configure a production email provider for password recovery and account notifications.
- Add private object storage for worker uploads and an operational retention policy.
- Add automated browser tests and broaden API integration coverage for every schedule/cancellation branch.
- Configure monitoring, backups, and deployment-specific health/readiness checks.
=======
SkillLink is a skilled workforce marketplace that connects customers with service professionals through a centralized digital platform.  The project provides three major dashboards: Customer, Worker, and Admin.
>>>>>>> 4d83a91e5fba77003d38e83d66ba421dced0f7cc
>>>>>>> ## 🎥 Project Demo Video

Watch the complete demonstration of the SkillLink – Full-Stack Skilled Workforce Marketplace.

*Demo Video:* [Click here to watch the SkillLink Project Demo](https://drive.google.com/file/d/1I9ApJWtTFPvV-wIegd_zUm0LyMOeCrx3/view?usp=drive_link)

The demonstration covers:
- Customer registration and login
- Worker registration and login
- Customer dashboard
- Worker dashboard
- Service categories and worker search
- Service requests and booking management
- Booking tracking
- Reviews and ratings
- Admin dashboard and worker verification

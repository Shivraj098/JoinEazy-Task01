# Joineazy

Coursework management for two audiences. Professors run courses, publish assignments and see who
has submitted. Students join courses, form groups and record their submissions.

Files never pass through this application. Each assignment carries a OneDrive link, students
upload there, and Joineazy records the acknowledgment. That keeps storage, virus scanning and
file permissions with OneDrive, at the cost of not being able to prove an upload happened.

Live at <https://joineazy-task01.vercel.app/>.

## What it does

A student signs up with their institutional ID and joins courses by code. Inside a course they
see each assignment with its deadline and status. Individual work is acknowledged by the student.
Group work is acknowledged once, by the group leader, and applies to every member.

A professor signs up with an access code issued by whoever operates the deployment. They create
courses, share the join code (or add students by email or ID), publish assignments to the whole
course or to selected groups, and filter submissions by status. A professor sees only their own
courses. An administrator, created by the seed script, sees all of them.

## Screens

| Sign in                                | Student dashboard                                            |
| -------------------------------------- | ------------------------------------------------------------ |
| ![Sign in](docs/screenshots/login.png) | ![Student dashboard](docs/screenshots/student-dashboard.png) |

| Course view                                         | Group submission                                             |
| --------------------------------------------------- | ------------------------------------------------------------ |
| ![Course view](docs/screenshots/student-course.png) | ![Group submission](docs/screenshots/group-acknowledged.png) |

| Professor dashboard                                              | Submission monitoring                                     |
| ---------------------------------------------------------------- | --------------------------------------------------------- |
| ![Professor dashboard](docs/screenshots/professor-dashboard.png) | ![Monitoring](docs/screenshots/submission-monitoring.png) |

| New assignment                                          | Phone layout                                                                      |
| ------------------------------------------------------- | --------------------------------------------------------------------------------- |
| ![New assignment](docs/screenshots/assignment-form.png) | <img src="docs/screenshots/mobile-assignment.png" alt="Phone layout" width="260"> |

## Interface decisions

The course is the unit both roles think in, so the home screen is a grid of courses and every
other screen hangs off one of them.

An assignment page answers three questions in order: what is asked, where to upload, and whether
it is recorded. When a student cannot acknowledge, the panel says why (no group yet, or waiting
for the leader) instead of showing a disabled button.

Acknowledgment cannot be undone, so it takes two deliberate steps.

The monitoring bar draws one segment per student or group. A percentage says how far along a
class is; the segments also show how many are still missing and how many are overdue.

Status is always written out. Colour and icons repeat it but never carry it alone. Motion is
limited to confirming a submission and is disabled for users who ask for reduced motion.

## Stack

React 19, Vite, React Router and Tailwind CSS 4 on the client. Node.js 22, Express 5, Zod and
Prisma 7 on the server, with PostgreSQL. Sessions are JWTs in an HttpOnly cookie. Tests use
Vitest and Supertest. Production runs on Vercel with a Neon database.

## Running it

Requires Node.js 22 and PostgreSQL. The Compose file provides one on port 5433.

```powershell
npm install
Copy-Item .env.example .env
```

Fill in `.env`, then create the schema and the administrator:

```powershell
npm run db:up
npm run db:deploy
npm run db:seed
```

Start the API and the client in separate terminals, then open <http://localhost:5173>.

```powershell
npm run dev:backend
```

```powershell
npm run dev:frontend
```

`docker compose up --build` runs the database, API and client together.

### Configuration

| Variable                                      | Notes                                                                                                    |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                | Runtime connection. Use the pooled string on Neon                                                        |
| `DIRECT_URL`                                  | Direct connection for migrations and seeding                                                             |
| `JWT_SECRET`                                  | At least 32 characters                                                                                   |
| `PROFESSOR_SIGNUP_CODE`                       | At least 12 characters, or empty to close professor sign-up. A shorter value stops the API from starting |
| `JWT_EXPIRES_IN_HOURS`                        | Defaults to 24                                                                                           |
| `APP_ORIGIN`                                  | Client origin in local development                                                                       |
| `AUTH_COOKIE_NAME`                            | Defaults to `joineazy_session`                                                                           |
| `BCRYPT_ROUNDS`                               | Defaults to 12                                                                                           |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Read by the seed script only                                                                             |

### Checks

CI runs these on every push, and the Vercel build repeats the type check.

```powershell
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

The automated tests mock the database, so they cover rules and access control but not SQL.
Exercise schema changes against a real PostgreSQL instance before releasing them.

## Code layout

```text
api/                 Vercel function entry point
backend/prisma/      Schema, migrations, seed
backend/src/modules/ One folder per feature: routes, request schemas, service
frontend/src/
  components/        Shared controls and layout
  features/          Screens, grouped by feature
  lib/               API client, types, formatting
```

```mermaid
flowchart TD
    App --> AuthPage
    App --> AppShell
    AppShell --> DashboardPage --> CourseGrid
    AppShell --> CoursePage
    CoursePage --> StaffCourse
    CoursePage --> StudentAssignmentList
    CoursePage --> GroupPanel
    AppShell --> AssignmentPage
    AssignmentPage --> StaffAssignment
    AssignmentPage --> StudentAssignmentDetail
    AppShell --> AssignmentFormPage
```

The reasoning behind the backend and the schema is in [system design](docs/SYSTEM_DESIGN.md) and
[database design](docs/DATABASE_DESIGN.md).

## API

All routes sit under `/api`. Responses are `{ "data": ... }` or
`{ "error": { "code", "message", "details" } }`. "Staff" is the course's professor or an
administrator.

| Method and path                                      | Who                | Purpose                     |
| ---------------------------------------------------- | ------------------ | --------------------------- |
| `GET /health`, `GET /health/ready`                   | Anyone             | Process and database checks |
| `POST /auth/register`                                | Anyone             | Student sign-up             |
| `POST /auth/register/professor`                      | Access code holder | Professor sign-up           |
| `POST /auth/login`, `POST /auth/logout`              | Anyone             | Start or end a session      |
| `GET /auth/me`                                       | Signed in          | Current user                |
| `GET /dashboard`                                     | Signed in          | Course cards and totals     |
| `GET /courses`, `GET /courses/:courseId`             | Member             | Read courses                |
| `POST /courses`                                      | Professor, admin   | Create a course             |
| `PATCH /courses/:courseId`                           | Staff              | Edit a course               |
| `POST /courses/join`                                 | Student            | Join by code                |
| `GET`, `POST /courses/:courseId/students`            | Staff              | Roster                      |
| `GET`, `POST /courses/:courseId/group`               | Enrolled student   | Read or create own group    |
| `GET /courses/:courseId/group/candidates?q=`         | Group leader       | Classmates without a group  |
| `POST /courses/:courseId/group/members`              | Group leader       | Add a member                |
| `GET /courses/:courseId/groups`                      | Staff              | All groups                  |
| `GET /courses/:courseId/assignments`                 | Member             | List assignments            |
| `POST /courses/:courseId/assignments`                | Staff              | Publish an assignment       |
| `GET /assignments/:assignmentId`                     | Member             | Read one                    |
| `PATCH /assignments/:assignmentId`                   | Staff              | Edit                        |
| `GET /assignments/:assignmentId/submissions?status=` | Staff              | Monitor                     |
| `POST /assignments/:assignmentId/acknowledge`        | Student            | Acknowledge. Idempotent     |

`status` is one of `PENDING`, `OVERDUE`, `SUBMITTED` or `SUBMITTED_LATE`.

## Releasing

Vercel serves the client and runs the API as one function, which keeps the session cookie
first-party. It does **not** apply database migrations. A release that changes the schema needs
them applied first:

1. Create a Neon branch of production as a restore point.
2. Point `DIRECT_URL` at production and run `npm run db:deploy`.
3. Confirm `PROFESSOR_SIGNUP_CODE`, `JWT_SECRET` and `DATABASE_URL` are set in Vercel. Preview
   deployments should use a separate database.
4. Deploy, check `/api/health/ready`, and sign in once as each role.

The migration that introduces courses needs an administrator account if the database already
holds students or assignments. It assigns that data to a course called "Round 1 Coursework".

## Not handled yet

Students cannot be removed from a course or group, and courses and assignments cannot be
deleted. Someone who joins a group after it has acknowledged is covered by that acknowledgment.
Sign-in and sign-up are not rate limited, which matters most for the professor access code: use
a long random value and rotate it if it leaks. Student IDs are not checked against any
institutional registry.

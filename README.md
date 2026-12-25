# Joineazy

Joineazy manages coursework for students and professors. Professors run courses, publish
assignments and track who has submitted. Students join courses, form groups and acknowledge
their submissions.

Assignment files stay in OneDrive. Joineazy stores the upload link and the acknowledgment, not
the file.

**Live application:** <https://joineazy-task01.vercel.app/>

## Features

**Students**

- Register and sign in, join courses with a code, and see every course with its progress.
- Acknowledge individual assignments themselves, through a two-step confirmation.
- Create one group per course and, as leader, add classmates.
- For group assignments, only the leader acknowledges, and every member sees it.

**Professors**

- Register with an access code and manage their own courses only.
- Share a join code, or add a registered student by email or student ID.
- Create and edit individual or group assignments, for the whole course or selected groups.
- See student counts and submission rates, and filter each assignment's submissions by status.

An administrator account sees and manages every course.

## Screenshots

| Sign in                                | Student dashboard                                            |
| -------------------------------------- | ------------------------------------------------------------ |
| ![Sign in](docs/screenshots/login.png) | ![Student dashboard](docs/screenshots/student-dashboard.png) |

| Course assignments                                         | Group acknowledgment                                             |
| ---------------------------------------------------------- | ---------------------------------------------------------------- |
| ![Course assignments](docs/screenshots/student-course.png) | ![Group acknowledgment](docs/screenshots/group-acknowledged.png) |

| Professor dashboard                                              | Submission monitoring                                                |
| ---------------------------------------------------------------- | -------------------------------------------------------------------- |
| ![Professor dashboard](docs/screenshots/professor-dashboard.png) | ![Submission monitoring](docs/screenshots/submission-monitoring.png) |

| Assignment form                                          | On a phone                                                                                 |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| ![Assignment form](docs/screenshots/assignment-form.png) | <img src="docs/screenshots/mobile-assignment.png" alt="Assignment on a phone" width="260"> |

## Design choices

- **Courses first.** Both roles think in courses, so the dashboard is a grid of course cards and
  everything else sits inside a course.
- **One next action.** An assignment page shows the instructions, the upload link and a single
  acknowledgment panel that says why the button is unavailable when it is.
- **Status in words.** Every status has a text label; colour and the checkmark only reinforce it.
- **Progress that means something.** The professor's monitoring bar has one segment per student
  or group, so gaps are visible at a glance.
- **Restrained motion.** A stamp-like checkmark and a filling bar mark a completed submission.
  Reduced-motion settings are respected.
- **Accessible basics.** Labelled inputs, visible focus, native modal dialogs and layouts that
  work from phone width upwards.

## Technology

React 19, Vite, React Router and Tailwind CSS 4 on the client. Node.js 22, Express 5, Zod and
Prisma 7 on the server. PostgreSQL (Neon in production, Docker locally). JWT sessions in an
HttpOnly cookie. Vitest and Supertest. Hosted on Vercel.

## Architecture

```mermaid
flowchart LR
    Browser --> SPA[React app]
    SPA -->|same-origin /api| API[Express API]
    API --> Guards[Authentication, role and ownership checks]
    Guards --> Services[Courses, groups, assignments, submissions, dashboard]
    Services --> Prisma --> DB[(PostgreSQL)]
```

### Components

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

More detail: [system design](docs/SYSTEM_DESIGN.md) and [database design](docs/DATABASE_DESIGN.md).

## Run locally

You need Node.js 22 and either Docker or a PostgreSQL database.

```powershell
npm install
Copy-Item .env.example .env
```

In `.env`, set `JWT_SECRET`, `PROFESSOR_SIGNUP_CODE` and the `ADMIN_*` values. Then:

```powershell
npm run db:up
npm run db:deploy
npm run db:seed
```

Run each of these in its own terminal and open <http://localhost:5173>:

```powershell
npm run dev:backend
```

```powershell
npm run dev:frontend
```

To run everything in containers instead, use `docker compose up --build`.

### Environment variables

| Variable                                      | Purpose                                                                     | Secret        |
| --------------------------------------------- | --------------------------------------------------------------------------- | ------------- |
| `DATABASE_URL`                                | Runtime PostgreSQL connection (pooled on Neon)                              | Yes           |
| `DIRECT_URL`                                  | Direct connection for migrations                                            | Yes           |
| `JWT_SECRET`                                  | Session signing key, at least 32 characters                                 | Yes           |
| `PROFESSOR_SIGNUP_CODE`                       | Code professors need to register, at least 12 characters. Empty disables it | Yes           |
| `JWT_EXPIRES_IN_HOURS`                        | Session lifetime, default 24                                                | No            |
| `APP_ORIGIN`                                  | Allowed origin in local development                                         | No            |
| `AUTH_COOKIE_NAME`                            | Session cookie name                                                         | No            |
| `BCRYPT_ROUNDS`                               | Password hashing cost, default 12                                           | No            |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Used by the seed to create the administrator                                | Password only |

### Checks

```powershell
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

## API

Routes are under `/api`. Success returns `{ "data": ... }`; failure returns
`{ "error": { "code", "message", "details" } }`. "Staff" means the course's professor or an
administrator.

| Method     | Path                                             | Access                      | Purpose                                                |
| ---------- | ------------------------------------------------ | --------------------------- | ------------------------------------------------------ |
| GET        | `/health`, `/health/ready`                       | Public                      | Liveness and database readiness                        |
| POST       | `/auth/register`                                 | Public                      | Register a student                                     |
| POST       | `/auth/register/professor`                       | Access code                 | Register a professor                                   |
| POST       | `/auth/login`                                    | Public                      | Sign in; optional `portal` of `STUDENT` or `PROFESSOR` |
| POST       | `/auth/logout`                                   | Public                      | Clear the session                                      |
| GET        | `/auth/me`                                       | Signed in                   | Current user                                           |
| GET        | `/dashboard`                                     | Signed in                   | Course cards, totals and status breakdown              |
| GET        | `/courses`                                       | Signed in                   | Visible courses                                        |
| POST       | `/courses`                                       | Professor, admin            | Create a course                                        |
| GET, PATCH | `/courses/:courseId`                             | Member (GET), staff (PATCH) | Read or edit a course                                  |
| POST       | `/courses/join`                                  | Student                     | Join by code                                           |
| GET, POST  | `/courses/:courseId/students`                    | Staff                       | Roster; add a student                                  |
| GET, POST  | `/courses/:courseId/group`                       | Enrolled student            | My group; create one                                   |
| GET        | `/courses/:courseId/group/candidates?q=`         | Group leader                | Classmates without a group                             |
| POST       | `/courses/:courseId/group/members`               | Group leader                | Add a member                                           |
| GET        | `/courses/:courseId/groups`                      | Staff                       | All groups                                             |
| GET        | `/courses/:courseId/assignments`                 | Member                      | Assignments with state or summary                      |
| POST       | `/courses/:courseId/assignments`                 | Staff                       | Create an assignment                                   |
| GET        | `/assignments/:assignmentId`                     | Member                      | Assignment detail                                      |
| PATCH      | `/assignments/:assignmentId`                     | Staff                       | Edit an assignment                                     |
| GET        | `/assignments/:assignmentId/submissions?status=` | Staff                       | Monitor submissions                                    |
| POST       | `/assignments/:assignmentId/acknowledge`         | Student                     | Acknowledge; safe to repeat                            |

Statuses are `PENDING`, `OVERDUE`, `SUBMITTED` and `SUBMITTED_LATE`.

## Deployment

One Vercel project serves the built React app and runs the Express API from `api/index.ts`, so
the session cookie stays first-party. The database is on Neon.

1. Take a Neon backup branch before applying new migrations to an existing database.
2. Apply migrations with `npm run db:deploy`. Upgrading a database that already holds data needs
   an administrator account; it becomes the owner of the "Round 1 Coursework" course.
3. In Vercel, set `DATABASE_URL`, `JWT_SECRET` and `PROFESSOR_SIGNUP_CODE`. Give Preview
   deployments their own database.
4. Deploy, then check `/api/health/ready` and walk through both roles.

Free-tier limits and terms can change, and an idle Neon database takes a moment to wake.

## Known limitations

- Student IDs are not verified against an institution.
- Students cannot be removed from courses or groups, and courses and assignments cannot be deleted.
- A group's acknowledgment also covers members who join it afterwards.
- Sign-in and registration are not rate limited.

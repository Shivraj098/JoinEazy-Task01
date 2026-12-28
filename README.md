# JoinEazy

**Coursework coordination for professors, students, and group submissions.**

JoinEazy provides a shared workflow for creating courses, publishing
assignments, organizing student groups, and recording submission
acknowledgements. Assignment files remain in OneDrive; JoinEazy records the
acknowledgement rather than copying files into its own storage.

**Live application:** https://joineazy-task01.vercel.app  
**Repository:** https://github.com/Shivraj098/JoinEazy-Task01  
**Demo walkthrough:** https://www.loom.com/share/c5164d9a91594793b8ef39a511647a89

## Overview

JoinEazy supports two primary roles:

- **Professors** create courses, enrol students, create assignments, target a
  whole course or selected groups, and monitor acknowledgements.
- **Students** join courses, form groups, view assignment deadlines, and
  acknowledge individual or group submissions.

The application records that a student or group representative has
acknowledged an assignment. It does not upload or verify the underlying file
in OneDrive. This distinction is important: the product tracks submission
acknowledgement, not file receipt or file correctness.

## Key workflows

- Student registration using email and an institutional student ID.
- Professor registration guarded by a deployment-managed access code.
- Course creation, join-code enrolment, and staff-managed student additions.
- Group creation, membership, and leader assignment.
- Assignment targeting to all students or selected groups.
- Individual acknowledgements and group acknowledgements by the group leader.
- Submission monitoring with status and overdue visibility.
- Administrator access to course oversight.

## Architecture

The repository is an npm-workspaces monorepo with a React/Vite client and an
Express API. Prisma models the PostgreSQL data and the API enforces role and
course boundaries.

```mermaid
flowchart TD
  B[Browser] --> FE[React and Vite frontend]
  FE --> API[Express API]
  API --> AUTH[Authentication and role checks]
  API --> SERVICES[Course, group and assignment services]
  SERVICES --> PRISMA[Prisma ORM]
  PRISMA --> DB[(PostgreSQL)]
  STUDENT[Student] --> OD[OneDrive assignment link]
  API --> ACK[Submission acknowledgement records]
```

### Data model notes

The schema separates users, courses, enrolments, groups, assignments,
assignment-group targeting, and submission records.

Composite uniqueness constraints prevent duplicate course membership and
duplicate acknowledgements for the same assignment/student or assignment/
group. The schema also links group membership to course enrolment so a user
cannot be represented as a member of a group outside the corresponding course
enrolment.

### Important design decisions

- **Acknowledgement rather than file upload.** OneDrive remains the file
  storage and permission boundary. JoinEazy records acknowledgement metadata,
  not evidence that a file exists or is correct.
- **Group leader as submission actor.** A group submission is recorded once
  for the group, with the leader identified as the actor.
- **Explicit roles.** Student, professor, and administrator roles are distinct
  in the data model and route authorization.
- **Course-scoped organization.** Courses are the boundary for enrolment,
  groups, assignments, and monitoring.

## Technology

- **Frontend:** React 19, Vite, React Router, Tailwind CSS 4.
- **Backend:** Node.js, Express 5.
- **Database and ORM:** PostgreSQL, Prisma 7.
- **Validation and authentication:** Zod, JWT, HttpOnly cookies, bcryptjs.
- **Testing:** Vitest, Supertest.
- **Infrastructure:** Docker Compose, Vercel.

## Screenshots

- Sign in: [login](docs/screenshots/login.png)
- Student dashboard: [student dashboard](docs/screenshots/student-dashboard.png)
- Course view: [student course](docs/screenshots/student-course.png)
- Group acknowledgement: [group acknowledged](docs/screenshots/group-acknowledged.png)
- Professor dashboard: [professor dashboard](docs/screenshots/professor-dashboard.png)
- Submission monitoring: [monitoring view](docs/screenshots/submission-monitoring.png)
- Assignment creation: [assignment form](docs/screenshots/assignment-form.png)
- Mobile layout: [mobile assignment](docs/screenshots/mobile-assignment.png)

## Getting started

### Requirements

- Node.js 22.x
- npm
- Docker Desktop with Docker Compose
- PostgreSQL, provided locally by the Compose configuration or externally

### Install dependencies

```powershell
npm install
Copy-Item .env.example .env
```

Fill in the environment values, then start the local database and apply the
schema:

```bash
npm run db:up
npm run db:deploy
npm run db:seed
```

Start the API and frontend in separate terminals:

```bash
npm run dev:backend
npm run dev:frontend
```

The frontend is served by Vite (normally http://localhost:5173). The API runs
on the configured backend port.

To run the complete stack through Docker Compose:

```bash
docker compose up --build
```

### Configuration

See [.env.example](.env.example) for the canonical variable list. Important
configuration includes:

- `DATABASE_URL` and `DIRECT_URL` for runtime and migration connections.
- `JWT_SECRET` and `AUTH_COOKIE_NAME` for session configuration.
- `PROFESSOR_SIGNUP_CODE` for controlled professor onboarding.
- `APP_ORIGIN` for local frontend origin and cookie/CORS behavior.
- `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` for local seeding.

Use unique secrets and do not use seed credentials in a deployed environment.

## Verification

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build -w backend
npm run build
```

The backend test suite uses Vitest and Supertest. The README notes that
database behavior is mocked in automated tests, so migration and SQL changes
should also be exercised against a real PostgreSQL instance.

## Repository layout

```text
api/                 Vercel function entry point
backend/
  prisma/            Schema, migrations and seed script
  src/modules/       Feature modules, routes, schemas and services
frontend/
  src/components/    Shared interface components
  src/features/      Role and workflow-oriented UI
docs/                System and database design notes
```

## Deployment

The application is deployed at https://joineazy-task01.vercel.app. Configure
the Vercel environment variables and PostgreSQL connection settings before
redeploying. The deployment URL is not evidence that every OneDrive or
database integration has been independently exercised.

## Scope and limitations

JoinEazy stores acknowledgement records and OneDrive links. It does not
process file uploads or verify file contents. Automated tests do not replace
integration testing against a real PostgreSQL instance.

## License

No license file is currently present in this repository.

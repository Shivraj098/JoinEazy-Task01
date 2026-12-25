# System design

## Shape

A modular monolith: one React client, one Express API and one PostgreSQL database. The workload
is small request and response traffic, so queues, caches and separate services would add
operating cost without solving a problem.

```mermaid
flowchart TD
    Browser --> Static[React static build on Vercel]
    Browser -->|/api| Fn[Express serverless function]
    Fn --> MW[Helmet, JSON, cookies, origin check]
    MW --> Auth[Authentication and role]
    Auth --> Mod[auth, courses, groups, assignments, submissions, dashboard]
    Mod --> DB[(Neon PostgreSQL)]
```

Each module keeps its routes, request schemas and service together. Routes parse input and
check access; services hold the rules.

## Request flow

1. The browser calls `/api` on its own origin with the session cookie.
2. State-changing requests pass an origin check.
3. The token is verified and the user is reloaded from the database, so a role change takes
   effect immediately.
4. Route middleware checks the role. The service or route then checks ownership or enrollment.
5. Zod parses the input, the service runs, and errors are mapped to one envelope.

## Authentication and authorization

| Concern           | Approach                                                                              |
| ----------------- | ------------------------------------------------------------------------------------- |
| Session           | Signed JWT in an HttpOnly, SameSite cookie, secure in production                      |
| Passwords         | bcrypt                                                                                |
| Roles             | Assigned by the server: student registration, professor registration, or seed         |
| Professor sign-up | Shared access code compared in constant time                                          |
| Sign-in screens   | The chosen screen never grants a role; a mismatch is refused after the password check |
| Ownership         | Every course query is filtered by owner or enrollment                                 |
| Probing           | Missing and forbidden records both return 404                                         |

## Submission flow

```mermaid
sequenceDiagram
    participant L as Student or group leader
    participant A as API
    participant D as Database
    L->>A: POST /assignments/:id/acknowledge
    A->>D: Serializable transaction: enrollment, audience, leadership
    A->>D: Find or create the submission
    D-->>A: One row per student or group
    A-->>L: Result (201 new, 200 already recorded)
```

A repeated or concurrent request finds the existing row. The two-step "Yes, I have submitted"
then "Confirm submission" is a client interaction that sends one request.

## Derived status

Nothing stores a status or percentage. `submissions/recipients.ts` works out who owes an
assignment and `submissions/status.ts` derives each state from the deadline and the
acknowledgment time. Student pages, monitoring and dashboards all use these two, so their
numbers agree.

## Client

Route-level pages under `features/`, shared controls under `components/`, one typed API client
and a small `useResource` hook for loading, error and reload. Role guards improve navigation;
the API remains the security boundary.

## Trade-offs

- **Dashboard figures are computed per request** from a bounded number of queries. This is right
  for class-sized data; larger institutions would need pagination and SQL aggregation.
- **No rate limiting.** An in-memory limiter is unreliable across serverless instances.
- **No refresh tokens or revocation list.** Sessions are short-lived and signing out clears the
  cookie.
- **No OneDrive integration.** The brief asks for a link and an acknowledgment, so the
  application cannot verify that a file was uploaded.

# System design

## Context

Two roles, a few hundred users per institution at most, and plain request and response traffic.
Nothing is real time and there is no background work. A single Express application over one
PostgreSQL database covers that, and is far easier to operate and debug than anything split
apart. Modules are separated in code so that one could be moved out if load ever justified it.

```mermaid
flowchart TD
    Browser -->|static files| CDN[Vercel static hosting]
    Browser -->|/api| Fn[Express on a Vercel function]
    Fn --> Edge[Security headers, body limit, cookies, origin check]
    Edge --> Guard[Authentication and role]
    Guard --> Mod[auth, courses, groups, assignments, submissions, dashboard]
    Mod --> DB[(Neon PostgreSQL)]
```

Running as a function means no state can live in process memory between requests. That rules
out an in-memory rate limiter or cache, and nothing here depends on one.

## Authorization

Authorization happens in two layers. Route middleware checks the role. Every query for course
data is then filtered by ownership or enrollment, using the filter in
`courses/course-access.ts`. A professor asking for another professor's course gets the same 404
as a course that does not exist, so identifiers cannot be probed.

The token carries the user ID, and the user row is reloaded on each request. The extra read buys
immediate effect for role changes and deleted accounts, which a token alone cannot give.

Roles are assigned by the server from the path the account was created through. No endpoint
accepts a role from the client; request schemas are strict and reject unknown fields. The sign-in
screen sends which side the user chose, only so that a student on the professor screen gets a
clear message. It is checked after the password and grants nothing.

## Cross-site requests

The session cookie is HttpOnly and SameSite=Lax. State-changing requests must also carry either
no Origin header or one matching the request host or the configured development origin. Client
and API share an origin in production, so no CORS policy is needed.

## Acknowledging a submission

```mermaid
sequenceDiagram
    participant S as Student or leader
    participant A as API
    participant D as PostgreSQL
    S->>A: POST /assignments/:id/acknowledge
    A->>D: Begin serializable transaction
    A->>D: Check enrollment, audience and leadership
    A->>D: Return the existing row or insert one
    D-->>A: Commit
    A-->>S: 201 created or 200 already recorded
```

Double clicks, retries and two tabs are all ordinary here, so the endpoint is idempotent. If two
transactions collide, the loser is run once more and finds the winner's row. A unique index
backs this up independently of the application code.

## Status is computed, never stored

A stored status goes stale the moment a deadline passes unless something comes along to update
it. Status is derived on read from the deadline and the acknowledgment time
(`submissions/status.ts`), and the set of people or groups who owe an assignment is derived in
`submissions/recipients.ts`. Student screens, monitoring and dashboards all go through both, so
their figures cannot disagree.

The cost is that dashboards aggregate in application code. Query count stays constant as courses
grow, but row count does not. Past a few thousand students per professor, move the aggregation
into SQL and paginate the monitoring list.

## Client

Screens live under `features/`, shared controls under `components/`. There is one API client and
one small data hook covering loading, error and reload. A state library would be more machinery
than this needs. Route guards exist for navigation; the API is the security boundary.

## Failure modes worth knowing

A missing or malformed environment variable stops the function at startup, so every API route
fails together. Check the function log first.

Code deployed ahead of its migrations fails on the first query that touches a new column.
`/api/health/ready` only proves the database is reachable, not that the schema is current.

Neon suspends idle compute. The first request afterwards is slow, and the sign-in screen says so.

# Database design

PostgreSQL, managed through Prisma. The schema is in `backend/prisma/schema.prisma`, the SQL in
`backend/prisma/migrations`. Keys are UUIDs and timestamps are `timestamptz`.

The guiding rule: anything that must always be true is a constraint. Services check first so that
users get a readable error, but two concurrent requests can both pass an application check. They
cannot both pass a unique index.

```mermaid
erDiagram
    users ||--o{ courses : teaches
    users ||--o{ course_enrollments : enrolls
    courses ||--o{ course_enrollments : has
    courses ||--o{ groups : contains
    courses ||--o{ assignments : contains
    course_enrollments ||--o| group_memberships : places
    groups ||--|{ group_memberships : has
    assignments ||--o{ assignment_groups : targets
    groups ||--o{ assignment_groups : receives
    assignments ||--o{ assignment_submissions : collects
    users |o--o{ assignment_submissions : "owns (individual)"
    groups |o--o{ assignment_submissions : "owns (group)"
    users ||--o{ assignment_submissions : acknowledged
```

## Invariants

| Must hold                                              | Enforced by                                             |
| ------------------------------------------------------ | ------------------------------------------------------- |
| One group per student per course                       | Unique `(course_id, student_id)` on `group_memberships` |
| A membership belongs to the same course as its group   | Composite foreign key `(group_id, course_id)`           |
| Only enrolled students are in groups                   | Composite foreign key `(course_id, student_id)`         |
| A student leads at most one group per course           | Unique `(course_id, leader_id)`                         |
| A submission belongs to a student or a group, not both | `CHECK (num_nonnulls(student_id, group_id) = 1)`        |
| One submission per student or group per assignment     | Two unique indexes on `assignment_id`                   |

The composite keys repeat `course_id` on memberships. That is deliberate denormalisation: it is
what lets the database express "one group per course" at all, and the foreign key back to the
group stops the copy from drifting.

The two submission indexes need no `WHERE` clause. PostgreSQL treats NULLs as distinct, so the
student index ignores group rows and the reverse.

## Choices

**One `users` table.** The brief describes student and professor collections. They share identity,
credentials and sign-in, so a role column is enough. Enrolled and taught courses are relations.

**Group work is one row.** Copying an acknowledgment to each member would need every membership
change to maintain those copies. One row with `acknowledged_by_id` cannot drift and still records
who acted. The consequence is that later members inherit it.

**No status column.** See the system design.

**No cascading deletes.** Submission history is the record a professor relies on, so foreign keys
restrict. Adding deletion later means deciding on retention first.

## Concurrency

Creating a group, adding a member, acknowledging and editing an assignment run at serializable
isolation. The editing case is the subtle one: audience and submission type are locked once
anyone has submitted, and without isolation a submission could land between that check and the
update.

## Migrating the first release

The first release had no courses, and each group member confirmed separately. The migrations:

1. Create "Round 1 Coursework", owned by the oldest administrator, and enroll existing students.
2. Attach existing groups and assignments to it.
3. Copy each confirmation into `assignment_submissions` as that student's individual submission,
   keeping its timestamp.

Old assignments therefore become individual ones. Turning them into group submissions would have
meant inventing a leader's acknowledgment that never happened. `submission_confirmations` is
left in place, unused, as the original record.

Migrations are forward only. To back out, restore from the Neon branch taken before the release.

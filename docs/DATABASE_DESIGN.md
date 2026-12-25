# Database design

The schema is in `backend/prisma/schema.prisma`. Keys are UUIDs and times are `timestamptz`.

## Entities

```mermaid
erDiagram
    users ||--o{ courses : teaches
    users ||--o{ course_enrollments : has
    courses ||--o{ course_enrollments : has
    courses ||--o{ groups : contains
    courses ||--o{ assignments : contains
    course_enrollments ||--o| group_memberships : "places in"
    groups ||--|{ group_memberships : has
    assignments ||--o{ assignment_groups : targets
    groups ||--o{ assignment_groups : receives
    assignments ||--o{ assignment_submissions : collects
    users |o--o{ assignment_submissions : "individual"
    groups |o--o{ assignment_submissions : "group"
    users ||--o{ assignment_submissions : acknowledges
```

| Table                      | Holds                                                            |
| -------------------------- | ---------------------------------------------------------------- |
| `users`                    | Students, professors and administrators, distinguished by `role` |
| `courses`                  | Code, title, join code and owning professor                      |
| `course_enrollments`       | Which students are in which course                               |
| `groups`                   | A course's groups and their leaders                              |
| `group_memberships`        | A student's group within a course                                |
| `assignments`              | Details, deadline, submission type and audience                  |
| `assignment_groups`        | Targeted groups for selected-group assignments                   |
| `assignment_submissions`   | One acknowledgment per student or per group                      |
| `submission_confirmations` | Earlier per-member confirmations, kept as history                |

## Rules enforced by the database

| Rule                                           | Constraint                                                           |
| ---------------------------------------------- | -------------------------------------------------------------------- |
| One group per student in a course              | unique `(course_id, student_id)` on memberships                      |
| A membership's course matches its group's      | foreign key `(group_id, course_id)` to groups                        |
| Only enrolled students join groups             | foreign key `(course_id, student_id)` to enrollments                 |
| One led group per course                       | unique `(course_id, leader_id)`                                      |
| A submission has exactly one kind of recipient | `CHECK num_nonnulls(student_id, group_id) = 1`                       |
| One submission per recipient                   | unique `(assignment_id, student_id)` and `(assignment_id, group_id)` |

PostgreSQL treats NULLs as distinct, so each uniqueness rule only affects its own kind of row.
Services still check these first to give readable errors; the constraints settle races.

## Why it is shaped this way

- **One `users` table.** The brief speaks of students and professors collections. In a
  relational model they share identity and sign-in, so a role column avoids duplicate tables.
  Enrolled courses and taught courses are relations, not arrays on the user.
- **A group acknowledgment is one row,** not a copy per member. Members cannot drift apart,
  and the leader is recorded as `acknowledged_by_id`.
- **Submission status is not stored.** It follows from the deadline and `acknowledged_at`.
- **Restrictive foreign keys.** Nothing cascades into submission history.
- **Indexes** follow the lookups: course, deadline, group and student.

## Transactions

Creating a group writes the group and the leader's membership together. Adding members,
acknowledging and editing an assignment run as serializable transactions, so two requests
cannot both pass a check that only one should.

## Upgrading existing data

The migrations create a "Round 1 Coursework" course owned by the administrator, enroll existing
students, and attach existing groups and assignments to it. Each earlier confirmation becomes
that student's individual submission with its original time. No group acknowledgment is
invented, and the original table is left untouched.

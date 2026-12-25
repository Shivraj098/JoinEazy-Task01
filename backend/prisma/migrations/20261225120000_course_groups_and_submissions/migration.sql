CREATE TYPE "SubmissionType" AS ENUM ('INDIVIDUAL', 'GROUP');

ALTER TABLE "assignments" ADD COLUMN "course_id" UUID,
  ADD COLUMN "submission_type" "SubmissionType" NOT NULL DEFAULT 'INDIVIDUAL';
ALTER TABLE "groups" ADD COLUMN "course_id" UUID;
ALTER TABLE "group_memberships" ADD COLUMN "course_id" UUID;

-- Backfill Round 1 rows into the legacy course created by the previous migration.
UPDATE "assignments" SET "course_id" = '00000000-0000-4000-8000-000000000001';
UPDATE "groups" SET "course_id" = '00000000-0000-4000-8000-000000000001';
UPDATE "group_memberships" SET "course_id" = '00000000-0000-4000-8000-000000000001';

INSERT INTO "course_enrollments" ("course_id", "student_id")
SELECT "course_id", "student_id" FROM "group_memberships"
ON CONFLICT DO NOTHING;

ALTER TABLE "assignments" ALTER COLUMN "course_id" SET NOT NULL;
ALTER TABLE "groups" ALTER COLUMN "course_id" SET NOT NULL;
ALTER TABLE "group_memberships" ALTER COLUMN "course_id" SET NOT NULL;

-- Uniqueness moves from "across the app" to "within a course".
DROP INDEX "groups_leader_id_key";
DROP INDEX "group_memberships_student_id_key";
ALTER TABLE "group_memberships" DROP CONSTRAINT "group_memberships_group_id_fkey";

CREATE UNIQUE INDEX "groups_id_course_id_key" ON "groups"("id", "course_id");
CREATE UNIQUE INDEX "groups_course_id_leader_id_key" ON "groups"("course_id", "leader_id");
CREATE UNIQUE INDEX "group_memberships_course_id_student_id_key" ON "group_memberships"("course_id", "student_id");
CREATE INDEX "assignments_course_id_idx" ON "assignments"("course_id");

ALTER TABLE "assignments" ADD CONSTRAINT "assignments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "groups" ADD CONSTRAINT "groups_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "group_memberships" ADD CONSTRAINT "group_memberships_group_id_course_id_fkey" FOREIGN KEY ("group_id", "course_id") REFERENCES "groups"("id", "course_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "group_memberships" ADD CONSTRAINT "group_memberships_course_id_student_id_fkey" FOREIGN KEY ("course_id", "student_id") REFERENCES "course_enrollments"("course_id", "student_id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "assignment_submissions" (
    "id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "student_id" UUID,
    "group_id" UUID,
    "acknowledged_by_id" UUID NOT NULL,
    "acknowledged_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assignment_submissions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "assignment_submissions_one_recipient" CHECK (num_nonnulls("student_id", "group_id") = 1)
);

-- NULLs are distinct in PostgreSQL, so each index only constrains its own kind.
CREATE UNIQUE INDEX "assignment_submissions_assignment_id_student_id_key" ON "assignment_submissions"("assignment_id", "student_id");
CREATE UNIQUE INDEX "assignment_submissions_assignment_id_group_id_key" ON "assignment_submissions"("assignment_id", "group_id");
CREATE INDEX "assignment_submissions_student_id_idx" ON "assignment_submissions"("student_id");
CREATE INDEX "assignment_submissions_group_id_idx" ON "assignment_submissions"("group_id");

ALTER TABLE "assignment_submissions" ADD CONSTRAINT "assignment_submissions_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "assignment_submissions" ADD CONSTRAINT "assignment_submissions_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "assignment_submissions" ADD CONSTRAINT "assignment_submissions_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "assignment_submissions" ADD CONSTRAINT "assignment_submissions_acknowledged_by_id_fkey" FOREIGN KEY ("acknowledged_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A Round 1 confirmation was one student's own acknowledgment, so it carries over
-- as an individual submission with its original time. No group acknowledgment is invented.
INSERT INTO "assignment_submissions" ("id", "assignment_id", "student_id", "acknowledged_by_id", "acknowledged_at")
SELECT "id", "assignment_id", "student_id", "student_id", "confirmed_at" FROM "submission_confirmations";

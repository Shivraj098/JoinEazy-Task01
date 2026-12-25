-- CreateTable
CREATE TABLE "courses" (
    "id" UUID NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" VARCHAR(2000) NOT NULL DEFAULT '',
    "join_code" VARCHAR(12) NOT NULL,
    "professor_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_enrollments" (
    "course_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "enrolled_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_enrollments_pkey" PRIMARY KEY ("course_id","student_id")
);

CREATE UNIQUE INDEX "courses_join_code_key" ON "courses"("join_code");
CREATE UNIQUE INDEX "courses_professor_id_code_key" ON "courses"("professor_id", "code");
CREATE INDEX "course_enrollments_student_id_idx" ON "course_enrollments"("student_id");

ALTER TABLE "courses" ADD CONSTRAINT "courses_professor_id_fkey" FOREIGN KEY ("professor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill: give existing Round 1 data a course to live in. Skipped on an empty
-- database. It is owned by the earliest administrator.
DO $$
DECLARE
  legacy_id CONSTANT UUID := '00000000-0000-4000-8000-000000000001';
  owner_id UUID;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "users" WHERE "role" = 'STUDENT')
     AND NOT EXISTS (SELECT 1 FROM "assignments") THEN
    RETURN;
  END IF;

  SELECT "id" INTO owner_id FROM "users" WHERE "role" = 'ADMIN' ORDER BY "created_at" LIMIT 1;
  IF owner_id IS NULL THEN
    RAISE EXCEPTION 'Round 1 data exists but there is no ADMIN account to own it. Run the seed first.';
  END IF;

  INSERT INTO "courses" ("id", "code", "title", "description", "join_code", "professor_id", "updated_at")
  VALUES (legacy_id, 'R1', 'Round 1 Coursework', 'Groups and assignments carried over from the first release.',
          upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)), owner_id, CURRENT_TIMESTAMP);

  INSERT INTO "course_enrollments" ("course_id", "student_id")
  SELECT legacy_id, "id" FROM "users" WHERE "role" = 'STUDENT';
END $$;

-- Additive only. PostgreSQL cannot use a new enum value in the transaction that
-- adds it, so this stays in its own migration.
ALTER TYPE "Role" ADD VALUE 'PROFESSOR' BEFORE 'ADMIN';

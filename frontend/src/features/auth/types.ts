export type Role = "STUDENT" | "PROFESSOR" | "ADMIN";
export type Portal = "STUDENT" | "PROFESSOR";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  studentId: string | null;
  role: Role;
}

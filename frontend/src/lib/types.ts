export type SubmissionStatus = "PENDING" | "OVERDUE" | "SUBMITTED" | "SUBMITTED_LATE";
export type SubmissionType = "INDIVIDUAL" | "GROUP";
export type AssignmentTarget = "ALL_STUDENTS" | "SELECTED_GROUPS";

export interface Person {
  id: string;
  name: string;
  email: string;
  studentId: string | null;
}

export interface Summary {
  total: number;
  submitted: number;
  pending: number;
  overdue: number;
  completionPercentage: number;
  statusBreakdown: Record<SubmissionStatus, number>;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  description: string;
  joinCode?: string;
  studentCount: number;
  professor: { id: string; name: string };
}

export interface CourseCard {
  id: string;
  code: string;
  title: string;
  professor: { id: string; name: string };
  studentCount: number;
  assignmentCount: number;
  nextDueAt: string | null;
  summary: Summary;
}

export interface Dashboard {
  totals: {
    courseCount: number;
    assignmentCount: number;
    studentCount?: number;
    summary: Summary;
  };
  courses: CourseCard[];
}

export interface Assignment {
  id: string;
  courseId: string;
  title: string;
  description: string;
  dueAt: string;
  oneDriveUrl: string;
  submissionType: SubmissionType;
  targetType: AssignmentTarget;
  groupIds: string[];
}

export interface Group {
  id: string;
  name: string;
  leaderId: string;
  members: Array<{ joinedAt: string; student: Person }>;
}

export interface StudentState {
  status: SubmissionStatus;
  acknowledgedAt: string | null;
  acknowledgedBy: { id: string; name: string } | null;
  canAcknowledge: boolean;
  blockedReason: "NO_GROUP" | "NOT_LEADER" | null;
  group: { id: string; name: string; leaderId: string; members: Person[] } | null;
}

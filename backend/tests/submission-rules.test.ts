import { describe, expect, it } from "vitest";
import {
  buildRecipients,
  type AssignmentFacts,
  type CourseGroup,
  type Person,
} from "../src/modules/submissions/recipients.js";
import { deriveStatus, summarize } from "../src/modules/submissions/status.js";

const dueAt = new Date("2027-01-10T10:00:00.000Z");
const before = new Date("2027-01-09T10:00:00.000Z");
const after = new Date("2027-01-11T10:00:00.000Z");

const person = (id: string): Person => ({ id, name: id, email: `${id}@x.io`, studentId: id });
const students = ["asha", "bilal", "chen"].map(person);
const groups: CourseGroup[] = [
  { id: "alpha", name: "Alpha", leaderId: "asha", members: students.slice(0, 2) },
];
const facts = (overrides: Partial<AssignmentFacts>): AssignmentFacts => ({
  dueAt,
  submissionType: "INDIVIDUAL",
  targetType: "ALL_STUDENTS",
  targetGroupIds: [],
  submissions: [],
  ...overrides,
});
const by = { id: "asha", name: "asha" };

describe("submission status", () => {
  it("derives the four states from the facts", () => {
    expect(deriveStatus(null, dueAt, before)).toBe("PENDING");
    expect(deriveStatus(null, dueAt, after)).toBe("OVERDUE");
    expect(deriveStatus(before, dueAt, after)).toBe("SUBMITTED");
    expect(deriveStatus(after, dueAt, after)).toBe("SUBMITTED_LATE");
  });
});

describe("recipients", () => {
  it("keeps individual submissions independent", () => {
    const rows = buildRecipients(
      facts({
        submissions: [
          { studentId: "asha", groupId: null, acknowledgedAt: before, acknowledgedBy: by },
        ],
      }),
      students,
      groups,
      before,
    );
    expect(rows.map((row) => row.status)).toEqual(["SUBMITTED", "PENDING", "PENDING"]);
    expect(summarize(rows).completionPercentage).toBe(33);
  });

  it("gives a group one record that covers all its members", () => {
    const rows = buildRecipients(
      facts({
        submissionType: "GROUP",
        submissions: [
          { studentId: null, groupId: "alpha", acknowledgedAt: before, acknowledgedBy: by },
        ],
      }),
      students,
      groups,
      before,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.status).toBe("SUBMITTED");
    expect(rows[0]?.members.map((member) => member.id)).toEqual(["asha", "bilal"]);
  });

  it("limits selected-group work to members of those groups", () => {
    const rows = buildRecipients(
      facts({ targetType: "SELECTED_GROUPS", targetGroupIds: ["alpha"] }),
      students,
      groups,
      before,
    );
    expect(rows.map((row) => row.id)).toEqual(["asha", "bilal"]);
  });
});

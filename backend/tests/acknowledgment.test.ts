import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sessionCookie, studentUser } from "./helpers.js";

const tx = vi.hoisted(() => ({
  assignment: { findFirst: vi.fn() },
  groupMembership: { findUnique: vi.fn() },
  assignmentSubmission: { findFirst: vi.fn(), create: vi.fn() },
}));
const prismaMock = vi.hoisted(() => ({ user: { findUnique: vi.fn() }, $transaction: vi.fn() }));

vi.mock("../src/lib/prisma.js", () => ({ prisma: prismaMock }));

import { app } from "../src/app.js";
import { signSessionToken } from "../src/lib/session-token.js";

const path = "/api/assignments/55555555-5555-4555-8555-555555555555/acknowledge";

async function acknowledge() {
  const token = await signSessionToken(studentUser.id, "STUDENT");
  return request(app).post(path).set("Cookie", sessionCookie(token));
}

beforeEach(() => {
  vi.resetAllMocks();
  prismaMock.user.findUnique.mockResolvedValue(studentUser);
  prismaMock.$transaction.mockImplementation((run: (client: typeof tx) => unknown) => run(tx));
  tx.assignment.findFirst.mockResolvedValue({
    courseId: "course",
    submissionType: "GROUP",
    targetType: "ALL_STUDENTS",
    groups: [],
  });
  tx.assignmentSubmission.create.mockImplementation(async ({ data }) => data);
});

describe("group acknowledgment", () => {
  it("is refused for a member who is not the leader", async () => {
    tx.groupMembership.findUnique.mockResolvedValue({
      group: { id: "alpha", leaderId: "someone-else" },
    });

    const response = await acknowledge();

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("GROUP_LEADER_REQUIRED");
    expect(tx.assignmentSubmission.create).not.toHaveBeenCalled();
  });

  it("records one row for the group when the leader acknowledges", async () => {
    tx.groupMembership.findUnique.mockResolvedValue({
      group: { id: "alpha", leaderId: studentUser.id },
    });

    const response = await acknowledge();

    expect(response.status).toBe(201);
    expect(tx.assignmentSubmission.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          assignmentId: expect.any(String),
          acknowledgedById: studentUser.id,
          groupId: "alpha",
        },
      }),
    );
  });

  it("is refused for a student with no group", async () => {
    tx.groupMembership.findUnique.mockResolvedValue(null);

    const response = await acknowledge();

    expect(response.body.error.code).toBe("GROUP_REQUIRED");
  });
});

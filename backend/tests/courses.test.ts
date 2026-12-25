import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminUser, sessionCookie, studentUser } from "./helpers.js";

const prismaMock = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  course: { findFirst: vi.fn(), findMany: vi.fn() },
  courseEnrollment: { findMany: vi.fn(), create: vi.fn() },
}));

vi.mock("../src/lib/prisma.js", () => ({ prisma: prismaMock }));

import { app } from "../src/app.js";
import { signSessionToken } from "../src/lib/session-token.js";

const professor = { ...adminUser, role: "PROFESSOR" as const };
const courseId = "44444444-4444-4444-8444-444444444444";

async function as(user: { id: string; role: "STUDENT" | "PROFESSOR" | "ADMIN" }) {
  prismaMock.user.findUnique.mockResolvedValue(user);
  return sessionCookie(await signSessionToken(user.id, user.role));
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("course access", () => {
  it("scopes a professor's lookup to courses they own", async () => {
    prismaMock.course.findFirst.mockResolvedValue(null);

    const response = await request(app)
      .get(`/api/courses/${courseId}/students`)
      .set("Cookie", await as(professor));

    expect(response.status).toBe(404);
    expect(prismaMock.course.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: courseId, professorId: professor.id } }),
    );
    expect(prismaMock.courseEnrollment.findMany).not.toHaveBeenCalled();
  });

  it("does not let a student read a roster", async () => {
    const response = await request(app)
      .get(`/api/courses/${courseId}/students`)
      .set("Cookie", await as(studentUser));

    expect(response.status).toBe(403);
  });

  it("hides the join code from students", async () => {
    prismaMock.course.findMany.mockResolvedValue([
      {
        id: courseId,
        code: "CS101",
        title: "Databases",
        description: "",
        joinCode: "SECRET23",
        createdAt: new Date(),
        professor: { id: professor.id, name: professor.name },
        _count: { enrollments: 3 },
      },
    ]);

    const response = await request(app)
      .get("/api/courses")
      .set("Cookie", await as(studentUser));

    expect(response.status).toBe(200);
    expect(response.body.data.courses[0].studentCount).toBe(3);
    expect(JSON.stringify(response.body)).not.toContain("SECRET23");
  });

  it("reports a repeated join as a conflict", async () => {
    Object.assign(prismaMock.course, { findUnique: vi.fn().mockResolvedValue({ id: courseId }) });
    prismaMock.courseEnrollment.create.mockRejectedValue({ code: "P2002" });

    const response = await request(app)
      .post("/api/courses/join")
      .set("Cookie", await as(studentUser))
      .send({ joinCode: "abcd2345" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("ALREADY_ENROLLED");
  });
});

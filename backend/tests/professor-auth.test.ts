import bcrypt from "bcryptjs";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { studentUser } from "./helpers.js";

const prismaMock = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), create: vi.fn() },
}));

vi.mock("../src/lib/prisma.js", () => ({ prisma: prismaMock }));

import { app } from "../src/app.js";

const registration = {
  name: "Prof. Iyer",
  email: "iyer@example.com",
  password: "a-strong-password",
  accessCode: "test-professor-code",
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("POST /api/auth/register/professor", () => {
  it("creates a professor when the access code is correct", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockImplementation(async ({ data }) => ({
      id: "33333333-3333-4333-8333-333333333333",
      name: data.name,
      email: data.email,
      studentId: null,
      role: data.role,
    }));

    const response = await request(app).post("/api/auth/register/professor").send(registration);

    expect(response.status).toBe(201);
    expect(response.body.data.user.role).toBe("PROFESSOR");
  });

  it("refuses a wrong access code without touching the database", async () => {
    const response = await request(app)
      .post("/api/auth/register/professor")
      .send({ ...registration, accessCode: "guess" });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("INVALID_ACCESS_CODE");
    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });

  it("does not accept a client-chosen role", async () => {
    const response = await request(app)
      .post("/api/auth/register/professor")
      .send({ ...registration, role: "ADMIN" });

    expect(response.status).toBe(400);
  });
});

describe("sign-in portals", () => {
  async function signIn(role: "STUDENT" | "PROFESSOR" | "ADMIN", portal: string) {
    prismaMock.user.findUnique.mockResolvedValue({
      ...studentUser,
      role,
      passwordHash: await bcrypt.hash("a-strong-password", 4),
    });
    return request(app)
      .post("/api/auth/login")
      .send({ email: studentUser.email, password: "a-strong-password", portal });
  }

  it.each([
    ["STUDENT", "STUDENT", 200],
    ["PROFESSOR", "PROFESSOR", 200],
    ["ADMIN", "PROFESSOR", 200],
    ["STUDENT", "PROFESSOR", 403],
    ["PROFESSOR", "STUDENT", 403],
  ] as const)("%s on the %s screen returns %i", async (role, portal, status) => {
    const response = await signIn(role, portal);
    expect(response.status).toBe(status);
  });
});

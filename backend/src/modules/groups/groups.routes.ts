import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRole } from "../../middleware/authorize-role.js";
import { requireAuthenticatedUser } from "../../utils/require-authenticated-user.js";
import { parseInput } from "../../utils/validate.js";
import { assertCourseStaff, assertEnrolled } from "../courses/course-access.js";
import { courseIdParamsSchema } from "../courses/courses.schemas.js";
import { addGroupMemberSchema, createGroupSchema, studentSearchSchema } from "./groups.schemas.js";
import {
  addGroupMember,
  createStudentGroup,
  getStudentGroup,
  listCourseGroups,
  searchGroupCandidates,
} from "./groups.service.js";

/** Mounted under /api/courses, so every group is addressed through its course. */
export const courseGroupsRouter = Router();

const studentOnly = authorizeRole("STUDENT");

courseGroupsRouter.get("/:courseId/group", authenticate, studentOnly, async (req, res) => {
  const user = requireAuthenticatedUser(req);
  const { courseId } = parseInput(courseIdParamsSchema, req.params);
  await assertEnrolled(user.id, courseId);
  res.json({ data: { group: await getStudentGroup(courseId, user.id) } });
});

courseGroupsRouter.post("/:courseId/group", authenticate, studentOnly, async (req, res) => {
  const user = requireAuthenticatedUser(req);
  const { courseId } = parseInput(courseIdParamsSchema, req.params);
  await assertEnrolled(user.id, courseId);
  const group = await createStudentGroup(courseId, user, parseInput(createGroupSchema, req.body));
  res.status(201).json({ data: { group } });
});

courseGroupsRouter.get(
  "/:courseId/group/candidates",
  authenticate,
  studentOnly,
  async (req, res) => {
    const user = requireAuthenticatedUser(req);
    const { courseId } = parseInput(courseIdParamsSchema, req.params);
    await assertEnrolled(user.id, courseId);
    const { q } = parseInput(studentSearchSchema, { q: req.query.q });
    res.json({ data: { students: await searchGroupCandidates(courseId, user.id, q) } });
  },
);

courseGroupsRouter.post("/:courseId/group/members", authenticate, studentOnly, async (req, res) => {
  const user = requireAuthenticatedUser(req);
  const { courseId } = parseInput(courseIdParamsSchema, req.params);
  await assertEnrolled(user.id, courseId);
  const group = await addGroupMember(courseId, user, parseInput(addGroupMemberSchema, req.body));
  res.status(201).json({ data: { group } });
});

courseGroupsRouter.get(
  "/:courseId/groups",
  authenticate,
  authorizeRole("PROFESSOR", "ADMIN"),
  async (req, res) => {
    const { courseId } = parseInput(courseIdParamsSchema, req.params);
    await assertCourseStaff(requireAuthenticatedUser(req), courseId);
    res.json({ data: { groups: await listCourseGroups(courseId) } });
  },
);

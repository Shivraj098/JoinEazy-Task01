import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRole } from "../../middleware/authorize-role.js";
import { requireAuthenticatedUser } from "../../utils/require-authenticated-user.js";
import { parseInput } from "../../utils/validate.js";
import { assertCourseStaff } from "./course-access.js";
import {
  addStudentSchema,
  courseIdParamsSchema,
  courseInputSchema,
  joinCourseSchema,
} from "./courses.schemas.js";
import {
  addStudentToCourse,
  createCourse,
  getCourse,
  joinCourse,
  listCourses,
  listRoster,
  updateCourse,
} from "./courses.service.js";

export const coursesRouter = Router();
coursesRouter.use(authenticate);

const staffOnly = authorizeRole("PROFESSOR", "ADMIN");

coursesRouter.get("/", async (req, res) => {
  const courses = await listCourses(requireAuthenticatedUser(req));
  res.json({ data: { courses } });
});

coursesRouter.post("/", staffOnly, async (req, res) => {
  const user = requireAuthenticatedUser(req);
  const course = await createCourse(user, parseInput(courseInputSchema, req.body));
  res.status(201).json({ data: { course } });
});

coursesRouter.post("/join", authorizeRole("STUDENT"), async (req, res) => {
  const user = requireAuthenticatedUser(req);
  const { joinCode } = parseInput(joinCourseSchema, req.body);
  const course = await joinCourse(user, joinCode);
  res.status(201).json({ data: { course } });
});

coursesRouter.get("/:courseId", async (req, res) => {
  const { courseId } = parseInput(courseIdParamsSchema, req.params);
  const course = await getCourse(requireAuthenticatedUser(req), courseId);
  res.json({ data: { course } });
});

coursesRouter.patch("/:courseId", staffOnly, async (req, res) => {
  const user = requireAuthenticatedUser(req);
  const { courseId } = parseInput(courseIdParamsSchema, req.params);
  await assertCourseStaff(user, courseId);
  const course = await updateCourse(user, courseId, parseInput(courseInputSchema, req.body));
  res.json({ data: { course } });
});

coursesRouter.get("/:courseId/students", staffOnly, async (req, res) => {
  const { courseId } = parseInput(courseIdParamsSchema, req.params);
  await assertCourseStaff(requireAuthenticatedUser(req), courseId);
  res.json({ data: { students: await listRoster(courseId) } });
});

coursesRouter.post("/:courseId/students", staffOnly, async (req, res) => {
  const { courseId } = parseInput(courseIdParamsSchema, req.params);
  await assertCourseStaff(requireAuthenticatedUser(req), courseId);
  const { identifier } = parseInput(addStudentSchema, req.body);
  const student = await addStudentToCourse(courseId, identifier);
  res.status(201).json({ data: { student } });
});

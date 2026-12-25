import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRole } from "../../middleware/authorize-role.js";
import { requireAuthenticatedUser } from "../../utils/require-authenticated-user.js";
import { parseInput } from "../../utils/validate.js";
import { courseIdParamsSchema } from "../courses/courses.schemas.js";
import { acknowledgeSubmission } from "../submissions/submissions.service.js";
import {
  assignmentIdParamsSchema,
  createAssignmentSchema,
  submissionsQuerySchema,
  updateAssignmentSchema,
} from "./assignments.schemas.js";
import {
  createAssignment,
  getAssignment,
  getSubmissions,
  listCourseAssignments,
  updateAssignment,
} from "./assignments.service.js";

const staffOnly = authorizeRole("PROFESSOR", "ADMIN");

/** Mounted under /api/courses. */
export const courseAssignmentsRouter = Router();

courseAssignmentsRouter.get("/:courseId/assignments", authenticate, async (req, res) => {
  const { courseId } = parseInput(courseIdParamsSchema, req.params);
  const assignments = await listCourseAssignments(requireAuthenticatedUser(req), courseId);
  res.json({ data: { assignments } });
});

courseAssignmentsRouter.post(
  "/:courseId/assignments",
  authenticate,
  staffOnly,
  async (req, res) => {
    const user = requireAuthenticatedUser(req);
    const { courseId } = parseInput(courseIdParamsSchema, req.params);
    const input = parseInput(createAssignmentSchema, req.body);
    const assignment = await createAssignment(user, courseId, input);
    res.status(201).json({ data: { assignment } });
  },
);

export const assignmentsRouter = Router();
assignmentsRouter.use(authenticate);

assignmentsRouter.get("/:assignmentId", async (req, res) => {
  const { assignmentId } = parseInput(assignmentIdParamsSchema, req.params);
  res.json({ data: await getAssignment(requireAuthenticatedUser(req), assignmentId) });
});

assignmentsRouter.patch("/:assignmentId", staffOnly, async (req, res) => {
  const user = requireAuthenticatedUser(req);
  const { assignmentId } = parseInput(assignmentIdParamsSchema, req.params);
  const input = parseInput(updateAssignmentSchema, req.body);
  res.json({ data: { assignment: await updateAssignment(user, assignmentId, input) } });
});

assignmentsRouter.get("/:assignmentId/submissions", staffOnly, async (req, res) => {
  const user = requireAuthenticatedUser(req);
  const { assignmentId } = parseInput(assignmentIdParamsSchema, req.params);
  const { status } = parseInput(submissionsQuerySchema, { status: req.query.status });
  res.json({ data: await getSubmissions(user, assignmentId, status) });
});

assignmentsRouter.post("/:assignmentId/acknowledge", authorizeRole("STUDENT"), async (req, res) => {
  const user = requireAuthenticatedUser(req);
  const { assignmentId } = parseInput(assignmentIdParamsSchema, req.params);
  const result = await acknowledgeSubmission(assignmentId, user.id);
  res.status(result.alreadyAcknowledged ? 200 : 201).json({ data: result });
});

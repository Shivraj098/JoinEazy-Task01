import { AppError } from "../../utils/app-error.js";

// Used for missing and inaccessible assignments alike, so IDs cannot be probed.
export const assignmentNotFound = () =>
  new AppError(404, "ASSIGNMENT_NOT_FOUND", "The assignment could not be found.");

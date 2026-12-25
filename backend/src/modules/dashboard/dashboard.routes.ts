import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { requireAuthenticatedUser } from "../../utils/require-authenticated-user.js";
import { getDashboard } from "./dashboard.service.js";

export const dashboardRouter = Router();

dashboardRouter.get("/", authenticate, async (req, res) => {
  res.json({ data: await getDashboard(requireAuthenticatedUser(req)) });
});

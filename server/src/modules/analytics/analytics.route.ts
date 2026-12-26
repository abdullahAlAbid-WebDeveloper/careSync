import { Router } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import { getDoctorAnalyticsHandler } from "./analytics.controller.js";

const analyticsRouter = Router();

analyticsRouter.get(
  "/doctor",
  requireAuth,
  requireRole("doctor"),
  getDoctorAnalyticsHandler,
);

export default analyticsRouter;

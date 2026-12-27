import { Router } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import {
  getDoctorAnalytics,
  getOperatorAnalytics,
} from "./analytics.service.js";

const analyticsRouter = Router();

// Doctor analytics (existing - requires doctor role)
analyticsRouter.get(
  "/doctor",
  requireAuth,
  requireRole("doctor"),
  getDoctorAnalytics,
);

// NEW: Operator analytics (doctor role only, but different from regular doctor analytics)
// This endpoint provides total revenue, monthly volume and average rating
analyticsRouter.get(
  "/operator",
  requireAuth,
  requireRole("doctor"),
  getOperatorAnalytics,
);

export default analyticsRouter;

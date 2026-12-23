import { Router } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import {
  createMyProfile,
  getDoctors,
  getMyProfile,
  updateMyProfile,
} from "./doctor.controller.js";

const doctorRouter = Router();

doctorRouter.get("/", getDoctors);

doctorRouter.get(
  "/me",
  requireAuth,
  requireRole("operator"),
  getMyProfile,
);
doctorRouter.post(
  "/me",
  requireAuth,
  requireRole("operator"),
  createMyProfile,
);
doctorRouter.patch(
  "/me",
  requireAuth,
  requireRole("operator"),
  updateMyProfile,
);

export default doctorRouter;

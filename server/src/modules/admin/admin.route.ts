import { Router } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import {
  approveApplication,
  getApplications,
  getDocuments,
  reactivateUserHandler,
  rejectApplication,
  suspendUserHandler,
  updateUserRole,
} from "./admin.controller.js";

const adminRouter = Router();

adminRouter.use(requireAuth, requireRole("admin"));

adminRouter.get("/doctors/applications", getApplications);
adminRouter.get("/doctors/:id/documents", getDocuments);
adminRouter.patch("/doctors/:id/approve", approveApplication);
adminRouter.patch("/doctors/:id/reject", rejectApplication);

adminRouter.patch("/users/:id/role", updateUserRole);
adminRouter.patch("/users/:id/suspend", suspendUserHandler);
adminRouter.patch("/users/:id/reactivate", reactivateUserHandler);

export default adminRouter;

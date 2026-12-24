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

// Protect all admin routes with auth (role check per route)
adminRouter.use(requireAuth);

adminRouter.get("/doctors/applications", requireRole("admin"), getApplications);
adminRouter.get("/doctors/:id/documents", requireRole("admin"), getDocuments);
adminRouter.patch("/doctors/:id/approve", requireRole("admin"), approveApplication);
adminRouter.patch("/doctors/:id/reject", requireRole("admin"), rejectApplication);

adminRouter.patch("/users/:id/role", requireRole("admin"), updateUserRole);
adminRouter.patch("/users/:id/suspend", requireRole("admin"), suspendUserHandler);
adminRouter.patch("/users/:id/reactivate", requireRole("admin"), reactivateUserHandler);

export default adminRouter;

import { Router } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import {
  cancelAdminBookingHandler,
  getAdminBookingsHandler,
  getAdminTransactionsHandler,
  refundAppointmentHandler,
} from "../appointments/appointment.controller.js";
import {
  approveApplication,
  getAdminRevenueHandler,
  getApplications,
  getDocuments,
  getTopSpecialtyHandler,
  getUsers,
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

adminRouter.get("/users", requireRole("admin"), getUsers);
adminRouter.patch("/users/:id/role", requireRole("admin"), updateUserRole);
adminRouter.patch("/users/:id/suspend", requireRole("admin"), suspendUserHandler);
adminRouter.patch("/users/:id/reactivate", requireRole("admin"), reactivateUserHandler);

adminRouter.get("/bookings", requireRole("admin"), getAdminBookingsHandler);
adminRouter.post("/bookings/:id/cancel", requireRole("admin"), cancelAdminBookingHandler);
adminRouter.get("/transactions", requireRole("admin"), getAdminTransactionsHandler);
adminRouter.post("/transactions/:id/refund", requireRole("admin"), refundAppointmentHandler);
adminRouter.get("/revenue", requireRole("admin"), getAdminRevenueHandler);
adminRouter.get("/top-specialty", requireRole("admin"), getTopSpecialtyHandler);

export default adminRouter;

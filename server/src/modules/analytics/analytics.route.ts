import { Router } from "express";
import { requireAuth, requireRole } from "../../auth/auth.middleware.js";
import { getDoctorAnalytics, updateDoctorAnalytics } from "./analytics.service.js";

const analyticsRouter = Router();

// GET /api/doctors/me/analytics - Get analytics data for the logged-in doctor
analyticsRouter.get(
  "/",
  requireAuth,
  requireRole("doctor"),
  async (req, res) => {
    try {
      const result = await getDoctorAnalytics(req.user?.id ?? "");
      res.status(200).json({
        success: true,
        data: result,
        message: "Doctor analytics retrieved successfully",
      });
    } catch (error: any) {
      if (error instanceof AppError) {
        res.status(error.status).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: error.message || "Failed to retrieve doctor analytics",
        });
      }
    }
  },
);

// POST /api/doctors/me/analytics - Update analytics after appointment
analyticsRouter.post(
  "/update",
  requireAuth,
  requireRole("doctor"),
  async (req, res) => {
    try {
      const { appointmentId } = req.body;

      if (!appointmentId) {
        throw new AppError("Appointment ID is required", 400);
      }

      const result = await updateDoctorAnalytics(
        req.user?.id ?? "",
        new Types.ObjectId(appointmentId)
      );

      res.status(200).json({
        success: true,
        data: result,
        message: "Doctor analytics updated successfully",
      });
    } catch (error: any) {
      if (error instanceof AppError) {
        res.status(error.status).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: error.message || "Failed to update doctor analytics",
        });
      }
    }
  },
);

export default analyticsRouter;
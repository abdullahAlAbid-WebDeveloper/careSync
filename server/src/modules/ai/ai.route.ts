import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import {
  getAISuggestions,
  type SafeUntrustedInput,
  type AiSuggestionsResult,
} from "./ai.service.js";

const aiRouter = Router();

// AI assistant endpoint - requires authentication
aiRouter.post(
  "/suggestions",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const body = req.body as SafeUntrustedInput;
      const validated = safeUntrustedInputSchema.parse(body);

      // Get approved doctors for this user's area/directorate
      // In a real implementation, this would query the database
      const approvedDoctors = [
        { id: "1", name: "Dr. Rahman", specialty: "Cardiology" },
        { id: "2", name: "Dr. Islam", specialty: "General Medicine" },
        { id: "3", name: "Dr. Khan", specialty: "Orthopedics" },
      ];

      const result = await getAISuggestions(
        validated.query,
        approvedDoctors,
      );

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      console.error("AI suggestions error:", error);
      res.status(500).json({
        success: false,
        error: error.message || "AI service error",
      });
    }
  },
);

export default aiRouter;

import { Router } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import {
  createSlotHandler,
  deleteSlotHandler,
  getMySlotsHandler,
  updateSlotHandler,
} from "./slot.controller.js";

const slotRouter = Router();

slotRouter.use(requireAuth, requireRole("operator"));

slotRouter.post("/", createSlotHandler);
slotRouter.get("/me", getMySlotsHandler);
slotRouter.patch("/:id", updateSlotHandler);
slotRouter.delete("/:id", deleteSlotHandler);

export default slotRouter;

import { Router } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import {
  createPrescriptionHandler,
  getPrescriptionsForDoctorHandler,
} from "./prescription.controller.js";

const prescriptionsRouter = Router();

prescriptionsRouter.use(requireAuth, requireRole("doctor"));

prescriptionsRouter.get("/", getPrescriptionsForDoctorHandler);
prescriptionsRouter.post("/", createPrescriptionHandler);

export default prescriptionsRouter;

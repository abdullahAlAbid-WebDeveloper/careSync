import { Router } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import {
  createDepartmentHandler,
  deleteDepartmentHandler,
  getDepartments,
  updateDepartmentHandler,
} from "./department.controller.js";

const departmentRouter = Router();

departmentRouter.get("/", getDepartments);
departmentRouter.post(
  "/",
  requireAuth,
  requireRole("admin"),
  createDepartmentHandler,
);
departmentRouter.patch(
  "/:id",
  requireAuth,
  requireRole("admin"),
  updateDepartmentHandler,
);
departmentRouter.delete(
  "/:id",
  requireAuth,
  requireRole("admin"),
  deleteDepartmentHandler,
);

export default departmentRouter;

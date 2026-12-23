import type { Request, Response } from "express";
import { idParamSchema } from "../../utils/validation.js";
import {
  createDepartment,
  deleteDepartment,
  listDepartments,
  updateDepartment,
} from "./department.service.js";
import {
  createDepartmentSchema,
  updateDepartmentSchema,
} from "./department.validation.js";

export const getDepartments = async (
  _req: Request,
  res: Response,
): Promise<void> => {
  const departments = await listDepartments();

  res.status(200).json({
    success: true,
    data: { departments },
    message: "Departments retrieved",
  });
};

export const createDepartmentHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = createDepartmentSchema.parse(req.body);
  const department = await createDepartment(input);

  res.status(201).json({
    success: true,
    data: department,
    message: "Department created",
  });
};

export const updateDepartmentHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { id } = idParamSchema.parse(req.params);
  const input = updateDepartmentSchema.parse(req.body);
  const department = await updateDepartment(id, input);

  res.status(200).json({
    success: true,
    data: department,
    message: "Department updated",
  });
};

export const deleteDepartmentHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { id } = idParamSchema.parse(req.params);
  const data = await deleteDepartment(id);

  res.status(200).json({
    success: true,
    data,
    message: "Department deleted",
  });
};

import { Types } from "mongoose";
import { AppError } from "../../utils/AppError.js";
import { DoctorProfileModel } from "../doctors/doctor.model.js";
import {
  DepartmentModel,
  type DepartmentDocument,
} from "./department.model.js";
import type {
  CreateDepartmentInput,
  UpdateDepartmentInput,
} from "./department.validation.js";

type DepartmentRecord = DepartmentDocument & { _id: Types.ObjectId };

export interface DepartmentDto {
  id: string;
  name: string;
  description: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export function serializeDepartment(
  department: DepartmentRecord,
): DepartmentDto {
  return {
    id: department._id.toString(),
    name: department.name,
    description: department.description ?? null,
    ...(department.createdAt
      ? { createdAt: department.createdAt.toISOString() }
      : {}),
    ...(department.updatedAt
      ? { updatedAt: department.updatedAt.toISOString() }
      : {}),
  };
}

export async function listDepartments(): Promise<DepartmentDto[]> {
  const departments = await DepartmentModel.find()
    .sort({ name: 1 })
    .lean<DepartmentRecord[]>();

  return departments.map(serializeDepartment);
}

export async function createDepartment(
  input: CreateDepartmentInput,
): Promise<DepartmentDto> {
  const department = await DepartmentModel.create(input);
  return serializeDepartment(department.toObject());
}

export async function updateDepartment(
  id: string,
  input: UpdateDepartmentInput,
): Promise<DepartmentDto> {
  const department = await DepartmentModel.findByIdAndUpdate(
    id,
    input,
    {
      returnDocument: "after",
      runValidators: true,
    },
  ).lean<DepartmentRecord | null>();

  if (!department) {
    throw new AppError("Department not found", 404);
  }

  return serializeDepartment(department);
}

export async function deleteDepartment(
  id: string,
): Promise<{ id: string }> {
  const department = await DepartmentModel.findById(id).lean();

  if (!department) {
    throw new AppError("Department not found", 404);
  }

  const hasProfiles = await DoctorProfileModel.exists({
    departmentId: department._id,
  });

  if (hasProfiles) {
    throw new AppError(
      "Cannot delete a department that has doctor profiles",
      409,
    );
  }

  await DepartmentModel.deleteOne({ _id: department._id });

  return { id: department._id.toString() };
}

import { Schema, model } from "mongoose";

export interface DepartmentDocument {
  name: string;
  description?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const departmentSchema = new Schema<DepartmentDocument>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },
  },
  {
    collection: "departments",
    timestamps: true,
    versionKey: false,
  },
);

export const DepartmentModel = model<DepartmentDocument>(
  "Department",
  departmentSchema,
);

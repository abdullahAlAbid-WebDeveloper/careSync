import { Schema, model } from "mongoose";
import { ROLES, USER_STATUSES, type Role, type UserStatus } from "../../types/auth.js";

export interface UserDocument {
  name: string;
  email: string;
  emailVerified?: boolean;
  image?: string;
  password?: string;
  role: Role;
  status: UserStatus;
  phone?: string;
  bio?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    emailVerified: { type: Boolean, default: false },
    image: { type: String },
    password: { type: String },
    role: {
      type: String,
      enum: ROLES,
      default: "patient",
      required: true,
    },
    status: {
      type: String,
      enum: USER_STATUSES,
      default: "active",
      required: true,
    },
    phone: { type: String, trim: true },
    bio: { type: String, trim: true },
  },
  {
    collection: "user",
    timestamps: true,
    versionKey: false,
  },
);

export const UserModel = model<UserDocument>("User", userSchema);

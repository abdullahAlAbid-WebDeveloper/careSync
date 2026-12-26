import { Types, type PipelineStage } from "mongoose";
import type { Role, UserStatus } from "../../types/auth.js";
import { AppError } from "../../utils/AppError.js";
import { escapeRegex } from "../../utils/regex.js";
import {
  DoctorProfileModel,
  type DoctorProfileDocument,
} from "../doctors/doctor.model.js";
import { serializeDoctorProfile } from "../doctors/doctor.service.js";
import { UserModel, type UserDocument } from "../users/user.model.js";
import type {
  ListApplicationsQuery,
  ListUsersQuery,
} from "./admin.validation.js";

interface AdminApplicationRow {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  departmentId: Types.ObjectId;
  specialty: string;
  clinic: string;
  location: string;
  fee: number;
  registrationNumber: string;
  licenseDocument: string;
  experience: number;
  bio?: string;
  verificationStatus: string;
  rejectionReason?: string;
  rating: number;
  createdAt?: Date;
  updatedAt?: Date;
  user?: {
    _id: Types.ObjectId;
    name: string;
    email: string;
    role: Role;
    status: UserStatus;
    image?: string;
  };
  department?: {
    _id: Types.ObjectId;
    name: string;
  };
}

interface FacetResult<T> {
  items: T[];
  total: Array<{ count: number }>;
}

export interface AdminUserDto {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  phone?: string;
}

function serializeAdminUser(
  user: UserDocument & { _id: Types.ObjectId },
): AdminUserDto {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    ...(user.phone ? { phone: user.phone } : {}),
  };
}

export async function listApplications(query: ListApplicationsQuery): Promise<{
  applications: Array<Record<string, unknown>>;
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    skip: number;
  };
}> {
  const match: Record<string, unknown> = {};
  if (query.status) {
    match.verificationStatus = query.status;
  }

  const pipeline: PipelineStage[] = [
    { $match: match },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $lookup: {
        from: "user",
        localField: "userId",
        foreignField: "_id",
        as: "user",
      },
    },
    { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "departments",
        localField: "departmentId",
        foreignField: "_id",
        as: "department",
      },
    },
    { $unwind: { path: "$department", preserveNullAndEmptyArrays: true } },
    {
      $facet: {
        items: [{ $skip: query.skip }, { $limit: query.limit }],
        total: [{ $count: "count" }],
      },
    },
  ];

  const [result] = await DoctorProfileModel.aggregate<
    FacetResult<AdminApplicationRow>
  >(pipeline);

  const rows = result?.items ?? [];
  const total = result?.total[0]?.count ?? 0;
  const page = Math.floor(query.skip / query.limit) + 1;

  const applications = rows.map((row) => ({
    id: row._id.toString(),
    userId: row.userId.toString(),
    specialty: row.specialty,
    clinic: row.clinic,
    location: row.location,
    fee: row.fee,
    registrationNumber: row.registrationNumber,
    licenseDocument: row.licenseDocument,
    experience: row.experience,
    bio: row.bio ?? null,
    verificationStatus: row.verificationStatus,
    rejectionReason: row.rejectionReason ?? null,
    rating: row.rating,
    user: row.user
      ? {
          id: row.user._id.toString(),
          name: row.user.name,
          email: row.user.email,
          role: row.user.role,
          status: row.user.status,
          image: row.user.image ?? null,
        }
      : null,
    department: row.department
      ? { id: row.department._id.toString(), name: row.department.name }
      : null,
    createdAt: row.createdAt?.toISOString(),
    updatedAt: row.updatedAt?.toISOString(),
  }));

  return {
    applications,
    pagination: {
      total,
      page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
      skip: query.skip,
    },
  };
}

export async function getApplicationDocuments(id: string): Promise<{
  profileId: string;
  verificationStatus: string;
  licenseDocument: string;
  registrationNumber: string;
  doctor: { id: string; name: string; email: string } | null;
}> {
  const profile = await DoctorProfileModel.findById(id).lean();

  if (!profile) {
    throw new AppError("Doctor application not found", 404);
  }

  const user = await UserModel.findById(profile.userId)
    .select("name email")
    .lean();

  return {
    profileId: profile._id.toString(),
    verificationStatus: profile.verificationStatus,
    licenseDocument: profile.licenseDocument,
    registrationNumber: profile.registrationNumber,
    doctor: user
      ? {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
        }
      : null,
  };
}

export async function approveDoctorApplication(id: string) {
  const profile = await DoctorProfileModel.findById(id);

  if (!profile) {
    throw new AppError("Doctor application not found", 404);
  }

  profile.verificationStatus = "approved";
  profile.rejectionReason = undefined;
  await profile.save();

  return serializeDoctorProfile(
    profile.toObject() as DoctorProfileDocument & { _id: Types.ObjectId },
  );
}

export async function rejectDoctorApplication(id: string, reason: string) {
  const profile = await DoctorProfileModel.findById(id);

  if (!profile) {
    throw new AppError("Doctor application not found", 404);
  }

  profile.verificationStatus = "rejected";
  profile.rejectionReason = reason;
  await profile.save();

  return serializeDoctorProfile(
    profile.toObject() as DoctorProfileDocument & { _id: Types.ObjectId },
  );
}

export async function listUsers(query: ListUsersQuery): Promise<{
  users: AdminUserDto[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    skip: number;
  };
}> {
  const filter: Record<string, unknown> = {};

  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  const [rows, total] = await Promise.all([
    UserModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(query.skip)
      .limit(query.limit)
      .lean<(UserDocument & { _id: Types.ObjectId })[]>(),
    UserModel.countDocuments(filter),
  ]);

  return {
    users: rows.map(serializeAdminUser),
    pagination: {
      total,
      page: Math.floor(query.skip / query.limit) + 1,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
      skip: query.skip,
    },
  };
}

async function findUserOrThrow(userId: string) {
  const user = await UserModel.findById(userId);

  if (!user) {
    throw new AppError("User not found", 404);
  }

  return user;
}

export async function changeUserRole(
  userId: string,
  role: Role,
  currentUserId: string,
): Promise<AdminUserDto> {
  const user = await findUserOrThrow(userId);

  // Prevent an admin from demoting themselves
  if (userId === currentUserId && role !== "admin") {
    throw new AppError(
      "Admin cannot demote themselves. Ask another admin to change your role.",
      400,
    );
  }

  // Prevent removing the last admin
  const adminCount = await UserModel.countDocuments({ role: "admin" });
  if (role !== "admin" && user.role === "admin" && adminCount <= 1) {
    throw new AppError(
      "Cannot remove the last admin. At least one admin must remain.",
      400,
    );
  }

  user.role = role;
  await user.save();
  return serializeAdminUser(user.toObject());
}

export async function suspendUser(userId: string): Promise<AdminUserDto> {
  const user = await findUserOrThrow(userId);
  user.status = "suspended";
  await user.save();
  return serializeAdminUser(user.toObject());
}

export async function reactivateUser(userId: string): Promise<AdminUserDto> {
  const user = await findUserOrThrow(userId);
  user.status = "active";
  await user.save();
  return serializeAdminUser(user.toObject());
}

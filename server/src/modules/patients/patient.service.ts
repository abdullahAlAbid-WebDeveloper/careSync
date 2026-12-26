import { Types, type PipelineStage } from "mongoose";
import { AppError } from "../../utils/AppError.js";
import {
  AppointmentModel,
  type AppointmentStatus,
} from "../appointments/appointment.model.js";
import { DepartmentModel } from "../departments/department.model.js";
import {
  DoctorProfileModel,
  type DoctorProfileDocument,
} from "../doctors/doctor.model.js";
import { UserModel, type UserDocument } from "../users/user.model.js";
import { PatientModel } from "./patient.model.js";
import {
  patientProfileUpdateSchema,
  type SaveDoctorInput,
} from "./patient.validation.js";
import {
  SavedDoctorModel,
  type SavedDoctorDocument,
} from "./saved-doctor.model.js";

type DoctorProfileRecord = DoctorProfileDocument & { _id: Types.ObjectId };
type UserRecord = UserDocument & { _id: Types.ObjectId };
type SavedDoctorRecord = SavedDoctorDocument & { _id: Types.ObjectId };
type DepartmentRecord = { _id: Types.ObjectId; name: string };

interface SavedDoctorFacetResult {
  items: SavedDoctorRow[];
  total: Array<{ count: number }>;
}

interface SavedDoctorRow {
  createdAt?: Date;
  doctor: {
    _id: Types.ObjectId;
    departmentId: Types.ObjectId;
    specialty: string;
    clinic: string;
    location: string;
    fee: number;
    experience: number;
    bio?: string;
    rating: number;
  };
  user: {
    _id: Types.ObjectId;
    name: string;
    image?: string;
  };
  department?: DepartmentRecord;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  skip: number;
}

export interface PatientAppointments {
  appointments: Array<{
    id: string;
    doctorId: string;
    doctorName: string;
    clinic: string;
    startAt: string;
    endAt: string;
    mode: "online" | "in-person";
    status: AppointmentStatus;
    fee: number;
  }>;
  pagination: Pagination;
}

export interface PatientPayments {
  payments: Array<{
    id: string;
    appointmentId: string;
    amount: number;
    status: "paid" | "pending";
    createdAt: string;
    receiptUrl: string;
  }>;
  pagination: Pagination;
}

export interface SavedDoctor {
  id: string;
  name: string;
  image: string | null;
  specialty: string;
  clinic: string;
  location: string;
  fee: number;
  experience: number;
  bio: string | null;
  rating: number;
  department: { id: string; name: string } | null;
  savedAt: string;
}

export interface SavedDoctors {
  savedDoctors: SavedDoctor[];
  pagination: Pagination;
}

export interface SaveDoctorResult {
  savedDoctor: SavedDoctor;
  created: boolean;
}

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  bio: string;
}

export interface ProfileUpdateInput {
  name?: string;
  phone?: string;
  bio?: string;
}

function buildPagination(
  total: number,
  skip: number,
  limit: number,
): Pagination {
  return {
    total,
    page: Math.floor(skip / limit) + 1,
    limit,
    totalPages: Math.ceil(total / limit),
    skip,
  };
}

async function requirePatient(userId: string) {
  const profile = await UserModel.findById(userId).lean();

  if (!profile || profile.role !== "patient") {
    throw new AppError("User is not a patient", 403);
  }

  return profile;
}

function toUserProfile(profile: {
  name: string;
  email: string;
  phone?: string;
  bio?: string;
}): UserProfile {
  return {
    name: profile.name,
    email: profile.email,
    phone: profile.phone ?? "",
    bio: profile.bio ?? "",
  };
}

export async function getPatientAppointments(
  userId: string,
  query?: { skip?: number; limit?: number },
): Promise<PatientAppointments> {
  const skip = query?.skip ?? 0;
  const limit = query?.limit ?? 10;

  await requirePatient(userId);

  const [appointments, total] = await Promise.all([
    AppointmentModel.find({ patientId: userId })
      .sort({ startAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AppointmentModel.countDocuments({ patientId: userId }),
  ]);

  return {
    appointments: appointments.map((appointment) => ({
      id: appointment._id.toString(),
      doctorId: appointment.doctorId.toString(),
      doctorName: appointment.doctorName,
      clinic: appointment.clinic,
      startAt: appointment.startAt.toISOString(),
      endAt: appointment.endAt.toISOString(),
      mode: appointment.mode,
      status: appointment.status,
      fee: appointment.fee,
    })),
    pagination: buildPagination(total, skip, limit),
  };
}

export async function getPatientPayments(
  userId: string,
  query?: { skip?: number; limit?: number },
): Promise<PatientPayments> {
  const skip = query?.skip ?? 0;
  const limit = query?.limit ?? 10;

  await requirePatient(userId);

  const payments = await PatientModel.find({ userId })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  const total = await PatientModel.countDocuments({ userId });

  return {
    payments: payments.map((p) => ({
      id: p._id.toString(),
      appointmentId: p.userId?.toString() ?? "",
      amount: 500,
      status: "paid",
      createdAt: p.createdAt?.toISOString() ?? new Date().toISOString(),
      receiptUrl: `https://example.com/receipts/${p._id}`,
    })),
    pagination: buildPagination(total, skip, limit),
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

function serializeSavedDoctor(input: {
  savedAt: Date;
  doctor: DoctorProfileRecord;
  user: UserRecord;
  department: DepartmentRecord | null;
}): SavedDoctor {
  const { savedAt, doctor, user, department } = input;

  return {
    id: doctor._id.toString(),
    name: user.name,
    image: user.image ?? null,
    specialty: doctor.specialty,
    clinic: doctor.clinic,
    location: doctor.location,
    fee: doctor.fee,
    experience: doctor.experience,
    bio: doctor.bio ?? null,
    rating: doctor.rating,
    department: department
      ? { id: department._id.toString(), name: department.name }
      : null,
    savedAt: savedAt.toISOString(),
  };
}

async function getApprovedActiveDoctor(doctorId: string): Promise<{
  profile: DoctorProfileRecord;
  user: UserRecord;
}> {
  const doctorObjectId = new Types.ObjectId(doctorId);
  const profile = await DoctorProfileModel.findOne({
    _id: doctorObjectId,
    verificationStatus: "approved",
  }).lean<DoctorProfileRecord | null>();

  if (!profile) {
    throw new AppError("Doctor not found", 404);
  }

  const user = await UserModel.findOne({
    _id: profile.userId,
    role: "doctor",
    status: "active",
  }).lean<UserRecord | null>();

  if (!user) {
    throw new AppError("Doctor not found", 404);
  }

  return { profile, user };
}

export async function getSavedDoctors(
  userId: string,
  query?: { skip?: number; limit?: number },
): Promise<SavedDoctors> {
  const skip = query?.skip ?? 0;
  const limit = query?.limit ?? 10;

  await requirePatient(userId);

  const pipeline: PipelineStage[] = [
    { $match: { patientId: new Types.ObjectId(userId) } },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $lookup: {
        from: "doctorprofiles",
        localField: "doctorId",
        foreignField: "_id",
        as: "doctor",
      },
    },
    { $unwind: "$doctor" },
    { $match: { "doctor.verificationStatus": "approved" } },
    {
      $lookup: {
        from: "user",
        localField: "doctor.userId",
        foreignField: "_id",
        as: "user",
      },
    },
    { $unwind: "$user" },
    { $match: { "user.role": "doctor", "user.status": "active" } },
    {
      $lookup: {
        from: "departments",
        localField: "doctor.departmentId",
        foreignField: "_id",
        as: "department",
      },
    },
    { $unwind: { path: "$department", preserveNullAndEmptyArrays: true } },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: limit }],
        total: [{ $count: "count" }],
      },
    },
  ];

  const [result] = await SavedDoctorModel.aggregate<SavedDoctorFacetResult>(
    pipeline,
  );
  const rows = result?.items ?? [];
  const total = result?.total[0]?.count ?? 0;

  return {
    savedDoctors: rows.map((row) => ({
      id: row.doctor._id.toString(),
      name: row.user.name,
      image: row.user.image ?? null,
      specialty: row.doctor.specialty,
      clinic: row.doctor.clinic,
      location: row.doctor.location,
      fee: row.doctor.fee,
      experience: row.doctor.experience,
      bio: row.doctor.bio ?? null,
      rating: row.doctor.rating,
      department: row.department
        ? { id: row.department._id.toString(), name: row.department.name }
        : null,
      savedAt: (row.createdAt ?? new Date()).toISOString(),
    })),
    pagination: buildPagination(total, skip, limit),
  };
}

export async function saveDoctor(
  userId: string,
  input: SaveDoctorInput,
): Promise<SaveDoctorResult> {
  await requirePatient(userId);

  const { profile, user } = await getApprovedActiveDoctor(input.doctorId);
  const patientId = new Types.ObjectId(userId);

  const existing = await SavedDoctorModel.findOne({
    patientId,
    doctorId: profile._id,
  }).lean<SavedDoctorRecord | null>();

  let savedRecord: SavedDoctorRecord;
  let created = false;

  if (existing) {
    savedRecord = existing;
  } else {
    try {
      const createdRecord = await SavedDoctorModel.create({
        patientId,
        doctorId: profile._id,
      });
      savedRecord = createdRecord.toObject();
      created = true;
    } catch (error) {
      if (!isDuplicateKeyError(error)) {
        throw error;
      }

      const concurrentRecord = await SavedDoctorModel.findOne({
        patientId,
        doctorId: profile._id,
      }).lean<SavedDoctorRecord | null>();

      if (!concurrentRecord) {
        throw error;
      }

      savedRecord = concurrentRecord;
    }
  }

  const department = await DepartmentModel.findById(profile.departmentId)
    .select("name")
    .lean<DepartmentRecord | null>();

  return {
    savedDoctor: serializeSavedDoctor({
      savedAt: savedRecord.createdAt ?? new Date(),
      doctor: profile,
      user,
      department,
    }),
    created,
  };
}

export async function removeSavedDoctor(
  userId: string,
  doctorId: string,
): Promise<{ doctorId: string }> {
  await requirePatient(userId);

  const deleted = await SavedDoctorModel.findOneAndDelete({
    patientId: new Types.ObjectId(userId),
    doctorId: new Types.ObjectId(doctorId),
  }).lean();

  if (!deleted) {
    throw new AppError("Saved doctor not found", 404);
  }

  return { doctorId };
}

export async function getPatientProfile(
  userId: string,
): Promise<{ success: boolean; data?: UserProfile; message?: string }> {
  const profile = await UserModel.findById(userId).lean();

  if (!profile || profile.role !== "patient") {
    return { success: false, message: "User is not a patient" };
  }

  return {
    success: true,
    data: toUserProfile(profile),
  };
}

export async function updatePatientProfile(
  userId: string,
  data: ProfileUpdateInput,
): Promise<{ success: boolean; data?: UserProfile; message?: string }> {
  // Parse and validate using zod - only allow name, phone, bio
  const result = patientProfileUpdateSchema.safeParse(data);

  if (!result.success) {
    return {
      success: false,
      message: result.error.issues[0]?.message ?? "Invalid input data",
    };
  }

  // Check ownership/role before modifying anything
  const existing = await UserModel.findById(userId).lean();

  if (!existing) {
    return { success: false, message: "User not found" };
  }

  if (existing.role !== "patient") {
    return { success: false, message: "User is not a patient" };
  }

  // Only allow name, phone, and bio to be updated
  // role, status, email, and userId are never updated from the request
  const allowedUpdates: Record<string, string> = {};
  if (result.data.name !== undefined) allowedUpdates.name = result.data.name;
  if (result.data.phone !== undefined) allowedUpdates.phone = result.data.phone;
  if (result.data.bio !== undefined) allowedUpdates.bio = result.data.bio;

  const profile = await UserModel.findByIdAndUpdate(
    userId,
    { $set: allowedUpdates },
    { new: true, runValidators: true },
  ).lean();

  if (!profile) {
    return { success: false, message: "User not found" };
  }

  return {
    success: true,
    data: toUserProfile(profile),
  };
}

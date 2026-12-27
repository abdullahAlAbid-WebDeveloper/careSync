import { Types, type PipelineStage } from "mongoose";
import { AppError } from "../../utils/AppError.js";
import { escapeRegex } from "../../utils/regex.js";
import { DepartmentModel } from "../departments/department.model.js";
import { UserModel } from "../users/user.model.js";
import {
  DoctorProfileModel,
  type DoctorProfileDocument,
} from "./doctor.model.js";
import type {
  CreateDoctorProfileInput,
  ListDoctorsQuery,
  UpdateDoctorProfileInput,
} from "./doctor.validation.js";

type DoctorProfileRecord = DoctorProfileDocument & { _id: Types.ObjectId };

export interface DoctorProfileDto {
  id: string;
  userId: string;
  departmentId: string;
  specialty: string;
  clinic: string;
  location: string;
  fee: number;
  registrationNumber: string;
  licenseDocument: string;
  experience: number;
  bio: string | null;
  verificationStatus: string;
  rejectionReason: string | null;
  rating: number;
  createdAt?: string;
  updatedAt?: string;
}

export function serializeDoctorProfile(
  profile: DoctorProfileRecord,
): DoctorProfileDto {
  return {
    id: profile._id.toString(),
    userId: profile.userId.toString(),
    departmentId: profile.departmentId.toString(),
    specialty: profile.specialty,
    clinic: profile.clinic,
    location: profile.location,
    fee: profile.fee,
    registrationNumber: profile.registrationNumber,
    licenseDocument: profile.licenseDocument,
    experience: profile.experience,
    bio: profile.bio ?? null,
    verificationStatus: profile.verificationStatus,
    rejectionReason: profile.rejectionReason ?? null,
    rating: profile.rating,
    ...(profile.createdAt
      ? { createdAt: profile.createdAt.toISOString() }
      : {}),
    ...(profile.updatedAt
      ? { updatedAt: profile.updatedAt.toISOString() }
      : {}),
  };
}

export async function getMyDoctorProfile(
  userId: string,
): Promise<DoctorProfileDto | null> {
  const profile = await DoctorProfileModel.findOne({ userId }).lean<
    DoctorProfileRecord | null
  >();

  return profile ? serializeDoctorProfile(profile) : null;
}

export async function createDoctorProfile(
  userId: string,
  input: CreateDoctorProfileInput,
): Promise<DoctorProfileDto> {
  const department = await DepartmentModel.findById(input.departmentId).lean();

  if (!department) {
    throw new AppError("Department not found", 404);
  }

  const existing = await DoctorProfileModel.exists({ userId });

  if (existing) {
    throw new AppError("Doctor profile already exists", 409);
  }

  const profile = await DoctorProfileModel.create({
    ...input,
    userId: new Types.ObjectId(userId),
    verificationStatus: "pending",
    rating: 0,
  });

  return serializeDoctorProfile(profile.toObject());
}

export async function updateMyDoctorProfile(
  userId: string,
  input: UpdateDoctorProfileInput,
): Promise<DoctorProfileDto> {
  const profile = await DoctorProfileModel.findOne({ userId });

  if (!profile) {
    throw new AppError("Doctor profile not found", 404);
  }

  if (input.departmentId !== undefined) {
    const department = await DepartmentModel.findById(
      input.departmentId,
    ).lean();

    if (!department) {
      throw new AppError("Department not found", 404);
    }
    profile.departmentId = new Types.ObjectId(input.departmentId);
  }

  const licenseChanged =
    (input.licenseDocument !== undefined &&
      input.licenseDocument !== profile.licenseDocument) ||
    (input.registrationNumber !== undefined &&
      input.registrationNumber !== profile.registrationNumber);
  const isResubmission = profile.verificationStatus === "rejected";

  if (input.specialty !== undefined) profile.specialty = input.specialty;
  if (input.clinic !== undefined) profile.clinic = input.clinic;
  if (input.location !== undefined) profile.location = input.location;
  if (input.fee !== undefined) profile.fee = input.fee;
  if (input.registrationNumber !== undefined) {
    profile.registrationNumber = input.registrationNumber;
  }
  if (input.licenseDocument !== undefined) {
    profile.licenseDocument = input.licenseDocument;
  }
  if (input.experience !== undefined) profile.experience = input.experience;
  if (input.bio !== undefined) profile.bio = input.bio;

  if (licenseChanged || isResubmission) {
    profile.verificationStatus = "pending";
    profile.rejectionReason = undefined;
  }

  await profile.save();

  return serializeDoctorProfile(profile.toObject());
}

export interface PublicDoctorDto {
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
}

export interface PaginationDto {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  skip: number;
}

interface PublicDoctorRow {
  _id: Types.ObjectId;
  specialty: string;
  clinic: string;
  location: string;
  fee: number;
  experience: number;
  bio?: string;
  rating: number;
  user: {
    _id: Types.ObjectId;
    name: string;
    image?: string | null;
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

async function resolveDepartmentFilter(
  departmentFilter: string,
): Promise<Types.ObjectId | null> {
  if (/^[0-9a-fA-F]{24}$/.test(departmentFilter)) {
    return new Types.ObjectId(departmentFilter);
  }

  const department = await DepartmentModel.findOne({
    name: new RegExp(`^${escapeRegex(departmentFilter)}$`, "i"),
  })
    .select("_id")
    .lean();

  return department ? department._id : null;
}

const doctorSortStages: Record<
  ListDoctorsQuery["sort"],
  Record<string, 1 | -1>
> = {
  fee_asc: { fee: 1, _id: 1 },
  fee_desc: { fee: -1, _id: 1 },
  rating_desc: { rating: -1, _id: 1 },
  experience_desc: { experience: -1, _id: 1 },
  name_asc: { "user.name": 1, _id: 1 },
};

function // Build doctors pagination with limit cap of 50
function // Build doctors pagination with limit cap of 50
function buildDoctorsPagination(query: ListDoctorsQuery): PaginationDto {
  const limit = Math.min(query.limit ?? 10, 50); // Max 50 per page
  const skip = query.skip ?? (query.page - 1) * limit;
  const page =
    query.skip === undefined ? query.page : Math.floor(query.skip / limit) + 1;

  return {
    total: 0,
    page,
    limit,
    totalPages: 0,
    skip,
  };
}

export async function getPublicDoctorById(
  doctorId: string,
): Promise<PublicDoctorDto> {
  const profile = await DoctorProfileModel.findOne({
    _id: doctorId,
    verificationStatus: "approved",
  }).lean();

  if (!profile) {
    throw new AppError("Doctor not found", 404);
  }

  const user = await UserModel.findOne({
    _id: profile.userId,
    role: "doctor",
    status: "active",
  }).lean();

  if (!user) {
    throw new AppError("Doctor not found", 404);
  }

  const department = await DepartmentModel.findById(profile.departmentId)
    .select("name")
    .lean();

  return {
    id: profile._id.toString(),
    name: user.name,
    image: user.image ?? null,
    specialty: profile.specialty,
    clinic: profile.clinic,
    location: profile.location,
    fee: profile.fee,
    experience: profile.experience,
    bio: profile.bio ?? null,
    rating: profile.rating,
    department: department
      ? { id: department._id.toString(), name: department.name }
      : null,
  };
}

export async function listPublicDoctors(query: ListDoctorsQuery): Promise<{
  doctors: PublicDoctorDto[];
  pagination: PaginationDto;
}> {
  const pagination = buildDoctorsPagination(query);
  const emptyPagination: PaginationDto = {
    ...pagination,
    total: 0,
    totalPages: 0,
  };

  let departmentId: Types.ObjectId | null | undefined;
  if (query.department) {
    departmentId = await resolveDepartmentFilter(query.department);
    if (!departmentId) {
      return { doctors: [], pagination: emptyPagination };
    }
  }

  const profileMatch: Record<string, unknown> = {
    verificationStatus: "approved",
  };

  if (departmentId) {
    profileMatch.departmentId = departmentId;
  }

  if (query.minFee !== undefined || query.maxFee !== undefined) {
    const feeMatch: Record<string, number> = {};
    if (query.minFee !== undefined) feeMatch.$gte = query.minFee;
    if (query.maxFee !== undefined) feeMatch.$lte = query.maxFee;
    profileMatch.fee = feeMatch;
  }

  if (query.location) {
    profileMatch.location = {
      $regex: escapeRegex(query.location),
      $options: "i",
    };
  }

  const userMatch: Record<string, unknown> = {
    "user.status": "active",
    "user.role": "doctor",
  };

  const searchTerm = query.search ?? query.name;
  const searchMatch: Record<string, unknown> | null = searchTerm
    ? {
        $or: [
          {
            "user.name": {
              $regex: escapeRegex(searchTerm),
              $options: "i",
            },
          },
          {
            specialty: {
              $regex: escapeRegex(searchTerm),
              $options: "i",
            },
          },
          {
            clinic: {
              $regex: escapeRegex(searchTerm),
              $options: "i",
            },
          },
          {
            location: {
              $regex: escapeRegex(searchTerm),
              $options: "i",
            },
          },
          {
            "department.name": {
              $regex: escapeRegex(searchTerm),
              $options: "i",
            },
          },
        ],
      }
    : null;

  const searchStages: PipelineStage[] = searchMatch
    ? [{ $match: searchMatch }]
    : [];

  const pipeline: PipelineStage[] = [
    { $match: profileMatch },
    {
      $lookup: {
        from: "user",
        localField: "userId",
        foreignField: "_id",
        as: "user",
      },
    },
    { $unwind: "$user" },
    { $match: userMatch },
    {
      $lookup: {
        from: "departments",
        localField: "departmentId",
        foreignField: "_id",
        as: "department",
      },
    },
    { $unwind: { path: "$department", preserveNullAndEmptyArrays: true } },
    ...searchStages,
    { $sort: doctorSortStages[query.sort] },
    {
      $facet: {
        items: [{ $skip: pagination.skip }, { $limit: query.limit }],
        total: [{ $count: "count" }],
      },
    },
  ];

  const [result] = await DoctorProfileModel.aggregate<
    FacetResult<PublicDoctorRow>
  >(pipeline);

  const rows = result?.items ?? [];
  const total = result?.total[0]?.count ?? 0;

  const doctors: PublicDoctorDto[] = rows.map((row) => ({
    id: row._id.toString(),
    name: row.user.name,
    image: row.user.image ?? null,
    specialty: row.specialty,
    clinic: row.clinic,
    location: row.location,
    fee: row.fee,
    experience: row.experience,
    bio: row.bio ?? null,
    rating: row.rating,
    department: row.department
      ? { id: row.department._id.toString(), name: row.department.name }
      : null,
  }));

  return {
    doctors,
    pagination: {
      ...pagination,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}
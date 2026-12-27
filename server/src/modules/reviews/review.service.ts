import { Types } from "mongoose";
import { AppError } from "../../utils/AppError.js";
import {
  AppointmentModel,
  type AppointmentDocument,
} from "../appointments/appointment.model.js";
import {
  DoctorProfileModel,
  type DoctorProfileDocument,
} from "../doctors/doctor.model.js";
import { UserModel } from "../users/user.model.js";
import {
  ReviewModel,
  type ReviewDocument,
} from "./review.model.js";
import type {
  CreateReviewInput,
  ReviewListQuery,
} from "./review.validation.js";

type AppointmentRecord = AppointmentDocument & { _id: Types.ObjectId };
type DoctorProfileRecord = DoctorProfileDocument & { _id: Types.ObjectId };
type ReviewRecord = ReviewDocument & { _id: Types.ObjectId };

export interface ReviewDto {
  id: string;
  appointmentId: string;
  doctorId: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface PublicReviewDto extends ReviewDto {
  patientName: string;
}

export interface ReviewSummary {
  averageRating: number;
  totalReviews: number;
  distribution: {
    "1": number;
    "2": number;
    "3": number;
    "4": number;
    "5": number;
  };
}

export interface DoctorReviews {
  reviews: PublicReviewDto[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    skip: number;
  };
  summary: ReviewSummary;
}

interface ReviewFacetItem {
  _id: Types.ObjectId;
  appointmentId: Types.ObjectId;
  doctorId: Types.ObjectId;
  rating: number;
  comment?: string;
  createdAt?: Date;
  patient?: { name?: string };
}

interface ReviewFacetResult {
  items: ReviewFacetItem[];
  total: Array<{ count: number }>;
}

interface ReviewSummaryAggregation extends ReviewSummary {
  _id: Types.ObjectId;
}

const EMPTY_SUMMARY: ReviewSummary = {
  averageRating: 0,
  totalReviews: 0,
  distribution: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 },
};

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

function maskPatientName(name: string | undefined): string {
  const trimmed = (name ?? "").trim();
  if (!trimmed) return "Verified patient";

  const parts = trimmed.split(/\s+/);
  const first = parts[0] ?? trimmed;
  if (parts.length === 1) return first;

  const lastInitial = parts[parts.length - 1]?.charAt(0).toUpperCase() ?? "";
  return lastInitial ? `${first} ${lastInitial}.` : first;
}

function serializeReview(review: ReviewRecord): ReviewDto {
  return {
    id: review._id.toString(),
    appointmentId: review.appointmentId.toString(),
    doctorId: review.doctorId.toString(),
    rating: review.rating,
    comment: review.comment ?? null,
    createdAt:
      review.createdAt?.toISOString() ?? new Date().toISOString(),
  };
}

async function listReviewsForDoctor(
  doctorId: Types.ObjectId,
  query: ReviewListQuery,
): Promise<DoctorReviews> {
  const [reviewResult] = await ReviewModel.aggregate<ReviewFacetResult>([
    { $match: { doctorId } },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $facet: {
        items: [
          { $skip: query.skip },
          { $limit: query.limit },
          {
            $lookup: {
              from: "user",
              localField: "patientId",
              foreignField: "_id",
              as: "patient",
            },
          },
          {
            $unwind: {
              path: "$patient",
              preserveNullAndEmptyArrays: true,
            },
          },
          {
            $project: {
              _id: 1,
              appointmentId: 1,
              doctorId: 1,
              rating: 1,
              comment: 1,
              createdAt: 1,
              "patient.name": 1,
            },
          },
        ],
        total: [{ $count: "count" }],
      },
    },
  ]);

  const summaryAggregation = await ReviewModel.aggregate<ReviewSummaryAggregation>(
    [
      { $match: { doctorId } },
      {
        $group: {
          _id: "$doctorId",
          averageRating: { $avg: "$rating" },
          totalReviews: { $sum: 1 },
          r1: { $sum: { $cond: [{ $eq: ["$rating", 1] }, 1, 0] } },
          r2: { $sum: { $cond: [{ $eq: ["$rating", 2] }, 1, 0] } },
          r3: { $sum: { $cond: [{ $eq: ["$rating", 3] }, 1, 0] } },
          r4: { $sum: { $cond: [{ $eq: ["$rating", 4] }, 1, 0] } },
          r5: { $sum: { $cond: [{ $eq: ["$rating", 5] }, 1, 0] } },
        },
      },
      {
        $project: {
          _id: 0,
          averageRating: { $round: ["$averageRating", 2] },
          totalReviews: 1,
          distribution: {
            "1": "$r1",
            "2": "$r2",
            "3": "$r3",
            "4": "$r4",
            "5": "$r5",
          },
        },
      },
    ],
  );

  const rows = reviewResult?.items ?? [];
  const total = reviewResult?.total[0]?.count ?? 0;
  const summaryRow = summaryAggregation[0];
  const summary: ReviewSummary = summaryRow
    ? {
        averageRating: summaryRow.averageRating,
        totalReviews: summaryRow.totalReviews,
        distribution: {
          "1": summaryRow.distribution?.["1"] ?? 0,
          "2": summaryRow.distribution?.["2"] ?? 0,
          "3": summaryRow.distribution?.["3"] ?? 0,
          "4": summaryRow.distribution?.["4"] ?? 0,
          "5": summaryRow.distribution?.["5"] ?? 0,
        },
      }
    : EMPTY_SUMMARY;

  return {
    reviews: rows.map((row) => ({
      id: row._id.toString(),
      appointmentId: row.appointmentId.toString(),
      doctorId: row.doctorId.toString(),
      rating: row.rating,
      comment: row.comment ?? null,
      createdAt:
        row.createdAt?.toISOString() ?? new Date().toISOString(),
      patientName: maskPatientName(row.patient?.name),
    })),
    pagination: {
      total,
      page: Math.floor(query.skip / query.limit) + 1,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
      skip: query.skip,
    },
    summary,
  };
}

export async function createReview(
  userId: string,
  appointmentId: string,
  input: CreateReviewInput,
): Promise<ReviewDto> {
  const appointment = await AppointmentModel.findOne({
    _id: appointmentId,
    patientId: new Types.ObjectId(userId),
  }).lean<AppointmentRecord | null>();

  if (!appointment) {
    throw new AppError("Appointment not found", 404);
  }

  if (appointment.status !== "completed") {
    throw new AppError(
      "Reviews can only be submitted after a completed consultation",
      409,
    );
  }

  let review: ReviewRecord;
  try {
    const created = await ReviewModel.create({
      appointmentId: appointment._id,
      patientId: appointment.patientId,
      doctorId: appointment.doctorId,
      rating: input.rating,
      comment: input.comment?.trim() ? input.comment.trim() : undefined,
    });
    review = created.toObject();
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError("You have already reviewed this appointment", 409);
    }
    throw error;
  }

  const [ratingResult] = await ReviewModel.aggregate<{
    averageRating: number;
  }>([
    { $match: { doctorId: appointment.doctorId } },
    {
      $group: {
        _id: "$doctorId",
        averageRating: { $avg: "$rating" },
      },
    },
    {
      $project: {
        _id: 0,
        averageRating: { $round: ["$averageRating", 2] },
      },
    },
  ]);

  if (ratingResult) {
    await DoctorProfileModel.updateOne(
      { _id: appointment.doctorId },
      { $set: { rating: ratingResult.averageRating } },
    );
  }

  return serializeReview(review);
}

export async function getPublicDoctorReviews(
  doctorId: string,
  query: ReviewListQuery,
): Promise<DoctorReviews> {
  const profile = await DoctorProfileModel.findOne({
    _id: doctorId,
    verificationStatus: "approved",
  }).lean<DoctorProfileRecord | null>();

  if (!profile) {
    throw new AppError("Doctor not found", 404);
  }

  const doctorUser = await UserModel.findOne({
    _id: profile.userId,
    role: "doctor",
    status: "active",
  }).lean();

  if (!doctorUser) {
    throw new AppError("Doctor not found", 404);
  }

  return listReviewsForDoctor(profile._id, query);
}

export async function getMyDoctorReviews(
  userId: string,
  query: ReviewListQuery,
): Promise<DoctorReviews> {
  const profile = await DoctorProfileModel.findOne({ userId }).lean<
    DoctorProfileRecord | null
  >();

  if (!profile) {
    throw new AppError("Doctor profile not found", 404);
  }

  return listReviewsForDoctor(profile._id, query);
}

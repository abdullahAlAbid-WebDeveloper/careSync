import { Types } from "mongoose";
import { AppError } from "../../utils/AppError.js";
import {
  AppointmentModel,
  type AppointmentStatus,
} from "../appointments/appointment.model.js";
import {
  DoctorProfileModel,
  type DoctorProfileDocument,
} from "../doctors/doctor.model.js";
import { PaymentModel } from "../payments/payment.model.js";

type DoctorProfileRecord = DoctorProfileDocument & { _id: Types.ObjectId };

export interface MonthlyTrend {
  month: string;
  year: number;
  appointments: number;
  revenue: number;
}

export interface AnalyticsData {
  totalAppointments: number;
  appointmentsByStatus: Record<AppointmentStatus, number>;
  totalRevenue: number;
  monthlyTrends: MonthlyTrend[];
  prescriptionRate: number;
  averageConsultationDuration: number;
  averageRating: number;
  paymentCollection: number;
  refundedAmount: number;
}

interface AnalyticsSummaryAggregation {
  totalAppointments: number;
  appointmentsByStatus: Record<AppointmentStatus, number>;
  totalRevenue: number;
  prescriptionRate: number;
  averageConsultationDuration: number;
  paymentCollection: number;
  refundedAmount: number;
}

interface RatingAggregation {
  averageRating: number | null;
}

interface AnalyticsAggregationResult {
  summary: AnalyticsSummaryAggregation[];
  monthly: MonthlyTrend[];
  rating: RatingAggregation[];
}

const EMPTY_STATUS_COUNTS: Record<AppointmentStatus, number> = {
  pending: 0,
  confirmed: 0,
  "in-progress": 0,
  completed: 0,
  cancelled: 0,
  paymentCollection: 0,
  refundedAmount: 0,
};

const PAID_STATUSES = ["confirmed", "in-progress", "completed"];
const REFUNDED_STATUS = "Refunded";

async function getDoctorProfile(userId: string): Promise<DoctorProfileRecord> {
  const profile = await DoctorProfileModel.findOne({ userId }).lean<
    DoctorProfileRecord | null
  >();

  if (!profile) {
    throw new AppError("Doctor profile not found", 404);
  }

  return profile;
}

export async function getDoctorAnalytics(
  userId: string,
): Promise<AnalyticsData> {
  const profile = await getDoctorProfile(userId);

  const aggregation = await AppointmentModel.aggregate<AnalyticsAggregationResult>(
    [
      { $match: { doctorId: profile._id } },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                totalAppointments: { $sum: 1 },
                pending: {
                  $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
                },
                confirmed: {
                  $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, 1, 0] },
                },
                inProgress: {
                  $sum: {
                    $cond: [{ $eq: ["$status", "in-progress"] }, 1, 0],
                  },
                },
                completed: {
                  $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
                },
                cancelled: {
                  $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
                },
                totalRevenue: {
                  $sum: {
                    $cond: [
                      { $in: ["$status", PAID_STATUSES] },
                      "$fee",
                      0,
                    ],
                  },
                },
                prescriptionCount: {
                  $sum: {
                    $cond: [
                      { $ne: [{ $ifNull: ["$prescription", ""] }, ""] },
                      1,
                      0,
                    ],
                  },
                },
                completedDurationMinutes: {
                  $sum: {
                    $cond: [
                      { $eq: ["$status", "completed"] },
                      {
                        $divide: [
                          { $subtract: ["$endAt", "$startAt"] },
                          60000,
                        ],
                      },
                      0,
                    ],
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
                totalAppointments: 1,
                appointmentsByStatus: {
                  pending: "$pending",
                  confirmed: "$confirmed",
                  "in-progress": "$inProgress",
                  completed: "$completed",
                  cancelled: "$cancelled",
                },
                totalRevenue: 1,
                prescriptionRate: {
                  $cond: [
                    {
                      $gt: [
                        { $subtract: ["$totalAppointments", "$cancelled"] },
                        0,
                      ],
                    },
                    {
                      $round: [
                        {
                          $multiply: [
                            {
                              $divide: [
                                "$prescriptionCount",
                                {
                                  $subtract: [
                                    "$totalAppointments",
                                    "$cancelled",
                                  ],
                                },
                              ],
                            },
                            100,
                          ],
                        },
                        1,
                      ],
                    },
                    0,
                  ],
                },
                averageConsultationDuration: {
                  $cond: [
                    { $gt: ["$completed", 0] },
                    {
                      $round: [
                        {
                          $divide: [
                            "$completedDurationMinutes",
                            "$completed",
                          ],
                        },
                        1,
                      ],
                    },
                    0,
                  ],
                },
              },
            },
          ],
          monthly: [
            {
              $group: {
                _id: {
                  $dateToString: {
                    format: "%Y-%m",
                    date: "$startAt",
                    timezone: "Asia/Dhaka",
                  },
                },
                appointments: { $sum: 1 },
                revenue: {
                  $sum: {
                    $cond: [
                      { $in: ["$status", PAID_STATUSES] },
                      "$fee",
                      0,
                    ],
                  },
                },
              },
            },
            { $sort: { _id: 1 } },
            {
              $project: {
                _id: 0,
                month: "$_id",
                year: { $toInt: { $substrBytes: ["$_id", 0, 4] } },
                appointments: 1,
                revenue: 1,
              },
            },
          ],
          rating: [
            { $limit: 1 },
            {
              $lookup: {
                from: "doctorprofiles",
                localField: "doctorId",
                foreignField: "_id",
                as: "doctor",
              },
            },
            {
              $unwind: {
                path: "$doctor",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $project: {
                _id: 0,
                averageRating: "$doctor.rating",
              },
            },
          ],
        },
      },
    ],
  );

  const result = aggregation[0];
  const summary = result?.summary[0] ?? {
    totalAppointments: 0,
    appointmentsByStatus: EMPTY_STATUS_COUNTS,
    totalRevenue: 0,
    prescriptionRate: 0,
    averageConsultationDuration: 0,
    paymentCollection: 0,
    refundedAmount: 0,
  };
  const averageRating = result?.rating[0]?.averageRating ?? profile.rating ?? 0;

  return {
    ...summary,
    appointmentsByStatus: {
      ...EMPTY_STATUS_COUNTS,
      ...summary.appointmentsByStatus,
    },
    monthlyTrends: result?.monthly ?? [],
    averageRating: Math.round(averageRating * 100) / 100,
    paymentCollection: summary.paymentCollection,
    refundedAmount: summary.refundedAmount,
  };
}

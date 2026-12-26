import { Schema, Types, model } from "mongoose";

export interface AnalyticsSummary {
  totalAppointments: number;
  appointmentsByStatus: Record<string, number>;
  totalRevenue: number;
  monthlyTrends: MonthlyTrend[];
  prescriptionRate: number;
  averageConsultationDuration: number;
}

export interface MonthlyTrend {
  month: string;
  year: number;
  appointments: number;
  revenue: number;
}

const analyticsSchema = new Schema(
  {
    doctorId: {
      type: Schema.Types.ObjectId,
      ref: "DoctorProfile",
      required: true,
      unique: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { collection: "doctor_analytics", timestamps: true, versionKey: false },
);

export const AnalyticsModel = model<AnalyticsSummary>("Analytics", analyticsSchema);
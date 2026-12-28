import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { AppointmentModel } from "../src/modules/appointments/appointment.model.js";
import { DepartmentModel } from "../src/modules/departments/department.model.js";
import { PaymentModel } from "../src/modules/payments/payment.model.js";
import { DoctorProfileModel } from "../src/modules/doctors/doctor.model.js";
import { UserModel } from "../src/modules/users/user.model.js";
import type { Role } from "../src/types/auth.js";
import { startTestContext, type TestContext } from "./testContext.js";

let ctx: TestContext;

async function createUser(role: Role, name: string) {
  const suffix = new mongoose.Types.ObjectId().toString();

  return UserModel.create({
    name,
    email: `${role}-${suffix}@caresync.test`,
    role,
    status: "active",
  });
}

async function authHeader(user: { _id: mongoose.Types.ObjectId }) {
  const token = await ctx.signToken(user._id.toString());
  return `Bearer ${token}`;
}

async function createDoctor(departmentId: string, name: string, rating = 0) {
  const suffix = new mongoose.Types.ObjectId().toString();
  const user = await UserModel.create({
    name,
    email: `doctor-${suffix}@caresync.test`,
    role: "doctor",
    status: "active",
  });

  const profile = await DoctorProfileModel.create({
    userId: user._id,
    departmentId,
    specialty: "Cardiology",
    clinic: "CareSync Heart Centre",
    location: "Dhanmondi, Dhaka",
    fee: 1200,
    registrationNumber: `BMDC-${suffix}`,
    licenseDocument: `https://docs.caresync.test/licenses/${suffix}.pdf`,
    experience: 8,
    verificationStatus: "approved",
    rating,
  });

  return { user, profile };
}

async function createAppointment(input: {
  patientId: mongoose.Types.ObjectId;
  doctorId: mongoose.Types.ObjectId;
  doctorName: string;
  status: "pending" | "confirmed" | "in-progress" | "completed" | "cancelled";
  startAt: string;
  durationMinutes?: number;
  fee?: number;
  prescription?: string;
}) {
  const startAt = new Date(input.startAt);
  const durationMinutes = input.durationMinutes ?? 30;

  return AppointmentModel.create({
    patientId: input.patientId,
    doctorId: input.doctorId,
    slotId: new mongoose.Types.ObjectId(),
    doctorName: input.doctorName,
    clinic: "CareSync Heart Centre",
    startAt,
    endAt: new Date(startAt.getTime() + durationMinutes * 60 * 1000),
    fee: input.fee ?? 1200,
    mode: "online",
    status: input.status,
    prescription: input.prescription,
  });
}

beforeAll(async () => {
  ctx = await startTestContext();
});

afterAll(async () => {
  await ctx.close();
});

beforeEach(async () => {
  await Promise.all([
    UserModel.deleteMany({}),
    DepartmentModel.deleteMany({}),
    DoctorProfileModel.deleteMany({}),
    PaymentModel.deleteMany({}),
    AppointmentModel.deleteMany({}),
  ]);
});

describe("Doctor analytics", () => {
  it("aggregates paid revenue, monthly volume, status breakdown and rating for the logged-in doctor only", async () => {
    const department = await DepartmentModel.create({ name: "Cardiology" });
    const { user: doctor, profile: doctorProfile } = await createDoctor(
      department.id,
      "Dr. Ayesha Rahman",
      4.6,
    );
    const { user: otherDoctor, profile: otherProfile } = await createDoctor(
      department.id,
      "Dr. Imran Hossain",
      3.2,
    );
    const { user: pendingDoctor, profile: pendingProfile } = await createDoctor(
      department.id,
      "Dr. Pending Analytics",
      0,
    );
    const patient = await createUser("patient", "Tanvir Ahmed");
    await DoctorProfileModel.updateOne(
      { _id: pendingProfile._id },
      { $set: { verificationStatus: "pending" } },
    );

    const appt1 = await createAppointment({
      patientId: patient._id,
      doctorId: doctorProfile._id,
      doctorName: "Dr. Ayesha Rahman",
      status: "confirmed",
      startAt: "2026-01-15T10:00:00+06:00",
      fee: 1000,
    });
    await PaymentModel.create({
      appointmentId: appt1._id,
      slotId: appt1.slotId,
      doctorId: doctorProfile._id,
      currency: "BDT",
      patientId: patient._id,
      amount: 1000,
      status: "Paid",
      transactionId: `txn-${appt1._id}`,
    });
    await createAppointment({
      patientId: patient._id,
      doctorId: doctorProfile._id,
      doctorName: "Dr. Ayesha Rahman",
      status: "pending",
      startAt: "2026-01-20T10:00:00+06:00",
      fee: 900,
    });
    const appt3 = await createAppointment({
      patientId: patient._id,
      doctorId: doctorProfile._id,
      doctorName: "Dr. Ayesha Rahman",
      status: "completed",
      startAt: "2026-02-10T10:00:00+06:00",
      durationMinutes: 30,
      fee: 1200,
      prescription: "Diagnosis: Stable angina",
    });
    await PaymentModel.create({
      appointmentId: appt3._id,
      slotId: appt1.slotId,
      doctorId: doctorProfile._id,
      currency: "BDT",
      patientId: patient._id,
      amount: 1200,
      status: "Paid",
      transactionId: `txn-${appt3._id}`,
    });
    const appt4 = await createAppointment({
      patientId: patient._id,
      doctorId: doctorProfile._id,
      doctorName: "Dr. Ayesha Rahman",
      status: "completed",
      startAt: "2026-02-20T10:00:00+06:00",
      durationMinutes: 20,
      fee: 1400,
    });
    await PaymentModel.create({
      appointmentId: appt4._id,
      patientId: patient._id,
      slotId: appt1.slotId,
      doctorId: doctorProfile._id,
      currency: "BDT",
      amount: 1400,
      status: "Paid",
      transactionId: `txn-${appt4._id}`,
    });
    await createAppointment({
      patientId: patient._id,
      doctorId: doctorProfile._id,
      doctorName: "Dr. Ayesha Rahman",
      status: "cancelled",
      startAt: "2026-03-05T10:00:00+06:00",
      fee: 800,
    });
    const otherAppt = await createAppointment({
      patientId: patient._id,
      doctorId: otherProfile._id,
      doctorName: "Dr. Imran Hossain",
      status: "confirmed",
      startAt: "2026-04-01T10:00:00+06:00",
      fee: 5000,
    });
    await PaymentModel.create({
      appointmentId: otherAppt._id,
      slotId: otherAppt.slotId,
      patientId: patient._id,
      doctorId: otherProfile._id,
      amount: 5000,
      currency: "BDT",
      status: "Paid",
      transactionId: `txn-${otherAppt._id}`,
    });
    await createAppointment({
      patientId: patient._id,
      doctorId: otherProfile._id,
      doctorName: "Dr. Imran Hossain",
      status: "confirmed",
      startAt: "2026-04-01T10:00:00+06:00",
      fee: 5000,
    });

    const unauthenticated = await request(app).get("/api/analytics/doctor");
    expect(unauthenticated.status).toBe(401);

    const patientAttempt = await request(app)
      .get("/api/analytics/doctor")
      .set("Authorization", await authHeader(patient));
    expect(patientAttempt.status).toBe(403);

    const response = await request(app)
      .get("/api/analytics/doctor")
      .set("Authorization", await authHeader(doctor));
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      totalAppointments: 5,
      appointmentsByStatus: {
        pending: 1,
        confirmed: 1,
        "in-progress": 0,
        completed: 2,
        cancelled: 1,
      },
      totalRevenue: 3600,
      prescriptionRate: 25,
      averageConsultationDuration: 25,
      averageRating: 4.6,
    });
    expect(response.body.data.monthlyTrends).toEqual([
      { month: "2026-01", year: 2026, appointments: 2, revenue: 1000 },
      { month: "2026-02", year: 2026, appointments: 2, revenue: 2600 },
      { month: "2026-03", year: 2026, appointments: 1, revenue: 0 },
    ]);

    const otherResponse = await request(app)
      .get("/api/analytics/doctor")
      .set("Authorization", await authHeader(otherDoctor));
    expect(otherResponse.status).toBe(200);
    expect(otherResponse.body.data).toMatchObject({
      totalAppointments: 2,
      totalRevenue: 5000,
      averageRating: 3.2,
    });

    const pendingResponse = await request(app)
      .get("/api/analytics/doctor")
      .set("Authorization", await authHeader(pendingDoctor));
    expect(pendingResponse.status).toBe(200);
    expect(pendingResponse.body.data).toMatchObject({
      totalAppointments: 0,
      totalRevenue: 0,
      monthlyTrends: [],
    });

    const noProfileDoctor = await createUser("doctor", "Dr. No Profile");
    const noProfileResponse = await request(app)
      .get("/api/analytics/doctor")
      .set("Authorization", await authHeader(noProfileDoctor));
    expect(noProfileResponse.status).toBe(404);
  });
});

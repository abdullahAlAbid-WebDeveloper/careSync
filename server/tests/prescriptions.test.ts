import mongoose from "mongoose";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import app from "../src/app.js";
import { AppointmentModel } from "../src/modules/appointments/appointment.model.js";
import { DepartmentModel } from "../src/modules/departments/department.model.js";
import { DoctorProfileModel } from "../src/modules/doctors/doctor.model.js";
import { PrescriptionModel } from "../src/modules/prescriptions/prescription.model.js";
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

async function createDoctor(
  departmentId: string,
  name: string,
  verificationStatus: "approved" | "pending" = "approved",
) {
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
    verificationStatus,
    rating: 4.8,
  });

  return { user, profile };
}

async function createAppointment(input: {
  patientId: mongoose.Types.ObjectId;
  doctorId: mongoose.Types.ObjectId;
  doctorName: string;
  status: "pending" | "in-progress" | "completed" | "cancelled";
  startAt?: Date;
  symptoms?: string;
}) {
  const startAt = input.startAt ?? new Date();

  return AppointmentModel.create({
    patientId: input.patientId,
    doctorId: input.doctorId,
    slotId: new mongoose.Types.ObjectId(),
    doctorName: input.doctorName,
    clinic: "CareSync Heart Centre",
    startAt,
    endAt: new Date(startAt.getTime() + 30 * 60 * 1000),
    fee: 1200,
    mode: "online",
    status: input.status,
    symptoms: input.symptoms,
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
    AppointmentModel.deleteMany({}),
    PrescriptionModel.deleteMany({}),
  ]);
});

describe("Doctor prescriptions", () => {
  it("lists the doctor's visits and issues an owned prescription once", async () => {
    const department = await DepartmentModel.create({ name: "Cardiology" });
    const { user: doctorA, profile: profileA } = await createDoctor(
      department.id,
      "Dr. Ayesha Rahman",
    );
    const { user: doctorB, profile: profileB } = await createDoctor(
      department.id,
      "Dr. Imran Hossain",
    );
    const { user: pendingDoctor } = await createDoctor(
      department.id,
      "Dr. Pending Prescription",
      "pending",
    );
    const patient = await createUser("patient", "Tanvir Ahmed");

    const activeAppointment = await createAppointment({
      patientId: patient._id,
      doctorId: profileA._id,
      doctorName: "Dr. Ayesha Rahman",
      status: "in-progress",
      symptoms: "Chest tightness after exercise.",
    });
    const pendingAppointment = await createAppointment({
      patientId: patient._id,
      doctorId: profileA._id,
      doctorName: "Dr. Ayesha Rahman",
      status: "pending",
      startAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    const cancelledAppointment = await createAppointment({
      patientId: patient._id,
      doctorId: profileA._id,
      doctorName: "Dr. Ayesha Rahman",
      status: "cancelled",
    });
    const otherDoctorAppointment = await createAppointment({
      patientId: patient._id,
      doctorId: profileB._id,
      doctorName: "Dr. Imran Hossain",
      status: "in-progress",
    });

    const unauthenticated = await request(app).get(
      "/api/doctors/me/prescriptions",
    );
    expect(unauthenticated.status).toBe(401);

    const patientAttempt = await request(app)
      .get("/api/doctors/me/prescriptions")
      .set("Authorization", await authHeader(patient));
    expect(patientAttempt.status).toBe(403);

    const pendingDoctorList = await request(app)
      .get("/api/doctors/me/prescriptions")
      .set("Authorization", await authHeader(pendingDoctor));
    expect(pendingDoctorList.status).toBe(403);

    const list = await request(app)
      .get("/api/doctors/me/prescriptions")
      .set("Authorization", await authHeader(doctorA));
    expect(list.status).toBe(200);
    expect(list.body.data.visits).toHaveLength(2);

    const activeVisit = list.body.data.visits.find(
      (visit: { appointmentId: string }) =>
        visit.appointmentId === activeAppointment.id,
    );
    expect(activeVisit).toMatchObject({
      patientName: "Tanvir Ahmed",
      symptoms: "Chest tightness after exercise.",
      status: "in-progress",
      canPrescribe: true,
      prescription: null,
    });

    const pendingVisit = list.body.data.visits.find(
      (visit: { appointmentId: string }) =>
        visit.appointmentId === pendingAppointment.id,
    );
    expect(pendingVisit).toMatchObject({
      status: "pending",
      canPrescribe: false,
      prescription: null,
    });

    const visitIds = list.body.data.visits.map(
      (visit: { appointmentId: string }) => visit.appointmentId,
    );
    expect(visitIds).not.toContain(cancelledAppointment.id);
    expect(visitIds).not.toContain(otherDoctorAppointment.id);

    const invalidBody = await request(app)
      .post("/api/doctors/me/prescriptions")
      .set("Authorization", await authHeader(doctorA))
      .send({
        appointmentId: activeAppointment.id,
        diagnosis: "Stable angina",
        medicines: [],
      });
    expect(invalidBody.status).toBe(400);

    const otherDoctorAttempt = await request(app)
      .post("/api/doctors/me/prescriptions")
      .set("Authorization", await authHeader(doctorA))
      .send({
        appointmentId: otherDoctorAppointment.id,
        diagnosis: "Stable angina",
        medicines: [
          {
            name: "Tab. Aspirin",
            dose: "75mg",
            frequency: "Once daily",
            duration: "30 days",
          },
        ],
      });
    expect(otherDoctorAttempt.status).toBe(404);

    const notStarted = await request(app)
      .post("/api/doctors/me/prescriptions")
      .set("Authorization", await authHeader(doctorA))
      .send({
        appointmentId: pendingAppointment.id,
        diagnosis: "Stable angina",
        medicines: [
          {
            name: "Tab. Aspirin",
            dose: "75mg",
            frequency: "Once daily",
            duration: "30 days",
          },
        ],
      });
    expect(notStarted.status).toBe(409);

    const created = await request(app)
      .post("/api/doctors/me/prescriptions")
      .set("Authorization", await authHeader(doctorA))
      .send({
        appointmentId: activeAppointment.id,
        diagnosis: "Stable angina, follow-up",
        medicines: [
          {
            name: "Tab. Aspirin",
            dose: "75mg",
            frequency: "Once daily after breakfast",
            duration: "30 days",
          },
        ],
        notes: "Follow up in two weeks.",
      });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      appointmentId: activeAppointment.id,
      diagnosis: "Stable angina, follow-up",
      notes: "Follow up in two weeks.",
      issuedBy: profileA.id,
    });
    expect(created.body.data.medicines).toHaveLength(1);

    const storedPrescription = await PrescriptionModel.findOne({
      appointmentId: activeAppointment.id,
    }).lean();
    expect(storedPrescription?.issuedBy.toString()).toBe(profileA.id);

    const updatedAppointment = await AppointmentModel.findById(
      activeAppointment.id,
    ).lean();
    expect(updatedAppointment?.prescription).toContain(
      "Diagnosis: Stable angina, follow-up",
    );

    const duplicate = await request(app)
      .post("/api/doctors/me/prescriptions")
      .set("Authorization", await authHeader(doctorA))
      .send({
        appointmentId: activeAppointment.id,
        diagnosis: "Stable angina, follow-up",
        medicines: [
          {
            name: "Tab. Aspirin",
            dose: "75mg",
            frequency: "Once daily after breakfast",
            duration: "30 days",
          },
        ],
      });
    expect(duplicate.status).toBe(409);

    const listAfter = await request(app)
      .get("/api/doctors/me/prescriptions")
      .set("Authorization", await authHeader(doctorA));
    expect(listAfter.status).toBe(200);
    const activeAfter = listAfter.body.data.visits.find(
      (visit: { appointmentId: string }) =>
        visit.appointmentId === activeAppointment.id,
    );
    expect(activeAfter.prescription).toMatchObject({
      id: created.body.data.id,
      diagnosis: "Stable angina, follow-up",
      notes: "Follow up in two weeks.",
    });

    const otherDoctorList = await request(app)
      .get("/api/doctors/me/prescriptions")
      .set("Authorization", await authHeader(doctorB));
    expect(otherDoctorList.status).toBe(200);
    expect(otherDoctorList.body.data.visits).toHaveLength(1);
    expect(otherDoctorList.body.data.visits[0].appointmentId).toBe(
      otherDoctorAppointment.id,
    );
    expect(otherDoctorList.body.data.visits[0].prescription).toBeNull();
  });
});

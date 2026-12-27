import mongoose from "mongoose";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import app from "../src/app.js";
import { AppointmentModel } from "../src/modules/appointments/appointment.model.js";
import { DepartmentModel } from "../src/modules/departments/department.model.js";
import { DoctorProfileModel } from "../src/modules/doctors/doctor.model.js";
import { PaymentModel } from "../src/modules/payments/payment.model.js";
import { SlotModel } from "../src/modules/slots/slot.model.js";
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

async function createApprovedDoctor(departmentId: string, name: string) {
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
    bio: "Consultant cardiologist.",
    verificationStatus: "approved",
    rating: 4.8,
  });

  return { user, profile };
}

async function createSlot(
  doctor: { _id: mongoose.Types.ObjectId },
  startAt: string,
  endAt: string,
) {
  const response = await request(app)
    .post("/api/slots")
    .set("Authorization", await authHeader(doctor))
    .send({ startAt, endAt, mode: "online" });

  expect(response.status).toBe(201);
  return response.body.data as { id: string };
}

function installSslMocks() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url.includes("/gwprocess/")) {
        return new Response(
          JSON.stringify({
            status: "SUCCESS",
            sessionkey: "test-session-key",
            GatewayPageURL: "https://sandbox.sslcommerz.com/test-payment",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      if (url.includes("/validationserverAPI.php")) {
        const parsed = new URL(url);
        const valId = parsed.searchParams.get("val_id") ?? "";
        const [tranId, amount] = valId.split("|");

        return new Response(
          JSON.stringify({
            status: "VALID",
            val_id: valId,
            tran_id: tranId,
            amount,
            currency: "BDT",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      throw new Error(`Unexpected fetch URL in test: ${url}`);
    }),
  );
}

beforeAll(async () => {
  ctx = await startTestContext();
  await AppointmentModel.init();
  await PaymentModel.init();
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await ctx.close();
});

beforeEach(async () => {
  installSslMocks();
  await Promise.all([
    UserModel.deleteMany({}),
    DepartmentModel.deleteMany({}),
    DoctorProfileModel.deleteMany({}),
    SlotModel.deleteMany({}),
    AppointmentModel.deleteMany({}),
    PaymentModel.deleteMany({}),
  ]);
});

describe("Appointment booking", () => {
  it("lets a patient book an open slot once and shows it on their dashboard", async () => {
    const department = await DepartmentModel.create({ name: "Cardiology" });
    const { user: doctor, profile: doctorProfile } = await createApprovedDoctor(
      department.id,
      "Dr. Ayesha Rahman",
    );
    const patient = await createUser("patient", "Tanvir Ahmed");
    const otherPatient = await createUser("patient", "Sadia Islam");

    const slot = await createSlot(
      doctor,
      "2030-12-24T18:00:00+06:00",
      "2030-12-24T19:00:00+06:00",
    );

    const unauthorized = await request(app)
      .post("/api/appointments")
      .send({ slotId: slot.id });
    expect(unauthorized.status).toBe(401);

    const doctorAttempt = await request(app)
      .post("/api/appointments")
      .set("Authorization", await authHeader(doctor))
      .send({ slotId: slot.id });
    expect(doctorAttempt.status).toBe(403);

    const booked = await request(app)
      .post("/api/appointments")
      .set("Authorization", await authHeader(patient))
      .send({ slotId: slot.id, symptoms: "Chest tightness after exercise." });

    expect(booked.status).toBe(201);
    expect(booked.body.data).toMatchObject({
      patientId: patient.id,
      slotId: slot.id,
      doctorName: "Dr. Ayesha Rahman",
      clinic: "CareSync Heart Centre",
      fee: 1200,
      mode: "online",
      status: "pending",
      symptoms: "Chest tightness after exercise.",
      startAtDhaka: "2030-12-24 18:00 +06:00",
      appointment: {
        id: booked.body.data.id,
        status: "pending",
      },
      payment: {
        appointmentId: booked.body.data.id,
        amount: 1200,
        currency: "BDT",
        status: "pending",
      },
    });
    expect(booked.body.data.paymentUrl).toMatch(/^https:\/\//);

    const storedSlot = await SlotModel.findById(slot.id).lean();
    expect(storedSlot?.status).toBe("held");
    expect(storedSlot?.holdExpiresAt).toBeInstanceOf(Date);

    const payment = booked.body.data.payment as {
      transactionId: string;
    };
    const callback = await request(app)
      .post("/api/payments/success")
      .type("form")
      .send({
        tran_id: payment.transactionId,
        val_id: `${payment.transactionId}|1200`,
        status: "VALID",
      });
    expect(callback.status).toBe(302);
    expect(callback.headers.location).toContain("/payment/success");

    const confirmedSlot = await SlotModel.findById(slot.id).lean();
    expect(confirmedSlot?.status).toBe("booked");
    const confirmedAppointment = await AppointmentModel.findById(
      booked.body.data.id,
    ).lean();
    expect(confirmedAppointment?.status).toBe("confirmed");
    const paid = await PaymentModel.findOne({
      appointmentId: booked.body.data.id,
    }).lean();
    expect(paid?.status).toBe("Paid");

    const duplicate = await request(app)
      .post("/api/appointments")
      .set("Authorization", await authHeader(otherPatient))
      .send({ slotId: slot.id });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.message).toBe("Slot is no longer available");

    const publicSlots = await request(app).get(
      `/api/doctors/${doctorProfile.id}/slots`,
    );
    expect(publicSlots.status).toBe(200);
    expect(publicSlots.body.data.slots).toHaveLength(0);

    const myAppointments = await request(app)
      .get("/api/appointments/me")
      .set("Authorization", await authHeader(patient));
    expect(myAppointments.status).toBe(200);
    expect(myAppointments.body.data.appointments).toHaveLength(1);
    expect(myAppointments.body.data.appointments[0].id).toBe(
      booked.body.data.id,
    );

    const patientDashboard = await request(app)
      .get("/api/patients/appointments")
      .set("Authorization", await authHeader(patient));
    expect(patientDashboard.status).toBe(200);
    expect(patientDashboard.body.data.appointments).toHaveLength(1);
    expect(patientDashboard.body.data.appointments[0]).toMatchObject({
      id: booked.body.data.id,
      doctorName: "Dr. Ayesha Rahman",
      status: "confirmed",
    });

    const otherAppointments = await request(app)
      .get("/api/appointments/me")
      .set("Authorization", await authHeader(otherPatient));
    expect(otherAppointments.status).toBe(200);
    expect(otherAppointments.body.data.appointments).toHaveLength(0);
  });

  it("allows only one active appointment per patient and doctor", async () => {
    const department = await DepartmentModel.create({ name: "Cardiology" });
    const { user: doctor, profile: doctorProfile } = await createApprovedDoctor(
      department.id,
      "Dr. Ayesha Rahman",
    );
    const { user: otherDoctor, profile: otherDoctorProfile } =
      await createApprovedDoctor(department.id, "Dr. Imran Hossain");
    const patient = await createUser("patient", "Tanvir Ahmed");
    const otherPatient = await createUser("patient", "Sadia Islam");
    const admin = await createUser("admin", "CareSync Admin");

    const firstSlot = await createSlot(
      doctor,
      "2030-12-24T18:00:00+06:00",
      "2030-12-24T19:00:00+06:00",
    );
    const secondSlot = await createSlot(
      doctor,
      "2030-12-25T18:00:00+06:00",
      "2030-12-25T19:00:00+06:00",
    );
    const thirdSlot = await createSlot(
      doctor,
      "2030-12-26T18:00:00+06:00",
      "2030-12-26T19:00:00+06:00",
    );
    const otherDoctorSlot = await createSlot(
      otherDoctor,
      "2030-12-24T18:00:00+06:00",
      "2030-12-24T19:00:00+06:00",
    );

    await AppointmentModel.create({
      patientId: patient._id,
      doctorId: doctorProfile._id,
      slotId: new mongoose.Types.ObjectId(),
      doctorName: "Dr. Ayesha Rahman",
      clinic: "CareSync Heart Centre",
      startAt: new Date("2030-12-20T12:00:00.000Z"),
      endAt: new Date("2030-12-20T12:30:00.000Z"),
      fee: 1200,
      mode: "online",
      status: "completed",
    });

    const firstBooking = await request(app)
      .post("/api/appointments")
      .set("Authorization", await authHeader(patient))
      .send({ slotId: firstSlot.id });
    expect(firstBooking.status).toBe(201);

    const duplicateBooking = await request(app)
      .post("/api/appointments")
      .set("Authorization", await authHeader(patient))
      .send({ slotId: secondSlot.id });
    expect(duplicateBooking.status).toBe(409);
    expect(duplicateBooking.body.message).toBe(
      "You already have an active appointment with this doctor",
    );

    const secondSlotAfterConflict = await SlotModel.findById(
      secondSlot.id,
    ).lean();
    expect(secondSlotAfterConflict?.status).toBe("open");

    const thirdSlotAttempt = await request(app)
      .post("/api/appointments")
      .set("Authorization", await authHeader(patient))
      .send({ slotId: thirdSlot.id });
    expect(thirdSlotAttempt.status).toBe(409);

    const otherPatientBooking = await request(app)
      .post("/api/appointments")
      .set("Authorization", await authHeader(otherPatient))
      .send({ slotId: secondSlot.id });
    expect(otherPatientBooking.status).toBe(201);

    const differentDoctorBooking = await request(app)
      .post("/api/appointments")
      .set("Authorization", await authHeader(patient))
      .send({ slotId: otherDoctorSlot.id });
    expect(differentDoctorBooking.status).toBe(201);
    expect(differentDoctorBooking.body.data.doctorId).toBe(
      otherDoctorProfile.id,
    );

    const cancelled = await request(app)
      .post(`/api/admin/bookings/${firstBooking.body.data.id}/cancel`)
      .set("Authorization", await authHeader(admin));
    expect(cancelled.status).toBe(200);

    const bookingAfterCancel = await request(app)
      .post("/api/appointments")
      .set("Authorization", await authHeader(patient))
      .send({ slotId: thirdSlot.id });
    expect(bookingAfterCancel.status).toBe(201);

    const activeForDoctor = await AppointmentModel.countDocuments({
      patientId: patient._id,
      doctorId: doctorProfile._id,
      status: { $in: ["pending", "confirmed", "in-progress"] },
    });
    expect(activeForDoctor).toBe(1);
  });

  it("prevents simultaneous duplicate bookings for the same patient and doctor", async () => {
    const department = await DepartmentModel.create({ name: "Cardiology" });
    const { user: doctor } = await createApprovedDoctor(
      department.id,
      "Dr. Ayesha Rahman",
    );
    const patient = await createUser("patient", "Tanvir Ahmed");

    const firstSlot = await createSlot(
      doctor,
      "2030-12-24T18:00:00+06:00",
      "2030-12-24T19:00:00+06:00",
    );
    const secondSlot = await createSlot(
      doctor,
      "2030-12-25T18:00:00+06:00",
      "2030-12-25T19:00:00+06:00",
    );
    const authorization = await authHeader(patient);

    const [firstAttempt, secondAttempt] = await Promise.all([
      request(app)
        .post("/api/appointments")
        .set("Authorization", authorization)
        .send({ slotId: firstSlot.id }),
      request(app)
        .post("/api/appointments")
        .set("Authorization", authorization)
        .send({ slotId: secondSlot.id }),
    ]);

    expect([firstAttempt.status, secondAttempt.status].sort()).toEqual([
      201, 409,
    ]);
    const conflict =
      firstAttempt.status === 409 ? firstAttempt : secondAttempt;
    expect(conflict.body.message).toBe(
      "You already have an active appointment with this doctor",
    );

    const appointments = await AppointmentModel.find({
      patientId: patient._id,
    }).lean();
    expect(appointments).toHaveLength(1);

    const slots = await SlotModel.find({
      _id: { $in: [firstSlot.id, secondSlot.id] },
    }).lean();
    expect(slots.filter((slot) => slot.status === "held")).toHaveLength(1);
    expect(slots.filter((slot) => slot.status === "open")).toHaveLength(1);
  });

  it("lets admins list, cancel and refund bookings", async () => {
    const department = await DepartmentModel.create({ name: "Cardiology" });
    const { user: doctor } = await createApprovedDoctor(
      department.id,
      "Dr. Ayesha Rahman",
    );
    const patient = await createUser("patient", "Tanvir Ahmed");
    const secondPatient = await createUser("patient", "Tanvir Ahmed");
    const admin = await createUser("admin", "CareSync Admin");

    const firstSlot = await createSlot(
      doctor,
      "2030-12-24T18:00:00+06:00",
      "2030-12-24T19:00:00+06:00",
    );
    const secondSlot = await createSlot(
      doctor,
      "2030-12-25T18:00:00+06:00",
      "2030-12-25T19:00:00+06:00",
    );

    const firstBooking = await request(app)
      .post("/api/appointments")
      .set("Authorization", await authHeader(patient))
      .send({ slotId: firstSlot.id });
    expect(firstBooking.status).toBe(201);

    const secondBooking = await request(app)
      .post("/api/appointments")
      .set("Authorization", await authHeader(secondPatient))
      .send({ slotId: secondSlot.id });
    expect(secondBooking.status).toBe(201);

    const secondPayment = secondBooking.body.data.payment as {
      id: string;
      transactionId: string;
    };
    const paidCallback = await request(app)
      .post("/api/payments/success")
      .type("form")
      .send({
        tran_id: secondPayment.transactionId,
        val_id: `${secondPayment.transactionId}|1200`,
        status: "VALID",
      });
    expect(paidCallback.status).toBe(302);

    const patientList = await request(app)
      .get("/api/admin/bookings")
      .set("Authorization", await authHeader(patient));
    expect(patientList.status).toBe(403);

    const bookings = await request(app)
      .get("/api/admin/bookings?search=Tanvir")
      .set("Authorization", await authHeader(admin));
    expect(bookings.status).toBe(200);
    expect(bookings.body.data.bookings).toHaveLength(2);
    expect(bookings.body.data.bookings[0]).toMatchObject({
      patientName: "Tanvir Ahmed",
      doctorName: "Dr. Ayesha Rahman",
      fee: 1200,
    });

    const transactions = await request(app)
      .get("/api/admin/transactions")
      .set("Authorization", await authHeader(admin));
    expect(transactions.status).toBe(200);
    expect(transactions.body.data.transactions).toHaveLength(2);
    expect(transactions.body.data.transactions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          patientName: "Tanvir Ahmed",
          amount: 1200,
          status: "pending",
        }),
        expect.objectContaining({
          patientName: "Tanvir Ahmed",
          amount: 1200,
          status: "completed",
          transactionId: secondPayment.transactionId,
        }),
      ]),
    );

    const cancelled = await request(app)
      .post(`/api/admin/bookings/${firstBooking.body.data.id}/cancel`)
      .set("Authorization", await authHeader(admin));
    expect(cancelled.status).toBe(200);

    const refunded = await request(app)
      .post(`/api/admin/transactions/${secondPayment.id}/refund`)
      .set("Authorization", await authHeader(admin));
    expect(refunded.status).toBe(200);

    const [firstAfter, secondAfter] = await Promise.all([
      SlotModel.findById(firstSlot.id).lean(),
      SlotModel.findById(secondSlot.id).lean(),
    ]);
    expect(firstAfter?.status).toBe("open");
    expect(secondAfter?.status).toBe("open");

    const afterTransactions = await request(app)
      .get("/api/admin/transactions")
      .set("Authorization", await authHeader(admin));
    expect(afterTransactions.status).toBe(200);
    expect(
      afterTransactions.body.data.transactions.map(
        (transaction: { id: string; status: string }) => ({
          id: transaction.id,
          status: transaction.status,
        }),
      ),
    ).toEqual(
      expect.arrayContaining([
        { id: firstBooking.body.data.payment.id, status: "cancelled" },
        { id: secondPayment.id, status: "refunded" },
      ]),
    );
  });

  it("lets a doctor view today's queue and update status, attendance and notes", async () => {
    const department = await DepartmentModel.create({ name: "Cardiology" });
    const { user: doctor, profile: doctorProfile } = await createApprovedDoctor(
      department.id,
      "Dr. Ayesha Rahman",
    );
    const { user: otherDoctor } = await createApprovedDoctor(
      department.id,
      "Dr. Imran Hossain",
    );
    const patient = await createUser("patient", "Tanvir Ahmed");

    const now = new Date();
    const appointment = await AppointmentModel.create({
      patientId: patient._id,
      doctorId: doctorProfile._id,
      slotId: new mongoose.Types.ObjectId(),
      doctorName: "Dr. Ayesha Rahman",
      clinic: "CareSync Heart Centre",
      startAt: now,
      endAt: new Date(now.getTime() + 30 * 60 * 1000),
      fee: 1200,
      mode: "online",
      status: "pending",
      symptoms: "Chest tightness after exercise.",
    });

    await AppointmentModel.create({
      patientId: patient._id,
      doctorId: doctorProfile._id,
      slotId: new mongoose.Types.ObjectId(),
      doctorName: "Dr. Ayesha Rahman",
      clinic: "CareSync Heart Centre",
      startAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
      endAt: new Date(now.getTime() - 24 * 60 * 60 * 1000 + 30 * 60 * 1000),
      fee: 1200,
      mode: "online",
      status: "completed",
      symptoms: "Routine follow-up.",
      prescription: "Continue previous medication.",
    });

    const forbidden = await request(app)
      .get("/api/doctors/me/queue")
      .set("Authorization", await authHeader(patient));
    expect(forbidden.status).toBe(403);

    const queue = await request(app)
      .get("/api/doctors/me/queue")
      .set("Authorization", await authHeader(doctor));
    expect(queue.status).toBe(200);
    expect(queue.body.data.queue).toHaveLength(1);
    expect(queue.body.data.queue[0]).toMatchObject({
      id: appointment.id,
      patientName: "Tanvir Ahmed",
      symptoms: "Chest tightness after exercise.",
      status: "pending",
      attendance: "pending",
    });
    expect(queue.body.data.queue[0].history).toHaveLength(1);
    expect(queue.body.data.queue[0].history[0]).toMatchObject({
      status: "completed",
      symptoms: "Routine follow-up.",
      prescription: "Continue previous medication.",
    });

    const skipped = await request(app)
      .patch(`/api/doctors/me/queue/${appointment.id}`)
      .set("Authorization", await authHeader(doctor))
      .send({ status: "completed" });
    expect(skipped.status).toBe(409);

    const started = await request(app)
      .patch(`/api/doctors/me/queue/${appointment.id}`)
      .set("Authorization", await authHeader(doctor))
      .send({ status: "in-progress" });
    expect(started.status).toBe(200);
    expect(started.body.data).toMatchObject({
      status: "in-progress",
      attendance: "present",
    });

    const notes = await request(app)
      .patch(`/api/doctors/me/queue/${appointment.id}`)
      .set("Authorization", await authHeader(doctor))
      .send({
        prescription: "Tab. Aspirin 75mg once daily after breakfast.",
        consultationNotes: "ECG normal. Review in two weeks.",
      });
    expect(notes.status).toBe(200);
    expect(notes.body.data).toMatchObject({
      prescription: "Tab. Aspirin 75mg once daily after breakfast.",
      consultationNotes: "ECG normal. Review in two weeks.",
    });

    const completed = await request(app)
      .patch(`/api/doctors/me/queue/${appointment.id}`)
      .set("Authorization", await authHeader(doctor))
      .send({ status: "completed" });
    expect(completed.status).toBe(200);
    expect(completed.body.data.status).toBe("completed");

    const notOwner = await request(app)
      .patch(`/api/doctors/me/queue/${appointment.id}`)
      .set("Authorization", await authHeader(otherDoctor))
      .send({ attendance: "absent" });
    expect(notOwner.status).toBe(404);

    const pendingDoctor = await createUser("doctor", "Dr. Pending Queue");
    await DoctorProfileModel.create({
      userId: pendingDoctor._id,
      departmentId: department._id,
      specialty: "Cardiology",
      clinic: "CareSync Heart Centre",
      location: "Dhanmondi, Dhaka",
      fee: 1000,
      registrationNumber: `BMDC-${new mongoose.Types.ObjectId().toString()}`,
      licenseDocument: "https://docs.caresync.test/licenses/pending.pdf",
      experience: 4,
      verificationStatus: "pending",
      rating: 0,
    });

    const pendingQueue = await request(app)
      .get("/api/doctors/me/queue")
      .set("Authorization", await authHeader(pendingDoctor));
    expect(pendingQueue.status).toBe(403);
  });

  it("rejects invalid slot ids and doctor detail requests for pending doctors", async () => {
    const patient = await createUser("patient", "Tanvir Ahmed");
    const department = await DepartmentModel.create({ name: "Neurology" });

    const invalid = await request(app)
      .post("/api/appointments")
      .set("Authorization", await authHeader(patient))
      .send({ slotId: "not-an-object-id" });
    expect(invalid.status).toBe(400);

    const pendingDoctor = await createUser("doctor", "Dr. Pending Profile");
    const profile = await DoctorProfileModel.create({
      userId: pendingDoctor._id,
      departmentId: department._id,
      specialty: "Neurology",
      clinic: "CareSync Neuro Centre",
      location: "Gulshan, Dhaka",
      fee: 1000,
      registrationNumber: `BMDC-${new mongoose.Types.ObjectId().toString()}`,
      licenseDocument: "https://docs.caresync.test/licenses/pending.pdf",
      experience: 4,
      verificationStatus: "pending",
      rating: 0,
    });

    const hiddenDoctor = await request(app).get(`/api/doctors/${profile.id}`);
    expect(hiddenDoctor.status).toBe(404);

    const hiddenSlots = await request(app).get(
      `/api/doctors/${profile.id}/slots`,
    );
    expect(hiddenSlots.status).toBe(404);

    const unknownSlot = await request(app)
      .post("/api/appointments")
      .set("Authorization", await authHeader(patient))
      .send({ slotId: new mongoose.Types.ObjectId().toString() });
    expect(unknownSlot.status).toBe(404);
  });
});

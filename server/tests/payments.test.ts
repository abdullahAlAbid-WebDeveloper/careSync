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

interface SslMockOptions {
  validationStatus?: string;
  validationAmountOverride?: number;
  validationCurrency?: string;
  validationTranId?: string;
}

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

async function createBookingFixture() {
  const department = await DepartmentModel.create({ name: "Cardiology" });
  const { user: doctor, profile: doctorProfile } = await createApprovedDoctor(
    department.id,
    "Dr. Ayesha Rahman",
  );
  const patient = await createUser("patient", "Tanvir Ahmed");
  const patientAuthorization = await authHeader(patient);
  const slot = await createSlot(
    doctor,
    "2030-12-24T18:00:00+06:00",
    "2030-12-24T19:00:00+06:00",
  );

  const booking = await request(app)
    .post("/api/appointments")
    .set("Authorization", patientAuthorization)
    .send({ slotId: slot.id });

  expect(booking.status).toBe(201);

  return {
    doctor,
    doctorProfile,
    patient,
    patientAuthorization,
    slot,
    booking: booking.body.data as {
      id: string;
      payment: {
        id: string;
        transactionId: string;
        amount: number;
      };
    },
  };
}

function installSslMocks(options: SslMockOptions = {}) {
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
            status: options.validationStatus ?? "VALID",
            val_id: valId,
            tran_id: options.validationTranId ?? tranId,
            amount: options.validationAmountOverride ?? amount,
            currency: options.validationCurrency ?? "BDT",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      throw new Error(`Unexpected fetch URL in test: ${url}`);
    }),
  );
}

function postSuccess(
  transactionId: string,
  amount = 1200,
  extra: Record<string, string> = {},
) {
  return request(app)
    .post("/api/payments/success")
    .type("form")
    .send({
      tran_id: transactionId,
      val_id: `${transactionId}|${amount}`,
      status: "VALID",
      ...extra,
    });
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

describe("Payment initiation and ownership", () => {
  it("requires a patient and ignores client-supplied identity and price", async () => {
    const {
      patient,
      slot,
      booking: existingBooking,
    } = await createBookingFixture();
    const otherPatient = await createUser("patient", "Sadia Islam");
    const doctor = await createUser("doctor", "Dr. Imran Hossain");

    const unauthenticated = await request(app)
      .post("/api/payments/initiate")
      .send({ slotId: slot.id });
    expect(unauthenticated.status).toBe(401);

    const doctorAttempt = await request(app)
      .post("/api/payments/initiate")
      .set("Authorization", await authHeader(doctor))
      .send({ slotId: slot.id });
    expect(doctorAttempt.status).toBe(403);

    const invalidBody = await request(app)
      .post("/api/payments/initiate")
      .set("Authorization", await authHeader(otherPatient))
      .send({ slotId: "not-an-object-id" });
    expect(invalidBody.status).toBe(400);

    // Existing booking already holds the only slot; create another slot and
    // send tampered fields that must be ignored by the server.
    const department = await DepartmentModel.findOne({ name: "Cardiology" });
    expect(department).not.toBeNull();
    const { user: anotherDoctor } = await createApprovedDoctor(
      department!.id,
      "Dr. Nusrat Jahan",
    );
    const secondSlot = await createSlot(
      anotherDoctor,
      "2030-12-25T18:00:00+06:00",
      "2030-12-25T19:00:00+06:00",
    );

    const tampered = await request(app)
      .post("/api/payments/initiate")
      .set("Authorization", await authHeader(otherPatient))
      .send({
        slotId: secondSlot.id,
        amount: 1,
        patientId: patient.id,
        doctorId: new mongoose.Types.ObjectId().toString(),
        status: "Paid",
      });

    expect(tampered.status).toBe(201);
    expect(tampered.body.data.patientId).toBe(otherPatient.id);
    expect(tampered.body.data.fee).toBe(1200);
    expect(tampered.body.data.payment).toMatchObject({
      amount: 1200,
      status: "pending",
      patientId: otherPatient.id,
    });
    expect(tampered.body.data.payment.transactionId).toBeTruthy();
    expect(tampered.body.data.payment.transactionId).not.toBe(
      existingBooking.payment.transactionId,
    );
  });

  it("enforces ownership on status, cancellation and receipts", async () => {
    const {
      doctor,
      patient,
      slot,
      booking,
    } = await createBookingFixture();
    const otherPatient = await createUser("patient", "Sadia Islam");
    const admin = await createUser("admin", "CareSync Admin");
    const paymentId = booking.payment.id;

    const otherStatus = await request(app)
      .get(`/api/payments/status/${paymentId}`)
      .set("Authorization", await authHeader(otherPatient));
    expect(otherStatus.status).toBe(404);

    const doctorStatus = await request(app)
      .get(`/api/payments/status/${paymentId}`)
      .set("Authorization", await authHeader(doctor));
    expect(doctorStatus.status).toBe(404);

    const ownerStatus = await request(app)
      .get(`/api/payments/status/${paymentId}`)
      .set("Authorization", await authHeader(patient));
    expect(ownerStatus.status).toBe(200);
    expect(ownerStatus.body.data.payment.status).toBe("pending");
    expect(ownerStatus.body.data.holdExpiresAt).toBeTruthy();

    const adminStatus = await request(app)
      .get(`/api/payments/status/${paymentId}`)
      .set("Authorization", await authHeader(admin));
    expect(adminStatus.status).toBe(200);

    const otherCancel = await request(app)
      .post(`/api/patients/appointments/${booking.id}/cancel`)
      .set("Authorization", await authHeader(otherPatient));
    expect(otherCancel.status).toBe(404);

    const pendingReceipt = await request(app)
      .get(`/api/patients/payments/${paymentId}/receipt`)
      .set("Authorization", await authHeader(patient));
    expect(pendingReceipt.status).toBe(409);

    const callback = await postSuccess(booking.payment.transactionId);
    expect(callback.status).toBe(302);
    expect(callback.headers.location).toContain("/payment/success");

    const otherReceipt = await request(app)
      .get(`/api/patients/payments/${paymentId}/receipt`)
      .set("Authorization", await authHeader(otherPatient));
    expect(otherReceipt.status).toBe(404);

    const receipt = await request(app)
      .get(`/api/patients/payments/${paymentId}/receipt`)
      .set("Authorization", await authHeader(patient));
    expect(receipt.status).toBe(200);
    expect(receipt.body.data).toMatchObject({
      paymentId,
      patient: { name: "Tanvir Ahmed" },
      doctorName: "Dr. Ayesha Rahman",
      amount: 1200,
      currency: "BDT",
      status: "Paid",
    });

    const payments = await request(app)
      .get("/api/patients/payments")
      .set("Authorization", await authHeader(patient));
    expect(payments.status).toBe(200);
    expect(payments.body.data.payments).toHaveLength(1);
    expect(payments.body.data.payments[0]).toMatchObject({
      id: paymentId,
      status: "paid",
      amount: 1200,
      receiptUrl: `/api/patients/payments/${paymentId}/receipt`,
    });

    const paidCancel = await request(app)
      .post(`/api/patients/appointments/${booking.id}/cancel`)
      .set("Authorization", await authHeader(patient));
    expect(paidCancel.status).toBe(409);

    const storedSlot = await SlotModel.findById(slot.id).lean();
    expect(storedSlot?.status).toBe("booked");
  });
});

describe("SSLCommerz callbacks", () => {
  it("validates transaction details and handles repeated callbacks idempotently", async () => {
    const { slot, booking } = await createBookingFixture();
    const transactionId = booking.payment.transactionId;

    installSslMocks({ validationAmountOverride: 999 });
    const mismatch = await postSuccess(transactionId);
    expect(mismatch.status).toBe(302);
    expect(mismatch.headers.location).toContain("/payment/fail");
    expect(mismatch.headers.location).toContain("reason=validation-mismatch");

    const pendingAppointment = await AppointmentModel.findById(booking.id).lean();
    expect(pendingAppointment?.status).toBe("pending");
    const unpaidPayment = await PaymentModel.findById(booking.payment.id).lean();
    expect(unpaidPayment?.status).toBe("Unpaid");

    installSslMocks();
    const missingValId = await request(app)
      .post("/api/payments/success")
      .type("form")
      .send({ tran_id: transactionId, status: "VALID" });
    expect(missingValId.status).toBe(302);
    expect(missingValId.headers.location).toContain("reason=missing-validation-id");

    installSslMocks({ validationStatus: "INVALID" });
    const invalid = await postSuccess(transactionId);
    expect(invalid.status).toBe(302);
    expect(invalid.headers.location).toContain("/payment/fail");
    expect(
      (await PaymentModel.findById(booking.payment.id).lean())?.status,
    ).toBe("Unpaid");

    installSslMocks();
    const success = await postSuccess(transactionId);
    expect(success.status).toBe(302);
    expect(success.headers.location).toContain("/payment/success");

    const replay = await postSuccess(transactionId);
    expect(replay.status).toBe(302);
    expect(replay.headers.location).toContain("/payment/success");

    const ipn = await request(app)
      .post("/api/payments/ipn")
      .type("form")
      .send({
        tran_id: transactionId,
        val_id: `${transactionId}|1200`,
        status: "VALID",
      });
    expect(ipn.status).toBe(200);
    expect(ipn.body).toMatchObject({
      success: true,
      data: { kind: "paid", paymentId: booking.payment.id },
    });

    const lateFail = await request(app)
      .post("/api/payments/fail")
      .type("form")
      .send({ tran_id: transactionId, status: "FAILED" });
    expect(lateFail.status).toBe(302);
    expect(lateFail.headers.location).toContain("/payment/success");

    const lateCancel = await request(app)
      .post("/api/payments/cancel")
      .type("form")
      .send({ tran_id: transactionId, status: "CANCELLED" });
    expect(lateCancel.status).toBe(302);
    expect(lateCancel.headers.location).toContain("/payment/success");

    const [appointment, storedSlot, payments] = await Promise.all([
      AppointmentModel.findById(booking.id).lean(),
      SlotModel.findById(slot.id).lean(),
      PaymentModel.find({ appointmentId: booking.id }).lean(),
    ]);
    expect(appointment?.status).toBe("confirmed");
    expect(storedSlot?.status).toBe("booked");
    expect(storedSlot?.holdExpiresAt).toBeNull();
    expect(payments).toHaveLength(1);
    expect(payments[0]?.status).toBe("Paid");
  });

  it("handles simultaneous success callbacks without double confirmation", async () => {
    const { slot, booking } = await createBookingFixture();
    const transactionId = booking.payment.transactionId;

    const [first, second] = await Promise.all([
      postSuccess(transactionId),
      postSuccess(transactionId),
    ]);

    expect(first.status).toBe(302);
    expect(second.status).toBe(302);
    expect(first.headers.location).toContain("/payment/success");
    expect(second.headers.location).toContain("/payment/success");

    const [appointment, payment, payments, storedSlot] = await Promise.all([
      AppointmentModel.findById(booking.id).lean(),
      PaymentModel.findById(booking.payment.id).lean(),
      PaymentModel.find({ appointmentId: booking.id }).lean(),
      SlotModel.findById(slot.id).lean(),
    ]);

    expect(appointment?.status).toBe("confirmed");
    expect(payment?.status).toBe("Paid");
    expect(payment?.paidAt).toBeInstanceOf(Date);
    expect(payments).toHaveLength(1);
    expect(storedSlot?.status).toBe("booked");
  });

  it("releases the slot on fail and cancel callbacks and rejects later success", async () => {
    const first = await createBookingFixture();
    const failed = await request(app)
      .post("/api/payments/fail")
      .type("form")
      .send({
        tran_id: first.booking.payment.transactionId,
        status: "FAILED",
      });
    expect(failed.status).toBe(302);
    expect(failed.headers.location).toContain("/payment/fail");

    const [failedAppointment, failedPayment, failedSlot] = await Promise.all([
      AppointmentModel.findById(first.booking.id).lean(),
      PaymentModel.findById(first.booking.payment.id).lean(),
      SlotModel.findById(first.slot.id).lean(),
    ]);
    expect(failedAppointment?.status).toBe("cancelled");
    expect(failedPayment?.status).toBe("Failed");
    expect(failedSlot?.status).toBe("open");

    const lateSuccess = await postSuccess(first.booking.payment.transactionId);
    expect(lateSuccess.status).toBe(302);
    expect(lateSuccess.headers.location).toContain("/payment/fail");

    const secondPatient = await createUser("patient", "Sadia Islam");
    const secondBooking = await request(app)
      .post("/api/appointments")
      .set("Authorization", await authHeader(secondPatient))
      .send({ slotId: first.slot.id });
    expect(secondBooking.status).toBe(201);

    const secondPayment = secondBooking.body.data.payment as {
      id: string;
      transactionId: string;
    };
    const cancelled = await request(app)
      .post("/api/payments/cancel")
      .type("form")
      .send({
        tran_id: secondPayment.transactionId,
        status: "CANCELLED",
      });
    expect(cancelled.status).toBe(302);
    expect(cancelled.headers.location).toContain("/payment/cancel");

    const [cancelAppointment, cancelPayment, cancelSlot] = await Promise.all([
      AppointmentModel.findById(secondBooking.body.data.id).lean(),
      PaymentModel.findById(secondPayment.id).lean(),
      SlotModel.findById(first.slot.id).lean(),
    ]);
    expect(cancelAppointment?.status).toBe("cancelled");
    expect(cancelPayment?.status).toBe("Cancelled");
    expect(cancelSlot?.status).toBe("open");
  });

  it("releases expired holds and prevents late confirmation", async () => {
    const { doctorProfile, slot, booking } = await createBookingFixture();

    await SlotModel.updateOne(
      { _id: slot.id },
      { $set: { holdExpiresAt: new Date(Date.now() - 60_000) } },
    );

    const publicSlots = await request(app).get(
      `/api/doctors/${doctorProfile.id}/slots`,
    );
    expect(publicSlots.status).toBe(200);

    const [expiredSlot, expiredAppointment, expiredPayment] = await Promise.all([
      SlotModel.findById(slot.id).lean(),
      AppointmentModel.findById(booking.id).lean(),
      PaymentModel.findById(booking.payment.id).lean(),
    ]);
    expect(expiredSlot?.status).toBe("open");
    expect(expiredSlot?.holdExpiresAt).toBeNull();
    expect(expiredAppointment?.status).toBe("cancelled");
    expect(expiredPayment?.status).toBe("Failed");

    const lateSuccess = await postSuccess(booking.payment.transactionId);
    expect(lateSuccess.status).toBe(302);
    expect(lateSuccess.headers.location).toContain("/payment/fail");

    const afterLateSuccess = await AppointmentModel.findById(booking.id).lean();
    expect(afterLateSuccess?.status).toBe("cancelled");
  });

  it("lets patients cancel a pending appointment and release the slot", async () => {
    const { patient, patientAuthorization, slot, booking } =
      await createBookingFixture();

    const cancel = await request(app)
      .post(`/api/patients/appointments/${booking.id}/cancel`)
      .set("Authorization", patientAuthorization);
    expect(cancel.status).toBe(200);
    expect(cancel.body.data).toMatchObject({
      id: booking.id,
      status: "cancelled",
    });

    const [appointment, payment, storedSlot] = await Promise.all([
      AppointmentModel.findById(booking.id).lean(),
      PaymentModel.findById(booking.payment.id).lean(),
      SlotModel.findById(slot.id).lean(),
    ]);
    expect(appointment?.status).toBe("cancelled");
    expect(payment?.status).toBe("Cancelled");
    expect(storedSlot?.status).toBe("open");

    const secondCancel = await request(app)
      .post(`/api/patients/appointments/${booking.id}/cancel`)
      .set("Authorization", await authHeader(patient));
    expect(secondCancel.status).toBe(409);
  });
});

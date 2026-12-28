import { Types, type PipelineStage } from "mongoose";
import { AppError } from "../../utils/AppError.js";
import { formatDhakaDateTime } from "../../utils/datetime.js";
import {
  releaseExpiredHolds,
  releaseHeldSlot,
} from "../appointments/appointment.lifecycle.js";
import {
  AppointmentModel,
  type AppointmentDocument,
  type AppointmentStatus,
} from "../appointments/appointment.model.js";
import { DepartmentModel } from "../departments/department.model.js";
import {
  DoctorProfileModel,
  type DoctorProfileDocument,
} from "../doctors/doctor.model.js";
import {
  PaymentModel,
  type PaymentDocument,
  type PaymentStatus,
} from "../payments/payment.model.js";
import {
  PrescriptionModel,
  type PrescriptionDocument,
} from "../prescriptions/prescription.model.js";
import { ReviewModel, type ReviewDocument } from "../reviews/review.model.js";
import { UserModel, type UserDocument } from "../users/user.model.js";
import type {
  PatientProfileUpdateInput,
  SaveDoctorInput,
} from "./patient.validation.js";
import {
  SavedDoctorModel,
  type SavedDoctorDocument,
} from "./saved-doctor.model.js";

type DoctorProfileRecord = DoctorProfileDocument & { _id: Types.ObjectId };
type UserRecord = UserDocument & { _id: Types.ObjectId };
type SavedDoctorRecord = SavedDoctorDocument & { _id: Types.ObjectId };
type PaymentRecord = PaymentDocument & { _id: Types.ObjectId };
type PrescriptionRecord = PrescriptionDocument & { _id: Types.ObjectId };
type ReviewRecord = ReviewDocument & { _id: Types.ObjectId };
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

export interface PatientAppointmentReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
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
    review: PatientAppointmentReview | null;
  }>;
  pagination: Pagination;
}

export interface PatientMedicineDto {
  name: string;
  dose: string;
  frequency: string;
  duration: string;
}

export interface PatientPrescriptionDto {
  id: string;
  diagnosis: string;
  medicines: PatientMedicineDto[];
  notes: string | null;
  issuedAt: string;
}

export interface PatientClinicalRecord {
  appointmentId: string;
  doctorId: string;
  doctorName: string;
  clinic: string;
  startAt: string;
  startAtDhaka: string;
  endAt: string;
  endAtDhaka: string;
  mode: "online" | "in-person";
  status: AppointmentStatus;
  attendance: "pending" | "present" | "absent";
  fee: number;
  symptoms: string | null;
  consultationNotes: string | null;
  prescription: PatientPrescriptionDto | null;
}

export interface PatientClinicalRecords {
  records: PatientClinicalRecord[];
  pagination: Pagination;
}

export type PatientPaymentStatus =
  | "paid"
  | "pending"
  | "failed"
  | "cancelled"
  | "refunded";

export interface PatientPaymentDto {
  id: string;
  appointmentId: string;
  transactionId: string;
  amount: number;
  currency: string;
  status: PatientPaymentStatus;
  createdAt: string;
  paidAt: string | null;
  receiptUrl: string | null;
}

export interface PatientPayments {
  payments: PatientPaymentDto[];
  pagination: Pagination;
}

export interface PatientPaymentReceipt {
  receiptNumber: string;
  paymentId: string;
  transactionId: string;
  appointmentId: string;
  paidAt: string;
  patient: { name: string; email: string };
  doctorName: string;
  clinic: string;
  appointmentDate: string;
  amount: number;
  currency: string;
  status: "Paid";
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
  image: string;
  phone: string;
  bio: string;
}

export type ProfileUpdateInput = PatientProfileUpdateInput;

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
  image?: string;
  phone?: string;
  bio?: string;
}): UserProfile {
  return {
    name: profile.name,
    email: profile.email,
    image: profile.image ?? "",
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
  await releaseExpiredHolds();

  const [appointments, total] = await Promise.all([
    AppointmentModel.find({ patientId: userId })
      .sort({ startAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AppointmentModel.countDocuments({ patientId: userId }),
  ]);

  const appointmentIds = appointments.map((appointment) => appointment._id);
  const reviews =
    appointmentIds.length > 0
      ? await ReviewModel.find({
          appointmentId: { $in: appointmentIds },
          patientId: new Types.ObjectId(userId),
        }).lean<ReviewRecord[]>()
      : [];
  const reviewByAppointment = new Map(
    reviews.map((review) => [
      review.appointmentId.toString(),
      {
        id: review._id.toString(),
        rating: review.rating,
        comment: review.comment ?? null,
        createdAt:
          review.createdAt?.toISOString() ?? new Date().toISOString(),
      },
    ]),
  );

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
      review: reviewByAppointment.get(appointment._id.toString()) ?? null,
    })),
    pagination: buildPagination(total, skip, limit),
  };
}

function serializePatientPrescription(
  prescription: PrescriptionRecord,
): PatientPrescriptionDto {
  return {
    id: prescription._id.toString(),
    diagnosis: prescription.diagnosis,
    medicines: prescription.medicines.map((medicine) => ({
      name: medicine.name,
      dose: medicine.dose,
      frequency: medicine.frequency,
      duration: medicine.duration,
    })),
    notes: prescription.notes ?? null,
    issuedAt: prescription.issuedAt.toISOString(),
  };
}

function serializeClinicalRecord(
  appointment: {
    _id: Types.ObjectId;
    doctorId: Types.ObjectId;
    doctorName: string;
    clinic: string;
    startAt: Date;
    endAt: Date;
    mode: "online" | "in-person";
    status: AppointmentStatus;
    attendance?: "pending" | "present" | "absent";
    fee: number;
    symptoms?: string;
    consultationNotes?: string;
  },
  prescription: PrescriptionRecord | null,
): PatientClinicalRecord {
  return {
    appointmentId: appointment._id.toString(),
    doctorId: appointment.doctorId.toString(),
    doctorName: appointment.doctorName,
    clinic: appointment.clinic,
    startAt: appointment.startAt.toISOString(),
    startAtDhaka: formatDhakaDateTime(appointment.startAt),
    endAt: appointment.endAt.toISOString(),
    endAtDhaka: formatDhakaDateTime(appointment.endAt),
    mode: appointment.mode,
    status: appointment.status,
    attendance: appointment.attendance ?? "pending",
    fee: appointment.fee,
    symptoms: appointment.symptoms ?? null,
    consultationNotes: appointment.consultationNotes ?? null,
    prescription: prescription
      ? serializePatientPrescription(prescription)
      : null,
  };
}

export async function getPatientClinicalRecords(
  userId: string,
  query?: { skip?: number; limit?: number },
): Promise<PatientClinicalRecords> {
  const skip = query?.skip ?? 0;
  const limit = query?.limit ?? 10;

  await requirePatient(userId);

  const filter: {
    patientId: Types.ObjectId;
    status: { $in: AppointmentStatus[] };
  } = {
    patientId: new Types.ObjectId(userId),
    status: { $in: ["in-progress", "completed"] },
  };

  const [appointments, total] = await Promise.all([
    AppointmentModel.find(filter)
      .sort({ startAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AppointmentModel.countDocuments(filter),
  ]);

  const appointmentIds = appointments.map((appointment) => appointment._id);
  const prescriptions =
    appointmentIds.length > 0
      ? await PrescriptionModel.find({
          appointmentId: { $in: appointmentIds },
        }).lean<PrescriptionRecord[]>()
      : [];
  const prescriptionByAppointment = new Map(
    prescriptions.map((prescription) => [
      prescription.appointmentId.toString(),
      prescription,
    ]),
  );

  return {
    records: appointments.map((appointment) =>
      serializeClinicalRecord(
        appointment,
        prescriptionByAppointment.get(appointment._id.toString()) ?? null,
      ),
    ),
    pagination: buildPagination(total, skip, limit),
  };
}

export async function getPatientClinicalRecord(
  userId: string,
  appointmentId: string,
): Promise<PatientClinicalRecord> {
  await requirePatient(userId);

  const appointment = await AppointmentModel.findOne({
    _id: appointmentId,
    patientId: new Types.ObjectId(userId),
  }).lean();

  if (!appointment) {
    throw new AppError("Appointment not found", 404);
  }

  const prescription = await PrescriptionModel.findOne({
    appointmentId: appointment._id,
  }).lean<PrescriptionRecord | null>();

  return serializeClinicalRecord(appointment, prescription);
}

function toPatientPaymentStatus(status: PaymentStatus): PatientPaymentStatus {
  switch (status) {
    case "Paid":
      return "paid";
    case "Unpaid":
      return "pending";
    case "Failed":
      return "failed";
    case "Cancelled":
      return "cancelled";
    case "Refunded":
      return "refunded";
  }
}

export async function getPatientPayments(
  userId: string,
  query?: { skip?: number; limit?: number },
): Promise<PatientPayments> {
  const skip = query?.skip ?? 0;
  const limit = query?.limit ?? 10;

  await requirePatient(userId);
  await releaseExpiredHolds();

  const [payments, total] = await Promise.all([
    PaymentModel.find({ patientId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean<PaymentRecord[]>(),
    PaymentModel.countDocuments({ patientId: new Types.ObjectId(userId) }),
  ]);

  return {
    payments: payments.map((payment) => {
      const status = toPatientPaymentStatus(payment.status);
      return {
        id: payment._id.toString(),
        appointmentId: payment.appointmentId.toString(),
        transactionId: payment.transactionId,
        amount: payment.amount,
        currency: payment.currency,
        status,
        createdAt:
          payment.createdAt?.toISOString() ?? new Date().toISOString(),
        paidAt: payment.paidAt ? payment.paidAt.toISOString() : null,
        receiptUrl:
          status === "paid"
            ? `/api/patients/payments/${payment._id.toString()}/receipt`
            : null,
      };
    }),
    pagination: buildPagination(total, skip, limit),
  };
}

export async function cancelPatientPendingAppointment(
  userId: string,
  appointmentId: string,
): Promise<{ id: string; status: "cancelled" }> {
  await requirePatient(userId);
  await releaseExpiredHolds();

  const patientObjectId = new Types.ObjectId(userId);
  const existing = await AppointmentModel.findOne({
    _id: appointmentId,
    patientId: patientObjectId,
  })
    .select("status slotId")
    .lean();

  if (!existing) {
    throw new AppError("Appointment not found", 404);
  }

  if (existing.status !== "pending") {
    throw new AppError("Only pending appointments can be cancelled", 409);
  }

  // Claim the unpaid payment first so a concurrent success callback cannot
  // also confirm this appointment.
  const claimedPayment = await PaymentModel.findOneAndUpdate(
    { appointmentId: existing._id, status: "Unpaid" },
    { $set: { status: "Cancelled" } },
    { returnDocument: "after" },
  );

  if (!claimedPayment) {
    const hasPayment = await PaymentModel.exists({
      appointmentId: existing._id,
    });
    if (hasPayment) {
      throw new AppError("Only pending appointments can be cancelled", 409);
    }
  }

  const cancelled = await AppointmentModel.findOneAndUpdate(
    {
      _id: existing._id,
      patientId: patientObjectId,
      status: "pending",
    },
    { $set: { status: "cancelled" } },
    { returnDocument: "after" },
  );

  if (!cancelled) {
    if (claimedPayment) {
      await PaymentModel.updateOne(
        { _id: claimedPayment._id, status: "Cancelled" },
        { $set: { status: "Unpaid" } },
      );
    }
    throw new AppError("Only pending appointments can be cancelled", 409);
  }

  await releaseHeldSlot(existing.slotId);

  return { id: existing._id.toString(), status: "cancelled" };
}

export async function cancelPatientPayment(
  userId: string,
  paymentId: string,
): Promise<{ id: string; status: "cancelled"; appointmentId: string }> {
  await requirePatient(userId);
  await releaseExpiredHolds();

  const patientObjectId = new Types.ObjectId(userId);
  const payment = await PaymentModel.findOne({
    _id: paymentId,
    patientId: patientObjectId,
  }).lean<PaymentRecord | null>();

  if (!payment) {
    throw new AppError("Payment record not found", 404);
  }

  if (payment.status !== "Unpaid") {
    throw new AppError("Only unpaid payments can be cancelled", 400);
  }

  // Cancel the payment and associated appointment atomically
  const [cancelledPayment, cancelledAppointment] = await Promise.all([
    PaymentModel.findOneAndUpdate(
      { _id: payment._id, status: "Unpaid" },
      { $set: { status: "Cancelled" } },
      { returnDocument: "after" },
    ).lean<PaymentRecord | null>(),

    AppointmentModel.findOneAndUpdate(
      { _id: payment.appointmentId, status: "pending" },
      { $set: { status: "cancelled" } },
      { returnDocument: "after" },
    ).lean<(AppointmentDocument & { _id: Types.ObjectId }) | null>(),
  ]);

  if (!cancelledAppointment) {
    // Attempt to restore payment state if appointment not found/cancelled
    if (cancelledPayment) {
      await PaymentModel.updateOne(
        { _id: cancelledPayment._id, status: "Cancelled" },
        { $set: { status: "Unpaid" } },
      );
    }
    throw new AppError("Appointment not found or already cancelled", 404);
  }

  if (!cancelledPayment) {
    await AppointmentModel.updateOne(
      { _id: cancelledAppointment._id, status: "cancelled" },
      { $set: { status: "pending" } },
    );
    throw new AppError("Payment record not found", 404);
  }

  await releaseHeldSlot(cancelledPayment.slotId);

  return {
    id: cancelledPayment._id.toString(),
    status: "cancelled",
    appointmentId: cancelledAppointment._id.toString(),
  };
}

export async function getPatientPaymentReceipt(
  userId: string,
  paymentId: string,
): Promise<PatientPaymentReceipt> {
  const profile = await requirePatient(userId);

  const payment = await PaymentModel.findOne({
    _id: paymentId,
    patientId: new Types.ObjectId(userId),
  }).lean<PaymentRecord | null>();

  if (!payment) {
    throw new AppError("Payment record not found", 404);
  }

  if (payment.status !== "Paid") {
    throw new AppError("Receipts are available only for paid payments", 409);
  }

  const appointment = await AppointmentModel.findById(payment.appointmentId)
    .select("doctorName clinic startAt")
    .lean();

  const paidAt = payment.paidAt ?? payment.createdAt ?? new Date();

  return {
    receiptNumber: `CSR-${payment._id.toString().slice(-8).toUpperCase()}`,
    paymentId: payment._id.toString(),
    transactionId: payment.transactionId,
    appointmentId: payment.appointmentId.toString(),
    paidAt: paidAt.toISOString(),
    patient: { name: profile.name, email: profile.email },
    doctorName: appointment?.doctorName ?? "CareSync Doctor",
    clinic: appointment?.clinic ?? "CareSync",
    appointmentDate: appointment
      ? formatDhakaDateTime(appointment.startAt)
      : formatDhakaDateTime(paidAt),
    amount: payment.amount,
    currency: payment.currency,
    status: "Paid",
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
): Promise<UserProfile> {
  const profile = await UserModel.findById(userId).lean();

  if (!profile) {
    throw new AppError("User not found", 404);
  }

  if (profile.role !== "patient") {
    throw new AppError("User is not a patient", 403);
  }

  return toUserProfile(profile);
}

export async function updatePatientProfile(
  userId: string,
  data: ProfileUpdateInput,
): Promise<UserProfile> {
  // Ownership/role check before modifying anything. Role, status, email and
  // userId are never updated from the request.
  const existing = await UserModel.findById(userId).lean();

  if (!existing) {
    throw new AppError("User not found", 404);
  }

  if (existing.role !== "patient") {
    throw new AppError("User is not a patient", 403);
  }

  const allowedUpdates: Record<string, string> = {};
  if (data.name !== undefined) allowedUpdates.name = data.name;
  if (data.phone !== undefined) allowedUpdates.phone = data.phone;
  if (data.bio !== undefined) allowedUpdates.bio = data.bio;
  if (data.image !== undefined) allowedUpdates.image = data.image;

  const profile = await UserModel.findByIdAndUpdate(
    userId,
    { $set: allowedUpdates },
    { new: true, runValidators: true },
  ).lean();

  if (!profile) {
    throw new AppError("User not found", 404);
  }

  return toUserProfile(profile);
}

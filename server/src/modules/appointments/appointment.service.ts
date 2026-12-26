import { Types } from "mongoose";
import { AppError } from "../../utils/AppError.js";
import { formatDhakaDateTime } from "../../utils/datetime.js";
import { escapeRegex } from "../../utils/regex.js";
import {
  DoctorProfileModel,
  type DoctorProfileDocument,
} from "../doctors/doctor.model.js";
import { SlotModel, type SlotDocument } from "../slots/slot.model.js";
import { UserModel } from "../users/user.model.js";
import {
  ACTIVE_APPOINTMENT_STATUSES,
  AppointmentModel,
  type AppointmentDocument,
  type AppointmentStatus,
  type AttendanceStatus,
} from "./appointment.model.js";
import type {
  AdminAppointmentsQuery,
  AdminTransactionsQuery,
  CreateAppointmentInput,
  ListMyAppointmentsQuery,
  UpdateDoctorQueueEntryInput,
} from "./appointment.validation.js";

type AppointmentRecord = AppointmentDocument & { _id: Types.ObjectId };
type DoctorProfileRecord = DoctorProfileDocument & { _id: Types.ObjectId };
type SlotRecord = SlotDocument & { _id: Types.ObjectId };

export interface AppointmentDto {
  id: string;
  patientId: string;
  doctorId: string;
  slotId: string;
  doctorName: string;
  clinic: string;
  startAt: string;
  endAt: string;
  startAtDhaka: string;
  endAtDhaka: string;
  fee: number;
  mode: "online" | "in-person";
  status: AppointmentStatus;
  symptoms: string | null;
  attendance: AttendanceStatus;
  prescription: string | null;
  consultationNotes: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface AppointmentsList {
  appointments: AppointmentDto[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    skip: number;
  };
}

export interface AdminBookingDto extends AppointmentDto {
  patientName: string;
  patientEmail: string;
}

export interface AdminBookingsList {
  bookings: AdminBookingDto[];
  pagination: AppointmentsList["pagination"];
}

export interface TransactionDto {
  id: string;
  appointmentId: string;
  patientId: string;
  doctorId: string;
  patientName: string;
  doctorName: string;
  amount: number;
  status: "pending" | "completed" | "refunded";
  date: string;
  type: "appointment";
}

export interface TransactionsList {
  transactions: TransactionDto[];
  pagination: AppointmentsList["pagination"];
}

export interface DoctorQueueHistoryDto {
  id: string;
  startAt: string;
  startAtDhaka: string;
  status: AppointmentStatus;
  symptoms: string | null;
  prescription: string | null;
}

export interface DoctorQueueEntryDto extends AppointmentDto {
  patientName: string;
  patientEmail: string;
  patientPhone: string | null;
  history: DoctorQueueHistoryDto[];
}

export interface DoctorQueueList {
  queue: DoctorQueueEntryDto[];
}

function buildPagination(total: number, skip: number, limit: number) {
  return {
    total,
    page: Math.floor(skip / limit) + 1,
    limit,
    totalPages: Math.ceil(total / limit),
    skip,
  };
}

export function serializeAppointment(
  appointment: AppointmentRecord,
): AppointmentDto {
  return {
    id: appointment._id.toString(),
    patientId: appointment.patientId.toString(),
    doctorId: appointment.doctorId.toString(),
    slotId: appointment.slotId.toString(),
    doctorName: appointment.doctorName,
    clinic: appointment.clinic,
    startAt: appointment.startAt.toISOString(),
    endAt: appointment.endAt.toISOString(),
    startAtDhaka: formatDhakaDateTime(appointment.startAt),
    endAtDhaka: formatDhakaDateTime(appointment.endAt),
    fee: appointment.fee,
    mode: appointment.mode,
    status: appointment.status,
    symptoms: appointment.symptoms ?? null,
    attendance: appointment.attendance ?? "pending",
    prescription: appointment.prescription ?? null,
    consultationNotes: appointment.consultationNotes ?? null,
    ...(appointment.createdAt
      ? { createdAt: appointment.createdAt.toISOString() }
      : {}),
    ...(appointment.updatedAt
      ? { updatedAt: appointment.updatedAt.toISOString() }
      : {}),
  };
}

const ACTIVE_APPOINTMENT_CONFLICT_MESSAGE =
  "You already have an active appointment with this doctor";

async function releaseSlot(slotId: Types.ObjectId): Promise<void> {
  await SlotModel.updateOne(
    { _id: slotId, status: "booked" },
    { $set: { status: "open", holdExpiresAt: null } },
  );
}

function isActiveAppointmentDuplicate(error: unknown): boolean {
  if (
    typeof error !== "object" ||
    error === null ||
    !("code" in error) ||
    (error as { code?: unknown }).code !== 11000
  ) {
    return false;
  }

  const keyPattern = (error as { keyPattern?: Record<string, unknown> })
    .keyPattern;

  return Boolean(
    keyPattern &&
      "patientId" in keyPattern &&
      "doctorId" in keyPattern,
  );
}

export async function bookSlot(
  patientId: string,
  input: CreateAppointmentInput,
): Promise<AppointmentDto> {
  const now = new Date();
  const slot = await SlotModel.findOneAndUpdate(
    {
      _id: input.slotId,
      status: "open",
      startAt: { $gt: now },
    },
    {
      $set: { status: "booked", holdExpiresAt: null },
    },
    { returnDocument: "after" },
  ).lean<SlotRecord | null>();

  if (!slot) {
    const existing = await SlotModel.findById(input.slotId)
      .select("status startAt")
      .lean();

    if (!existing) {
      throw new AppError("Slot not found", 404);
    }

    if (existing.status !== "open") {
      throw new AppError("Slot is no longer available", 409);
    }

    throw new AppError("Slot start time must be in the future", 400);
  }

  const doctorProfile = await DoctorProfileModel.findOne({
    _id: slot.doctorId,
    verificationStatus: "approved",
  })
    .select("userId")
    .lean();

  const doctorUser = doctorProfile
    ? await UserModel.findOne({
        _id: doctorProfile.userId,
        role: "doctor",
        status: "active",
      })
        .select("_id")
        .lean()
    : null;

  if (!doctorProfile || !doctorUser) {
    await releaseSlot(slot._id);
    throw new AppError("Doctor is not available for booking", 409);
  }

  const patientObjectId = new Types.ObjectId(patientId);
  const activeAppointment = await AppointmentModel.exists({
    patientId: patientObjectId,
    doctorId: slot.doctorId,
    status: { $in: [...ACTIVE_APPOINTMENT_STATUSES] },
  });

  if (activeAppointment) {
    await releaseSlot(slot._id);
    throw new AppError(ACTIVE_APPOINTMENT_CONFLICT_MESSAGE, 409);
  }

  try {
    const appointment = await AppointmentModel.create({
      patientId: patientObjectId,
      doctorId: slot.doctorId,
      slotId: slot._id,
      doctorName: slot.doctorName,
      clinic: slot.clinic,
      startAt: slot.startAt,
      endAt: slot.endAt,
      fee: slot.fee,
      mode: slot.mode,
      status: "confirmed",
      ...(input.symptoms ? { symptoms: input.symptoms } : {}),
    });

    return serializeAppointment(
      appointment.toObject() as AppointmentRecord,
    );
  } catch (error) {
    await releaseSlot(slot._id);

    if (isActiveAppointmentDuplicate(error)) {
      throw new AppError(ACTIVE_APPOINTMENT_CONFLICT_MESSAGE, 409);
    }

    throw error;
  }
}

export async function listMyAppointments(
  patientId: string,
  query: ListMyAppointmentsQuery,
): Promise<AppointmentsList> {
  const [appointments, total] = await Promise.all([
    AppointmentModel.find({ patientId })
      .sort({ startAt: -1, _id: -1 })
      .skip(query.skip)
      .limit(query.limit)
      .lean<AppointmentRecord[]>(),
    AppointmentModel.countDocuments({ patientId }),
  ]);

  return {
    appointments: appointments.map(serializeAppointment),
    pagination: buildPagination(total, query.skip, query.limit),
  };
}

function getDhakaDayRange(now = new Date()): { start: Date; end: Date } {
  const day = formatDhakaDateTime(now).slice(0, 10);
  const start = new Date(`${day}T00:00:00+06:00`);
  return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
}

async function getApprovedDoctorProfile(
  userId: string,
): Promise<DoctorProfileRecord> {
  const profile = await DoctorProfileModel.findOne({ userId }).lean<
    DoctorProfileRecord | null
  >();

  if (!profile) {
    throw new AppError("Doctor profile not found", 404);
  }

  if (profile.verificationStatus !== "approved") {
    throw new AppError(
      "Doctor profile must be approved to access the patient queue",
      403,
    );
  }

  return profile;
}

async function getQueuePatientMap(
  patientIds: Types.ObjectId[],
): Promise<
  Map<string, { name: string; email: string; phone: string | null }>
> {
  const uniqueIds = [...new Set(patientIds.map((id) => id.toString()))];
  const users = await UserModel.find({ _id: { $in: uniqueIds } })
    .select("name email phone")
    .lean();

  return new Map(
    users.map((user) => [
      user._id.toString(),
      {
        name: user.name,
        email: user.email,
        phone: user.phone ?? null,
      },
    ]),
  );
}

export async function listDoctorQueue(
  userId: string,
): Promise<DoctorQueueList> {
  const profile = await getApprovedDoctorProfile(userId);
  const { start, end } = getDhakaDayRange();
  const doctorId = profile._id;

  const appointments = await AppointmentModel.find({
    doctorId,
    status: { $in: ["pending", "confirmed", "in-progress", "completed"] },
    $or: [
      { startAt: { $gte: start, $lt: end } },
      { status: "in-progress" },
    ],
  })
    .sort({ startAt: 1, _id: 1 })
    .lean<AppointmentRecord[]>();

  const patientIds = [
    ...new Map(
      appointments.map((appointment) => [
        appointment.patientId.toString(),
        appointment.patientId,
      ]),
    ).values(),
  ];

  const [patientMap, historyRecords] = await Promise.all([
    getQueuePatientMap(patientIds),
    patientIds.length > 0
      ? AppointmentModel.find({
          doctorId,
          patientId: { $in: patientIds },
          startAt: { $lt: start },
          status: { $ne: "cancelled" },
        })
          .sort({ startAt: -1, _id: -1 })
          .lean<AppointmentRecord[]>()
      : Promise.resolve([] as AppointmentRecord[]),
  ]);

  const historyByPatient = new Map<string, DoctorQueueHistoryDto[]>();
  for (const record of historyRecords) {
    const key = record.patientId.toString();
    const list = historyByPatient.get(key) ?? [];
    if (list.length < 5) {
      list.push({
        id: record._id.toString(),
        startAt: record.startAt.toISOString(),
        startAtDhaka: formatDhakaDateTime(record.startAt),
        status: record.status,
        symptoms: record.symptoms ?? null,
        prescription: record.prescription ?? null,
      });
      historyByPatient.set(key, list);
    }
  }

  return {
    queue: appointments.map((appointment) => {
      const patient = patientMap.get(appointment.patientId.toString());
      return {
        ...serializeAppointment(appointment),
        patientName: patient?.name ?? "Unknown patient",
        patientEmail: patient?.email ?? "",
        patientPhone: patient?.phone ?? null,
        history:
          historyByPatient.get(appointment.patientId.toString()) ?? [],
      };
    }),
  };
}

export async function updateDoctorQueueEntry(
  userId: string,
  appointmentId: string,
  input: UpdateDoctorQueueEntryInput,
): Promise<AppointmentDto> {
  const profile = await getApprovedDoctorProfile(userId);
  const appointment = await AppointmentModel.findOne({
    _id: appointmentId,
    doctorId: profile._id,
  });

  if (!appointment) {
    throw new AppError("Appointment not found", 404);
  }

  if (appointment.status === "cancelled") {
    throw new AppError("Cancelled appointments cannot be updated", 409);
  }

  if (input.status === "in-progress") {
    if (
      appointment.status !== "pending" &&
      appointment.status !== "confirmed"
    ) {
      throw new AppError(
        "Only pending or confirmed appointments can be started",
        409,
      );
    }

    const activeAppointment = await AppointmentModel.exists({
      doctorId: profile._id,
      status: "in-progress",
      _id: { $ne: appointment._id },
    });

    if (activeAppointment) {
      throw new AppError("Complete the current consultation first", 409);
    }

    appointment.status = "in-progress";
    if (appointment.attendance === "pending") {
      appointment.attendance = "present";
    }
  }

  if (input.status === "completed") {
    if (appointment.status !== "in-progress") {
      throw new AppError(
        "Only an in-progress appointment can be completed",
        409,
      );
    }

    appointment.status = "completed";
    if (appointment.attendance === "pending") {
      appointment.attendance = "present";
    }
  }

  if (input.attendance !== undefined) {
    appointment.attendance = input.attendance;
  }
  if (input.prescription !== undefined) {
    appointment.prescription = input.prescription;
  }
  if (input.consultationNotes !== undefined) {
    appointment.consultationNotes = input.consultationNotes;
  }

  await appointment.save();

  return serializeAppointment(appointment.toObject());
}

interface PatientLookup {
  name: string;
  email: string;
}

async function getPatientMap(
  patientIds: Types.ObjectId[],
): Promise<Map<string, PatientLookup>> {
  const uniqueIds = [...new Set(patientIds.map((id) => id.toString()))];
  const users = await UserModel.find({ _id: { $in: uniqueIds } })
    .select("name email")
    .lean();

  return new Map(
    users.map((user) => [
      user._id.toString(),
      { name: user.name, email: user.email },
    ]),
  );
}

async function findUserIdsForSearch(search: string): Promise<Types.ObjectId[]> {
  const pattern = new RegExp(escapeRegex(search), "i");
  const users = await UserModel.find({
    $or: [{ name: pattern }, { email: pattern }],
  })
    .select("_id")
    .lean();

  return users.map((user) => user._id);
}

export async function listAdminBookings(
  query: AdminAppointmentsQuery,
): Promise<AdminBookingsList> {
  const match: Record<string, unknown> = {};

  if (query.status) {
    match.status = query.status;
  }

  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    const userIds = await findUserIdsForSearch(query.search);
    match.$or = [
      { doctorName: pattern },
      { clinic: pattern },
      ...(userIds.length ? [{ patientId: { $in: userIds } }] : []),
    ];
  }

  const [appointments, total] = await Promise.all([
    AppointmentModel.find(match)
      .sort({ startAt: -1, _id: -1 })
      .skip(query.skip)
      .limit(query.limit)
      .lean<AppointmentRecord[]>(),
    AppointmentModel.countDocuments(match),
  ]);

  const patientMap = await getPatientMap(
    appointments.map((appointment) => appointment.patientId),
  );

  return {
    bookings: appointments.map((appointment) => {
      const patient = patientMap.get(appointment.patientId.toString());
      return {
        ...serializeAppointment(appointment),
        patientName: patient?.name ?? "Unknown patient",
        patientEmail: patient?.email ?? "",
      };
    }),
    pagination: buildPagination(total, query.skip, query.limit),
  };
}

function transactionStatus(
  status: AppointmentStatus,
): TransactionDto["status"] {
  if (status === "cancelled") return "refunded";
  if (status === "pending") return "pending";
  return "completed";
}

export async function listAdminTransactions(
  query: AdminTransactionsQuery,
): Promise<TransactionsList> {
  const match: Record<string, unknown> = {};

  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    const userIds = await findUserIdsForSearch(query.search);
    match.$or = [
      { doctorName: pattern },
      ...(userIds.length ? [{ patientId: { $in: userIds } }] : []),
    ];
  }

  const [appointments, total] = await Promise.all([
    AppointmentModel.find(match)
      .sort({ startAt: -1, _id: -1 })
      .skip(query.skip)
      .limit(query.limit)
      .lean<AppointmentRecord[]>(),
    AppointmentModel.countDocuments(match),
  ]);

  const patientMap = await getPatientMap(
    appointments.map((appointment) => appointment.patientId),
  );

  return {
    transactions: appointments.map((appointment) => ({
      id: appointment._id.toString(),
      appointmentId: appointment._id.toString(),
      patientId: appointment.patientId.toString(),
      doctorId: appointment.doctorId.toString(),
      patientName:
        patientMap.get(appointment.patientId.toString())?.name ??
        "Unknown patient",
      doctorName: appointment.doctorName,
      amount: appointment.fee,
      status: transactionStatus(appointment.status),
      date: formatDhakaDateTime(appointment.startAt),
      type: "appointment",
    })),
    pagination: buildPagination(total, query.skip, query.limit),
  };
}

export async function cancelAdminAppointment(
  appointmentId: string,
): Promise<{ id: string; status: "cancelled" }> {
  const appointment = await AppointmentModel.findById(appointmentId);

  if (!appointment) {
    throw new AppError("Appointment not found", 404);
  }

  if (appointment.status === "cancelled") {
    throw new AppError("Appointment is already cancelled", 409);
  }

  appointment.status = "cancelled";
  await appointment.save();

  if (appointment.startAt.getTime() > Date.now()) {
    await SlotModel.updateOne(
      { _id: appointment.slotId, status: "booked" },
      { $set: { status: "open", holdExpiresAt: null } },
    );
  }

  return { id: appointment._id.toString(), status: "cancelled" };
}

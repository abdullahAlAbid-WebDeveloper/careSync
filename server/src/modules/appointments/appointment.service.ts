import { Types, type PipelineStage } from "mongoose";
import { AppError } from "../../utils/AppError.js";
import { formatDhakaDateTime } from "../../utils/datetime.js";
import { escapeRegex } from "../../utils/regex.js";
import {
  releaseBookedOrHeldSlot,
  releaseExpiredHolds,
} from "./appointment.lifecycle.js";
import {
  DoctorProfileModel,
  type DoctorProfileDocument,
} from "../doctors/doctor.model.js";
import {
  PaymentModel,
  type PaymentDocument,
  type PaymentStatus,
} from "../payments/payment.model.js";
import { UserModel } from "../users/user.model.js";
import {
  AppointmentModel,
  type AppointmentDocument,
  type AppointmentStatus,
  type AttendanceStatus,
} from "./appointment.model.js";
import type {
  AdminAppointmentsQuery,
  AdminTransactionsQuery,
  ListMyAppointmentsQuery,
  UpdateDoctorQueueEntryInput,
} from "./appointment.validation.js";

type AppointmentRecord = AppointmentDocument & { _id: Types.ObjectId };
type PaymentRecord = PaymentDocument & { _id: Types.ObjectId };
type DoctorProfileRecord = DoctorProfileDocument & { _id: Types.ObjectId };

interface AdminTransactionRow {
  _id: Types.ObjectId;
  appointmentId: Types.ObjectId;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  amount: number;
  status: PaymentStatus;
  transactionId: string;
  paidAt?: Date | null;
  createdAt?: Date;
  patient?: { name?: string; email?: string };
  appointment?: { doctorName?: string; startAt?: Date };
}

interface FacetResult<T> {
  items: T[];
  total: Array<{ count: number }>;
}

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

export type TransactionStatus =
  | "pending"
  | "completed"
  | "failed"
  | "cancelled"
  | "refunded";

export interface TransactionDto {
  id: string;
  appointmentId: string;
  patientId: string;
  doctorId: string;
  patientName: string;
  doctorName: string;
  amount: number;
  status: TransactionStatus;
  transactionId: string;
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

export async function listMyAppointments(
  patientId: string,
  query: ListMyAppointmentsQuery,
): Promise<AppointmentsList> {
  await releaseExpiredHolds();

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

async function buildAdminBookingMatch(
  query: AdminAppointmentsQuery,
): Promise<Record<string, unknown>> {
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

  return match;
}

export async function listAdminBookings(
  query: AdminAppointmentsQuery,
): Promise<AdminBookingsList> {
  await releaseExpiredHolds();
  const match = await buildAdminBookingMatch(query);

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

interface SpecialtyRevenueRow {
  _id: string;
  revenue: number;
  bookings: number;
}

export interface AdminTopSpecialties {
  topSpecialties: Array<{
    specialty: string;
    revenue: number;
    bookings: number;
  }>;
  totalRevenue: number;
}

export async function getAdminTopSpecialties(
  query: AdminAppointmentsQuery,
): Promise<AdminTopSpecialties> {
  await releaseExpiredHolds();
  const match = await buildAdminBookingMatch(query);

  // booking.doctorId stores the DoctorProfile _id, so join profiles directly
  // on _id and group every matching booking in MongoDB (not just one page).
  const rows = await AppointmentModel.aggregate<SpecialtyRevenueRow>([
    { $match: match },
    {
      $lookup: {
        from: DoctorProfileModel.collection.name,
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
      $group: {
        _id: {
          $cond: [
            {
              $gt: [
                { $strLenCP: { $ifNull: ["$doctor.specialty", ""] } },
                0,
              ],
            },
            "$doctor.specialty",
            "General",
          ],
        },
        revenue: { $sum: "$fee" },
        bookings: { $sum: 1 },
      },
    },
    { $sort: { revenue: -1, _id: 1 } },
  ]);

  return {
    topSpecialties: rows.slice(0, 5).map((row) => ({
      specialty: row._id,
      revenue: row.revenue,
      bookings: row.bookings,
    })),
    totalRevenue: rows.reduce((sum, row) => sum + row.revenue, 0),
  };
}

function transactionStatus(status: PaymentStatus): TransactionStatus {
  switch (status) {
    case "Paid":
      return "completed";
    case "Unpaid":
      return "pending";
    case "Refunded":
      return "refunded";
    case "Failed":
      return "failed";
    case "Cancelled":
      return "cancelled";
  }
}

export async function listAdminTransactions(
  query: AdminTransactionsQuery,
): Promise<TransactionsList> {
  const pipeline: PipelineStage[] = [
    {
      $lookup: {
        from: "user",
        localField: "patientId",
        foreignField: "_id",
        as: "patient",
      },
    },
    { $unwind: { path: "$patient", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "appointments",
        localField: "appointmentId",
        foreignField: "_id",
        as: "appointment",
      },
    },
    {
      $unwind: {
        path: "$appointment",
        preserveNullAndEmptyArrays: true,
      },
    },
  ];

  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    pipeline.push({
      $match: {
        $or: [
          { "patient.name": pattern },
          { "patient.email": pattern },
          { "appointment.doctorName": pattern },
          { transactionId: pattern },
        ],
      },
    });
  }

  pipeline.push(
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $facet: {
        items: [{ $skip: query.skip }, { $limit: query.limit }],
        total: [{ $count: "count" }],
      },
    },
  );

  const [result] = await PaymentModel.aggregate<FacetResult<AdminTransactionRow>>(
    pipeline,
  );
  const rows = result?.items ?? [];
  const total = result?.total[0]?.count ?? 0;

  return {
    transactions: rows.map((row) => ({
      id: row._id.toString(),
      appointmentId: row.appointmentId.toString(),
      patientId: row.patientId.toString(),
      doctorId: row.doctorId.toString(),
      patientName: row.patient?.name ?? "Unknown patient",
      doctorName: row.appointment?.doctorName ?? "Unknown doctor",
      amount: row.amount,
      status: transactionStatus(row.status),
      transactionId: row.transactionId,
      date: formatDhakaDateTime(
        row.paidAt ?? row.createdAt ?? row.appointment?.startAt ?? new Date(),
      ),
      type: "appointment",
    })),
    pagination: buildPagination(total, query.skip, query.limit),
  };
}

interface RevenueSummaryRow {
  _id: null;
  totalRevenue: number;
  paidTransactions: number;
}

export interface AdminRevenueSummary {
  totalRevenue: number;
  paidTransactions: number;
}

export async function getAdminRevenueSummary(
  query: AdminTransactionsQuery,
): Promise<AdminRevenueSummary> {
  // Revenue is the sum of every Paid payment in MongoDB (not a page of the
  // transaction list), so failed, cancelled, unpaid and refunded rows are
  // excluded.
  const pipeline: PipelineStage[] = [{ $match: { status: "Paid" } }];

  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    pipeline.push(
      {
        $lookup: {
          from: "user",
          localField: "patientId",
          foreignField: "_id",
          as: "patient",
        },
      },
      { $unwind: { path: "$patient", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "appointments",
          localField: "appointmentId",
          foreignField: "_id",
          as: "appointment",
        },
      },
      { $unwind: { path: "$appointment", preserveNullAndEmptyArrays: true } },
      {
        $match: {
          $or: [
            { "patient.name": pattern },
            { "patient.email": pattern },
            { "appointment.doctorName": pattern },
            { transactionId: pattern },
          ],
        },
      },
    );
  }

  pipeline.push({
    $group: {
      _id: null,
      totalRevenue: { $sum: "$amount" },
      paidTransactions: { $sum: 1 },
    },
  });

  const [summary] = await PaymentModel.aggregate<RevenueSummaryRow>(pipeline);

  return {
    totalRevenue: summary?.totalRevenue ?? 0,
    paidTransactions: summary?.paidTransactions ?? 0,
  };
}

async function cancelAppointmentAndPayment(
  appointment: AppointmentRecord,
  paymentStatus: "Cancelled" | "Refunded",
): Promise<void> {
  const wasFuture = appointment.startAt.getTime() > Date.now();

  if (appointment.status !== "cancelled") {
    await AppointmentModel.updateOne(
      { _id: appointment._id, status: { $ne: "cancelled" } },
      { $set: { status: "cancelled" } },
    );
  }

  if (wasFuture || appointment.status === "pending") {
    await releaseBookedOrHeldSlot(appointment.slotId);
  }

  const payment = await PaymentModel.findOne({ appointmentId: appointment._id });
  if (!payment) return;

  if (payment.status === "Unpaid") {
    payment.status = "Cancelled";
    await payment.save();
  } else if (payment.status === "Paid" && paymentStatus === "Refunded") {
    payment.status = "Refunded";
    await payment.save();
  }
}

export async function cancelAdminAppointment(
  appointmentId: string,
): Promise<{ id: string; status: "cancelled" }> {
  await releaseExpiredHolds();
  const appointment = await AppointmentModel.findById(appointmentId).lean<
    AppointmentRecord | null
  >();

  if (!appointment) {
    throw new AppError("Appointment not found", 404);
  }

  if (appointment.status === "cancelled") {
    throw new AppError("Appointment is already cancelled", 409);
  }

  await cancelAppointmentAndPayment(appointment, "Refunded");

  return { id: appointment._id.toString(), status: "cancelled" };
}

export async function refundPaymentTransaction(
  transactionId: string,
): Promise<{ id: string; status: "refunded" }> {
  const payment = await PaymentModel.findOne({
    $or: [{ _id: transactionId }, { appointmentId: transactionId }],
  }).lean<PaymentRecord | null>();

  if (!payment) {
    throw new AppError("Transaction not found", 404);
  }

  if (payment.status === "Unpaid") {
    throw new AppError("Only paid transactions can be refunded", 409);
  }

  if (payment.status === "Refunded") {
    return { id: payment._id.toString(), status: "refunded" };
  }

  if (payment.status !== "Paid") {
    throw new AppError("Only paid transactions can be refunded", 409);
  }

  const appointment = await AppointmentModel.findById(payment.appointmentId).lean<
    AppointmentRecord | null
  >();

  if (appointment) {
    await cancelAppointmentAndPayment(appointment, "Refunded");
  } else {
    await PaymentModel.updateOne(
      { _id: payment._id, status: "Paid" },
      { $set: { status: "Refunded" } },
    );
  }

  return { id: payment._id.toString(), status: "refunded" };
}

import { Types } from "mongoose";
import { AppError } from "../../utils/AppError.js";
import { formatDhakaDateTime } from "../../utils/datetime.js";
import {
  AppointmentModel,
  type AppointmentDocument,
  type AppointmentStatus,
  type AttendanceStatus,
} from "../appointments/appointment.model.js";
import {
  DoctorProfileModel,
  type DoctorProfileDocument,
} from "../doctors/doctor.model.js";
import { UserModel } from "../users/user.model.js";
import {
  PrescriptionModel,
  type PrescriptionDocument,
} from "./prescription.model.js";
import type { CreatePrescriptionInput } from "./prescription.validation.js";

type AppointmentRecord = AppointmentDocument & { _id: Types.ObjectId };
type DoctorProfileRecord = DoctorProfileDocument & { _id: Types.ObjectId };
type PrescriptionRecord = PrescriptionDocument & { _id: Types.ObjectId };

export interface MedicineDto {
  name: string;
  dose: string;
  frequency: string;
  duration: string;
}

export interface PrescriptionDto {
  id: string;
  appointmentId: string;
  diagnosis: string;
  medicines: MedicineDto[];
  notes: string | null;
  issuedAt: string;
  issuedBy: string;
}

export interface PrescriptionVisitDto {
  appointmentId: string;
  patientName: string;
  patientEmail: string;
  patientPhone: string | null;
  startAt: string;
  startAtDhaka: string;
  endAt: string;
  endAtDhaka: string;
  mode: "online" | "in-person";
  status: AppointmentStatus;
  attendance: AttendanceStatus;
  fee: number;
  clinic: string;
  doctorName: string;
  symptoms: string | null;
  canPrescribe: boolean;
  prescription: PrescriptionDto | null;
}

export interface PrescriptionsList {
  visits: PrescriptionVisitDto[];
  total: number;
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
      "Doctor profile must be approved to manage prescriptions",
      403,
    );
  }

  return profile;
}

function serializePrescription(
  prescription: PrescriptionRecord,
): PrescriptionDto {
  return {
    id: prescription._id.toString(),
    appointmentId: prescription.appointmentId.toString(),
    diagnosis: prescription.diagnosis,
    medicines: prescription.medicines.map((medicine) => ({
      name: medicine.name,
      dose: medicine.dose,
      frequency: medicine.frequency,
      duration: medicine.duration,
    })),
    notes: prescription.notes ?? null,
    issuedAt: prescription.issuedAt.toISOString(),
    issuedBy: prescription.issuedBy.toString(),
  };
}

function canIssuePrescription(status: AppointmentStatus): boolean {
  return status === "in-progress" || status === "completed";
}

function buildPrescriptionSummary(
  diagnosis: string,
  medicines: MedicineDto[],
  notes?: string,
): string {
  const lines = [
    `Diagnosis: ${diagnosis}`,
    "",
    "Medicines:",
    ...medicines.map(
      (medicine, index) =>
        `${index + 1}. ${medicine.name} - ${medicine.dose}, ${medicine.frequency}, ${medicine.duration}`,
    ),
  ];

  if (notes?.trim()) {
    lines.push("", `Notes: ${notes.trim()}`);
  }

  return lines.join("\n").slice(0, 3000);
}

export async function listDoctorPrescriptions(
  userId: string,
): Promise<PrescriptionsList> {
  const profile = await getApprovedDoctorProfile(userId);

  const appointments = await AppointmentModel.find({
    doctorId: profile._id,
    status: { $ne: "cancelled" },
  })
    .sort({ startAt: -1, _id: -1 })
    .limit(100)
    .lean<AppointmentRecord[]>();

  const appointmentIds = appointments.map((appointment) => appointment._id);
  const prescriptions =
    appointmentIds.length > 0
      ? await PrescriptionModel.find({
          appointmentId: { $in: appointmentIds },
        }).lean<PrescriptionRecord[]>()
      : [];

  const prescriptionByAppointment = new Map<string, PrescriptionDto>();
  for (const prescription of prescriptions) {
    prescriptionByAppointment.set(
      prescription.appointmentId.toString(),
      serializePrescription(prescription),
    );
  }

  const patientIds = [
    ...new Set(
      appointments.map((appointment) => appointment.patientId.toString()),
    ),
  ];
  const patients =
    patientIds.length > 0
      ? await UserModel.find({ _id: { $in: patientIds } })
          .select("name email phone")
          .lean()
      : [];
  const patientMap = new Map(
    patients.map((patient) => [
      patient._id.toString(),
      {
        name: patient.name,
        email: patient.email,
        phone: patient.phone ?? null,
      },
    ]),
  );

  const visits = appointments.map((appointment): PrescriptionVisitDto => {
    const patient = patientMap.get(appointment.patientId.toString());

    return {
      appointmentId: appointment._id.toString(),
      patientName: patient?.name ?? "Unknown patient",
      patientEmail: patient?.email ?? "",
      patientPhone: patient?.phone ?? null,
      startAt: appointment.startAt.toISOString(),
      startAtDhaka: formatDhakaDateTime(appointment.startAt),
      endAt: appointment.endAt.toISOString(),
      endAtDhaka: formatDhakaDateTime(appointment.endAt),
      mode: appointment.mode,
      status: appointment.status,
      attendance: appointment.attendance ?? "pending",
      fee: appointment.fee,
      clinic: appointment.clinic,
      doctorName: appointment.doctorName,
      symptoms: appointment.symptoms ?? null,
      canPrescribe: canIssuePrescription(appointment.status),
      prescription:
        prescriptionByAppointment.get(appointment._id.toString()) ?? null,
    };
  });

  return { visits, total: visits.length };
}

export async function createPrescription(
  userId: string,
  input: CreatePrescriptionInput,
): Promise<PrescriptionDto> {
  const profile = await getApprovedDoctorProfile(userId);

  const appointment = await AppointmentModel.findOne({
    _id: input.appointmentId,
    doctorId: profile._id,
  });

  if (!appointment) {
    throw new AppError("Appointment not found", 404);
  }

  if (appointment.status === "cancelled") {
    throw new AppError(
      "Prescriptions cannot be issued for cancelled appointments",
      409,
    );
  }

  if (!canIssuePrescription(appointment.status)) {
    throw new AppError(
      "Start the consultation from the patient queue before issuing a prescription",
      409,
    );
  }

  const existing = await PrescriptionModel.exists({
    appointmentId: appointment._id,
  });

  if (existing) {
    throw new AppError(
      "A prescription has already been issued for this appointment",
      409,
    );
  }

  const prescription = await PrescriptionModel.create({
    appointmentId: appointment._id,
    diagnosis: input.diagnosis,
    medicines: input.medicines,
    notes: input.notes?.trim() ? input.notes.trim() : undefined,
    issuedBy: profile._id,
  });

  appointment.prescription = buildPrescriptionSummary(
    input.diagnosis,
    input.medicines,
    input.notes,
  );
  await appointment.save();

  return serializePrescription(prescription);
}

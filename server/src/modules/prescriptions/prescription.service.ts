import { Types } from "mongoose";
import { AppError } from "../../utils/AppError.js";
import { PrescriptionModel, type PrescriptionDocument } from "./prescription.model.js";
import { AppointmentModel } from "../appointments/appointment.model.js";
import { DoctorProfileModel } from "../doctors/doctor.model.js";
import { UserModel } from "../users/user.model.js";

export interface PrescriptionDto {
  id: string;
  appointmentId: string;
  patientName: string;
  patientEmail: string;
  patientPhone: string | null;
  diagnosis: string;
  medicines: {
    name: string;
    dose: string;
    frequency: string;
    duration: string;
  }[];
  notes?: string;
  issuedAt: string;
  issuedBy: string;
}

export interface PrescriptionsList {
  prescriptions: PrescriptionDto[];
  total: number;
}

export async function createPrescription(
  appointmentId: string,
  diagnosis: string,
  medicines: { name: string; dose: string; frequency: string; duration: string }[],
  notes?: string,
  issuedBy: Types.ObjectId
): Promise<PrescriptionDto> {
  // Check if prescription already exists for this appointment
  const existing = await PrescriptionModel.findOne({ appointmentId });
  if (existing) {
    // Update existing prescription
    existing.diagnosis = diagnosis;
    existing.medicines = medicines;
    if (notes) existing.notes = notes;
    await existing.save();
    return serializePrescription(existing);
  }

  // Create new prescription
  const prescription = await PrescriptionModel.create({
    appointmentId: new Types.ObjectId(appointmentId),
    diagnosis,
    medicines,
    notes,
    issuedBy,
  });

  return serializePrescription(prescription);
}

export async function getPrescriptionsForDoctor(
  doctorId: Types.ObjectId
): Promise<PrescriptionsList> {
  // Get all appointments for this doctor that have prescriptions
  const prescriptions = await PrescriptionModel.find({
    issuedBy: doctorId,
  })
    .populate("appointmentId", "patientId status")
    .lean<PrescriptionDocument[]>();

  // Get patient info for each prescription
  const patientIds = prescriptions.map((p) => p.appointmentId?.patientId);
  const uniquePatientIds = [...new Set(patientIds.filter((id): id is Types.ObjectId => id instanceof Types.ObjectId))];

  const patientMap = new Map<string, { name: string; email: string; phone: string | null }>();
  if (uniquePatientIds.length > 0) {
    const patients = await UserModel.find({ _id: { $in: uniquePatientIds } })
      .select("name email phone")
      .lean();
    patients.forEach((p) => {
      patientMap.set(p._id.toString(), {
        name: p.name,
        email: p.email,
        phone: p.phone ?? null,
      });
    });
  }

  return {
    prescriptions: prescriptions.map((p) => {
      const patient = patientMap.get(p.appointmentId?.patientId?.toString() ?? "");
      return {
        id: p._id.toString(),
        appointmentId: p.appointmentId?.toString() ?? "",
        patientName: patient?.name ?? "Unknown patient",
        patientEmail: patient?.email ?? "",
        patientPhone: patient?.phone ?? null,
        diagnosis: p.diagnosis,
        medicines: p.medicines,
        notes: p.notes,
        issuedAt: p.issuedAt?.toISOString() ?? "",
        issuedBy: p.issuedBy?.toString() ?? "",
      } as PrescriptionDto;
    }),
    total: prescriptions.length,
  };
}

export async function getPrescriptionById(
  prescriptionId: string
): Promise<PrescriptionDto | null> {
  const prescription = await PrescriptionModel.findById(prescriptionId)
    .populate("appointmentId", "patientId status")
    .lean<PrescriptionDocument | null>();

  if (!prescription) return null;

  const patient = await UserModel.findById(
    prescription.appointmentId?.patientId
  )
    .select("name email phone")
    .lean();

  return {
    id: prescription._id.toString(),
    appointmentId: prescription.appointmentId?.toString() ?? "",
    patientName: patient?.name ?? "Unknown patient",
    patientEmail: patient?.email ?? "",
    patientPhone: patient?.phone ?? null,
    diagnosis: prescription.diagnosis,
    medicines: prescription.medicines,
    notes: prescription.notes,
    issuedAt: prescription.issuedAt?.toISOString() ?? "",
    issuedBy: prescription.issuedBy?.toString() ?? "",
  } as PrescriptionDto;
}

function serializePrescription(
  prescription: PrescriptionDocument
): PrescriptionDto {
  return {
    id: prescription._id.toString(),
    appointmentId: prescription.appointmentId?.toString() ?? "",
    patientName: "",
    patientEmail: "",
    patientPhone: null,
    diagnosis: prescription.diagnosis,
    medicines: prescription.medicines,
    notes: prescription.notes,
    issuedAt: prescription.issuedAt?.toISOString() ?? "",
    issuedBy: prescription.issuedBy?.toString() ?? "",
  };
}
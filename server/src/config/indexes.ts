import {
  ACTIVE_APPOINTMENT_STATUSES,
  AppointmentModel,
} from "../modules/appointments/appointment.model.js";
import { PaymentModel } from "../modules/payments/payment.model.js";
import { ReviewModel } from "../modules/reviews/review.model.js";

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

function isIndexConflict(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const { code, codeName } = error as { code?: unknown; codeName?: unknown };
  return code === 85 || code === 86 || codeName === "IndexOptionsConflict";
}

/**
 * Keeps MongoDB indexes in sync with the schemas. Required unique indexes are
 * ensured explicitly so a legacy index or dirty data on one optional index
 * cannot stop the API from starting.
 */
export async function syncDatabaseIndexes(): Promise<void> {
  const appointments = AppointmentModel.collection;
  const payments = PaymentModel.collection;
  const activeStatuses = [...ACTIVE_APPOINTMENT_STATUSES];

  const existingAppointmentIndexes = await appointments.indexes();

  // Drop the old globally unique slot index (from before payment holds) if a
  // previous deployment created it.
  for (const index of existingAppointmentIndexes) {
    const key = index.key as Record<string, unknown> | undefined;
    const isLegacySlotIndex =
      index.unique === true &&
      index.name !== "one_active_appointment_per_slot" &&
      key &&
      Object.keys(key).length === 1 &&
      key.slotId === 1;

    if (isLegacySlotIndex && index.name) {
      await appointments.dropIndex(index.name);
    }
  }

  const slotIndexOptions = {
    name: "one_active_appointment_per_slot",
    unique: true,
    partialFilterExpression: { status: { $in: activeStatuses } },
  };

  try {
    await appointments.createIndex({ slotId: 1 }, slotIndexOptions);
  } catch (error) {
    if (!isIndexConflict(error)) throw error;
    await appointments.dropIndex("one_active_appointment_per_slot");
    await appointments.createIndex({ slotId: 1 }, slotIndexOptions);
  }

  // This index is a safety net for concurrent duplicate bookings. Legacy
  // data may already contain an active duplicate pair, so do not block
  // startup if it cannot be built.
  try {
    await appointments.createIndex(
      { patientId: 1, doctorId: 1 },
      {
        name: "one_active_appointment_per_patient_doctor",
        unique: true,
        partialFilterExpression: { status: { $in: activeStatuses } },
      },
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      console.warn(
        "Skipped one_active_appointment_per_patient_doctor index: existing active appointments contain duplicates.",
      );
    } else if (!isIndexConflict(error)) {
      throw error;
    }
  }

  const paymentIndexes: Array<{
    key: Record<string, 1>;
    options: { name: string; unique?: boolean };
  }> = [
    { key: { appointmentId: 1 }, options: { name: "appointmentId_1", unique: true } },
    { key: { transactionId: 1 }, options: { name: "transactionId_1", unique: true } },
    { key: { patientId: 1 }, options: { name: "patientId_1" } },
    { key: { doctorId: 1 }, options: { name: "doctorId_1" } },
    { key: { status: 1 }, options: { name: "status_1" } },
  ];

  for (const index of paymentIndexes) {
    try {
      await payments.createIndex(index.key, index.options);
    } catch (error) {
      if (!isIndexConflict(error)) throw error;
      await payments.dropIndex(index.options.name);
      await payments.createIndex(index.key, index.options);
    }
  }

  const reviews = ReviewModel.collection;
  const reviewIndexes: Array<{
    key: Record<string, 1 | -1>;
    options: { name: string; unique?: boolean };
  }> = [
    { key: { appointmentId: 1 }, options: { name: "appointmentId_1", unique: true } },
    { key: { patientId: 1 }, options: { name: "patientId_1" } },
    { key: { doctorId: 1 }, options: { name: "doctorId_1" } },
    { key: { doctorId: 1, createdAt: -1 }, options: { name: "doctorId_1_createdAt_-1" } },
  ];

  for (const index of reviewIndexes) {
    try {
      await reviews.createIndex(index.key, index.options);
    } catch (error) {
      if (!isIndexConflict(error)) throw error;
      await reviews.dropIndex(index.options.name);
      await reviews.createIndex(index.key, index.options);
    }
  }
}

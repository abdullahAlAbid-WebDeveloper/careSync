import { Types } from "mongoose";
import { AppointmentModel } from "./appointment.model.js";
import { PaymentModel } from "../payments/payment.model.js";
import { SlotModel } from "../slots/slot.model.js";

export const PAYMENT_HOLD_MINUTES = 15;
export const PAYMENT_HOLD_MS = PAYMENT_HOLD_MINUTES * 60 * 1000;

/**
 * Releases expired payment holds, cancels the pending appointments that
 * owned them and closes their unpaid payment records.
 *
 * Each slot is claimed atomically (held + expired -> open) before its
 * appointment is cancelled. A payment callback that already claimed the
 * slot as booked wins, so cleanup does not interfere with a paid booking.
 */
export async function releaseExpiredHolds(
  now: Date = new Date(),
): Promise<void> {
  const expiredSlots = await SlotModel.find({
    status: "held",
    holdExpiresAt: { $ne: null, $lte: now },
  })
    .select("_id")
    .lean();

  for (const candidate of expiredSlots) {
    const slotId = candidate._id as Types.ObjectId;

    const claimed = await SlotModel.findOneAndUpdate(
      {
        _id: slotId,
        status: "held",
        holdExpiresAt: { $ne: null, $lte: now },
      },
      { $set: { status: "open", holdExpiresAt: null } },
      { returnDocument: "after" },
    ).lean();

    if (!claimed) {
      // The slot was booked or released by a concurrent operation.
      continue;
    }

    const pendingAppointment = await AppointmentModel.findOneAndUpdate(
      { slotId, status: "pending" },
      { $set: { status: "cancelled" } },
      { returnDocument: "after" },
    ).lean();

    if (!pendingAppointment) {
      continue;
    }

    await PaymentModel.updateOne(
      {
        appointmentId: pendingAppointment._id,
        status: "Unpaid",
      },
      { $set: { status: "Failed" } },
    );
  }
}

export async function releaseHeldSlot(slotId: Types.ObjectId): Promise<void> {
  await SlotModel.updateOne(
    { _id: slotId, status: "held" },
    { $set: { status: "open", holdExpiresAt: null } },
  );
}

export async function releaseBookedOrHeldSlot(
  slotId: Types.ObjectId,
): Promise<void> {
  await SlotModel.updateOne(
    { _id: slotId, status: { $in: ["held", "booked"] } },
    { $set: { status: "open", holdExpiresAt: null } },
  );
}

"use client";

import { toast } from "sonner";

import {
  cancelPendingAppointment,
  getApiErrorMessage,
} from "@/lib/api-client";

/**
 * Cancels a patient's pending appointment. Confirmation should be handled by
 * the calling component using an accessible dialog instead of window.confirm.
 */
export async function cancelAppointment(
  appointmentId: string,
): Promise<boolean> {
  try {
    await cancelPendingAppointment(appointmentId);
    toast.success("Appointment cancelled successfully");
    return true;
  } catch (error) {
    toast.error(
      getApiErrorMessage(
        error,
        "Failed to cancel appointment. Please try again.",
      ),
    );
    return false;
  }
}

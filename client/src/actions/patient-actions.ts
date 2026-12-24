"use client";

import { toast } from "sonner";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"
).replace(/\/$/, "");

/**
 * Cancels a patient appointment. Confirmation should be handled by the
 * calling component using an accessible dialog instead of window.confirm.
 */
export async function cancelAppointment(
  appointmentId: string,
): Promise<boolean> {
  try {
    const tokenResponse = await fetch("/api/auth/token", {
      cache: "no-store",
    });
    const tokenBody = (await tokenResponse
      .json()
      .catch(() => null)) as { token?: string } | null;

    if (!tokenResponse.ok || !tokenBody?.token) {
      throw new Error("Session could not be verified");
    }

    const response = await fetch(
      `${API_URL}/api/patients/appointments/${encodeURIComponent(appointmentId)}/cancel`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenBody.token}` },
      },
    );

    if (!response.ok) {
      throw new Error(`Cancel failed (${response.status})`);
    }

    toast.success("Appointment cancelled successfully");
    return true;
  } catch (error) {
    console.error("Cancel appointment error:", error);
    toast.error("Failed to cancel appointment. Please try again.");
    return false;
  }
}

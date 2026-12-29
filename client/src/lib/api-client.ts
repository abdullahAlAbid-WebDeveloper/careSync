import { API_ROUTES } from "@/lib/api-routes";

const rawApiUrl = process.env.NEXT_PUBLIC_API_URL;

if (!rawApiUrl) {
  throw new Error("NEXT_PUBLIC_API_URL must be set in environment variables");
}

export const API_URL = rawApiUrl.replace(/\/$/, "");
console.log(API_URL);

export interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  message?: string;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  bio: string;
  image?: string | null;
}

export function getApiErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export async function apiFetchPublic<T>(path: string): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, { cache: "no-store" });
  } catch {
    throw new Error(
      "We could not reach the CareSync API. Make sure the server is running and try again.",
    );
  }

  const body = (await response
    .json()
    .catch(() => null)) as Partial<ApiEnvelope<T>> | null;

  if (!response.ok || !body || body.success !== true) {
    throw new ApiError(
      body?.message || `Request failed (${response.status})`,
      response.status,
    );
  }

  return body.data as T;
}

async function fetchAccessToken(): Promise<string> {
  const response = await fetch("/api/auth/token", { cache: "no-store" });
  const body = (await response
    .json()
    .catch(() => null)) as { token?: string } | null;

  if (!response.ok || !body?.token) {
    throw new Error(
      "Your session could not be verified. Please sign in again.",
    );
  }

  return body.token;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const token = await fetchAccessToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);

  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new Error(
      "We could not reach the CareSync API. Make sure the server is running and try again.",
    );
  }

  const body = (await response
    .json()
    .catch(() => null)) as Partial<ApiEnvelope<T>> | null;

  if (!response.ok || !body || body.success !== true) {
    throw new ApiError(
      body?.message || `Request failed (${response.status})`,
      response.status,
    );
  }

  return body.data as T;
}

function normalizeProfile(
  data: Partial<UserProfile> | null | undefined,
): UserProfile {
  return {
    name: data?.name ?? "",
    email: data?.email ?? "",
    phone: data?.phone ?? "",
    bio: data?.bio ?? "",
    image: data?.image ?? null,
  };
}

export async function updateMyAvatar(imageUrl: string): Promise<UserProfile> {
  const data = await apiFetch<Partial<UserProfile> | undefined>(API_ROUTES.me, {
    method: "PATCH",
    body: JSON.stringify({ image: imageUrl }),
  });
  return normalizeProfile(data);
}

export async function fetchMyProfile(): Promise<UserProfile> {
  const data = await apiFetch<Partial<UserProfile> | undefined>(API_ROUTES.me);
  return normalizeProfile(data);
}

export async function updateMyProfile(input: {
  name: string;
  phone: string;
  bio: string;
}): Promise<UserProfile> {
  const data = await apiFetch<Partial<UserProfile> | undefined>(API_ROUTES.me, {
    method: "PATCH",
    body: JSON.stringify(input),
  });

  if (!data) {
    throw new Error("The server did not return the updated profile.");
  }

  return normalizeProfile(data);
}

export async function updatePatientProfileInput(input: {
  name: string;
  phone: string;
  bio: string;
}): Promise<UserProfile> {
  const data = await apiFetch<UserProfile | undefined>(
    `${API_ROUTES.patient.base}/profile`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    }
  );

  if (!data) {
    throw new Error("The server did not return the updated profile.");
  }

  return data;
}

export type VerificationStatus = "pending" | "approved" | "rejected";

export interface DoctorProfile {
  id?: string;
  userId?: string;
  departmentId?: string;
  specialty: string;
  clinic: string;
  location: string;
  fee: number;
  registrationNumber: string;
  licenseDocument: string;
  experience: number;
  bio: string | null;
  verificationStatus: VerificationStatus;
  rejectionReason: string | null;
  rating: number;
}

export interface DoctorProfileInput {
  departmentId?: string;
  specialty: string;
  clinic: string;
  location: string;
  fee: number;
  registrationNumber: string;
  licenseDocument: string;
  experience: number;
  bio?: string;
}

export interface DepartmentOption {
  id: string;
  name: string;
}

export async function fetchMyDoctorProfile(): Promise<DoctorProfile> {
  return apiFetch<DoctorProfile>(
    `${API_ROUTES.doctor.base}${API_ROUTES.doctor.me}`,
  );
}

export async function createMyDoctorProfile(
  input: DoctorProfileInput,
): Promise<DoctorProfile> {
  return apiFetch<DoctorProfile>(
    `${API_ROUTES.doctor.base}${API_ROUTES.doctor.me}`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export async function updateMyDoctorProfile(
  input: Partial<DoctorProfileInput>,
): Promise<DoctorProfile> {
  return apiFetch<DoctorProfile>(
    `${API_ROUTES.doctor.base}${API_ROUTES.doctor.me}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export async function fetchDepartments(): Promise<DepartmentOption[]> {
  const data = await apiFetch<{ departments?: DepartmentOption[] } | undefined>(
    API_ROUTES.departments,
  );
  return data?.departments ?? [];
}

export async function fetchDepartmentsPublic(): Promise<DepartmentOption[]> {
  const data = await apiFetchPublic<{
    departments?: DepartmentOption[];
  }>(API_ROUTES.departments);
  return data?.departments ?? [];
}

export type SlotMode = "online" | "in-person";
export type SlotStatus = "open" | "held" | "booked";

export interface Slot {
  id: string;
  doctorId: string;
  doctorName: string;
  clinic: string;
  startAt: string;
  endAt: string;
  startAtDhaka: string;
  endAtDhaka: string;
  timezone: string;
  fee: number;
  mode: SlotMode;
  status: SlotStatus;
  holdExpiresAt: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface SlotInput {
  startAt: string;
  endAt: string;
  mode: SlotMode;
}

export async function fetchMySlots(): Promise<Slot[]> {
  const data = await apiFetch<{ slots?: Slot[] }>(
    `${API_ROUTES.slots.base}${API_ROUTES.slots.me}`,
  );
  return data?.slots ?? [];
}

export async function createSlot(input: SlotInput): Promise<Slot> {
  return apiFetch<Slot>(API_ROUTES.slots.base, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateSlot(
  slotId: string,
  input: Partial<SlotInput>,
): Promise<Slot> {
  return apiFetch<Slot>(
    `${API_ROUTES.slots.base}/${encodeURIComponent(slotId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export async function deleteSlot(slotId: string): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(
    `${API_ROUTES.slots.base}/${encodeURIComponent(slotId)}`,
    { method: "DELETE" },
  );
}

export interface PublicDoctor {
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
}

export async function fetchPublicDoctor(
  doctorId: string,
): Promise<PublicDoctor> {
  return apiFetchPublic<PublicDoctor>(
    `${API_ROUTES.doctor.base}/${encodeURIComponent(doctorId)}`,
  );
}

export async function fetchPublicDoctorSlots(
  doctorId: string,
): Promise<Slot[]> {
  const data = await apiFetchPublic<{ slots?: Slot[] }>(
    `${API_ROUTES.doctor.base}/${encodeURIComponent(
      doctorId,
    )}/slots`,
  );
  return data?.slots ?? [];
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

export interface SavedDoctorsResponse {
  savedDoctors: SavedDoctor[];
  pagination: AdminPagination;
}

export async function fetchSavedDoctors(
  params: { skip?: number; limit?: number } = {},
): Promise<SavedDoctorsResponse> {
  const query = new URLSearchParams();
  if (params.skip !== undefined) query.set("skip", String(params.skip));
  if (params.limit !== undefined) query.set("limit", String(params.limit));

  const queryString = query.toString();
  return apiFetch<SavedDoctorsResponse>(
    `${API_ROUTES.patient.base}${API_ROUTES.patient.savedDoctors}${
      queryString ? `?${queryString}` : ""
    }`,
  );
}

export async function saveDoctor(doctorId: string): Promise<SavedDoctor> {
  return apiFetch<SavedDoctor>(
    `${API_ROUTES.patient.base}${API_ROUTES.patient.savedDoctors}`,
    {
      method: "POST",
      body: JSON.stringify({ doctorId }),
    },
  );
}

export async function unsaveDoctor(
  doctorId: string,
): Promise<{ doctorId: string }> {
  return apiFetch<{ doctorId: string }>(
    `${API_ROUTES.patient.base}${API_ROUTES.patient.savedDoctors}/${encodeURIComponent(
      doctorId,
    )}`,
    { method: "DELETE" },
  );
}

export async function isDoctorSaved(doctorId: string): Promise<boolean> {
  const limit = 50;
  let skip = 0;

  for (;;) {
    const data = await fetchSavedDoctors({ skip, limit });

    if (data.savedDoctors.some((doctor) => doctor.id === doctorId)) {
      return true;
    }

    skip += limit;
    if (
      data.savedDoctors.length === 0 ||
      skip >= data.pagination.total
    ) {
      return false;
    }
  }
}

export type AppointmentStatus =
  | "pending"
  | "confirmed"
  | "in-progress"
  | "completed"
  | "cancelled";

export type AttendanceStatus = "pending" | "present" | "absent";

export interface Appointment {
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
  mode: SlotMode;
  status: AppointmentStatus;
  symptoms: string | null;
  attendance: AttendanceStatus;
  prescription: string | null;
  consultationNotes: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface DoctorQueueHistoryItem {
  id: string;
  startAt: string;
  startAtDhaka: string;
  status: AppointmentStatus;
  symptoms: string | null;
  prescription: string | null;
}

export interface DoctorQueueEntry extends Appointment {
  patientName: string;
  patientEmail: string;
  patientPhone: string | null;
  history: DoctorQueueHistoryItem[];
}

export async function fetchDoctorQueue(): Promise<DoctorQueueEntry[]> {
  const data = await apiFetch<{ queue?: DoctorQueueEntry[] }>(
    `${API_ROUTES.doctor.base}${API_ROUTES.doctor.me}${API_ROUTES.doctor.queue}`,
  );
  return data?.queue ?? [];
}

export async function updateDoctorQueueEntry(
  appointmentId: string,
  input: {
    status?: "in-progress" | "completed";
    attendance?: "present" | "absent";
    prescription?: string;
    consultationNotes?: string;
  },
): Promise<Appointment> {
  return apiFetch<Appointment>(
    `${API_ROUTES.doctor.base}${API_ROUTES.doctor.me}${
      API_ROUTES.doctor.queue
    }/${encodeURIComponent(appointmentId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export interface PrescriptionMedicine {
  name: string;
  dose: string;
  frequency: string;
  duration: string;
}

export interface DoctorPrescription {
  id: string;
  appointmentId: string;
  diagnosis: string;
  medicines: PrescriptionMedicine[];
  notes: string | null;
  issuedAt: string;
  issuedBy: string;
}

export interface DoctorPrescriptionVisit {
  appointmentId: string;
  patientName: string;
  patientEmail: string;
  patientPhone: string | null;
  startAt: string;
  startAtDhaka: string;
  endAt: string;
  endAtDhaka: string;
  mode: SlotMode;
  status: AppointmentStatus;
  attendance: AttendanceStatus;
  fee: number;
  clinic: string;
  doctorName: string;
  symptoms: string | null;
  canPrescribe: boolean;
  prescription: DoctorPrescription | null;
}

export async function fetchDoctorPrescriptions(): Promise<
  DoctorPrescriptionVisit[]
> {
  const data = await apiFetch<{ visits?: DoctorPrescriptionVisit[] }>(
    `${API_ROUTES.doctor.base}${API_ROUTES.doctor.me}${API_ROUTES.doctor.prescriptions}`,
  );
  return data?.visits ?? [];
}

export async function createDoctorPrescription(input: {
  appointmentId: string;
  diagnosis: string;
  medicines: PrescriptionMedicine[];
  notes?: string;
}): Promise<DoctorPrescription> {
  return apiFetch<DoctorPrescription>(
    `${API_ROUTES.doctor.base}${API_ROUTES.doctor.me}${API_ROUTES.doctor.prescriptions}`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export type PaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "cancelled"
  | "refunded";

export interface Payment {
  id: string;
  appointmentId: string;
  slotId: string;
  patientId: string;
  doctorId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  transactionId: string;
  paymentUrl: string | null;
  createdAt: string;
  paidAt: string | null;
}

export interface BookingPaymentResult extends Appointment {
  appointment: Appointment;
  payment: Payment;
  paymentUrl: string;
}

export interface PaymentStatusResponse {
  payment: Payment;
  holdExpiresAt: string | null;
}

export interface PatientPayment {
  id: string;
  appointmentId: string;
  transactionId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  createdAt: string;
  paidAt: string | null;
  receiptUrl: string | null;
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

export async function bookAppointment(
  slotId: string,
  symptoms?: string,
): Promise<BookingPaymentResult> {
  return apiFetch<BookingPaymentResult>(API_ROUTES.appointments.base, {
    method: "POST",
    body: JSON.stringify({
      slotId,
      ...(symptoms?.trim() ? { symptoms: symptoms.trim() } : {}),
    }),
  });
}

export async function cancelPendingAppointment(
  appointmentId: string,
): Promise<{ id: string; status: "cancelled" }> {
  return apiFetch<{ id: string; status: "cancelled" }>(
    `${API_ROUTES.patient.base}${API_ROUTES.patient.appointments}/${encodeURIComponent(
      appointmentId,
    )}/cancel`,
    { method: "POST" },
  );
}

export async function fetchPaymentStatus(
  paymentId: string,
): Promise<PaymentStatusResponse> {
  return apiFetch<PaymentStatusResponse>(
    `/api/payments/status/${encodeURIComponent(paymentId)}`,
  );
}

export async function fetchPaymentReceipt(
  paymentId: string,
): Promise<PatientPaymentReceipt> {
  return apiFetch<PatientPaymentReceipt>(
    `${API_ROUTES.patient.base}${API_ROUTES.patient.payments}/${encodeURIComponent(
      paymentId,
    )}/receipt`,
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function downloadPaymentReceipt(
  paymentId: string,
): Promise<void> {
  const receipt = await fetchPaymentReceipt(paymentId);
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>CareSync Receipt ${escapeHtml(receipt.receiptNumber)}</title>
<style>
  body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #0f172a; margin: 0; padding: 40px; background: #f8fafc; }
  .receipt { max-width: 640px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px; }
  h1 { margin: 0 0 4px; font-size: 22px; color: #0f766e; }
  .muted { color: #64748b; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; margin-top: 24px; font-size: 14px; }
  td { padding: 10px 0; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
  td:first-child { color: #64748b; width: 40%; }
  td:last-child { font-weight: 600; text-align: right; }
  .total { font-size: 18px; color: #0f766e; }
  .foot { margin-top: 24px; font-size: 12px; color: #94a3b8; }
  @media print { body { background: #fff; padding: 0; } .receipt { border: 0; padding: 0; } }
</style>
</head>
<body>
  <div class="receipt">
    <h1>CareSync</h1>
    <p class="muted">Payment receipt · ${escapeHtml(receipt.receiptNumber)}</p>
    <table>
      <tr><td>Patient</td><td>${escapeHtml(receipt.patient.name)}</td></tr>
      <tr><td>Email</td><td>${escapeHtml(receipt.patient.email)}</td></tr>
      <tr><td>Doctor</td><td>${escapeHtml(receipt.doctorName)}</td></tr>
      <tr><td>Clinic</td><td>${escapeHtml(receipt.clinic)}</td></tr>
      <tr><td>Appointment</td><td>${escapeHtml(receipt.appointmentDate)}</td></tr>
      <tr><td>Transaction ID</td><td>${escapeHtml(receipt.transactionId)}</td></tr>
      <tr><td>Paid at</td><td>${escapeHtml(new Date(receipt.paidAt).toLocaleString())}</td></tr>
      <tr><td>Status</td><td>${escapeHtml(receipt.status)}</td></tr>
      <tr><td>Amount</td><td class="total">${escapeHtml(receipt.currency)} ${receipt.amount.toFixed(2)}</td></tr>
    </table>
    <p class="foot">This receipt confirms payment for your CareSync consultation.</p>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `caresync-receipt-${receipt.receiptNumber}.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function fetchMyAppointments(): Promise<{
  appointments: Appointment[];
  pagination: AdminPagination;
}> {
  return apiFetch<{
    appointments: Appointment[];
    pagination: AdminPagination;
  }>(`${API_ROUTES.appointments.base}${API_ROUTES.appointments.me}`);
}

export type AppRole = "patient" | "doctor" | "admin";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AppRole;
  status: "active" | "suspended";
  phone?: string;
}

export interface AdminPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  skip: number;
}

export interface AdminUsersResponse {
  users: AdminUser[];
  pagination: AdminPagination;
}

export async function fetchAdminUsers(params: {
  search?: string;
  skip?: number;
  limit?: number;
}): Promise<AdminUsersResponse> {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.skip !== undefined) query.set("skip", String(params.skip));
  if (params.limit !== undefined) query.set("limit", String(params.limit));

  const queryString = query.toString();
  return apiFetch<AdminUsersResponse>(
    `${API_ROUTES.admin.base}${API_ROUTES.admin.users}${
      queryString ? `?${queryString}` : ""
    }`,
  );
}

export async function updateAdminUserRole(
  userId: string,
  role: AppRole,
): Promise<AdminUser> {
  return apiFetch<AdminUser>(
    `${API_ROUTES.admin.base}${API_ROUTES.admin.users}/${encodeURIComponent(
      userId,
    )}/role`,
    {
      method: "PATCH",
      body: JSON.stringify({ role }),
    },
  );
}

export interface AdminApplication {
  id: string;
  userId: string;
  specialty: string;
  clinic: string;
  location: string;
  fee: number;
  registrationNumber: string;
  licenseDocument: string;
  experience: number;
  bio: string | null;
  verificationStatus: VerificationStatus;
  rejectionReason: string | null;
  rating: number;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    status: string;
  } | null;
  department: { id: string; name: string } | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminApplicationsResponse {
  applications: AdminApplication[];
  pagination: AdminPagination;
}

export async function fetchAdminApplications(params: {
  status?: VerificationStatus;
  skip?: number;
  limit?: number;
} = {}): Promise<AdminApplicationsResponse> {
  const query = new URLSearchParams();
  if (params.status) query.set("status", params.status);
  if (params.skip !== undefined) query.set("skip", String(params.skip));
  if (params.limit !== undefined) query.set("limit", String(params.limit));

  const queryString = query.toString();
  return apiFetch<AdminApplicationsResponse>(
    `${API_ROUTES.admin.base}${API_ROUTES.admin.doctors}${
      queryString ? `?${queryString}` : ""
    }`,
  );
}

export async function approveAdminApplication(
  applicationId: string,
): Promise<DoctorProfile> {
  return apiFetch<DoctorProfile>(
    `${API_ROUTES.admin.base}/doctors/${encodeURIComponent(
      applicationId,
    )}/approve`,
    { method: "PATCH" },
  );
}

export async function rejectAdminApplication(
  applicationId: string,
  reason: string,
): Promise<DoctorProfile> {
  return apiFetch<DoctorProfile>(
    `${API_ROUTES.admin.base}/doctors/${encodeURIComponent(
      applicationId,
    )}/reject`,
    {
      method: "PATCH",
      body: JSON.stringify({ reason }),
    },
  );
}

export interface AdminDepartment {
  id: string;
  name: string;
  description: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export async function fetchAdminDepartments(): Promise<AdminDepartment[]> {
  const data = await apiFetch<{
    departments?: AdminDepartment[];
  }>(API_ROUTES.departments);
  return data?.departments ?? [];
}

export async function createAdminDepartment(input: {
  name: string;
  description?: string;
}): Promise<AdminDepartment> {
  return apiFetch<AdminDepartment>(API_ROUTES.departments, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateAdminDepartment(
  departmentId: string,
  input: { name?: string; description?: string },
): Promise<AdminDepartment> {
  return apiFetch<AdminDepartment>(
    `${API_ROUTES.departments}/${encodeURIComponent(departmentId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export async function deleteAdminDepartment(
  departmentId: string,
): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(
    `${API_ROUTES.departments}/${encodeURIComponent(departmentId)}`,
    { method: "DELETE" },
  );
}

export interface AdminBooking extends Appointment {
  patientName: string;
  patientEmail: string;
}

export async function fetchAdminBookings(params: {
  search?: string;
  status?: AppointmentStatus;
  skip?: number;
  limit?: number;
}): Promise<{ bookings: AdminBooking[]; pagination: AdminPagination }> {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.status) query.set("status", params.status);
  if (params.skip !== undefined) query.set("skip", String(params.skip));
  if (params.limit !== undefined) query.set("limit", String(params.limit));

  const queryString = query.toString();
  return apiFetch<{
    bookings: AdminBooking[];
    pagination: AdminPagination;
  }>(
    `${API_ROUTES.admin.base}${API_ROUTES.admin.bookings}${
      queryString ? `?${queryString}` : ""
    }`,
  );
}

export async function cancelAdminBooking(
  bookingId: string,
): Promise<{ id: string; status: "cancelled" }> {
  return apiFetch<{ id: string; status: "cancelled" }>(
    `${API_ROUTES.admin.base}${API_ROUTES.admin.bookings}/${encodeURIComponent(
      bookingId,
    )}/cancel`,
    { method: "POST" },
  );
}

export type AdminTransactionStatus =
  | "pending"
  | "completed"
  | "failed"
  | "cancelled"
  | "refunded";

export interface AdminTransaction {
  id: string;
  appointmentId: string;
  patientId: string;
  doctorId: string;
  patientName: string;
  doctorName: string;
  amount: number;
  status: AdminTransactionStatus;
  transactionId: string;
  date: string;
  type: "appointment";
}

export async function fetchAdminTransactions(params: {
  search?: string;
  skip?: number;
  limit?: number;
}): Promise<{
  transactions: AdminTransaction[];
  pagination: AdminPagination;
}> {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.skip !== undefined) query.set("skip", String(params.skip));
  if (params.limit !== undefined) query.set("limit", String(params.limit));

  const queryString = query.toString();
  return apiFetch<{
    transactions: AdminTransaction[];
    pagination: AdminPagination;
  }>(
    `${API_ROUTES.admin.base}${API_ROUTES.admin.transactions}${
      queryString ? `?${queryString}` : ""
    }`,
  );
}

export async function refundAdminTransaction(
  transactionId: string,
): Promise<{ id: string; status: "refunded" }> {
  return apiFetch<{ id: string; status: "refunded" }>(
    `${API_ROUTES.admin.base}${
      API_ROUTES.admin.transactions
    }/${encodeURIComponent(transactionId)}/refund`,
    { method: "POST" },
  );
}

export interface MonthlyTrend {
  month: string;
  year: number;
  appointments: number;
  revenue: number;
}

export interface AnalyticsData {
  totalAppointments: number;
  appointmentsByStatus: Record<AppointmentStatus, number>;
  totalRevenue: number;
  monthlyTrends: MonthlyTrend[];
  prescriptionRate: number;
  averageConsultationDuration: number;
  averageRating: number;
}

export async function fetchDoctorAnalytics(): Promise<AnalyticsData> {
  return apiFetch<AnalyticsData>(API_ROUTES.analytics.doctor);
}

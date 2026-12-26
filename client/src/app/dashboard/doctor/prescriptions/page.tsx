"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  createDoctorPrescription,
  fetchDoctorPrescriptions,
  getApiErrorMessage,
  type AppointmentStatus,
  type AttendanceStatus,
  type DoctorPrescription,
  type DoctorPrescriptionVisit,
  type PrescriptionMedicine,
} from "@/lib/api-client";

const blankMedicine = (): PrescriptionMedicine => ({
  name: "",
  dose: "",
  frequency: "",
  duration: "",
});

const fieldClass =
  "flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

function formatLabel(value: string): string {
  return value.replace(/(^|-)([a-z])/g, (_, separator: string, letter: string) => {
    return separator + letter.toUpperCase();
  });
}

function statusClass(status: AppointmentStatus): string {
  switch (status) {
    case "in-progress":
      return "bg-teal-100 text-teal-800";
    case "confirmed":
      return "bg-blue-100 text-blue-800";
    case "pending":
      return "bg-amber-100 text-amber-800";
    case "completed":
      return "bg-green-100 text-green-800";
    default:
      return "bg-red-100 text-red-800";
  }
}

function attendanceClass(attendance: AttendanceStatus): string {
  if (attendance === "present") return "bg-green-100 text-green-800";
  if (attendance === "absent") return "bg-red-100 text-red-800";
  return "bg-slate-100 text-slate-700";
}

function formatIssuedDate(value: string): string {
  return new Date(value).toLocaleDateString("en-GB", {
    dateStyle: "medium",
    timeZone: "Asia/Dhaka",
  });
}

function downloadNotes(
  visit: DoctorPrescriptionVisit,
  prescription: DoctorPrescription,
): void {
  const safeName = visit.patientName
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  const lines = [
    "CareSync prescription and consultation notes",
    "============================================",
    `Patient: ${visit.patientName}`,
    `Email: ${visit.patientEmail || "Not provided"}`,
    `Phone: ${visit.patientPhone || "Not provided"}`,
    `Schedule: ${visit.startAtDhaka} to ${visit.endAtDhaka}`,
    `Doctor: ${visit.doctorName}`,
    `Clinic: ${visit.clinic}`,
    `Mode: ${visit.mode}`,
    `Status: ${formatLabel(visit.status)}`,
    `Attendance: ${formatLabel(visit.attendance)}`,
    `Issued: ${formatIssuedDate(prescription.issuedAt)}`,
    "",
    "Symptoms / reason for visit:",
    visit.symptoms || "Not provided",
    "",
    "Diagnosis:",
    prescription.diagnosis,
    "",
    "Medicines:",
    ...prescription.medicines.map(
      (medicine, index) =>
        `${index + 1}. ${medicine.name} - ${medicine.dose}, ${medicine.frequency}, ${medicine.duration}`,
    ),
    "",
    "Advice and consultation notes:",
    prescription.notes || "No consultation notes recorded",
  ];

  const blob = new Blob([lines.join("\n")], {
    type: "text/plain;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `prescription-${safeName || "patient"}-${visit.appointmentId.slice(
    -6,
  )}.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function PrescriptionsPage() {
  const [visits, setVisits] = useState<DoctorPrescriptionVisit[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [diagnosis, setDiagnosis] = useState("");
  const [medicines, setMedicines] = useState<PrescriptionMedicine[]>([
    blankMedicine(),
  ]);
  const [notes, setNotes] = useState("");
  const [review, setReview] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetchDoctorPrescriptions()
      .then((data) => {
        if (cancelled) return;
        setVisits(data);
        setSelectedId((currentId) => {
          if (
            currentId &&
            data.some((visit) => visit.appointmentId === currentId)
          ) {
            return currentId;
          }
          return data[0]?.appointmentId ?? null;
        });
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        const message = getApiErrorMessage(
          caughtError,
          "Failed to load prescriptions.",
        );
        setError(message);
        toast.error(message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const selected =
    visits?.find((visit) => visit.appointmentId === selectedId) ?? null;

  function refresh() {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }

  function selectVisit(visit: DoctorPrescriptionVisit) {
    setSelectedId(visit.appointmentId);
    setDiagnosis("");
    setMedicines([blankMedicine()]);
    setNotes("");
    setReview(false);
  }

  function updateMedicine(
    index: number,
    key: keyof PrescriptionMedicine,
    value: string,
  ) {
    setMedicines((current) =>
      current.map((medicine, medicineIndex) =>
        medicineIndex === index ? { ...medicine, [key]: value } : medicine,
      ),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;

    const trimmedDiagnosis = diagnosis.trim();
    const cleanedMedicines = medicines.map((medicine) => ({
      name: medicine.name.trim(),
      dose: medicine.dose.trim(),
      frequency: medicine.frequency.trim(),
      duration: medicine.duration.trim(),
    }));

    if (!trimmedDiagnosis) {
      toast.error("Diagnosis is required.");
      return;
    }

    if (
      cleanedMedicines.some(
        (medicine) =>
          !medicine.name ||
          !medicine.dose ||
          !medicine.frequency ||
          !medicine.duration,
      )
    ) {
      toast.error("Complete every medicine row before continuing.");
      return;
    }

    if (!review) {
      setReview(true);
      return;
    }

    setSaving(true);
    try {
      await createDoctorPrescription({
        appointmentId: selected.appointmentId,
        diagnosis: trimmedDiagnosis,
        medicines: cleanedMedicines,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      toast.success("Prescription issued.");
      setReview(false);
      setDiagnosis("");
      setMedicines([blankMedicine()]);
      setNotes("");
      refresh();
    } catch (caughtError: unknown) {
      toast.error(
        getApiErrorMessage(caughtError, "Failed to issue prescription."),
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading && visits === null) {
    return (
      <div className="space-y-4 pt-6" aria-busy="true" aria-live="polite">
        <h2 className="text-xl font-medium text-slate-600">Prescriptions</h2>
        <p className="text-sm text-slate-500">Loading prescriptions...</p>
        <div className="space-y-2">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-14 animate-pulse rounded-md bg-slate-100"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error && visits === null) {
    return (
      <div className="pt-6">
        <h2 className="mb-4 text-xl font-medium text-slate-600">
          Prescriptions
        </h2>
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <p>{error}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={refresh}
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-6">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-medium text-slate-600">Prescriptions</h2>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={loading}
          onClick={refresh}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </Button>
      </div>
      <p className="mb-4 text-sm text-slate-500">
        Review your visits, issue digital prescriptions and download
        consultation notes.
      </p>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {visits && visits.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          <p>No visits available yet. Booked appointments will appear here.</p>
          <Link
            href="/dashboard/doctor/patient-queue"
            className="mt-2 inline-block font-medium text-teal-700 underline"
          >
            Go to Patient Queue
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
          <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
            {(visits ?? []).map((visit) => (
              <li key={visit.appointmentId}>
                <button
                  type="button"
                  onClick={() => selectVisit(visit)}
                  disabled={saving}
                  aria-current={visit.appointmentId === selectedId}
                  className={`w-full border-l-4 px-4 py-3 text-left transition-colors disabled:opacity-60 ${
                    visit.appointmentId === selectedId
                      ? "border-teal-600 bg-teal-50"
                      : "border-transparent hover:bg-slate-50"
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-700">
                      {visit.patientName}
                    </span>
                    <span
                      className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${statusClass(
                        visit.status,
                      )}`}
                    >
                      {formatLabel(visit.status)}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    {visit.startAtDhaka} · {visit.mode}
                  </span>
                  <span className="mt-1 block text-xs text-slate-400">
                    {visit.prescription
                      ? "Prescription issued"
                      : visit.canPrescribe
                        ? "Ready for prescription"
                        : "Not started"}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {selected ? (
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-xl font-semibold text-slate-800">
                    {selected.patientName}
                  </h3>
                  <p className="text-sm text-slate-500">
                    {selected.patientEmail || "No email"}
                  </p>
                  {selected.patientPhone && (
                    <p className="text-sm text-slate-500">
                      {selected.patientPhone}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusClass(
                      selected.status,
                    )}`}
                  >
                    {formatLabel(selected.status)}
                  </span>
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${attendanceClass(
                      selected.attendance,
                    )}`}
                  >
                    Attendance: {formatLabel(selected.attendance)}
                  </span>
                  {selected.prescription && (
                    <span className="inline-flex rounded-full bg-teal-100 px-2.5 py-1 text-xs font-medium text-teal-800">
                      Prescription issued
                    </span>
                  )}
                </div>
              </div>

              <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-slate-400">Schedule</dt>
                  <dd className="mt-1 text-slate-700">
                    {selected.startAtDhaka} to {selected.endAtDhaka}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Mode</dt>
                  <dd className="mt-1 text-slate-700">{selected.mode}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Clinic</dt>
                  <dd className="mt-1 text-slate-700">{selected.clinic}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Fee</dt>
                  <dd className="mt-1 text-slate-700">{selected.fee} BDT</dd>
                </div>
              </dl>

              <div className="mt-5 rounded-md border border-slate-200 p-4">
                <h4 className="text-sm font-medium text-slate-700">
                  Symptoms / reason for visit
                </h4>
                <p className="mt-1 whitespace-pre-line text-sm text-slate-600">
                  {selected.symptoms || "No symptoms provided."}
                </p>
              </div>

              {selected.prescription ? (
                <div className="mt-6 border-t border-slate-200 pt-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-medium text-slate-500">
                        Diagnosis
                      </h4>
                      <p className="mt-1 text-base font-semibold text-slate-800">
                        {selected.prescription.diagnosis}
                      </p>
                      <p className="text-xs text-slate-400">
                        Issued{" "}
                        {formatIssuedDate(selected.prescription.issuedAt)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (selected.prescription) {
                          downloadNotes(selected, selected.prescription);
                        }
                      }}
                    >
                      Download Notes
                    </Button>
                  </div>

                  <div className="mt-4">
                    <h4 className="text-sm font-medium text-slate-700">
                      Medicines
                    </h4>
                    <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-600">
                      {selected.prescription.medicines.map(
                        (medicine, index) => (
                          <li key={`${medicine.name}-${index}`}>
                            <span className="font-medium text-slate-700">
                              {medicine.name}
                            </span>{" "}
                            - {medicine.dose}, {medicine.frequency},{" "}
                            {medicine.duration}
                          </li>
                        ),
                      )}
                    </ol>
                  </div>

                  <div className="mt-4">
                    <h4 className="text-sm font-medium text-slate-700">
                      Advice and consultation notes
                    </h4>
                    <p className="mt-1 whitespace-pre-line text-sm text-slate-600">
                      {selected.prescription.notes ||
                        "No consultation notes recorded."}
                    </p>
                  </div>
                </div>
              ) : selected.canPrescribe ? (
                <form
                  onSubmit={handleSubmit}
                  className="mt-6 border-t border-slate-200 pt-5"
                >
                  <h4 className="text-sm font-medium text-slate-700">
                    Issue prescription
                  </h4>
                  <fieldset
                    disabled={review || saving}
                    className="mt-3 space-y-4"
                  >
                    <div>
                      <label
                        htmlFor="prescription-diagnosis"
                        className="mb-1 block text-sm font-medium text-slate-700"
                      >
                        Diagnosis
                      </label>
                      <input
                        id="prescription-diagnosis"
                        required
                        maxLength={300}
                        value={diagnosis}
                        onChange={(event) => setDiagnosis(event.target.value)}
                        placeholder="e.g. Stable angina, follow-up"
                        className={fieldClass}
                      />
                    </div>

                    <div className="space-y-2">
                      <p className="text-sm font-medium text-slate-700">
                        Medicines
                      </p>
                      {medicines.map((medicine, index) => (
                        <div
                          key={index}
                          className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"
                        >
                          {(
                            [
                              ["name", "Medicine name"],
                              ["dose", "Dose"],
                              ["frequency", "Frequency"],
                              ["duration", "Duration"],
                            ] as const
                          ).map(([key, placeholder]) => (
                            <input
                              key={key}
                              required
                              maxLength={120}
                              aria-label={`Medicine ${index + 1} ${key}`}
                              placeholder={placeholder}
                              value={medicine[key]}
                              onChange={(event) =>
                                updateMedicine(index, key, event.target.value)
                              }
                              className={fieldClass}
                            />
                          ))}
                          {medicines.length > 1 && (
                            <button
                              type="button"
                              className="text-left text-xs font-medium text-red-600 hover:underline"
                              onClick={() =>
                                setMedicines((current) =>
                                  current.filter(
                                    (_, medicineIndex) =>
                                      medicineIndex !== index,
                                  ),
                                )
                              }
                            >
                              Remove medicine
                            </button>
                          )}
                        </div>
                      ))}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={medicines.length >= 20}
                        onClick={() =>
                          setMedicines((current) => [
                            ...current,
                            blankMedicine(),
                          ])
                        }
                      >
                        Add Medicine
                      </Button>
                    </div>

                    <div>
                      <label
                        htmlFor="prescription-notes"
                        className="mb-1 block text-sm font-medium text-slate-700"
                      >
                        Advice and consultation notes
                      </label>
                      <textarea
                        id="prescription-notes"
                        rows={4}
                        maxLength={3000}
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                        placeholder="Advice, follow-up plan and any other notes..."
                        className={`${fieldClass} min-h-24`}
                      />
                    </div>
                  </fieldset>

                  {review && (
                    <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                      Check every medicine and dose for{" "}
                      {selected.patientName}. An issued prescription cannot be
                      edited.
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button
                      type="submit"
                      size="sm"
                      disabled={saving || selected.prescription !== null}
                      className="bg-teal-700 text-white hover:bg-teal-800"
                    >
                      {saving
                        ? "Issuing..."
                        : review
                          ? "Confirm and Issue"
                          : "Review Prescription"}
                    </Button>
                    {review && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={saving}
                        onClick={() => setReview(false)}
                      >
                        Edit
                      </Button>
                    )}
                  </div>
                </form>
              ) : (
                <div className="mt-6 rounded-md border border-dashed border-slate-300 p-4 text-sm text-slate-500">
                  <p>
                    Start this consultation from the Patient Queue before
                    issuing a prescription.
                  </p>
                  <Link
                    href="/dashboard/doctor/patient-queue"
                    className="mt-2 inline-block font-medium text-teal-700 underline"
                  >
                    Open Patient Queue
                  </Link>
                </div>
              )}
            </section>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              Select a visit to view or issue a prescription.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

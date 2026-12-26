"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api-client";

// Types
type Medicine = { name: string; dose: string; frequency: string; duration: string };
type Prescription = {
  diagnosis: string;
  medicines: Medicine[];
  notes?: string;
  issuedAt: string;
};
type Visit = {
  _id: string;
  patientName: string;
  patientEmail: string;
  patientPhone: string;
  startTime: string;
  startAtDhaka: string;
  endAtDhaka: string;
  mode: "online" | "in-person";
  status: "pending" | "confirmed" | "in-progress" | "completed" | "cancelled";
  fee: number;
  prescription: Prescription | null;
  symptoms: string | null;
  clinic: string;
  doctorName: string;
};

const URL_BASE = "/api/doctors/me/prescriptions";
const blank = (): Medicine => ({ name: "", dose: "", frequency: "", duration: "" });
const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { dateStyle: "medium" });
const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const field = "w-full rounded-md border bg-background p-2 text-sm";
const button = "rounded-md border px-4 py-2 text-sm font-medium disabled:opacity-50";

function download(v: Visit, p: Prescription) {
  const safeName = v.patientName
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  const lines = [
    "CareSync consultation notes",
    "============================",
    `Patient: ${v.patientName}`,
    `Email: ${v.patientEmail || "Not provided"}`,
    `Phone: ${v.patientPhone || "Not provided"}`,
    `Schedule: ${v.startAtDhaka} - ${v.endAtDhaka}`,
    `Doctor: ${v.doctorName}`,
    `Clinic: ${v.clinic}`,
    `Mode: ${v.mode}`,
    `Status: ${v.status}`,
    `Attendance: ${v.attendance || "Not recorded"}`,
    "",
    "Symptoms / reason for visit:",
    v.symptoms || "Not provided",
    "",
    "Diagnosis:",
    p.diagnosis || "No diagnosis recorded",
    "",
    "Prescription:",
    ...p.medicines.map((m, i) => `${i + 1}. ${m.name}, ${m.dose}, ${m.frequency}, ${m.duration}`),
    "",
    p.notes || "No consultation notes recorded",
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `consultation-notes-${safeName || "patient"}-${v._id.slice(0, 8)}.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function PrescriptionsPage() {
  const [prescriptions, setPrescriptions] = useState<{
    id: string;
    appointmentId: string;
    patientName: string;
    patientEmail: string;
    patientPhone: string | null;
    diagnosis: string;
    medicines: Medicine[];
    notes?: string;
    issuedAt: string;
    issuedBy: string;
  }[] | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [medicines, setMedicines] = useState<Medicine[]>([blank()]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [review, setReview] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setError("");
      const data = await apiFetch<{
        prescriptions: {
          id: string;
          appointmentId: string;
          patientName: string;
          patientEmail: string;
          patientPhone: string | null;
          diagnosis: string;
          medicines: Medicine[];
          notes?: string;
          issuedAt: string;
          issuedBy: string;
        }[];
        total: number;
      }>(URL_BASE);
      setPrescriptions(data.prescriptions);
    } catch (e) {
      setError(message(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const prescription = prescriptions?.find((p) => p.appointmentId === selectedId);

  function choose(id: string) {
    setSelectedId(id);
    setDiagnosis("");
    setMedicines([blank()]);
    setNotes("");
    setReview(false);
    setError("");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!review) return setReview(true);
    setSaving(true);
    setError("");
    try {
      await apiFetch(URL_BASE, {
        method: "POST",
        body: JSON.stringify({
          appointmentId: selectedId,
          diagnosis,
          medicines,
          notes,
        }),
      });
      setReview(false);
      await load();
    } catch (err) {
      setError(message(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-4xl p-4 md:p-8">
      <h1 className="text-2xl font-semibold">Prescriptions</h1>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error} {!prescriptions && <button className="underline" onClick={() => void load()}>Try again</button>}
        </p>
      )}
      {!prescriptions ? (
        !error && <p role="status" className="mt-4">Loading prescriptions…</p>
      ) : prescriptions.length === 0 ? (
        <p className="mt-4">Start a visit from the queue to write a prescription.</p>
      ) : (
        <>
          <label className="mt-5 block text-sm font-medium">
            Visit
            <select value={selectedId} onChange={(e) => choose(e.target.value)} disabled={saving} className={field}>
              <option value="">Choose a patient visit</option>
              {prescriptions.map((p) => (
                <option key={p.appointmentId} value={p.appointmentId}>
                  {p.patientName}, {date(p.issuedAt)} ({p.diagnosis ? "diagnosed" : "no diagnosis"})
                </option>
              ))}
            </select>
          </label>

          {prescription ? (
            <section className="mt-6 rounded-lg border p-5">
              <h2 className="text-lg font-semibold">{prescription.diagnosis}</h2>
              <p className="text-sm text-muted-foreground">Issued {date(prescription.issuedAt)}</p>
              <ol className="mt-3 list-decimal pl-5">
                {prescription.medicines.map((m, i) => (
                  <li key={i}>{m.name}, {m.dose}, {m.frequency}, {m.duration}</li>
                ))}
              </ol>
              <p className="mt-3 whitespace-pre-wrap">{prescription.notes || "No consultation notes recorded"}</p>
              <button className={`${button} mt-4`} onClick={() => download({
                ...prescription,
                patientName: prescriptions?.find(p => p.appointmentId === selectedId)?.patientName || "Patient",
                patientEmail: prescriptions?.find(p => p.appointmentId === selectedId)?.patientEmail || "",
                patientPhone: prescriptions?.find(p => p.appointmentId === selectedId)?.patientPhone || "",
                startAtDhaka: "",
                endAtDhaka: "",
                mode: "in-person",
                status: "completed",
                symptoms: "",
                clinic: "",
                doctorName: "",
              } as Visit})}>
                Download notes
              </button>
            </section>
          ) : prescription ? (
            <form onSubmit={submit} className="mt-6">
              <fieldset disabled={review || saving} className="space-y-4">
                <label className="block text-sm font-medium">
                  Diagnosis
                  <input required maxLength={300} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} className={field} />
                </label>
                {medicines.map((m, i) => (
                  <div key={i} className="grid gap-2 sm:grid-cols-4">
                    {(["name", "dose", "frequency", "duration"] as const).map((key) => (
                      <input
                        key={key}
                        required
                        maxLength={100}
                        aria-label={`Medicine ${i + 1} ${key}`}
                        placeholder={key === "name" ? "Medicine name" : key[0].toUpperCase() + key.slice(1)}
                        value={m[key]}
                        onChange={(e) => setMedicines(medicines.map((x, j) => (j === i ? { ...x, [key]: e.target.value } : x)))}
                        className={field}
                      />
                    ))}
                    {medicines.length > 1 && (
                      <button type="button" className="text-left text-sm text-red-600" onClick={() => setMedicines(medicines.filter((_, j) => j !== i))}>
                        Remove medicine
                      </button>
                    )}
                  </div>
                ))}
                <button type="button" className={button} onClick={() => setMedicines([...medicines, blank()])}>
                  Add medicine
                </button>
                <label className="block text-sm font-medium">
                  Advice and consultation notes
                  <textarea rows={4} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} className={field} />
                </label>
              </fieldset>
              {review && (
                <p className="mt-4 text-sm font-medium">
                  Check every medicine and dose for {prescription?.patientName || "patient"}. An issued prescription cannot be edited.
                </p>
              )}
              <div className="mt-4 flex gap-3">
                <button disabled={saving} className={`${button} bg-teal-700 text-white`}>
                  {saving ? "Issuing…" : review ? "Confirm and issue" : "Review prescription"}
                </button>
                {review && (
                  <button type="button" disabled={saving} className={button} onClick={() => setReview(false)}>
                    Edit
                  </button>
                )}
              </div>
            </form>
          ) : null}
        </>
      )}
    </main>
  );
}
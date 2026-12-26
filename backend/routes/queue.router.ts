import { Router, type Request, type Response, type NextFunction } from "express";
import mongoose from "mongoose";

// Match these to your models
const Appointments = () => mongoose.model("Appointment");
const DOCTOR_FIELD = "doctorId"; // holds the doctor's USER id
const PATIENT_FIELD = "patientId"; // patient's user id
const TIME_FIELD = "startTime"; // a Date stored on the appointment
const USER_COLLECTION = "user"; // Better Auth default

// Current status -> statuses it may change to
const PREVIOUS: Record<string, string> = {
  in_progress: "confirmed",
  no_show: "confirmed",
  completed: "in_progress",
};

type AuthRequest = Request & { user?: { id: string; role: string } };

function todayInDhaka() {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
  const start = new Date(`${day}T00:00:00+06:00`);
  return { $gte: start, $lt: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
}

async function approvedDoctor(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: "Login required" });
    if (req.user.role !== "doctor")
      return res.status(403).json({ success: false, message: "Doctors only" });
    next();
  } catch (error) {
    next(error);
  }
}

export const queueRouter = Router();
queueRouter.use(approvedDoctor);

// GET /api/doctors/me/queue - Fetch today's patient queue
queueRouter.get("/", async (req: AuthRequest, res, next) => {
  try {
    const rows: any[] = await Appointments()
      .find({
        [DOCTOR_FIELD]: req.user!.id,
        [TIME_FIELD]: todayInDhaka(),
        status: { $in: ["confirmed", "in_progress", "completed", "no_show"] },
      })
      .sort({ [TIME_FIELD]: 1 })
      .lean();

    const patientIds = rows
      .map((r) => String(r[PATIENT_FIELD]))
      .filter((id): id is string => mongoose.isValidObjectId(id))
      .map((id) => new mongoose.Types.ObjectId(id));
    const users = await mongoose.connection
      .collection(USER_COLLECTION)
      .find({ _id: { $in: patientIds } }, { projection: { name: 1 } })
      .toArray();
    const names = new Map(users.map((u) => [String(u._id), u.name as string]));

    res.json({
      success: true,
      data: rows.map((r) => ({
        _id: String(r._id),
        patientName: names.get(String(r[PATIENT_FIELD])) ?? "Unknown patient",
        startTime: r[TIME_FIELD],
        status: r.status,
        reason: r.reason,
      })),
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/doctors/me/queue/:id - Update appointment status
queueRouter.patch("/:id", async (req: AuthRequest, res, next) => {
  try {
    const id = String(req.params.id);
    const status = String(req.body?.status);
    if (!mongoose.isValidObjectId(id) || !Object.hasOwn(PREVIOUS, status))
      return res.status(400).json({ success: false, message: "Invalid request" });

    const mine = { [DOCTOR_FIELD]: req.user!.id, [TIME_FIELD]: todayInDhaka() };

    if (status === "in_progress" && (await Appointments().exists({ ...mine, status: "in_progress" })))
      return res.status(409).json({ success: false, message: "Complete the current visit first" });

    // One query checks ownership and current status, then updates
    const updated = await Appointments().findOneAndUpdate(
      { ...mine, _id: id, status: PREVIOUS[status] },
      { $set: { status } },
      { new: true, runValidators: true },
    );
    if (!updated)
      return res.status(409).json({ success: false, message: "Appointment changed. Refresh the queue." });

    res.json({ success: true, data: { _id: id, status } });
  } catch (error) {
    next(error);
  }
});
import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { AppError } from "../../utils/AppError.js";
import {
  DHAKA_TIMEZONE,
  formatDhakaDateTime,
} from "../../utils/datetime.js";
import { releaseExpiredHolds } from "../appointments/appointment.lifecycle.js";
import {
  DoctorProfileModel,
  type DoctorProfileDocument,
} from "../doctors/doctor.model.js";
import { UserModel } from "../users/user.model.js";
import { SlotModel, type SlotDocument } from "./slot.model.js";
import type {
  CreateSlotInput,
  UpdateSlotInput,
} from "./slot.validation.js";

type DoctorProfileRecord = DoctorProfileDocument & { _id: Types.ObjectId };
type SlotRecord = SlotDocument & { _id: Types.ObjectId };

export interface SlotDto {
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
  mode: string;
  status: string;
  holdExpiresAt: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export function serializeSlot(slot: SlotRecord): SlotDto {
  return {
    id: slot._id.toString(),
    doctorId: slot.doctorId.toString(),
    doctorName: slot.doctorName,
    clinic: slot.clinic,
    startAt: slot.startAt.toISOString(),
    endAt: slot.endAt.toISOString(),
    startAtDhaka: formatDhakaDateTime(slot.startAt),
    endAtDhaka: formatDhakaDateTime(slot.endAt),
    timezone: DHAKA_TIMEZONE,
    fee: slot.fee,
    mode: slot.mode,
    status: slot.status,
    holdExpiresAt: slot.holdExpiresAt
      ? slot.holdExpiresAt.toISOString()
      : null,
    ...(slot.createdAt ? { createdAt: slot.createdAt.toISOString() } : {}),
    ...(slot.updatedAt ? { updatedAt: slot.updatedAt.toISOString() } : {}),
  };
}

async function getDoctorProfile(userId: string): Promise<DoctorProfileRecord> {
  const profile = await DoctorProfileModel.findOne({ userId }).lean<
    DoctorProfileRecord | null
  >();

  if (!profile) {
    throw new AppError("Doctor profile not found", 404);
  }

  return profile;
}

function validateSlotTimes(startAt: Date, endAt: Date): void {
  if (endAt.getTime() <= startAt.getTime()) {
    throw new AppError("Slot end time must be after start time", 400);
  }

  if (startAt.getTime() <= Date.now()) {
    throw new AppError("Slot start time must be in the future", 400);
  }
}

const LOCK_TTL_MS = 30_000;
const LOCK_BASE_RETRY_MS = 50;
const LOCK_MAX_RETRY_MS = 2000;
const LOCK_MAX_WAIT_MS = 60_000;

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function acquireDoctorSlotLock(
  doctorId: Types.ObjectId,
): Promise<string> {
  const token = randomUUID();
  const deadline = Date.now() + LOCK_MAX_WAIT_MS;
  let retryCount = 0;

  while (Date.now() < deadline) {
    const now = new Date();
    const locked = await DoctorProfileModel.findOneAndUpdate(
      {
        _id: doctorId,
        $or: [
          { slotLockUntil: { $exists: false } },
          { slotLockUntil: null },
          { slotLockUntil: { $lte: now } },
        ],
      },
      {
        $set: {
          slotLockUntil: new Date(now.getTime() + LOCK_TTL_MS),
          slotLockToken: token,
        },
      },
      { returnDocument: "after" },
    );

    if (locked) {
      return token;
    }

    retryCount++;
    const backoff = Math.min(LOCK_BASE_RETRY_MS * 2 ** retryCount, LOCK_MAX_RETRY_MS);
    await sleep(backoff);
  }

  throw new AppError("Slot calendar is busy, please try again", 503);
}

async function releaseDoctorSlotLock(
  doctorId: Types.ObjectId,
  token: string,
): Promise<void> {
  await DoctorProfileModel.updateOne(
    { _id: doctorId, slotLockToken: token },
    { $unset: { slotLockUntil: "", slotLockToken: "" } },
  );
}

async function releaseExpiredSlots(): Promise<void> {
  const now = new Date();
  await DoctorProfileModel.updateMany(
    { slotLockUntil: { $lt: now } },
    { $unset: { slotLockUntil: "", slotLockToken: "" } },
  );
}

async function ensureNoOverlap(
  doctorId: Types.ObjectId,
  startAt: Date,
  endAt: Date,
  excludeSlotId?: Types.ObjectId,
): Promise<void> {
  const filter: Record<string, unknown> = {
    doctorId,
    startAt: { $lt: endAt },
    endAt: { $gt: startAt },
  };

  if (excludeSlotId) {
    filter._id = { $ne: excludeSlotId };
  }

  const overlappingSlot = await SlotModel.exists(filter);

  if (overlappingSlot) {
    throw new AppError("Slot overlaps an existing slot", 409);
  }
}

async function verifyDoctorCanCreateSlots(profile: DoctorProfileRecord): Promise<void> {
  if (profile.verificationStatus !== "approved") {
    throw new AppError(
      "Doctor profile must be approved to create slots. Your status is: " + profile.verificationStatus,
      403,
    );
  }
}

export async function createSlot(
  userId: string,
  doctorName: string,
  input: CreateSlotInput,
): Promise<SlotDto> {
  const profile = await getDoctorProfile(userId);
  const startAt = new Date(input.startAt);
  const endAt = new Date(input.endAt);

  validateSlotTimes(startAt, endAt);

  await verifyDoctorCanCreateSlots(profile);

  // Release any expired holds first
  await releaseExpiredHolds();
  await releaseExpiredSlots();

  const lockToken = await acquireDoctorSlotLock(profile._id);

  try {
    await ensureNoOverlap(profile._id, startAt, endAt);

    const slot = await SlotModel.create({
      doctorId: profile._id,
      doctorName,
      clinic: profile.clinic,
      startAt,
      endAt,
      fee: profile.fee,
      mode: input.mode,
      status: "open",
      holdExpiresAt: null,
    });

    return serializeSlot(slot.toObject());
  } finally {
    await releaseDoctorSlotLock(profile._id, lockToken);
  }
}

export async function listMySlots(userId: string): Promise<SlotDto[]> {
  const profile = await getDoctorProfile(userId);
  await releaseExpiredHolds();

  // If doctor is not approved, return empty slots
  // This prevents pending/rejected/suspended doctors from viewing/managing slots
  if (profile.verificationStatus !== "approved") {
    return [];
  }

  const slots = await SlotModel.find({ doctorId: profile._id })
    .sort({ startAt: 1 })
    .lean<SlotRecord[]>();

  return slots.map(serializeSlot);
}

export async function updateSlot(
  userId: string,
  slotId: string,
  input: UpdateSlotInput,
): Promise<SlotDto> {
  const profile = await getDoctorProfile(userId);
  // Release any expired holds first
  await releaseExpiredHolds();
  await releaseExpiredSlots();
  await verifyDoctorCanCreateSlots(profile);
  const lockToken = await acquireDoctorSlotLock(profile._id);

  try {
    const slot = await SlotModel.findOne({
      _id: slotId,
      doctorId: profile._id,
    });

    if (!slot) {
      throw new AppError("Slot not found", 404);
    }

    if (slot.status !== "open") {
      throw new AppError("Held or booked slots cannot be edited", 409);
    }

    const nextStartAt = input.startAt
      ? new Date(input.startAt)
      : slot.startAt;
    const nextEndAt = input.endAt ? new Date(input.endAt) : slot.endAt;

    validateSlotTimes(nextStartAt, nextEndAt);
    await ensureNoOverlap(
      profile._id,
      nextStartAt,
      nextEndAt,
      slot._id,
    );

    slot.startAt = nextStartAt;
    slot.endAt = nextEndAt;
    if (input.mode !== undefined) {
      slot.mode = input.mode;
    }

    await slot.save();

    return serializeSlot(slot.toObject());
  } finally {
    await releaseDoctorSlotLock(profile._id, lockToken);
  }
}

export async function deleteSlot(
  userId: string,
  slotId: string,
): Promise<{ id: string }> {
  const profile = await getDoctorProfile(userId);
  // Release any expired holds first
  await releaseExpiredHolds();
  await releaseExpiredSlots();
  const deleted = await SlotModel.findOneAndDelete({
    _id: slotId,
    doctorId: profile._id,
    status: "open",
  }).lean<SlotRecord | null>();

  if (deleted) {
    return { id: deleted._id.toString() };
  }

  const existing = await SlotModel.findOne({
    _id: slotId,
    doctorId: profile._id,
  })
    .select("status")
    .lean();

  if (!existing) {
    throw new AppError("Slot not found", 404);
  }

  throw new AppError("Held or booked slots cannot be deleted", 409);
}

export async function listPublicDoctorSlots(
  doctorId: string,
): Promise<SlotDto[]> {
  await releaseExpiredHolds();

  const profile = await DoctorProfileModel.findOne({
    _id: doctorId,
    verificationStatus: "approved",
  }).lean();

  if (!profile) {
    throw new AppError("Doctor not found", 404);
  }

  const doctor = await UserModel.findOne({
    _id: profile.userId,
    role: "doctor",
    status: "active",
  }).lean();

  if (!doctor) {
    throw new AppError("Doctor not found", 404);
  }

  const slots = await SlotModel.find({
    doctorId: profile._id,
    status: "open",
    startAt: { $gte: new Date() },
  })
    .sort({ startAt: 1 })
    .lean<SlotRecord[]>();

  return slots.map(serializeSlot);
}

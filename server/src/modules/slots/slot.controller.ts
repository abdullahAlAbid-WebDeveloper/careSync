import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { idParamSchema } from "../../utils/validation.js";
import {
  createSlot,
  deleteSlot,
  listMySlots,
  listPublicDoctorSlots,
  updateSlot,
} from "./slot.service.js";
import {
  createSlotSchema,
  doctorSlotsParamSchema,
  updateSlotSchema,
} from "./slot.validation.js";

const requireUser = (req: Request) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }
  return req.user;
};

export const createSlotHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const user = requireUser(req);
  const input = createSlotSchema.parse(req.body);
  const slot = await createSlot(user.id, user.name, input);

  res.status(201).json({
    success: true,
    data: slot,
    message: "Slot created",
  });
};

export const getMySlotsHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const user = requireUser(req);
  const slots = await listMySlots(user.id);

  res.status(200).json({
    success: true,
    data: { slots },
    message: "Slots retrieved",
  });
};

export const updateSlotHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const user = requireUser(req);
  const { id } = idParamSchema.parse(req.params);
  const input = updateSlotSchema.parse(req.body);
  const slot = await updateSlot(user.id, id, input);

  res.status(200).json({
    success: true,
    data: slot,
    message: "Slot updated",
  });
};

export const deleteSlotHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const user = requireUser(req);
  const { id } = idParamSchema.parse(req.params);
  const data = await deleteSlot(user.id, id);

  res.status(200).json({
    success: true,
    data,
    message: "Slot deleted",
  });
};

export const getDoctorSlotsHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { doctorId } = doctorSlotsParamSchema.parse(req.params);
  const slots = await listPublicDoctorSlots(doctorId);

  res.status(200).json({
    success: true,
    data: { slots },
    message: "Doctor slots retrieved",
  });
};

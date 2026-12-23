import { z } from "zod";
import { objectIdSchema } from "../../utils/validation.js";
import { SLOT_MODES } from "./slot.model.js";

const isoDateTimeSchema = z
  .string()
  .refine(
    (value) =>
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(
        value,
      ) && !Number.isNaN(Date.parse(value)),
    "Must be a valid ISO 8601 date-time with timezone",
  );

export const createSlotSchema = z.object({
  startAt: isoDateTimeSchema,
  endAt: isoDateTimeSchema,
  mode: z.enum(SLOT_MODES),
});

export const updateSlotSchema = z
  .object({
    startAt: isoDateTimeSchema.optional(),
    endAt: isoDateTimeSchema.optional(),
    mode: z.enum(SLOT_MODES).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

export const doctorSlotsParamSchema = z.object({
  doctorId: objectIdSchema,
});

export type CreateSlotInput = z.infer<typeof createSlotSchema>;
export type UpdateSlotInput = z.infer<typeof updateSlotSchema>;

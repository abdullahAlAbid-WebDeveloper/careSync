import { z } from "zod";

export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid id");

export const idParamSchema = z.object({
  id: objectIdSchema,
});

export const parseNumericInput = (value: unknown): unknown => {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? undefined : Number(trimmed);
  }
  return value;
};

export const optionalQueryNumber = (options: { max?: number } = {}) =>
  z.preprocess(
    (value) => parseNumericInput(value),
    options.max === undefined
      ? z.number().min(0).optional()
      : z.number().min(0).max(options.max).optional(),
  );

export const queryInteger = (options: {
  defaultValue: number;
  min: number;
  max?: number;
}) =>
  z.preprocess(
    (value) => parseNumericInput(value),
    (options.max === undefined
      ? z.number().int().min(options.min)
      : z.number().int().min(options.min).max(options.max)
    ).default(options.defaultValue),
  );

export const optionalQueryInteger = (options: {
  min: number;
  max?: number;
}) =>
  z.preprocess(
    (value) =>
      value === undefined || value === "" ? undefined : parseNumericInput(value),
    (options.max === undefined
      ? z.number().int().min(options.min)
      : z.number().int().min(options.min).max(options.max)
    ).optional(),
  );

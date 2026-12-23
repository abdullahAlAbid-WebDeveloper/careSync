import { z } from "zod";

export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid id");

export const idParamSchema = z.object({
  id: objectIdSchema,
});

export const optionalQueryNumber = (options: { max?: number } = {}) =>
  z.preprocess(
    (value) => {
      if (value === undefined || value === "") {
        return undefined;
      }
      return typeof value === "string" ? Number(value) : value;
    },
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
    (value) => {
      if (value === undefined || value === "") {
        return undefined;
      }
      return typeof value === "string" ? Number(value) : value;
    },
    (options.max === undefined
      ? z.number().int().min(options.min)
      : z.number().int().min(options.min).max(options.max)
    ).default(options.defaultValue),
  );

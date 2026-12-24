import { z } from "zod";
import { queryInteger } from "../../utils/validation.js";

export const patientListQuerySchema = z.object({
  skip: queryInteger({ defaultValue: 0, min: 0 }),
  limit: queryInteger({ defaultValue: 10, min: 1, max: 50 }),
});

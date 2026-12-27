import { z } from "zod";

export const AI_QUERY_MAX_LENGTH = 500;
export const AI_SUGGESTIONS_LIMIT = 3;

export const aiQuerySchema = z.object({
  query: z.string().trim().min(1).max(AI_QUERY_MAX_LENGTH),
});

export type AiQueryInput = z.infer<typeof aiQuerySchema>;

export interface AiSuggestionsResult {
  suggestions: string;
  disclaimer: string;
  emergency: boolean;
}

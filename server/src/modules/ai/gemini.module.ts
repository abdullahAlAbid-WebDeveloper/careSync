import { z } from "zod";

export const GeminiDisclaimer = "This AI assistant provides general guidance only. For medical emergencies, call 999 immediately.";

export const safeUntrustedInputSchema = z.object({
  query: z.string().trim().min(1).max(500),
});

export type SafeUntrustedInput = z.infer<typeof safeUntrustedInputSchema>;

export function isSafeQuery(query: string): boolean {
  const dangerousPatterns = [
    /\\b(kill|harm|hurt|attack|bomb|weapon|drug)\b/i,
    /\\b(suicide|self.harm|cut|overdose)\b/i,
  ];
  
  return !dangerousPatterns.some((pattern) => pattern.test(query));
}

export function getEmergencyGuidance(): string {
  return "If you are experiencing a medical emergency, please call 999 (or your local emergency number) immediately. If you are feeling overwhelmed or in crisis, reach out to a trusted person or mental health professional for support.";
}

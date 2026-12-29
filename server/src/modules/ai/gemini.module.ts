import { z } from "zod";

export const GeminiDisclaimer =
  "This AI assistant provides general guidance only. For medical emergencies, call 999 immediately.";

export const safeUntrustedInputSchema = z.object({
  query: z.string().trim().min(1).max(500),
});

export type SafeUntrustedInput = z.infer<typeof safeUntrustedInputSchema>;

export function isSafeQuery(query: string): boolean {
  const dangerousPatterns = [
    /\b(kill|harm|hurt|attack|bomb|weapon|drug)\b/i,
    /\b(suicide|self[\s-]?harm|cut|overdose)\b/i,
  ];

  return !dangerousPatterns.some((pattern) => pattern.test(query));
}

const EMERGENCY_WARNING_PATTERNS = [
  /\bchest\s*(pain|tightness|pressure)\b/i,
  /\b(shortness of breath|difficulty breathing|can'?t breathe|cannot breathe|breathing difficulty)\b/i,
  /\b(stroke|face drooping|slurred speech|sudden weakness|numbness on one side)\b/i,
  /\b(heavy bleeding|severe bleeding|bleeding heavily)\b/i,
  /\b(self[\s-]?harm|suicid\w*|kill myself|end my life|want to die)\b/i,
  /\boverdos\w*\b/i,
  /\b(cut|cutting|hurt|hurting|harm|harming)\s+myself\b/i,
];

export function hasEmergencySigns(query: string): boolean {
  return EMERGENCY_WARNING_PATTERNS.some((pattern) => pattern.test(query));
}

export function getEmergencyGuidance(): string {
  return "If you are experiencing a medical emergency, please call 999 (or your local emergency number) immediately. If you are feeling overwhelmed or in crisis, reach out to a trusted person or mental health professional for support.";
}

export interface GeminiResponse {
  text: string;
}

export async function getGeminiResponse(
  apiKey: string,
  prompt: string,
  systemInstruction?: string,
): Promise<GeminiResponse> {
  const configuredModel = process.env.GEMINI_MODEL?.trim();
  const modelName = (configuredModel || "gemini-3.5-flash-lite").replace(
    /^models\//,
    "",
  );
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      systemInstruction: systemInstruction
        ? { parts: [{ text: systemInstruction }] }
        : undefined,
      contents: [{ role: "user", parts: [{ text: prompt }] }],
    }),
    // Never let a slow upstream call hang the API request; the service falls
    // back to its rule-based response when this rejects.
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini API error: ${response.status} - ${errorText}`);
  }

  const data = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };

  const text = data.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("");

  if (!text) {
    throw new Error("Gemini API returned no valid response");
  }

  return { text };
}
import { z } from "zod";

export const GeminiDisclaimer = "This AI assistant provides general guidance only. For medical emergencies, call 999 immediately.";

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
  /\b(self[\s-]?harm|suicid\w*|kill myself|end my life)\b/i,
];

export function hasEmergencySigns(query: string): boolean {
  return EMERGENCY_WARNING_PATTERNS.some((pattern) => pattern.test(query));
}

export function getEmergencyGuidance(): string {
  return "If you are experiencing a medical emergency, please call 999 (or your local emergency number) immediately. If you are feeling overwhelmed or in crisis, reach out to a trusted person or mental health professional for support.";
}

// NEW: Gemini API call function - reads model from env
export interface GeminiResponse {
  text: string;
}

export async function getGeminiResponse(
  apiKey: string,
  prompt: string,
  systemInstruction?: string,
): Promise<GeminiResponse> {
  // Read model name from environment, default to gemini-3.8-flash
  const modelName = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  
  // Current Gemini API v1beta format: models/{modelName}:generateContent
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
  
  const payload = {
    systemInstruction,
    contents: [{
      parts: [{ text: prompt }]
    }]
  };
  
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini API error: ${response.status} - ${errorText}`);
  }
  
  const data = await response.json();
  
  if (!data.candidates || !data.candidates[0] || !data.candidates[0].content) {
    throw new Error("Gemini API returned no valid response");
  }
  
  const text = data.candidates[0].content.parts[0].text;
  
  return { text };
}

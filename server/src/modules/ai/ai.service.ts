import { safeUntrustedInputSchema, isSafeQuery, getEmergencyGuidance, type SafeUntrustedInput } from "./gemini.module.ts";

export async function getAISuggestions(
  query: string,
  approvedDoctors: Array<{ id: string; name: string; specialty: string }>,
): Promise<{ suggestions: string; disclaimer: string; emergency: boolean }> {
  // Validate the query is safe
  const validated = safeUntrustedInputSchema.parse({ query });
  
  if (!isSafeQuery(validated.query)) {
    return {
      suggestions: getEmergencyGuidance(),
      disclaimer: "",
      emergency: true,
    };
  }

  // Provide disclaimer-based guidance without external API
  const disclaimer = "This is AI-generated guidance. For medical decisions, consult a qualified healthcare provider.";
  
  // Format doctor suggestions from provided data
  let suggestions = "";
  if (approvedDoctors.length > 0) {
    suggestions = `Here are some approved doctors who may help:\n`;
    approvedDoctors.slice(0, 3).forEach((doc, i) => {
      suggestions += `${i + 1}. Dr. ${doc.name} - ${doc.specialty}\n`;
    });
    suggestions += "\nPlease consult with a doctor for personalized advice.";
  } else {
    suggestions = "No approved doctors available at the moment. Please try again later.";
  }

  return {
    suggestions,
    disclaimer,
    emergency: false,
  };
}

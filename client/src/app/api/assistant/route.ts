import { NextRequest, NextResponse } from "next/server";
import { getAISuggestions } from "@/server/modules/ai/ai.service";
import { aiQuerySchema } from "@/client/src/lib/ai";
import type { AiQueryInput } from "@/client/src/lib/ai";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate the query
    const parsed = aiQuerySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Invalid query" },
        { status: 400 }
      );
    }

    const { query } = parsed.data as AiQueryInput;

    // Fetch approved doctors from the database
    // We'll query the doctors collection for approved ones
    const { default: mongoClient } = await import("@/server/lib/mongodb");
    const client = await mongoClient;
    const db = client.db();

    // Get approved doctors - those with status "approved"
    const approvedDoctors = await db
      .collection("doctors")
      .find({ status: "approved" })
      .limit(10)
      .toArray();

    // Transform to DoctorSuggestion format
    const doctorSuggestions = approvedDoctors.map((doc) => ({
      id: doc._id?.toString() || "",
      name: doc.name || "Unknown",
      specialty: doc.specialty || "General Medicine",
    }));

    // Get AI suggestions
    const result = await getAISuggestions(query, doctorSuggestions);

    return NextResponse.json({
      success: true,
      data: {
        suggestions: result.suggestions,
        disclaimer: result.disclaimer,
        emergency: result.emergency,
      },
    });
  } catch (error: unknown) {
    console.error("AI assistant error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
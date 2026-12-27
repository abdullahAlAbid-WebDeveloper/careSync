import { z } from "zod";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_BASE64_LENGTH = 7_500_000;

const uploadSchema = z.object({
  image: z
    .string()
    .trim()
    .min(1, "Image data is required")
    .max(MAX_BASE64_LENGTH, "Image is too large (maximum 5 MB)"),
});

interface ImgbbResponse {
  success?: boolean;
  data?: {
    display_url?: string;
    url?: string;
  };
  error?: {
    message?: string;
  };
}

function normalizeBase64Image(raw: string): string | null {
  const base64 = raw.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "").trim();

  if (
    base64.length === 0 ||
    base64.length > MAX_BASE64_LENGTH ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)
  ) {
    return null;
  }

  const buffer = Buffer.from(base64, "base64");

  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    return null;
  }

  return base64;
}

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { success: false, message: "Invalid JSON payload" },
      { status: 400 },
    );
  }

  const parsed = uploadSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      {
        success: false,
        message: parsed.error.issues[0]?.message ?? "Validation failed",
        errors: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  const image = normalizeBase64Image(parsed.data.image);

  if (!image) {
    return Response.json(
      {
        success: false,
        message: "Provide a valid base64 image up to 5 MB.",
      },
      { status: 400 },
    );
  }

  const apiKey = process.env.IMGBB_API_KEY;

  if (!apiKey) {
    console.error("IMGBB_API_KEY is not configured");
    return Response.json(
      { success: false, message: "Image upload is not configured." },
      { status: 500 },
    );
  }

  try {
    const uploadBody = new URLSearchParams({ image });
    const imgbbResponse = await fetch(
      `https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: uploadBody.toString(),
        cache: "no-store",
      },
    );

    const payload = (await imgbbResponse
      .json()
      .catch(() => null)) as ImgbbResponse | null;

    if (!imgbbResponse.ok || !payload?.success) {
      console.error(
        "ImgBB upload failed:",
        imgbbResponse.status,
        payload?.error?.message ?? "Unknown error",
      );
      return Response.json(
        { success: false, message: "Image upload failed. Please try again." },
        { status: 502 },
      );
    }

    const imageUrl = payload.data?.display_url ?? payload.data?.url;

    if (!imageUrl || !isHttpUrl(imageUrl)) {
      console.error("ImgBB upload returned an invalid image URL");
      return Response.json(
        { success: false, message: "Image upload failed. Please try again." },
        { status: 502 },
      );
    }

    return Response.json({
      success: true,
      data: { imageUrl },
      message: "Image uploaded successfully",
    });
  } catch (error) {
    console.error("ImgBB upload request failed:", error);
    return Response.json(
      { success: false, message: "Image upload failed. Please try again." },
      { status: 502 },
    );
  }
}

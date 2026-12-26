import fetch from "node-fetch";

const IMGBB_API_KEY = process.env.IMGBB_API_KEY;

if (!IMGBB_API_KEY) {
  throw new Error("IMGBB_API_KEY is required in environment variables");
}

/**
 * Upload an image to imgbb and return the direct URL
 * @param imageBase64 Base64 encoded image string (data URL or pure base64)
 * @returns Direct image URL from imgbb
 */
export async function uploadImageToImgbb(imageBase64: string): Promise<string> {
  try {
    // imgbb API expects either:
    // - A file upload (multipart), or
    // - base64 encoded image
    // We'll use the base64 approach with the api key

    const url = `https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`;

    const response = await fetch(url, {
      method: "POST",
      body: JSON.stringify({
        image: imageBase64,
      }),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const data = await response.json();

    if (!data.success) {
      throw new Error(data.error?.message || "imgbb upload failed");
    }

    return data.data.display_url || data.data.url || "";
  } catch (error) {
    console.error("imgbb upload error:", error);
    throw error;
  }
}
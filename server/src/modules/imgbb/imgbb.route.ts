import { Router } from "express";
import { uploadImageToImgbb } from "./imgbb.service.js";

const router = Router();

// POST /api/imgbb/upload - Upload image to imgbb
// Body: { image: "data URL or base64 string" }
router.post("/upload", async (req, res) => {
  try {
    const { image } = req.body;

    if (!image) {
      return res.status(400).json({
        success: false,
        message: "Image data is required",
      });
    }

    const imageUrl = await uploadImageToImgbb(image);

    return res.status(200).json({
      success: true,
      data: {
        imageUrl,
      },
      message: "Image uploaded successfully",
    });
  } catch (error: any) {
    console.error("imgbb route error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to upload image",
    });
  }
});

export default router;
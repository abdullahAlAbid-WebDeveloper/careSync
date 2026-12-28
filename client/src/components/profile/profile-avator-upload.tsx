"use client";

import { useState } from "react";
import { toast } from "sonner";

interface ImgbbUploadResponse {
  success?: boolean;
  data?: { imageUrl?: string };
  message?: string;
}

export function useProfileAvatarUpload(
  currentImage: string | null,
  onImageUpdate: (url: string) => void,
) {
  const [isUploading, setIsUploading] = useState(false);
  const [imageUrl, setImageUrl] = useState(currentImage || "");

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be 5 MB or smaller.");
      return;
    }

    setIsUploading(true);

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = async () => {
      if (typeof reader.result !== "string") {
        setIsUploading(false);
        return;
      }

      const base64String = reader.result.split(",")[1];
      if (!base64String) {
        setIsUploading(false);
        return;
      }

      try {
        const response = await fetch("/api/imgbb/upload", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ image: base64String }),
        });

        const result = (await response
          .json()
          .catch(() => null)) as ImgbbUploadResponse | null;

        if (result && result.success && result.data?.imageUrl) {
          setImageUrl(result.data.imageUrl);
          onImageUpdate(result.data.imageUrl);
          toast.success("Avatar updated successfully!");
        } else {
          toast.error(
            result?.message || "Failed to upload avatar. Please try again.",
          );
        }
      } catch {
        toast.error(
          "Failed to upload avatar. Please try again.",
        );
      } finally {
        setIsUploading(false);
      }
    };

    reader.onerror = () => {
      toast.error("Could not read the selected image.");
      setIsUploading(false);
    };
  };

  const handleRemoveImage = () => {
    setImageUrl("");
    onImageUpdate("");
    toast.info("Avatar removed.");
  };

  return {
    imageUrl,
    isUploading,
    handleFileSelect,
    handleRemoveImage,
    setImageUrl,
  };
}

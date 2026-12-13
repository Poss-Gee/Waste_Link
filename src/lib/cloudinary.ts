const CLOUDINARY_CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
const CLOUDINARY_UPLOAD_PRESET = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

export const isCloudinaryConfigured = Boolean(
  CLOUDINARY_CLOUD_NAME &&
    CLOUDINARY_UPLOAD_PRESET &&
    CLOUDINARY_CLOUD_NAME !== "your_cloud_name" &&
    CLOUDINARY_UPLOAD_PRESET !== "your_unsigned_preset"
);

export async function uploadImageToCloudinary(
  file: File,
  folder = "wastelink-ghana"
): Promise<string> {
  // 1. Try server-signed Cloudinary upload first when API key + secret are configured
  if (CLOUDINARY_CLOUD_NAME && CLOUDINARY_CLOUD_NAME !== "your_cloud_name") {
    try {
      const signRes = await fetch("/api/v1/uploads/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folder }),
      });

      if (signRes.ok) {
        const { signature, timestamp, apiKey, cloudName } = (await signRes.json()) as {
          signature: string;
          timestamp: number;
          apiKey: string;
          cloudName: string;
        };

        const signedForm = new FormData();
        signedForm.append("file", file);
        signedForm.append("folder", folder);
        signedForm.append("timestamp", String(timestamp));
        signedForm.append("api_key", apiKey);
        signedForm.append("signature", signature);

        const uploadRes = await fetch(
          `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
          { method: "POST", body: signedForm }
        );
        if (uploadRes.ok) {
          const data = (await uploadRes.json()) as { secure_url?: string };
          if (data.secure_url) return data.secure_url;
        }
      }
    } catch {
      // Fall through to unsigned preset or DataURL
    }
  }

  // 2. Fallback to unsigned preset if configured
  if (isCloudinaryConfigured && CLOUDINARY_CLOUD_NAME && CLOUDINARY_UPLOAD_PRESET) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
    formData.append("folder", folder);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
      {
        method: "POST",
        body: formData,
      }
    );

    if (!response.ok) {
      throw new Error(`Cloudinary upload failed (${response.status})`);
    }

    const data = (await response.json()) as { secure_url?: string };
    if (!data.secure_url) {
      throw new Error("Cloudinary did not return a secure image URL.");
    }
    return data.secure_url;
  }

  // 3. Local fallback DataURL when Cloudinary is not configured yet
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read image file"));
    };
    reader.onerror = () => reject(new Error("Image read failed"));
    reader.readAsDataURL(file);
  });
}


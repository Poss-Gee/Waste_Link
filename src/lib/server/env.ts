export interface IntegrationStatus {
  firebaseClient: boolean;
  firebaseAdmin: boolean;
  paystack: boolean;
  cloudinary: boolean;
  cloudinarySigned: boolean;
  onesignal: boolean;
}

export function getIntegrationStatus(): IntegrationStatus {
  const has = (v?: string) => Boolean(v && !v.startsWith("your_"));

  return {
    firebaseClient:
      has(process.env.NEXT_PUBLIC_FIREBASE_API_KEY) &&
      has(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID),
    firebaseAdmin:
      has(process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) &&
      has(process.env.FIREBASE_CLIENT_EMAIL) &&
      has(process.env.FIREBASE_PRIVATE_KEY),
    paystack: has(process.env.PAYSTACK_SECRET_KEY),
    cloudinary:
      has(process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME) &&
      has(process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET),
    cloudinarySigned:
      has(process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME) &&
      has(process.env.CLOUDINARY_API_KEY) &&
      has(process.env.CLOUDINARY_API_SECRET),
    onesignal:
      has(process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID) &&
      has(process.env.ONESIGNAL_REST_API_KEY),
  };
}

export function getPaystackSecretKey(): string | null {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key || key.startsWith("your_")) return null;
  return key;
}


import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getIntegrationStatus } from "@/lib/server/env";
import { requireRole } from "@/lib/server/authGuard";

export async function POST(req: NextRequest) {
  const status = getIntegrationStatus();
  if (!status.cloudinarySigned) {
    return NextResponse.json(
      { error: "Signed Cloudinary uploads require CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET." },
      { status: 503 }
    );
  }

  const authResult = await requireRole(req, ["household", "collector", "admin"]);
  if ("error" in authResult) return authResult.error;

  const { folder = "wastelink-ghana/waste-photos" } = (await req.json().catch(() => ({}))) as {
    folder?: string;
  };

  const timestamp = Math.floor(Date.now() / 1000);
  const apiSecret = process.env.CLOUDINARY_API_SECRET!;
  const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash("sha1").update(toSign).digest("hex");

  return NextResponse.json({
    signature,
    timestamp,
    folder,
    cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
  });
}


import { NextResponse } from "next/server";
import { getIntegrationStatus } from "@/lib/server/env";

export async function GET() {
  const integrations = getIntegrationStatus();

  return NextResponse.json({
    status: "ok",
    service: "WasteLink Ghana API",
    version: "v1",
    timestamp: new Date().toISOString(),
    integrations,
  });
}


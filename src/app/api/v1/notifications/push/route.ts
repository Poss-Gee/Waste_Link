import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/server/authGuard";
import { isOneSignalConfigured, sendOneSignalPush } from "@/lib/server/onesignal";
import { checkRateLimit } from "@/lib/server/rateLimit";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`push:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many push requests" }, { status: 429 });
  }

  if (!isOneSignalConfigured()) {
    return NextResponse.json(
      {
        error: "OneSignal is awaiting NEXT_PUBLIC_ONESIGNAL_APP_ID and ONESIGNAL_REST_API_KEY.",
        awaitingConfiguration: true,
      },
      { status: 503 }
    );
  }

  const authResult = await requireRole(req, ["household", "collector", "admin"]);
  if ("error" in authResult) return authResult.error;

  try {
    const { targetUserId, targetRole, title, message, url } = (await req.json()) as {
      targetUserId?: string;
      targetRole?: string;
      title?: string;
      message?: string;
      url?: string;
    };

    if (!title || !message) {
      return NextResponse.json({ error: "title and message are required." }, { status: 400 });
    }

    const result = await sendOneSignalPush({
      targetUserIds: targetUserId ? [targetUserId] : undefined,
      targetRole,
      headings: title,
      contents: message,
      url,
    });

    if (!result.sent) {
      return NextResponse.json({ error: result.error }, { status: 502 });
    }

    return NextResponse.json({ sent: true, notificationId: result.id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send push notification." },
      { status: 500 }
    );
  }
}


import { NextRequest, NextResponse } from "next/server";
import { getPaystackSecretKey } from "@/lib/server/env";
import { requireRole } from "@/lib/server/authGuard";
import { getAdminDb } from "@/lib/server/firebaseAdmin";
import { checkRateLimit } from "@/lib/server/rateLimit";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`paystack-init:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many payment requests" }, { status: 429 });
  }

  const secretKey = getPaystackSecretKey();
  if (!secretKey) {
    return NextResponse.json(
      {
        error: "Paystack is awaiting PAYSTACK_SECRET_KEY configuration in .env.local.",
        awaitingConfiguration: true,
      },
      { status: 503 }
    );
  }

  const authResult = await requireRole(req, ["household", "admin"]);
  if ("error" in authResult) return authResult.error;

  try {
    const { requestId, email, phone } = (await req.json()) as {
      requestId?: string;
      email?: string;
      phone?: string;
    };

    if (!requestId) {
      return NextResponse.json({ error: "requestId is required." }, { status: 400 });
    }

    const adminDb = getAdminDb();
    let amountGhs = 50;

    if (adminDb) {
      const reqDoc = await adminDb.collection("requests").doc(requestId).get();
      if (!reqDoc.exists) {
        return NextResponse.json({ error: "Collection request not found." }, { status: 404 });
      }
      const data = reqDoc.data();
      if (data?.status === "paid") {
        return NextResponse.json({ error: "This collection is already paid." }, { status: 409 });
      }
      if (data?.status !== "completed") {
        return NextResponse.json(
          { error: "Collection must be marked completed before payment." },
          { status: 400 }
        );
      }
      amountGhs = Number(data?.agreedPrice || data?.initialEstimatedPrice || 50);
    }

    const reference = `WL-PS-${requestId}-${Date.now()}`;
    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: email || authResult.session.email || "customer@wastelink.gh",
        amount: Math.round(amountGhs * 100), // pesewas
        currency: "GHS",
        reference,
        channels: ["mobile_money", "card"],
        metadata: {
          requestId,
          householdUid: authResult.session.uid,
          phone: phone || "",
        },
      }),
    });

    const result = (await response.json()) as {
      status: boolean;
      message?: string;
      data?: { authorization_url: string; access_code: string; reference: string };
    };

    if (!response.ok || !result.status || !result.data) {
      return NextResponse.json(
        { error: result.message || "Paystack initialization failed." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      authorizationUrl: result.data.authorization_url,
      accessCode: result.data.access_code,
      reference: result.data.reference,
      amountGhs,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Payment initialization error." },
      { status: 500 }
    );
  }
}


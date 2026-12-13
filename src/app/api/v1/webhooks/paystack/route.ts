import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getPaystackSecretKey } from "@/lib/server/env";
import { getAdminDb } from "@/lib/server/firebaseAdmin";

export async function POST(req: NextRequest) {
  const secretKey = getPaystackSecretKey();
  if (!secretKey) {
    return NextResponse.json({ error: "Paystack not configured" }, { status: 503 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-paystack-signature") || "";

  const expectedHash = crypto
    .createHmac("sha512", secretKey)
    .update(rawBody)
    .digest("hex");

  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expectedHash, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  try {
    const event = JSON.parse(rawBody) as {
      event?: string;
      data?: {
        reference?: string;
        amount?: number;
        metadata?: { requestId?: string };
      };
    };

    if (event.event === "charge.success" && event.data?.metadata?.requestId) {
      const requestId = event.data.metadata.requestId;
      const adminDb = getAdminDb();

      if (adminDb) {
        const reqRef = adminDb.collection("requests").doc(requestId);
        await adminDb.runTransaction(async (tx) => {
          const snap = await tx.get(reqRef);
          if (!snap.exists) return;
          if (snap.data()?.status === "paid") return; // Idempotent

          tx.update(reqRef, {
            status: "paid",
            paymentMethod: "momo",
            paymentReference: event.data?.reference || "",
            receiptNumber: `REC-GH-${new Date().getFullYear()}-${Math.floor(
              1000 + Math.random() * 9000
            )}`,
            paidAt: new Date().toISOString(),
          });
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Invalid webhook payload" }, { status: 400 });
  }
}


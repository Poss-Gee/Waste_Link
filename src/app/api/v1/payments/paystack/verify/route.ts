import { NextRequest, NextResponse } from "next/server";
import { getPaystackSecretKey } from "@/lib/server/env";
import { requireRole } from "@/lib/server/authGuard";
import { getAdminDb } from "@/lib/server/firebaseAdmin";

export async function POST(req: NextRequest) {
  const secretKey = getPaystackSecretKey();
  if (!secretKey) {
    return NextResponse.json(
      { error: "Paystack is awaiting PAYSTACK_SECRET_KEY configuration." },
      { status: 503 }
    );
  }

  const authResult = await requireRole(req, ["household", "admin"]);
  if ("error" in authResult) return authResult.error;

  try {
    const { reference, requestId } = (await req.json()) as {
      reference?: string;
      requestId?: string;
    };

    if (!reference || !requestId) {
      return NextResponse.json(
        { error: "reference and requestId are required." },
        { status: 400 }
      );
    }

    const verifyRes = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: { Authorization: `Bearer ${secretKey}` },
      }
    );

    const payload = (await verifyRes.json()) as {
      status: boolean;
      message?: string;
      data?: {
        status: string;
        amount: number;
        currency: string;
        reference: string;
      };
    };

    if (!verifyRes.ok || !payload.status || payload.data?.status !== "success") {
      return NextResponse.json(
        { error: payload.message || "Payment verification failed or incomplete." },
        { status: 402 }
      );
    }

    if (payload.data.currency !== "GHS") {
      return NextResponse.json({ error: "Invalid currency." }, { status: 400 });
    }

    const receiptNumber = `REC-GH-${new Date().getFullYear()}-${Math.floor(
      1000 + Math.random() * 9000
    )}`;

    const adminDb = getAdminDb();
    if (adminDb) {
      const reqRef = adminDb.collection("requests").doc(requestId);
      await adminDb.runTransaction(async (tx) => {
        const snap = await tx.get(reqRef);
        if (!snap.exists) return;
        const data = snap.data();
        if (data?.status === "paid") return; // Idempotent

        tx.update(reqRef, {
          status: "paid",
          paymentMethod: "momo",
          paymentReference: payload.data?.reference || reference,
          receiptNumber,
          paidAt: new Date().toISOString(),
        });
      });
    }

    return NextResponse.json({
      verified: true,
      reference: payload.data.reference,
      amountGhs: payload.data.amount / 100,
      receiptNumber,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Verification error." },
      { status: 500 }
    );
  }
}


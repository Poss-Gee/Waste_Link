import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/server/authGuard";
import { getAdminDb } from "@/lib/server/firebaseAdmin";
import { CollectionRequest } from "@/types";

export async function POST(req: NextRequest) {
  const authResult = await requireRole(req, ["household", "collector", "admin"]);
  if ("error" in authResult) return authResult.error;

  const adminDb = getAdminDb();
  if (!adminDb) {
    return NextResponse.json(
      { error: "Firebase Admin SDK is not configured on the server." },
      { status: 503 }
    );
  }

  try {
    const { requestId } = (await req.json()) as { requestId?: string };
    if (!requestId) {
      return NextResponse.json({ error: "requestId is required." }, { status: 400 });
    }

    const { uid, role } = authResult.session;
    const reqRef = adminDb.collection("requests").doc(requestId);

    const result = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(reqRef);
      if (!snap.exists) throw new Error("NOT_FOUND");

      const booking = snap.data() as CollectionRequest & {
        collectorCashConfirmed?: boolean;
        householdCashConfirmed?: boolean;
      };

      if (booking.status === "paid") {
        return { booking, alreadyPaid: true };
      }
      if (booking.status !== "completed") {
        throw new Error("NOT_COMPLETED");
      }
      if (role === "household" && booking.householdId !== uid) throw new Error("FORBIDDEN");
      if (role === "collector" && booking.collectorId !== uid) throw new Error("FORBIDDEN");

      const collectorConfirmed =
        booking.collectorCashConfirmed || role === "collector" || role === "admin";
      const householdConfirmed =
        booking.householdCashConfirmed || role === "household" || role === "admin";

      const bothConfirmed = collectorConfirmed && householdConfirmed;
      const receiptNumber =
        booking.receiptNumber ||
        `REC-GH-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const reference =
        booking.paymentReference ||
        `WL-CASH-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(
          1000 + Math.random() * 9000
        )}`;

      const patch: Record<string, unknown> = {
        paymentMethod: "cash",
        collectorCashConfirmed: collectorConfirmed,
        householdCashConfirmed: householdConfirmed,
      };

      if (bothConfirmed) {
        patch.status = "paid";
        patch.paymentReference = reference;
        patch.receiptNumber = receiptNumber;
        patch.paidAt = new Date().toISOString();
      }

      tx.update(reqRef, patch);
      return { booking: { ...booking, ...patch }, bothConfirmed, receiptNumber, reference };
    });

    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "NOT_FOUND") return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    if (msg === "NOT_COMPLETED") {
      return NextResponse.json(
        { error: "Collection must be completed before cash confirmation." },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "Cash confirmation failed." }, { status: 500 });
  }
}


import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/server/authGuard";
import { getAdminDb } from "@/lib/server/firebaseAdmin";
import { CollectionRequest } from "@/types";

export async function POST(req: NextRequest) {
  const authResult = await requireRole(req, ["household", "collector"]);
  if ("error" in authResult) return authResult.error;

  const adminDb = getAdminDb();
  if (!adminDb) {
    return NextResponse.json(
      { error: "Firebase Admin SDK is not configured on the server." },
      { status: 503 }
    );
  }

  try {
    const { requestId, offerId, decision } = (await req.json()) as {
      requestId?: string;
      offerId?: string;
      decision?: "accept" | "reject";
    };

    if (!requestId || !offerId || (decision !== "accept" && decision !== "reject")) {
      return NextResponse.json(
        { error: "requestId, offerId, and decision ('accept' | 'reject') are required." },
        { status: 400 }
      );
    }

    const { uid } = authResult.session;
    const reqRef = adminDb.collection("requests").doc(requestId);

    const updated = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(reqRef);
      if (!snap.exists) throw new Error("NOT_FOUND");

      const booking = snap.data() as CollectionRequest;
      if (booking.householdId !== uid && booking.collectorId !== uid) {
        throw new Error("FORBIDDEN");
      }

      if (booking.status !== "negotiating") {
        throw new Error("ALREADY_RESOLVED");
      }

      const target = booking.negotiationHistory.find((o) => o.id === offerId);
      if (!target || target.status !== "pending") {
        throw new Error("OFFER_NOT_PENDING");
      }
      if (target.senderId === uid) {
        throw new Error("SELF_DECISION");
      }

      const updatedHistory = booking.negotiationHistory.map((o) =>
        o.id === offerId
          ? { ...o, status: decision === "accept" ? ("accepted" as const) : ("rejected" as const) }
          : o
      );

      const patch: Partial<CollectionRequest> =
        decision === "accept"
          ? {
              status: "price_agreed",
              agreedPrice: target.amount,
              negotiationHistory: updatedHistory,
            }
          : {
              negotiationHistory: updatedHistory,
            };

      tx.update(reqRef, patch as Record<string, unknown>);
      return { ...booking, ...patch };
    });

    return NextResponse.json({ booking: updated });
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "NOT_FOUND") return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    if (code === "FORBIDDEN") return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    if (code === "ALREADY_RESOLVED" || code === "OFFER_NOT_PENDING") {
      return NextResponse.json({ error: "Offer is no longer pending." }, { status: 409 });
    }
    if (code === "SELF_DECISION") {
      return NextResponse.json({ error: "You cannot accept or reject your own offer." }, { status: 400 });
    }
    return NextResponse.json({ error: "Negotiation update failed." }, { status: 500 });
  }
}


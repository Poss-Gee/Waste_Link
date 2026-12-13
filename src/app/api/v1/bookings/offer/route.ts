import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/server/authGuard";
import { getAdminDb } from "@/lib/server/firebaseAdmin";
import { CollectionRequest, PriceOffer } from "@/types";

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
    const { requestId, amount, note } = (await req.json()) as {
      requestId?: string;
      amount?: number;
      note?: string;
    };

    if (!requestId || typeof amount !== "number" || amount < 10 || amount > 500) {
      return NextResponse.json(
        { error: "Valid requestId and offer amount (GH₵ 10 - 500) are required." },
        { status: 400 }
      );
    }

    const { uid, role } = authResult.session;
    const reqRef = adminDb.collection("requests").doc(requestId);
    const userRef = adminDb.collection("users").doc(uid);

    const updated = await adminDb.runTransaction(async (tx) => {
      const [reqSnap, userSnap] = await Promise.all([tx.get(reqRef), tx.get(userRef)]);
      if (!reqSnap.exists) {
        throw new Error("NOT_FOUND");
      }
      if (!userSnap.exists) {
        throw new Error("USER_NOT_FOUND");
      }

      const booking = reqSnap.data() as CollectionRequest;
      const actor = userSnap.data()!;

      if (booking.status !== "requested" && booking.status !== "negotiating") {
        throw new Error("INVALID_STATUS");
      }

      if (role === "collector" && !actor.isVerified) {
        throw new Error("COLLECTOR_UNVERIFIED");
      }

      if (role === "household" && booking.householdId !== uid) {
        throw new Error("FORBIDDEN_BOOKING");
      }

      const newOffer: PriceOffer = {
        id: `neg-${Date.now()}`,
        proposedBy: role === "collector" ? "collector" : "household",
        senderId: uid,
        senderName: actor.name || "User",
        amount,
        note: note?.trim() || undefined,
        timestamp: new Date().toISOString(),
        status: "pending",
      };

      const history = (booking.negotiationHistory || []).map((o) =>
        o.status === "pending" ? { ...o, status: "countered" as const } : o
      );

      const patch: Partial<CollectionRequest> = {
        status: "negotiating",
        negotiationHistory: [...history, newOffer],
      };

      if (role === "collector" && (!booking.collectorId || booking.collectorId === uid)) {
        patch.collectorId = uid;
        patch.collectorName = actor.name;
        patch.collectorPhone = actor.phone;
        patch.collectorAvatar = actor.avatar;
        patch.collectorTricycle = `${actor.tricycleRegNumber || ""} (${actor.tricycleModel || ""})`;
      }

      tx.update(reqRef, patch as Record<string, unknown>);
      return { ...booking, ...patch };
    });

    return NextResponse.json({ booking: updated });
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "NOT_FOUND") return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    if (code === "COLLECTOR_UNVERIFIED") {
      return NextResponse.json({ error: "Only verified collectors can submit offers." }, { status: 403 });
    }
    if (code === "FORBIDDEN_BOOKING") {
      return NextResponse.json({ error: "You do not own this booking." }, { status: 403 });
    }
    if (code === "INVALID_STATUS") {
      return NextResponse.json({ error: "Booking is no longer open for negotiation." }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to submit offer." }, { status: 500 });
  }
}


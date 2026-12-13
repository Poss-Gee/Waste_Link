import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/server/authGuard";
import { getAdminDb } from "@/lib/server/firebaseAdmin";
import { validateStatusTransition } from "@/lib/server/bookingStateMachine";
import { CollectionRequest, CollectionStatus } from "@/types";

export async function PATCH(req: NextRequest) {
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
    const { requestId, nextStatus, completionPhotoUrl } = (await req.json()) as {
      requestId?: string;
      nextStatus?: CollectionStatus;
      completionPhotoUrl?: string;
    };

    if (!requestId || !nextStatus) {
      return NextResponse.json(
        { error: "requestId and nextStatus are required." },
        { status: 400 }
      );
    }

    const { uid, role } = authResult.session;
    const reqRef = adminDb.collection("requests").doc(requestId);

    const updated = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(reqRef);
      if (!snap.exists) throw new Error("NOT_FOUND");

      const booking = snap.data() as CollectionRequest;
      if (role === "household" && booking.householdId !== uid) throw new Error("FORBIDDEN");
      if (role === "collector" && booking.collectorId !== uid) throw new Error("FORBIDDEN");

      const check = validateStatusTransition(booking.status, nextStatus, role);
      if (!check.valid) {
        throw new Error(`INVALID:${check.reason}`);
      }

      const patch: Partial<CollectionRequest> = { status: nextStatus };
      if (completionPhotoUrl) patch.completionPhotoUrl = completionPhotoUrl;
      if (nextStatus === "completed") patch.completedAt = new Date().toISOString();

      tx.update(reqRef, patch as Record<string, unknown>);
      return { ...booking, ...patch };
    });

    return NextResponse.json({ booking: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "NOT_FOUND") return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    if (msg.startsWith("INVALID:")) {
      return NextResponse.json({ error: msg.replace("INVALID:", "") }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to update booking status." }, { status: 500 });
  }
}


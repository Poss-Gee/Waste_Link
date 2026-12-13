import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/server/firebaseAdmin";
import { checkRateLimit } from "@/lib/server/rateLimit";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`register:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many registration attempts" }, { status: 429 });
  }

  const adminAuth = getAdminAuth();
  const adminDb = getAdminDb();
  if (!adminAuth || !adminDb) {
    return NextResponse.json(
      { error: "Firebase Admin SDK is not configured on the server." },
      { status: 503 }
    );
  }

  try {
    const authHeader = req.headers.get("authorization");
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
    if (!token) {
      return NextResponse.json({ error: "Missing Authorization Bearer token." }, { status: 401 });
    }

    const decoded = await adminAuth.verifyIdToken(token);
    const body = (await req.json()) as {
      name?: string;
      phone?: string;
      role?: string;
      area?: string;
      address?: string;
      tricycleRegNumber?: string;
      ghanaCardNumber?: string;
    };

    const name = body.name?.trim();
    const phone = body.phone?.trim();
    const area = body.area?.trim() || "Accra";

    if (!name || name.length < 3) {
      return NextResponse.json({ error: "Valid full name is required." }, { status: 400 });
    }
    if (!phone || !/^(\+233|0)[235]\d{8}$/.test(phone.replace(/[\s-]/g, ""))) {
      return NextResponse.json({ error: "Valid Ghanaian phone (+233) is required." }, { status: 400 });
    }

    // Security rule: self-registration can ONLY create household or collector, never admin
    const safeRole = body.role === "collector" ? "collector" : "household";

    const baseUser = {
      id: decoded.uid,
      name,
      email: decoded.email || "",
      phone,
      role: safeRole,
      avatar: safeRole === "collector" ? "/avatars/cartoon-4.svg" : "/avatars/cartoon-1.svg",
      location: safeRole === "collector" ? `${area} Corridor` : `${area}, Accra`,
      createdAt: new Date().toISOString(),
    };

    const profile =
      safeRole === "collector"
        ? {
            ...baseUser,
            isVerified: false,
            verificationStatus: "pending",
            ghanaCardNumber: (body.ghanaCardNumber || "").trim().toUpperCase(),
            tricycleRegNumber: (body.tricycleRegNumber || "").trim().toUpperCase(),
            tricycleModel: "Motor King 200cc Cargo",
            isOnline: false,
            currentLat: 5.65,
            currentLng: -0.17,
            rating: 0,
            totalRatings: 0,
            completedJobs: 0,
            operatingAreas: [area],
            earnings: { today: 0, thisWeek: 0, thisMonth: 0, total: 0 },
          }
        : {
            ...baseUser,
            area,
            address: body.address?.trim() || `House 12, ${area} Main Road`,
            landmark: `Near ${area} Junction`,
            totalRequests: 0,
            completedRequests: 0,
          };

    await adminDb.collection("users").doc(decoded.uid).set(profile, { merge: true });
    await adminAuth.setCustomUserClaims(decoded.uid, { role: safeRole });

    await adminDb.collection("activityLogs").add({
      id: `act-${Date.now()}`,
      action: safeRole === "collector" ? "COLLECTOR_REGISTERED" : "HOUSEHOLD_REGISTERED",
      actor: name,
      actorRole: safeRole,
      details: `Server-verified registration in ${area}`,
      timestamp: new Date().toISOString(),
    });

    return NextResponse.json({ user: profile }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed." },
      { status: 500 }
    );
  }
}


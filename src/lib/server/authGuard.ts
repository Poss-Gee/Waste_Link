import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/server/firebaseAdmin";
import { UserRole } from "@/types";

export interface AuthenticatedSession {
  uid: string;
  email?: string;
  role: UserRole;
  suspended?: boolean;
}

export async function verifyRequestSession(
  req: NextRequest
): Promise<AuthenticatedSession | null> {
  const adminAuth = getAdminAuth();
  if (!adminAuth) return null;

  const authHeader = req.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  const cookieToken = req.cookies.get("__session")?.value || null;
  const token = bearerToken || cookieToken;

  if (!token) return null;

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const adminDb = getAdminDb();

    let role: UserRole = (decoded.role as UserRole) || "household";
    let suspended = false;

    if (adminDb) {
      const userDoc = await adminDb.collection("users").doc(decoded.uid).get();
      if (userDoc.exists) {
        const data = userDoc.data();
        if (data?.role === "household" || data?.role === "collector" || data?.role === "admin") {
          role = data.role;
        }
        suspended = Boolean(data?.suspended);
      }
    }

    return {
      uid: decoded.uid,
      email: decoded.email,
      role,
      suspended,
    };
  } catch {
    return null;
  }
}

export async function requireRole(
  req: NextRequest,
  allowedRoles: UserRole[]
): Promise<{ session: AuthenticatedSession } | { error: NextResponse }> {
  const session = await verifyRequestSession(req);
  if (!session) {
    return {
      error: NextResponse.json(
        { error: "Unauthorized. Valid Firebase session token required." },
        { status: 401 }
      ),
    };
  }

  if (session.suspended) {
    return {
      error: NextResponse.json(
        { error: "Account suspended. Contact WasteLink Ghana support." },
        { status: 403 }
      ),
    };
  }

  if (!allowedRoles.includes(session.role)) {
    return {
      error: NextResponse.json(
        { error: `Forbidden. Requires one of roles: ${allowedRoles.join(", ")}.` },
        { status: 403 }
      ),
    };
  }

  return { session };
}


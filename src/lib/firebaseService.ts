import {
  collection,
  doc,
  setDoc,
  updateDoc,
  onSnapshot,
  query,
  orderBy,
  writeBatch,
  Unsubscribe,
} from "firebase/firestore";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import { auth, db, isFirebaseConfigured } from "@/lib/firebase";
import { uploadImageToCloudinary } from "@/lib/cloudinary";
import {
  User,
  HouseholdUser,
  CollectorUser,
  AdminUser,
  CollectionRequest,
  Complaint,
  NotificationItem,
  ActivityLog,
} from "@/types";
import {
  INITIAL_HOUSEHOLDS,
  INITIAL_COLLECTORS,
  INITIAL_ADMIN,
  INITIAL_REQUESTS,
  INITIAL_COMPLAINTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_ACTIVITY_LOGS,
} from "@/lib/mockData";

export const COLLECTIONS = {
  USERS: "users",
  REQUESTS: "requests",
  COMPLAINTS: "complaints",
  NOTIFICATIONS: "notifications",
  ACTIVITY_LOGS: "activityLogs",
} as const;

export function subscribeToCollection<T>(
  collectionName: string,
  onData: (items: T[]) => void,
  orderField?: string
): Unsubscribe {
  if (!db) return () => {};
  const colRef = collection(db, collectionName);
  const q = orderField ? query(colRef, orderBy(orderField, "desc")) : query(colRef);
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
      onData(items);
    },
    (error) => {
      console.warn(`Firestore subscription error (${collectionName}):`, error.message);
    }
  );
}

export async function saveUserToFirestore(user: User): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  try {
    await setDoc(doc(db, COLLECTIONS.USERS, user.id), user, { merge: true });
  } catch (err) {
    console.warn("Firestore saveUser error:", err);
  }
}

export async function updateUserInFirestore(
  userId: string,
  patch: Partial<User | HouseholdUser | CollectorUser | AdminUser>
): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  try {
    await updateDoc(doc(db, COLLECTIONS.USERS, userId), patch as Record<string, unknown>);
  } catch (err) {
    console.warn("Firestore updateUser error:", err);
  }
}

export async function saveRequestToFirestore(req: CollectionRequest): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  try {
    await setDoc(doc(db, COLLECTIONS.REQUESTS, req.id), req, { merge: true });
  } catch (err) {
    console.warn("Firestore saveRequest error:", err);
  }
}

export async function updateRequestInFirestore(
  requestId: string,
  patch: Partial<CollectionRequest>
): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  try {
    await updateDoc(doc(db, COLLECTIONS.REQUESTS, requestId), patch as Record<string, unknown>);
  } catch (err) {
    console.warn("Firestore updateRequest error:", err);
  }
}

export async function saveComplaintToFirestore(complaint: Complaint): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  try {
    await setDoc(doc(db, COLLECTIONS.COMPLAINTS, complaint.id), complaint, { merge: true });
  } catch (err) {
    console.warn("Firestore saveComplaint error:", err);
  }
}

export async function updateComplaintInFirestore(
  complaintId: string,
  patch: Partial<Complaint>
): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  try {
    await updateDoc(doc(db, COLLECTIONS.COMPLAINTS, complaintId), patch as Record<string, unknown>);
  } catch (err) {
    console.warn("Firestore updateComplaint error:", err);
  }
}

export async function saveNotificationToFirestore(notif: NotificationItem): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  try {
    await setDoc(doc(db, COLLECTIONS.NOTIFICATIONS, notif.id), notif, { merge: true });
  } catch (err) {
    console.warn("Firestore saveNotification error:", err);
  }
}

export async function markNotificationReadInFirestore(notifId: string): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  try {
    await updateDoc(doc(db, COLLECTIONS.NOTIFICATIONS, notifId), { read: true });
  } catch (err) {
    console.warn("Firestore markNotificationRead error:", err);
  }
}

export async function saveActivityLogToFirestore(log: ActivityLog): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  try {
    await setDoc(doc(db, COLLECTIONS.ACTIVITY_LOGS, log.id), log, { merge: true });
  } catch (err) {
    console.warn("Firestore saveActivityLog error:", err);
  }
}

export async function uploadWastePhoto(file: File, folder = "wastelink-ghana/waste-photos"): Promise<string> {
  return uploadImageToCloudinary(file, folder);
}

export async function firebaseSignUpEmail(
  email: string,
  password: string,
  displayName: string
): Promise<string | null> {
  if (!auth || !isFirebaseConfigured) return null;
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(cred.user, { displayName });
  return cred.user.uid;
}

export async function firebaseSignInEmail(email: string, password: string): Promise<string | null> {
  if (!auth || !isFirebaseConfigured) return null;
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user.uid;
}

export async function firebaseSignOutUser(): Promise<void> {
  if (!auth || !isFirebaseConfigured) return;
  await signOut(auth);
}

export async function seedFirestoreDemoData(): Promise<number> {
  if (!db || !isFirebaseConfigured) {
    throw new Error("Firebase is not configured yet. Add .env.local first.");
  }

  const batch = writeBatch(db);
  let count = 0;

  for (const h of INITIAL_HOUSEHOLDS) {
    batch.set(doc(db, COLLECTIONS.USERS, h.id), h, { merge: true });
    count++;
  }
  for (const c of INITIAL_COLLECTORS) {
    batch.set(doc(db, COLLECTIONS.USERS, c.id), c, { merge: true });
    count++;
  }
  batch.set(doc(db, COLLECTIONS.USERS, INITIAL_ADMIN.id), INITIAL_ADMIN, { merge: true });
  count++;

  for (const r of INITIAL_REQUESTS) {
    batch.set(doc(db, COLLECTIONS.REQUESTS, r.id), r, { merge: true });
    count++;
  }
  for (const comp of INITIAL_COMPLAINTS) {
    batch.set(doc(db, COLLECTIONS.COMPLAINTS, comp.id), comp, { merge: true });
    count++;
  }
  for (const notif of INITIAL_NOTIFICATIONS) {
    batch.set(doc(db, COLLECTIONS.NOTIFICATIONS, notif.id), notif, { merge: true });
    count++;
  }
  for (const log of INITIAL_ACTIVITY_LOGS) {
    batch.set(doc(db, COLLECTIONS.ACTIVITY_LOGS, log.id), log, { merge: true });
    count++;
  }

  await batch.commit();
  return count;
}


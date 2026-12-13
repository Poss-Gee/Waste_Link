import { CollectionStatus, UserRole } from "@/types";

const ALLOWED_TRANSITIONS: Record<CollectionStatus, CollectionStatus[]> = {
  requested: ["negotiating", "cancelled"],
  negotiating: ["price_agreed", "cancelled"],
  price_agreed: ["collector_en_route", "cancelled"],
  collector_en_route: ["collector_arrived", "cancelled"],
  collector_arrived: ["in_progress", "cancelled"],
  in_progress: ["completed"],
  completed: ["paid"],
  paid: [],
  cancelled: [],
};

const ROLE_ALLOWED_TARGET_STATUS: Record<CollectionStatus, UserRole[]> = {
  requested: ["household"],
  negotiating: ["collector", "household"],
  price_agreed: ["household", "collector"],
  collector_en_route: ["collector"],
  collector_arrived: ["collector"],
  in_progress: ["collector"],
  completed: ["collector"],
  paid: ["household", "collector", "admin"],
  cancelled: ["household", "admin"],
};

export function validateStatusTransition(
  currentStatus: CollectionStatus,
  nextStatus: CollectionStatus,
  actorRole: UserRole
): { valid: boolean; reason?: string } {
  const allowedNext = ALLOWED_TRANSITIONS[currentStatus] || [];
  if (!allowedNext.includes(nextStatus)) {
    return {
      valid: false,
      reason: `Invalid status transition from '${currentStatus}' to '${nextStatus}'.`,
    };
  }

  const allowedRoles = ROLE_ALLOWED_TARGET_STATUS[nextStatus] || [];
  if (!allowedRoles.includes(actorRole)) {
    return {
      valid: false,
      reason: `Role '${actorRole}' is not authorized to set status '${nextStatus}'.`,
    };
  }

  return { valid: true };
}


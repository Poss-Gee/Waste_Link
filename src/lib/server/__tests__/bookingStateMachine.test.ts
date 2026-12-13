import { describe, it, expect } from "vitest";
import { validateStatusTransition } from "../bookingStateMachine";

describe("Booking Status State Machine", () => {
  it("allows collector to move price_agreed -> collector_en_route -> collector_arrived -> in_progress -> completed", () => {
    expect(validateStatusTransition("price_agreed", "collector_en_route", "collector").valid).toBe(true);
    expect(validateStatusTransition("collector_en_route", "collector_arrived", "collector").valid).toBe(true);
    expect(validateStatusTransition("collector_arrived", "in_progress", "collector").valid).toBe(true);
    expect(validateStatusTransition("in_progress", "completed", "collector").valid).toBe(true);
  });

  it("blocks household from marking a collection completed", () => {
    const res = validateStatusTransition("in_progress", "completed", "household");
    expect(res.valid).toBe(false);
    expect(res.reason).toContain("not authorized");
  });

  it("blocks skipping directly from requested to paid", () => {
    const res = validateStatusTransition("requested", "paid", "household");
    expect(res.valid).toBe(false);
    expect(res.reason).toContain("Invalid status transition");
  });

  it("prevents modifying a paid booking", () => {
    expect(validateStatusTransition("paid", "cancelled", "admin").valid).toBe(false);
    expect(validateStatusTransition("paid", "requested", "household").valid).toBe(false);
  });
});


import { describe, it, expect } from "vitest";
import { checkRateLimit } from "../rateLimit";

describe("API Rate Limiter", () => {
  it("allows requests within the limit and blocks excess requests", () => {
    const key = "test-ip-" + Date.now();
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    const third = checkRateLimit(key, 2, 60_000);
    expect(third.allowed).toBe(false);
    expect(third.remaining).toBe(0);
  });
});


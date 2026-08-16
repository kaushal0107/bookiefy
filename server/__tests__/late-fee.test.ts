import { describe, expect, it } from "vitest";
import { lateFeeFor } from "../services/borrows.js";

describe("late fee", () => {
  it("charges nothing when returned on or before the due date", () => {
    expect(lateFeeFor("2026-06-10", new Date("2026-06-10T18:00:00Z"))).toBe(0);
    expect(lateFeeFor("2026-06-10", new Date("2026-06-08T09:00:00Z"))).toBe(0);
  });

  it("charges per started day once overdue", () => {
    expect(lateFeeFor("2026-06-10", new Date("2026-06-11T06:00:00Z"))).toBe(2000);
    expect(lateFeeFor("2026-06-10", new Date("2026-06-13T23:00:00Z"))).toBe(6000);
  });

  it("charges nothing when there is no due date", () => {
    expect(lateFeeFor(null, new Date())).toBe(0);
  });

  it("accepts the Date object postgres actually returns", () => {
    expect(lateFeeFor(new Date("2026-06-10T00:00:00Z"), new Date("2026-06-12T10:00:00Z"))).toBe(4000);
    expect(lateFeeFor(new Date("2026-06-10T00:00:00Z"), new Date("2026-06-10T10:00:00Z"))).toBe(0);
  });
});

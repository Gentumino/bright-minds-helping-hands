import { describe, expect, it } from "vitest";

import { formatPrice, offerInputSchema } from "@/lib/portal";

describe("help offers", () => {
  it("treats an empty price as free help", () => {
    const parsed = offerInputSchema.parse({ message: "I can help", price: "", currency: "USD" });
    expect(parsed.price).toBeNull();
    expect(formatPrice(parsed.price, parsed.currency)).toBe("Free");
  });

  it("accepts a price in the currency the helper picks", () => {
    const parsed = offerInputSchema.parse({ message: "I can help", price: "500", currency: "KES" });
    expect(parsed).toMatchObject({ price: 500, currency: "KES" });
  });

  it("rejects a price of zero or below", () => {
    expect(offerInputSchema.safeParse({ message: "I can help", price: "0", currency: "USD" }).success).toBe(false);
    expect(offerInputSchema.safeParse({ message: "I can help", price: "-5", currency: "USD" }).success).toBe(false);
  });
});

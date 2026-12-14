import { describe, expect, test } from "bun:test";
import { translationLanguageName, translationRequestSchema } from "../src/lib/translation.schema";

describe("recipient language translation", () => {
  test("uses the recipient's Arabic preference", () => {
    expect(translationLanguageName("ar")).toBe("Arabic");
  });

  test("uses the recipient's English preference", () => {
    expect(translationLanguageName("en")).toBe("English");
  });

  test("accepts up to 4,000 characters and rejects longer text", () => {
    const recipientProfileId = "00000000-0000-4000-8000-000000000001";
    expect(
      translationRequestSchema.safeParse({ text: "a".repeat(4000), recipientProfileId }).success,
    ).toBe(true);
    expect(
      translationRequestSchema.safeParse({ text: "a".repeat(4001), recipientProfileId }).success,
    ).toBe(false);
  });
});

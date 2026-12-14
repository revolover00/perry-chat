import { z } from "zod";

export const translationRequestSchema = z.object({
  text: z.string().trim().min(1).max(4000),
  recipientProfileId: z.string().uuid(),
});

export function translationLanguageName(preferredLanguage: string): "Arabic" | "English" {
  return preferredLanguage === "ar" ? "Arabic" : "English";
}

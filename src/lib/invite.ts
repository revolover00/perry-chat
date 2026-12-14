/** Invite-link helpers for groups (Phase 2 · invite). */

const INVITE_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

/**8-char code from a CSPRNG — enough entropy for a join link. */
export function generateInviteCode(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => INVITE_ALPHABET[b % INVITE_ALPHABET.length]).join("");
}

/** Absolute join link for a code (works from any deployed origin). */
export function inviteLinkFor(code: string): string {
  const origin =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : "https://perry-chat.vercel.app";
  return `${origin}/chat?join=${code}`;
}

import { createHash, randomBytes } from "node:crypto";

// OAuth PKCE (RFC 7636): brauzerga faqat "challenge" ketadi, "verifier" httpOnly cookie'da qoladi.
export const newVerifier = () => randomBytes(48).toString("base64url");
export const challengeOf = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");

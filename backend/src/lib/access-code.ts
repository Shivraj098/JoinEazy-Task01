import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value: string) => createHash("sha256").update(value, "utf8").digest();

/** Constant-time comparison; hashing first gives both sides the same length. */
export function matchesAccessCode(supplied: string, expected: string): boolean {
  return timingSafeEqual(digest(supplied), digest(expected));
}

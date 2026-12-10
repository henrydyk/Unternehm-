import "server-only";
import { createHash, randomBytes } from "node:crypto";

/**
 * Persönlicher Status-Link für Auftraggeber.
 * 32 zufällige Bytes (256 Bit) als base64url – nicht erratbar.
 * In der Datenbank wird nur der SHA-256-Hash gespeichert.
 */
export function neuerStatusToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Grobe Formatprüfung, bevor überhaupt die Datenbank gefragt wird. */
export function istGueltigesTokenFormat(token: string): boolean {
  return /^[A-Za-z0-9_-]{32,128}$/.test(token);
}

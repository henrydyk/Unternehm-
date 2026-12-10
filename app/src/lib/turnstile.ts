import "server-only";

/**
 * Prüft ein Cloudflare-Turnstile-Token serverseitig.
 *
 * Ohne TURNSTILE_SECRET_KEY wird die Prüfung nur in der Entwicklung übersprungen.
 * In Produktion wird ohne Schlüssel abgelehnt, damit der Spam-Schutz nicht
 * unbemerkt ausfällt.
 */
export async function pruefeTurnstile(token: string | undefined, ip?: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      console.error("TURNSTILE_SECRET_KEY fehlt – Anfrage abgelehnt.");
      return false;
    }
    return true;
  }
  if (!token) return false;

  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);

  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(8000),
    });
    const json = (await res.json()) as { success?: boolean };
    return json.success === true;
  } catch (e) {
    console.error("Turnstile nicht erreichbar:", e);
    return false;
  }
}

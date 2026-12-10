import "server-only";

export type PushNachricht = { titel: string; text: string; url: string };

/**
 * Web-Push an alle Geräte der Mitglieder eines Betriebs.
 * Wird in Schritt 2 (Posteingang) vollständig umgesetzt; bis dahin ohne Wirkung.
 */
export async function benachrichtigeBetriebPush(betriebId: string, nachricht: PushNachricht): Promise<void> {
  void betriebId;
  void nachricht;
}

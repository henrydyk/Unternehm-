import "server-only";

export type Mail = {
  an: string;
  betreff: string;
  html: string;
  text: string;
  antwortAn?: string;
  /** Absendername, z. B. der Name des Betriebs */
  absenderName?: string;
  anhaenge?: { dateiname: string; inhalt: Buffer; typ: string }[];
};

/**
 * Versendet E-Mails.
 *  - Produktion: Resend (RESEND_API_KEY), EU-Region über die bei Resend verifizierte Domain.
 *  - Lokal: SMTP an den Test-Postfach-Server von Supabase (Mailpit, http://127.0.0.1:54324).
 *  - Ohne beides: Ausgabe in der Konsole.
 *
 * Fehler werden protokolliert und als false zurückgegeben – ein E-Mail-Problem
 * darf niemals das Absenden einer Anfrage verhindern.
 */
export async function sendeMail(mail: Mail): Promise<boolean> {
  const absenderAdresse = process.env.MAIL_FROM_ADRESSE || "anfragen@example.com";
  const from = mail.absenderName
    ? `${mail.absenderName.replace(/["<>]/g, "")} <${absenderAdresse}>`
    : absenderAdresse;

  try {
    if (process.env.RESEND_API_KEY) {
      const { Resend } = await import("resend");
      const resend = new Resend(process.env.RESEND_API_KEY);
      const { error } = await resend.emails.send({
        from,
        to: mail.an,
        subject: mail.betreff,
        html: mail.html,
        text: mail.text,
        replyTo: mail.antwortAn,
        attachments: mail.anhaenge?.map((a) => ({
          filename: a.dateiname,
          content: a.inhalt,
          contentType: a.typ,
        })),
      });
      if (error) throw new Error(error.message);
      return true;
    }

    if (process.env.SMTP_HOST) {
      const nodemailer = await import("nodemailer");
      const transport = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 54325),
        secure: false,
        ignoreTLS: true,
      });
      await transport.sendMail({
        from,
        to: mail.an,
        subject: mail.betreff,
        html: mail.html,
        text: mail.text,
        replyTo: mail.antwortAn,
        attachments: mail.anhaenge?.map((a) => ({
          filename: a.dateiname,
          content: a.inhalt,
          contentType: a.typ,
        })),
      });
      return true;
    }

    if (process.env.NODE_ENV === "production") {
      console.error("Kein E-Mail-Versand konfiguriert (RESEND_API_KEY fehlt).");
      return false;
    }
    console.info(`[E-Mail, nicht versendet] An: ${mail.an} | Betreff: ${mail.betreff}\n${mail.text}`);
    return true;
  } catch (e) {
    // Bewusst ohne Empfängeradresse im Log (Datensparsamkeit)
    console.error(`E-Mail "${mail.betreff}" fehlgeschlagen:`, e);
    return false;
  }
}

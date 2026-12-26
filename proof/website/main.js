// Proof website: waitlist form and social links. Plain script, no build step.
//
// Settings: fill these in before the site goes live (see the README, section "Website").
const CONFIG = {
  // The form address from your email tool's sign-up form with double opt-in (the "action" in its embed code).
  // Empty: the form explains that the waitlist is not open yet and sends nothing.
  waitlistUrl: '',
  // Name of the email field in that sign-up form.
  emailField: 'EMAIL',
  // Hidden fields the embed code sends as well (copy them from it).
  extraFields: { locale: 'de', email_address_check: '' },
  // Full profile links, e.g. 'https://www.tiktok.com/@proof.sport'. Empty ones are not shown.
  social: { TikTok: '', Instagram: '', YouTube: '' },
};

{
  const form = document.getElementById('warteliste');
  const email = document.getElementById('email');
  const consent = document.getElementById('consent');
  const button = document.getElementById('join');
  const status = document.getElementById('status');

  const say = (text, kind) => {
    status.textContent = text;
    status.className = 'status ' + (kind || '');
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const address = email.value.trim();
    if (!email.checkValidity() || !address) {
      say('Bitte gib eine gültige E-Mail-Adresse ein.', 'err');
      email.focus();
      return;
    }
    if (!consent.checked) {
      say('Bitte bestätige, dass du mindestens 16 bist und E-Mails von uns bekommen möchtest.', 'err');
      consent.focus();
      return;
    }
    if (!CONFIG.waitlistUrl) {
      say('Die Warteliste startet in Kürze. Schau bald wieder vorbei.', 'err');
      return;
    }
    const body = new FormData();
    body.append(CONFIG.emailField, address);
    for (const [name, value] of Object.entries(CONFIG.extraFields)) body.append(name, value);
    button.disabled = true;
    say('Einen Moment …');
    try {
      // The email tool answers without CORS headers, so the answer cannot be read: a sent request counts.
      await fetch(CONFIG.waitlistUrl, { method: 'POST', body, mode: 'no-cors' });
      form.reset();
      say('Fast geschafft! Bestätige bitte den Link in der E-Mail, die wir dir gerade geschickt haben.', 'ok');
    } catch {
      say('Das hat nicht geklappt. Prüf deine Verbindung und versuch es gleich noch mal.', 'err');
    } finally {
      button.disabled = false;
    }
  });

  const social = document.getElementById('social');
  for (const [name, url] of Object.entries(CONFIG.social)) {
    if (!/^https:\/\//.test(url)) continue;
    const link = document.createElement('a');
    link.href = url;
    link.rel = 'noopener';
    link.textContent = name;
    social.append(link);
  }
}

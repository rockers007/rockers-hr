/**
 * Sends mail through Brevo's HTTPS API, for hosts that block SMTP ports
 * (Render's free web services block 25, 465 and 587).
 * https://developers.brevo.com/reference/sendtransacemail
 */
const DEFAULT_API_URL = 'https://api.brevo.com/v3/smtp/email';

export interface OutgoingMail {
  from: string; // "Name <email>" or a bare address
  to: string;
  subject: string;
  html: string;
  attachments?: Array<{ filename: string; content: Buffer }>;
}

export function parseAddress(value: string): { email: string; name?: string } {
  const match = /^\s*"?(.*?)"?\s*<([^<>]+)>\s*$/.exec(value);
  if (!match) return { email: value.trim() };
  const name = match[1].trim();
  return { email: match[2].trim(), ...(name && { name }) };
}

export async function sendViaBrevo(
  apiKey: string,
  mail: OutgoingMail,
  apiUrl: string = DEFAULT_API_URL,
): Promise<void> {
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'api-key': apiKey, 'content-type': 'application/json' },
    body: JSON.stringify({
      sender: parseAddress(mail.from),
      to: [{ email: mail.to }],
      subject: mail.subject,
      htmlContent: mail.html,
      ...(mail.attachments?.length && {
        attachment: mail.attachments.map((a) => ({
          name: a.filename,
          content: a.content.toString('base64'),
        })),
      }),
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(
      `Brevo API returned ${response.status}: ${detail.slice(0, 300)}`,
    );
  }
}
